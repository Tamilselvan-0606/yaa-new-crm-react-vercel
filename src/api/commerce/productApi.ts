import { baseClient, baseApi } from '../baseApi';
import { resolveBaseUnitId } from './unitApi';
import type { ProductBulkUploadResponse } from './productTypes';
import {
  ApiProduct,
  ProductFilterParams,
  ProductListResponse,
  ProductSingleResponse,
  ProductDeleteResponse,
  CreateProductPayload,
  UpdateProductPayload,
  BulkProductStatusPayload,
  BulkProductStatusResponse,
  BulkUpdateProductsPayload,
  BulkUpdateProductsResponse,
} from './productTypes';

export * from './productTypes';

/**
 * Returns true when a product/stock item should be shown in selection dropdowns.
 * Products whose status is 'Inactive' (case-insensitive) are excluded.
 */
export const isProductActive = (p: any): boolean =>
  String(p?.status || 'Active').toLowerCase() !== 'inactive';

export interface ProductItemModel {
  id: string;
  productId?: string;
  sNo: number;
  itemType: 'Product' | 'Service';
  productCode: string;
  productName: string;
  hsnCode: string;
  unit: string;
  category: string;
  subcategory?: string;
  itemImage?: string;
  image?: string;
  imageBase64?: string;

  // Pricing
  salePrice: number;
  salePriceTaxType: 'Excluded' | 'Included';
  discountValue: number;
  discountType: 'Percentage' | 'Amount';

  // Wholesale
  hasWholesale: boolean;
  wholesalePrice: number;
  wholesaleTaxType: 'Excluded' | 'Included';
  minWholesaleQty: number;

  // Purchase & Tax
  purchasePrice: number;
  purchasePriceTaxType: 'Excluded' | 'Included';
  taxRate: string;

  // Stock
  openingStock: number;
  currentStock?: number;
  inStock?: number;
  atPrice: number;
  asOfDate: string;
  minStockAlert: number;
  location?: string;

  // Batch Tracking
  isBatchTracking?: boolean;
  batchNo?: string;
  mfgDate?: string;
  expDate?: string;

  status: 'Active' | 'Inactive';

  // Units
  baseUnitId?: string;
  secondaryUnitId?: string | null;

  // Metadata
  createdAt?: string;
  updatedAt?: string;
  categoryId?: string;
  subcategoryId?: string;
}

/**
 * Maps raw API product to ProductItem format used by InventoryProductsView
 */
export const cleanProductImage = (img?: string | null): string | undefined => {
  if (!img || typeof img !== 'string') return undefined;
  const trimmed = img.trim();
  if (
    trimmed === '' ||
    trimmed === 'null' ||
    trimmed === 'undefined' ||
    trimmed === '[object Object]' ||
    trimmed === 'None' ||
    trimmed === 'none'
  ) {
    return undefined;
  }
  return trimmed;
};

export const normalizeApiProduct = <T extends Record<string, any>>(p: T): T => {
  if (!p || typeof p !== 'object') return p;
  const resolvedName = p.productName || p.name || p.title || '';
  const resolvedCode = p.productCode || p.sku || p.code || '';
  const resolvedSale = p.salePrice ?? p.sellingPrice;
  const resolvedPurchase = p.purchasePrice ?? p.costPrice;
  const resolvedStock = p.currentStock ?? p.inStock ?? p.openingStock;

  return {
    ...p,
    ...(resolvedName ? { productName: resolvedName, name: p.name || resolvedName } : {}),
    ...(resolvedCode ? { productCode: resolvedCode, sku: p.sku || resolvedCode } : {}),
    ...(resolvedSale !== undefined && resolvedSale !== null
      ? { salePrice: Number(resolvedSale), sellingPrice: p.sellingPrice ?? Number(resolvedSale) }
      : {}),
    ...(resolvedPurchase !== undefined && resolvedPurchase !== null
      ? { purchasePrice: Number(resolvedPurchase), costPrice: p.costPrice ?? Number(resolvedPurchase) }
      : {}),
    ...(resolvedStock !== undefined && resolvedStock !== null
      ? { currentStock: Number(resolvedStock), inStock: p.inStock ?? Number(resolvedStock) }
      : {}),
  };
};

