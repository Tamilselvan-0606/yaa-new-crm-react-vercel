import { ApiStockBatch } from './productTypes';

export type StockTaxType = 'Included' | 'Excluded';

export interface StockComputed {
  taxPercent: number;
  computedSalePriceFromMrp: number | null;
  computedWholesalePriceFromMrp: number | null;
  saleDiscountAmount: number;
  netSalePrice: number;
  taxableSaleUnitPrice: number;
  saleTaxAmount: number;
  finalSalePriceWithTax: number;
  taxableWholesaleUnitPrice: number | null;
  wholesaleTaxAmount: number | null;
  finalWholesalePriceWithTax: number | null;
  taxablePurchaseUnitPrice: number;
  purchaseTaxAmount: number;
  finalPurchasePriceWithTax: number;
  mrpTaxBasis: { mrp: number; taxPercent: number; taxAmount: number; taxableBase: number } | null;
  profitMarginAmount: number;
  profitMarginPercent: number;
  openingStockValue: number;
  warnings: string[];
}

export interface ApiStockItem {
  id: string;
  productId: string;
  organizationId?: string;
  subOrganizationId?: string | null;
  branchId?: string | null;
  itemType?: 'Product' | 'Service' | string;
  status?: string;
  productName: string;
  name?: string;
  sku: string;
  productCode?: string;
  description?: string | null;
  itemImage?: string | null;
  hsnCode?: string | null;
  categoryId?: string | null;
  category: string;
  subcategoryId?: string | null;
  subcategory?: string;
  unit: string;
  baseUnitId?: string | null;
  secondaryUnitId?: string | null;
  baseUnit?: { id: string; name: string; shortCode: string } | null;
  secondaryUnit?: { id: string; name: string; shortCode: string } | null;
  inStock: number;
  currentStock?: number;
  openingStock?: number;
  atPrice?: number | null;
  asOfDate?: string | null;
  reorderLevel: number;
  minStockAlert?: number;
  unitCost: number;
  costPrice?: number;
  purchasePrice?: number;
  purchasePriceTaxType?: StockTaxType;
  unitPrice: number;
  sellingPrice?: number;
  salePrice?: number;
  salePriceTaxType?: StockTaxType;
  discountValue?: number;
  discountType?: 'Percentage' | 'Amount' | string;
  hasWholesale?: boolean;
  wholesalePrice?: number | null;
  wholesaleTaxType?: StockTaxType;
  minWholesaleQty?: number | null;
  taxRateId?: string | null;
  taxRate?: string | null;
  taxPercent?: number;
  mrp?: number | null;
  discOnMrpForSale?: number | null;
  discOnMrpForWholesale?: number | null;
  calculateTaxOnMrp?: boolean;
  stockValue?: number;
  isLowStock?: boolean;
  location?: string | null;
  lastUpdated?: string;
  createdAt?: string;
  updatedAt?: string;
  deletedAt?: null | string;
  batches?: ApiStockBatch[];
  batchNo?: string;
  initialBatchNo?: string;
  isBatchTracking?: boolean;
  mfgDate?: string;
  expDate?: string;
  customFieldValues?: Record<string, unknown>;
  computed?: StockComputed;
  shortage?: number;
  outOfStock?: boolean;
}

