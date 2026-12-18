# Settings & Configuration — Role & Suite Separation Specification

## 1. Overview

Settings access and visible configuration tabs in [`SettingsView.tsx`](../src/views/settings/SettingsView.tsx) are separated into **three distinct profiles** based on the signed-in role (`SUPER_ADMIN`, `ORG_ADMIN`, `SUB_ORG_ADMIN`, `BRANCH_ADMIN`) and active suite (`Client Management` vs `Sale Management` via [`useActiveOrgType`](../src/hooks/useActiveOrgType.ts)):

1. **Platform Administrator** (`SUPER_ADMIN` / `isPlatformAdmin = true`)
2. **Client Management** (`ORG_ADMIN`, `SUB_ORG_ADMIN`, `BRANCH_ADMIN` while active suite is `Client Management`)
3. **Sale Management** (`ORG_ADMIN`, `SUB_ORG_ADMIN`, `BRANCH_ADMIN` while active suite is `Sale Management`)

---

## 2. Frontend Behavior Matrix by Login & Suite

| Feature / Settings Tab | Tab ID | Platform Administrator (`SUPER_ADMIN`) | Client Management (`ORG_ADMIN` / `SUB_ORG_ADMIN` / `BRANCH_ADMIN`) | Sale Management (`ORG_ADMIN` / `SUB_ORG_ADMIN` / `BRANCH_ADMIN`) |
|---|---|---|---|---|
| **General** | `general` | Hidden | Hidden | Visible (`GeneralSettingsPanel`) |
| **Account** | `account` | Visible (Default tab) | Visible (Default tab) | Visible (`AccountSettingsPanel`) |
| **Permission** | `permission` | Visible | Visible | Visible (`RolePermissionsPanel`) |
| **Staff** | `staff` | Hidden | Visible (`StaffSettingsPanel`) | Visible (`StaffSettingsPanel`) |
| **Item** | `item_settings` | Hidden | Hidden | Visible (`ItemSettingsTabPanel`) |
| **Taxes & GST** | `taxes_gst` | Hidden | Hidden | Visible (`TaxesGstPanel`) |
| **Numbering & Prefix** | `numbering_prefix` | Visible (**Core Prefixes only**, no Firm selector, no Module Prefixes) | Visible (**Core Prefixes only**, no Firm selector, no Module Prefixes) | Visible (**Firm selector + Core Prefixes + 11 Module Prefixes**) |
| **Activity Logs** | `activity_logs` | Visible | Visible | Visible (`ActivityLogsPanel`) |

### Key Frontend Implementation Notes
- **Default & URL Tab Guard**:
  - When a Platform Admin or Client Management user opens `/settings` (or `/settings?tab=general` / `?tab=item_settings` / `?tab=taxes_gst` / `?tab=transaction`), `SettingsView.tsx` falls back to `account`.
  - When switching suites between `Client Mgmt` and `Sale Mgmt` while already on `/settings`, disallowed tabs immediately reset to `account`.
- **Skipped Org/Sale Queries**:
  - `useGetGeneralSettingsQuery` (`GET /settings/general`) and `firmApi.getFirms` (`loadFirms`) are skipped when `isCoreSettingsOnly` (`isPlatformAdmin || isClientManagement`) is `true`.
- **Numbering & Prefix Behavior** ([`NumberingPrefixPanel.tsx`](../src/views/settings/NumberingPrefixPanel.tsx)):
  - When `hideFirmAndModulePrefixes` is `true` (Platform Admin & Client Management):
    - Firm dropdown and **Module Prefixes** (11 Sale/Purchase workflow fields) are hidden.
    - Only the 4 **Core Prefixes** (`invoice`, `proforma`, `payment`, `quotation`) are shown and included in the save payload.
    - `firmId` is omitted from `GET /settings/numbering`, `PUT /settings/numbering`, and `POST /settings/numbering/reset`.
  - When `hideFirmAndModulePrefixes` is `false` (Sale Management):
    - Full Firm selector + Core Prefixes (`invoice`, `proforma`, `payment`, `quotation`) + 11 Module Prefixes (`estimation`, `proforma_invoice`, `sale_invoice`, `sales_order`, `delivery_challan`, `payment_in`, `sales_return`, `purchase_request`, `purchase_bill`, `purchase_return`, `payment_out`) are active and scoped by `firmId`.
- **Staff Filter Toolbar** ([`StaffSettingsPanel.tsx`](../src/views/settings/StaffSettingsPanel.tsx)):
  - Uses shared `<SearchBar />` + `<FilterDropdown />` (`Status : All`, `Active`, `Invited`, `Inactive`) with **Apply** / **Reset** controls and `Total Staff` count, passing `search` and `status` query params to `GET /settings/staff`.

---

## 3. Existing Backend API Mapping & Status

