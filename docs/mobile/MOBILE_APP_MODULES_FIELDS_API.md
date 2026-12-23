# YaaCRM Mobile App: Modules, Fields and APIs (aligned to the Web App)

**Rule for the mobile app:** build only what the web UI shows. If a module, field, column, filter or action is not in this document, remove it from the mobile app. If an item is marked with a condition, show it only when the condition is true.

**How this was checked.** Every screen in the web menu was traced through all the components it renders, field by field, from the code on branch `dev` (commit `c794fb2`, 18 Dec 2026). Commented-out code, screens that are never linked, and dialogs that can never open were excluded (they are listed in section 11). Labels are written exactly as the web shows them, so mobile can use the same words.

**Reading the field lists**

- `Field*` means required on the web.
- `[if …]` is the condition for showing it. Setting names are explained in section 4.
- **Columns** are the on-screen table columns. The web also has Excel/print exports with slightly different columns; those are not listed.
- **Row actions** are the items in the row's "…" menu.

---

## Contents

1. [API basics](#1-api-basics)
2. [Who sees what: role and suite](#2-who-sees-what-role-and-suite)
3. [Module visibility matrix](#3-module-visibility-matrix)
4. [Settings that show or hide fields](#4-settings-that-show-or-hide-fields)
5. [Shared form parts](#5-shared-form-parts)
6. [Sale Management modules](#6-sale-management-modules)
7. [Client Management modules](#7-client-management-modules)
8. [Shared modules](#8-shared-modules)
9. [Settings](#9-settings)
10. [Super Admin modules](#10-super-admin-modules)
11. [Not in the web UI: remove from mobile](#11-not-in-the-web-ui-remove-from-mobile)
12. [Open questions for product](#12-open-questions-for-product)

---

## 1. API basics

**Base URL:** `VITE_API_BASE_URL`, default `https://api.dev.crm.yaacreations.com/api/v1`.

| Header | Value | When |
|---|---|---|
| `Authorization` | `Bearer <accessToken>` | Every request after sign-in |
| `x-user-id` | Current user id | Every request after sign-in |
| `x-organization-id` | Organization id from the user's membership | Every request after sign-in |
| `x-sub-organization-id`, `x-branch-id` | Selected sub-org / branch | Client Management dashboard overview and platform payments, when selected |

Sale Management lists take the branch as query parameter `branchId` (UUID).

**Lists:** query `page_no`, `page_size` (max 200), `pagination_required=true`. Response:

```json
{ "success": true, "statusCode": 200, "message": "...", "data": [],
  "pagination": { "page_no": 1, "page_size": 20, "totalRecords": 0, "totalPages": 0, "hasNextPage": false, "hasPrevPage": false },
  "summary": {}, "meta": { "timestamp": "...", "requestId": "..." } }
```

**Sign-in screen** (web: Password / OTP tabs)

| UI | API |
|---|---|
| Password tab: Mobile Number / Email Address*, Password*, Remember me, Forgot password? | `POST /auth/login` |
| OTP tab: Mobile Number* → 6-digit OTP, Resend OTP (after 60 s) | `POST /auth/trial/send-otp`, `POST /auth/trial/verify-otp` (new numbers continue to trial onboarding) |
| Forgot password: Email → verification code → New Password, Confirm Password | `POST /auth/forgot-password`, `POST /auth/reset-password` |
| Session | `GET /auth/me`, `POST /auth/refresh`, `POST /auth/logout` |

---

## 2. Who sees what: role and suite

### 2.1 Role (from `GET /auth/me`, `role.code` or `memberships[0].role.code`)

| Role code | User | Admin? |
|---|---|---|
| `SUPER_ADMIN` (or `isPlatformAdmin`) | Super Admin (YAA Creations) | Yes |
| `ORG_ADMIN`, `ADMIN`, `ORGSUPERADMIN` | Organization Admin | Yes |
| `SUB_ORG_ADMIN` | Sub-Organization Admin | Yes |
| `BRANCH_ADMIN` | Branch Admin (locked to own branch) | Yes |
| `STAFF` / other | Staff | No |

Use the role code only. (The web also maps a few test email addresses to roles; do not copy that.)

### 2.2 Suite (from `organization.organizationType` / `organizationTypeName`)

| Value | Suite | Switch shown? |
|---|---|---|
| `1`, `CLIENT_MANAGEMENT`, `CLIENT` | Client Management only | No |
| `2`, `SALE(S)_MANAGEMENT`, `SALE(S)` | Sale Management only | No |
| `0`, `3`, `ALL`, `BOTH` | Both | Yes: "Client Mgmt / Sale Mgmt" switch at the top of the menu (not for Super Admin) |

The chosen suite is remembered on the device. Default is Client Management.

---

## 3. Module visibility matrix

✓ shown · – hidden · ✓\* shown only under the condition given.

### 3.1 Sale Management

| Menu (web order) | Org Admin | Sub-Org Admin | Branch Admin | Staff |
|---|---|---|---|---|
| Dashboard | ✓ | ✓ | ✓ | ✓ |
| AI Copilot | ✓ | ✓ | ✓ | ✓ |
| Sub Organization | ✓ | – | – | – |
| Branches | ✓ | ✓ | – | – |
| Firms | ✓\* | ✓\* | ✓\* | – |
| Inventory: Category, Subcategory, Products, Stocks | ✓ | ✓ | ✓ | ✓ |
| Purchase: Supplier, Purchase Request, Purchase Bills, Purchase Return, Payment Out, Expense | ✓ | ✓ | ✓ | ✓ |
| Sales Hub: Customer, Sales Representative, Estimate / Quotation, Proforma Invoice, Sales Order, Delivery Challan, Sales Invoice, Payment-In, Sales Return, Collections | ✓ | ✓ | ✓ | ✓ |
| Cash & Bank: Bank Accounts, Cash In-Hand | ✓ | ✓ | ✓ | ✓ |
| Sale Report | ✓ | ✓ | ✓ | ✓ |
| Reminders | ✓ | ✓ | ✓ | ✓ |
| Announcements | ✓ | ✓ | ✓ | ✓ |
| Settings | ✓ | ✓ | ✓ | – |

\* Firms: only when Multi Firm is on (4.1).

### 3.2 Client Management

| Menu (web order) | Org Admin | Sub-Org Admin | Branch Admin | Staff |
|---|---|---|---|---|
| Dashboard | ✓ | ✓ | ✓ | ✓ |
| AI Copilot | ✓ | ✓ | ✓ | ✓ |
| Sub Organization | ✓ | – | – | – |
| Branches | ✓ | ✓ | – | – |
| Products | ✓ | ✓ | ✓ | ✓ |
| Clients & leads | ✓ | ✓ | ✓ | ✓ |
| Quotations | ✓ | ✓ | ✓ | ✓ |
| Proforma Invoices: New Proforma Invoice, Proforma Invoices | ✓ | ✓ | ✓ | ✓ |
| Invoices: New Invoice, Invoices | ✓ | ✓ | ✓ | ✓ |
| Payments | ✓ | ✓ | ✓ | – |
| Subscriptions | ✓ | ✓ | ✓ | – |
| Reminders | ✓ | ✓ | ✓ | ✓ |
| Announcements | ✓ | ✓ | ✓ | ✓ |
| Reports & Analytics | ✓ | ✓ | ✓ | – |
| Settings | ✓ | ✓ | ✓ | – |

### 3.3 Header (top bar)

- **Org Admin:** Sub Org filter and Branch filter (Client Management also has a Products filter), with Apply and Reset. These scope the lists and dashboards.
- **Branch Admin:** no filters; data is locked to their branch.
- **Everyone:** notifications bell (app notifications and recent transactions) and an account menu: Account, Settings (admins), Logout.

---

## 4. Settings that show or hide fields

Load once after sign-in (Sale Management users) and refresh after Settings is saved.

### 4.1 General (`GET /settings/general`)

| Setting | Effect in the UI |
|---|---|
| `multiFirm.multiFirmEnabled` | Shows the **Firms** module, the **Firm** field on documents and payments, and per-firm prefixes |
| `application.stopSaleOnNegativeStock` | Blocks a sale that would make stock negative, only when item setting `stockMaintenance` is also on |
| `application.gstinNumber`, `customersPoDetailsOnTransactions`, `eWayBillNo` | Toggles exist in Settings, but no document field uses them. Do not add fields |
| `moreTransactions.*` | Toggles exist in Settings, but **the web hides no module** with them (open question 1) |

### 4.2 Item (`GET /settings/item`)

| Setting | Shows | Editable in web Settings? |
|---|---|---|
| `enableItem` | Items enabled (otherwise the products list shows "Items are currently disabled") | Yes |
| `stockMaintenance` | Stock status, stock checks, Min Stock To Maintain, Location, batch card | Yes |
| `itemUnits` | Unit field and column | Yes |
| `itemCategory` | Category, Subcategory fields and filter | Yes |
| `partyWiseItemRate` | Party-wise rates | Yes |
| `itemWiseTax` | Tax type (With / Without Tax) on prices, Taxes field, GST column on documents (also needs `enableGst`) | Yes |
| `itemWiseDiscount` | Disc. On Sale Price, Discount columns on documents | Yes |
| `wholesalePrice` | Add Wholesale Price (Wholesale Price, Min Wholesale Qty), "Wholesale" badge on lines | Yes |
| `mrpEnabled`, `mrpLabel` | MRP field (label from setting) | Yes |
| `calculateSalePriceFromMrpDisc`, `calculateTaxOnMrp` | MRP-based pricing helpers | Yes |
| `batchNoEnabled`, `batchNoLabel` | Batch No. field/column | Yes |
| `expDateEnabled`, `expDateLabel`, format | Exp. Date | Yes |
| `mfgDateEnabled`, `mfgDateLabel`, format | Mfg. Date | Yes |
| `customFields[]` (name, type Text/Number/Date, required, show in print, enabled) | Extra item fields | Yes |
| `hsnSacCode` (default on) | Item HSN field, HSN badge | **No** (server value only) |
| `description` (default off), `descriptionLabel` | Item description | **No** |
| `manufacturing` (default off) | Manufacturing Cost (₹), Raw Materials / BOM Notes | **No** |
| `showLowStockDialog` (default on) | Low-stock hint under Min Stock | **No** |
| `serialNo*`, `modelNo*`, `size*`, `defaultUnit*`, `quantityDecimalPlaces`, `updateSalePriceFromTxn`, `useMrpForBatchTracking` | Nothing visible | Do not build |

### 4.3 Taxes (`GET /settings/taxes`, `GET /settings/tax-rates`)

| Setting | Effect |
|---|---|
| `enableGst` | GST column and "With GST / Without GST" choice on documents; GST rate fields on purchase/expense |
| `enableHsnSac` | HSN/SAC on documents |
| `enablePlaceOfSupply` | **State of supply** field on Estimate, Proforma, Sales Order, Delivery Challan |
| Tax rates (Tax Rate Name, Rate %) | GST rate options |
| `reverseCharge`, `compositeScheme`, `enableTcs`, `enableTds` | Not in the web UI. Do not build |

### 4.4 Numbering (`GET /settings/numbering`)

Each document shows an auto **S.No.** (read-only, "Auto-generated on save") and a **No** made of a prefix dropdown plus a number. Prefixes are per firm when Multi Firm is on.

---

## 5. Shared form parts

Used across many forms. Build once on mobile.

**Phone field:** country-code dropdown (default +91) plus number.

**Address block:** Country, State (after country), District (after state), City (after district). Options come from `GET /master/countries`, `/master/states`, `/master/districts`, `/master/cities`.

**Document form (Estimate, Proforma, Sales Order, Delivery Challan, Sales Invoice)**

- Header: **Customer*** (search; shows phone and address below; "Add customer" quick-add), **Firm*** `[if multiFirm]`, S.No., No (prefix + number), document date.
- **GST bar:** With GST / Without GST `[if enableGst]`; when With GST, **GST Breakdown Type**: Intra-state (CGST + SGST) or Inter-state (IGST).
- **Items** ("Add Items & Pricing Details"). Columns:

  | Column | Condition |
  |---|---|
  | Item (web header reads "PROJECTS"; use **Item**) | Always |
  | Batch No | `[if batchNoEnabled]` |
  | Qty | Always |
  | GST (%) | `[if itemWiseTax and enableGst]` |
  | Price | Always |
  | Discount % and Amount | `[if itemWiseDiscount]` |
  | Total | Always |
  | Action (remove) | Always |

  Product picker shows Item name, SKU, Service tag, GST %, Incl./Excl. Tax, MRP `[if mrpEnabled]`, stock. "Wholesale" badge when the wholesale price applies.
- **Billing Summary:** Sub Total, Discount, Amount (After Discount), CGST + SGST or IGST (or "GST (Without GST): ₹0.00 (Exempt)"), Total GST, Freight / Shipping (invoice and purchase), Round Off, Grand Total.
- **Optional sections** (buttons "Add Terms & Conditions", "Add Description", "Add Document"): Terms & Conditions (open by default), Description / Notes, Attach Document / PDF. Delivery Challan also has Transport & Vehicle Information.

**Detail / preview** of each document: header (number, dates), Bill To / customer, items (#, Item & Description, Batch No, Qty, Unit Price, Discount (₹), GST (₹), Total (₹)), totals, Print and Download.

**History** (row action "View History"): timeline of changes.

---

## 6. Sale Management modules

### 6.1 Dashboard

- Banner: greeting.
- KPI cards: Total Receivable, Total Payable, Expenses, Sales Growth.
- Quick Actions: Add Item, Add Transaction, Calculator, New Sale.
- Inventory Stock Health & Critical Reorder: item, SKU, category, Shortage, pieces left, Min, **Order** button.
- Top Revenue Drivers (Products): rank, item, quantity sold, revenue, share %, Total.
- Sales Overview chart: Sales, Purchases, Profit; 6 Months / 1 Year / All Time.
- Collection Status: Fully Paid, Partial, Unpaid / Due (invoice counts), Outstanding Amount, Take Payment.
- API: `GET /commerce/sales/dashboard?period=this_month&months=6|12|all&include=kpis,salesVsPurchase,collectionStatus,modules,reportSummary,lowStock,topProducts,recent`

### 6.2 Inventory: Category

- Filters: search ("category name, code"), Status (All / Active / Inactive)
- Columns: CODE, CATEGORY NAME, STATUS, ACTIONS
- Row actions: View Details, Edit, Activate/Deactivate, Delete
- Form (Add / Edit Category): Category Name*, Status (Active / Inactive)
- API: `GET/POST /commerce/categories`, `GET/PUT/PATCH/DELETE /commerce/categories/{id}`

### 6.3 Inventory: Subcategory

- Filters: search, Category, Status
- Columns: CODE, CATEGORY, SUBCATEGORY, STATUS, ACTIONS
- Row actions: View Details, Edit, Activate/Deactivate, Delete
- Form: Category*, Subcategory Name*, Status
- API: `/commerce/subcategories` (same verbs as Category)

### 6.4 Inventory: Products (Items)

- Summary: Total Items, Products, Low Stock, Stock Value
- Filters: search ("item code, name, category, HSN"), Category `[if itemCategory]`, Status
- Columns: ITEM CODE, ITEM NAME (with HSN `[if hsnSacCode]`, Unit `[if itemUnits]`), CATEGORY, SUBCATEGORY, SALE PRICE (with tax type `[if itemWiseTax]`), PURCHASE PRICE, STOCK / UNIT (In/Low/Out of Stock `[if stockMaintenance]`), STATUS, ACTIONS
- Row actions: View Details, Edit, Activate/Deactivate, Delete
- Bulk: select rows → Bulk Operations: activate/deactivate; **Bulk Update Items** (tabs Pricing / Stock / Item Information); **Bulk Upload Items** (Excel; result: Rows in file, Created, Failed, row errors)
- **Form (Add / Edit Item)**. Item type is **Product** or **Service**.

  | Field | Condition |
  |---|---|
  | Category | `[if itemCategory]` |
  | Subcategory (clearable) | `[if itemCategory]` |
  | Item Name* | Always |
  | Item Code | Always (auto-generated) |
  | Item HSN | `[if hsnSacCode]` |
  | Unit (picker; Select Unit dialog: base/secondary units, Add Custom Unit with full and short name) | `[if itemUnits]` |
  | Item Image (Add Item Image) | Always |
  | MRP (label from settings) | `[if mrpEnabled]` |
  | Sale Price + With Tax / Without Tax | Tax type `[if itemWiseTax]` |
  | Disc. On Sale Price (Percentage / Amount (₹)) | `[if itemWiseDiscount]` |
  | Add Wholesale Price → Wholesale Price (+ tax type), Min Wholesale Qty | `[if Product and wholesalePrice]` |
  | Purchase Price + With Tax / Without Tax | Tax type `[if itemWiseTax]` |
  | Taxes (GST rate) | `[if itemWiseTax]` |
  | Description (label from settings) | `[if description]` |
  | Min Stock To Maintain | `[if Product and stockMaintenance]` |
  | Location (e.g. Warehouse A) | `[if stockMaintenance]` |
  | Batch & Lot Tracking: Batch No., Mfg. Date, Exp. Date | `[if Product and stockMaintenance]` and each flag |
  | Manufacturing Cost (₹), Raw Materials / BOM Notes | `[if Product and manufacturing]` |
  | Item Custom Fields | `[if any enabled custom field]` |

  There is **no Opening Stock field** in the item form.
- Detail (Item Details): Category, Sale Price, Purchase Price, Available Stock, Opening, Min Alert, Tax Rate, Location, Wholesale Pricing and Min Quantity `[if wholesale]`, Stock Batches (Qty)
- API: `GET/POST /commerce/products`, `GET/PUT/PATCH/DELETE /commerce/products/{id}`, `PATCH /commerce/products/bulk-status`, `PUT /commerce/products/bulk`, `POST /commerce/products/bulk-upload`; units `GET/POST /commerce/units`, `DELETE /commerce/units/{id}`; image analysis `POST /ai/products/analyze-image`

### 6.5 Inventory: Stocks

- Summary: Total SKUs, Healthy Stock, Low Stock Alert, Out of Stock, Total Valuation
- Filters: search ("product, SKU, category, subcategory, batch"), Category, Status (In Stock / Low Stock / Out of Stock); Download Report
- Columns: PRODUCT & SKU, CATEGORY, SUBCATEGORY, BATCH / LOT, AVAILABLE QTY, REORDER LEVEL, COST / UNIT, SELLING PRICE, TOTAL VALUE, STATUS, ACTIONS
- Row actions: View, Print Stock Slip, Download Stock Slip, Edit, View Batches, Stock Movement, Stock Adjustment
- **Stock Adjustment form:** Select Product*, Adjustment Action (add / deduct), Adjustment Quantity*, Select Batch / Lot `[if deduct or existing batch]` (default "Auto FIFO / General Lot"), New Batch Number (auto if blank), Mfg Date, Expiry Date, Reason / Reference (e.g. Physical Audit Count, Customer Return Correction), Remarks
- **Edit form:** Product Name, SKU Code, Category, Subcategory, Unit of Measure, Reorder Safety Level, Unit Cost Price (₹), Unit Selling Price (₹)
- **View:** Current Warehouse Stock, Active Batches, Unit Cost, Unit Selling Price; overview (Product Category, Product Subcategory, Reorder Safety Level, Total Asset Valuation, Gross Margin %)
- **Batches table:** Batch Number, Available Qty, Mfg Date, Expiry Date, Cost (₹), Selling (₹), Status
- **Stock Movement:** Date & Time, Transaction Type, Reference / Order #, Batch / Lot, Inflow / Outflow, Balance After, Remarks / Reason
- API: `GET /commerce/stocks`, `POST /commerce/stocks/adjust`, `GET /commerce/stocks/ledger`, `GET /commerce/stocks/batches`, `GET /commerce/stocks/low-stock`; edit saves with `PATCH /commerce/products/{id}`

### 6.6 Purchase: Supplier

- Summary: Total Suppliers, Total Accounts Payable, Active Suppliers
- Filters: search, Status (Active / Inactive / Blocked)
- Columns: SUPPLIER & CODE, CONTACT PERSON, CONTACT INFO, LOCATION, TOTAL PURCHASE, PAID / PAYABLE, STATUS, ACTIONS
- Row actions: View, Edit, View History, Delete
- Form: Supplier / Company Name*, Contact Person Name, Phone Number, WhatsApp Number, Email Address, Address, address block (5), Pincode, GST Number, PAN Number, Payment Terms (Immediate / Advance, 15, 30, 45, 60, 90, 120 Days), Credit Limit (₹), Status, Bank Name, Account Number, IFSC Code
- View tabs: Overview, Purchases, Returns, Outstanding Balance. Profile: Payable Balance, Total Purchases, Total Paid, Payment Terms, Credit Limit, Location, GSTIN, Code, Phone
- API: `GET/POST /work/suppliers`, `GET/PUT/PATCH/DELETE /work/suppliers/{id}`, `GET /work/suppliers/{id}/purchase-orders`

### 6.7 Purchase: Purchase Request

- Summary: Total Requisitions, Total Estimated Value, Pending Approvals
- Filters: search, Priority (Low / Medium / High / Urgent), Status (Draft / Pending Approval / Approved / Purchase Created / Rejected)
- Columns: REQUEST ID, REQUEST NO., REQUESTED BY, DEPARTMENT, ITEMS REQUESTED, PRIORITY, STATUS, ACTIONS
- Row actions: View, Edit, Print Request, Download Request, Duplicate, View History, Convert to Purchase, Delete; Approve / Reject (Rejection Reason)
- Form: Request Number (auto), Purchase Request No, Request Date*, Required Date, Requested By*, Department (Warehouse / Production, Operations, Logistics, IT & Infrastructure, Procurement, Marketing, Sales), Priority, Select Supplier, Business Justification / Notes
- Items ("Requested Items & Stock Levels"): Product, In Stock, Req Qty, Est. Cost, Required By
- View: Required By, Supplier, items (Product, Current Stock, Est. Unit Price, Total Est.), Approved By, Purchase ID
- API: `GET/POST /commerce/purchase-requests`, `GET/PUT/DELETE /commerce/purchase-requests/{id}`, `PATCH /commerce/purchase-requests/{id}/status`

### 6.8 Purchase: Purchase Bills

- Summary: Total Purchases, Today's Purchases, Pending Payments, Fully Paid, Received / Stocked
- Filters: search, Purchase Status (Pending / Approved / Ordered / Received / Cancelled), Payment Status (Paid / Partial / Unpaid), Supplier
- Columns: PURCHASE ID & DATE, PURCHASE NO., SUPPLIER, ITEMS, TOTAL AMOUNT, PAID, BALANCE, PAYMENT, STATUS, ACTIONS
- Row actions: View, Edit, Print Bill, Download Bill, Duplicate, Record Payment, Mark as Approved, Mark as Received (Inward Stock), Mark as Ordered, Cancel Order, View History, Convert to Return, Delete
- **Form:**

  | Field | Condition |
  |---|---|
  | Purchase Type: Without Purchase Request (Direct Bill) / With Purchase Request | Always |
  | Select Purchase Request (shows Requisition, Requested by, Dept, Required by, Items, Estimated Requisition Total) | `[if With Purchase Request]` |
  | Select Supplier* | Always |
  | Purchase Order / Bill No (auto) | Always |
  | Purchase Bill No | Always |
  | Purchase Date | Always |
  | Due Date | Always |
  | Firm | `[if multiFirm]` |
  | With GST / Without GST, GST Type | `[if enableGst]` |

- Items: # , Product Name, Batch No, Quantity, Purchase Price (and Sale Price), Discount % and amount, GST % and amount `[if With GST]`, Amount. "Add new product" dialog: Product Name, Product Code, Category, Unit of Measurement, HSN / SAC Code, Purchase Price (₹), Sale Price (₹), GST Tax Rate `[if enableGst]`
- Notes / Instructions
- Billing Summary: Freight / Shipping, Grand Total, Paid to Supplier (Payment mode, Paid Amount, split payments: "Add Payment Method"), Total Balance
- Payment History `[if editing or paid]`: Voucher / Ref #, Mode, Amount Paid, Status, Receipt
- Record Payment dialog: Supplier, Balance Due, Disbursed Amount (₹), Payment Mode, Remarks / Transaction Ref
- View: Supplier / Vendor, Bill #, items (Product Name, Batch No, Quantity, Purchase Price, Sale Price, Discount (₹), GST (₹))
- API: `GET/POST /work/purchase-orders`, `GET/PUT/DELETE /work/purchase-orders/{id}`, `PATCH /work/purchase-orders/{id}/status`; payment `POST /work/payments-out`; receiving stock `POST /commerce/stocks/adjust`; new product `POST /commerce/products`

### 6.9 Purchase: Purchase Return (Debit Note)

- Summary: Total Returns, Pending Review, Approved / Dispatched, Completed, Return Value
- Filters: search, Status (Requested / Approved / Dispatched / Completed / Rejected / Cancelled)
- Columns: RETURN ID & DATE, RETURN NO., ORIGINAL PURCHASE, SUPPLIER, ITEMS RETURNED, RETURN AMOUNT, STATUS, ACTIONS
- Row actions: View, Edit, Print Debit Note, Download Debit Note, Duplicate, Mark as Completed, Mark as Approved, View History, Delete
- Form: Debit Note / Return # (auto) and Return No, Purchase Order, PO Reference #, Supplier*, Return Date, Return Status, Notes / Debit Adjustment Remarks
- Items ("Return Line Items & Quantities"): Product Name, Batch No, Purchased, Return Qty*, Unit Price (₹), Reason, Remarks, Total (₹)
- API: `GET/POST /commerce/purchase-returns`, `GET/PUT/DELETE /commerce/purchase-returns/{id}`; stock `POST /commerce/stocks/adjust`

### 6.10 Purchase: Payment Out

- Summary: Total Paid Out, Paid Today, Online & Bank Paid, Cash Settlements
- Filters: search, Period (Today, All, This Month, Last Month, This Quarter, This Year, This Financial Year, Custom → Start Date, End Date), Status (Completed / Pending / Cancelled), Mode (Bank Transfer / UPI / Cash / Cheque / Card / Net Banking / Other)
- Columns: PAYMENT OUT ID, PAYMENT OUT NO., SUPPLIER / VENDOR, PAYMENT MODE, REFERENCE / UTR, AMOUNT PAID, STATUS, ACTION
- Row actions: View, Edit, Duplicate, Print Payment Out, Download Payment Out, View History, Cancel Payment Out
- Form (Record Payment Out): Supplier / Vendor*, Bill No, Payment Out No (auto + number), Payment Date, Payment Amount (₹)*, Payment Mode, Upload Receipt / Proof, Reference no, Notes
- View: Amount Paid, Vendor / Supplier, Linked Purchase Bill, Payment Mode, Reference / UTR, Payment Receipt / Proof
- API: `GET/POST /work/payments-out`, `GET/PUT/PATCH/DELETE /work/payments-out/{id}`

### 6.11 Purchase: Expense

- Summary: Total Expenses, Tax / GST Paid, Base Expenditure, Categories
- Filters: search, Period (as Payment Out), Category, Mode
- Columns: EXPENSE NO, CATEGORY, EXPENSE TITLE / PAYEE, PAYMENT MODE, REFERENCE / BILL, TAX AMOUNT, TOTAL AMOUNT, STATUS, ACTION
- Row actions: View, Edit, Print Expense Voucher, Download Voucher, View Attached Bill, Duplicate, View History, Delete
- Form (Add New / Edit Expense): Expense Voucher No, Expense Category*, Expense Date, Paid To / Payee Vendor (type a name or pick a supplier), Expense Title / Description, Payment Mode, Base Amount (₹)*, Tax / GST Rate `[if enableGst]`, Reference No / Transaction ID, Upload Receipt / Proof, Notes / Remarks. Live total: Base, Tax, Total
- Expense categories dialog: Category Name, Description; search, edit, delete
- API: `GET/POST /work/expenses`, `GET/PUT/PATCH/DELETE /work/expenses/{id}`, `GET/POST /work/expense-categories`, `GET/PUT/PATCH/DELETE /work/expense-categories/{id}`

### 6.12 Sales Hub: Customer

- Summary: Total Customers, Active Accounts, With Outstanding, Total Outstanding
- Filters: search ("name, code, phone, email, company"), Status (Active / Inactive), Type (Business / Individual), Outstanding (With Outstanding / Zero Balance)
- Columns: CUSTOMER ID, CUSTOMER NAME, CONTACT INFO, TOTAL SALES, AMOUNT PAID, AMOUNT PAID DATE, OUTSTANDING, CREDIT LIMIT, STATUS, ACTION
- Row actions: View, Edit, Assign Sales Representative, Create Sale, Activate/Deactivate, Delete Customer
- **Form:** Full Name / Contact Person*, Company Name (Optional), Gender, Customer Type, Account Status, Sales Representative, Primary Phone*, WhatsApp Number, Email Address, Address, address block (5), Pincode / ZIP, GSTIN (GST Number), PAN Number, Billing Address, "Shipping same as billing" switch, Shipping / Delivery Address `[if not same as billing]`, Credit Limit (₹), Payment Due Period, Existing Outstanding (₹), Preferred Payment, Notes / Internal Comments. A duplicate warning appears when phone/email match an existing customer ("Save Anyway").
- **View tabs:**
  - Overview: Total Invoiced, Total Paid, Current Outstanding, Credit Limit, Available, Payment Due Period, Mode, Sales Representative, company & contact information, credit policy & addresses, Internal Notes
  - Collections: Total Outstanding, Overdue Amount, Last Payment, Next Follow-up; Receivable Invoices (Invoice No, Due Date, Invoice Total, Paid Amount, Outstanding, Action: Collect / View); Collection Follow-ups; Promises to Pay
  - Quotations, Proformas (No, Valid Until, Amount, Status), Orders (No, Order Date, Due Date, Total Amount, Balance, Status), Challans (No, Vehicle, Amount, Status), Sales (Invoice No, Items, Grand Total, Paid, Balance, Payment Status, Status), Payments (Invoice No, Payment Date, Payment Method, Total Invoice, Amount Settled, Status), Returns (Return No, Invoice No, Items, Return Amount, Refund Status, Return Status)
  - Outstanding & Ledger: Opening Balance, Current Balance Receivable, Available Credit, Risk Level, activity timeline (debit/credit)
- **Assign Sales Representative:** Customer, Sales Representative, Assignment Type, Effective From, Notes
- **Bulk upload (CSV):** preview columns Status, Customer Code, Full Name, Mobile, Alt Mobile, DOB, Gender, Occupation, Issues / Notes; result Total In File, Created, Failed, row errors
- API: `GET/POST /commerce/customers`, `GET/PUT/PATCH/DELETE /commerce/customers/{id}`, `GET /commerce/customers/{id}/ledger`, `GET /commerce/customers/{id}/collection-timeline`, `POST /commerce/customers/bulk-upload`, `POST /commerce/collections/assign-customer`; tabs use the list endpoints of each document filtered by customer

### 6.13 Sales Hub: Sales Representative

- Summary: Total Representatives, Active Representatives, Total Outstanding, Total Collected
- Filters: search, Status (Active / Inactive)
- Columns: REPRESENTATIVE, CONTACT INFO, ASSIGNED CUSTOMERS, TOTAL INVOICES, OUTSTANDING, COLLECTION, STATUS, ACTIONS
- Row actions: View Details, Edit, Set as Active/Inactive, Delete Representative
- Form: Full Name*, Mobile Number*, Email Address, Designation (Optional), Status
- View: Has Login badge, Assigned Customers, Total Invoices, Total Invoiced, Collection Rate; tab Assigned Customers (CUSTOMER, PHONE, INVOICES, OUTSTANDING) → customer drill-down (Invoices Generated, Total Amount, Paid Amount, Outstanding; INVOICE NO, INVOICE DATE, DUE DATE, TOTAL AMOUNT, PAID AMOUNT); tab Payments Collected (RECEIPT ID, CUSTOMER, INVOICE, MODE, REF / TXN NO, AMOUNT COLLECTED)
- API: `GET/POST /commerce/sales-representatives`, `GET/PUT/PATCH/DELETE /commerce/sales-representatives/{id}`, `GET /commerce/sales-representatives/{id}/portfolio`, `GET /commerce/collections/history`

### 6.14 Sales Hub: Estimate / Quotation

- Summary: Total Quotations, Open Estimates, Converted Invoices
- Filters: search ("customer name, estimate #"), Period (All Time / Today / This Week / This Month / Last Month / This Quarter / This Year), Status (Open / Converted / Cancelled)
- Columns: ESTIMATE ID, ESTIMATE NO., CUSTOMER NAME, CREATED DATE & TIME, CONVERTED DATE & TIME, AMOUNT, BALANCE, STATUS, ACTIONS
- Row actions: View/Edit, Duplicate, Print Quotation, Download Estimate, Mark as Cancelled / Mark as Open, Delete; Convert
- Form (section 5): Customer*, Firm `[if multiFirm]`, Estimation S.No., Estimation No, Estimation Date, State of supply `[if enablePlaceOfSupply]`, Valid Upto, items, Terms & Conditions, Quotation Description / Notes `[optional]`, Attach Document / PDF `[optional]`
- Convert dialog: Convert To Document Type (Sale Invoice / Sale Order / Delivery Challan / Proforma; only stages not yet done), Payment / Document Due Date
- API: `GET/POST /commerce/quotations`, `GET/PUT/PATCH/DELETE /commerce/quotations/{id}`, `PATCH /commerce/quotations/{id}/status`, `POST /commerce/quotations/{id}/convert` (`targetType`: `Invoice` | `Order` | `Proforma` | `Challan`)

### 6.15 Sales Hub: Proforma Invoice

- Summary: Total Proformas, Converted, Open
- Filters: search, Period, Status (Open / Converted / Cancelled)
- Columns: PROFORMA ID, PROFORMA NO., CUSTOMER NAME, CREATED DATE & TIME, CONVERTED DATE & TIME, AMOUNT, BALANCE, STATUS, ACTIONS
- Row actions: View/Edit, Duplicate, Print Proforma, Download Proforma, Mark as Cancelled / Mark as Open, Delete; Convert to Sale Order / Delivery Challan / Sale Invoice
- Form: Customer*, Firm `[if multiFirm]`, Proforma S.No., Proforma No, Invoice Date, State of supply `[if enablePlaceOfSupply]`, Valid Upto, items, Terms & Conditions, Proforma Description / Notes `[optional]`, Attach Document / PDF `[optional]`
- API: `GET/POST /commerce/proformas`, `GET/PUT/PATCH/DELETE /commerce/proformas/{id}`, `PATCH /commerce/proformas/{id}/status`, `POST /commerce/proformas/{id}/convert`

### 6.16 Sales Hub: Sales Order

- Summary: Total Sale Orders, Open / Pending Orders, Converted / Invoiced, Cancelled Orders
- Filters: search ("customer name, order no, phone"), Period (This Month / Last 30 Days / This Quarter / This Financial Year / All Time), Status (Open / Converted / Completed / Cancelled)
- Columns: SALE ORDER ID, SALE ORDER NO., CUSTOMER NAME, CREATED DATE & TIME, CONVERTED DATE & TIME, TOTAL AMOUNT, BALANCE, TYPE, STATUS, ACTION
- Row actions: View/Edit, Duplicate, Print Order, Download Order, Mark as Cancelled, Delete; Convert to Delivery Challan / Sale Invoice
- Form: Customer*, Firm `[if multiFirm]`, Sale Order S.No., Sale Order No, Order Date, State of supply `[if enablePlaceOfSupply]`, items, Terms & Conditions, Order Description / Notes `[optional]`, Attach Document / PDF `[optional]`. (Due date is set automatically to order date + 14 days and is not shown in the form.)
- View: Order Date, Delivery Due, Customer Details, Order Details, items
- API: `GET/POST /commerce/orders`, `GET/PUT/PATCH/DELETE /commerce/orders/{id}`, `PATCH /commerce/orders/{id}/status`, `POST /commerce/orders/{id}/convert`, `POST /commerce/orders/bulk-convert`; batches `GET /commerce/stocks/batches`

### 6.17 Sales Hub: Delivery Challan

- Summary: Total Challans, Ready for Delivery, Delivered / Converted, Cancelled Challans
- Filters: search ("customer name, challan no, vehicle"), Period, Status (Open / Converted / Delivered / Cancelled)
- Columns: DELIVERY CHALLAN ID, DELIVERY CHALLAN NO., CUSTOMER NAME, CREATED DATE & TIME, CONVERTED DATE & TIME, TOTAL AMOUNT, STATUS, ACTION
- Row actions: View/Edit, Duplicate, Print Challan, Download Challan, Mark as Cancelled, Delete; Convert to Sale Invoice
- Form: Customer*, Firm `[if multiFirm]`, Challan S.No., Challan No, Challan Date, State of supply `[if enablePlaceOfSupply]`, items (Dispatched Qty), Terms & Conditions, Challan Description / Gate Pass Notes `[optional]`, Transport & Vehicle Information `[optional]`: Vehicle No., Driver Name, Driver Phone; Attach Document / PDF `[optional]`
- View: Challan No, Vehicle No, Driver, Consignee / Customer, Dispatch Details, items, "Authorized Signatory"
- API: `GET/POST /commerce/challans`, `GET/PUT/PATCH/DELETE /commerce/challans/{id}`, `PATCH /commerce/challans/{id}/status`, `POST /commerce/challans/{id}/convert`, `POST /commerce/challans/bulk-convert`

### 6.18 Sales Hub: Sales Invoice

- Summary: Total Sales, Today's Sales, Pending Payments (Outstanding balance), Completed, Cancelled
- Filters: search ("invoice #, customer, rep, product"), Sale Status (Draft / Confirmed / Cancelled), Payment (Paid / Partial / Unpaid / Pending), Customer, Sales Rep
- Columns: INVOICE ID, INVOICE NO., CUSTOMER, CREATED DATE & TIME, CONVERTED DATE & TIME, ITEMS, TOTAL AMOUNT, PAID / BALANCE, PAYMENT, STATUS, ACTIONS
- Row actions: View/Edit, Duplicate, Print Invoice, Download Invoice, View History, Receive Payment, Assign Sales Rep, Convert To Return, Delivery Challan, Cancel Invoice, Delete
- Also: "Add from Sale Orders / Delivery Challans" (attach orders or challans to a new invoice)
- **Form (New Sale / Edit Sale):**
  - Customer*, Customer Name, Invoice S.No. (auto), Invoice No, Date, Expiry Date, Email Communications, Contact Number, Address, Firm `[if multiFirm]`
  - Customer credit panel (when a customer is chosen): Credit Limit, Current Outstanding, Available Credit
  - Note
  - GST bar, items, Notes / Instructions
  - Billing Summary with Freight / Shipping and Round Off
  - Payment Received `[new invoices only]`: Payment mode, Paid Amount, split payments ("Add Payment Method", Payment amount), Total Balance
  - Payment History when editing: Date & Time, Payment ID, Payment Method, Reference / Txn No., Amount, Status, Recorded By
- Record payment (Receive Payment): Payment Details (amount, method, reference number), Payment Date, Payment Notes
- Assign Sales Rep: Invoice #, Sales Representative, Collection Status, Next Follow-up Date (Optional)
- Stock rule: block on negative stock when `stopSaleOnNegativeStock` and `stockMaintenance` are on. Unsaved bills are kept as drafts.
- API: `GET/POST /commerce/invoices`, `GET/PUT/PATCH/DELETE /commerce/invoices/{id}`, `PATCH /commerce/invoices/{id}/status`, `GET /commerce/invoices/{id}/pdf`; payment `POST /commerce/payments-in`; drafts `/commerce/document-drafts`; assign `POST /commerce/collections/assign-customer`

### 6.19 Sales Hub: Payment-In

- Summary: Total Collections, Cash In Hand, Online / Digital, Avg. Receipt Size
- Filters: search ("customer name, receipt #, phone, remarks"), Period (This Month / Today / Yesterday / This Week / Last Month / This Quarter / This Year / All Time), Payment Mode, Customer
- Columns: PAYMENT IN ID, PAYMENT IN NO., CUSTOMER NAME, PAYMENT TYPE, AMOUNT RECEIVED, DESCRIPTION, ACTIONS
- Row actions: View/Edit, Duplicate, Print Receipt, Download Receipt, View History, Void / Delete
- Form: Customer Name* (quick-add customer: Customer Name, Company / Firm Name, Phone Number), Firm `[if multiFirm]`, Payment In S.No (auto), Payment In No, Payment Date, Linked Invoice, Payment Mode, Received Amount (₹)*, Cheque / UPI / Ref No., Description / Remarks, Receipt Photo / Attachment
- History view: Amount Received, Receipt Date, Payment In No, Invoice, Reference No, Firm, Sales Rep, Mode
- Payment-In Settings drawer: General, Discount during Payments, Link Payments to Invoices
- Payment modes: Cash, Cheque, Bank Transfer, UPI, Card, Online Payment
- API: `GET/POST /commerce/payments-in`, `GET/PUT/PATCH/DELETE /commerce/payments-in/{id}`

### 6.20 Sales Hub: Sales Return

- Filters: search ("customer name, return #, remarks"), Period, Status (Approved / Received / Refunded / Requested / Rejected)
- Columns: SALES RETURN ID, SALES RETURN NO., CUSTOMER NAME, CATEGORY / ITEM, TYPE, TOTAL, REFUNDED/PAID, BALANCE, STATUS, ACTION
- Row actions: View/Edit, Duplicate, Print Return, Download Return, View History, Void / Delete
- Form: Customer Name* (shows Customer Balance), Firm `[if multiFirm]`, Return Date, Sales Return No. (auto) and Return No, Original Invoice, items (Item Name, Batch No, Sold Qty, Return Qty, Unit Price, Reason, Refund Amount), Refund Method (includes "Store Credit (Customer Ledger)"), Refund Status, Remarks / Notes
- View: Customer Details, Return Information, items (#, Returned Item, Price, Total (₹))
- No "credit note" wording or fields on this screen (product decision)
- API: `GET/POST /commerce/returns`, `GET/PUT/PATCH/DELETE /commerce/returns/{id}`, `PATCH /commerce/returns/{id}/status`

### 6.21 Sales Hub: Collections

- Summary: Total Outstanding, Total Collected
- Filters: search ("customer name, phone number, invoice #"), Sales Representative, Due Date (Overdue (Past) / Due Today / Upcoming (Future) / Due This Month / Specific Date), Payment Status (Upcoming / Overdue / Partially Paid / Paid)
- Columns: CUSTOMER NAME, INVOICES, DUE DATE, TOTAL AMOUNT, PAID AMOUNT, OUTSTANDING AMOUNT, SALES REPRESENTATIVE, COLLECTION STATUS, ACTIONS
- Status badges: Paid, Overdue, Partially Paid, Due Today, Upcoming
- Actions: Record Payment, View Payment History, customer invoices list
- Record Payment: shows Customer Name, Invoice Number, Invoice Amount, Previously Paid, Current Outstanding, Sales Representative; fields Payment Amount (₹)*, Payment Date, Payment Method, Transaction Reference (Optional), Notes (Optional)
- Customer invoices: Invoices, Total Amount, Total Paid, Total Outstanding; Invoice Date, Due Date, Invoice Amt, Paid Amt, Outstanding, Actions; invoice items (Item, Qty, Rate, Total)
- Payment History: Receipt No, Invoice No, Payment Date, Method, Reference, Notes, Amount, Status
- API: `GET /commerce/collections/dashboard-metrics`, `GET /commerce/collections/invoices`, `GET /commerce/collections/customer-assignments`, `GET /commerce/collections/history`, `POST /commerce/sales/collections/record-payment`

### 6.22 Cash & Bank: Bank Accounts

- Summary: Active Bank Accounts, Bank / UPI Receipts In, Total Bank Balance
- Accounts list (search by account/amount), Default badge; detail: Bank, A/C, IFSC
- Transactions: filter by type; columns Type, Name / Document, Mode, Amount; actions Deposit, Withdraw from Bank, Transfer, Balance Adjustment
- **Form (Add / Edit Bank Account):**

  | Field | Condition |
  |---|---|
  | Account Display Name* | Always |
  | Opening Balance | Always |
  | As of Date | Always |
  | "Print Bank Details on Invoices" switch | Always |
  | Account Number | `[if Print Bank Details on Invoices]` |
  | IFSC Code | `[if Print Bank Details on Invoices]` |
  | Bank Name | `[if Print Bank Details on Invoices]` |
  | Account Holder Name | Always |
  | Branch Name | Always |
  | Account Type | Always |

- Deposit / Withdraw / Transfer / Adjust dialog: To Bank Account `[transfer]`, Adjustment Type `[adjust]`, Date, Amount (₹)*, Description / Note
- API: `GET/POST /platform/organization-banks`, `PUT/DELETE /platform/organization-banks/{id}`, `GET /platform/organization-banks/{id}/transactions`, `POST .../{id}/deposit`, `POST .../{id}/withdraw`, `POST /platform/organization-banks/transfers`

### 6.23 Cash & Bank: Cash In-Hand

- Summary: Current Cash Balance, Total Cash Inflow, Total Cash Outflow
- List (search): particulars, type / source, flow (Cash Received / Cash Disbursed), payment mode, amount, date; actions View Details, View Source, Edit, Reverse Entry, Print
- Form (Adjust Cash In-Hand): Transaction Type, Date, Bank Account*, Amount (₹)*, Description / Note
- Reverse: shows Original Date, Original Type, Original Amount, Description; field Reversal Reason (optional)
- Detail: Reference / Document No, Party / Account, Payment Mode, Description / Notes
- API: `GET /commerce/cash-in-hand/ledger`, `GET/POST /commerce/cash-in-hand`, `PUT /commerce/cash-in-hand/{id}`, `POST /commerce/cash-in-hand/{id}/reverse`

### 6.24 Firms `[if multiFirm]`

- Filters: search ("name, code, mobile number"), Status (Active / Inactive / Suspended)
- Columns: FIRM NAME & CODE, SUB-ORGANIZATION, BRANCH, MOBILE NUMBER, STATUS, CREATED DATE, ACTIONS
- Row actions: View, Edit, Activate/Deactivate, Suspend/Resume, Delete
- Form: Firm Logo (upload), Select Sub-Organization, Branch, Firm Name*, Firm Code (auto), Mobile Number, GST Number, Status (Active / Inactive / Suspended), Address
- View: Phone No., Email ID, Business Type / Category, Business Address, Business Description, Authorized Signature (shown only if the data exists; there are no inputs for these in the form)
- API: `GET/POST /firms`, `GET/PUT/PATCH/DELETE /firms/{id}`, `PATCH /firms/{id}/status`

### 6.25 Sale Report

Report picker by category; each report has a date range and Customers / Suppliers filters where relevant, plus print/download. Data comes from the matching list endpoints and `GET /commerce/sales/report-summary`.

| Category | Reports |
|---|---|
| Sales | Sales Performance & Analytics, Sales by Customer, Customer Statement (Ledger), All Parties Balance Report, Party Report by Items, Party Wise Profit & Loss, Estimate & Quotation Report, Proforma Invoice Report, Sales Order Report, Delivery Challan Report, Sales Return Report, Order Transaction & Item Report |
| Purchase | Purchase Summary & Analytics, Purchase by Supplier, Supplier Statement (Ledger), Purchase Request Report, Purchase Return / Debit Note Report, Payment Out Report |
| Inventory | Stock Summary & Valuation, Low Stock & Reorder Alert, Item Stock Movement, Item Detail Register, Item Report by Party, Item Wise Profit & Loss, Item Wise Discount, Category-wise Stock & Sales |
| Collections | Collection Report, Customer Aging Report, Payment Receipts Report (Payment-In), Sales Rep Collection Report, Bank Statement |
| Expense | Expense Summary Report, Expense Category Summary, Expense Transactions / Items |
| Tax | GST Slabs Summary (GSTR-1), GST Rate Report, GST Transaction Report, Sale Summary by HSN, SAC Service Report, Discount Report, TDS / TCS & 27EQ Summary |
| Transaction | All Transactions, Day Book, Sales Invoice Report, Purchase Bills Report, Bill-Wise Profit, Profit & Loss Statement, Cashflow Statement, Balance Sheet Overview |

---

## 7. Client Management modules

### 7.1 Dashboard

| User | Shows | API |
|---|---|---|
| Org Admin | Clients, Total Leads, Active Subscriptions, Revenue Collected, Outstanding; Quotations, Invoices, Total Invoiced, Outstanding (last 12 months); Report Period; Refresh | `GET /platform/dashboard/overview/organization` |
| Sub-Org Admin | Products, Clients, Revenue Collected, Pending Amount, Overdue Amount, Active Subscriptions; Quotations/Invoices panel | `GET /platform/dashboard/overview/sub-organization` |
| Branch Admin | Collected, Pending, Overdue, Products; lead funnel, monthly counts, payment and subscription stats, upcoming follow-ups and expiries; Quotations/Invoices panel | Built from `/platform/leads`, `/platform/clients`, `/subscriptions`, `/platform/payments`, `/products`, `/platform/quotes`, `/platform/invoices` |

### 7.2 Products

- Filters: search ("product name, code, tagline"), Status (Active / Inactive / Suspended)
- Columns: PRODUCT AND CODE, TOTAL PLANS, STATUS, CREATED DATE, TOTAL CLIENTS AND LEADS, ACTIONS
- Row actions: View, Edit, Set Active/Inactive, Suspend/Resume, Delete
- Form: Select Sub-Organization, Select Branch, Product Code (auto), Product / Org Name*, Status
- View: Organization, Sub-Organization, Branch, Product / Org Code, GST Number, PAN Number, Created Date, Location / HQ City, Contact Person, Contact Phone, WhatsApp Number, Official Email, Address
- API: `GET/POST /products`, `GET/PUT/PATCH/DELETE /products/{id}`, `PATCH /products/{id}/status`

### 7.3 Clients & leads (two tabs)

**Clients tab**
- Filters: search, Status (Active / Onboard / Inactive / Suspended)
- Columns: CLIENT, CONTACT PERSON, BUSINESS NAME, CONTACT, STATUS, PRODUCTS, ACTIONS
- Row actions: Edit Client, View Details, Inactive (and back), Delete
- Form (Create / Edit Client Profile): Sub-Organization (fixed for sub-org users), Branch, Client Code (auto), Client Name*, Client Business, Contact Person, Phone Number*, WhatsApp Number, Email, GST Number, PAN Number, Product Selection, address block (5), Pincode, Address, **Document Uploads** (Our Document / Client Document)
- View: Client Name, Client Business, Contact Person, Phone Number, WhatsApp Number, GST Number, PAN Number, Product, Organization, Sub-Organization, Branch, Country, State, District, City, Address

**Leads tab**
- Filters: search, Status (Open / Contacted / Qualified / Converted to Client / Inactive / Lost)
- Columns: LEAD NAME AND CODE, CONTACT PERSON, CONTACT DETAILS, LEAD SOURCE, PRODUCT INTEREST, ACTION (shows "Assigned" staff when set)
- Row actions: Edit Lead `[if not converted]`, View Details, mark Inactive / Lost / Converted to Client, Convert to Active Client, Delete
- Form (Add / Edit Lead): Sub-Organization, Branch, Lead Code (auto), Lead Name*, Contact Person Name, Designation, Phone Number*, WhatsApp Number, Email, Date, Lead Source, Product Interest, Current Status, address block (5), Pincode, Address, Feedback
- View: Lead Name, Contact Person Name, Designation, Lead Source, Product Interest, Current Status, Feedback

- API: leads `GET/POST /platform/leads`, `GET/PUT/PATCH/DELETE /platform/leads/{id}`, `PATCH /platform/leads/{id}/status`, `POST /platform/leads/{id}/convert`; clients `GET/POST /platform/clients`, `GET/PATCH/DELETE /platform/clients/{id}`, `PATCH /platform/clients/{id}/status`

### 7.4 Quotations

- Filters: search, Organization `[Super Admin]`, Status
- Columns: CLIENT / CUSTOMER (or ORGANIZATION for Super Admin), CREATED DATE, EXPIRY DATE, STATUS, actions
- Row actions: view, edit, Convert to Proforma (or "Converted"), delete
- Form: Company Details (Company Logo, Company Name, Tax ID / GSTIN, PAN Number, Registered Address, Phone Number, Email Address; editable by Super Admin only), Quotation Serial Number (auto), Quotation Number, Quotation Date, Created Date, Due Date, Bill To (Client / Customer, with "Add Client" for non-Super Admin), items (Item / service title, optional description, Qty, GST (%), Price, Discount, Total), Scope / Notes
- View: Billing From, Billing To, Service Details (#, Item, GST, Qty, Rate, Subtotal, Discount, CGST, SGST, Total)
- Statuses: Draft, Accepted, Sent, Expired, Declined, Converted
- API: `GET/POST /platform/quotes`, `GET/PUT/DELETE /platform/quotes/{id}`, `POST /platform/quotes/{id}/convert-to-proforma-invoice`; company details `GET /auth/admin/super-admin-details/default`

### 7.5 Proforma Invoices and Invoices

New (one form for both; labels say "Proforma" or "Invoice"):
- Company Details (as Quotations)
- Metadata: Serial Number (auto), Number, Created Date, Due Date, Reference Number
- Bill To: Client / Customer ("Add Client" for non-Super Admin)
- Items: Item / service title, optional description, HSN Code, Qty, GST (%), Price, Discount, Total
- Bank Account Details: Select Bank Account, or add one (Bank Name, Account Holder Name, Account Number, IFSC / SWIFT, Account Type, Branch Name, UPI ID (Optional))
- Invoice Summary: Grand Total
- Button: Generate & Save (or Update & Save)

Lists:
- Filters: Organization `[Super Admin]`, Status (Draft / Sent / Approved / Converted / Cancelled / Partially Paid / Paid / Overdue)
- Columns: ID, NUMBER, CLIENT / CUSTOMER, DATE, CREATED DATE, DUE DATE, GRAND TOTAL, PAID AMOUNT `[invoices only]`, STATUS, ACTIONS
- Row actions: view/print, change status (Draft / Send / Approved / Cancelled), Convert to Invoice `[proforma]`, Record Payment / Mark as Paid `[invoice, unpaid]`, Payment History `[invoice, paid or partial]`, delete
- Payment History: S.No, Payment Mode, Transaction ID, Payment Date, Status, Note, Amount

API: `GET/POST /platform/proforma-invoices`, `GET/PUT/DELETE /platform/proforma-invoices/{id}`, `POST /platform/proforma-invoices/{id}/convert-to-invoice`; `GET/POST /platform/invoices`, `GET/PUT/DELETE /platform/invoices/{id}`, `GET/POST /platform/invoices/{id}/payments`; banks `/platform/organization-banks`

### 7.6 Payments (list and view only)

- Summary: Total Revenue Collected, Pending & Overdue Receivables, Total Payment Entries
- Filters: Status (Paid / Pending / Overdue)
- Columns: INVOICE NUMBER, CUSTOMER NAME, TOTAL AMOUNT, PAID AMOUNT, OUTSTANDING, PAYMENT MODE, TRANSACTION ID, PAYMENT DATE, STATUS, ACTION
- View: Total Amount, Paid, Outstanding, Status; Payment Mode, Transaction ID, Payment Date, Payment Time, Status, Notes; Delete
- **No create form** (see section 11)
- API: `GET /platform/payments`, `GET/DELETE /platform/payments/{id}`

### 7.7 Subscriptions (client subscriptions)

- Filters: search, Product, Status (Active / Expiring Soon / Expired / Cancelled)
- Columns: SUBSCRIPTION & CLIENT, CONTACT INFO, PRODUCT & OFFERING, PLAN & PRICING, STATUS & CYCLE, NEXT RENEWAL
- Form (Assign Subscription): Select Customer*, Target Product*, Billing Cycle (Monthly / Quarterly / Half-Yearly / Yearly), Agreed Fee Amount (₹), Start Date, Renewal Date, Status, Notes / Contract Info
- Plans view per product: plan cards with features
- API: `GET/POST /subscriptions`, `GET/PUT/DELETE /subscriptions/{id}`, `PATCH /subscriptions/{id}/status`, `POST /subscriptions/{id}/renew`; plans `GET /products/{productId}/plans`

### 7.8 Reports & Analytics (admins)

- Total Revenue, Lead Conversion Rate, Avg. Revenue per Client, Collection Rate, monthly breakdown (₹ INR); Report Period; Refresh
- API: `GET /platform/dashboard/reports/analytics`

---

## 8. Shared modules

### 8.1 Sub Organization (Org Admin; Super Admin sees "Organizations")

- Filters: Status (Active / Inactive / Suspend)
- Columns: SUB ORGANIZATION & CODE, SUB ORGANIZATION TYPE, CONTACT INFO, SUBSCRIPTION PLANS, CITY, STATUS, CREATED DATE, ACTION
- **Add** button: hidden for Org Admins (Super Admin only). Org Admins can view, edit, activate/deactivate, suspend/resume and delete.
- Form: logo upload, name*, company type, code (auto), GST Number, PAN Number, Contact Person Name, Contact Phone, Official Email, Password (show/hide), Sub-Organization Support (Enabled / Disabled), address block (5), Pincode, Add Signature (upload), Address
- View: Organization Type, Registration Type, GST Number, PAN Number, Industry / Domain, City, Country, State, District, Pincode, Contact Person, Contact Phone, WhatsApp Number, Official Email, Address, Admin Login, Branches
- API: `GET/POST /platform/sub-organizations`, `PATCH /platform/sub-organizations/{id}`, `PATCH /platform/sub-organizations/{id}/status`

### 8.2 Branches (admins except Branch Admin)

- Filters: search ("name, code, contact person"), Status (Active / Inactive / Suspended)
- Columns: BRANCH & CODE, SUB-ORGANIZATION & TYPE, CONTACT PERSON, CONTACT INFO, CITY, STATUS, CREATED DATE, ACTIONS
- Row actions: View, Edit, Activate/Deactivate, Suspend/Resume, Delete
- Form: Select Sub-Organization*, Branch Name*, Branch Code (auto), Branch Type, Contact Person Name, Mobile Number, WhatsApp Number, Email, Password (show/hide), Status, address block (5), Pincode, Address
- View: Branch Name, Branch Code, Suite Type, Organization, Sub-Organization, GST Number, Created Date, Contact Person, Mobile Number, WhatsApp Number, Official Email, City, Country, State, District, Pincode, Branch Type, Address
- API: `GET/POST /branches`, `PATCH /branches/{id}`, `PATCH /branches/{id}/status`, `DELETE /branches/{id}` (the web falls back to `/platform/branches`)

### 8.3 Reminders

- Mark All Read; search; Status (Unread / Read); Category
- Columns: NOTIFICATION, CATEGORY, PRIORITY, DATE & TIME, STATUS, ACTIONS (Mark as Read)
- Type follows the suite (`SALES` / `CLIENT`)
- API: `GET /admin-notifications`, `GET /admin-notifications/unread-count`, `PATCH /admin-notifications/{id}/read`, `PATCH /admin-notifications/read-all`

### 8.4 Announcements (inbox; everyone except Super Admin)

- Search, Status (Unread / Read)
- Columns: SUBJECT & THEME, SENT DATE, ATTACHMENT, STATUS, ACTIONS; open shows the message and Download for attachments
- API: `GET /platform/announcements/inbox`, `GET /platform/announcements/inbox/unread-count`, `GET /platform/announcements/inbox/{id}`, `PATCH /platform/announcements/inbox/{id}/read`

### 8.5 AI Copilot

- Chat ("Message the Copilot"), Attach image, Copy answer, suggested actions ("One tap runs it")
- Side panel tabs: History (search chats, delete), Favorites (star), Tasks (Pending / In progress / Done / Failed / Skipped)
- Confirmation cards for actions ("Nothing happens until you confirm"; Confirm / Delete), email preview (From, Reply-to, To, CC, BCC, Subject, Scheduled for, Recipients)
- API: `POST /ai/chat`, `GET /ai/capabilities`, `GET /ai/conversations`, `GET /ai/conversations/{id}/messages`, `PATCH/DELETE /ai/conversations/{id}`, `GET /ai/actions/{id}`, `POST /ai/actions/{id}/confirm|cancel|recheck`, `GET /ai/tasks`, `GET /ai/tasks/{id}`, `POST /ai/tasks/{id}/resume|cancel`

---

## 9. Settings (admins only)

| Tab | Sale Management | Client Management | Super Admin |
|---|---|---|---|
| General | ✓ | – | – |
| Account | ✓ | ✓ | ✓ |
| Permission | ✓ | ✓ | ✓ |
| Staff | ✓ | ✓ | – |
| Item | ✓ | – | – |
| Taxes & GST | ✓ | – | – |
| Numbering & Prefix | ✓ | ✓ | ✓ |
| WhatsApp Integration | – on mobile (no API, see 11) | – | – |
| Activity Logs | ✓ | ✓ | ✓ |

Suite-specific endpoints take `suite` = `PLATFORM` | `CLIENT_MANAGEMENT` | `SALES_MANAGEMENT`.

| Tab | Fields in the UI | API |
|---|---|---|
| General | **Application:** GSTIN Number, Stop Sale on Negative Stock, Customers P.O. Details on Transactions, E way bill no. **More Transactions:** Estimate/Quotation, Proforma Invoice, Sale/Purchase Order, Delivery Challan, Expenses, Sales Representative, Collections. **Multi Firm** switch and default firm | `GET/PUT/PATCH /settings/general` |
| Account | Profile Photo, Full Name, Email Address, Mobile Number; Change Password: Current Password, New Password (min 8), Confirm New Password | `GET/PUT/PATCH /settings/account`, `PUT /settings/account/password` |
| Permission | Search, Status. Columns: SERIAL NO, ROLE NAME, TYPE (System / Custom), CREATED DATE, STATUS, ADMIN ACCESS, ACTION (View / Edit / Delete). Form: Role Name*, Role Status, Admin Access, Description; module grid: MODULE ACCESS, ADD, VIEW, EDIT, DELETE, APPROVAL, ALL ACCESS, NO ACCESS | `GET/POST /settings/roles`, `GET/PUT/PATCH/DELETE /settings/roles/{id}` |
| Staff | Search, Status (Active / Invited / Inactive). Columns: Member Name, Email & Phone, Role / Department, Status, Actions. Form: Full Name*, Email Address*, Phone, Department, Status, Role (Optional, when roles exist) | `GET/POST /settings/staff`, `GET/PUT/PATCH/DELETE /settings/staff/{id}` |
| Item | The 14 editable rows in 4.2, plus Item Custom Fields (Field label, Custom field type Text / Number / Date, Required, Show in invoice print) | `GET/PUT /settings/item`, `POST /settings/item/reset` |
| Taxes & GST | Enable GST, Enable HSN/SAC Code, Enable Place of Supply; Tax Rates (Add New Tax Rate: Tax Rate Name, Rate (%)) | `GET/PUT/PATCH /settings/taxes`, `GET/POST /settings/tax-rates`, `PUT/PATCH/DELETE /settings/tax-rates/{id}` |
| Numbering & Prefix | Transaction Prefixes per document (Invoice, Proforma, Payment, Quotation, Sale Estimation, Sale Proforma Invoice, Sale Invoice, Sales Order, Delivery Challan, Payment In, Sales Return, Purchase Request, Purchase Bill, Purchase Return, Payment Out), Add prefix, Firm `[if multiFirm]`, Reset, Save | `GET/PUT/PATCH /settings/numbering`, `POST /settings/numbering/reset`, `POST /settings/numbering/prefixes`, `DELETE /settings/numbering/prefixes/{prefix}` |
| Activity Logs | Search. Columns: TIMESTAMP, USER, ACTION, MODULE / TARGET, IP ADDRESS, STATUS | `GET /settings/activity-logs` |

---

## 10. Super Admin modules

Probably not needed on mobile; listed for completeness.

| Module | UI | API |
|---|---|---|
| Organizations | As 8.1 with "Add New Organization" and ORGANIZATION TYPE column | `GET/POST /platform/organizations`, `GET/PATCH/DELETE /platform/organizations/{id}`, `PATCH .../{id}/status` |
| Subscription Plans | Columns PLAN NAME, PRICE, TOTAL PRICE WITH GST, BILLING CYCLE, PLAN TYPE; search, Status | `GET/POST /platform/subscription-plans`, `GET/PUT/DELETE /platform/subscription-plans/{id}` |
| Organization Subscriptions | Columns ORGANIZATION, PLAN, START DATE, EXPIRY DATE, AMOUNT, STATUS, ACTION; form: Select Organization, Subscription Plan, (custom: Organization Name, Organization Code, Industry), Fee Amount (₹), Next Renewal Date, Discount (₹), GST Rate (18% / 12% / 5% / 0%), Amount with GST (₹), Contact Person, Email Address, Phone Number, Bonus Month, Notes & Terms | `GET/POST /platform/organization-subscriptions`, `GET .../{id}`, `POST .../{id}/renew`, `POST .../{id}/cancel` |
| Quotations, Proforma, Invoices | As 7.4–7.5, issued by YAA Creations; Company Details editable | as above, plus `PATCH /auth/admin/super-admin-details/{id}` |
| Announcements (send) | Compose, templates, recipients, attachments, AI draft | `/platform/announcements`, `/platform/announcement-templates` |

---

## 11. Not in the web UI: remove from mobile

### 11.1 Modules and screens

| Item | Status on web |
|---|---|
| Work Management (Content Planner, Today's Tasks) | Removed from the menu |
| Employees | Route exists, not in any menu (staff is managed in Settings → Staff) |
| Pending Dues | Redirects to Collections |
| Customer Assignments, Invoice Assignments, Follow-ups as separate screens | Redirect to Collections |
| Inventory Report, Sales Report as separate screens | Redirect to Sale Report |
| "Billing" menu groups (Parties, Items & Inventory, Purchase & Bills) | Defined, never shown |
| WhatsApp Integration settings | Static sample values, no API; do not build |

### 11.2 Dialogs that exist in code but can never open

| Screen | Dialog | Mobile |
|---|---|---|
| Payments (Client Mgmt) | Record payment form (Customer / Company Name, Amount, Product / Service, Plan Tier, Payment Method, Payment Status, Due Date, Notes) | Do not build: Payments is list and view only |
| Invoices / Proforma list | Edit / Duplicate invoice form | Do not build |
| New Invoice / Proforma | Add custom field; Add Project to client (Project / Service Name, HSN / SAC, Unit Price, GST, Default Description); item description editor | Do not build |
| Quotations | Add custom field; inline status dropdown | Do not build |
| Products (Sale Mgmt) | Assign Units in Bulk | Do not build |
| Payment-In | View receipt dialog (separate from View/Edit) | Do not build |

### 11.3 Fields

| Field | Why |
|---|---|
| Opening Stock on the item form | Not in the form (stock comes from purchases and adjustments) |
| Serial No., Model No., Size on items | Not shown anywhere |
| Reverse charge, Composite scheme, TCS, TDS on documents | Not in the UI |
| E-way bill no., Customer PO details, GSTIN toggle fields on documents | Toggles only in Settings; no fields on documents |
| Firm: Email, Business Type, Business Description, Signature inputs | No inputs in the firm form (view shows existing data only) |
| Sales Order due date input | Set automatically, not shown |
| Sub Organization "Add" for Org Admin | Hidden |
| Credit note wording/fields on Sales Return | Not shown (product decision) |
| Firm field, Firms module, per-firm prefixes | Hidden when Multi Firm is off |
| Account number, IFSC, Bank name on a bank account | Hidden unless "Print Bank Details on Invoices" is on |

---

## 12. Open questions for product

1. **More-transaction toggles.** Settings → General can turn off Estimate/Quotation, Proforma, Sale/Purchase Order, Delivery Challan, Expenses, Sales Representative and Collections, but the web never hides them. Should mobile hide them when off (and the web follow)?
2. **Item settings not editable on the web.** HSN/SAC, Description and Manufacturing only follow server values. Confirm the defaults (HSN on, Description off, Manufacturing off) are right for all customers.
3. **Dead dialogs.** Section 11.2 lists dialogs that are coded but unreachable (notably Payments "record payment"). Confirm they should stay out of mobile.
4. **Item column label.** The web shows "PROJECTS" for the item column; mobile will use "Item".
5. **Role fallbacks by email and missing organization type.** Confirm all accounts have proper role codes and `organizationType`, so mobile can rely on them.
