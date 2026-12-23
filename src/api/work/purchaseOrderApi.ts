import { baseClient, baseApi } from '../baseApi';
import {
  withCalculatedLine,
  readCalculatedTotals,
  readDocumentExtras,
  pickNumber,
} from '../../utils/apiCalculatedValues';
import { extractDocumentFirmFields } from '../commerce/firmApi';
import { applyFirmIdToPayload, resolveFilterFirmId } from '../../utils/purchaseFirm';
import { normalizeWorkPaymentType, withBankLabelNote } from '../../utils/apiPaymentType';
import {
  PurchaseOrder,
  PurchaseProductItem,
  PurchaseStatus,
  PurchasePaymentStatus,
} from '../../store/useSalesManagementStore';
import {
  ApiPurchaseOrder,
  ApiPurchaseOrderItem,
  PurchaseOrderFilterParams,
  PurchaseOrderListResponse,
  PurchaseOrderSingleResponse,
  PurchaseOrderDeleteResponse,
  CreatePurchaseOrderPayload,
  UpdatePurchaseOrderPayload,
  PatchPurchaseOrderPayload,
  PatchPurchaseOrderStatusPayload,
} from './purchaseOrderTypes';

export * from './purchaseOrderTypes';

export const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Ensures a valid UUID format for Work API fields (e.g. productId, supplierId).
 * If a custom/legacy ID is provided, generates a standard UUID fallback.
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
 * Maps raw ApiPurchaseOrderItem to UI PurchaseProductItem
 */
export const mapApiItemToUiProductItem = (
  it: ApiPurchaseOrderItem,
  idx: number = 0
): PurchaseProductItem => {
  const qty = pickNumber(it.quantity) ?? 1;
  const cost = pickNumber(it.unitCost) ?? 0;
  // GST % exactly as the API returns it for the line (no frontend defaults or derivation).
  const taxPct = pickNumber(it.taxPercent) ?? 0;
  const calculatedTax = (qty * cost * taxPct) / 100;
  const apiTaxAmt = pickNumber(it.taxAmount);
  const total = pickNumber(it.totalAmount, it.lineTotal) ?? (qty * cost + (apiTaxAmt ?? calculatedTax));

  return withCalculatedLine({
    id: `po_item_${idx}_${Date.now()}`,
    productId: it.productId,
    productName: it.productName || (it as any).name || 'Product',
    batch: (it as any).batchNo || (it as any).batch || '',
    expDate: (it as any).expDate || undefined,
    mfgDate: (it as any).mfgDate || undefined,
    quantity: qty,
    freeQuantity: pickNumber((it as any).freeQuantity) ?? 0,
    unit: (it as any).unit || 'NONE',
    packingUnit: (it as any).packingUnit,
    purchasePrice: cost,
    salePrice: pickNumber((it as any).salePrice),
    discountPercent: pickNumber((it as any).discountPercent) ?? 0,
    discountAmount: pickNumber((it as any).discountAmount) ?? 0,
    taxPercent: taxPct,
    total: Math.round(total * 100) / 100,
    taxAmount: apiTaxAmt ?? calculatedTax,
  }, it);
};

/**
 * Maps raw ApiPurchaseOrder from backend to UI PurchaseOrder model
 */