/**
 * Robustly unpacks product or stock arrays from diverse backend API response envelopes
 */
export const unpackProducts = (res: any): any[] => {
  if (!res) return [];
  if (Array.isArray(res)) return res;
  if (Array.isArray(res.data)) return res.data;
  if (Array.isArray(res.items)) return res.items;
  if (Array.isArray(res.products)) return res.products;
  if (Array.isArray(res.data?.items)) return res.data.items;
  if (Array.isArray(res.data?.products)) return res.data.products;
  if (Array.isArray(res.data?.data)) return res.data.data;
  if (Array.isArray(res.data?.rows)) return res.data.rows;
  return [];
};

export const mapApiProductToProductItem = (
  apiProd: ApiProduct,
  index?: number
): ProductItemModel => {
  const rawBase64 = cleanProductImage(apiProd.imageBase64);
  const rawImage =
    cleanProductImage(apiProd.itemImage) ||
    cleanProductImage(apiProd.image) ||
    cleanProductImage((apiProd as any).imageUrl) ||
    cleanProductImage((apiProd as any).productImage) ||
    cleanProductImage((apiProd as any).photo) ||
    cleanProductImage((apiProd as any).thumbnail);

  const effectiveImage = rawImage || rawBase64;
  const resolvedId = String(apiProd.id || (apiProd as any).productId || (apiProd as any)._id || '');
  return {
    id: resolvedId,
    productId: resolvedId,
    sNo: apiProd.sNo ?? (index !== undefined ? index + 1 : 1),
    itemType: apiProd.itemType || 'Product',
    productCode: apiProd.productCode || apiProd.sku || (apiProd as any).code || '',
    productName: apiProd.productName || apiProd.name || (apiProd as any).title || '',
    hsnCode: apiProd.hsnCode || '',
    unit: apiProd.unit || 'PCS',
    baseUnitId: apiProd.baseUnitId || undefined,
    secondaryUnitId: apiProd.secondaryUnitId || undefined,
    category:
      (typeof apiProd.category === 'string' && apiProd.category) ||
      (apiProd.category as any)?.name ||
      (apiProd as any).categoryName ||
      'General',
    subcategory:
      (typeof apiProd.subcategory === 'string' && apiProd.subcategory) ||
      (apiProd.subcategory as any)?.name ||
      (apiProd as any).subcategoryName ||
      (apiProd as any).subCategory ||
      undefined,
    itemImage: effectiveImage,
    image: effectiveImage,
    imageBase64: rawBase64 || effectiveImage,

    // Pricing
    salePrice: apiProd.salePrice ?? apiProd.sellingPrice ?? 0,
    salePriceTaxType: apiProd.salePriceTaxType || 'Excluded',
    discountValue: apiProd.discountValue ?? 0,
    discountType: apiProd.discountType || 'Percentage',

    // Wholesale
    hasWholesale: apiProd.hasWholesale ?? false,
    wholesalePrice: apiProd.wholesalePrice ?? 0,
    wholesaleTaxType: apiProd.wholesaleTaxType || 'Excluded',
    minWholesaleQty: apiProd.minWholesaleQty ?? 0,

    // Purchase & Tax
    purchasePrice: apiProd.purchasePrice ?? apiProd.costPrice ?? 0,
    purchasePriceTaxType: apiProd.purchasePriceTaxType || 'Excluded',
    taxRate: apiProd.taxRate || (apiProd.taxPercent ? `GST @ ${apiProd.taxPercent}%` : 'None'),

    // Stock
    openingStock: Number(apiProd.openingStock ?? 0),
    currentStock: typeof apiProd.currentStock === 'number' ? apiProd.currentStock : (typeof apiProd.inStock === 'number' ? apiProd.inStock : undefined),
    inStock: typeof apiProd.inStock === 'number' ? apiProd.inStock : (typeof apiProd.currentStock === 'number' ? apiProd.currentStock : undefined),
    atPrice: apiProd.atPrice ?? apiProd.purchasePrice ?? 0,
    asOfDate:
      apiProd.asOfDate ||
      (apiProd.createdAt ? apiProd.createdAt.split('T')[0] : new Date().toISOString().split('T')[0]),
    minStockAlert: apiProd.minStockAlert ?? apiProd.reorderLevel ?? 0,
    location: apiProd.location || undefined,

    // Batch Tracking
    isBatchTracking: Boolean(apiProd.isBatchTracking ?? apiProd.is_batch_tracking ?? false),
    batchNo: apiProd.batchNo || undefined,
    mfgDate: apiProd.mfgDate || undefined,
    expDate: apiProd.expDate || undefined,

    status: (apiProd.status === 'Inactive' ? 'Inactive' : 'Active') as 'Active' | 'Inactive',
    createdAt: apiProd.createdAt,
    updatedAt: apiProd.updatedAt,
    categoryId: apiProd.categoryId,
    subcategoryId: apiProd.subcategoryId,
  };
};

