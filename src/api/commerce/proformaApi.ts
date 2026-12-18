import { resolveGrossSubtotal } from "../../utils/financialCalculations";
import { withCalculatedLine, readCalculatedTotals, readDocumentExtras } from "../../utils/apiCalculatedValues";
import { baseClient, baseApi } from '../baseApi';
import { extractDocumentFirmFields, DocumentFirmDetails } from './firmApi';
import { SaleProductItem } from '../../store/useSalesManagementStore';
import {
  ApiProformaInvoice,
  ApiProformaInvoiceItem,
  ProformaFilterParams,
  ProformaListResponse,
  ProformaSingleResponse,
  ProformaDeleteResponse,
  ConvertProformaResponse,
  CreateProformaPayload,
  UpdateProformaPayload,
  PatchProformaPayload,
  ProformaStatusUpdatePayload,
  ConvertProformaPayload,
} from './proformaTypes';

export const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Line item shape expected in the UI
 */
export interface ExtendedProformaItem extends SaleProductItem {
  unit?: string;
  discountAmount?: number;
  taxAmount?: number;
  category?: string;
  itemCode?: string;
  hsnCode?: string;
  description?: string;
  isCustomBatch?: boolean;
}

/**
 * UI Proforma Invoice Model used by Sales Hub ProformaInvoiceView
 */
export interface SaleProformaInvoice {
  id: string;
  proformaNo: string;
  proformaInvoiceManualNo?: string;
  referenceNo?: string;
  date: string;
  validUntil: string;
  customerId: string;
  customerCode?: string;
  partyName: string;
  customerCompany?: string;
  customerPhone?: string;
  customerEmail?: string;
  billingAddress: string;
  shippingAddress?: string;
  stateOfSupply?: string;
  items: ExtendedProformaItem[];
  subtotal: number;
  withGst?: boolean;
  gstType?: 'intra_state' | 'inter_state';
  cgst?: number;
  sgst?: number;
  igst?: number;
  discount?: number;
  taxAmount?: number;
  roundOff?: number;
  totalQty?: number;
  lineDiscountTotal?: number;
  taxableAmount?: number;
  unroundedTotal?: number;
  roundMode?: 'auto' | 'up' | 'down' | 'none';
  amount: number;
  balance: number;
  status: 'Open' | 'Converted' | 'Expired' | 'Cancelled';
  convertedToInvoiceNo?: string;
  convertedToType?: 'Invoice' | string | null;
  convertedToId?: string | null;
  convertedAt?: string | null;
  notes?: string;
  terms?: string;
  firmId?: string;
  firmName?: string;
  firmDetails?: DocumentFirmDetails;
  attachedImageName?: string;
  attachedDocName?: string;
  createdAt: string;
  updatedAt: string;
}

/**
 * Mapper: ApiProformaInvoiceItem -> ExtendedProformaItem
 */
export const mapApiProformaItemToSaleProductItem = (
  it: ApiProformaInvoiceItem,
  idx: number = 0,
  parentWithGst: boolean = true
): ExtendedProformaItem => {
  const qty = Number(it.quantity) || 0;
  const rate = Number(it.unitPrice) || 0;
  const discPct = Number(it.discountPercent) || 0;
  const discAmt = Number(it.discountAmount ?? ((qty * rate * discPct) / 100));
  const taxable = Math.max(0, qty * rate - discAmt);
  const rawTaxRate = Number(it.taxPercent) || 0;
  const rawTaxAmt = Number(it.taxAmount ?? ((taxable * rawTaxRate) / 100));
  const lineTotal = Number(it.totalAmount ?? it.total ?? taxable + rawTaxAmt);
  const hasTaxCharged = parentWithGst && (rawTaxAmt > 0 || (rawTaxRate > 0 && Math.abs(lineTotal - taxable) > 0.01));
  const taxRate = hasTaxCharged ? rawTaxRate : 0;
  const taxAmt = hasTaxCharged ? rawTaxAmt : 0;

  return withCalculatedLine({
    id: it.id || `item_${idx}_${Date.now()}`,
    productId: it.productId || '',
    productName: it.productName || 'Unnamed Item',
    sku: it.sku || undefined,
    batch: it.batch || undefined,
    batchId: it.batchId || undefined,
    quantity: qty,
    unitPrice: rate,
    discountPercent: discPct,
    taxPercent: taxRate,
    isWholesaleApplied: Boolean(it.isWholesaleApplied),
    total: lineTotal,
    unit: it.unit || 'PCS',
    discountAmount: discAmt,
    taxAmount: taxAmt,
    category: it.category || '',
    itemCode: it.itemCode || it.sku || '',
    hsnCode: it.hsnCode || '',
    description: it.description || '',
  }, it);
};

