# Project Modules Architecture — Client Management, Sale Management & Platform Admin

This document lists **every module, sub-module, route, role access rule, and API layer** available across the `company-management-system` frontend ([`src/App.tsx`](../src/App.tsx), [`src/components/layout/Sidebar.tsx`](../src/components/layout/Sidebar.tsx), `src/views/`, and [`src/api/index.ts`](../src/api/index.ts)).

---

## 1. Suite & Role Architecture Overview

Access and navigation are governed by the signed-in user's role and active suite (`Client Management` vs `Sale Management`):

| Login Role / Flag | Default Suite / Behavior | Navigation & Scope |
|---|---|---|
| **Platform Administrator / Super Admin** (`isSuperAdmin && !isOrgSuperAdmin`) | Platform Admin Portal (`SUPER_ADMIN`) | Global platform views (Organizations, Platform Billing, Plans, Org Subscriptions, Announcements Composer/Templates, Reminders, Core Settings) |
| **Organization Admin** (`isOrgAdminUser` / `isOrgSuperAdmin`) | Switches between **Client Mgmt** & **Sale Mgmt** | Full organization access (excluding Platform-only routes) |
| **Sub-Organization Admin** (`isSubOrgAdmin`) | Switches between **Client Mgmt** & **Sale Mgmt** | Organization route (`Sub Organization`) hidden in sidebar; scoped to sub-organization & its branches |
| **Branch Admin** (`isBranchAdmin`) | Switches between **Client Mgmt** & **Sale Mgmt** | `Sub Organization` & `Branches` hidden in sidebar (`/branches` route blocked); scoped to branch |
| **Staff User** (`isStaffUser`) | Whitelisted items (`staffAllowedIds` & `!item.adminOnly`) | `Branches`, `Firms`, `Reports & Analytics`, `Employees`, and `Settings` hidden; routes redirect away from admin-only pages |

> Note: In [`Sidebar.tsx`](../src/components/layout/Sidebar.tsx), Organization/Sub-Org/Branch/Staff logins can toggle between **Client Mgmt** and **Sale Mgmt** when permitted by organization type (`BOTH` or org-specific mode).

---

## 2. Client Management Suite Modules

Active for Organization, Sub-Organization, Branch, and Staff logins when the active suite is **Client Management** (`clientManagementNavItems`).

### 2.1 Core Workspace & Analytics
| Module | Sub-Modules / Views | Route(s) | View Component(s) | Notes & APIs |
|---|---|---|---|---|
| **Dashboard** | Role-routed dashboards:<br>• Organization Admin Dashboard<br>• Sub-Org Admin Dashboard<br>• Branch Admin Dashboard<br>• Staff Personal Dashboard (`myLeads`, `myFollowUps`, `myTasks`, `myPendingContent`) | `/` | `DashboardView.tsx` → `OrgAdminDashboardView`, `SubOrgAdminDashboardView`, `BranchAdminDashboardView` | Scoped metrics by org / sub-org / branch |
| **AI Copilot** | Chat assistant, Conversation history, Favourite chats, Agent traces, Analysis chips, Action confirmations/email previews, Background Task drawer (`AiTaskPanel`) | `/ai-copilot` | `AiCopilotView.tsx`, `AiAgentPanel.tsx`, `AiTaskPanel.tsx`, `AiBlocks.tsx`, `CopilotRobot.tsx` | `aiApi` (`src/api/ai/`) |
| **Reports & Analytics** | KPI cards, Revenue trend, Product revenue, Conversion funnel, Payment status donut, Subscriptions by product, Top clients, Period filter (`30d`, `90d`, `1y`), CSV export | `/reports` | `ReportsView.tsx` | Admin-only (`isAdmin`); `useGetReportsAnalyticsQuery` |

### 2.2 Organization Hierarchy (Client & Sale Suites)
| Module | Sub-Modules / Views | Route(s) | View Component(s) | Notes & APIs |
|---|---|---|---|---|
| **Sub Organization** | List, Create, Edit, View Details, Status toggle, Delete | `/organization` | `OrganizationView.tsx` | Visible for `isOrgSuperAdmin` / `isOrgAdminUser`; `subOrganizationApi`, `masterApi` |
| **Branches** | Branch list, Create, Edit, View Details, Status toggle (Active / Inactive / Hold), Delete | `/branches` | `BranchesView.tsx` | Admin-only (`isAdmin && !isBranchAdmin`); `branchApi` |

