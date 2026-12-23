# Purchase Modules & Expenses: Multi-Firm Backend Changes Needed

**Goal:** Bring the Multi-Firm support already implemented in **Sales Hub** (`firmId`, firm-scoped document numbering, firm details on PDFs/prints, and firm filtering) across all **Procurement & Expense** modules:

1. **Suppliers** (`/work/suppliers`)
2. **Purchase Requests** (`/commerce/purchase-requests`)
3. **Purchase Bills / Orders** (`/work/purchase-orders`)
4. **Purchase Returns** (`/commerce/purchase-returns`)
5. **Payments Out** (`/work/payments-out`)
6. **Expenses** (`/work/expenses`)

When `multiFirm.multiFirmEnabled` is `false` in Organization General Settings (`GET /settings/general`), the UI hides Firm selectors, omits `firmId`, and falls back to Organization details and org-level numbering.

---

## 1. Endpoints & Scope Summary

| Module | Base Endpoints | Create | Update | List Filter Query | Numbering `moduleKey` |
|---|---|---|---|---|---|
| **Suppliers** | `/work/suppliers` | `POST` | `PUT` / `PATCH` | `?firm_id=` / `?firmId=` | — |
| **Purchase Requests** | `/commerce/purchase-requests` | `POST` | `PUT` | `?firm_id=` / `?firmId=` | `purchase_request` |
| **Purchase Bills** | `/work/purchase-orders` | `POST` | `PUT` / `PATCH` | `?firm_id=` / `?firmId=` | `purchase_bill` |
| **Purchase Returns** | `/commerce/purchase-returns` | `POST` | `PUT` | `?firm_id=` / `?firmId=` | `purchase_return` |
| **Payments Out** | `/work/payments-out` | `POST` | `PUT` / `PATCH` | `?firm_id=` / `?firmId=` | `payment_out` |
| **Expenses** | `/work/expenses` | `POST` | `PUT` / `PATCH` | `?firm_id=` / `?firmId=` | — *(auto `expenseNo`)* |

---

## 2. Database & Request Schema Changes

### 2.1 Add `firmId` (`uuid | null`) across all 6 tables

Add a nullable foreign key `firmId` referencing `firms.id` (same organization) to:

- `suppliers.firm_id`
- `purchase_requests.firm_id`
- `purchase_orders.firm_id` (Purchase Bills)
- `purchase_returns.firm_id`
- `payments_out.firm_id`
- `expenses.firm_id`

> Keep `firmId` **nullable** (`uuid | null`) so:
> - Existing historical records continue working seamlessly.
> - Organizations with `multiFirmEnabled = false` do not have to send `firmId`.

### 2.2 Validation Rules on Create (`POST`) and Update (`PUT` / `PATCH`)

1. If `firmId` is provided (non-null):
   - Validate it is a valid UUID and belongs to the caller's active `organizationId` (return `400` / `404` otherwise).
   - On `POST` (and when changing `firmId` on `PUT`), require the target firm status to be `Active`. On `PUT` without changing `firmId`, keep the existing `firmId` even if the firm was later set to `Inactive`.
2. If `firmId: null` is explicitly passed on `PUT` / `PATCH` (where unassigning is allowed), clear the link cleanly.
3. If `firmId` is **omitted** on create:
   - **Purchase Requests / Expenses**: fall back to `supplier.firmId` (if `supplierId` is provided and has a `firmId`), otherwise `null`.
   - **Purchase Bills**: fall back to `purchaseRequest.firmId` (if converted from `purchaseRequestId`), then `supplier.firmId`, otherwise `null`.
   - **Purchase Returns**: fall back to `purchaseOrder.firmId` (if linked to `purchaseId` / `purchaseOrderId`), then `supplier.firmId`, otherwise `null`.
   - **Payments Out**: fall back to `purchaseOrder.firmId` (if linked to `purchaseOrderId`), then `supplier.firmId`, otherwise `null`.

> **Important:** When the user explicitly selects or changes `firmId` on a Purchase Bill (or Purchase Request / Return / Payment Out / Expense) to a different firm than the Supplier's default `firmId`, **save the user's chosen `firmId`** — do not overwrite it with `supplier.firmId`.

---

## 3. Module-by-Module Request & Response Contract