/**
 * Maps form data from InventoryProductsView into API creation/update payload
 */
export const mapProductItemToPayload = (item: Partial<ProductItemModel>): CreateProductPayload => {
  const base64Img = item.itemImage || item.image || item.imageBase64 || undefined;
  return {
    itemType: item.itemType || 'Product',
    productCode: item.productCode,
    productName: item.productName || '',
    hsnCode: item.hsnCode || undefined,
    unit: item.unit || 'PCS',
    baseUnitId: item.baseUnitId || (item as any).base_unit_id || undefined,
    secondaryUnitId: item.secondaryUnitId || (item as any).secondary_unit_id || undefined,
    category: item.category || 'General',
    subcategory: item.subcategory || undefined,
    itemImage: base64Img,
    image: base64Img,
    imageBase64: base64Img,

    salePrice: Number(item.salePrice) || 0,
    salePriceTaxType: item.salePriceTaxType || 'Excluded',
    discountValue: Number(item.discountValue) || 0,
    discountType: item.discountType || 'Percentage',

    hasWholesale: Boolean(item.hasWholesale),
    wholesalePrice: Number(item.wholesalePrice) || 0,
    wholesaleTaxType: item.wholesaleTaxType || 'Excluded',
    minWholesaleQty: Number(item.minWholesaleQty) || 0,

    purchasePrice: Number(item.purchasePrice) || 0,
    purchasePriceTaxType: item.purchasePriceTaxType || 'Excluded',
    taxRate: item.taxRate || 'None',

    openingStock: Number(item.openingStock) || 0,
    atPrice: Number(item.atPrice) || Number(item.purchasePrice) || 0,
    asOfDate: item.asOfDate || new Date().toISOString().split('T')[0],
    minStockAlert: Number(item.minStockAlert) || 0,
    location: item.location || undefined,

    // Batch Tracking
    isBatchTracking: Boolean(item.isBatchTracking),
    is_batch_tracking: Boolean(item.isBatchTracking),
    batchNo: item.batchNo || undefined,
    mfgDate: item.mfgDate || undefined,
    expDate: item.expDate || undefined,

    status: (item.status === 'Inactive' ? 'Inactive' : 'Active') as 'Active' | 'Inactive',
  };
};

/**
 * Sanitizes product creation/update payload by omitting empty strings, null, undefined,
 * and unused optional fields before sending to the backend API.
 */
export const sanitizeProductPayload = <T extends Record<string, any>>(raw: T): Record<string, any> => {
  if (!raw || typeof raw !== 'object') return raw;
  const cleaned: Record<string, any> = {};

  for (const [key, val] of Object.entries(raw)) {
    if (val === undefined || val === null) continue;
    if (typeof val === 'string') {
      const trimmed = val.trim();
      if (trimmed === '') continue;
      if (key === 'taxRate' && trimmed === 'None') continue;
      cleaned[key] = trimmed;
    } else {
      cleaned[key] = val;
    }
  }

  if (!cleaned.hasWholesale) {
    delete cleaned.wholesalePrice;
    delete cleaned.wholesaleTaxType;
    delete cleaned.minWholesaleQty;
  }

  if (!cleaned.batchNo) {
    delete cleaned.batchNo;
    delete cleaned.mfgDate;
    delete cleaned.expDate;
    delete cleaned.isBatchTracking;
    delete cleaned.is_batch_tracking;
  }

  return cleaned;
};