### 2.3 CRM, Products & Client Billing
| Module | Sub-Modules / Views | Route(s) | View Component(s) | Notes & APIs |
|---|---|---|---|---|
| **Products** | Client-suite Products catalog, Create/Edit/View, Status toggle, GST/PAN/branch mapping, Product Details route | `/products`, `/products/:productId` | `ProductsView.tsx` | `clientProductApi` |
| **Clients & Leads** | Dual-mode view:<br>• **Leads** pipeline, follow-up & status updates, lead-to-client conversion<br>• **Clients** directory, detail view, GST/PAN, subscriptions & billing summary | `/leads` | `LeadsView.tsx`, `LeadFormModal`, `CustomerFormModal` | `platformLeadApi`, `platformClientApi` |
| **Quotations** | Quotations list, Create Quotation, Edit Quotation, Duplicate Quotation, PDF/Print, Gmail & WhatsApp PDF sharing | `/quotes`, `/quotes/new`, `/quotes/:quoteId/edit`, `/quotes/:quoteId/duplicate` | `QuotesView.tsx` | `quoteApi` (`platform`), WhatsApp PDF via `whatsappDocumentShare` |
| **Proforma Invoices** | Proforma Invoices list, Create New Proforma Invoice, Convert to Invoice, Print/PDF, WhatsApp PDF sharing | `/proforma` (redirects to `/proforma/invoices`), `/proforma/new`, `/proforma/invoices` | `ProformaInvoicesView.tsx`, `NewProformaInvoiceView.tsx` | `proformaInvoiceApi` |
| **Invoices** | Invoices list, Create New Invoice (`/sales/new`), Printable payload, Payment link/recording, WhatsApp PDF sharing | `/sales` (redirects to `/sales/new`), `/sales/new`, `/sales/invoices`, `/customers` | `InvoicesView.tsx`, `NewInvoiceView.tsx` | `invoiceApi` (`platform`). Note: `/customers` maps to `InvoicesView` |
| **Payments** | Payments ledger, Payment details, Payment receipt download, Delete payment, Record payment | `/payments` | `PaymentsView.tsx`, `PaymentFormModal` | `paymentApi` (`useGetPlatformPaymentsQuery`, `useDeletePlatformPaymentMutation`) |
| **Subscriptions** | **Plans / Pricing** (`SubscriptionPlans` view mode) & **Client Subscriptions** management, Billing cycle/GST/discount calculations | `/subscriptions` | `SubscriptionsView.tsx`, `PlanFormModal` | `clientSubscriptionApi`, `productPlanApi`, `clientProductApi` |

### 2.4 Communications & Utilities
| Module | Sub-Modules / Views | Route(s) | View Component(s) | Notes & APIs |
|---|---|---|---|---|
| **Reminders** | Filterable reminders list (Status, Category, Search), Mark single complete, Mark all read | `/reminders` | `RemindersView.tsx` | Uses `notificationType = 'CLIENT'` (`adminNotificationApi`) |
| **Announcements (Inbox)** | Organization inbox for Platform announcements, Unread/Read filter, Detail preview with attachments | `/announcements` | `InboxAnnouncementsView.tsx` | `announcementInboxApi` |

### 2.5 Client Management Settings (6 Tabs)
Configured in [`SettingsView.tsx`](../src/views/settings/SettingsView.tsx) for Organization, Sub-Organization, and Branch admins in Client Management (hidden from Staff):
1. **Account** (`AccountSettingsPanel.tsx`) — Profile photo, name, email, phone, password change (`accountSettingsApi`)
2. **Permission** (`RolePermissionsPanel.tsx`) — Suite-scoped Roles & Module Permissions (`roleSettingsApi`, `suite=CLIENT_MANAGEMENT`)
3. **Staff** (`StaffSettingsPanel.tsx`) — Staff directory, Search + Status filter (`Active`, `Invited`, `Inactive`), Add/Edit/Delete (`staffSettingsApi`)
4. **Numbering & Prefix** (`NumberingPrefixPanel.tsx`) — Reusable Prefix Options + **4 Core Prefixes** only (`invoice`, `proforma`, `payment`, `quotation`), no Firm selector & no Module Prefixes (`numberingApi`)
5. **WhatsApp Integration** (`WhatsAppIntegrationPanel.tsx`)
6. **Activity Logs** (`ActivityLogsPanel.tsx`) — Paginated audit log (`activityLogApi`)

