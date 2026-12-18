import { baseClient, baseApi } from '../baseApi';
import {
  ApiStockItem,
  StockFilterParams,
  StockListResponse,
  AdjustStockPayload,
  AdjustStockResponse,
  StockLedgerParams,
  StockLedgerResponse,
  StockBatchesParams,
  StockBatchesResponse,
  LowStockParams,
  LowStockResponse,
  StockMovementReportParams,
  StockMovementReportResponse,
} from './stockTypes';
import { ApiStockBatch } from './productTypes';
import { InventoryStockItem, StockBatch } from '../../store/useSalesManagementStore';

export * from './stockTypes';

/**
 * Mapper: ApiStockBatch -> StockBatch
 */
export const mapApiStockBatchToStockBatch = (b: ApiStockBatch): StockBatch => {
  const anyB = b as any;
  const rawBatchNo = String(
    b.batchNo ||
    anyB.batch ||
    anyB.batch_no ||
    anyB.batchNumber ||
    anyB.batchCode ||
    anyB.lotNo ||
    anyB.lot_no ||
    ''
  ).trim();

  const qty = Number(b.quantity ?? anyB.qty ?? anyB.stock ?? anyB.availableQty ?? 0);

  return {
    id: b.id || anyB._id || (rawBatchNo ? `bat_${rawBatchNo}` : `bat_${b.productId || 'item'}`),
    batchNo: rawBatchNo,
    productId: b.productId || anyB.product_id,
    quantity: isNaN(qty) ? 0 : qty,
    costPrice: Number(b.costPrice ?? anyB.cost_price ?? anyB.purchasePrice ?? anyB.unitCost ?? 0),
    sellingPrice: Number(b.sellingPrice ?? anyB.selling_price ?? anyB.salePrice ?? anyB.unitPrice ?? 0),
    mfgDate: b.mfgDate || anyB.mfg_date || anyB.manufacturingDate || undefined,
    expDate: b.expDate || anyB.exp_date || anyB.expiryDate || undefined,
    supplierName: b.supplierName || anyB.supplier_name || anyB.supplier || undefined,
    daysToExpiry: b.daysToExpiry ?? anyB.days_to_expiry ?? null,
    status: (b.status as any) || (qty > 0 ? 'Active' : 'Depleted'),
    receivedDate: b.receivedDate || anyB.received_date || undefined,
  };
};

/**
 * Mapper: ApiStockItem -> InventoryStockItem
 */