export const mapApiPurchaseOrderToUi = (
  apiPo: ApiPurchaseOrder
): PurchaseOrder => {
  const items: PurchaseProductItem[] = Array.isArray(apiPo.items)
    ? apiPo.items.map((it, idx) => mapApiItemToUiProductItem(it, idx))
    : [];

  const calc = readCalculatedTotals(apiPo);
  const subTotal = pickNumber(apiPo.subTotal, (apiPo as any).subtotal, calc.subtotal) ?? 0;
  const taxAmount = pickNumber(calc.totalTax, apiPo.totalTax, apiPo.taxAmount) ?? 0;
  const discountAmount = pickNumber(apiPo.totalDiscount, apiPo.discountAmount, calc.totalDiscount) ?? 0;

  // Return and net calculations
  const originalBill =
    pickNumber(apiPo.originalBillAmount, apiPo.grandTotal) ??
    (subTotal + taxAmount - discountAmount);
  const totalReturnAmount = pickNumber(apiPo.totalPurchaseReturnAmount, apiPo.totalReturned) ?? 0;
  const netPayable =
    pickNumber(apiPo.netPayableAmount, apiPo.netPayable) ??
    Math.max(0, originalBill - totalReturnAmount);
  // When purchase returns exist, reduce the purchase bill amount to the net payable amount
  const effectiveGrandTotal =
    totalReturnAmount > 0 ? netPayable : (pickNumber(apiPo.grandTotal) ?? originalBill);

  // Determine status & payment status
  const normalizedStatus = (apiPo.status as PurchaseStatus) || 'Pending';

  // Payment details come from the API response only (never from records saved in the browser).
  const existingPaid = 0;
  const existingPaymentMethod: any = (apiPo as any).paymentMethod || (apiPo as any).paymentMode || 'Bank Transfer';
  const existingPaymentTerms = (apiPo as any).paymentTerms || 'Net 30 Days';

  // The API tracks what was paid
  const apiPaid = pickNumber(apiPo.totalPaidAmount, apiPo.totalPaid, apiPo.paidAmount);

  const paidAmount = apiPaid ?? existingPaid;

  const supplierCredit =
    pickNumber(
      apiPo.supplierCreditAmount,
      apiPo.supplierCredit,
      apiPo.supplierCreditGeneratedAmount,
    ) ?? (paidAmount > effectiveGrandTotal ? paidAmount - effectiveGrandTotal : 0);

  const balance =
    pickNumber(
      apiPo.outstandingBalance,
      apiPo.outstandingAmount,
      apiPo.balance,
    ) ?? Math.max(0, effectiveGrandTotal - paidAmount);

  const rawPaymentStatus = apiPo.paymentStatus;
  const paymentStatus: PurchasePaymentStatus =
    rawPaymentStatus === 'Paid' || rawPaymentStatus === 'Partial' || rawPaymentStatus === 'Unpaid'
      ? (rawPaymentStatus as PurchasePaymentStatus)
      : balance <= 0 && effectiveGrandTotal > 0 && paidAmount >= effectiveGrandTotal
      ? 'Paid'
      : paidAmount > 0
      ? 'Partial'
      : 'Unpaid';

  const orderDateStr = apiPo.orderDate
    ? apiPo.orderDate.split('T')[0]
    : apiPo.createdAt
    ? apiPo.createdAt.split('T')[0]
    : new Date().toISOString().split('T')[0];

  const rawDueOrDelivery = (apiPo as any).dueDate || apiPo.expectedDeliveryDate;
  const dueDateStr = rawDueOrDelivery
    ? String(rawDueOrDelivery).split('T')[0]
    : new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0];

  const cgstVal = pickNumber(calc.cgst, apiPo.cgst);
  const sgstVal = pickNumber(calc.sgst, apiPo.sgst);
  const igstVal = pickNumber(calc.igst, apiPo.igst);
  const shippingVal =
    pickNumber(
      calc.shippingCharges,
      apiPo.shippingCharges,
      (apiPo as any).shipping,
      (apiPo as any).shippingCharge,
      (apiPo as any).freightCharges,
      (apiPo as any).freight,
    ) ?? 0;
  const otherChargesVal = pickNumber(calc.otherCharges, apiPo.otherCharges) ?? 0;
  const roundOffVal = pickNumber(calc.roundOff, apiPo.roundOff);

  return {
    id: apiPo.id,
    purchaseNo: apiPo.poNo || '',
    poNo: apiPo.poNo,
    purchaseInvoiceNo: apiPo.poNo || '',
    purchaseBillManualNo: apiPo.purchaseBillManualNo || '',
    supplierId: apiPo.supplierId,
    supplierName: apiPo.supplier?.name || 'Unknown Supplier',
    supplierCode: '',
    purchaseDate: orderDateStr,
    orderDate: apiPo.orderDate,
    expectedDeliveryDate: apiPo.expectedDeliveryDate || undefined,
    dueDate: dueDateStr,
    items,
    subtotal: subTotal,
    subTotal: subTotal,
    discount: discountAmount,
    discountAmount: discountAmount,
    tax: taxAmount,
    taxAmount: taxAmount,
    // From the API: its own `withGst` flag when sent, otherwise the bill's tax total from the API.
    withGst:
      typeof (apiPo as any).withGst === 'boolean' ? (apiPo as any).withGst : taxAmount > 0,
    // Backend CGST/SGST/IGST split; the intra-state half/half is only a fallback for older responses.
    gstType: (apiPo as any).gstType || (igstVal ? 'inter_state' : 'intra_state'),
    cgst: cgstVal ?? Math.round((taxAmount / 2) * 100) / 100,
    sgst: sgstVal ?? Math.round((taxAmount / 2) * 100) / 100,
    igst: igstVal ?? 0,
    shipping: shippingVal,
    otherCharges: otherChargesVal,
    ...readDocumentExtras(apiPo),
    roundOff: roundOffVal,
    grandTotal: effectiveGrandTotal,
    originalBillAmount: originalBill,
    totalPurchaseReturnAmount: totalReturnAmount,
    totalReturned: totalReturnAmount,
    netPayableAmount: netPayable,
    netPayable: netPayable,
    paidAmount: paidAmount,
    totalPaidAmount: paidAmount,
    totalPaid: paidAmount,
    balance: balance,
    outstandingBalance: balance,
    supplierCreditAmount: supplierCredit,
    supplierCredit: supplierCredit,
    remainingSupplierCredit: pickNumber(apiPo.remainingSupplierCredit) ?? supplierCredit,
    refundStatus: apiPo.refundStatus || (supplierCredit > 0 ? 'Pending' : undefined),
    paymentMethod: existingPaymentMethod,
    bankAccountId: apiPo.bankAccountId ?? null,
    bankAccountName: apiPo.bankAccountName ?? null,
    paymentTerms: existingPaymentTerms,
    paymentStatus: paymentStatus,
    purchaseStatus: normalizedStatus,
    status: apiPo.status,
    stockReceived: Boolean((apiPo as any).stockReceived),
    notes: apiPo.notes || '',
    createdBy: apiPo.createdBy,
    organizationId: apiPo.organizationId,
    ...extractDocumentFirmFields(apiPo),
    supplier: apiPo.supplier,
    createdAt: apiPo.createdAt || new Date().toISOString(),
    updatedAt: apiPo.updatedAt || new Date().toISOString(),
  };
};