---

## 3. Sale Management Suite Modules

Active for Organization, Sub-Organization, Branch, and Staff logins when the active suite is **Sale Management** (`salesManagementNavItems`).

### 3.1 Workspace, Multi-Firm & AI
| Module | Sub-Modules / Views | Route(s) | View Component(s) | Notes & APIs |
|---|---|---|---|---|
| **Dashboard** | Sales vs. Purchase trends (`6M`, `1Y`, `All`), Collection status chart, Quick Add Transaction, Calculator modal, Quick Add Item, Low stock/summary KPIs | `/sale-management`, `/sale-management/dashboard` | `SaleManagementDashboardView.tsx`, `RupeeBlastOverlay.tsx`, `AddTransactionModal.tsx`, `CalculatorModal.tsx`, `AddItemModal.tsx` | `salesDashboardApi` (`useGetSalesDashboardQuery`) |
| **AI Copilot** | Shared AI Assistant, chat, action confirmation & task tracker scoped to active organization | `/ai-copilot` | `AiCopilotView.tsx` | `aiApi` |
| **Firms** *(Conditional)* | Multi-Firm management (Create/Edit/Default firm) | `/sale-management/firms` | `FirmsView.tsx`, `FirmFormModal.tsx` | Visible & routed only when `multiFirmEnabled === true` (and `isAdmin`); `firmApi` |
| **Sub Organization & Branches** | Same org hierarchy views scoped to Sales Management (`BRANCH` suite filtering) | `/organization`, `/branches` | `OrganizationView.tsx`, `BranchesView.tsx` | Role-gated (`isOrgAdminUser` / `isAdmin && !isBranchAdmin`) |

### 3.2 Inventory Group (`sm-inventory`)
| Module | Sub-Modules / Views | Route(s) | View Component(s) | Notes & APIs |
|---|---|---|---|---|
| **Category** | Product categories CRUD | `/sale-management/inventory/category` | `CategoryView.tsx`, `AddCategoryModal.tsx` | `categoryApi` |
| **Subcategory** | Product subcategories CRUD linked to Category | `/sale-management/inventory/subcategory` | `SubcategoryView.tsx`, `AddSubcategoryModal.tsx` | `subcategoryApi` |
| **Products** | Inventory items CRUD, Item Settings panel, MRP pricing card, Wholesale pricing, Batch/Expiry/Mfg, Bulk upload modal, AI Product Image assist | `/sale-management/inventory/products` | `InventoryProductsView.tsx`, `AddItemModal.tsx`, `ItemSettingsPanel.tsx`, `MrpPricingCard.tsx`, `ProductBulkUploadModal.tsx`, `AiProductImageAssist.tsx` | `productApi`, `unitApi`, `productImageApi` |
| **Stocks** | Stock levels, Batch tracking, Stock adjustments/movements | `/sale-management/inventory/stocks` | `StocksView.tsx` | `stockApi` |

### 3.3 Sales Hub Group (`sm-sales-hub`)
*(Individual transaction types can also be toggled by organization General Settings under `More Transactions`.)*