/**
 * Mapper: ApiProformaInvoice -> SaleProformaInvoice
 */
export const mapApiProformaToSaleProforma = (apiP: ApiProformaInvoice): SaleProformaInvoice => {
  const rawDate = apiP.date || apiP.proformaDate || new Date().toISOString();
  const dateFormatted = rawDate.includes('T') ? rawDate.split('T')[0] : rawDate;
  const validUntilFormatted = apiP.validUntil?.includes('T')
    ? apiP.validUntil.split('T')[0]
    : apiP.validUntil || '';

  const calc = readCalculatedTotals(apiP);
  const totalTax = Number(calc.totalTax ?? 0);
  const totalAmount = Number(apiP.amount ?? apiP.grandTotal ?? 0);
  const balance = Number(calc.balance ?? totalAmount);
  const parentWithGst = apiP.withGst !== false && totalTax > 0;

  const mappedItems: ExtendedProformaItem[] = Array.isArray(apiP.items)
    ? apiP.items.map((it, idx) => mapApiProformaItemToSaleProductItem(it, idx, parentWithGst))
    : [];

  const subtotal = resolveGrossSubtotal(mappedItems, Number(apiP.subtotal ?? apiP.subTotal ?? 0));
  const totalDiscount = Number(apiP.totalDiscount ?? apiP.discount ?? apiP.discountAmount ?? apiP.overallDiscount ?? 0);

  // Status mapping
  let normStatus: 'Open' | 'Converted' | 'Expired' | 'Cancelled' = 'Open';
  const st = String(apiP.status || '').toLowerCase();
  if (st.includes('convert')) normStatus = 'Converted';
  else if (st.includes('cancel')) normStatus = 'Cancelled';
  else if (st.includes('expire')) normStatus = 'Expired';
  else normStatus = 'Open';

  const gstTypeNorm: 'intra_state' | 'inter_state' =
    apiP.gstType === 'inter_state' || String(apiP.stateOfSupply || '').toLowerCase().includes('inter')
      ? 'inter_state'
      : 'intra_state';

  return {
    id: apiP.id,
    proformaNo: apiP.proformaNo || (apiP as any).proformaNumber || (apiP as any).proformaCode || (apiP as any).code || (apiP as any).documentNo || '',
    proformaInvoiceManualNo: apiP.proformaInvoiceManualNo || '',
    referenceNo: apiP.referenceNo || '',
    date: dateFormatted,
    validUntil: validUntilFormatted,
    customerId: apiP.customerId || apiP.customer?.id || '',
    customerCode: apiP.customer?.customerCode || (apiP as any).customerCode || '',
    partyName: apiP.partyName || apiP.customer?.name || 'Unnamed Customer',
    customerCompany: apiP.customerCompany || apiP.customer?.company || undefined,
    customerPhone: apiP.customerPhone || apiP.customer?.phone || undefined,
    customerEmail: apiP.customerEmail || apiP.customer?.email || undefined,
    billingAddress: apiP.billingAddress || '',
    shippingAddress: apiP.shippingAddress || apiP.billingAddress || '',
    items: mappedItems,
    subtotal,
    withGst: apiP.withGst ?? totalTax > 0,
    gstType: gstTypeNorm,
    cgst: Number(apiP.cgst ?? (gstTypeNorm === 'intra_state' ? totalTax / 2 : 0)),
    sgst: Number(apiP.sgst ?? (gstTypeNorm === 'intra_state' ? totalTax / 2 : 0)),
    igst: Number(apiP.igst ?? (gstTypeNorm === 'inter_state' ? totalTax : 0)),
    discount: totalDiscount,
    taxAmount: totalTax,
    roundOff: Number(apiP.roundOff || 0),
    ...readDocumentExtras(apiP),
    amount: totalAmount,
    balance: balance,
    status: normStatus,
    convertedToInvoiceNo: apiP.convertedToInvoiceNo || undefined,
    convertedToType: apiP.convertedToType || undefined,
    convertedToId: apiP.convertedToId || undefined,
    convertedAt: (apiP as any).convertedAt || (apiP as any).convertedDate || undefined,
    notes: apiP.notes || undefined,
    terms: apiP.terms || undefined,
    attachedImageName: apiP.attachedImageName || undefined,
    attachedDocName: apiP.attachedDocName || undefined,
    stateOfSupply: apiP.stateOfSupply || undefined,
    ...extractDocumentFirmFields(apiP),
    createdAt: apiP.createdAt || new Date().toISOString(),
    updatedAt: apiP.updatedAt || new Date().toISOString(),
  };
};