/** The API only accepts a fixed set of payment types; a chosen bank account name (e.g. "SBI Salem") is a Bank Transfer. */
const toApiPaymentType = (value: string): string => normalizeWorkPaymentType(value).paymentType;

/**
 * Maps UI form data into payload for POST /work/purchase-orders
 */
export const mapUiToCreatePurchaseOrderPayload = (
  formData: {
    supplierId: string;
    purchaseBillManualNo?: string;
    dueDate?: string;
    expectedDeliveryDate?: string;
    discount?: number;
    discountAmount?: number;
    shipping?: number;
    shippingCharges?: number;
    paidAmount?: number;
    paymentType?: string;
    bankAccountId?: string | null;
    firmId?: string | null;
    notes?: string;
  },
  items: PurchaseProductItem[]
): CreatePurchaseOrderPayload => {
  const lineItems = items.map((it) => {
    const rawBatch = (it.batch && it.batch.trim() && it.batch !== 'SELECT BATCH') ? it.batch.trim() : undefined;
    return {
      productId: ensureValidUuid(it.productId),
      quantity: Math.max(1, Number(it.quantity) || 1),
      unitCost: Math.max(0, Number(it.purchasePrice) || 0),
      taxPercent: Math.max(0, Number(it.taxPercent) || 0),
      ...(rawBatch ? { batchNo: rawBatch, batch: rawBatch } : {}),
      mfgDate: it.mfgDate || undefined,
    };
  });

  const rawDeliveryDate = formData.expectedDeliveryDate || formData.dueDate;
  const deliveryDate = rawDeliveryDate ? rawDeliveryDate.split('T')[0] : undefined;
  const discountAmount = formData.discountAmount !== undefined ? formData.discountAmount : (formData.discount || 0);
  const shippingCharges = formData.shippingCharges !== undefined ? formData.shippingCharges : formData.shipping;

  const payload: CreatePurchaseOrderPayload = {
    supplierId: ensureValidUuid(formData.supplierId),
    discountAmount: Math.max(0, Number(discountAmount) || 0),
    items: lineItems,
  };

  if (shippingCharges !== undefined) {
    payload.shippingCharges = Math.max(0, Number(shippingCharges) || 0);
  }

  if (deliveryDate) {
    payload.expectedDeliveryDate = deliveryDate;
  }

  if (formData.purchaseBillManualNo && formData.purchaseBillManualNo.trim()) {
    payload.purchaseBillManualNo = formData.purchaseBillManualNo.trim();
  }

  if (Number(formData.paidAmount) > 0) {
    payload.paidAmount = Number(formData.paidAmount);
  }

  if (formData.paymentType && formData.paymentType.trim()) {
    payload.paymentType = toApiPaymentType(formData.paymentType);
  }

  if (formData.bankAccountId !== undefined) {
    if (formData.bankAccountId && UUID_REGEX.test(formData.bankAccountId)) {
      payload.bankAccountId = formData.bankAccountId;
    } else if (formData.bankAccountId === null) {
      payload.bankAccountId = null;
    }
  }

  const trimmedNotes = withBankLabelNote(
    formData.notes,
    formData.paymentType ? normalizeWorkPaymentType(formData.paymentType).bankAccountLabel : undefined,
    !!payload.bankAccountId,
  );
  if (trimmedNotes) {
    payload.notes = trimmedNotes;
  }

  applyFirmIdToPayload(payload, formData.firmId);

  return payload;
};