| Module | Sub-Modules / Views | Route(s) | View Component(s) | Notes & APIs |
|---|---|---|---|---|
| **Customer** | Sales Management customers/parties directory, ledger & balances | `/sale-management/sales/customer` | `CustomerView.tsx` | `customerApi` |
| **Sales Representative** | Sales reps management, customer/invoice assignments & tracking | `/sale-management/sales/sales-representative` (alias `/sale-management/sales/sales-representatives`) | `SalesRepresentativeView.tsx` | `salesRepresentativeApi` |
| **Estimate / Quotation** | Create/Edit/Convert Estimates & Quotations, Print, WhatsApp PDF sharing | `/sale-management/sales/quotation` (alias `/sale-management/sales/estimate`) | `EstimateQuotationView.tsx` | `quotationApi` (`commerce`), `whatsappDocumentShare` |
| **Proforma Invoice** | Create/Edit/Convert Proforma Invoices, Print, WhatsApp PDF sharing | `/sale-management/sales/proforma`, `/sale-management/sales/proforma/new` | `ProformaInvoiceView.tsx` | `commerceProformaApi`, `whatsappDocumentShare` |
| **Sales Order** | Create/Edit/Convert Sales Orders, Print, WhatsApp PDF sharing | `/sale-management/sales/sale-order` (aliases `/sale-management/sales/order`, `/sale-management/sales/order/new`) | `SaleOrderView.tsx` | `commerceSaleOrderApi`, `whatsappDocumentShare` |
| **Delivery Challan** | Create/Edit/Convert Delivery Challans, Product batch/item picker, Print, WhatsApp PDF sharing | `/sale-management/sales/delivery-challan` (aliases `/sale-management/sales/challan`, `/sale-management/sales/challan/new`) | `DeliveryChallanView.tsx` | `commerceDeliveryChallanApi`, `whatsappDocumentShare` |
| **Sales Invoice** | POS / GST Sales Invoices, Intra-State (CGST+SGST) vs. Inter-State (IGST), Item/MRP/Discount/Split payment, Print/PDF, WhatsApp PDF sharing | `/sale-management/sales/sale` | `SalesView.tsx` (+ `sales-invoice/*`) | `commerceInvoiceApi`, `whatsappDocumentShare` |
| **Payment-In** | Customer payment receipts, Invoice settlement, Print, WhatsApp PDF sharing | `/sale-management/sales/payment-in` (alias `/sale-management/sales/payment`) | `PaymentInView.tsx` | `commercePaymentInApi`, `whatsappDocumentShare` |
| **Sales Return** | Credit notes / Sales returns, WhatsApp PDF sharing | `/sale-management/sales/return` | `SalesReturnView.tsx` | `commerceSalesReturnApi`, `whatsappDocumentShare` |
| **Collections** | Pending dues, Overdue tracking, Follow-ups, Customer/Invoice assignments, Rep collections | `/sale-management/sales/collections` (alias `/sale-management/sales/collection`) | `CollectionsView.tsx` | `collectionApi` |

### 3.4 Purchase Group (`sm-purchase`)
| Module | Sub-Modules / Views | Route(s) | View Component(s) | Notes & APIs |
|---|---|---|---|---|
| **Supplier** | Suppliers/vendors directory & payable tracking | `/sale-management/purchase/supplier` | `SupplierView.tsx` | `supplierApi` |
| **Purchase Request** | Requisitions, Approval/Status workflow, WhatsApp PDF sharing | `/sale-management/purchase/request` | `PurchaseRequestView.tsx` | `commercePurchaseRequestApi`, `whatsappDocumentShare` |
| **Purchase Bills** | Purchase Orders / Bills, Split payment, GST/item entry, WhatsApp PDF sharing | `/sale-management/purchase/purchase` | `PurchaseOrderView.tsx`, `SplitPaymentSection.tsx` | `workPurchaseOrderApi`, `whatsappDocumentShare` |
| **Purchase Return** | Debit notes / Returned purchases | `/sale-management/purchase/return` | `PurchaseReturnView.tsx` | `commercePurchaseReturnApi` |
| **Payment Out** | Vendor outgoing payments, Split payment, WhatsApp PDF sharing | `/sale-management/purchase/payment-out` | `PaymentOutView.tsx` | `workPaymentOutApi`, `whatsappDocumentShare` |
| **Expense** | Operating expenses & expense categories | `/sale-management/purchase/expense` | `ExpenseView.tsx` | `workExpenseApi`, `workExpenseCategoryApi` |

### 3.5 Cash & Bank Group (`sm-cash-bank`)
| Module | Sub-Modules / Views | Route(s) | View Component(s) | Notes & APIs |
|---|---|---|---|---|
| **Bank Accounts** | Bank/UPI account balances & transactions | `/sale-management/cash-bank/accounts` | `BankAccountsView.tsx` | `commerce` / cash-bank APIs |
| **Cash In-Hand** | Petty cash drawer & cash adjustments | `/sale-management/cash-bank/cash` | `CashInHandView.tsx` | `cashInHandApi` |