// =========================================================================
// RTK Query Injected Endpoints for Commerce Product
// =========================================================================

export const productEndpoints = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getCommerceProducts: builder.query<ProductListResponse, ProductFilterParams | void>({
      query: (params) => {
        const queryParams: Record<string, any> = {};
        if (params) {
          if (params.page_no !== undefined) queryParams.page_no = params.page_no;
          if (params.page_size !== undefined) queryParams.page_size = params.page_size;
          if (params.pagination_required !== undefined) {
            queryParams.pagination_required = String(params.pagination_required);
          }
          if (params.search && params.search.trim()) {
            queryParams.search = params.search.trim();
          }
          if (params.sortOrder) queryParams.sortOrder = params.sortOrder;
          if (params.status && params.status.toUpperCase() !== 'ALL') {
            queryParams.status = params.status;
          } else if (params.activeOnly) {
            queryParams.status = 'Active';
          }
          if (params.category && params.category.toUpperCase() !== 'ALL') {
            queryParams.category = params.category;
          }
          if (params.subcategory && params.subcategory.toUpperCase() !== 'ALL') {
            queryParams.subcategory = params.subcategory;
          }
          if (params.itemType && params.itemType.toUpperCase() !== 'ALL') {
            queryParams.itemType = params.itemType;
          }
        }
        return {
          url: '/commerce/products',
          params: Object.keys(queryParams).length > 0 ? queryParams : undefined,
        };
      },
      transformResponse: (response: ProductListResponse, _meta, arg) => {
        const shouldFilterActive = Boolean(
          arg && (arg.activeOnly || String(arg.status || '').toLowerCase() === 'active')
        );
        if (Array.isArray(response?.data)) {
          const normalized = response.data.map(normalizeApiProduct);
          return {
            ...response,
            data: shouldFilterActive
              ? normalized.filter(
                  (p: any) => String(p?.status || 'Active').toLowerCase() !== 'inactive'
                )
              : normalized,
          };
        }
        return response;
      },
      providesTags: (result) =>
        result?.data
          ? [
              ...result.data.map(({ id }) => ({ type: 'Product' as const, id })),
              { type: 'Product', id: 'LIST' },
            ]
          : [{ type: 'Product', id: 'LIST' }],
    }),

    getCommerceProductById: builder.query<ProductSingleResponse, string>({
      query: (id) => `/commerce/products/${encodeURIComponent(id)}`,
      providesTags: (_result, _error, id) => [{ type: 'Product', id }],
    }),

    createCommerceProduct: builder.mutation<ProductSingleResponse, CreateProductPayload>({
      queryFn: async (arg, _queryApi, _extraOptions, fetchWithBQ) => {
        const cleanPayload = sanitizeProductPayload(arg as any);
        if (!cleanPayload.baseUnitId) {
          const resolved = await resolveBaseUnitId(cleanPayload.unit);
          if (resolved) {
            cleanPayload.baseUnitId = resolved.baseUnitId;
            if (!cleanPayload.unit) cleanPayload.unit = resolved.unitCode;
          }
        }
        const result = await fetchWithBQ({
          url: '/commerce/products',
          method: 'POST',
          body: cleanPayload,
        });
        if (result.error) return { error: result.error as any };
        return { data: result.data as ProductSingleResponse };
      },
      invalidatesTags: [{ type: 'Product', id: 'LIST' }, { type: 'Stock', id: 'LIST' }, 'Dashboard', 'SalesReport'],
    }),

    updateCommerceProduct: builder.mutation<ProductSingleResponse, { id: string; payload: UpdateProductPayload }>({
      query: ({ id, payload }) => ({
        url: `/commerce/products/${encodeURIComponent(id)}`,
        method: 'PUT',
        body: sanitizeProductPayload(payload as any),
      }),
      invalidatesTags: (_result, _error, { id }) => [
        { type: 'Product', id },
        { type: 'Product', id: 'LIST' },
        { type: 'Stock', id: 'LIST' },
        'Dashboard',
        'SalesReport',
      ],
    }),

    patchCommerceProduct: builder.mutation<ProductSingleResponse, { id: string; payload: Partial<UpdateProductPayload> }>({
      query: ({ id, payload }) => ({
        url: `/commerce/products/${encodeURIComponent(id)}`,
        method: 'PATCH',
        body: payload,
      }),
      invalidatesTags: (_result, _error, { id }) => [
        { type: 'Product', id },
        { type: 'Product', id: 'LIST' },
        { type: 'Stock', id: 'LIST' },
        'Dashboard',
        'SalesReport',
      ],
    }),

    deleteCommerceProduct: builder.mutation<ProductDeleteResponse, string>({
      query: (id) => ({
        url: `/commerce/products/${encodeURIComponent(id)}`,
        method: 'DELETE',
      }),
      invalidatesTags: [{ type: 'Product', id: 'LIST' }, { type: 'Stock', id: 'LIST' }, 'Dashboard', 'SalesReport'],
    }),

    bulkUpdateProductStatus: builder.mutation<BulkProductStatusResponse, BulkProductStatusPayload>({
      query: (payload) => ({
        url: '/commerce/products/bulk-status',
        method: 'PATCH',
        body: payload,
      }),
      invalidatesTags: [{ type: 'Product', id: 'LIST' }, 'Dashboard', 'SalesReport'],
    }),

    bulkUpdateProducts: builder.mutation<BulkUpdateProductsResponse, BulkUpdateProductsPayload>({
      query: (payload) => ({
        url: '/commerce/products/bulk',
        method: 'PUT',
        body: payload,
      }),
      invalidatesTags: [{ type: 'Product', id: 'LIST' }, { type: 'Stock', id: 'LIST' }, 'Dashboard', 'SalesReport'],
    }),
  }),
  overrideExisting: false,
});

