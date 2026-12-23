# Firms: Business Profile Fields (Logo, Signature, GSTIN, Address) Backend Changes Needed

**Goal:** Store and return the firm's business profile (GSTIN, email, logo, signature, address, etc.) so printed
bills / PDFs show the selected firm's own details, including its **signature**.

Today the Firms API only stores `firm_name`, `mobile_number`, `sub_organization_id`, `branch_id` and `status`.
The Firms form already collects the extra details, but the backend drops them, so they were only kept in the
browser's local storage. That means they do not reach other users or other browsers, and they are missing from
every document response (`/commerce/invoices`, `/work/purchase-orders`, ...).

---

## 1. Current behavior (the problem)

Request sent by the app on `PUT /firms/{id}` (after the logo was uploaded through `POST /uploads/base64`):

```json
{
  "firm_name": "KV enterprises",
  "mobile_number": "7859655482",
  "sub_organization_id": null,
  "branch_id": null,
  "status": "Active",
  "gstin": "33AAACI1607G2Z8",
  "email": null,
  "logo_url": "https://<bucket>/attachments/firm_logo_1766300000000.png",
  "signature_url": "https://<bucket>/attachments/firm_signature_1766300000001.png",
  "business_address": "12, Main Road, Salem",
  "pincode": "636001",
  "state": "Tamil Nadu",
  "business_description": null,
  "business_type": null,
  "business_category": null
}
```

The save returns `200` and updates `updated_at`, but the next `GET /firms` returns every business field as `null`:

```json
{ "gstin": null, "email": null, "business_address": null, "pincode": null, "state": null,
  "business_type": null, "business_category": null, "business_description": null,
  "logo_url": null, "signature_url": null }
```

The Swagger contract for `POST /firms` also lists only the five basic fields, so the extra fields are ignored.

---

## 2. Database changes

Add nullable columns to `firms`:

| Column | Type | Notes |
|---|---|---|
| `gstin` | `varchar(15) \| null` | 15-char GSTIN, uppercase. Pattern `^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$` |
| `email` | `varchar(255) \| null` | valid email |
| `logo_url` | `text \| null` | URL returned by `POST /uploads/base64` |
| `signature_url` | `text \| null` | URL of the authorized-signatory image printed on documents |
| `business_address` | `text \| null` | |
| `pincode` | `varchar(10) \| null` | |
| `state` | `varchar(100) \| null` | |
| `business_description` | `text \| null` | |
| `business_type` | `varchar(100) \| null` | |
| `business_category` | `varchar(255) \| null` | |

---

## 3. Endpoint changes

### 3.1 `POST /firms` and `PUT /firms/{id}`

Accept all fields above (all optional, `null` allowed so a value can be cleared). Keep the existing fields as they are.
Validate `gstin`, `email` and the image fields (must be http(s) URLs or `null`).

### 3.2 `GET /firms`, `GET /firms/{id}`, and the create/update responses

Return every field above, **once each** (see 3.4 for the duplicate keys that should be removed):

```json
{
  "gstin": "33AAACI1607G2Z8",
  "email": null,
  "business_address": "12, Main Road, Salem",
  "pincode": "636001",
  "state": "Tamil Nadu",
  "business_type": null,
  "business_category": null,
  "business_description": null,
  "logo_url": "https://<bucket>/attachments/firm_logo_1766300000000.png",
  "signature_url": "https://<bucket>/attachments/firm_signature_1766300000001.png"
}
```

### 3.4 Remove the duplicate keys from the firm responses

Today every firm in `GET /firms` is returned twice, once in snake_case and once in camelCase, plus a third alias for
GSTIN. This doubles the payload and makes it unclear which key is the source of truth:

| Keep (snake_case) | Remove (duplicate) |
|---|---|
| `organization_id` | `organizationId` |
| `sub_organization_id` | `subOrganizationId` |
| `sub_organization_name` | `subOrganizationName` |
| `branch_id` | `branchId` |
| `branch_name` | `branchName` |
| `firm_name` | `firmName` |
| `firm_code` | `firmCode` |
| `mobile_number` | `mobileNumber` |
| `gstin` | `gst_number`, `gstNumber` |
| `business_address` | `businessAddress` |
| `business_type` | `businessType` |
| `business_category` | `businessCategory` |
| `business_description` | `businessDescription` |
| `logo_url` | `logoUrl` |
| `signature_url` | `signatureUrl` |
| `is_default` | `isDefault` |
| `created_at` | `createdAt` |
| `updated_at` | `updatedAt` |

Use **snake_case only** on the `/firms` endpoints. It matches the request bodies (`firm_name`, `mobile_number`,
`sub_organization_id`, ...) and the list query params (`sub_organization_id`, `branch_id`), and the frontend reads
snake_case first. Note the frontend reads `sub_organization_name` and `branch_name` in snake_case only, so those two
must stay in snake_case. The frontend also falls back to camelCase, so dropping the duplicates breaks nothing.

The nested `firm` object on documents (section 3.3) is separate: keep it in camelCase like the other document
fields (`firmId`, `firmName`), also **without** snake_case duplicates (`firm_name`, `firm_code`, `mobile_number`,
`business_address`, `logo_url`, ...).

### 3.3 Nested `firm` object on documents

Wherever a document already returns `firmId` / `firmName` / `firm` (Sales Invoices, Sale Orders, Estimates,
Proforma, Delivery Challans, Sales Returns, Payment In, Purchase Requests, Purchase Bills, Purchase Returns,
Payments Out, Expenses), the nested `firm` object must include the saved values instead of `null`:

```json
"firm": {
  "id": "fd137361-6b81-481b-b60b-a4239a6518e1",
  "firmName": "KV enterprises",
  "firmCode": "FRM-002",
  "mobileNumber": "7859655482",
  "gstin": "33AAACI1607G2Z8",
  "email": null,
  "businessAddress": "12, Main Road, Salem",
  "pincode": "636001",
  "state": "Tamil Nadu",
  "businessDescription": null,
  "logoUrl": "https://<bucket>/attachments/firm_logo_1766300000000.png",
  "signatureUrl": "https://<bucket>/attachments/firm_signature_1766300000001.png"
}
```

The frontend already reads `gstin`, `email`, `businessAddress`, `pincode`, `state`, `businessDescription`,
`logoUrl` and `signatureUrl` (and the snake_case variants) from this object. No further frontend change is needed
once the API returns them.

---

## 4. Image upload

The app uploads the logo and signature with `POST /uploads/base64` (`{ image, folder: "attachments", fileName }`)
and sends the returned URL as `logo_url` / `signature_url`. Please confirm:

- `folder: "attachments"` is accepted for firm images (or tell us the folder name to use, e.g. `firms`).
- The returned URLs are publicly readable (or readable through `GET /uploads/image-proxy?url=`), because they are
  rendered in printed bills and PDFs.

---

## 5. Acceptance checklist

1. `PUT /firms/{id}` with `logo_url` and `signature_url` stores them, and the next `GET /firms` returns them.
2. `GET /commerce/invoices` (and the other document lists) return the stored values in `firm`.
3. Sending `null` for a field clears it.
4. Invalid `gstin` / `email` returns `400 VALIDATION_ERROR` with the field path.
5. Existing clients that send only the five original fields keep working.
6. Each firm field appears once in the `/firms` responses (snake_case), and once in the nested document `firm`
   (camelCase). No duplicate keys.