### 3.6 Sale Report Hub (`sm-reports`)
| Module | Report Categories & Sub-Reports (52 Reports Total) | Route(s) | View Component | Notes & APIs |
|---|---|---|---|---|
| **Sale Report** | **1. Transaction Reports (8):** Bill-Wise Profit, All Transactions, Sales Invoice Report, Purchase Bills Report, Day Book, Profit & Loss Statement, Cashflow Statement, Balance Sheet Overview<br>**2. Inventory & Stock Reports (8):** Stock Summary & Valuation, Low Stock & Reorder Alert, Item Stock Movement, Category-wise Stock & Sales, Item Report by Party, Item Wise Profit & Loss, Item Detail Register, Item Wise Discount<br>**3. Purchase Reports (6):** Purchase Summary & Analytics, Supplier Statement (Ledger), Purchase by Supplier, Purchase Return / Debit Note Report, Purchase Request Report, Payment Out Report<br>**4. Sales Hub Reports (12):** Sales Performance & Analytics, Customer Statement (Ledger), Sales by Customer, Sales Return Report, Estimate & Quotation Report, Proforma Invoice Report, Sales Order Report, Delivery Challan Report, Party Wise Profit & Loss, All Parties Balance Report, Party Report by Items, Order Transaction & Item Report<br>**5. Collection & Banking Reports (5):** Collection Report, Payment Receipts Report (Payment-In), Sales Rep Collection Report, Customer Aging Report, Bank Statement<br>**6. Expense Reports (3):** Expense Summary Report, Expense Category Summary, Expense Transactions / Items<br>**7. Tax & GST Reports (10):** Sale Summary by HSN, GST Slabs Summary (GSTR-1), GSTR-2 (Purchase ITC), GSTR-3B Net Liability, GST Transaction Report, GSTR-9 Annual Summary, SAC Service Report, GST Rate Report, Discount Report, TDS / TCS & 27EQ Summary | `/sale-management/reports` | `SaleManagementReportsView.tsx` | `salesReportApi` + direct commerce/work ledgers; CSV/Print export (`downloadTableReport`) |

### 3.7 Communications & Utilities (Sale Management)
| Module | Sub-Modules / Views | Route(s) | View Component(s) | Notes & APIs |
|---|---|---|---|---|
| **Reminders** | Filterable reminders list, Mark complete, Mark all read | `/reminders` | `RemindersView.tsx` | Uses `notificationType = 'SALES'` |
| **Announcements (Inbox)** | Organization inbox for Platform announcements | `/announcements` | `InboxAnnouncementsView.tsx` | `announcementInboxApi` |

### 3.8 Sale Management Settings (All 9 Tabs)
Configured in [`SettingsView.tsx`](../src/views/settings/SettingsView.tsx) for Organization, Sub-Organization, and Branch admins in Sale Management (hidden from Staff):
1. **General** (`GeneralSettingsPanel.tsx`) — Application flags (`GSTIN Number`, `Stop Sale on Negative Stock`, `Customers P.O. Details on Transactions`, `E way bill no`), More Transactions (7 toggles), Multi Firm toggle & default firm (`generalSettingsApi`)
2. **Account** (`AccountSettingsPanel.tsx`) — Profile & password (`accountSettingsApi`)
3. **Permission** (`RolePermissionsPanel.tsx`) — Roles & module permissions (`roleSettingsApi`, `suite=SALES_MANAGEMENT`)
4. **Staff** (`StaffSettingsPanel.tsx`) — Staff CRUD & hierarchy scoping (`staffSettingsApi`)
5. **Item** (`ItemSettingsTabPanel.tsx`) — Units, Category, Party-wise rates, HSN/SAC, Wholesale, MRP, Batch, Exp/Mfg formats, Custom fields (`itemSettingsApi`)
6. **Taxes & GST** (`TaxesGstPanel.tsx`) — GST toggles & Tax Rate slabs (`taxSettingsApi`)
7. **Numbering & Prefix** (`NumberingPrefixPanel.tsx`) — Firm selector (`firmId`) + Reusable Prefixes + 4 Core Prefixes + **11 Module Prefixes** (`Sale Estimation`, `Sale Proforma Invoice`, `Sale Invoice`, `Sales Order`, `Delivery Challan`, `Payment In`, `Sales Return`, `Purchase Request`, `Purchase Bill`, `Purchase Return`, `Payment Out`) (`numberingApi`)
8. **WhatsApp Integration** (`WhatsAppIntegrationPanel.tsx`)
9. **Activity Logs** (`ActivityLogsPanel.tsx`) — (`activityLogApi`)