| Settings Tab | Component | Current Endpoints Used | Status |
|---|---|---|---|
| **Account** | `AccountSettingsPanel.tsx` | `GET /settings/account`, `PUT /settings/account`, `PATCH /settings/account`, `PUT /settings/account/password`, `PATCH /settings/account/2fa` | Integrated (`accountSettingsApi.ts`) |
| **Permission** | `RolePermissionsPanel.tsx` | *None — local React state (`defaultRoleRecords`) only* | **Backend API Required** |
| **Staff** | `StaffSettingsPanel.tsx` | `GET /settings/staff`, `POST /settings/staff`, `DELETE /settings/staff/:id` | Partially integrated (`staffSettingsApi.ts`) — needs `PATCH` update + scope support |
| **Numbering & Prefix** | `NumberingPrefixPanel.tsx` | `GET /settings/numbering`, `PUT /settings/numbering`, `PATCH /settings/numbering`, `POST /settings/numbering/reset`, `POST /settings/numbering/prefixes`, `DELETE /settings/numbering/prefixes/:prefix` | Integrated (`numberingApi.ts`) — **requires backend scope handling without `firmId`** |
| **Activity Logs** | `ActivityLogsPanel.tsx` | `GET /settings/activity-logs` | Integrated (`activityLogApi.ts`) — requires role/tenant/suite scoping |
| **General** *(Sale Mgmt only)* | `GeneralSettingsPanel.tsx` | `GET /settings/general`, `PUT /settings/general`, `PATCH /settings/general` | Integrated (`generalSettingsApi.ts`) |
| **Item** *(Sale Mgmt only)* | `ItemSettingsTabPanel.tsx` | `GET /settings/item`, `PUT /settings/item` | Integrated (`itemSettingsApi.ts`) |
| **Taxes & GST** *(Sale Mgmt only)* | `TaxesGstPanel.tsx` | `GET /settings/taxes`, `PUT /settings/taxes`, `PATCH /settings/taxes`, `GET/POST/PUT/DELETE /settings/tax-rates` | Integrated (`taxSettingsApi.ts`) |

---

## 4. Required Backend API Updates & New Endpoints

To fully support separate configurations across **Platform Administrator**, **Client Management**, and **Sale Management** (`Organization`, `Sub-Organization`, and `Branch` logins), the following backend changes are required:

### A. Context Scoping Header / Resolution Rules
All `/settings/*` endpoints should support clean tenant + suite resolution:
- **Platform Administrator** (`SUPER_ADMIN`, no tenant override): reads/writes global platform-level records (`organizationId = null`).
- **Organization / Sub-Organization / Branch**: uses authenticated user's organization/sub-organization/branch context (plus `x-organization-id`, `x-sub-organization-id`, `x-branch-id` when applicable).
- **Suite Differentiation (`suite` / `scope`)**: Where Client Management and Sale Management must store independent settings for the same Organization (especially **Numbering & Prefix** and **Permission**), accept an optional query/body/header scope such as `suite=CLIENT_MANAGEMENT | SALES_MANAGEMENT | PLATFORM` (defaulting cleanly when omitted).

---

### B. Numbering & Prefix (`/settings/numbering`) — **Required Update**
Previously `NumberingPrefixPanel` always passed `firmId`. Now **Platform Administrator** and **Client Management** omit `firmId` and send only the 4 core keys (`invoice`, `proforma`, `payment`, `quotation`).

1. **`GET /settings/numbering`**
   - **Query params**: `firmId?: string`, `suite?: 'PLATFORM' | 'CLIENT_MANAGEMENT' | 'SALES_MANAGEMENT'`
   - **Requirement**: Do **not** require `firmId`.
     - If `firmId` is provided (Sale Management): return firm-level settings (4 core + 11 module prefixes).
     - If `firmId` is omitted and caller is Platform Admin: return Platform Admin numbering settings (`invoice`, `proforma`, `payment`, `quotation`).
     - If `firmId` is omitted and caller is Organization/Sub-Org/Branch in Client Management: return Client Management numbering settings (`invoice`, `proforma`, `payment`, `quotation`).

2. **`PUT /settings/numbering` & `PATCH /settings/numbering`**
   - **Request body**:
     ```json
     {
       "firmId": "optional-uuid-only-in-sale-management",
       "suite": "CLIENT_MANAGEMENT",
       "prefixOptions": ["INV-", "PI-", "PAY-", "QUO-"],
       "transactionPrefixes": {
         "invoice": { "prefix": "INV-", "nextNumber": 1 },
         "proforma": { "prefix": "PI-", "nextNumber": 1 },
         "payment": { "prefix": "PAY-", "nextNumber": 1 },
         "quotation": { "prefix": "QUO-", "nextNumber": 1 }
       }
     }
     ```
   - **Requirement**: Accept requests without `firmId` and persist core prefixes without overwriting Sale Management module prefixes (`estimation`, `sales_order`, `delivery_challan`, etc.).

3. **`POST /settings/numbering/reset`**
   - **Request body**: `{ "firmId"?: string, "suite"?: string }`
   - **Requirement**: Reset the scoped record (Platform, Client Management, or specific Firm in Sale Management) when `firmId` is omitted or empty `{}`.

4. **`POST /settings/numbering/prefixes` & `DELETE /settings/numbering/prefixes/:prefix`**
   - **Requirement**: Scope custom prefix options cleanly for Platform Admin, Client Management, and Sale Management.

