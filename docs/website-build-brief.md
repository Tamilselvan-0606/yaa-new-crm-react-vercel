# YAA ERP Marketing Website — Build Brief (Next.js, SEO + AEO + GEO, Google Analytics)

Brief for building the public marketing website of **YAA ERP** (by **YAA Creations**). It is based on the application source: `src/App.tsx`, `src/components/layout/Sidebar.tsx`, `src/views/*`, `src/styles/tokens.css`, `docs/project-modules.md`.

> **Rule for all copy:** only claim what the product does today (Section 3). Anything marked `TODO(client)` (pricing, testimonials, customer counts, certifications, phone, address) must be supplied by the business. Do not invent it.

> **Name:** the product was renamed from YaaCRM. Use **YAA ERP** in all website copy, exactly as in the logo, with the tagline **Plan • Manage • Grow**. Do not use "YaaCRM" anywhere. The app's own text currently says "YaaERP"; `TODO(client)`: confirm one spelling for both.

_Last updated: 23 December 2026_

> **Status:** a first version is built with **Next.js and Material UI (MUI)** in `E:\CRM frontend\ERP website` (its README covers running and editing it). It has every page in Section 5 except `/compare/[competitor]` and `/industries/manufacturing`. Items marked `TODO(client)` are still open. Section 11 lists what is done and what is left.

---

## 1. Product summary

**YAA ERP** is a multi-tenant, role-based business management platform with two suites in one login:

| Suite | For | In one line |
|---|---|---|
| **Client Management** | Agencies, service and subscription businesses | Leads, clients, quotations, proforma invoices, invoices, payments, subscriptions, reminders, AI Copilot |
| **Sale Management** | Traders, retailers, distributors, GST-registered businesses | Multi-firm GST billing, inventory, sales hub, purchases, cash and bank, 52 reports, collections |

Shared across both: AI Copilot, WhatsApp sharing of documents, role permissions, staff, numbering and prefixes, activity logs, announcements and reminders.

**Positioning line (draft):** *"One platform for billing, inventory, purchases, collections and client management — built for GST-registered Indian businesses."*

**Audience:** (1) owners and accountants of small and mid-size Indian businesses, (2) agencies and service firms that bill clients on subscriptions, (3) multi-branch and multi-firm organizations.

**Primary CTA:** *Start 7-day free trial.* The app has a trial onboarding flow (OTP verification, plan selection, business profile). **Secondary CTA:** *Book a demo.*
Login link: `https://<app-domain>/login` (`TODO(client)`: production app URL).

---

## 2. Brand and design tokens (taken from the app — use the same colors)

Source: `src/styles/tokens.css`. The app uses CSS variables and never hard-codes colors in components. Mirror them in the website's Material UI theme.

### 2.1 Light theme (default)

| Token | Hex | Use on the website |
|---|---|---|
| `--ink` / `--primary` | `#153A4C` | Header, hero background, primary buttons, headings accent, footer |
| `--primary-strong` | `#0E2A38` | Button hover, deep sections |
| `--ink-raised` | `#1F4A5F` | Cards on dark sections, hover surfaces |
| `--highlight` | `#FFC24B` | Accent / CTA highlight, badges, underline marks (text on it: `#153A4C`) |
| `--accent-on-dark` | `#7FB2C8` | Links and icons on dark backgrounds |
| `--text-on-dark` | `#B7C9D2` | Body text on dark backgrounds |
| `--bg` | `#EFEFEF` | Page background |
| `--card` | `#FFFFFF` | Cards, forms |
| `--card-tint` | `#E1EBEF` | Alternating section background |
| `--tint` / `--tint-strong` | `#E9EFF2` / `#DCE6EA` | Feature icon tiles, table stripes |
| `--paper` | `#FAFAFA` | Mock document previews |
| `--border` | `#DDDDDD` | Dividers, card borders |
| `--text` | `#14242D` | Body text |
| `--text-secondary` | `#494949` | Secondary text |
| `--text-muted` | `#666666` | Captions |
| `--success` / `--success-tint` | `#116A33` / `#E1F0E5` | Positive stats, "Paid" chips |
| `--warning` / `--warning-tint` | `#8A5100` / `#F7EDD8` | "Pending" chips |
| `--danger` / `--danger-tint` | `#C0262D` / `#F9E3E3` | "Overdue" chips |
| `--info` / `--info-tint` | `#1D4ED8` / `#E2E9FA` | Info chips |

### 2.2 Dark theme (optional toggle; app uses `data-theme="dark"`)

`ink #1C485C`, `primary #357793`, `primary-text #8FC3D9`, `bg #0B1A22`, `card #132830`, `card-tint #15303B`, `border #25414D`, `text #EAF1F4`, `text-secondary #AFC0C8`, `text-muted #8FA3AC`, `success #4FD388`, `warning #F5BE55`, `danger #F27480`, `info #85B6FF`.