---

## 4. Platform Administrator (Super Admin) Modules

Active when `isSuperAdmin && !isOrgSuperAdmin` (`superAdminNavItems` in [`Sidebar.tsx`](../src/components/layout/Sidebar.tsx) and top branch of [`App.tsx`](../src/App.tsx)):

| Module | Sub-Modules / Views | Route(s) | View Component(s) | Notes & APIs |
|---|---|---|---|---|
| **Dashboard** | Organization totals (Active / Inactive / Suspended), Org types distribution (`Client`, `Sale`, `Other`), Subscription status donut, Upcoming expiries (`45`-day window) | `/` | `PlatformAdminDashboardView.tsx` | `useGetPlatformOverviewQuery` (`dashboardOverviewApi`) |
| **Organizations** | List, Create, Edit, View Details, Status toggle, Onboarding source (`TRIAL_OTP`, etc.), Sub-orgs context | `/organization` | `OrganizationView.tsx` | `organizationApi`, `masterApi` |
| **Quotations** | Platform Quotations list, New, Edit, Duplicate, WhatsApp PDF sharing | `/quotes`, `/quotes/new`, `/quotes/:quoteId/edit`, `/quotes/:quoteId/duplicate` | `QuotesView.tsx` | `quoteApi` |
| **Proforma Invoices** | Platform Proforma Invoices list, New Proforma Invoice, WhatsApp PDF sharing | `/proforma` (→ `/proforma/invoices`), `/proforma/new`, `/proforma/invoices` | `ProformaInvoicesView.tsx`, `NewProformaInvoiceView.tsx` | `proformaInvoiceApi` |
| **Invoices** | Platform Invoices list, New Invoice, WhatsApp PDF sharing | `/sales` (→ `/sales/new`), `/sales/new`, `/sales/invoices`, `/customers` | `InvoicesView.tsx`, `NewInvoiceView.tsx` | `invoiceApi` |
| **Subscription Plans** | Plan catalog CRUD, Billing cycles, Pricing tiers | `/subscription-plans` | `SubscriptionPlansView.tsx` → `SubscriptionsView` (`plans` mode locked) | `subscriptionPlanApi` |
| **Organization Subscriptions** | Assign/manage organization subscriptions, Renewals, GST/Discount/Bonus months | `/organization-subscriptions` | `OrganizationSubscriptionsView.tsx` → `SubscriptionsView` (`subscriptions` mode locked) | `organizationSubscriptionApi` |
| **Reminders** | Platform-level reminders & notifications | `/reminders` | `RemindersView.tsx` | `adminNotificationApi` |
| **Announcements** | • **Admin Announcements List & Delivery Analytics** (`/announcements`)<br>• **Compose / Send Announcement** (`/announcements/new`) with All / By Type / Particular org targeting, Rich Text Editor, Attachment (up to 5 MB)<br>• **Email Templates** (`/announcements/templates`) CRUD | `/announcements`, `/announcements/new`, `/announcements/templates` | `AnnouncementsView.tsx`, `AnnouncementDeliveryPanel.tsx`, `CreateAnnouncementView.tsx`, `AnnouncementTemplatesView.tsx` | `announcementApi`, `announcementTemplateApi` |
| **Super Admin Settings (5 Tabs)** | **Account**, **Permission** (`suite=PLATFORM`), **Numbering & Prefix** (Core Prefixes only, no Firm selector / no Module Prefixes), **WhatsApp Integration**, **Activity Logs** | `/settings` | `SettingsView.tsx` | Skips `GET /settings/general` & `firmApi.getFirms` |