/**
 * Mapper: SaleProformaInvoice -> CreateProformaPayload (Strictly matches Commerce API schema)
 */
export const mapSaleProformaToPayload = (
  proforma: Partial<SaleProformaInvoice> & {
    items: any[];
    partyName: string;
    stateOfSupply?: string;
  },
  isCreate: boolean = false
): CreateProformaPayload => {
  const payload: CreateProformaPayload = {
    partyName: proforma.partyName.trim(),
    items: (proforma.items || []).map((it: any) => {
      const itemPayload: any = {
        productId: it.productId || '',
        quantity: Math.max(1, Number(it.quantity) || 1),
        unitPrice: Math.max(0, Number(it.unitPrice) || 0),
      };
      if (it.productName && it.productName.trim()) {
        itemPayload.productName = it.productName.trim();
      }
      if (it.sku && String(it.sku).trim()) {
        itemPayload.sku = String(it.sku).trim();
      } else if (it.itemCode && String(it.itemCode).trim()) {
        itemPayload.sku = String(it.itemCode).trim();
      }
      if (typeof it.isWholesaleApplied === 'boolean') {
        itemPayload.isWholesaleApplied = it.isWholesaleApplied;
      }
      const gross = itemPayload.quantity * itemPayload.unitPrice;
      const resolvedDiscountPercent = it.isWholesaleApplied
        ? 0
        : typeof it.discountPercent === 'number' && !isNaN(it.discountPercent) && it.discountPercent > 0
          ? it.discountPercent
          : Number(it.discountAmount) > 0 && gross > 0
            ? Math.min(100, Math.round((Number(it.discountAmount) / gross) * 10000) / 100)
            : 0;
      if (resolvedDiscountPercent > 0) {
        itemPayload.discountPercent = resolvedDiscountPercent;
      }
      if (it.batch && String(it.batch).trim()) {
        itemPayload.batch = String(it.batch).trim();
      }
      if (it.batchId && UUID_REGEX.test(it.batchId)) {
        itemPayload.batchId = it.batchId;
      }
      const effectiveTaxPercent = proforma.withGst === false ? 0 : Number(it.taxPercent);
      if (!isNaN(effectiveTaxPercent) && effectiveTaxPercent >= 0) {
        itemPayload.taxPercent = effectiveTaxPercent;
      }
      return itemPayload;
    }),
  };

  // On creation, omit temporary client-generated proformaNo so backend sequence assigns official unique number
  if (!isCreate && proforma.proformaNo && proforma.proformaNo.trim()) {
    payload.proformaNo = proforma.proformaNo.trim();
  }
  if (proforma.proformaInvoiceManualNo && String(proforma.proformaInvoiceManualNo).trim()) {
    payload.proformaInvoiceManualNo = String(proforma.proformaInvoiceManualNo).trim();
  }
  if (proforma.referenceNo && proforma.referenceNo.trim()) {
    payload.referenceNo = proforma.referenceNo.trim();
  }
  if (proforma.date) {
    payload.date = proforma.date;
  }
  if (proforma.validUntil) {
    payload.validUntil = proforma.validUntil;
  }
  // Only include customerId if it is a valid UUID
  if (proforma.customerId && UUID_REGEX.test(proforma.customerId)) {
    payload.customerId = proforma.customerId;
  }
  if (proforma.firmId && UUID_REGEX.test(proforma.firmId)) {
    payload.firmId = proforma.firmId;
  }
  if (proforma.customerCompany) {
    payload.customerCompany = proforma.customerCompany.trim();
  }
  if (proforma.customerPhone) {
    payload.customerPhone = proforma.customerPhone.trim();
  }
  if (proforma.customerEmail) {
    payload.customerEmail = proforma.customerEmail.trim();
  }
  if (proforma.billingAddress) {
    payload.billingAddress = proforma.billingAddress.trim();
  }
  if (proforma.shippingAddress) {
    payload.shippingAddress = proforma.shippingAddress.trim();
  }
  if (typeof proforma.withGst === 'boolean') {
    payload.withGst = proforma.withGst;
  }
  if (proforma.gstType) {
    payload.gstType = proforma.gstType;
  }
  if (typeof proforma.roundOff === 'number') {
    payload.roundOff = proforma.roundOff;
  }
  if (proforma.notes && proforma.notes.trim()) {
    payload.notes = proforma.notes.trim();
  }
  if (proforma.terms && proforma.terms.trim()) {
    payload.terms = proforma.terms.trim();
  }
  if (proforma.stateOfSupply && proforma.stateOfSupply.trim()) {
    payload.stateOfSupply = proforma.stateOfSupply.trim();
  }
  if (proforma.attachedImageName && proforma.attachedImageName.trim()) {
    payload.attachedImageName = proforma.attachedImageName.trim();
  }
  if (proforma.attachedDocName && proforma.attachedDocName.trim()) {
    payload.attachedDocName = proforma.attachedDocName.trim();
  }

  return payload;
};