export const mapApiStockToInventoryStockItem = (item: ApiStockItem): InventoryStockItem => {
  const anyItem = item as any;
  const rawStock = item.inStock ?? anyItem.currentStock ?? anyItem.availableQty ?? anyItem.quantity ?? anyItem.availableQuantity;
  
  // Discover batches across possible array properties
  const rawBatches: any[] =
    Array.isArray(item.batches) && item.batches.length > 0
      ? item.batches
      : Array.isArray(anyItem.stockBatches) && anyItem.stockBatches.length > 0
      ? anyItem.stockBatches
      : Array.isArray(anyItem.stock_batches) && anyItem.stock_batches.length > 0
      ? anyItem.stock_batches
      : Array.isArray(anyItem.product?.stockBatches) && anyItem.product?.stockBatches.length > 0
      ? anyItem.product.stockBatches
      : Array.isArray(anyItem.product?.batches) && anyItem.product?.batches.length > 0
      ? anyItem.product.batches
      : [];

  let mappedBatches: StockBatch[] = rawBatches
    .map(mapApiStockBatchToStockBatch)
    .filter((b) => Boolean(b.batchNo));

  // Extract direct batch number from item or embedded product
  const directBatchNo = String(
    item.batchNo ||
    anyItem.batch ||
    anyItem.batch_no ||
    anyItem.batchNumber ||
    anyItem.initialBatchNo ||
    anyItem.product?.batchNo ||
    anyItem.product?.batch ||
    anyItem.product?.batch_no ||
    anyItem.product?.batchNumber ||
    anyItem.product?.initialBatchNo ||
    ''
  ).trim();

  const hasBatchTracking = Boolean(
    anyItem.isBatchTracking ??
    anyItem.is_batch_tracking ??
    anyItem.product?.isBatchTracking ??
    anyItem.product?.is_batch_tracking ??
    directBatchNo
  );

  // If batches array is empty or lacks the product's primary batch, ensure directBatchNo is represented
  if (directBatchNo) {
    const exists = mappedBatches.some(
      (b) => b.batchNo.toLowerCase() === directBatchNo.toLowerCase()
    );
    if (!exists) {
      const fallbackQty = Number(
        rawStock !== null && rawStock !== undefined
          ? rawStock
          : (anyItem.openingStock ?? anyItem.product?.openingStock ?? 0)
      );
      mappedBatches.unshift({
        id: `bat_${item.productId || item.id}_${directBatchNo}`,
        batchNo: directBatchNo,
        productId: item.productId || item.id,
        quantity: isNaN(fallbackQty) ? 0 : fallbackQty,
        costPrice: Number(item.unitCost ?? anyItem.purchasePrice ?? anyItem.costPrice ?? anyItem.product?.purchasePrice ?? anyItem.product?.costPrice ?? 0),
        sellingPrice: Number(item.unitPrice ?? anyItem.salePrice ?? anyItem.sellingPrice ?? anyItem.product?.salePrice ?? anyItem.product?.sellingPrice ?? 0),
        mfgDate: anyItem.mfgDate || anyItem.product?.mfgDate || undefined,
        expDate: anyItem.expDate || anyItem.product?.expDate || undefined,
        status: fallbackQty > 0 ? 'Active' : 'Depleted',
        receivedDate: anyItem.createdAt ? anyItem.createdAt.split('T')[0] : undefined,
      });
    }
  }

  const batchSum = mappedBatches.length > 0
    ? mappedBatches.reduce((sum, b) => sum + Number(b.quantity || 0), 0)
    : undefined;
  const finalStock = Number(rawStock !== null && rawStock !== undefined ? rawStock : (batchSum ?? 0));

  const rawCreatedAt =
    anyItem.createdAt ||
    anyItem.created_at ||
    item.createdAt ||
    anyItem.product?.createdAt ||
    anyItem.product?.created_at ||
    undefined;
  const rawUpdatedAt =
    item.lastUpdated ||
    anyItem.updatedAt ||
    anyItem.updated_at ||
    anyItem.product?.updatedAt ||
    anyItem.product?.updated_at ||
    rawCreatedAt ||
    new Date().toISOString();

  const primaryBatch = mappedBatches[0];

  return {
    id: item.id || item.productId,
    productId: item.productId || item.id,
    productName: item.productName || anyItem.name || anyItem.product?.name || 'Unnamed Product',
    sku: item.sku || anyItem.productCode || anyItem.product?.sku || 'N/A',
    category: item.category || anyItem.product?.category || 'General',
    subcategory: item.subcategory || anyItem.product?.subcategory || 'General',
    unit: item.unit || anyItem.product?.unit || 'Units',
    inStock: finalStock,
    reorderLevel: Number(item.reorderLevel ?? anyItem.minStockAlert ?? anyItem.product?.minStockAlert ?? 0),
    isLowStock:
      typeof item.isLowStock === 'boolean'
        ? item.isLowStock
        : typeof anyItem.product?.isLowStock === 'boolean'
          ? anyItem.product.isLowStock
          : undefined,
    unitCost: Number(item.unitCost ?? anyItem.purchasePrice ?? anyItem.costPrice ?? anyItem.product?.purchasePrice ?? anyItem.product?.costPrice ?? 0),
    unitPrice: Number(item.unitPrice ?? anyItem.salePrice ?? anyItem.sellingPrice ?? anyItem.product?.salePrice ?? anyItem.product?.sellingPrice ?? 0),
    sellingPrice: Number(item.sellingPrice ?? item.salePrice ?? item.unitPrice ?? anyItem.product?.salePrice ?? 0),
    salePrice: Number(item.salePrice ?? item.sellingPrice ?? item.unitPrice ?? anyItem.product?.salePrice ?? 0),
    salePriceTaxType: item.salePriceTaxType ?? anyItem.product?.salePriceTaxType ?? 'Excluded',
    discountValue: Number(item.discountValue ?? anyItem.product?.discountValue ?? 0),
    discountType: item.discountType ?? anyItem.product?.discountType ?? 'Percentage',
    hasWholesale: Boolean(item.hasWholesale ?? anyItem.product?.hasWholesale ?? false),
    wholesalePrice:
      item.wholesalePrice !== undefined && item.wholesalePrice !== null
        ? Number(item.wholesalePrice)
        : anyItem.product?.wholesalePrice !== undefined && anyItem.product?.wholesalePrice !== null
          ? Number(anyItem.product.wholesalePrice)
          : null,
    wholesaleTaxType: item.wholesaleTaxType ?? anyItem.product?.wholesaleTaxType ?? 'Excluded',
    minWholesaleQty:
      item.minWholesaleQty !== undefined && item.minWholesaleQty !== null
        ? Number(item.minWholesaleQty)
        : anyItem.product?.minWholesaleQty !== undefined && anyItem.product?.minWholesaleQty !== null
          ? Number(anyItem.product.minWholesaleQty)
          : null,
    taxRateId: item.taxRateId ?? anyItem.product?.taxRateId ?? null,
    taxRate: item.taxRate ?? anyItem.product?.taxRate ?? null,
    taxPercent: Number(item.computed?.taxPercent ?? item.taxPercent ?? anyItem.product?.taxPercent ?? 0),
    mrp: item.mrp !== undefined ? item.mrp : (anyItem.product?.mrp ?? null),
    discOnMrpForSale: item.discOnMrpForSale ?? anyItem.product?.discOnMrpForSale ?? null,
    discOnMrpForWholesale: item.discOnMrpForWholesale ?? anyItem.product?.discOnMrpForWholesale ?? null,
    calculateTaxOnMrp: Boolean(item.calculateTaxOnMrp ?? anyItem.product?.calculateTaxOnMrp ?? false),
    itemType: item.itemType ?? anyItem.product?.itemType ?? 'Product',
    status: item.status ?? anyItem.product?.status ?? 'Active',
    description: item.description ?? anyItem.product?.description ?? null,
    hsnCode: item.hsnCode ?? anyItem.product?.hsnCode ?? null,
    baseUnit: item.baseUnit ?? anyItem.product?.baseUnit ?? null,
    secondaryUnit: item.secondaryUnit ?? anyItem.product?.secondaryUnit ?? null,
    computed: item.computed,
    lastUpdated: rawUpdatedAt,
    createdAt: rawCreatedAt || rawUpdatedAt,
    batches: mappedBatches,
    isBatchTracking: hasBatchTracking,
    batchNo: directBatchNo || primaryBatch?.batchNo || undefined,
    initialBatchNo: directBatchNo || primaryBatch?.batchNo || undefined,
    mfgDate: anyItem.mfgDate || anyItem.product?.mfgDate || primaryBatch?.mfgDate || undefined,
    expDate: anyItem.expDate || anyItem.product?.expDate || primaryBatch?.expDate || undefined,
    itemImage: anyItem.itemImage || anyItem.image || anyItem.item_image || anyItem.product?.itemImage || anyItem.product?.image || anyItem.product?.item_image || undefined,
  };
};