---

## 5. Authentication, Legacy, Route-Only & Redirected Modules

### 5.1 Authentication & Onboarding (`/login`)
- **View:** [`LoginView.tsx`](../src/views/login/LoginView.tsx)
- **Capabilities:**
  - Email / Phone + Password Login
  - Mobile Number + OTP Login
  - **7-Day Free Trial Onboarding Flow** (OTP verification + Plan selection + Business Profile setup via `POST /trial/complete-onboarding`)

### 5.2 Active Routes Without Sidebar Links (Work Management & Staff)
- **Content Planner** (`/content` → `ContentPlannerView.tsx`): Kanban/Calendar/List content pipeline, media viewer, client/approval workflows. *(Work Management sidebar section is currently commented out in [`Sidebar.tsx`](../src/components/layout/Sidebar.tsx).)*
- **Tasks** (`/tasks` → `TasksView.tsx`): Task & Today's Work management, lead feedback, follow-up tracking (`crmApi` / React Query hooks).
- **Employees** (`/employees` → `EmployeesView.tsx`): Employee CRUD (`isAdmin`-only route; not present in active sidebar arrays).

### 5.3 Redirected & Legacy View Files
- **Route Redirects in [`App.tsx`](../src/App.tsx):**
  - `/sale-management/inventory/report` → `/sale-management/reports?category=inventory`
  - `/sale-management/sales/report` → `/sale-management/reports?category=sales`
  - `/sale-management/sales/customer-assignments`, `/sale-management/sales/invoice-assignments`, `/sale-management/sales/follow-ups` → `/sale-management/sales/collections`
  - `/pending-dues` → `/sale-management/sales/collections`
  - `/proforma` → `/proforma/invoices`
  - `/sales` → `/sales/new`
- **Standalone / Legacy View Files in `src/views/` (not directly mounted as routes in `App.tsx`):**
  - [`PendingDuesView.tsx`](../src/views/pending-dues/PendingDuesView.tsx) (replaced by `/sale-management/sales/collections`)
  - [`InventoryReportView.tsx`](../src/views/sale-management/inventory/InventoryReportView.tsx) & [`SalesReportView.tsx`](../src/views/sale-management/sales-hub/SalesReportView.tsx) (consolidated into `SaleManagementReportsView.tsx`)
  - Unused nav helper groups (`billingPartiesGroup`, `billingInventoryGroup`, `billingSalesGroup`, `billingPurchaseGroup`) exist in [`Sidebar.tsx`](../src/components/layout/Sidebar.tsx) as legacy definitions.

---

## 6. API Service Layers Summary (`src/api/`)

| API Namespace | Directory | Covered Modules |
|---|---|---|
| **Auth** | `src/api/auth/` | Login, OTP, Refresh token (`tokenRefresh.ts`), Free Trial Onboarding (`POST /trial/complete-onboarding`) |
| **Platform** | `src/api/platform/` | Platform Dashboard Overview, Organizations, Sub-Organizations, Branches, Subscription Plans, Org Subscriptions, Client Products, Product Plans, Client Subscriptions, Platform Leads, Platform Clients, Platform Quotes, Proforma Invoices, Invoices, Payments, Reminders/Notifications, Announcements & Templates, Master Data, General / Account / Role / Staff / Item / Taxes / Numbering / Activity Logs Settings |
| **Commerce** | `src/api/commerce/` | Firms, Categories, Subcategories, Units, Inventory Products, Stocks/Batches, Customers, Sales Representatives, Quotations, Proforma Invoices, Sale Orders, Delivery Challans, Sales Invoices (incl. WhatsApp PDF upload & Printable PDF), Payment-In, Sales Returns, Collections, Suppliers, Purchase Requests, Purchase Returns, Cash In-Hand, Sales Dashboard, Sales Reports |
| **Work** | `src/api/work/` | Purchase Orders / Bills, Payment Out, Expenses & Expense Categories |
| **CRM** | `src/api/crm/` | Tasks, Today Work, Leads / Work-management queries & Reports analytics |
| **AI** | `src/api/ai/` | AI Copilot Chat, Conversations, Capabilities, Confirmations/Actions, Background Tasks, AI Product Image Assist |
