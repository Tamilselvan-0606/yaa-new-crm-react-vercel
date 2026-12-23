# Purchase Bill: Backend Changes Needed

**Endpoints:** `POST /work/purchase-orders` (create) and `PUT /work/purchase-orders/{id}` (update)

**Problem:** the purchase bill form collects more than the API accepts. Values that are not accepted are lost when the bill is reloaded, and the stored totals can differ from what the user saw when saving.

**Example (real bill):** 1 line, 100 × ₹350, 10% discount, GST 5% (same state), freight ₹1,000.

| | Shown on screen at save | Stored by the API today |
|---|---|---|
| Discount | ₹3,500 | ₹3,500 (as one bill-level amount) |
| GST | ₹1,575 (CGST 787.50 + SGST 787.50) | ₹1,575 or ₹1,750, depending on whether the bill discount is applied before or after tax |
| Freight | ₹1,000 | ₹0 (not accepted) |
| **Grand total** | **₹34,075** | **₹33,075 or ₹33,250** |

---

## 1. What the API accepts today

```jsonc
// POST /work/purchase-orders
{
  "supplierId": "uuid",
  "purchaseBillManualNo": "PB-0012",     // create only; PUT accepts it in the type but see 4.2
  "expectedDeliveryDate": "2026-12-26",  // the UI sends its "Due Date" here
  "discountAmount": 3500,                // sum of all line discounts
  "paidAmount": 0,
  "paymentType": "Bank Transfer",
  "bankAccountId": "uuid | null",
  "notes": "string",
  "items": [
    { "productId": "uuid", "quantity": 100, "unitCost": 350, "taxPercent": 5,
      "batchNo": "B-01", "batch": "B-01", "mfgDate": "2026-12-01",
      "expDate": "2027-12-01" }          // accepted by the API, but the frontend does not send it yet
  ]
}
```

The response already returns `orderDate`, `shippingCharges`, `otherCharges`, `roundOff`, `cgst`, `sgst`, `igst`, `paymentTerms`, `gstType`, and per-line `discountAmount`, `taxableAmount`, `taxAmount`, `lineTotal`. The request should accept the same values.

---

## 2. Fields to add

### 2.1 Bill level

| Field | Type | UI field | Rules |
|---|---|---|---|
| `orderDate` | `YYYY-MM-DD` | Purchase Date | Required. Default today only if missing |
| `dueDate` | `YYYY-MM-DD` | Due Date | Payment due date. Keep `expectedDeliveryDate` separate (see 3.1) |
| `paymentTerms` | string, e.g. `"Net 30 Days"` | Payment Terms | Optional |
| `withGst` | boolean | With GST / Without GST | When `false`, all line tax must be 0 whatever `taxPercent` says |
| `gstType` | `"intra_state"` \| `"inter_state"` | Same State: CGST + SGST / Other State: IGST | Intra: split tax 50/50 into CGST and SGST. Inter: all IGST |
| `shippingCharges` | number ≥ 0 | Freight / Shipping | Added after tax |
| `otherCharges` | number ≥ 0 | (reserved) | Added after tax |
| `roundOff` | number (±) | Round Off | Added last |
| `purchaseRequestId` | uuid \| null | Select Purchase Request (when Purchase Type = With Purchase Request) | Link the bill to the request and set the request status to **Purchase Created** in the same transaction |
| `paymentReference` | string | Transaction ID (Record Payment modal) | Optional; used when `paidAmount > 0` in single-payment mode (Option A) |
| `paymentNotes` | string | Remarks (Record Payment modal) | Optional; used when `paidAmount > 0` in single-payment mode (Option A) |
| `payments` | `Array<{ amount, paymentType, bankAccountId?, reference?, notes? }>` | Split Payment rows | Optional; for split payments on save — create one voucher per entry in the same transaction (Option A) |

The purchase bill form has **no Firm field** (unlike sales documents), so `firmId` is not needed here.

### 2.2 Line level (`items[]`)

| Field | Type | UI field | Rules |
|---|---|---|---|
| `discountPercent` | number 0–100 | Discount % | Use this **or** `discountAmount`, not both |
| `discountAmount` | number ≥ 0 | Discount Amount | Flat amount for the whole line (not per unit). Must not exceed `quantity × unitCost` |
| `salePrice` | number ≥ 0 | Sale Price | Store on the line; optionally update the product's sale price |

`batchNo`, `mfgDate` and `expDate` are already accepted. On the bill the dates are not typed by the user; they are filled from the selected batch (or product).

Keep the bill-level `discountAmount` only as an extra bill discount (normally 0). The frontend will stop sending the sum of line discounts there once line discounts are accepted.

---

## 3. Calculation the API must use

The frontend calculates each line like this (`calculateLineItem` in `src/utils/financialCalculations.ts`). The backend should produce identical numbers.

```
line gross    = quantity × unitCost
line discount = discountAmount  (if > 0)
              else line gross × discountPercent / 100
              (capped at line gross)
line taxable  = line gross − line discount
line tax      = withGst ? line taxable × taxPercent / 100 : 0
line total    = line taxable + line tax

subTotal      = Σ line gross
totalDiscount = Σ line discount (+ bill-level extra discount, if any)
taxableAmount = Σ line taxable
totalTax      = Σ line tax
                intra_state → cgst = totalTax / 2, sgst = totalTax − cgst
                inter_state → igst = totalTax
grandTotal    = taxableAmount + totalTax + shippingCharges + otherCharges + roundOff
```

Round each money value to 2 decimals.