// =========================================================================
// RTK Query Injected Endpoints for Commerce Stock
// =========================================================================

/** True when a batch number is a real value (not null, "null", "undefined" or blank). */
export const hasRealBatchNo = (batchNo: unknown): boolean => {
  if (batchNo === null || batchNo === undefined) return false;
  const t = String(batchNo).trim().toLowerCase();
  return t !== '' && t !== 'null' && t !== 'undefined';
};

/** Batch lists must never contain rows without a real batch number (unbatched stock shows up as "null"). */
const dropUnbatchedRows = (res: StockBatchesResponse): StockBatchesResponse =>
  res && Array.isArray((res as any).data)
    ? ({ ...res, data: (res as any).data.filter((b: any) => hasRealBatchNo(b?.batchNo)) } as StockBatchesResponse)
    : res;

/** Builds clean query params for GET /commerce/stocks (shared by RTK endpoint and axios service). */
export const buildStockQueryParams = (params?: StockFilterParams): Record<string, any> => {
  const queryParams: Record<string, any> = {};
  if (!params) return queryParams;
  if (typeof params.page_no === 'number') queryParams.page_no = params.page_no;
  if (typeof params.page_size === 'number') queryParams.page_size = params.page_size;
  if (typeof params.pagination_required !== 'undefined') {
    queryParams.pagination_required = String(params.pagination_required);
  }
  if (params.search && params.search.trim()) {
    queryParams.search = params.search.trim();
  }
  if (params.sortOrder) queryParams.sortOrder = params.sortOrder;
  if (typeof params.activeOnly === 'boolean') {
    queryParams.activeOnly = String(params.activeOnly);
  }
  if (params.itemType) queryParams.itemType = params.itemType;
  if (params.status && params.status !== 'All' && params.status !== 'ALL') {
    queryParams.status = params.status;
  }
  if (params.productId) queryParams.productId = params.productId;
  if (params.category && params.category !== 'All' && params.category !== 'ALL') {
    queryParams.category = params.category;
  }
  if (params.categoryId) queryParams.categoryId = params.categoryId;
  if (params.subcategory && params.subcategory !== 'All' && params.subcategory !== 'ALL') {
    queryParams.subcategory = params.subcategory;
  }
  if (params.subcategoryId) queryParams.subcategoryId = params.subcategoryId;
  if (params.branchId) queryParams.branchId = params.branchId;
  if (params.branch_id) queryParams.branch_id = params.branch_id;
  if (params.subOrganizationId) queryParams.sub_organization_id = params.subOrganizationId;
  if (params.sub_organization_id) queryParams.sub_organization_id = params.sub_organization_id;
  if (typeof params.lowStock !== 'undefined') {
    queryParams.lowStock = String(params.lowStock);
  }
  if (typeof params.excludeLowStock === 'boolean') {
    queryParams.excludeLowStock = String(params.excludeLowStock);
  }
  if (typeof params.inStockOnly === 'boolean') {
    queryParams.inStockOnly = String(params.inStockOnly);
  }
  return queryParams;
};