### 3.1 Suppliers (`/work/suppliers`)

- **Requests (`POST /work/suppliers`, `PUT /work/suppliers/{id}`, `PATCH /work/suppliers/{id}`):**
  - Accept optional `firmId?: string | null`.
- **List (`GET /work/suppliers`):**
  - Support optional `?firm_id=` / `?firmId=` filter (optional: `?includeShared=true` if shared suppliers with `firmId IS NULL` should also be returned).
- **Responses (`GET /work/suppliers`, `GET /work/suppliers/{id}`, `POST`, `PUT`, `PATCH`):**
  - Return `firmId`, `firmName`, and `firm` summary object (`id`, `firm_name` / `name`, `firm_code` / `code`, `gstin`, `mobile_number`, `email`).

### 3.2 Purchase Requests (`/commerce/purchase-requests`)

- **Requests (`POST /commerce/purchase-requests`, `PUT /commerce/purchase-requests/{id}`):**
  - Accept optional `firmId?: string | null`.
- **Numbering:**
  - When `firmId` is present, generate `requestNo` using the firm's `purchase_request` sequence from Firm Numbering Settings (`GET /settings/numbering?firmId=<uuid>`), falling back to organization numbering if the firm inherits org numbering.
- **List (`GET /commerce/purchase-requests`):**
  - Support `?firm_id=` / `?firmId=` filter.
- **Responses:**
  - Return `firmId`, `firmName`, and full `firm` summary (including `gstin`, `business_address`, `logo_url`, `signature_url`, `mobile_number`, `email`, `state`, `pincode`) for PDF/print header rendering.

### 3.3 Purchase Bills / Orders (`/work/purchase-orders`)

*(Can be rolled out together with `docs/purchase-bill-backend-changes.md`.)*

- **Requests (`POST /work/purchase-orders`, `PUT /work/purchase-orders/{id}`):**
  - Accept optional `firmId?: string | null`.
  - When **Option A** payment-at-save creates `payments-out` voucher(s) inside the same transaction (see `docs/purchase-bill-backend-changes.md` section 4), **copy the bill's `firmId` onto every created `payments-out` voucher** automatically.
- **Numbering:**
  - When `firmId` is present, generate `poNo` using the firm's `purchase_bill` numbering config.
- **List (`GET /work/purchase-orders`):**
  - Support `?firm_id=` / `?firmId=` filter (and scope `summary` totals to the filtered firm).
- **Responses (`GET`, `POST`, `PUT`, `PATCH`):**
  - Return `firmId`, `firmName`, and `firm` details object.

### 3.4 Purchase Returns (`/commerce/purchase-returns`)

- **Requests (`POST /commerce/purchase-returns`, `PUT /commerce/purchase-returns/{id}`):**
  - Accept optional `firmId?: string | null`.
- **Numbering:**
  - When `firmId` is present, generate `returnNo` using the firm's `purchase_return` numbering config.
- **List (`GET /commerce/purchase-returns`):**
  - Support `?firm_id=` / `?firmId=` filter (and scope `summary` totals when filtered).
- **Responses:**
  - Return `firmId`, `firmName`, and `firm` details object.

### 3.5 Payments Out (`/work/payments-out`)

- **Requests (`POST /work/payments-out`, `PUT /work/payments-out/{id}`, `PATCH /work/payments-out/{id}`):**
  - Accept optional `firmId?: string | null`.
- **Numbering:**
  - When `firmId` is present, generate `paymentNo` using the firm's `payment_out` numbering config.
- **List (`GET /work/payments-out`):**
  - Support `?firm_id=` / `?firmId=` filter (and scope `summary` totals when filtered).
- **Responses:**
  - Return `firmId`, `firmName`, and `firm` details object.

### 3.6 Expenses (`/work/expenses`)

- **Requests (`POST /work/expenses`, `PUT /work/expenses/{id}`, `PATCH /work/expenses/{id}`):**
  - Accept optional `firmId?: string | null` (alongside existing optional `supplierId` and `branchId`).
- **List (`GET /work/expenses`):**
  - Support `?firm_id=` / `?firmId=` filter (and scope `summary` totals when filtered).
- **Responses:**
  - Return `firmId`, `firmName`, and `firm` details object.

