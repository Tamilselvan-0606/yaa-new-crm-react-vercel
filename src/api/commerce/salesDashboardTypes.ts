/**
 * Unified Sales Dashboard Types
 * Endpoint: GET /commerce/sales/dashboard (alias /commerce/sales/dashboard/overview)
 */

export type SalesDashboardPeriod =
  | 'today'
  | 'week'
  | 'month'
  | 'year'
  | 'all'
  | 'this_week'
  | 'this_month'
  | 'last_month'
  | 'this_quarter'
  | 'this_year';

export type SalesDashboardSection =
  | 'kpis'
  | 'salesVsPurchase'
  | 'collectionStatus'
  | 'modules'
  | 'reportSummary'
  | 'lowStock'
  | 'topProducts'
  | 'recent';

export interface SalesDashboardParams {
  period?: SalesDashboardPeriod | string;
  from?: string; // YYYY-MM-DD (overrides period)
  to?: string;   // YYYY-MM-DD
  include?: string | SalesDashboardSection[];
  months?: number | 'all' | string; // 1-24 or 'all'
  limit?: number;       // 1-50 (lowStock & topProducts)
  recentLimit?: number; // 1-50 (recent tabs)
  organization_id?: string;
  organizationId?: string;
  sub_organization_id?: string;
  subOrganizationId?: string;
  branch_id?: string;
  branchId?: string;
}

// -------------------------------------------------------------
// Section: kpis
// -------------------------------------------------------------
export interface SalesDashboardKpiInventoryValuation {
  amount: number;
  items: number;
  inStockItems: number;
  lowStockItems: number;
}

export interface SalesDashboardKpiSalesRevenue {
  amount: number;
  invoices: number;
  paidAmount: number;
  balanceAmount: number;
}

export interface SalesDashboardKpiPurchaseAndExpenses {
  amount: number;
  purchaseAmount?: number;
  expenseAmount?: number;
  bills?: number;
  settledBills?: number;
  vendors?: number;
  expenses?: number;
  paidAmount?: number;
  dueAmount: number;
}

export interface SalesDashboardKpiPendingCollections {
  amount: number;
  invoices: number;
  customers?: number;
  grossMarginPercent: number;
}

export interface SalesDashboardKpiSalesGrowth {
  percent: number | null;
  current: number;
  previous: number;
  comparedFrom?: string | null;
  comparedTo?: string | null;
}

export interface SalesDashboardKpisData {
  inventoryValuation?: SalesDashboardKpiInventoryValuation;
  salesRevenue?: SalesDashboardKpiSalesRevenue;
  purchaseAndExpenses?: SalesDashboardKpiPurchaseAndExpenses;
  pendingCollections?: SalesDashboardKpiPendingCollections;
  salesGrowth?: SalesDashboardKpiSalesGrowth;
}

// -------------------------------------------------------------
// Section: salesVsPurchase
// -------------------------------------------------------------
export interface SalesDashboardSalesVsPurchaseRow {
  month?: string;
  label?: string;
  monthLabel?: string;
  year?: number;
  period?: string;
  name?: string;
  date?: string;
  sales?: number;
  Sales?: number;
  totalSales?: number;
  salesAmount?: number;
  invoices?: number;
  purchases?: number;
  Purchases?: number;
  totalPurchases?: number;
  purchaseAmount?: number;
  purchasesAndExpenses?: number;
  bills?: number;
  expenses?: number;
  netSales?: number;
  cogs?: number;
  profit?: number;
  Profit?: number;
  grossProfit?: number;
  netProfit?: number;
  grossMarginPercent?: number;
}

export type SalesDashboardSalesVsPurchaseData =
  | SalesDashboardSalesVsPurchaseRow[]
  | {
      months?: number | SalesDashboardSalesVsPurchaseRow[];
      series?: SalesDashboardSalesVsPurchaseRow[];
      points?: SalesDashboardSalesVsPurchaseRow[];
      items?: SalesDashboardSalesVsPurchaseRow[];
      rows?: SalesDashboardSalesVsPurchaseRow[];
      data?: SalesDashboardSalesVsPurchaseRow[];
      trend?: SalesDashboardSalesVsPurchaseRow[];
      monthlyTrend?: SalesDashboardSalesVsPurchaseRow[];
      totals?: {
        sales?: number;
        totalSales?: number;
        purchases?: number;
        totalPurchases?: number;
        expenses?: number;
        netSales?: number;
        profit?: number;
        grossProfit?: number;
        grossMarginPercent?: number;
      };
    };

// -------------------------------------------------------------
// Section: collectionStatus
// -------------------------------------------------------------
export interface SalesDashboardCollectionBucket {
  count?: number;
  invoices?: number;
  amount?: number;
  percent?: number;
}

export interface SalesDashboardCollectionSegment {
  key?: 'paid' | 'partial' | 'unpaid' | string;
  label?: string;
  statuses?: string[];
  invoices?: number;
  count?: number;
  value?: number;
  amount?: number;
  paidAmount?: number;
  balanceAmount?: number;
  percent?: number;
}