> **Frontend follow-up note**: Client Management document creation screens (`QuotesView`, `NewInvoiceView`, `InvoicesView`) do not yet consume `useGetNumberingSettingsQuery` (`GET /settings/numbering`); once backend supports `firmId`-less / `suite=CLIENT_MANAGEMENT` responses, those views can apply configured `quotation`, `proforma`, `invoice`, and `payment` prefixes directly.

---

### C. Role Permissions (`/settings/roles`) — **New Backend API Needed**
[`RolePermissionsPanel.tsx`](../src/views/settings/RolePermissionsPanel.tsx) currently initializes roles from static `defaultRoleRecords` and mutates local state only. Separate roles/permissions are needed across Platform Admin, Client Management, and Sale Management:

1. **`GET /settings/roles`**
   - **Query params**: `search?: string`, `status?: 'Active' | 'Inactive'`, `suite?: 'PLATFORM' | 'CLIENT_MANAGEMENT' | 'SALES_MANAGEMENT'`
   - **Response**: `{ success, data: RoleRecord[] }` with `id`, `serialNo`, `roleName`, `type` (`'Custom' | 'System'`), `status`, `adminAccess`, `modulePermissions: [{ moduleId, moduleName, isSubModule, parentModuleId, actions: { add, view, edit, delete, approval } }]`, `createdOn`.
   - Should return role definitions filtered appropriately for Platform Admin vs Client Management modules vs Sale Management modules.
2. **`POST /settings/roles`** — Create role with `modulePermissions`.
3. **`PUT /settings/roles/:id`** / **`PATCH /settings/roles/:id`** — Update role name, status, `adminAccess`, and `modulePermissions`.
4. **`DELETE /settings/roles/:id`** — Delete custom role (reject deleting protected `System` roles with `400`/`403`).

---

### D. Staff Management (`/settings/staff`) — **Recommended Updates**
Hidden for Platform Administrator; active for **Organization**, **Sub-Organization**, and **Branch** logins in both Client Management and Sale Management.

1. **`GET /settings/staff`** *(already integrated)*
   - Supports `search`, `status` (`Active` | `Invited` | `Inactive`), `roleId`.
   - **Needed backend behavior**: Enforce hierarchy scoping — Organization sees org + sub-org + branch staff (filterable if `subOrganizationId` / `branchId` are passed); Sub-Organization sees its own + child branch staff; Branch Admin sees only its branch staff.
2. **`PATCH /settings/staff/:id` / `PUT /settings/staff/:id`** *(new — currently missing in `staffSettingsApi.ts`)*
   - Allow editing staff `name`, `phone`, `department`, `roleId`, and toggling `status` (`Active` / `Inactive`) without deleting and re-creating the user.
3. **`POST /settings/staff` & `DELETE /settings/staff/:id`** *(already integrated)*
   - Ensure `roleId` validates against live roles from `/settings/roles` for that organization/scope.

---

### E. Account (`/settings/account`) & Activity Logs (`/settings/activity-logs`)
1. **`Account` (`/settings/account`, `/settings/account/password`, `/settings/account/2fa`)**
   - Ensure `GET` / `PUT` / `PATCH /settings/account` updates the signed-in user (`SUPER_ADMIN`, `ORG_ADMIN`, `SUB_ORG_ADMIN`, `BRANCH_ADMIN`) consistently across all 3 profiles, including `avatarUrl`, `name`, `email`, `phone`, and `twoFactorEnabled`.
2. **`Activity Logs` (`/settings/activity-logs`)**
   - Ensure strict isolation:
     - **Platform Administrator** sees platform-level & SuperAdmin audit events.
     - **Organization / Sub-Organization / Branch** admins see only logs within their tenant/sub-org/branch boundary (optionally filterable by `suite=CLIENT_MANAGEMENT | SALES_MANAGEMENT`).

---

## 5. Summary Checklist for Backend & Frontend Alignment

- [x] Frontend tab separation in `SettingsView.tsx` across **Platform Administrator**, **Client Management**, and **Sale Management**.
- [x] Frontend `NumberingPrefixPanel.tsx` hiding **Firm** & **Module Prefixes** and omitting `firmId` for Platform Admin & Client Management.
- [x] Frontend `StaffSettingsPanel.tsx` updated to reusable `SearchBar` + `FilterDropdown` (`Apply` / `Reset` + `Total Staff`).
- [ ] Backend: Make `firmId` optional on `GET/PUT/PATCH/POST /settings/numbering` (+ `reset`) with Platform & Client Management scope isolation.
- [ ] Backend: Add `GET/POST/PUT/DELETE /settings/roles` to persist `RolePermissionsPanel` by scope/suite.
- [ ] Backend: Add `PATCH /settings/staff/:id` and enforce Org / Sub-Org / Branch hierarchy on `/settings/staff`.
- [ ] Backend: Confirm role/tenant/suite scoping on `GET /settings/activity-logs` and `GET/PUT /settings/account`.