---

## 4. Standard `firm` Object in Responses

Match the Sales Hub firm reference shape so the frontend's shared `resolveFirmDocumentProfile` (`src/views/sale-management/sales-hub/FirmSelectField.tsx`) works directly for PDFs, vouchers, and prints:

```jsonc
{
  "firmId": "uuid | null",
  "firmName": "Yaa Trading Co.",
  "firm": {
    "id": "uuid",
    "firm_name": "Yaa Trading Co.",
    "firm_code": "FRM-0001",
    "mobile_number": "9876543210",
    "gstin": "33ABCDE1234F1Z5",
    "email": "accounts@yaatrading.com",
    "logo_url": "https://...",
    "signature_url": "https://...",
    "business_address": "123 Anna Salai, Chennai",
    "pincode": "600002",
    "state": "Tamil Nadu"
  }
}
```

---

## 5. Cross-Module Rules

1. **Manual Document Numbers (`*ManualNo`)**:
   - Where `purchaseRequestManualNo`, `purchaseBillManualNo`, `purchaseReturnManualNo`, and `paymentOutManualNo` are validated for uniqueness, scope uniqueness appropriately (either `(organizationId, firmId, manualNo)` when `firmId` is set, or per organization — keep aligned with Sales Hub invoices/orders).
2. **Purchase Dashboard / Reports**:
   - If `/sales/dashboard` or purchase summary reports support firm filtering later, exposing `firmId` consistently on `purchase_orders`, `purchase_returns`, `payments_out`, and `expenses` enables direct firm-wise P&L and payable breakdowns.
3. **Conversion (`Purchase Request → Purchase Bill`)**:
   - Return `firmId`, `firmName`, and `firm` on `GET /commerce/purchase-requests` so converting a Purchase Request pre-fills the Purchase Bill's Firm automatically.
4. **Supplier Deletion / Firm Inactivation Guard**:
   - Marking a Firm `Inactive` must not break reading, printing, or editing existing Purchase/Expense documents referencing that `firmId` (only block assigning an `Inactive` firm on *new* creations or when changing `firmId`).

---

## 6. Acceptance Checks

1. Create a Supplier with Firm A → `GET /work/suppliers` returns `firmId` and `firm` for that supplier; `?firm_id=<Firm A>` returns only Firm A's suppliers.
2. Create a Purchase Request for that Supplier → defaults to Firm A, uses Firm A's `purchase_request` prefix/numbering, and allows switching to Firm B before save.
3. Convert Purchase Request (or select Supplier) in Purchase Bill, switch Firm to Firm B, save → `POST /work/purchase-orders` stores Firm B, generates `poNo` from Firm B's `purchase_bill` sequence, and (if Option A `paidAmount` / `payments[]` is present) creates the Payment Out voucher(s) under Firm B.
4. Create a Purchase Return linked to that Purchase Bill (or manually with a different Firm) → stores the chosen `firmId`, uses its `purchase_return` numbering, and returns `firm` details for Debit Note PDF printing.
5. Create a standalone Payment Out and an Expense with a selected Firm → stores `firmId`, generates voucher numbering for that Firm (Payment Out), filters cleanly via `?firm_id=`, and returns `firm` details for receipt PDFs.
6. With `multiFirmEnabled = false` → creating/updating any of the 6 modules without `firmId` works identically to today.

---

## 7. Frontend Follow-up

Once the backend accepts and returns `firmId` / `firm` across these endpoints, the frontend will:

1. Add `<FirmSelectField />` (shown only when `useMultiFirmEnabled()` is `true`) to **Suppliers**, **Purchase Requests**, **Purchase Bills**, **Purchase Returns**, **Payments Out**, and **Expenses**.
2. Auto-fill `firmId` from the selected Supplier (or parent Purchase Request / Purchase Bill) while allowing manual override on each form.
3. Pass `firmId` into `useGetNumberingSettingsQuery({ firmId })` and `<ManualDocNumberInput firmId={...} />` in Purchase Request, Purchase Bill, Purchase Return, and Payment Out.
4. Pass resolved `firm` profile via `resolveFirmDocumentProfile(...)` into PDF generation and print views for Purchase Requests, Purchase Bills, Purchase Returns, Payments Out, and Expenses.