/**
 * Maps UI form data into payload for PUT /work/purchase-orders/{id}
 */
export const mapUiToUpdatePurchaseOrderPayload = (
  formData: {
    purchaseBillManualNo?: string;
    dueDate?: string;
    expectedDeliveryDate?: string;
    discount?: number;
    discountAmount?: number;
    shipping?: number;
    shippingCharges?: number;
    paymentType?: string;
    bankAccountId?: string | null;
    firmId?: string | null;
    notes?: string;
  },
  items: PurchaseProductItem[]
): UpdatePurchaseOrderPayload => {
  const lineItems = items.map((it) => {
    const rawBatch = (it.batch && it.batch.trim() && it.batch !== 'SELECT BATCH') ? it.batch.trim() : undefined;
    return {
      productId: ensureValidUuid(it.productId),
      quantity: Math.max(1, Number(it.quantity) || 1),
      unitCost: Math.max(0, Number(it.purchasePrice) || 0),
      taxPercent: Math.max(0, Number(it.taxPercent) || 0),
      ...(rawBatch ? { batchNo: rawBatch, batch: rawBatch } : {}),
      mfgDate: it.mfgDate || undefined,
    };
  });

  const rawDeliveryDate = formData.expectedDeliveryDate || formData.dueDate;
  const deliveryDate = rawDeliveryDate ? rawDeliveryDate.split('T')[0] : undefined;
  const discountAmount = formData.discountAmount !== undefined ? formData.discountAmount : (formData.discount || 0);
  const shippingCharges = formData.shippingCharges !== undefined ? formData.shippingCharges : formData.shipping;

  const payload: UpdatePurchaseOrderPayload = {
    discountAmount: Math.max(0, Number(discountAmount) || 0),
    items: lineItems,
  };

  if (shippingCharges !== undefined) {
    payload.shippingCharges = Math.max(0, Number(shippingCharges) || 0);
  }

  if (deliveryDate) {
    payload.expectedDeliveryDate = deliveryDate;
  }

  if (formData.paymentType && formData.paymentType.trim()) {
    payload.paymentType = toApiPaymentType(formData.paymentType);
  }

  if (formData.bankAccountId !== undefined) {
    if (formData.bankAccountId && UUID_REGEX.test(formData.bankAccountId)) {
      payload.bankAccountId = formData.bankAccountId;
    } else if (formData.bankAccountId === null) {
      payload.bankAccountId = null;
    }
  }

  const trimmedNotes = withBankLabelNote(
    formData.notes,
    formData.paymentType ? normalizeWorkPaymentType(formData.paymentType).bankAccountLabel : undefined,
    !!payload.bankAccountId,
  );
  if (trimmedNotes) {
    payload.notes = trimmedNotes;
  }

  applyFirmIdToPayload(payload, formData.firmId);

  return payload;
};