export interface SalesDashboardCollectionStatusData {
  period?: string;
  from?: string | null;
  to?: string | null;
  paid?: number | SalesDashboardCollectionBucket;
  paidCount?: number;
  fullyPaid?: number | SalesDashboardCollectionBucket;
  fullyPaidCount?: number;
  partial?: number | SalesDashboardCollectionBucket;
  partialCount?: number;
  partiallyPaid?: number | SalesDashboardCollectionBucket;
  partiallyPaidCount?: number;
  unpaid?: number | SalesDashboardCollectionBucket;
  unpaidCount?: number;
  unpaidDueCount?: number;
  due?: number | SalesDashboardCollectionBucket;
  dueCount?: number;
  pending?: number | SalesDashboardCollectionBucket;
  pendingCount?: number;
  overdue?: number | SalesDashboardCollectionBucket;
  overdueCount?: number;
  totalInvoices?: number;
  total?: number;
  totalAmount?: number;
  collectedAmount?: number;
  collectedPercent?: number;
  collectionRate?: number;
  outstandingAmount?: number;
  segments?: SalesDashboardCollectionSegment[];
  counts?: {
    paid?: number;
    fullyPaid?: number;
    partial?: number;
    partiallyPaid?: number;
    unpaid?: number;
    pending?: number;
    due?: number;
    total?: number;
  };
  breakdown?: Array<{
    status?: string;
    name?: string;
    label?: string;
    count?: number;
    value?: number;
    amount?: number;
  }>;
}

// -------------------------------------------------------------
// Section: modules
// -------------------------------------------------------------
export interface SalesDashboardInventoryModules {
  sections: number;
  categories: number;
  subcategories: number;
  stockValuation: number;
  products: number;
  lowStockItems: number;
  outOfStockItems: number;
}

export interface SalesDashboardSalesHubModules {
  sections: number;
  activeCustomers: number;
  quotations: {
    total: number;
    open: number;
    converted: number;
  };
  salesRepresentatives: {
    active: number;
    assigned: number;
  };
}

export interface SalesDashboardPurchaseModules {
  sections: number;
  suppliers: number;
  purchaseRequests: {
    total: number;
    pending: number;
    approved: number;
  };
  paymentOutSettled: number;
  totalSpend?: number;
  paymentsOut: number;
}

export interface SalesDashboardSaleReportModules {
  netSales: number;
  cogs: number;
  grossProfit: number;
  grossMarginPercent: number;
}

export interface SalesDashboardModulesData {
  inventory: SalesDashboardInventoryModules;
  salesHub: SalesDashboardSalesHubModules;
  purchase: SalesDashboardPurchaseModules;
  saleReport: SalesDashboardSaleReportModules;
}

// -------------------------------------------------------------
// Section: reportSummary
// -------------------------------------------------------------
export interface SalesDashboardReportSummaryData {
  totalSales: number;
  netSales: number;
  totalDiscount: number;
  totalTax: number;
  totalReturns: number;
  cogs: number;
  grossProfit: number;
  grossMarginPercent: number;
  outstandingAmount: number;
  totalPurchases: number;
  purchaseDue: number;
  stockValuation: number;
}

// -------------------------------------------------------------
// Section: lowStock
// -------------------------------------------------------------
export interface SalesDashboardLowStockItem {
  productId: string;
  productName: string;
  sku: string;
  unit: string;
  category: string;
  inStock: number;
  reorderLevel: number;
  shortage: number;
  status: string;
  reorderCost?: number;
}

export interface SalesDashboardLowStockData {
  totalLowStock: number;
  items: SalesDashboardLowStockItem[];
}

// -------------------------------------------------------------
// Section: topProducts
// -------------------------------------------------------------
export interface SalesDashboardTopProductItem {
  rank: number;
  productId: string;
  productName: string;
  sku: string;
  unit: string;
  category: string;
  quantitySold: number;
  invoiceLines: number;
  revenue: number;
  sharePercent: number;
}

export interface SalesDashboardTopProductsData {
  totalRevenue: number;
  items: SalesDashboardTopProductItem[];
}

// -------------------------------------------------------------
// Section: recent
// -------------------------------------------------------------
export interface SalesDashboardRecentSalesInvoiceRow {
  id: string;
  invoiceNo: string;
  customerId?: string;
  customerName?: string;
  date: string;
  grandTotal: number;
  paidAmount: number;
  balanceAmount: number;
  paymentStatus: string;
}

export interface SalesDashboardRecentPurchaseBillRow {
  id: string;
  billNo?: string;
  purchaseNo?: string;
  supplierName?: string;
  date: string;
  grandTotal: number;
  status: string;
}

export interface SalesDashboardRecentPaymentInRow {
  id: string;
  receiptNo?: string;
  invoiceNo?: string;
  customerName?: string;
  date: string;
  paymentType?: string;
  amount: number;
  status: string;
}

export interface SalesDashboardRecentCounts {
  salesInvoices: number;
  purchaseBills: number;
  paymentsIn: number;
}

export interface SalesDashboardRecentData {
  counts: SalesDashboardRecentCounts;
  salesInvoices: SalesDashboardRecentSalesInvoiceRow[];
  purchaseBills: SalesDashboardRecentPurchaseBillRow[];
  paymentsIn: SalesDashboardRecentPaymentInRow[];
}

// -------------------------------------------------------------
// Unified Dashboard Response Data & Envelope
// -------------------------------------------------------------
export interface SalesDashboardData {
  period: string;
  from: string | null;
  to: string | null;
  kpis?: SalesDashboardKpisData;
  salesVsPurchase?: SalesDashboardSalesVsPurchaseData;
  collectionStatus?: SalesDashboardCollectionStatusData;
  modules?: SalesDashboardModulesData;
  reportSummary?: SalesDashboardReportSummaryData;
  lowStock?: SalesDashboardLowStockData;
  topProducts?: SalesDashboardTopProductsData;
  recent?: SalesDashboardRecentData;
}

export interface SalesDashboardApiResponse<T = SalesDashboardData> {
  success: boolean;
  statusCode: number;
  message: string;
  data: T;
  meta?: {
    timestamp?: string;
    requestId?: string;
  };
}