**Check with the example above:** gross 35,000 → discount 3,500 → taxable 31,500 → GST 5% = 1,575 (CGST 787.50, SGST 787.50) → + freight 1,000 → **grand total 34,075**.

### 3.1 Due date vs expected delivery

The UI field is labelled **Due Date** (when payment is due) and is driven by Payment Terms, but it is currently stored as `expectedDeliveryDate`. Please add `dueDate` (used for the payable balance and overdue status). The frontend will send both until the frontend is updated.

---

## 4. Payment at save time — Option A (Confirmed)

**Problem today:** on create, the payment is sent twice:

1. `POST /work/purchase-orders` with `paidAmount: 5000`, and then
2. `POST /work/payments-out` with `purchaseOrderId` and `amount: 5000` (reference = Transaction ID, notes = Remarks from the payment dialog).

If the API records `paidAmount` on the bill **and** adds the payment-out voucher to the bill's paid total, the bill shows ₹10,000 paid. If step 2 fails, the frontend only logs a warning, so the bill can say "paid" with no voucher.

**Selected plan — Option A:**

- **Single payment on create (`POST /work/purchase-orders`):** the bill create accepts `paidAmount`, `paymentType`, `bankAccountId`, plus `paymentReference` (Transaction ID) and `paymentNotes` (Remarks), and creates the `payments-out` voucher itself in the same transaction.
- **Split payments on create (`POST /work/purchase-orders`):** accept `payments: [{ amount, paymentType, bankAccountId, reference, notes }]` on create (with `paidAmount` omitted or equal to the sum of `payments[].amount`, never double-counted) and create one `payments-out` voucher per entry in the same transaction.
- **Payments added during edit (`PUT /work/purchase-orders/{id}`):** follow the same Option A rule — when new payment(s) are entered while editing a bill, accept `payments` (or single-payment `paidAmount` delta with `paymentType`, `bankAccountId`, `paymentReference`, `paymentNotes`) in `PUT` and create the `payments-out` voucher(s) in the same transaction.
- **Frontend behavior under Option A:** the frontend will stop calling `POST /work/payments-out` separately when saving/updating a bill (the standalone **Record Payment** action on an existing bill continues to use `POST /work/payments-out`).

---

## 5. Update (PUT) must match create

1. `PUT /work/purchase-orders/{id}` should accept every field in sections 1 and 2 (except `supplierId`, if changing the supplier is not allowed) and recalculate totals the same way.
2. `purchaseBillManualNo` is in the update type but is not applied on update today. Please apply it and keep it unique per organization.
3. Return the stored values in the response (create, update **and** `GET /work/purchase-orders/{id}`), including `withGst`, `gstType`, `orderDate`, `dueDate`, `paymentTerms`, `purchaseRequestId`, and per line `taxPercent`, `discountPercent`, `discountAmount`, `salePrice`, `expDate`. The edit page loads the bill from `GET /work/purchase-orders/{id}` and uses these values only (no frontend defaults), so a missing `taxPercent` shows as 0% and a missing `withGst` falls back to "tax total > 0". Today the frontend copies its own form values over the response after saving, so a mismatch is only visible after a reload.

---

## 6. Recommended (data consistency)

These run today as separate calls from the browser. If one call fails, the data is left half-updated.

| Today (separate frontend calls) | Recommended |
|---|---|
| Create bill → then `PATCH /commerce/purchase-requests/{id}/status` to "Purchase Created" | Do it in the bill create transaction when `purchaseRequestId` is sent |
| "Mark as Received" → `PATCH .../status` → then `POST /commerce/stocks/adjust` per line | Add stock inside the status change to `Received` (once only; reject a second receive) |
| Paid amount on save → separate `POST /work/payments-out` (see section 4) | **Option A:** create `payments-out` voucher(s) inside the bill save/update transaction (section 4) |

---

## 7. Acceptance checks

1. Save the example bill. Reload it: grand total **₹34,075**, CGST ₹787.50, SGST ₹787.50, freight ₹1,000, line discount 10% / ₹3,500, sale price ₹500.
2. Same bill with `gstType: "inter_state"`: IGST ₹1,575, CGST and SGST 0.
3. Same bill with `withGst: false` (lines still have `taxPercent: 5`): tax 0, grand total ₹32,500.
4. Line with `discountAmount: 500` (no %): discount ₹500 for the line, not ₹500 × quantity.
5. Line with `taxPercent: 0`: tax 0 (must not fall back to any default rate).
6. Edit the bill and change Bill No, Purchase Date, Payment Terms and freight: all are stored and returned.
7. Create from a purchase request: the request shows **Purchase Created** and links to the bill.
8. Save a bill with ₹5,000 paid (`paymentReference`, `paymentNotes`): paid total is **₹5,000** (not ₹10,000), exactly one payment-out voucher exists with the Transaction ID and Remarks, and the balance is grand total − 5,000.
9. Save with a split payment via `payments[]` (₹3,000 UPI + ₹2,000 Cash): two vouchers, paid total ₹5,000.

---

## 8. Frontend follow-up

Once the backend accepts these fields, the frontend will:

- send the new fields from `mapUiToCreatePurchaseOrderPayload` / `mapUiToUpdatePurchaseOrderPayload` (`src/api/work/purchaseOrderApi.ts`)
- stop sending the summed line discount as `discountAmount`
- read totals from the response instead of copying form values over it
- follow **Option A** from section 4: send `paymentReference` / `paymentNotes` (or `payments[]` for split payments) on bill create/update and stop calling `POST /work/payments-out` separately on save

These can be done now without backend changes: send `expDate` per line, send the Bill No on edit, and send `taxPercent: 0` on every line for "Without GST" bills.