// =========================================================================
// RTK Query Injected Endpoints for Work Purchase Orders
// =========================================================================

export const workPurchaseOrderEndpoints = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getWorkPurchaseOrders: builder.query<
      PurchaseOrderListResponse,
      PurchaseOrderFilterParams | void
    >({
      query: (params) => {
        const queryParams: Record<string, any> = {};
        if (params) {
          if (typeof params.page === 'number') queryParams.page = params.page;
          if (typeof params.limit === 'number') queryParams.limit = params.limit;
          if (typeof params.page_no === 'number') queryParams.page = params.page_no;
          if (typeof params.page_size === 'number') queryParams.limit = params.page_size;
          if (typeof params.pagination_required !== 'undefined') {
            queryParams.pagination_required = String(params.pagination_required);
          }
          if (params.search && params.search.trim()) {
            queryParams.search = params.search.trim();
          }
          if (params.status && params.status !== 'All' && params.status !== 'ALL') {
            queryParams.status = params.status;
          }
          if (params.organization_id) queryParams.organization_id = params.organization_id;
          if (params.sub_organization_id) queryParams.sub_organization_id = params.sub_organization_id;
          if (params.branch_id) queryParams.branch_id = params.branch_id;
          const fId = resolveFilterFirmId(params.firmId || params.firm_id);
          if (fId) queryParams.firmId = fId;
        }

        return {
          url: '/work/purchase-orders',
          method: 'GET',
          params: Object.keys(queryParams).length > 0 ? queryParams : undefined,
        };
      },
      providesTags: (result) =>
        result?.data && Array.isArray(result.data)
          ? [
              ...result.data.flatMap(({ id }) => [
                { type: 'PurchaseOrder' as const, id },
                { type: 'PurchaseBill' as const, id },
              ]),
              { type: 'PurchaseOrder' as const, id: 'LIST' },
              { type: 'PurchaseBill' as const, id: 'LIST' },
            ]
          : [
              { type: 'PurchaseOrder' as const, id: 'LIST' },
              { type: 'PurchaseBill' as const, id: 'LIST' },
            ],
    }),

    getWorkPurchaseOrderById: builder.query<PurchaseOrderSingleResponse, string>({
      query: (id) => ({
        url: `/work/purchase-orders/${id}`,
        method: 'GET',
      }),
      providesTags: (_result, _error, id) => [
        { type: 'PurchaseOrder', id },
        { type: 'PurchaseBill', id },
      ],
    }),

    createWorkPurchaseOrder: builder.mutation<
      PurchaseOrderSingleResponse,
      CreatePurchaseOrderPayload
    >({
      query: (payload) => {
        const cleanPayload: Record<string, any> = {};
        for (const [key, val] of Object.entries(payload)) {
          if (val !== undefined && (val !== null || key === 'firmId' || key === 'bankAccountId')) {
            cleanPayload[key] = val;
          }
        }
        return {
          url: '/work/purchase-orders',
          method: 'POST',
          body: cleanPayload,
        };
      },
      invalidatesTags: [
        { type: 'PurchaseOrder', id: 'LIST' },

        { type: 'PurchaseBill', id: 'LIST' },

        { type: 'SupplierLedger' },
        { type: 'Stock', id: 'LIST' },
        { type: 'Supplier', id: 'LIST' },
        'CashInHand',
        'Dashboard',
        'SalesReport',
      ],
    }),

    updateWorkPurchaseOrder: builder.mutation<
      PurchaseOrderSingleResponse,
      { id: string; payload: UpdatePurchaseOrderPayload }
    >({
      query: ({ id, payload }) => {
        const cleanPayload: Record<string, any> = {};
        for (const [key, val] of Object.entries(payload)) {
          if (val !== undefined && (val !== null || key === 'firmId' || key === 'bankAccountId')) {
            cleanPayload[key] = val;
          }
        }
        return {
          url: `/work/purchase-orders/${id}`,
          method: 'PUT',
          body: cleanPayload,
        };
      },
      invalidatesTags: (_result, _error, { id }) => [
        { type: 'PurchaseOrder', id },

        { type: 'PurchaseBill', id },
        { type: 'PurchaseOrder', id: 'LIST' },

        { type: 'PurchaseBill', id: 'LIST' },

        { type: 'SupplierLedger' },
        { type: 'Stock', id: 'LIST' },
        { type: 'Supplier', id: 'LIST' },
        'CashInHand',
        'Dashboard',
        'SalesReport',
      ],
    }),

    patchWorkPurchaseOrder: builder.mutation<
      PurchaseOrderSingleResponse,
      { id: string; payload: PatchPurchaseOrderPayload }
    >({
      query: ({ id, payload }) => {
        const cleanPayload: Record<string, any> = {};
        for (const [key, val] of Object.entries(payload)) {
          if (val !== undefined && (val !== null || key === 'firmId' || key === 'bankAccountId')) {
            cleanPayload[key] = val;
          }
        }
        return {
          url: `/work/purchase-orders/${id}`,
          method: 'PATCH',
          body: cleanPayload,
        };
      },
      invalidatesTags: (_result, _error, { id }) => [
        { type: 'PurchaseOrder', id },

        { type: 'PurchaseBill', id },
        { type: 'PurchaseOrder', id: 'LIST' },

        { type: 'PurchaseBill', id: 'LIST' },

        { type: 'SupplierLedger' },
        { type: 'Stock', id: 'LIST' },
        { type: 'Supplier', id: 'LIST' },
        'CashInHand',
        'Dashboard',
        'SalesReport',
      ],
    }),

    patchWorkPurchaseOrderStatus: builder.mutation<
      PurchaseOrderSingleResponse,
      { id: string; payload: PatchPurchaseOrderStatusPayload }
    >({
      query: ({ id, payload }) => ({
        url: `/work/purchase-orders/${id}/status`,
        method: 'PATCH',
        body: payload,
      }),
      invalidatesTags: (_result, _error, { id }) => [
        { type: 'PurchaseOrder', id },

        { type: 'PurchaseBill', id },
        { type: 'PurchaseOrder', id: 'LIST' },

        { type: 'PurchaseBill', id: 'LIST' },

        { type: 'SupplierLedger' },
        { type: 'Stock', id: 'LIST' },
        { type: 'Supplier', id: 'LIST' },
        'CashInHand',
        'Dashboard',
        'SalesReport',
      ],
    }),

    deleteWorkPurchaseOrder: builder.mutation<PurchaseOrderDeleteResponse, string>({
      query: (id) => ({
        url: `/work/purchase-orders/${id}`,
        method: 'DELETE',
      }),
      invalidatesTags: (_result, _error, id) => [
        { type: 'PurchaseOrder', id },

        { type: 'PurchaseBill', id },
        { type: 'PurchaseOrder', id: 'LIST' },

        { type: 'PurchaseBill', id: 'LIST' },

        { type: 'SupplierLedger' },
        { type: 'Stock', id: 'LIST' },
        { type: 'Supplier', id: 'LIST' },
        'CashInHand',
        'Dashboard',
        'SalesReport',
      ],
    }),
  }),
});

