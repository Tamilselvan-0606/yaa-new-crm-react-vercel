import type { SettingInfoContent } from '../../components/common/SettingsInfoPopover';

export const SETTINGS_INFO: Record<string, SettingInfoContent> = {
  // ==========================================
  // GENERAL -> APPLICATION
  // ==========================================
  gstinNumber: {
    title: 'GSTIN Number',
    whatIsThis:
      'Controls whether GSTIN numbers for your firm and customers are captured and displayed on business transactions.',
    howItIsUsed:
      'When enabled, GSTIN fields appear on invoices, estimates, orders, and printed/PDF bills across all sales modules.',
    whyToUse:
      'Ensures GST-compliant invoicing and clear tax registration visibility for B2B customers and audits.',
  },
  stopSaleOnNegativeStock: {
    title: 'Stop Sale on Negative Stock',
    whatIsThis:
      'Prevents creating sales invoices or dispatches when the item quantity drops below zero in inventory.',
    howItIsUsed:
      'During billing or delivery challan creation, the system checks available stock and blocks quantities exceeding current stock on hand.',
    whyToUse:
      'Eliminates overselling, keeps stock ledgers accurate, and avoids inventory reconciliation discrepancies.',
  },
  customersPoDetailsOnTransactions: {
    title: 'Customers P.O. Details on Transactions',
    whatIsThis:
      'Enables Customer Purchase Order (PO) Number and PO Date fields inside sales transaction forms.',
    howItIsUsed:
      'When turned on, you can enter the buyer’s PO reference on estimates, proformas, sale orders, challans, and invoices.',
    whyToUse:
      'Helps B2B customers match your invoices with their internal purchase orders for faster payment approval.',
  },
  eWayBillNo: {
    title: 'E way bill no',
    whatIsThis:
      'Enables the statutory E-Way Bill number field on invoices and delivery challans for goods movement.',
    howItIsUsed:
      'Once enabled, an E-Way Bill No input appears on transaction forms and prints on dispatch documents.',
    whyToUse:
      'Maintains GST transport compliance and provides complete dispatch documentation during transit.',
  },

  // ==========================================
  // GENERAL -> MORE TRANSACTIONS
  // ==========================================
  estimateQuotation: {
    title: 'Estimate/Quotation',
    whatIsThis:
      'Enables the feature for generating price Estimates and Quotations for prospective or existing customers.',
    howItIsUsed:
      'The CRM displays the Estimate/Quotation module in Sales Hub and lets you create and share quotes directly.',
    whyToUse:
      'You can prepare formal quotes for your parties and convert an approved estimate/quotation into a sale invoice anytime.',
  },
  proformaInvoice: {
    title: 'Proforma Invoice',
    whatIsThis:
      'Enables creating preliminary Proforma Invoices prior to final dispatch or tax invoice generation.',
    howItIsUsed:
      'Shows the Proforma Invoice workflow in Sales Hub and allows 1-click conversion into a final Sale Invoice.',
    whyToUse:
      'Ideal for requesting advance payments or buyer sign-off before committing stock and final tax liability.',
  },
  salePurchaseOrder: {
    title: 'Sale/Purchase Order',
    whatIsThis:
      'Enables structured Sale Orders and Purchase Orders to track confirmed customer and supplier commitments.',
    howItIsUsed:
      'Unlocks Sale Order and Purchase Order modules so orders can be tracked from creation through fulfillment.',
    whyToUse:
      'Streamlines order fulfillment, prevents missed deliveries, and tracks pending order quantities accurately.',
  },
  deliveryChallan: {
    title: 'Delivery Challan',
    whatIsThis:
      'Enables issuing Delivery Challans for goods transport, sample dispatches, and partial deliveries.',
    howItIsUsed:
      'Activates the Delivery Challan module with stock movement tracking and conversion to Sale Invoices.',
    whyToUse:
      'Lets you dispatch goods cleanly before invoicing while keeping accurate physical stock records.',
  },
  expenses: {
    title: 'Expenses',
    whatIsThis:
      'Enables recording operational expenses, vendor bills, and day-to-day business expenditure vouchers.',
    howItIsUsed:
      'Makes the Expenses module available under Purchase Management for categorizing and tracking costs.',
    whyToUse:
      'Gives complete visibility into business overheads and accurate net profit calculations.',
  },
  salesRepresentative: {
    title: 'Sales Representative',
    whatIsThis:
      'Enables assigning and tracking Sales Representatives across customers, invoices, and collections.',
    howItIsUsed:
      'Displays the Sales Representatives module and rep attribution dropdowns on customer and billing screens.',
    whyToUse:
      'Helps monitor rep-wise sales performance, follow-ups, and collection accountability.',
  },
  collections: {
    title: 'Collections',
    whatIsThis:
      'Enables dedicated receivables follow-up, payment collection timelines, and overdue invoice tracking.',
    howItIsUsed:
      'Shows the Collections hub with aging buckets, rep assignments, follow-up logs, and quick payment collection.',
    whyToUse:
      'Speeds up receivable recovery, reduces overdue balances, and logs every customer payment commitment.',
  },

  // ==========================================
  // TAXES & GST
  // ==========================================
  enableGst: {
    title: 'Enable GST',
    whatIsThis:
      'Master toggle for Goods & Services Tax (GST) calculations across products, sales, and purchase workflows.',
    howItIsUsed:
      'When enabled, tax rate selectors, CGST/SGST/IGST breakdowns, and GST summary tables appear in transactions.',
    whyToUse:
      'Automates accurate GST calculation on every bill and prepares clean tax figures for filing returns.',
  },
  enableHsnSac: {
    title: 'Enable HSN/SAC Code',
    whatIsThis:
      'Enables Harmonized System of Nomenclature (HSN) and Service Accounting Code (SAC) fields on items and bills.',
    howItIsUsed:
      'Shows HSN/SAC input fields in product setup and prints item HSN/SAC codes inside invoice line tables.',
    whyToUse:
      'Meets statutory GST invoicing rules where HSN/SAC disclosure is mandatory on tax invoices.',
  },
  enablePlaceOfSupply: {
    title: 'Enable Place of Supply',
    whatIsThis:
      'Determines whether intra-state (CGST + SGST) or inter-state (IGST) tax applies based on customer state.',
    howItIsUsed:
      'Adds a State / Place of Supply selector on invoices and orders to automatically switch between CGST+SGST and IGST.',
    whyToUse:
      'Prevents manual tax split mistakes on out-of-state sales and purchases.',
  },

  // ==========================================
  // ITEM SETTINGS
  // ==========================================
  enableItem: {
    title: 'Enable Item',
    whatIsThis:
      'Master switch for product and service catalog management across the entire CRM.',
    howItIsUsed:
      'Shows item selectors, catalog pricing, and product master screens in inventory and billing.',
    whyToUse:
      'Lets you manage standardized SKUs, pricing, and tax slabs instead of typing line items manually.',
  },
  stockMaintenance: {
    title: 'Stock Maintenance',
    whatIsThis:
      'Tracks real-time inventory quantities in stock across purchases, sales, returns, and adjustments.',
    howItIsUsed:
      'Automatically increases stock on purchases/sales returns and deducts stock on sales invoices and challans.',
    whyToUse:
      'Gives live visibility into stock in hand, stock valuation, and prevents unexpected stockouts.',
  },
  itemUnits: {
    title: 'Items Unit',
    whatIsThis:
      'Enables units of measurement (such as PCS, KGS, BOX, LTR) and unit conversions on items.',
    howItIsUsed:
      'Lets you assign primary/secondary units per product and bill quantities in the selected unit.',
    whyToUse:
      'Ensures clear quantity billing and accurate unit-level pricing across wholesale and retail sales.',
  },
  itemCategory: {
    title: 'Item Category',
    whatIsThis:
      'Allows organizing inventory items into structured Categories and Subcategories.',
    howItIsUsed:
      'Displays category and subcategory fields in Add/Edit Item forms and enables category-wise filtering.',
    whyToUse:
      'Keeps large product catalogs organized and enables category-level sales and stock analysis.',
  },
  partyWiseItemRate: {
    title: 'Party Wise Item Rate',
    whatIsThis:
      'Remembers custom or last-agreed selling prices specifically for each customer.',
    howItIsUsed:
      'When creating a bill for a party, the system recalls or applies that customer’s negotiated rate automatically.',
    whyToUse:
      'Eliminates manual price lookups for contract or repeat B2B buyers with special pricing.',
  },
  itemWiseTax: {
    title: 'Item Wise Tax',
    whatIsThis:
      'Allows assigning individual GST tax rates to each item line on a transaction.',
    howItIsUsed:
      'Displays a tax slab dropdown per product and per line item in sales and purchase forms.',
    whyToUse:
      'Essential when selling mixed goods or services that attract different GST slabs (0%, 5%, 12%, 18%, 28%).',
  },
  itemWiseDiscount: {
    title: 'Item Wise Discount',
    whatIsThis:
      'Enables applying percentage or flat discount values independently on each line item.',
    howItIsUsed:
      'Adds Discount % and Discount Amount columns inside the transaction items table.',
    whyToUse:
      'Gives flexibility to offer item-specific promotional or negotiated discounts on bills.',
  },
  wholesalePrice: {
    title: 'Wholesale Price',
    whatIsThis:
      'Adds a dedicated Wholesale Price tier alongside Minimum Wholesale Quantity for bulk orders.',
    howItIsUsed:
      'Configure wholesale rate thresholds in product setup to apply bulk pricing during billing.',
    whyToUse:
      'Supports dual retail and wholesale pricing without creating duplicate product records.',
  },
  mrpEnabled: {
    title: 'MRP',
    whatIsThis:
      'Adds a customizable Maximum Retail Price (MRP) field to items and invoice line tables.',
    howItIsUsed:
      'Enable MRP and customize its label to record and print the printed retail price per product.',
    whyToUse:
      'Helps retail and FMCG/pharma businesses display MRP clearly alongside discounted selling prices.',
  },
  calculateSalePriceFromMrpDisc: {
    title: 'Calculate Sale Price From MRP & Disc.',
    whatIsThis:
      'Automatically computes the selling price from the item MRP and discount percentage.',
    howItIsUsed:
      'Whenever MRP or discount is updated on a product, Sale Price is recalculated automatically.',
    whyToUse:
      'Saves manual pricing calculations and prevents margin errors when MRP-based discounts change.',
  },
  calculateTaxOnMrp: {
    title: 'Calculate Tax Based on MRP',
    whatIsThis:
      'Computes GST tax valuation on the product MRP instead of the discounted selling price.',
    howItIsUsed:
      'Applies the selected GST percentage directly on MRP during item tax computation.',
    whyToUse:
      'Supports industries or tax schemes where statutory GST must be calculated on MRP.',
  },
  batchTracking: {
    title: 'Batch Tracking',
    whatIsThis:
      'Enables lot-wise inventory tracking with Batch No., Expiry Date, and Manufacturing Date.',
    howItIsUsed:
      'Activates batch selection and date-format fields when adding stock, purchasing, or selling batch-managed items.',
    whyToUse:
      'Critical for pharmaceuticals, food, and perishables to monitor shelf life, FIFO dispatch, and recalls.',
  },
  batchNoEnabled: {
    title: 'Batch No.',
    whatIsThis:
      'Captures specific manufacturing lot or batch numbers for each stock inward and outward entry.',
    howItIsUsed:
      'Enable and customize the Batch No. label to track stock by lot during billing and returns.',
    whyToUse:
      'Provides full batch traceability from supplier purchase through customer delivery.',
  },
  expDateEnabled: {
    title: 'Exp Date',
    whatIsThis:
      'Tracks item expiration dates in your chosen format (mm/yy, dd/mm/yy, mm/yyyy, dd/mm/yyyy).',
    howItIsUsed:
      'Stores expiry dates per batch and highlights expiring stock during billing and stock checks.',
    whyToUse:
      'Prevents selling expired stock and helps prioritize near-expiry batches first.',
  },
  mfgDateEnabled: {
    title: 'Mfg Date',
    whatIsThis:
      'Records manufacturing dates per item batch using your preferred date format.',
    howItIsUsed:
      'Captures Mfg Date alongside Batch No. on product batches and prints it where configured.',
    whyToUse:
      'Supports quality assurance, warranty verification, and statutory labeling compliance.',
  },
  itemCustomFields: {
    title: 'Item Custom Fields',
    whatIsThis:
      'Lets you create extra user-defined product attributes such as Color, Brand, Size, or Fabric.',
    howItIsUsed:
      'Add custom Text, Number, or Date fields and choose whether each field prints on invoices.',
    whyToUse:
      'Tailors your item catalog to industry-specific specifications without cluttering standard fields.',
  },
};