// =========================================================================
// RTK Query Injected Endpoints for Commerce Proforma Invoice
// =========================================================================

export const commerceProformaEndpoints = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getCommerceProformaInvoices: builder.query<ProformaListResponse, ProformaFilterParams | void>({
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
          if (params.status && params.status !== 'ALL' && params.status !== 'All') {
            queryParams.status = params.status;
          }
          if (params.customerId && UUID_REGEX.test(params.customerId)) {
            queryParams.customerId = params.customerId;
          }
          if (params.branchId && UUID_REGEX.test(params.branchId)) {
            queryParams.branchId = params.branchId;
          }
          if (params.from) queryParams.from = params.from;
          if (params.to) queryParams.to = params.to;
          if (params.period && params.period !== 'all' && params.period !== 'All Time') {
            queryParams.period = params.period;
          }
        }
        return {
          url: '/commerce/proformas',
          params: Object.keys(queryParams).length > 0 ? queryParams : undefined,
        };
      },
      providesTags: (result) =>
        result?.data
          ? [
              ...result.data.map(({ id }) => ({ type: 'ProformaInvoice' as const, id })),
              { type: 'ProformaInvoice', id: 'LIST' },
            ]
          : [{ type: 'ProformaInvoice', id: 'LIST' }],
    }),

    getCommerceProformaInvoiceById: builder.query<ProformaSingleResponse, string>({
      query: (id) => `/commerce/proformas/${id}`,
      providesTags: (_result, _error, id) => [{ type: 'ProformaInvoice', id }],
    }),

    createCommerceProformaInvoice: builder.mutation<ProformaSingleResponse, CreateProformaPayload>({
      query: (payload) => {
        const body = { ...payload };
        // Omit client-generated proformaNo on creation to prevent 409 DUPLICATE_DOCUMENT_NO from backend sequence
        delete body.proformaNo;
        return {
          url: '/commerce/proformas',
          method: 'POST',
          body,
        };
      },
      invalidatesTags: [{ type: 'ProformaInvoice', id: 'LIST' }, 'Dashboard'],
    }),

    updateCommerceProformaInvoice: builder.mutation<
      ProformaSingleResponse,
      { id: string; payload: UpdateProformaPayload }
    >({
      query: ({ id, payload }) => ({
        url: `/commerce/proformas/${id}`,
        method: 'PUT',
        body: payload,
      }),
      invalidatesTags: (_result, _error, { id }) => [
        { type: 'ProformaInvoice', id },
        { type: 'ProformaInvoice', id: 'LIST' },
        'Dashboard',
      ],
    }),

    patchCommerceProformaInvoice: builder.mutation<
      ProformaSingleResponse,
      { id: string; payload: PatchProformaPayload }
    >({
      query: ({ id, payload }) => ({
        url: `/commerce/proformas/${id}`,
        method: 'PATCH',
        body: payload,
      }),
      invalidatesTags: (_result, _error, { id }) => [
        { type: 'ProformaInvoice', id },
        { type: 'ProformaInvoice', id: 'LIST' },
        'Dashboard',
      ],
    }),

    deleteCommerceProformaInvoice: builder.mutation<ProformaDeleteResponse, string>({
      query: (id) => ({
        url: `/commerce/proformas/${id}`,
        method: 'DELETE',
      }),
      invalidatesTags: (_result, _error, id) => [
        { type: 'ProformaInvoice', id },
        { type: 'ProformaInvoice', id: 'LIST' },
        'Dashboard',
      ],
    }),

    updateCommerceProformaStatus: builder.mutation<
      ProformaSingleResponse,
      { id: string; payload: ProformaStatusUpdatePayload }
    >({
      query: ({ id, payload }) => ({
        url: `/commerce/proformas/${id}/status`,
        method: 'PATCH',
        body: payload,
      }),
      invalidatesTags: (_result, _error, { id }) => [
        { type: 'ProformaInvoice', id },
        { type: 'ProformaInvoice', id: 'LIST' },
        'Dashboard',
      ],
    }),

    convertCommerceProformaInvoice: builder.mutation<
      ConvertProformaResponse,
      { id: string; payload: ConvertProformaPayload }
    >({
      query: ({ id, payload }) => ({
        url: `/commerce/proformas/${id}/convert`,
        method: 'POST',
        body: payload,
      }),
      invalidatesTags: (_result, _error, { id }) => [
        { type: 'ProformaInvoice', id },
        { type: 'ProformaInvoice', id: 'LIST' },
        { type: 'SaleOrder', id: 'LIST' },
        { type: 'SalesInvoice', id: 'LIST' },
        'Dashboard',
        'SalesReport',
      ],
    }),
  }),
});

