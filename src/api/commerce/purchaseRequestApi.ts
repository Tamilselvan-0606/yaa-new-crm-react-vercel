import { baseClient, baseApi } from '../baseApi';
import {
  PurchaseRequest,
  PurchaseRequestItem,
  PurchaseRequestPriority,
  PurchaseRequestStatus,
} from '../../store/useSalesManagementStore';
import {
  ApiPurchaseRequest,
  ApiPurchaseRequestItem,
  PurchaseRequestFilterParams,
  PurchaseRequestListResponse,
  PurchaseRequestSingleResponse,
  PurchaseRequestDeleteResponse,
  CreatePurchaseRequestPayload,
  UpdatePurchaseRequestPayload,
  UpdatePurchaseRequestStatusPayload,
} from './purchaseRequestTypes';

import { extractDocumentFirmFields } from './firmApi';
import { applyFirmIdToPayload, normalizeFirmId, resolveFilterFirmId } from '../../utils/purchaseFirm';

export * from './purchaseRequestTypes';

export const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Ensures a valid UUID format for Commerce API fields (e.g. productId).
 * If a custom/legacy ID is provided, generates a deterministic/standard UUID.
 */
export const ensureValidUuid = (id?: string): string => {
  if (id && UUID_REGEX.test(id)) return id;
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
};

/**
 * Maps raw ApiPurchaseRequestItem to UI PurchaseRequestItem
 */