export const {
  useGetWorkPurchaseOrdersQuery,
  useLazyGetWorkPurchaseOrdersQuery,
  useGetWorkPurchaseOrderByIdQuery,
  useCreateWorkPurchaseOrderMutation,
  useUpdateWorkPurchaseOrderMutation,
  usePatchWorkPurchaseOrderMutation,
  usePatchWorkPurchaseOrderStatusMutation,
  useDeleteWorkPurchaseOrderMutation,
} = workPurchaseOrderEndpoints;

// =========================================================================
// Imperative API Client for Direct Service / Modal / Custom hooks
// =========================================================================

export const workPurchaseOrderApi = {
  /**
   * List purchase orders (paginated)
   * GET /work/purchase-orders
   */
  getPurchaseOrders: async (
    params?: PurchaseOrderFilterParams
  ): Promise<PurchaseOrderListResponse> => {
    const queryParams: Record<string, any> = {};

    if (params) {
      if (typeof params.page === 'number') queryParams.page = params.page;
      if (typeof params.limit === 'number') queryParams.limit = params.limit;
      if (typeof params.page_no === 'number') queryParams.page = params.page_no;
      if (typeof params.page_size === 'number') queryParams.limit = params.page_size;
      if (typeof params.pagination_required !== 'undefined') {
        queryParams.pagination_required = String(params.pagination_required);
      }
      if (params.search && params.search.trim()) {
        queryParams.search = params.search.trim();
      }
      if (params.status && params.status !== 'All' && params.status !== 'ALL') {
        queryParams.status = params.status;
      }
      if (params.organization_id) queryParams.organization_id = params.organization_id;
      if (params.sub_organization_id) queryParams.sub_organization_id = params.sub_organization_id;
      if (params.branch_id) queryParams.branch_id = params.branch_id;
      const fId = resolveFilterFirmId(params.firmId || params.firm_id);
      if (fId) queryParams.firmId = fId;
    }

    const response = await baseClient.get<PurchaseOrderListResponse>(
      '/work/purchase-orders',
      { params: Object.keys(queryParams).length > 0 ? queryParams : undefined }
    );
    return response.data;
  },

  /**
   * Get single purchase order by ID
   * GET /work/purchase-orders/{id}
   */
  getPurchaseOrderById: async (id: string): Promise<PurchaseOrderSingleResponse> => {
    const response = await baseClient.get<PurchaseOrderSingleResponse>(
      `/work/purchase-orders/${id}`,
      // `timeout: 0` (axios default = none) makes the request non-cacheable, so every View calls GET /purchase-orders/:id.
      { timeout: 0 }
    );
    return response.data;
  },

  /**
   * Create a purchase order
   * POST /work/purchase-orders
   */
  createPurchaseOrder: async (
    payload: CreatePurchaseOrderPayload
  ): Promise<PurchaseOrderSingleResponse> => {
    const cleanPayload: Record<string, any> = {};
    for (const [key, val] of Object.entries(payload)) {
      if (val !== undefined && (val !== null || key === 'firmId' || key === 'bankAccountId')) {
        cleanPayload[key] = val;
      }
    }
    delete cleanPayload.poNo;
    delete cleanPayload.purchaseNo;
    const response = await baseClient.post<PurchaseOrderSingleResponse>(
      '/work/purchase-orders',
      cleanPayload
    );
    return response.data;
  },

  /**
   * Update a purchase order
   * PUT /work/purchase-orders/{id}
   */
  updatePurchaseOrder: async (
    id: string,
    payload: UpdatePurchaseOrderPayload
  ): Promise<PurchaseOrderSingleResponse> => {
    const cleanPayload: Record<string, any> = {};
    for (const [key, val] of Object.entries(payload)) {
      if (val !== undefined && (val !== null || key === 'firmId' || key === 'bankAccountId')) {
        cleanPayload[key] = val;
      }
    }
    const response = await baseClient.put<PurchaseOrderSingleResponse>(
      `/work/purchase-orders/${id}`,
      cleanPayload
    );
    return response.data;
  },

  /**
   * Partially update a purchase order
   * PATCH /work/purchase-orders/{id}
   */
  patchPurchaseOrder: async (
    id: string,
    payload: PatchPurchaseOrderPayload
  ): Promise<PurchaseOrderSingleResponse> => {
    const cleanPayload: Record<string, any> = {};
    for (const [key, val] of Object.entries(payload)) {
      if (val !== undefined && (val !== null || key === 'firmId' || key === 'bankAccountId')) {
        cleanPayload[key] = val;
      }
    }
    const response = await baseClient.patch<PurchaseOrderSingleResponse>(
      `/work/purchase-orders/${id}`,
      cleanPayload
    );
    return response.data;
  },

  /**
   * Change purchase order status
   * PATCH /work/purchase-orders/{id}/status
   */
  patchPurchaseOrderStatus: async (
    id: string,
    status: 'Pending' | 'Approved' | 'Ordered' | 'Received' | 'Cancelled' | string
  ): Promise<PurchaseOrderSingleResponse> => {
    const response = await baseClient.patch<PurchaseOrderSingleResponse>(
      `/work/purchase-orders/${id}/status`,
      { status }
    );
    return response.data;
  },

  /**
   * Delete a purchase order (soft)
   * DELETE /work/purchase-orders/{id}
   */
  deletePurchaseOrder: async (id: string): Promise<PurchaseOrderDeleteResponse> => {
    const response = await baseClient.delete<PurchaseOrderDeleteResponse>(
      `/work/purchase-orders/${id}`
    );
    return response.data;
  },
};
