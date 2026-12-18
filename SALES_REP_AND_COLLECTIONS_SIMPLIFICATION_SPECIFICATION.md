# Sales Representative & Collections Simplification Specification

> **Purpose**: Technical specification, API contract, data-relationship architecture, UI structure, and verification guide for the simplified **Sales Representative Management** and **Collections Management** modules.
>
> **Customer Module Scope Note**: Customer forms (`AddCustomerModal.tsx`, `CustomerFormModal.tsx`), schemas, validation, fields, APIs (`customerApi.ts`, `customerTypes.ts`), and `SalesRepSearchableSelect.tsx` remain **100% unchanged**. In `CustomerView.tsx`, only the non-functional `Payment Collection` (`onClick: () => {}`) placeholder item in the row Actions dropdown was removed.

---

## 1. System Boundary & Modified Files

### 1.1. Modified Frontend Files
| File | Role | Summary of Changes |
| :--- | :--- | :--- |
| [SalesRepresentativeView.tsx](file:///c:/Yaa_Creation_Projects/company-management-system/src/views/sale-management/sales-hub/SalesRepresentativeView.tsx) | Sales Representative Management UI | 10-column listing table (`Representative Name`, `Mobile Number`, `Email`, `Designation`, `Assigned Customers`, `Total Invoices`, `Total Outstanding`, `Total Collected`, `Status`, `Actions`), 4 KPI cards, automatic deduplicated Customer/Invoice/Collection performance calculation, 2-tab Representative Details modal (`Assigned Customers` and `Collection Performance` — `Sales Performance` tab removed), clean `PAY-XXXXXX` Receipt ID formatting without raw UUIDs or duplicated `Ref / Txn No`, and a **Customer Invoices** popup modal opened from clicking any customer hyperlink under `Assigned Customers`. |
| [CollectionsView.tsx](file:///c:/Yaa_Creation_Projects/company-management-system/src/views/sale-management/sales-hub/CollectionsView.tsx) | Collections Management UI | Single main Collections page (removed `Customer Assignments`, `Follow-ups & Timeline`, and `Collection History` top-level tabs), 4 KPI cards, 6 pill-button status filter tabs (`#33077C` active state with check icon), Search + Rep/Due Date/Payment Status filters, 10-column invoice table, automatic due/partial status classification, simplified Record Payment modal, View Invoice modal, per-invoice View Payment History modal, and default `font-sans` typography. |
| [CustomerView.tsx](file:///c:/Yaa_Creation_Projects/company-management-system/src/views/sale-management/sales-hub/CustomerView.tsx) | Customer Directory UI | Removed only the dead `Payment Collection` (`onClick: () => {}`) item from the row Actions dropdown. All Customer create/edit forms, validation, listing columns, APIs, and Sales Rep assignment dropdown/logic remain unchanged. |
| [App.tsx](file:///c:/Yaa_Creation_Projects/company-management-system/src/App.tsx) & [Sidebar.tsx](file:///c:/Yaa_Creation_Projects/company-management-system/src/components/layout/Sidebar.tsx) | Router & Navigation Shell | Updated legacy redirects (`/sale-management/sales/customer-assignments`, `/invoice-assignments`, `/follow-ups`) to `/sale-management/sales/collections`; added hamburger sidebar collapse toggle (`full-width` main area when collapsed) and `#ece6f5` submodule tooltips. |

### 1.2. Untouched Customer Forms & Shared API Surface
- **Untouched Customer Files**: `AddCustomerModal.tsx`, `CustomerFormModal.tsx`, `customerApi.ts`, `customerTypes.ts`, `SalesRepSearchableSelect.tsx`.
- **Shared Endpoints Kept Intact**: `collectionApi.assignCustomer` (`POST /commerce/collections/assign-customer`) and `collectionApi.getCustomerAssignments` (`GET /commerce/collections/customer-assignments`) remain untouched in [collectionApi.ts](file:///c:/Yaa_Creation_Projects/company-management-system/src/api/commerce/collectionApi.ts) because the Customer module uses them to save and load Customer ↔ Sales Representative assignments.

---

## 2. Entity Relationships & Attribution Rules

```text
┌───────────────────────────┐        1 : N        ┌───────────────────────────┐
│   sales_representatives   │◄────────────────────│         customers         │
│  (Ramesh)                 │   (via Customer     │  (Sujay)                  │
└─────────────┬─────────────┘    module dropdown) └─────────────┬─────────────┘
              │                                                 │
              │ historical attribution / fallback               │ 1 : N
              │                                                 ▼
              │                                   ┌───────────────────────────┐
              └──────────────────────────────────►│      sales_invoices       │
                                                  │  (₹5,000, rep preserved)  │
                                                  └─────────────┬─────────────┘
                                                                │ 1 : N
                                                                ▼
                                                  ┌───────────────────────────┐
                                                  │        payments_in        │
                                                  │  (₹2,000, ₹3,000, ...)    │
                                                  └───────────────────────────┘
```

### Representative Resolution Priority (Read-Only in Collections & Performance)
For every non-cancelled invoice:
1. **Priority 1 (Historical Invoice Rep)**: If the invoice record carries `salesRepresentativeId` (or `salesRepresentativeName` / `salesperson`), preserve that historical association.
2. **Priority 2 (Customer Module Assignment)**: Otherwise, resolve via `customer.salesRepresentativeId` from `GET /commerce/customers` or `GET /commerce/collections/customer-assignments`.
3. **Fallback**: Display `Unassigned` if neither exists. Users are **never prompted** to reassign a sales representative inside Collections or while recording a payment.

---

## 3. Sales Representative Module Specification

### 3.1. Dashboard Summary Cards (4 Cards)
| Card | Metric Source |
| :--- | :--- |
| **Total Representatives** | Total count of representatives (`totalRecords \|\| reps.length`) |
| **Active Representatives** | Count of representatives where `status === 'Active'` |
| **Total Outstanding** | Sum of `totalOutstanding` across all representatives' attributed non-cancelled invoices |
| **Total Collected** | Sum of `totalCollected` across all representatives' attributed non-cancelled invoices |

### 3.2. Main Listing Table (10 Columns)
| # | Column | Field / Calculation |
| :---: | :--- | :--- |
| 1 | **Representative Name** | `rep.name` with initial avatar |
| 2 | **Mobile Number** | `rep.mobile` |
| 3 | **Email** | `rep.email` |
| 4 | **Designation** | `rep.designation \|\| '—'` |
| 5 | **Assigned Customers** | Count of unique customers assigned to the rep |
| 6 | **Total Invoices** | Count of unique non-cancelled invoices attributed to the rep |
| 7 | **Total Outstanding** | Sum of remaining `balance` across those invoices (`₹X.XX`) |
| 8 | **Total Collected** | Sum of `paidAmount` across those invoices (`₹X.XX`) |
| 9 | **Status** | `Active` / `Inactive` badge |
| 10 | **Actions** | Dropdown menu: `View Details`, `Edit`, `Set as Active` / `Set as Inactive`, `Delete Representative` |

### 3.3. Add / Edit Sales Representative Form (`SalesRepresentativeSchema`)
| Field | Key | Required | Validation |
| :--- | :--- | :---: | :--- |
| **Full Name** | `name` | **Yes** | Min 2 characters (`checkRequiredText`) |
| **Mobile Number** | `mobile` | **Yes** | Valid phone via `<PhoneField />` + unique across reps |
| **Email Address** | `email` | **Yes** | Valid email format + unique across reps |
| **Designation** | `designation` | No | Optional free text |
| **Status** | `status` | **Yes** | Toggle: `'Active'` \| `'Inactive'` |

*(Note: On create, an internal secure password is generated automatically for backend `POST /commerce/sales-representatives` user provisioning.)*

### 3.4. View Representative Details Modal (`openDetailModal`, `maxWidth="5xl"`)
- **6 Performance Summary KPIs (3×2 grid)**:
  1. `Assigned Customers` (`customersCount`)
  2. `Total Invoices` (`invoicesCount`)
  3. `Total Invoiced` (`totalInvoiceAmount` = sum of `grandTotal`)
  4. `Total Collected` (`totalCollected` = sum of `paidAmount`)
  5. `Total Outstanding` (`totalOutstanding` = sum of `balance`)
  6. `Collection Rate` (`totalInvoiceAmount > 0 ? Math.min(100, (totalCollected / totalInvoiceAmount) * 100) : 0`, displayed as `XX.X%` with visual progress bar)
- **2 Detail Tabs** (`Sales Performance` tab removed):
  1. **Assigned Customers**: Unique customers assigned to this rep (`Customer`, `Phone`, `Email`, `Invoices`, `Outstanding`) using `CommonTableHead`. Clicking any **Customer Name** hyperlink opens the **Customer Invoices** popup modal (`Section 3.5`).
  2. **Collection Performance**: Payment receipts (`Receipt ID`, `Date`, `Customer`, `Invoice`, `Mode`, `Ref / Txn No`, `Amount Collected`) sourced from `GET /commerce/collections/history?salesRepresentativeId=...` / `GET /commerce/sales-representatives/:id/portfolio` (with fallback from invoice `paymentRecords`). Raw UUIDs are formatted cleanly as `PAY-XXXXXX` (full ID on hover `title`), and duplicate `Ref / Txn No` strings identical to `Receipt ID` are suppressed (`—`).

### 3.5. Customer Invoices Popup Modal (Triggered from Assigned Customers Hyperlink)
Clicking a customer's name inside the **Assigned Customers** tab opens a nested popup modal (`maxWidth="4xl"`, `selectedCustomerDetail`):
- **4 Summary KPI Cards**:
  1. `Invoices Generated` (`totalInvoices`)
  2. `Total Amount` (`₹` sum of `grandTotal`)
  3. `Paid Amount` (`₹` sum of `paidAmount`)
  4. `Outstanding` (`₹` sum of `balance`)
- **Generated Invoices Table** (`CommonTableHead`):
  - Columns: `Invoice No`, `Invoice Date`, `Due Date`, `Total Amount`, `Paid Amount`, `Outstanding`, `Status` (`Paid` / `Partially Paid` / `Unpaid` badge)
  - Quick navigation action: `Open Collections ->`

### 3.6. Duplicate-Free Performance Formula
To guarantee zero double counting:
- Customers are deduplicated by `customer.id` across `GET /commerce/customers` and `GET /commerce/collections/customer-assignments`.
- Invoices are deduplicated by `(inv.id || inv.invoiceNo)` across `GET /commerce/invoices` with `saleStatus === 'Cancelled'` excluded.
- Each invoice is attributed to **at most one** representative (historical `inv.salesRepresentativeId` -> customer's `salesRepresentativeId` -> rep name fallback).

---

## 4. Collections Module Specification

### 4.1. Single-Page Structure
- Removed top-level sub-navigation tabs (`Customer Assignments`, `Follow-ups & Timeline`, `Collection History`).
- Removed customer assignment modal & `+ Assign Rep` inline action.
- Removed Follow-up and Promise-to-Pay creation modals.
- Historical payment transactions remain intact and accessible per invoice via **View Payment History** and **View Invoice**.

### 4.2. Dashboard Cards (4 Cards)
| Card | Calculation (across non-cancelled invoices) |
| :--- | :--- |
| **Total Outstanding** | Sum of `outstandingAmount` across active invoices (falls back to `dashboardMetrics.totalOutstanding` before rows load) |
| **Total Collected** | Sum of `paidAmount` across active invoices (falls back to `dashboardMetrics.collectedThisMonth.amount`) |
| **Due Today** | Sum of `outstandingAmount` + count for unpaid/partial invoices with `dueDate === todayLocal` |
| **Overdue** | Sum of `outstandingAmount` + count for unpaid/partial invoices with `dueDate < todayLocal` |

### 4.3. Filter Tabs, Search & Dropdown Filters
- **6 Quick Pill-Button Filter Tabs** (`#33077C` solid fill + check icon when active):
  - `All` — All non-cancelled invoices
  - `Upcoming` — `status === 'Upcoming'` (`dueDate > today` and `paidAmount === 0`)
  - `Due Today` — `isDueToday` (`outstandingAmount > 0 && dueDate === today`)
  - `Overdue` — `isOverdue` (`outstandingAmount > 0 && dueDate < today`, **includes overdue invoices that are partially paid**)
  - `Partially Paid` — `isPartial` (`outstandingAmount > 0 && paidAmount > 0`, **includes partially paid overdue invoices**)
  - `Paid` — `isPaid` (`outstandingAmount <= 0`)
- **Search Input**: Filters by `Customer Name`, `Invoice Number`, or `Phone Number`.
- **Additional Filters**:
  - `Sales Representative` (`All Representatives` or specific `rep.id`)
  - `Due Date` (`All`, `Overdue (Past)`, `Due Today`, `Upcoming (Future)`, `Due This Month`, or `Specific Date` picker)
  - `Payment Status` (`All`, `Upcoming`, `Due Today`, `Overdue`, `Partially Paid`, `Paid`)

### 4.4. Collections Table (10 Columns)
| # | Column | Field / Behavior |
| :---: | :--- | :--- |
| 1 | **Customer Name** | `<CustomerCell />` (name, code, phone; click opens invoice/customer payment history) |
| 2 | **Invoice Number** | Clickable link opening **View Invoice** modal |
| 3 | **Invoice Date** | Formatted invoice date |
| 4 | **Due Date** | Formatted due date (rose if overdue, amber if due today) |
| 5 | **Invoice Amount** | `grandTotal` (`₹X.XX`) |
| 6 | **Paid Amount** | `paidAmount` (`₹X.XX`) |
| 7 | **Outstanding Amount** | `outstandingAmount` (`₹X.XX`) |
| 8 | **Sales Representative** | Read-only rep badge (or `Unassigned`) |
| 9 | **Payment Status** | Automatic status badge + `Partially Paid` sub-tag if overdue and partially paid |
| 10 | **Actions** | Quick `Collect` button (when `outstandingAmount > 0`) + menu: `Collect Payment`, `View Invoice`, `View Payment History` |

### 4.5. Automatic Payment Status Rules
Let `todayStr` be the local date `YYYY-MM-DD`:

| Condition | Primary Status | Sub-Indicator | Appears Under Filter Tabs |
| :--- | :--- | :--- | :--- |
| `outstandingAmount <= 0` | `Paid` | — | `All`, `Paid` |
| `outstandingAmount > 0 && dueDate < todayStr && paidAmount > 0` | `Overdue` | `Partially Paid` | `All`, `Overdue`, `Partially Paid` |
| `outstandingAmount > 0 && dueDate < todayStr && paidAmount === 0` | `Overdue` | — | `All`, `Overdue` |
| `outstandingAmount > 0 && dueDate === todayStr && paidAmount > 0` | `Partially Paid` | `Due Today` | `All`, `Due Today`, `Partially Paid` |
| `outstandingAmount > 0 && dueDate === todayStr && paidAmount === 0` | `Due Today` | — | `All`, `Due Today` |
| `outstandingAmount > 0 && (!dueDate \|\| dueDate > todayStr) && paidAmount > 0` | `Partially Paid` | — | `All`, `Partially Paid` |
| `outstandingAmount > 0 && (!dueDate \|\| dueDate > todayStr) && paidAmount === 0` | `Upcoming` | — | `All`, `Upcoming` |

### 4.6. Record Payment Modal & Validations
- **Auto-Displayed Summary**:
  - `Customer Name`
  - `Invoice Number`
  - `Invoice Amount` (`₹grandTotal`)
  - `Previously Paid` (`₹paidAmount`)
  - `Current Outstanding` (`₹outstandingAmount`)
  - Read-only `Sales Representative` label (when assigned)
- **Form Fields**:
  1. `Payment Amount (₹)` — required, numeric, `> 0`, `<= Current Outstanding`
  2. `Payment Date` — required, defaults to `todayStr`, cannot be before invoice date
  3. `Payment Method` — required (`Cash`, `UPI`, `Bank Transfer`, `Cheque`)
  4. `Transaction Reference (Optional)` — validated via `sanitizePaymentReferenceInput` / `isValidPaymentReference`
  5. `Notes (Optional)`
- **Calculation & API Behavior**:
  - `Outstanding = Invoice Amount - Total Successful Payments`
  - Duplicate submit prevention: `useSubmitGuard` (`payGuard.runOnce`) + `disabled={isSubmitting}`.
  - Submits `POST /commerce/sales/collections/record-payment` with `invoiceId`, `customerId`, `amount`, `paymentDate`, `paymentMethod`, `referenceNo`, `notes`, and resolved `salesRepresentativeId` (if present).
  - Invalidates Redux/RTK tags (`Collection`, `SalesInvoice`, `PaymentIn`, `Payment`, `SalesRepresentative`, `Customer`, `Dashboard`) and reloads invoices & metrics.

### 4.7. View Invoice & View Payment History Modals
- **View Invoice Modal**: Displays Customer, Phone, Rep, Status, Line Items (`GET /commerce/invoices/:id`), Totals (`Invoice Amount`, `Paid Amount`, `Outstanding`), and quick navigation buttons (`View Payment History`, `Collect Payment`).
- **View Payment History Modal**: Aggregates and deduplicates all payment transactions for the invoice from:
  1. `GET /commerce/invoices/:id` (`payments[]`)
  2. `GET /commerce/payment-in?invoiceId=:id`
  3. `GET /commerce/collections/history?search=:invoiceNo`
  Displays `Receipt No`, `Payment Date`, `Method`, `Reference`, `Notes`, `Amount`, and `Status`.

---

## 5. Backend Impact, CRUD Assessment & Existing Endpoint Requirements

All Commerce endpoints reside on the external API (`https://api.dev.crm.yaacreations.com/api/v1`).

### 5.1. Is Any New CRUD or New Endpoint Required?
- **No new CRUD module, no new DB tables, and no new API routes are required** for these frontend modifications.
- All views (`Sales Representatives`, `Representative Details` 2-tab modal, `Customer Invoices` popup modal, `Collections` single-page view, `Record Payment`, `View Invoice`, and `View Payment History`) operate on top of the **existing** endpoints:
  - `GET /commerce/sales-representatives`, `POST`, `PUT`/`PATCH`, `DELETE`, and `GET /commerce/sales-representatives/:id/portfolio`
  - `GET /commerce/customers` and `GET /commerce/collections/customer-assignments`
  - `GET /commerce/invoices`, `GET /commerce/invoices/:id`, and `GET /commerce/collections/invoices`
  - `GET /commerce/collections/dashboard-metrics`, `GET /commerce/collections/history`, and `GET /commerce/payment-in`
  - `POST /commerce/sales/collections/record-payment`

### 5.2. Aligned Backend Endpoint Contract (Synced with Commerce API Docs)
All Commerce endpoints below are wired across [collectionApi.ts](file:///c:/Yaa_Creation_Projects/company-management-system/src/api/commerce/collectionApi.ts), [collectionTypes.ts](file:///c:/Yaa_Creation_Projects/company-management-system/src/api/commerce/collectionTypes.ts), [salesRepresentativeApi.ts](file:///c:/Yaa_Creation_Projects/company-management-system/src/api/commerce/salesRepresentativeApi.ts), and [salesRepresentativeTypes.ts](file:///c:/Yaa_Creation_Projects/company-management-system/src/api/commerce/salesRepresentativeTypes.ts) with `x-organization-id` header injection in [baseApi.ts](file:///c:/Yaa_Creation_Projects/company-management-system/src/api/baseApi.ts):

| Endpoint | Aligned Query Params / Payload / Behavior |
| :--- | :--- |
| `GET /commerce/collections/dashboard-metrics` *(Spec)* / `GET /commerce/collections/metrics` *(Alias)* | `/dashboard-metrics` receives `{ salesRepresentativeId, referenceDate }`; `/metrics` fallback receives `{ salesRepresentativeId, date }`. Returns `totalOutstanding`, `overdue { count, amount }`, `dueToday { count, amount }`, `followUpsToday { count }`, `collectedThisMonth { count, amount }`. |
| `GET /commerce/collections/invoices` *(Spec)* / `GET /commerce/collections` *(Alias)* | `/collections/invoices` uses `tab` (`all \| any \| due-today \| overdue \| promise-to-pay \| collected`), `search`, `salesRepresentativeId`, `customerId`, `dueDateFilter` (`ALL \| OVERDUE \| TODAY \| THIS_MONTH`), `status` (`ALL \| Overdue \| Due Today \| Upcoming \| Promise to Pay \| Paid`), `paymentStatus` (`ALL \| Unpaid \| Partial \| Paid`), `page`, `limit`. **Frontend loads with `tab=any`** so both open and settled (`Paid`) invoices are retrieved. `/collections` fallback maps `limit` -> `pageSize` and forwards optional scope params (`organization_id`, `sub_organization_id`, `branch_id`, `product_id`). |
| `GET /commerce/collections/customer-assignments` & `POST /commerce/collections/assign-customer` | Preserved for Customer ↔ Sales Representative assignment register & cascade updates (`search`, `salesRepresentativeId`, `status`, `page`, `limit`). |
| `GET /commerce/collections/history` & `GET /commerce/payment-in` | `history` accepts `search`, `salesRepresentativeId`, `paymentMethod` (`Cash \| Bank Transfer \| UPI \| Cheque \| Card`), `fromDate`, `toDate`, `page`, `limit`. Returns `receiptNo`, `customer { id, name, phone }`, `invoiceNumber`, `paymentDate`, `paymentMethod`, `referenceNo`, `collectedBy { id, name }`, `receivedAmount`, `notes`. |
| `GET /commerce/customers/{id}/collection-timeline` | Fetches chronological invoices, payments, follow-ups, promises, and assignment events for a customer. |
| `POST /commerce/sales/collections/record-payment` | Executes inside an atomic database transaction: validates `amount > 0` and `amount <= remainingBalance`, updates `paidAmount`, `balance`, and `paymentStatus` (`Unpaid \| Partial \| Paid`), and generates a clean `receiptNo`. |
| `GET /commerce/sales-representatives`, `/{id}`, `/{id}/portfolio`, `/me` | List uses `{ page, limit, search, status }`. Portfolio endpoints (`/me` & `/{id}/portfolio`) return `{ representative, summary, customers, invoices, followUps, collectionHistory }`. |
| `POST`, `PUT`, `PATCH`, `DELETE /commerce/sales-representatives/{id}` | Create provisions rep + `SALES_REPRESENTATIVE` login (`name`, `email`, `mobile`, `password` [8-128 chars], `confirmPassword`, `roleId`, `designation`, `status`, `branchId`, `subOrganizationId`). Partial updates mirror login fields (`password`, `confirmPassword`, `roleId`, `status`) with `PATCH` used directly for `{ status: 'Active' \| 'Inactive' }` toggles. `DELETE` soft-deletes rep, unassigns customers/open invoices, and revokes login sessions. |

---

## 6. Verification & Acceptance Test Matrix

### 6.1. Automated Type Checks
- `npx tsc --noEmit` — exited cleanly with `0` (no TypeScript errors across the updated frontend files).
- Modified UI/route files: `src/App.tsx`, `src/components/layout/Sidebar.tsx`, `src/views/sale-management/sales-hub/CollectionsView.tsx`, `src/views/sale-management/sales-hub/SalesRepresentativeView.tsx`, and `src/views/sale-management/sales-hub/CustomerView.tsx` (only the dead `Payment Collection` row menu item removed).

### 6.2. Manual End-to-End Acceptance Scenario
1. Sales Representative **Ramesh** exists (`Active`).
2. Customer **Sujay** is assigned to **Ramesh** via the Customer module dropdown.
3. Sujay has an invoice of **₹5,000.00**.
4. Open **Collections** -> Sujay's ₹5,000 invoice displays **Ramesh** automatically in **Sales Representative**.
5. Click **Collect** -> Record **₹2,000.00** (`Cash` / `UPI` / `Bank Transfer` / `Cheque`) -> Paid Amount becomes **₹2,000.00**, Outstanding becomes **₹3,000.00**, Status becomes **Partially Paid** (or **Overdue** with `Partially Paid` indicator if due date passed).
6. Click **Collect** again -> Record remaining **₹3,000.00** -> Paid Amount becomes **₹5,000.00**, Outstanding becomes **₹0.00**, Status becomes **Paid**.
7. Open **View Payment History** on the invoice -> Both **₹2,000.00** and **₹3,000.00** transactions appear cleanly.
8. Open **Sales Representatives** -> **Ramesh** reflects **1 Assigned Customer**, **1 Total Invoice**, **₹0.00 Total Outstanding**, **₹5,000.00 Total Collected**, and **100.0% Collection Rate** in Details; clicking **Sujay** inside **Assigned Customers** opens the **Customer Invoices** popup listing `1` generated invoice, `₹5,000.00` Total Amount, `₹5,000.00` Paid Amount, and `₹0.00` Outstanding.
9. Confirm **Customer** module screens (List, Add Customer, Edit Customer, Sales Rep dropdown) remain intact without the dead `Payment Collection` row menu entry.