export const mapApiItemToUiItem = (
  it: ApiPurchaseRequestItem,
  idx: number = 0
): PurchaseRequestItem => {
  return {
    id: it.id || `pr_item_${idx}_${Date.now()}`,
    productId: it.productId || '',
    productName: it.productName || 'Unnamed Item',
    currentStock: Number(it.currentStock ?? 0),
    requestedQuantity: Number(it.requestedQuantity ?? 1),
    estimatedUnitPrice: Number(it.estimatedUnitPrice ?? 0),
    requiredDate: it.requiredDate || new Date().toISOString().split('T')[0],
    remarks: it.remarks || '',
  };
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Maps raw ApiPurchaseRequest from backend to UI PurchaseRequest model
 */
export const mapApiPurchaseRequestToUi = (
  apiPR: ApiPurchaseRequest
): PurchaseRequest => {
  const items = Array.isArray(apiPR.items)
    ? apiPR.items.map((it, idx) => mapApiItemToUiItem(it, idx))
    : [];

  const totalCalculated = items.reduce(
    (acc, it) => acc + (it.estimatedUnitPrice || 0) * (it.requestedQuantity || 0),
    0
  );

  return {
    id: apiPR.id,
    requestNo: apiPR.requestNo || '',
    purchaseRequestManualNo: apiPR.purchaseRequestManualNo || '',
    requestDate:
      apiPR.requestDate ||
      (apiPR.createdAt ? apiPR.createdAt.split('T')[0] : new Date().toISOString().split('T')[0]),
    requestedBy: apiPR.requestedBy || 'N/A',
    department: apiPR.department || 'General',
    requiredDate: apiPR.requiredDate || '',
    priority: (apiPR.priority as PurchaseRequestPriority) || 'Medium',
    status: (apiPR.status as PurchaseRequestStatus) || 'Pending Approval',
    items,
    supplierId: apiPR.supplierId || apiPR.supplier?.id || undefined,
    supplierName: apiPR.supplier?.supplierName || apiPR.supplier?.name || undefined,
    supplierCode: apiPR.supplier?.supplierCode || undefined,
    supplierPhone: apiPR.supplier?.phone || undefined,
    supplierEmail: apiPR.supplier?.email || undefined,
    supplierAddress: apiPR.supplier?.address || undefined,
    notes: apiPR.notes || '',
    organizationId: apiPR.organizationId,
    ...extractDocumentFirmFields(apiPR),
    totalEstimatedAmount: apiPR.totalEstimatedAmount ?? totalCalculated,
    rejectionReason: apiPR.rejectionReason || undefined,
    approvedBy: apiPR.approvedBy || undefined,
    approvedAt: apiPR.approvedAt || undefined,
    createdPurchaseId: apiPR.createdPurchaseId || undefined,
    createdAt: apiPR.createdAt || new Date().toISOString(),
    updatedAt: apiPR.updatedAt || new Date().toISOString(),
  };
};

/**
 * Maps UI form data / items into payload for POST /commerce/purchase-requests
 */
export const mapUiToCreatePayload = (
  data: {
    supplierId?: string;
    requestNo?: string;
    purchaseRequestManualNo?: string;
    requestDate?: string;
    requestedBy: string;
    department?: string;
    requiredDate?: string;
    priority: string;
    status?: string;
    notes?: string;
    firmId?: string | null;
  },
  items: PurchaseRequestItem[]
): CreatePurchaseRequestPayload => {
  const payload: CreatePurchaseRequestPayload = {
    // Only a real supplier id is sent; a name alone is never turned into one.
    supplierId: data.supplierId && UUID_RE.test(data.supplierId) ? data.supplierId : undefined,
    requestNo: data.requestNo?.trim() || undefined,
    purchaseRequestManualNo: data.purchaseRequestManualNo?.trim() || undefined,
    requestDate: data.requestDate || undefined,
    requestedBy: data.requestedBy.trim(),
    department: data.department?.trim() || undefined,
    requiredDate: data.requiredDate || undefined,
    priority: data.priority,
    status: data.status || undefined,
    items: items.map((it) => ({
      productId: ensureValidUuid(it.productId),
      productName: it.productName.trim(),
      currentStock: Number(it.currentStock) || 0,
      requestedQuantity: Math.max(1, Number(it.requestedQuantity) || 1),
      estimatedUnitPrice: Number(it.estimatedUnitPrice) || 0,
      requiredDate: it.requiredDate || data.requiredDate,
      remarks: it.remarks?.trim() || undefined,
    })),
    notes: data.notes?.trim() || undefined,
  };
  applyFirmIdToPayload(payload, data.firmId);
  return payload;
};

/**
 * Allowed fields for PUT /commerce/purchase-requests/{id}
 * The backend schema allows updating only mutable operational fields:
 * - department
 * - requiredDate
 * - priority
 * - items
 * - notes
 *
 * It strictly rejects: "requestNo", "requestDate", "requestedBy", "status", "approvedBy", etc.
 */
export const sanitizeCommercePurchaseRequestUpdatePayload = (
  payload: Record<string, any>
): UpdatePurchaseRequestPayload => {
  const allowedKeys: (keyof UpdatePurchaseRequestPayload)[] = [
    'supplierId',
    'purchaseRequestManualNo',
    'department',
    'requiredDate',
    'priority',
    'items',
    'notes',
    'firmId',
  ];

  const sanitized: UpdatePurchaseRequestPayload = {};

  allowedKeys.forEach((key) => {
    if (key === 'firmId') {
      const normalized = normalizeFirmId(payload.firmId);
      if (normalized !== undefined) {
        sanitized.firmId = normalized;
      }
      return;
    }
    if (payload[key] !== undefined && payload[key] !== null) {
      if (key === 'items' && Array.isArray(payload[key])) {
        sanitized.items = payload.items.map((it: any) => ({
          productId: ensureValidUuid(it.productId),
          productName: String(it.productName || '').trim(),
          currentStock: Number(it.currentStock) || 0,
          requestedQuantity: Math.max(1, Number(it.requestedQuantity) || 1),
          estimatedUnitPrice: Number(it.estimatedUnitPrice) || 0,
          requiredDate: it.requiredDate,
          remarks: it.remarks?.trim() || undefined,
        }));
      } else if (typeof payload[key] === 'string') {
        const trimmed = payload[key].trim();
        if (trimmed) {
          (sanitized as any)[key] = trimmed;
        }
      } else {
        (sanitized as any)[key] = payload[key];
      }
    }
  });

  return sanitized;
};

/**
 * Maps UI update data into payload for PUT /commerce/purchase-requests/{id}
 */
export const mapUiToUpdatePayload = (
  req: Partial<PurchaseRequest>
): UpdatePurchaseRequestPayload => {
  const payload: UpdatePurchaseRequestPayload = {};

  if (req.purchaseRequestManualNo && req.purchaseRequestManualNo.trim()) payload.purchaseRequestManualNo = req.purchaseRequestManualNo.trim();
  if (req.department && req.department.trim()) payload.department = req.department.trim();
  if (req.requiredDate) payload.requiredDate = req.requiredDate;
  if (req.priority) payload.priority = req.priority;
  if (typeof req.notes !== 'undefined') payload.notes = req.notes?.trim() || '';
  applyFirmIdToPayload(payload, req.firmId);

  if (Array.isArray(req.items)) {
    payload.items = req.items.map((it) => ({
      productId: ensureValidUuid(it.productId),
      productName: it.productName.trim(),
      currentStock: Number(it.currentStock) || 0,
      requestedQuantity: Math.max(1, Number(it.requestedQuantity) || 1),
      estimatedUnitPrice: Number(it.estimatedUnitPrice) || 0,
      requiredDate: it.requiredDate,
      remarks: it.remarks?.trim() || undefined,
    }));
  }

  return sanitizeCommercePurchaseRequestUpdatePayload(payload);
};

// =========================================================================
// RTK Query Injected Endpoints for Commerce Purchase Requests
// =========================================================================

export const commercePurchaseRequestEndpoints = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getCommercePurchaseRequests: builder.query<
      PurchaseRequestListResponse,
      PurchaseRequestFilterParams | void
    >({
      query: (params) => {
        const queryParams: Record<string, any> = {};
        if (params) {
          if (typeof params.page_no === 'number') queryParams.page_no = params.page_no;
          if (typeof params.page_size === 'number') queryParams.page_size = params.page_size;
          if (typeof params.page === 'number') queryParams.page = params.page;
          if (typeof params.limit === 'number') queryParams.limit = params.limit;
          if (typeof params.pagination_required !== 'undefined') {
            queryParams.pagination_required = String(params.pagination_required);
          }
          if (params.search && params.search.trim()) {
            queryParams.search = params.search.trim();
          }
          if (params.sortOrder) queryParams.sortOrder = params.sortOrder;
          if (params.status && params.status !== 'All' && params.status !== 'ALL') {
            queryParams.status = params.status;
          }
          if (params.priority && params.priority !== 'All' && params.priority !== 'ALL') {
            queryParams.priority = params.priority;
          }
          if (params.startDate) queryParams.startDate = params.startDate;
          if (params.endDate) queryParams.endDate = params.endDate;
          if (params.organization_id) queryParams.organization_id = params.organization_id;
          if (params.sub_organization_id) queryParams.sub_organization_id = params.sub_organization_id;
          if (params.branch_id) queryParams.branch_id = params.branch_id;
          const fId = resolveFilterFirmId(params.firmId || params.firm_id);
          if (fId) queryParams.firmId = fId;
        }
        return {
          url: '/commerce/purchase-requests',
          params: queryParams,
        };
      },
      providesTags: (result) =>
        result?.data
          ? [
              ...result.data.map(({ id }) => ({ type: 'PurchaseRequest' as const, id })),
              { type: 'PurchaseRequest', id: 'LIST' },
            ]
          : [{ type: 'PurchaseRequest', id: 'LIST' }],
    }),

    getCommercePurchaseRequestById: builder.query<PurchaseRequestSingleResponse, string>({
      query: (id) => `/commerce/purchase-requests/${id}`,
      providesTags: (_result, _error, id) => [{ type: 'PurchaseRequest', id }],
    }),

    createCommercePurchaseRequest: builder.mutation<
      PurchaseRequestSingleResponse,
      CreatePurchaseRequestPayload
    >({
      query: (payload) => ({
        url: '/commerce/purchase-requests',
        method: 'POST',
        body: payload,
      }),
      invalidatesTags: [{ type: 'PurchaseRequest', id: 'LIST' }, 'Dashboard'],
    }),

    updateCommercePurchaseRequest: builder.mutation<
      PurchaseRequestSingleResponse,
      { id: string; payload: UpdatePurchaseRequestPayload }
    >({
      query: ({ id, payload }) => ({
        url: `/commerce/purchase-requests/${id}`,
        method: 'PUT',
        body: sanitizeCommercePurchaseRequestUpdatePayload(payload),
      }),
      invalidatesTags: (_result, _error, { id }) => [
        { type: 'PurchaseRequest', id },
        { type: 'PurchaseRequest', id: 'LIST' },
        'Dashboard',
      ],
    }),

    patchCommercePurchaseRequestStatus: builder.mutation<
      PurchaseRequestSingleResponse,
      { id: string; payload: UpdatePurchaseRequestStatusPayload }
    >({
      query: ({ id, payload }) => ({
        url: `/commerce/purchase-requests/${id}/status`,
        method: 'PATCH',
        body: payload,
      }),
      invalidatesTags: (_result, _error, { id }) => [
        { type: 'PurchaseRequest', id },
        { type: 'PurchaseRequest', id: 'LIST' },
        'Dashboard',
      ],
    }),

    deleteCommercePurchaseRequest: builder.mutation<PurchaseRequestDeleteResponse, string>({
      query: (id) => ({
        url: `/commerce/purchase-requests/${id}`,
        method: 'DELETE',
      }),
      invalidatesTags: (_result, _error, id) => [
        { type: 'PurchaseRequest', id },
        { type: 'PurchaseRequest', id: 'LIST' },
        'Dashboard',
      ],
    }),
  }),
});