export const {
  useGetCommerceProformaInvoicesQuery,
  useLazyGetCommerceProformaInvoicesQuery,
  useGetCommerceProformaInvoiceByIdQuery,
  useCreateCommerceProformaInvoiceMutation,
  useUpdateCommerceProformaInvoiceMutation,
  usePatchCommerceProformaInvoiceMutation,
  useDeleteCommerceProformaInvoiceMutation,
  useUpdateCommerceProformaStatusMutation,
  useConvertCommerceProformaInvoiceMutation,
} = commerceProformaEndpoints;

// =========================================================================
// Imperative API Client for Direct Service / Modal / Custom hooks
// =========================================================================

export const commerceProformaApi = {
  /**
   * List proforma invoices
   * GET /commerce/proformas
   */
  getProformas: async (params?: ProformaFilterParams): Promise<ProformaListResponse> => {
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
      if (params.status && params.status !== 'ALL' && params.status !== 'All') {
        queryParams.status = params.status;
      }
      if (params.customerId && UUID_REGEX.test(params.customerId)) {
        queryParams.customerId = params.customerId;
      }
      if (params.branchId && UUID_REGEX.test(params.branchId)) {
        queryParams.branchId = params.branchId;
      }
      if (params.from) queryParams.from = params.from;
      if (params.to) queryParams.to = params.to;
      if (params.period && params.period !== 'all' && params.period !== 'All Time') {
        queryParams.period = params.period;
      }
    }

    const response = await baseClient.get<ProformaListResponse>('/commerce/proformas', {
      params: Object.keys(queryParams).length > 0 ? queryParams : undefined,
    });
    return response.data;
  },

  /**
   * Get single proforma invoice with line items
   * GET /commerce/proformas/{id}
   */
  getProformaById: async (id: string): Promise<ProformaSingleResponse> => {
    const response = await baseClient.get<ProformaSingleResponse>(`/commerce/proformas/${id}`);
    return response.data;
  },

  /**
   * Create proforma invoice
   * POST /commerce/proformas
   */
  createProforma: async (payload: CreateProformaPayload): Promise<ProformaSingleResponse> => {
    const cleanPayload = { ...payload };
    // Strictly omit proformaNo on creation so backend sequence assigns official unique document number without 409 DUPLICATE_DOCUMENT_NO
    delete cleanPayload.proformaNo;
    const response = await baseClient.post<ProformaSingleResponse>('/commerce/proformas', cleanPayload);
    return response.data;
  },

  /**
   * Edit proforma invoice (replaces all lines and re-computes totals)
   * PUT /commerce/proformas/{id}
   */
  updateProforma: async (
    id: string,
    payload: UpdateProformaPayload
  ): Promise<ProformaSingleResponse> => {
    const response = await baseClient.put<ProformaSingleResponse>(
      `/commerce/proformas/${id}`,
      payload
    );
    return response.data;
  },

  /**
   * Partially update proforma invoice
   * PATCH /commerce/proformas/{id}
   */
  patchProforma: async (
    id: string,
    payload: PatchProformaPayload
  ): Promise<ProformaSingleResponse> => {
    const response = await baseClient.patch<ProformaSingleResponse>(
      `/commerce/proformas/${id}`,
      payload
    );
    return response.data;
  },

  /**
   * Delete / cancel proforma invoice (soft-deletes and marks Cancelled)
   * DELETE /commerce/proformas/{id}
   */
  deleteProforma: async (id: string): Promise<ProformaDeleteResponse> => {
    const response = await baseClient.delete<ProformaDeleteResponse>(`/commerce/proformas/${id}`);
    return response.data;
  },

  /**
   * Update proforma invoice status
   * PATCH /commerce/proformas/{id}/status
   */
  updateStatus: async (
    id: string,
    statusOrPayload: 'Open' | 'Converted' | 'Cancelled' | 'Expired' | string | ProformaStatusUpdatePayload
  ): Promise<ProformaSingleResponse> => {
    const payload =
      typeof statusOrPayload === 'string' ? { status: statusOrPayload } : statusOrPayload;
    const response = await baseClient.patch<ProformaSingleResponse>(
      `/commerce/proformas/${id}/status`,
      payload
    );
    return response.data;
  },

  /**
   * Convert proforma invoice to Invoice
   * POST /commerce/proformas/{id}/convert
   */
  convertProforma: async (
    id: string,
    payload: ConvertProformaPayload
  ): Promise<ConvertProformaResponse> => {
    const response = await baseClient.post<ConvertProformaResponse>(
      `/commerce/proformas/${id}/convert`,
      payload
    );
    return response.data;
  },
};