export const stockEndpoints = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getCommerceStocks: builder.query<StockListResponse, StockFilterParams | void>({
      query: (params) => {
        const queryParams = buildStockQueryParams(params || undefined);
        return {
          url: '/commerce/stocks',
          params: Object.keys(queryParams).length > 0 ? queryParams : undefined,
        };
      },
      providesTags: [{ type: 'Stock', id: 'LIST' }],
      keepUnusedDataFor: 5, // live data: stock availability must not be served from an old cache
    }),

    adjustCommerceStock: builder.mutation<AdjustStockResponse, AdjustStockPayload>({
      query: (payload) => {
        const isOutward =
          payload.adjustmentType === 'OUTWARD' ||
          payload.adjustmentType === 'DAMAGED' ||
          payload.adjustmentType === 'RETURN';
        const signedQty = isOutward ? -Math.abs(payload.quantity) : Math.abs(payload.quantity);
        return {
          url: '/commerce/stocks/adjust',
          method: 'POST',
          body: {
            ...payload,
            quantity: signedQty,
          },
        };
      },
      invalidatesTags: [
        { type: 'Stock', id: 'LIST' },
        { type: 'Stock', id: 'LEDGER' },
        { type: 'Batch', id: 'LIST' },
        { type: 'Stock', id: 'LOW' },
        { type: 'Product', id: 'LIST' },
        'Dashboard',
        'SalesReport',
      ],
    }),

    getCommerceStockLedger: builder.query<StockLedgerResponse, StockLedgerParams | void>({
      query: (params) => {
        const queryParams: Record<string, any> = {};
        if (params) {
          if (typeof params.page_no === 'number') queryParams.page_no = params.page_no;
          if (typeof params.page_size === 'number') queryParams.page_size = params.page_size;
          if (typeof params.pagination_required !== 'undefined') {
            queryParams.pagination_required = String(params.pagination_required);
          }
          if (params.search && params.search.trim()) {
            queryParams.search = params.search.trim();
          }
          if (params.sortOrder) queryParams.sortOrder = params.sortOrder;
          if (params.productId) queryParams.productId = params.productId;
          if (params.batchNo) queryParams.batchNo = params.batchNo;
          if (params.branchId) queryParams.branchId = params.branchId;
          if (params.movementType && params.movementType !== 'ALL') {
            queryParams.movementType = params.movementType;
          }
          if (params.from) queryParams.from = params.from;
          if (params.to) queryParams.to = params.to;
          if (params.period && params.period !== 'all') {
            queryParams.period = params.period;
          }
        }
        return {
          url: '/commerce/stocks/ledger',
          params: Object.keys(queryParams).length > 0 ? queryParams : undefined,
        };
      },
      providesTags: [{ type: 'Stock', id: 'LEDGER' }],
      keepUnusedDataFor: 5,
    }),

    getCommerceStockBatches: builder.query<StockBatchesResponse, StockBatchesParams | void>({
      query: (params) => {
        const queryParams: Record<string, any> = {};
        if (params) {
          if (typeof params.page_no === 'number') queryParams.page_no = params.page_no;
          if (typeof params.page_size === 'number') queryParams.page_size = params.page_size;
          if (typeof params.pagination_required !== 'undefined') {
            queryParams.pagination_required = String(params.pagination_required);
          }
          if (params.search && params.search.trim()) {
            queryParams.search = params.search.trim();
          }
          if (params.sortOrder) queryParams.sortOrder = params.sortOrder;
          if (params.productId) queryParams.productId = params.productId;
          if (params.branchId) queryParams.branchId = params.branchId;
          if (params.status && params.status.toUpperCase() !== 'ALL') {
            queryParams.status = params.status;
          }
          if (typeof params.expiringWithinDays === 'number') {
            queryParams.expiringWithinDays = params.expiringWithinDays;
          }
        }
        return {
          url: '/commerce/stocks/batches',
          params: Object.keys(queryParams).length > 0 ? queryParams : undefined,
        };
      },
      transformResponse: (res: StockBatchesResponse) => dropUnbatchedRows(res),
      providesTags: [{ type: 'Batch', id: 'LIST' }],
      keepUnusedDataFor: 5, // live data: batch availability
    }),

    getCommerceLowStock: builder.query<LowStockResponse, LowStockParams | void>({
      query: (params) => {
        const queryParams: Record<string, any> = {};
        if (params) {
          if (typeof params.page_no === 'number') queryParams.page_no = params.page_no;
          if (typeof params.page_size === 'number') queryParams.page_size = params.page_size;
          if (typeof params.pagination_required !== 'undefined') {
            queryParams.pagination_required = String(params.pagination_required);
          }
          if (params.search && params.search.trim()) {
            queryParams.search = params.search.trim();
          }
          if (params.sortOrder) queryParams.sortOrder = params.sortOrder;
        }
        return {
          url: '/commerce/stocks/low-stock',
          params: Object.keys(queryParams).length > 0 ? queryParams : undefined,
        };
      },
      providesTags: [{ type: 'Stock', id: 'LOW' }],
      keepUnusedDataFor: 5,
    }),
  }),
  overrideExisting: false,
});