export const {
  useGetCommerceProductsQuery,
  useGetCommerceProductByIdQuery,
  useCreateCommerceProductMutation,
  useUpdateCommerceProductMutation,
  usePatchCommerceProductMutation,
  useDeleteCommerceProductMutation,
  useBulkUpdateProductStatusMutation,
  useBulkUpdateProductsMutation,
} = productEndpoints;

/**
 * Commerce Product API Service
 * Interacts with /commerce/products endpoints with automatic JWT token & x-organization-id injection.
 */
export const productApi = {
  /**
   * List products with pagination, sorting, search, category, subcategory, itemType, and status filter
   * GET /commerce/products
   */
  getProducts: async (params?: ProductFilterParams): Promise<ProductListResponse> => {
    const queryParams: Record<string, any> = {};

    if (params) {
      if (params.page_no !== undefined) queryParams.page_no = params.page_no;
      if (params.page_size !== undefined) queryParams.page_size = params.page_size;
      if (params.pagination_required !== undefined) {
        queryParams.pagination_required = String(params.pagination_required);
      }
      if (params.search && params.search.trim()) {
        queryParams.search = params.search.trim();
      }
      if (params.sortOrder) queryParams.sortOrder = params.sortOrder;
      if (params.status && params.status.toUpperCase() !== 'ALL') {
        queryParams.status = params.status;
      } else if (params.activeOnly) {
        queryParams.status = 'Active';
      }
      if (params.category && params.category.toUpperCase() !== 'ALL') {
        queryParams.category = params.category;
      }
      if (params.subcategory && params.subcategory.toUpperCase() !== 'ALL') {
        queryParams.subcategory = params.subcategory;
      }
      if (params.itemType && params.itemType.toUpperCase() !== 'ALL') {
        queryParams.itemType = params.itemType;
      }
    }

    const response = await baseClient.get<ProductListResponse>('/commerce/products', {
      params: Object.keys(queryParams).length > 0 ? queryParams : undefined,
    });
    const shouldFilterActive =
      params?.activeOnly || String(params?.status || '').toLowerCase() === 'active';
    const res = response.data as any;
    const processList = (list: any[]) => {
      const normalized = list.map(normalizeApiProduct);
      return shouldFilterActive ? normalized.filter(isProductActive) : normalized;
    };
    if (Array.isArray(res?.data)) {
      res.data = processList(res.data);
    }
    if (Array.isArray(res?.items)) {
      res.items = processList(res.items);
    }
    if (Array.isArray(res?.products)) {
      res.products = processList(res.products);
    }
    if (Array.isArray(res)) {
      return processList(res) as any;
    }
    return res;
  },

  /**
   * Get single product details (including stock batches)
   * GET /commerce/products/:id
   */
  getProductById: async (id: string): Promise<ProductSingleResponse> => {
    const response = await baseClient.get<ProductSingleResponse>(
      `/commerce/products/${encodeURIComponent(id)}`
    );
    return response.data;
  },

  /**
   * Create a new product
   * POST /commerce/products
   */
  createProduct: async (payload: CreateProductPayload): Promise<ProductSingleResponse> => {
    const cleanPayload = sanitizeProductPayload(payload as any);
    if (!cleanPayload.baseUnitId) {
      const resolved = await resolveBaseUnitId(cleanPayload.unit);
      if (resolved) {
        cleanPayload.baseUnitId = resolved.baseUnitId;
        if (!cleanPayload.unit) cleanPayload.unit = resolved.unitCode;
      }
    }
    const response = await baseClient.post<ProductSingleResponse>('/commerce/products', cleanPayload);
    return response.data;
  },

  /**
   * Update full/partial product record
   * PUT /commerce/products/:id
   */
  updateProduct: async (
    id: string,
    payload: UpdateProductPayload
  ): Promise<ProductSingleResponse> => {
    const response = await baseClient.put<ProductSingleResponse>(
      `/commerce/products/${encodeURIComponent(id)}`,
      sanitizeProductPayload(payload as any)
    );
    return response.data;
  },

  /**
   * Partially update product record (e.g. status toggle)
   * PATCH /commerce/products/:id
   */
  patchProduct: async (
    id: string,
    payload: Partial<UpdateProductPayload>
  ): Promise<ProductSingleResponse> => {
    const response = await baseClient.patch<ProductSingleResponse>(
      `/commerce/products/${encodeURIComponent(id)}`,
      payload
    );
    return response.data;
  },

  /**
   * Soft-delete product
   * DELETE /commerce/products/:id
   */
  deleteProduct: async (id: string): Promise<ProductDeleteResponse> => {
    const response = await baseClient.delete<ProductDeleteResponse>(
      `/commerce/products/${encodeURIComponent(id)}`
    );
    return response.data;
  },

  /**
   * Bulk update status of multiple products
   * PATCH /commerce/products/bulk-status
   */
  bulkUpdateProductStatus: async (
    payload: BulkProductStatusPayload
  ): Promise<BulkProductStatusResponse> => {
    const response = await baseClient.patch<BulkProductStatusResponse>(
      '/commerce/products/bulk-status',
      payload
    );
    return response.data;
  },

  /**
   * Bulk update items (grid editor)
   * PUT /commerce/products/bulk
   */
  bulkUpdateProducts: async (
    payload: BulkUpdateProductsPayload
  ): Promise<BulkUpdateProductsResponse> => {
    const response = await baseClient.put<BulkUpdateProductsResponse>(
      '/commerce/products/bulk',
      payload
    );
    return response.data;
  },

  /**
   * Bulk upload products from an Excel (.xlsx) workbook
   * POST /commerce/products/bulk-upload (multipart/form-data, field "file")
   * The organization comes from the x-organization-id header the shared client already sends.
   */
  bulkUploadProducts: async (file: File | Blob): Promise<ProductBulkUploadResponse> => {
    const formData = new FormData();
    formData.append('file', file);
    const response = await baseClient.post<ProductBulkUploadResponse>('/commerce/products/bulk-upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      // A large workbook takes longer than a normal call
      timeout: 120000,
    });
    return response.data;
  },
};