export const {
  useGetCommercePurchaseRequestsQuery,
  useLazyGetCommercePurchaseRequestsQuery,
  useGetCommercePurchaseRequestByIdQuery,
  useCreateCommercePurchaseRequestMutation,
  useUpdateCommercePurchaseRequestMutation,
  usePatchCommercePurchaseRequestStatusMutation,
  useDeleteCommercePurchaseRequestMutation,
} = commercePurchaseRequestEndpoints;

// =========================================================================
// Imperative API Client for Direct Service / Modal / Custom hooks
// =========================================================================

export const commercePurchaseRequestApi = {
  /**
   * List purchase requests
   * GET /commerce/purchase-requests
   */
  getPurchaseRequests: async (
    params?: PurchaseRequestFilterParams
  ): Promise<PurchaseRequestListResponse> => {
    const queryParams: Record<string, any> = {};

    if (params) {
      if (typeof params.page_no === 'number') queryParams.page_no = params.page_no;
      if (typeof params.page_size === 'number') queryParams.page_size = params.page_size;
      if (typeof params.page === 'number') queryParams.page = params.page;
      if (typeof params.limit === 'number') queryParams.limit = params.limit;
      if (typeof params.pagination_required !== 'undefined') {
        queryParams.pagination_required = String(params.pagination_required);
      }
      if (params.search && params.search.trim()) {
        queryParams.search = params.search.trim();
      }
      if (params.sortOrder) queryParams.sortOrder = params.sortOrder;
      if (params.status && params.status !== 'All' && params.status !== 'ALL') {
        queryParams.status = params.status;
      }
      if (params.priority && params.priority !== 'All' && params.priority !== 'ALL') {
        queryParams.priority = params.priority;
      }
      if (params.startDate) queryParams.startDate = params.startDate;
      if (params.endDate) queryParams.endDate = params.endDate;
      if (params.organization_id) queryParams.organization_id = params.organization_id;
      if (params.sub_organization_id) queryParams.sub_organization_id = params.sub_organization_id;
      if (params.branch_id) queryParams.branch_id = params.branch_id;
      const fId = resolveFilterFirmId(params.firmId || params.firm_id);
      if (fId) queryParams.firmId = fId;
    }

    const response = await baseClient.get<PurchaseRequestListResponse>(
      '/commerce/purchase-requests',
      {
        params: queryParams,
      }
    );
    return response.data;
  },

  /**
   * Get single purchase request by ID
   * GET /commerce/purchase-requests/{id}
   */
  getPurchaseRequestById: async (id: string): Promise<PurchaseRequestSingleResponse> => {
    const response = await baseClient.get<PurchaseRequestSingleResponse>(
      `/commerce/purchase-requests/${id}`,
      // `timeout: 0` (axios default = none) makes the request non-cacheable, so every View/Edit calls GET /purchase-requests/:id.
      { timeout: 0 }
    );
    return response.data;
  },

  /**
   * Create new purchase request
   * POST /commerce/purchase-requests
   */
  createPurchaseRequest: async (
    payload: CreatePurchaseRequestPayload,
    idempotencyKey?: string
  ): Promise<PurchaseRequestSingleResponse> => {
    const cleanPayload = { ...payload };
    delete (cleanPayload as any).requestNo;
    const response = await baseClient.post<PurchaseRequestSingleResponse>(
      '/commerce/purchase-requests',
      cleanPayload,
      idempotencyKey ? { headers: { 'Idempotency-Key': idempotencyKey } } : undefined
    );
    return response.data;
  },

  /**
   * Update purchase request
   * PUT /commerce/purchase-requests/{id}
   */
  updatePurchaseRequest: async (
    id: string,
    payload: UpdatePurchaseRequestPayload
  ): Promise<PurchaseRequestSingleResponse> => {
    const cleanPayload = sanitizeCommercePurchaseRequestUpdatePayload(payload);
    const response = await baseClient.put<PurchaseRequestSingleResponse>(
      `/commerce/purchase-requests/${id}`,
      cleanPayload
    );
    return response.data;
  },

  /**
   * Update purchase request status / approve / reject
   * PATCH /commerce/purchase-requests/{id}/status
   */
  patchPurchaseRequestStatus: async (
    id: string,
    payload: UpdatePurchaseRequestStatusPayload,
    organizationId?: string
  ): Promise<PurchaseRequestSingleResponse> => {
    const headers: Record<string, string> = {};
    if (organizationId) {
      headers['x-organization-id'] = organizationId;
    }
    const response = await baseClient.patch<PurchaseRequestSingleResponse>(
      `/commerce/purchase-requests/${id}/status`,
      payload,
      { headers }
    );
    return response.data;
  },

  /**
   * Delete purchase request
   * DELETE /commerce/purchase-requests/{id}
   */
  deletePurchaseRequest: async (id: string): Promise<PurchaseRequestDeleteResponse> => {
    const response = await baseClient.delete<PurchaseRequestDeleteResponse>(
      `/commerce/purchase-requests/${id}`
    );
    return response.data;
  },
};