export const {
  useGetCommerceStocksQuery,
  useAdjustCommerceStockMutation,
  useGetCommerceStockLedgerQuery,
  useGetCommerceStockBatchesQuery,
  useGetCommerceLowStockQuery,
} = stockEndpoints;

/**
 * Commerce Stock API Service
 */
export const stockApi = {
  /**
   * List current stock balances
   * GET /commerce/stocks
   */
  getStocks: async (params?: StockFilterParams): Promise<StockListResponse> => {
    const queryParams = buildStockQueryParams(params);

    const response = await baseClient.get<StockListResponse>('/commerce/stocks', {
      params: Object.keys(queryParams).length > 0 ? queryParams : undefined,
    });
    return response.data;
  },

  /**
   * Manual stock adjustment
   * POST /commerce/stocks/adjust
   */
  adjustStock: async (payload: AdjustStockPayload): Promise<AdjustStockResponse> => {
    const isOutward =
      payload.adjustmentType === 'OUTWARD' ||
      payload.adjustmentType === 'DAMAGED' ||
      payload.adjustmentType === 'RETURN';
    const signedQty = isOutward ? -Math.abs(payload.quantity) : Math.abs(payload.quantity);
    const normalizedPayload = {
      ...payload,
      quantity: signedQty,
    };
    const response = await baseClient.post<AdjustStockResponse>('/commerce/stocks/adjust', normalizedPayload);
    return response.data;
  },

  /**
   * Stock movement ledger
   * GET /commerce/stocks/ledger
   */
  getStockLedger: async (params?: StockLedgerParams): Promise<StockLedgerResponse> => {
    const queryParams: Record<string, any> = {};

    if (params) {
      if (typeof params.page_no === 'number') queryParams.page_no = params.page_no;
      if (typeof params.page_size === 'number') queryParams.page_size = params.page_size;
      if (typeof params.pagination_required !== 'undefined') {
        queryParams.pagination_required = String(params.pagination_required);
      }
      if (params.search && params.search.trim()) {
        queryParams.search = params.search.trim();
      }
      if (params.sortOrder) queryParams.sortOrder = params.sortOrder;
      if (params.productId) queryParams.productId = params.productId;
      if (params.batchNo) queryParams.batchNo = params.batchNo;
      if (params.branchId) queryParams.branchId = params.branchId;
      if (params.movementType && params.movementType.toUpperCase() !== 'ALL') {
        queryParams.movementType = params.movementType;
      }
      if (params.from) queryParams.from = params.from;
      if (params.to) queryParams.to = params.to;
      if (params.period && params.period.toLowerCase() !== 'all') {
        queryParams.period = params.period;
      }
    }

    const response = await baseClient.get<StockLedgerResponse>('/commerce/stocks/ledger', {
      params: Object.keys(queryParams).length > 0 ? queryParams : undefined,
    });
    return response.data;
  },

  /**
   * List stock batches
   * GET /commerce/stocks/batches
   */
  getStockBatches: async (params?: StockBatchesParams): Promise<StockBatchesResponse> => {
    const queryParams: Record<string, any> = {};

    if (params) {
      if (typeof params.page_no === 'number') queryParams.page_no = params.page_no;
      if (typeof params.page_size === 'number') queryParams.page_size = params.page_size;
      if (typeof params.pagination_required !== 'undefined') {
        queryParams.pagination_required = String(params.pagination_required);
      }
      if (params.search && params.search.trim()) {
        queryParams.search = params.search.trim();
      }
      if (params.sortOrder) queryParams.sortOrder = params.sortOrder;
      if (params.productId) queryParams.productId = params.productId;
      if (params.branchId) queryParams.branchId = params.branchId;
      if (params.status && params.status.toUpperCase() !== 'ALL') {
        queryParams.status = params.status;
      }
      if (typeof params.expiringWithinDays === 'number') {
        queryParams.expiringWithinDays = params.expiringWithinDays;
      }
    }

    const response = await baseClient.get<StockBatchesResponse>('/commerce/stocks/batches', {
      params: Object.keys(queryParams).length > 0 ? queryParams : undefined,
    });
    return dropUnbatchedRows(response.data);
  },

  /**
   * Stock movement report (opening / in / out / available per product)
   * GET /commerce/stocks/movement-report
   */
  getMovementReport: async (
    params?: StockMovementReportParams,
  ): Promise<StockMovementReportResponse> => {
    const queryParams: Record<string, any> = {};
    if (params) {
      if (params.from) queryParams.from = params.from;
      if (params.to) queryParams.to = params.to;
      if (params.branchId) queryParams.branchId = params.branchId;
      if (params.productId) queryParams.productId = params.productId;
      if (params.categoryId) queryParams.categoryId = params.categoryId;
      if (params.search && params.search.trim()) queryParams.search = params.search.trim();
    }
    const response = await baseClient.get<StockMovementReportResponse>(
      '/commerce/stocks/movement-report',
      { params: Object.keys(queryParams).length > 0 ? queryParams : undefined },
    );
    return response.data;
  },

  /**
   * Products at or below reorder level
   * GET /commerce/stocks/low-stock
   */
  getLowStock: async (params?: LowStockParams): Promise<LowStockResponse> => {
    const queryParams: Record<string, any> = {};

    if (params) {
      if (typeof params.page_no === 'number') queryParams.page_no = params.page_no;
      if (typeof params.page_size === 'number') queryParams.page_size = params.page_size;
      if (typeof params.pagination_required !== 'undefined') {
        queryParams.pagination_required = String(params.pagination_required);
      }
      if (params.search && params.search.trim()) {
        queryParams.search = params.search.trim();
      }
      if (params.sortOrder) queryParams.sortOrder = params.sortOrder;
    }

    const response = await baseClient.get<LowStockResponse>('/commerce/stocks/low-stock', {
      params: Object.keys(queryParams).length > 0 ? queryParams : undefined,
    });
    return response.data;
  },
};