### 2.3 Typography, shape, motion

- **Fonts:** **Archivo** (UI and headings, weights 400–800) and **Space Mono** (only for numbers and codes such as invoice numbers). Load with `next/font/google` (self-hosted, no layout shift). Tables use tabular numbers.
- **Radius:** 4px for controls, 6px for cards. **No pill buttons** (that is the app's look). Headings use `letter-spacing: -0.02em`.
- **Base size:** 16px on the website. The app uses 14.5px body text.
- **Look:** flat and calm with deep teal-ink blocks and a single yellow highlight. Light shadows only. Use the real product look (tables, status chips, printed bill) in the screenshots.
- **Motion:** short ease-out (`cubic-bezier(0.33, 1, 0.68, 1)`). Respect `prefers-reduced-motion`.
- **Logo:** use the YAA ERP logo files listed in 2.5.
- **Images:** the existing stock images (`crm_illustration.jpg`, `crm_laptop_bg.jpg`, `crm_laptop_violet.jpg`) should be **replaced with real product screenshots**.

### 2.4 Material UI theme

Set in `lib/theme.ts` with `createTheme`. Components use theme values, not one-off colours, where MUI has a slot for them.

```ts
createTheme({
  cssVariables: true,
  palette: {
    primary: { main: '#153A4C', dark: '#0E2A38', light: '#1F4A5F', contrastText: '#FFFFFF' },
    secondary: { main: '#FFC24B', contrastText: '#153A4C' }, // the gold highlight
    success: { main: '#116A33' }, warning: { main: '#8A5100' }, error: { main: '#C0262D' }, info: { main: '#1D4ED8' },
    background: { default: '#EFEFEF', paper: '#FFFFFF' },
    text: { primary: '#14242D', secondary: '#494949' },
    divider: '#DDDDDD',
  },
  shape: { borderRadius: 4 }, // cards override this to 6
  typography: { fontFamily: 'var(--font-archivo), system-ui, sans-serif', button: { textTransform: 'none', fontWeight: 700 } },
})
```

**Contrast:** body text `#14242D` on `#EFEFEF`/white passes. Use `#153A4C` text on `#FFC24B` (passes). Do not put white text on `#FFC24B`.

### 2.5 Logo

The logo is an origami-style bird in teal and gold, followed by "YAA" in navy, "ERP" on a gold block, and the tagline "PLAN • MANAGE • GROW". All files are in the app's `public/` folder; copy them into the website's `public/`.

| File | What it is | Use on the website |
|---|---|---|
| `logo-full.png` (720 × 187) | Bird + name + tagline, trimmed | Header, footer on light backgrounds |
| `logo-icon.png` (256 × 256) | Bird only | Small spaces, touch icon, dark sections |
| `favicon.png` (64 × 64) | Bird only | Browser tab |
| `splash-wordmark.png` (700 × 162) | Name + tagline, no bird | Where the bird is shown separately |
| `1-icon-only-*`, `2-text-only-*`, `3-icon-and-text-*` | Full-size originals, transparent and white background | Source files for new sizes, print and social images |

**Rules**
- **Dark backgrounds:** the navy letters disappear on `#153A4C`. Place the full logo on a white plate (6px radius), or use the bird alone. `TODO(client)`: a white-text version from the designer would remove the need for the plate.
- **Do not** recolour, stretch or rotate the logo, or retype the name in another font next to it.
- **Alt text:** "YAA ERP". Keep clear space of about half the bird's height on all sides.
- **Logo colours** (approximate, for illustrations only): teal `#06B4BE`, gold `#FFC20E`, navy `#0B4A66`. Buttons, text and sections still use the app palette in 2.1.
- **Social image:** design a 1200 × 630 image with the logo on white. `logo-full.png` is too wide and short to use as the Open Graph image on its own.

**Signature animation (optional):** the app opens with the bird flying in from the left, looping while the logo appears, then leaving at the top right. The website hero can reuse it (`public/splash.css`, `splash-bird.png`, markup in `src/components/common/BirdSplash.tsx`). Play it once inside the hero. Do **not** put it in front of the page as a loading screen, because it would delay the content and hurt LCP and SEO.

---

## 3. Feature inventory (what the app actually does)

### 3.1 Sale Management suite

**Multi-firm and company profile**
- Several firms (companies) under one organization, with a default firm.
- Each firm holds name, code, phone, email, **GSTIN**, address, state, pincode, logo and authorized signature.
- **GSTIN verification:** enter a 15-character GSTIN and the app checks it against GST records and fills in the business name, address, state and pincode. Available when adding a firm, customer or supplier, and during sign-up.
- Firm details, logo and signature print on every document.
- Sub-organizations and branches, each scoped to its own data.

**Inventory**
- Categories and subcategories, products or items with units, HSN/SAC, MRP and wholesale pricing, batch, expiry and manufacturing dates, and party-wise rates.
- Stock levels and movements, low-stock alerts, bulk product upload, AI product-image assist.
- Custom item fields and "stop sale on negative stock".

**Sales hub**
- Customers, with ledger and balances.
- Sales representatives, with customer and invoice assignments.
- Estimate / Quotation → Proforma Invoice → Sales Order → Delivery Challan → **Sales Invoice**. A document can be converted straight to a later stage (for example, an estimate directly to an invoice), and linked documents show where they came from.
- GST invoices: CGST + SGST for intra-state and IGST for inter-state, discounts, split payments (cash, UPI, bank, card, cheque, credit), shipping charges.
- Payment-In receipts that settle invoices.
- Sales Return.
- Collections: pending dues, overdue tracking, follow-ups, rep-wise collections.
- Print, PDF, and **WhatsApp sharing** of every document.

**Purchases**
- Suppliers with payable tracking.
- Purchase Request (approval workflow) → Purchase Bill → Purchase Return (debit note) → Payment Out (split payments).
- Expenses with expense categories.

**Cash and bank**
- Bank and UPI accounts with balances and transactions. Cash-in-hand drawer and adjustments.

**Reports: 52 reports in 7 categories** (CSV and print export)
1. Transaction (8): Bill-wise profit, All transactions, Sales invoice report, Purchase bills, Day book, Profit & Loss, Cashflow, Balance sheet.
2. Inventory and stock (8): Stock summary and valuation, Low-stock alerts, Item movement, Category-wise stock and sales, and more.
3. Purchase (6): Purchase summary, Supplier statement, Purchase by supplier, Purchase return, Purchase request, Payment-out.
4. Sales hub (12): Sales performance, Customer statement, Sales by customer, Sales return, Estimate, Proforma, Sales order and Challan reports, Party-wise P&L, Parties balance, and more.
5. Collection and banking (5): Collection, Payment receipts, Rep collection, Customer aging, Bank statement.
6. Expense (3): Summary, Category summary, Transactions.
7. Tax and GST (10): HSN summary, GSTR-1 slabs, GSTR-2 (ITC), GSTR-3B net liability, GST transactions, GSTR-9 annual summary, SAC, GST rate, Discount, TDS/TCS and 27EQ.

**Dashboard:** sales vs purchase trends (6M / 1Y / All), collection status, quick add transaction, calculator, quick add item, summary KPIs.

### 3.2 Client Management suite

- **Clients and leads:** a lead pipeline with follow-ups and status updates, lead-to-client conversion, a client directory with GST/PAN, a subscription and billing summary.
- **Products and plans:** a client product catalog and pricing plans.
- **Quotations, proforma invoices, invoices:** create, edit, duplicate, convert, print or PDF, share on WhatsApp and Gmail.
- **Payments:** a ledger, record a payment, download a receipt.
- **Subscriptions:** billing cycles, GST, discounts, bonus months, renewals.
- **Reminders and announcements inbox.**
- **Role-based dashboards:** organization admin, sub-organization admin, branch admin and a personal staff dashboard (my leads, follow-ups, tasks, pending content).
- **Reports and analytics:** revenue trend, product revenue, conversion funnel, payment status, top clients, 30d/90d/1y filters, CSV export.
- **Work tools:** content planner (Kanban, calendar, list; approval workflow) and tasks. *They exist as routes but are not in the current navigation, so keep them out of the main marketing claims.*

### 3.3 Platform-wide (both suites)

- **AI Copilot:** chat assistant that answers questions about the business data, confirms actions before running them (including email previews), and tracks background tasks. Keep claims modest and say "assistant", not "autonomous".
- **WhatsApp integration** for sending quotes, invoices, receipts and more as PDFs.
- **Roles and permissions** per suite, **staff** management, **branches and sub-organizations**.
- **Numbering and prefixes** per firm and document type.
- **Taxes and GST** settings with configurable rate slabs.
- **Activity logs** (audit trail).
- **Light and dark theme.**
- **Auth:** email or phone with password, mobile OTP login, 7-day free trial onboarding.

### 3.4 Platform admin (not a public feature)

Organizations, subscription plans, platform billing, announcements composer and templates. Mention only as "managed SaaS with plans", not as a feature page.

> **Do not publish:** e-way bill support (the app only has a settings switch for it, with no field on invoices yet), GST return *filing* (the app prepares GST reports; it does not file them), the terms "credit note" next to Sales Return (the product deliberately avoids that wording there), and any claim about mobile apps (`docs/mobile` exists, but status is not confirmed, so `TODO(client)`).

### 3.5 Key features to lead with

Use these ten on the home and features pages, in this order.

| # | Feature | What the customer gets |
|---|---|---|
| 1 | **Two suites in one login** | Trading and billing (Sale Management) and leads, clients and subscriptions (Client Management) on one platform |
| 2 | **GST invoicing** | CGST + SGST or IGST by state, discounts, split payments, bills with the firm's logo and signature |
| 3 | **Verified GST details** | Type a GSTIN and the business name and address fill in, for firms, customers and suppliers |
| 4 | **Estimate-to-payment flow** | Convert an estimate, proforma, order or challan onward without retyping it |
| 5 | **AI Copilot** | Ask about sales, dues or stock in plain language; it asks for confirmation before it changes anything |
| 6 | **Multi-firm, sub-organization and branch control** | Several firms and branches under one organization, each user limited to their own level |
| 7 | **Inventory with batch and expiry** | MRP and wholesale prices, low-stock alerts, Excel upload, and AI that suggests product details from a photo |
| 8 | **Collections and sales reps** | Overdue tracking, customers assigned to reps, rep-wise collection reports |
| 9 | **52 reports** | Profit and loss, balance sheet, stock, customer aging, GSTR-1, GSTR-2, GSTR-3B and GSTR-9 summaries |
| 10 | **WhatsApp sharing** | Send quotations, invoices and receipts as PDFs |

### 3.6 How YAA ERP is different

**One-line answer (use on the site):** *"Many small businesses use one app for billing and another for managing clients. YAA ERP brings GST billing, inventory, purchases, collections, leads and subscriptions together in one login, with an AI assistant that works on your own business data."*

#### Main differences

1. **Trading and client work together.** A business that sells goods and also bills clients on subscriptions can run both here, and switch between the two suites from the sidebar.
2. **An AI assistant that asks first.** Copilot answers from the organization's own data, stays within the user's access level, and shows the action for approval before running it.
3. **Built for a business with levels.** Organization → sub-organization → branch → staff, with separate dashboards and permissions, instead of one owner account with a few extra users.
4. **Collections are part of the product.** Overdue invoices, rep assignments and rep-wise collection reports sit next to billing, not in a separate spreadsheet.
5. **AI help with product entry.** A product photo can suggest the name, description, category and unit; the user picks which suggestions to keep.

#### Comparison by type of software

This compares categories, not named products. "Usually" and "often" matter here: individual products vary, so keep those words in the copy.

| Need | Billing-only app | Desktop accounting software | Standalone CRM | **YAA ERP** |
|---|---|---|---|---|
| GST invoices | Yes | Yes | Usually an add-on | **Yes** |
| Inventory with batch and expiry | Often | Often | Rarely | **Yes** |
| Purchases, expenses, payments out | Usually | Yes | Rarely | **Yes** |
| Lead pipeline and follow-ups | Rarely | Rarely | Yes | **Yes** |
| Client subscriptions and renewals | Rarely | Rarely | Sometimes | **Yes** |
| Sales rep collections | Sometimes | Sometimes | Rarely | **Yes** |
| Sub-organization and branch roles | Limited | Varies | Varies | **Yes** |
| AI assistant on your own data | Varies | Varies | Often | **Yes, with approval before actions** |
| Works in a browser, nothing to install | Often | Usually not | Yes | **Yes** |

#### Do not present these as unique

GST invoicing, WhatsApp sharing, multiple firms, GSTIN lookup and GST reports are also offered by well-known Indian billing products. Describe them as strengths, never as "only YAA ERP" or "first in India".

#### Where other software may suit better (be honest in the FAQ)

- Businesses that need to **file GST returns or generate e-way bills inside the app**. YAA ERP prepares GST reports, but does not do these today.
- Businesses that must **work fully offline**. YAA ERP runs in a browser and needs a connection.

#### Before naming a competitor

The `/compare/[competitor]` pages need a check of that product's current website, a "checked on" date, a source link for each claim, and business approval (`TODO(client)`).

---

## 4. Tech stack for the website

- **Next.js 16 (App Router) + TypeScript**, with every marketing page generated as static HTML at build time.
- **Material UI 9** (`@mui/material`, `@mui/icons-material`, Emotion) for all components, with `@mui/material-nextjs` so styles are in the server-rendered HTML. No Tailwind.
- `next/font` (Archivo, Space Mono) and `next/image` (AVIF/WebP).
- Links inside MUI components go through `components/links.tsx`, a client file, because `component={Link}` cannot be passed from a server component.
- **Typed content files** in `content/` for modules, industries, questions, glossary and guides, so text can change without touching page code.
- **Forms:** demo request and contact via a Server Action or API route → email or CRM webhook, with a honeypot and rate limit. Validate with `zod` (the app already uses it).
- **Hosting:** Vercel or any Node host. Redirect `http→https` and `non-www→www` (or the reverse) with one canonical host.
- **Performance budget:** LCP < 2.5s, CLS < 0.1, INP < 200ms, JS per route < 150 KB, no layout shift from fonts or images.
- **Accessibility:** WCAG 2.1 AA (focus rings, alt text, keyboard nav, contrast from §2).

### 4.1 Folders

```
app/                    one folder per page; sitemap, robots, manifest, opengraph-image, llms.txt
  sale-management/[module]/, client-management/[module]/, industries/[industry]/, blog/[slug]/
  ai-copilot/, whatsapp-integration/, security-and-roles/, why-yaa-erp/, pricing/, faq/, glossary/ ...
  api/enquiry/          receives the demo and contact forms
components/             Header, Footer, ui (shared sections), visuals (product illustrations), ModulePage, EnquiryForm, Analytics, links, Providers
content/                modules.ts, pages.ts, nav.ts
lib/                    theme.ts, site.ts, routes.ts, analytics.ts, enquiry.ts
```

---

## 5. Site map and page content

Every page needs: one `<h1>`, a 1–2 sentence answer-style intro, benefit-led sections, a screenshot, an FAQ block (3–5 Q&As), a CTA band, breadcrumbs and internal links to 3+ related pages.

| # | URL | Page | Content |
|---|---|---|---|
| 1 | `/` | Home | Hero (headline, subline, 2 CTAs, product screenshot), trust bar (`TODO(client)`), two-suite split, 6 key-feature tiles, workflow strip (Quote → Order → Challan → Invoice → Payment), reports teaser (52 reports), AI Copilot teaser, GST and multi-firm band, industries, FAQ, final CTA |
| 2 | `/features` | Features | Whole-product grid linking to every module page |
| 3 | `/sale-management` | Sale Management suite | Overview of all groups below, with a module index |
| 4 | `/sale-management/billing-and-invoicing` | GST Billing and Invoicing | Intra/inter-state GST, split payments, print or PDF, WhatsApp, firm logo and signature on bills |
| 5 | `/sale-management/sales-workflow` | Estimates, Proforma, Orders, Challans | The conversion chain, document numbering |
| 6 | `/sale-management/customers-and-collections` | Customers, Payment-In and Collections | Ledgers, dues, aging, follow-ups, rep collections |
| 7 | `/sale-management/inventory` | Inventory and Stock | Items, batches/expiry, MRP/wholesale, bulk upload, low stock |
| 8 | `/sale-management/purchases` | Purchases and Suppliers | Request → bill → return → payment out, expenses |
| 9 | `/sale-management/cash-and-bank` | Cash and Bank | Accounts, UPI, cash drawer |
| 10 | `/sale-management/reports` | Business and GST Reports | The 52 reports by category, GSTR-1/2/3B/9 |
| 11 | `/sale-management/multi-firm-and-branches` | Multi-Firm, Branches, Sales Reps | Firms with GSTIN verification, organization levels, branch scoping |
| 12 | `/client-management` | Client Management suite | Overview |
| 13 | `/client-management/leads-and-clients` | Leads and Clients | Pipeline, follow-ups, conversion |
| 14 | `/client-management/quotes-and-invoices` | Quotations, Proforma and Invoices | Create, duplicate, convert, share |
| 15 | `/client-management/subscriptions-and-payments` | Subscriptions and Payments | Plans, cycles, renewals, receipts |
| 16 | `/client-management/reports-and-dashboards` | Dashboards and Analytics | Role dashboards, funnel, top clients |
| 17 | `/ai-copilot` | AI Copilot | What it can do, confirmation-before-action, safety statement |
| 18 | `/whatsapp-integration` | WhatsApp Sharing | Send any document as a PDF |
| 19 | `/security-and-roles` | Roles, Permissions, Audit | Role suites, staff, activity logs, org hierarchy |
| 20 | `/industries/{retail,wholesale-distribution,pharmacy,manufacturing,agencies-services}` | Industry pages | Mapped to batch/expiry, wholesale rates, subscriptions. `TODO(client)`: confirm the target industries |
| 21 | `/pricing` | Pricing | `TODO(client)`: plans come from the Subscription Plans module. Show plan cards, a comparison table, a billing toggle and an FAQ. Never invent prices |
| 22 | `/faq` | FAQ | Full list with `FAQPage` JSON-LD |
| 23 | `/blog`, `/blog/[slug]` | Blog | See §7.3 |
| 24 | `/about`, `/contact`, `/demo` | Company, contact, book a demo / free trial | Form, address and phone `TODO(client)` |
| 25 | `/privacy`, `/terms` | Legal | `TODO(client)` |
| 26 | `/why-yaa-erp` | Why YAA ERP | The one-line answer, main differences, category comparison table and "where other software may suit better" from 3.6, with an FAQ |

**Navigation:** header = Product ▾ (Sale Management, Client Management, AI Copilot, WhatsApp) · Industries ▾ · Why YAA ERP · Pricing · Resources ▾ (Blog, FAQ) · Login (ghost) · **Start free trial** (highlight `#FFC24B`). Footer = all modules, industries, legal, contact, the social profiles that actually exist.

### 5.1 Home page copy skeleton (editable)

- **H1:** "GST billing, inventory and client management in one platform"
- **Sub:** "YAA ERP helps Indian businesses invoice faster, track stock and collections, prepare GST reports and share bills on WhatsApp."
- **Why YAA ERP band:** the one-line answer from 3.6, three of the main differences, and a link to `/why-yaa-erp`.
- **6 tiles:** GST invoicing · Inventory and batches · Purchases and suppliers · Collections and dues · 52 business and GST reports · AI Copilot.
- **Proof section:** use only real numbers (e.g. "52 reports", "7 document types", "7-day free trial") until real customer stats are provided.

---

## 6. Components to design (matching the app)

- **Product mockups:** build them with real UI screenshots (Sales Invoice table with status chips, printed TAX INVOICE with firm logo and signature, Reports hub, Dashboard charts). Frame them in a simple window chrome in `#153A4C`.
- **Status chips:** Paid (`success`), Pending (`warning`), Overdue (`danger`), Draft (`info`), the same as in the app.
- **Workflow diagram:** Estimate → Proforma → Sales Order → Delivery Challan → Invoice → Payment-In, drawn as inline SVG in ink and highlight colors.
- **Cards:** 6px radius, 1px `#DDDDDD` border, white. **Section rhythm:** alternate `#EFEFEF`, white and `#153A4C` bands.
- **Buttons:** primary = `#153A4C` with white text (hover `#0E2A38`); accent = `#FFC24B` with `#153A4C` text; 4px radius.

---

## 7. SEO, AEO and GEO

### 7.1 Technical SEO (implement all)

1. **Metadata API** on every page: unique `title` (≤ 60 chars, `Page | YAA ERP`), `description` (140–160 chars), `alternates.canonical`, Open Graph and Twitter cards, `metadataBase`. Create a dynamic OG image per page (`opengraph-image.tsx`) in brand colors.
2. `app/sitemap.ts` (all pages and blog posts with `lastModified`), `app/robots.ts` (allow all, point to the sitemap, **disallow** `/api/`, `/thank-you`, and any app or login paths).
3. **Canonical host** and trailing-slash policy, with 301 redirects. Keep the marketing site on the root domain and the app on a subdomain (e.g. `app.<domain>`), and add `noindex` on the app's login.
4. **Structured data (JSON-LD):** `Organization` (logo, sameAs), `WebSite` (+ `SearchAction` only if a search exists), `SoftwareApplication` (applicationCategory `BusinessApplication`, operatingSystem `Web`, offers `TODO(client)`), `BreadcrumbList` on all inner pages, `FAQPage` on pages with FAQs, `Article` on blog posts, `Product`/`Offer` on pricing, and `LocalBusiness` only if there is a real office. Validate with the Rich Results Test.
5. **Heading and link hygiene:** a single H1, a logical H2/H3 hierarchy, descriptive anchor text, a breadcrumb on each page, 3+ internal links per page, no orphan pages.
6. **Images:** `next/image`, descriptive `alt`, explicit width and height, AVIF/WebP, lazy-load below the fold, preload the hero image only.
7. **International / locale:** `<html lang="en-IN">`, `hreflang` only if Hindi or Tamil versions are added later (`TODO(client)`).
8. **Core Web Vitals:** SSG, `next/font`, no render-blocking third-party scripts (Analytics loads with `afterInteractive`), reserve space for media.
9. Custom `404` and `500` pages with navigation back to key pages.

### 7.2 AEO — Answer Engine Optimization (featured snippets, voice, AI answers)

- Open each page with a **40–60 word direct answer** under the H1 (e.g. "What is YAA ERP?").
- Use **question-style H2s** ("Does YAA ERP support GST invoicing?", "How do I convert a quotation to an invoice?") followed by a concise answer first, then detail.
- Add a **FAQ section** (3–8 Q&As) on every module page, rendered as visible HTML and marked up with `FAQPage` JSON-LD. Keep answers under ~60 words and factual.
- Use **tables and numbered lists** for comparisons and how-tos (`HowTo` content as plain lists; Google no longer shows HowTo rich results, but the format still helps answer engines).
- Build a glossary at `/glossary` (GSTIN, GSTR-1, e-way bill, proforma invoice, delivery challan, HSN, ITC, aging report, ...) with a one-sentence definition first. These are strong long-tail and snippet targets.
- Seed FAQs from the real feature set, for example: *What is the difference between a proforma invoice and a tax invoice? Can I manage multiple GSTINs? Can I send invoices on WhatsApp? Does it support batch and expiry tracking? Which GST reports are included? How is YAA ERP different from a billing app? Does YAA ERP file GST returns?*

### 7.3 Content plan (topic clusters)

Pillar pages (long form, 1,500+ words) each with 4–6 supporting posts that link back:

| Pillar | Supporting topics |
|---|---|
| GST billing software for India | Intra vs inter-state GST, GSTR-1 vs GSTR-3B, how to verify a GSTIN, e-way bill basics |
| Inventory and stock management | Batch and expiry tracking, MRP vs wholesale pricing, low-stock reorder |
| Quote-to-cash workflow | Estimate vs proforma vs invoice, delivery challan explained, collections and aging |
| Multi-firm and multi-branch accounting | One login for several GSTINs, branch-level reporting |
| CRM for agencies and subscription businesses | Lead follow-up, recurring billing, renewals |

Also: industry landing pages, "best X software" comparison pages (only with accurate, verifiable claims), and a free tool or two (e.g. GSTIN format checker, GST calculator) as link-bait. Each blog post needs an author, a published and updated date, and a "last reviewed" note for regulatory topics.

### 7.4 GEO — Generative Engine Optimization (ChatGPT, Gemini, Perplexity, Google AI Overviews)

- **Be quotable:** short, self-contained, factual statements with specifics (number of reports, document types, supported GST types) rather than adjectives. Keep one **canonical fact sheet** page (`/about` or `/facts`) that states what YAA ERP is, who makes it, what it does and what it does not.
- **Entity clarity:** use the same name ("YAA ERP by YAA Creations"), the same logo and the same description everywhere. Add `sameAs` links (LinkedIn, X, YouTube, GitHub, Crunchbase, G2/Capterra listings as they exist).
- **Crawler access:** do **not** block AI crawlers in `robots.txt` unless the business decides to (`GPTBot`, `OAI-SearchBot`, `PerplexityBot`, `ClaudeBot`, `Google-Extended`, `CCBot`). Make this a conscious `TODO(client)` decision.
- **`/llms.txt`** at the site root: a short markdown summary of the site (what it is, key pages with one-line descriptions, contact), plus an optional `/llms-full.txt`. It's a proposed convention and not guaranteed to be read, but it is cheap.
- **Server-rendered content:** all key copy must be in the initial HTML (no content that only appears after client-side JS).
- **Freshness:** show "Last updated" dates, keep `lastModified` accurate in the sitemap, update pillar pages quarterly.
- **Third-party corroboration:** reviews and listings on G2, Capterra, Software Suggest, GetApp, Product Hunt and similar; a Google Business Profile if there is an office; consistent NAP (name, address, phone). AI engines weigh independent mentions.
- **Citable data:** publish original numbers where possible (e.g. benchmark posts, "state of GST compliance for SMEs" surveys) with a method note.
- **Brand-neutral comparisons** with a clear feature table and dates. No unverifiable "best" claims.

### 7.5 Local and India-specific

- Target the keywords "GST billing software", "invoice software India", "inventory management software for small business", "CRM for agencies India", "Tally alternative" (`TODO(client)`: legal check before naming competitors), plus Tamil Nadu or city pages if the business sells locally.
- Add `areaServed: IN` in the `Organization` and `SoftwareApplication` schema.

---

## 8. Google Analytics 4 (GA4) setup

Use `@next/third-parties` (official) or `next/script`. The ID comes from an env var, with no hard-coding.

```env
NEXT_PUBLIC_GA_ID=G-XXXXXXXXXX      # TODO(client): create the GA4 property and web data stream
NEXT_PUBLIC_SITE_URL=https://<domain>
```

```tsx
// app/layout.tsx
import { GoogleAnalytics } from '@next/third-parties/google';
// ...inside <body>, after children:
{process.env.NEXT_PUBLIC_GA_ID && <GoogleAnalytics gaId={process.env.NEXT_PUBLIC_GA_ID} />}
```

```ts
// lib/analytics.ts — typed event helper
export const track = (name: string, params: Record<string, string | number | boolean> = {}) => {
  if (typeof window !== 'undefined' && (window as any).gtag) (window as any).gtag('event', name, params);
};
```

### 8.1 Events to track (name every event in `snake_case`)

| Event | Fires when | Parameters |
|---|---|---|
| `cta_click` | Any CTA button clicked | `cta_label`, `location` (hero, header, footer, pricing...), `destination` |
| `start_trial_click` | "Start free trial" clicked (leads to the app signup) | `location` |
| `book_demo_click` | "Book a demo" clicked | `location` |
| `generate_lead` | Demo or contact form submitted successfully (**mark as a Key Event**) | `form_id`, `page` |
| `sign_up_redirect` | User reaches the app's trial onboarding from the site | `source_page` |
| `module_view` | A module page is viewed | `suite`, `module` |
| `pricing_plan_click` | A plan's CTA clicked | `plan`, `billing_cycle` |
| `pricing_toggle` | Monthly/yearly toggle changed | `billing_cycle` |
| `faq_expand` | FAQ item opened | `question` |
| `video_play` | Product video started | `video_title` |
| `outbound_click` | Click to the app's domain, WhatsApp, social | `url` |
| `scroll` | Built-in enhanced measurement | — |
| `file_download` | Brochure or sample-report download | `file_name` |
| `search` | Site search used | `search_term` |

### 8.2 Setup checklist

1. Create the GA4 property and a web data stream. Turn on **Enhanced Measurement** (page views, scroll, outbound clicks, file downloads).
2. Mark `generate_lead` and `start_trial_click` as **Key Events**.
3. **Consent:** add a cookie-consent banner using **Google Consent Mode v2** (default `denied` for `ad_storage`/`analytics_storage` for EEA/UK; for India, follow the DPDP Act and show a notice). Load GA, but only set `analytics_storage: granted` after consent. `TODO(client)`: legal review of the privacy policy and cookie policy.
4. Connect **Google Search Console** (domain property), verify through DNS, submit `sitemap.xml`, and link it to GA4. Also add **Bing Webmaster Tools** (it feeds several AI answer engines).
5. Use **UTM parameters** on every outbound CTA from campaigns. Keep a naming convention (`utm_source`, `utm_medium`, `utm_campaign`).
6. Track **cross-domain** from the marketing site to the app (`app.<domain>`) so a trial sign-up is attributed to its source. Add both to the GA4 stream's cross-domain list.
7. Filter internal traffic, and use a separate GA4 property or `debug_mode` for staging. Enable GA4 **BigQuery export** if reporting needs it.
8. Optional: Microsoft Clarity or Hotjar for heatmaps (needs consent).
9. Verify in GA4 **DebugView** before launch.

---

## 9. Launch checklist

- [ ] All `TODO(client)` items answered (pricing, URLs, contact details, legal pages, testimonials, social links, AI-crawler decision).
- [ ] Real screenshots captured from the app, with sensitive data removed (use demo data).
- [ ] Lighthouse ≥ 90 on Performance, Accessibility, Best Practices and SEO (mobile) for Home, one module page and Pricing.
- [ ] Rich Results Test passes for `Organization`, `FAQPage`, `BreadcrumbList`, `SoftwareApplication`.
- [ ] `sitemap.xml`, `robots.txt`, `llms.txt` live. Canonical host redirects verified.
- [ ] GA4 DebugView shows all events in §8.1. Consent mode working.
- [ ] Search Console and Bing Webmaster verified, sitemap submitted.
- [ ] Forms deliver to the right inbox/CRM, with spam protection.
- [ ] YAA ERP logo used everywhere (header, footer, favicon, social image, schema `logo`), readable on dark sections, and no "YaaCRM" left in the copy.
- [ ] 404 page, favicon set and `manifest.ts` (theme color `#153A4C`).
- [ ] Mobile layouts checked at 360px, 768px and 1280px, in light and dark themes.

---

## 10. Out of scope / open questions for the business

1. Final domain and the app's production URL.
2. Pricing and plan names (from the Subscription Plans module).
3. Target industries and cities, and whether Hindi or Tamil pages are wanted.
4. Real customer logos, testimonials, case studies and numbers.
5. Whether a mobile app exists and can be promoted.
6. Whether competitor comparison pages are acceptable.
7. One spelling of the name for the app and website: "YAA ERP" (logo) or "YaaERP" (app text).
8. A white-text version of the logo for dark backgrounds.
9. Whether AI crawlers should be allowed (default recommendation: allow).

---

## 11. Build status (23 December 2026)

**Done**
- 36 pages, all static, with a unique title, description and canonical address each, plus breadcrumbs and FAQ markup.
- Sitemap, robots, `llms.txt`, web manifest and a branded social image.
- Demo and contact forms with checks, a hidden spam field and a rate limit.
- Google Analytics that loads only after the visitor accepts, and events for calls to action, trial, demo, prices and form submissions.
- YAA ERP logo throughout, and the bird flying in once on the home page.

**Different from the brief**
- **Product pictures:** illustrations with sample data stand in for real screenshots.
- **Analytics:** not loaded at all until the visitor accepts, instead of Google Consent Mode. `faq_expand`, `module_view`, `pricing_toggle` and `search` events are not set up.
- **Manufacturing page:** left out, because the app has no production planning to describe.
- **Dark theme:** not included.

**Needed before launch**
1. Domain and app address (`NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_APP_URL`). Until the app address is set, "Start free trial" opens the demo form.
2. Where form submissions should go (`ENQUIRY_WEBHOOK_URL`). Until then the forms show an error and give the email address.
3. Google Analytics ID (`NEXT_PUBLIC_GA_ID`).
4. Prices, privacy policy and terms.
5. Real screenshots, and an accountant's check of the glossary and GST guides.