export interface StockPagination {
  page: number;
  limit: number;
  page_no: number;
  page_size: number;
  totalRecords: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

export interface StockFilterParams {
  page_no?: number;
  page_size?: number;
  pagination_required?: boolean;
  search?: string;
  sortOrder?: 'asc' | 'desc';
  activeOnly?: boolean;
  itemType?: 'Product' | 'Service' | 'ALL';
  status?: string;
  productId?: string;
  category?: string;
  categoryId?: string;
  subcategory?: string;
  subcategoryId?: string;
  branchId?: string;
  branch_id?: string;
  subOrganizationId?: string;
  sub_organization_id?: string;
  lowStock?: boolean | string;
  excludeLowStock?: boolean;
  inStockOnly?: boolean;
}

export interface StockMovementReportParams {
  from?: string;
  to?: string;
  branchId?: string;
  productId?: string;
  categoryId?: string;
  search?: string;
}

export interface StockMovementReportRow {
  productId: string;
  productName: string;
  sku: string;
  unit: string;
  category: string;
  openingStock: number;
  stockIn: number;
  stockOut: number;
  available: number;
}

export interface StockMovementReportSummary {
  totalIn: number;
  totalOut: number;
  totalAvailable: number;
}

export interface StockMovementReportResponse {
  success: boolean;
  statusCode?: number;
  message?: string;
  data: StockMovementReportRow[];
  summary?: StockMovementReportSummary;
}

export interface StockListSummary {
  totalItems: number;
  healthyCount: number;
  lowStockCount: number;
  outOfStockCount: number;
  totalValuation: number;
}

export interface StockListResponse {
  success: boolean;
  statusCode: number;
  message: string;
  data: ApiStockItem[];
  pagination?: StockPagination;
  summary?: StockListSummary;
  meta?: {
    timestamp: string;
    requestId: string;
  };
}

export type AdjustmentType =
  | 'INWARD'
  | 'OUTWARD'
  | 'DAMAGED'
  | 'CORRECTION'
  | 'SALE'
  | 'SALE_REVERSAL'
  | 'RETURN'
  | 'RETURN_REVERSAL'
  | string;

export interface AdjustStockPayload {
  productId: string;
  branchId?: string | null;
  batchNo?: string;
  adjustmentType: AdjustmentType;
  quantity: number; // positive for INWARD, negative for OUTWARD / DAMAGED
  reason: string;
  adjustedBy?: string;
  costPrice?: number;
  sellingPrice?: number;
  mfgDate?: string;
  expDate?: string;
  supplierName?: string;
}

export interface ApiStockMovement {
  id: string;
  organizationId?: string;
  productId: string;
  productName?: string;
  sku?: string;
  unit?: string;
  branchId?: string | null;
  batchId?: string | null;
  batchNo?: string | null;
  movementType: AdjustmentType;
  quantity: number;
  inward: number;
  outward: number;
  balanceAfter?: number;
  referenceType?: string | null;
  referenceId?: string | null;
  referenceNo?: string | null;
  reason?: string | null;
  createdBy?: string;
  date: string;
  createdAt?: string;
}

export interface AdjustStockResponse {
  success: boolean;
  statusCode: number;
  message: string;
  data: {
    stock: ApiStockItem;
    movements?: ApiStockMovement[];
    adjustedBy?: string;
  };
  meta?: {
    timestamp: string;
    requestId: string;
  };
}

export interface StockLedgerParams {
  page_no?: number;
  page_size?: number;
  pagination_required?: boolean;
  search?: string;
  sortOrder?: 'asc' | 'desc';
  productId?: string;
  batchNo?: string;
  branchId?: string;
  movementType?: string;
  from?: string; // YYYY-MM-DD
  to?: string; // YYYY-MM-DD
  period?:
    | 'today'
    | 'this_week'
    | 'this_month'
    | 'last_month'
    | 'this_quarter'
    | 'this_year'
    | 'all'
    | string;
}

export interface StockLedgerResponse {
  success: boolean;
  statusCode: number;
  message: string;
  data: ApiStockMovement[];
  pagination?: StockPagination;
  meta?: {
    timestamp: string;
    requestId: string;
  };
}

export interface StockBatchesParams {
  page_no?: number;
  page_size?: number;
  pagination_required?: boolean;
  search?: string;
  sortOrder?: 'asc' | 'desc';
  productId?: string;
  branchId?: string;
  status?: 'Active' | 'Near Expiry' | 'Expired' | 'Depleted' | 'ALL' | string;
  expiringWithinDays?: number;
}

export interface StockBatchesResponse {
  success: boolean;
  statusCode: number;
  message: string;
  data: ApiStockBatch[];
  pagination?: StockPagination;
  meta?: {
    timestamp: string;
    requestId: string;
  };
}

export interface LowStockParams {
  page_no?: number;
  page_size?: number;
  pagination_required?: boolean;
  search?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface LowStockResponse {
  success: boolean;
  statusCode: number;
  message: string;
  data: ApiStockItem[];
  pagination?: StockPagination;
  meta?: {
    timestamp: string;
    requestId: string;
  };
}
