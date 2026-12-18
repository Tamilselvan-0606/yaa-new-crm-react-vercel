import { resolveGrossSubtotal } from "../../utils/financialCalculations";
import { withCalculatedLine, readCalculatedTotals, readDocumentExtras } from "../../utils/apiCalculatedValues";
import { baseClient, baseApi } from "../baseApi";
import { extractDocumentFirmFields } from "./firmApi";
import {
  QuotationStatus,
  SaleProductItem,
  SaleQuotation,
} from "../../store/useSalesManagementStore";
import {
  ApiQuotation,
  ApiQuotationItem,
  QuotationFilterParams,
  QuotationListResponse,
  QuotationSingleResponse,
  QuotationDeleteResponse,
  ConvertQuotationResponse,
  CreateQuotationItemPayload,
  CreateQuotationPayload,
  UpdateQuotationPayload,
  PatchQuotationPayload,
  QuotationStatusUpdatePayload,
  ConvertQuotationPayload,
} from "./quotationTypes";

export * from "./quotationTypes";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/**
 * Mapper: ApiQuotationItem -> SaleProductItem (with extended fields)
 */
export const mapApiQuotationItemToSaleProductItem = (
  it: ApiQuotationItem,
  idx: number = 0,
  parentWithGst: boolean = true,
): SaleProductItem & {
  unit?: string;
  discountAmount?: number;
  taxAmount?: number;
  category?: string;
  itemCode?: string;
  hsnCode?: string;
  description?: string;
} => {
  const qty = Number(it.quantity) || 0;
  const rate = Number(it.unitPrice) || 0;
  const discPct = Number(it.discountPercent) || 0;
  const discAmt = Number(it.discountAmount ?? (qty * rate * discPct) / 100);
  const taxable = Math.max(0, qty * rate - discAmt);
  const rawTaxRate = Number(it.taxPercent) || 0;
  const rawTaxAmt = Number(it.taxAmount ?? (taxable * rawTaxRate) / 100);
  const lineTotal = Number(it.totalAmount ?? it.total ?? taxable + rawTaxAmt);
  // An item only carries tax if parent has GST active and actual tax was charged
  const hasTaxCharged =
    parentWithGst &&
    (rawTaxAmt > 0 || (rawTaxRate > 0 && Math.abs(lineTotal - taxable) > 0.01));
  const taxRate = hasTaxCharged ? rawTaxRate : 0;
  const taxAmt = hasTaxCharged ? rawTaxAmt : 0;

  return withCalculatedLine({
    id: it.id || `item_${idx}_${Date.now()}`,
    productId: it.productId || "",
    productName: it.productName || "Unnamed Item",
    sku: it.sku || undefined,
    batch: it.batch || undefined,
    batchId: it.batchId || undefined,
    quantity: qty,
    unitPrice: rate,
    discountPercent: discPct,
    taxPercent: taxRate,
    isWholesaleApplied: Boolean(it.isWholesaleApplied),
    total: lineTotal,
    unit: it.unit || "PCS",
    discountAmount: discAmt,
    taxAmount: taxAmt,
    category: it.category || "",
    itemCode: it.itemCode || it.sku || "",
    hsnCode: it.hsnCode || "",
    description: it.description || "",
  }, it);
};

/**
 * Mapper: ApiQuotation -> SaleQuotation
 */
export const mapApiQuotationToSaleQuotation = (
  apiQ: ApiQuotation,
): SaleQuotation => {
  const rawDate = apiQ.date || apiQ.quotationDate || new Date().toISOString();
  const dateFormatted = rawDate.includes("T") ? rawDate.split("T")[0] : rawDate;
  const validUntilFormatted = apiQ.validUntil?.includes("T")
    ? apiQ.validUntil.split("T")[0]
    : apiQ.validUntil || "";

  const calc = readCalculatedTotals(apiQ);
  const totalTax = Number(calc.totalTax ?? 0);
  const totalAmount = Number(apiQ.amount ?? apiQ.grandTotal ?? 0);
  const balance = Number(calc.balance ?? totalAmount);
  const parentWithGst = apiQ.withGst !== false && totalTax > 0;

  const mappedItems: SaleProductItem[] = Array.isArray(apiQ.items)
    ? apiQ.items.map((it, idx) =>
        mapApiQuotationItemToSaleProductItem(it, idx, parentWithGst),
      )
    : [];

  const subtotal = resolveGrossSubtotal(mappedItems, Number(apiQ.subtotal ?? apiQ.subTotal ?? 0));
  const totalDiscount = Number(
    apiQ.totalDiscount ?? apiQ.discount ?? apiQ.discountAmount ?? apiQ.overallDiscount ?? 0,
  );

  return {
    id: apiQ.id,
    quotationNo: apiQ.quotationNo || "",
    estimateManualNo: apiQ.estimateManualNo || "",
    referenceNo: apiQ.referenceNo || "",
    date: dateFormatted,
    validUntil: validUntilFormatted,
    customerId: apiQ.customerId || apiQ.customer?.id || "",
    customerCode:
      apiQ.customer?.customerCode || (apiQ as any).customerCode || "",
    partyName: apiQ.partyName || apiQ.customer?.name || "",
    customerCompany:
      apiQ.customerCompany || apiQ.customer?.company || undefined,
    customerPhone:
      apiQ.customerPhone ||
      apiQ.customer?.phone ||
      (apiQ.customer as any)?.customerPhone ||
      undefined,
    customerEmail: apiQ.customerEmail || apiQ.customer?.email || undefined,
    billingAddress: apiQ.billingAddress || "",
    shippingAddress: apiQ.shippingAddress || apiQ.billingAddress || "",
    items: mappedItems,
    subtotal,
    withGst: apiQ.withGst ?? true,
    gstType: (apiQ.gstType as any) || "intra_state",
    cgst: Number(apiQ.cgst ?? 0),
    sgst: Number(apiQ.sgst ?? 0),
    igst: Number(apiQ.igst ?? 0),
    discount: totalDiscount,
    taxAmount: totalTax,
    roundOff: Number(apiQ.roundOff ?? 0),
    ...readDocumentExtras(apiQ),
    amount: totalAmount,
    balance: balance,
    status: (apiQ.status as QuotationStatus) || "Open",
    convertedToType: (apiQ.convertedToType as any) || null,
    convertedToId: apiQ.convertedToId || null,
    convertedToInvoiceNo: apiQ.convertedToInvoiceNo || null,
    convertedAt:
      (apiQ as any).convertedAt ||
      (apiQ.convertedToInvoiceNo || apiQ.convertedToId ? apiQ.updatedAt : null),
    stateOfSupply: apiQ.stateOfSupply || "",
    notes: apiQ.notes || "",
    terms: apiQ.terms || "",
    ...extractDocumentFirmFields(apiQ),
    createdAt: apiQ.createdAt || new Date().toISOString(),
    updatedAt: apiQ.updatedAt || new Date().toISOString(),
  };
};

/**
 * Mapper: SaleQuotation -> CreateQuotationPayload
 */
export const mapSaleQuotationToPayload = (
  quotation: Partial<SaleQuotation> & {
    items: any[];
    partyName: string;
    stateOfSupply?: string;
  },
  isCreate: boolean = false,
): CreateQuotationPayload => {
  const payload: CreateQuotationPayload = {
    partyName: quotation.partyName.trim(),
    items: (quotation.items || []).map((it: any) => {
      const item: CreateQuotationItemPayload = {
        productId:
          it.productId && UUID_REGEX.test(it.productId)
            ? it.productId
            : it.productId || "",
        productName: it.productName?.trim() || "Item",
        quantity: Math.max(1, Number(it.quantity) || 1),
        unitPrice: Math.max(0, Number(it.unitPrice) || 0),
      };
      if (it.productId && String(it.productId).trim()) {
        item.productId = it.productId;
      }
      if (it.sku && String(it.sku).trim()) {
        item.sku = String(it.sku).trim();
      } else if (it.itemCode && String(it.itemCode).trim()) {
        item.sku = String(it.itemCode).trim();
      }
      if (it.batch && String(it.batch).trim()) {
        item.batch = String(it.batch).trim();
      }
      if (it.batchId && UUID_REGEX.test(it.batchId)) {
        item.batchId = it.batchId;
      }
      if (typeof it.isWholesaleApplied === "boolean") {
        item.isWholesaleApplied = it.isWholesaleApplied;
      }
      const gross = item.quantity * item.unitPrice;
      const resolvedDiscountPercent = it.isWholesaleApplied
        ? 0
        : typeof it.discountPercent === "number" &&
            !isNaN(it.discountPercent) &&
            it.discountPercent > 0
          ? Number(it.discountPercent)
          : Number(it.discountAmount) > 0 && gross > 0
            ? Math.min(100, Math.round((Number(it.discountAmount) / gross) * 10000) / 100)
            : 0;
      if (resolvedDiscountPercent > 0) {
        item.discountPercent = resolvedDiscountPercent;
      }
      const effectiveTaxPercent =
        quotation.withGst === false ? 0 : Number(it.taxPercent);
      if (!isNaN(effectiveTaxPercent) && effectiveTaxPercent >= 0) {
        item.taxPercent = effectiveTaxPercent;
      }
      // Strictly omit 'unit' or any unrecognized fields
      return item;
    }),
  };

  // On creation, omit temporary client-generated quotationNo so backend sequence assigns official unique number
  if (!isCreate && quotation.quotationNo && quotation.quotationNo.trim()) {
    payload.quotationNo = quotation.quotationNo.trim();
  }
  if (
    quotation.estimateManualNo &&
    String(quotation.estimateManualNo).trim()
  ) {
    payload.estimateManualNo = String(quotation.estimateManualNo).trim();
  }
  // Server generates referenceNo on create; only pass on update
  if (
    !isCreate &&
    quotation.referenceNo &&
    String(quotation.referenceNo).trim()
  ) {
    payload.referenceNo = String(quotation.referenceNo).trim();
  }
  if (quotation.date && quotation.date.trim()) {
    payload.date = quotation.date.trim();
  }
  if (quotation.validUntil && quotation.validUntil.trim()) {
    payload.validUntil = quotation.validUntil.trim();
  }
  // Only include customerId if it is a valid UUID
  if (quotation.customerId && UUID_REGEX.test(quotation.customerId)) {
    payload.customerId = quotation.customerId;
  }
  if (quotation.firmId && UUID_REGEX.test(quotation.firmId)) {
    payload.firmId = quotation.firmId;
  }
  if (quotation.customerCompany && quotation.customerCompany.trim()) {
    payload.customerCompany = quotation.customerCompany.trim();
  }
  if (quotation.customerPhone && quotation.customerPhone.trim()) {
    payload.customerPhone = quotation.customerPhone.trim();
  }
  if (quotation.customerEmail && quotation.customerEmail.trim()) {
    payload.customerEmail = quotation.customerEmail.trim();
  }
  if (quotation.billingAddress && quotation.billingAddress.trim()) {
    payload.billingAddress = quotation.billingAddress.trim();
  }
  if (quotation.shippingAddress && quotation.shippingAddress.trim()) {
    payload.shippingAddress = quotation.shippingAddress.trim();
  }
  if (typeof quotation.withGst === "boolean") {
    payload.withGst = quotation.withGst;
  }
  if (quotation.gstType) {
    payload.gstType = quotation.gstType;
  }
  if (quotation.notes && quotation.notes.trim()) {
    payload.notes = quotation.notes.trim();
  }
  if (quotation.terms && quotation.terms.trim()) {
    payload.terms = quotation.terms.trim();
  }
  if (quotation.stateOfSupply && quotation.stateOfSupply.trim()) {
    payload.stateOfSupply = quotation.stateOfSupply.trim();
  }
  if (typeof quotation.roundOff === "number" && !isNaN(quotation.roundOff)) {
    payload.roundOff = Number(quotation.roundOff.toFixed(2));
  }

  return payload;
};

/**
 * Sanitizes quotation payload for POST / PUT / PATCH
 * Strictly adheres to backend schema by stripping 'unit' and any unrecognized line item keys
 */
export const sanitizeCommerceQuotationPayload = <
  T extends Partial<CreateQuotationPayload> | Partial<UpdateQuotationPayload>,
>(
  payload: T,
): T => {
  const sanitized = { ...payload } as any;

  if (Array.isArray(sanitized.items)) {
    sanitized.items = sanitized.items.map((it: any) => {
      const cleanItem: CreateQuotationItemPayload = {
        productId: it.productId || "",
        productName: it.productName || "Item",
        quantity: Math.max(1, Number(it.quantity) || 1),
        unitPrice: Math.max(0, Number(it.unitPrice) || 0),
      };
      if (it.sku && String(it.sku).trim()) {
        cleanItem.sku = String(it.sku).trim();
      } else if (it.itemCode && String(it.itemCode).trim()) {
        cleanItem.sku = String(it.itemCode).trim();
      }
      if (it.batch && String(it.batch).trim()) {
        cleanItem.batch = String(it.batch).trim();
      }
      if (it.batchId && UUID_REGEX.test(it.batchId)) {
        cleanItem.batchId = it.batchId;
      }
      if (
        typeof it.discountPercent === "number" &&
        !isNaN(it.discountPercent) &&
        it.discountPercent > 0
      ) {
        cleanItem.discountPercent = Number(it.discountPercent);
      }
      if (
        typeof it.taxPercent === "number" &&
        !isNaN(it.taxPercent) &&
        it.taxPercent >= 0
      ) {
        cleanItem.taxPercent = Number(it.taxPercent);
      }
      // Explicitly delete 'unit' if present in incoming raw item object
      delete (cleanItem as any).unit;
      return cleanItem;
    });
  }

  // Validate customerId format if provided
  if (sanitized.customerId && !UUID_REGEX.test(sanitized.customerId)) {
    delete sanitized.customerId;
  }

  return sanitized as T;
};

// =========================================================================
// RTK Query Injected Endpoints for Commerce Quotation
// =========================================================================

export const quotationEndpoints = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getCommerceQuotations: builder.query<
      QuotationListResponse,
      QuotationFilterParams | void
    >({
      query: (params) => {
        const queryParams: Record<string, any> = {};
        if (params) {
          if (typeof params.page_no === "number")
            queryParams.page_no = params.page_no;
          if (typeof params.page_size === "number")
            queryParams.page_size = params.page_size;
          if (typeof params.pagination_required !== "undefined") {
            queryParams.pagination_required = String(
              params.pagination_required,
            );
          }
          if (params.search && params.search.trim()) {
            queryParams.search = params.search.trim();
          }
          if (params.sortOrder) queryParams.sortOrder = params.sortOrder;
          if (
            params.status &&
            params.status !== "ALL" &&
            params.status !== "All"
          ) {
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
          if (
            params.period &&
            params.period !== "all" &&
            params.period !== "All Time"
          ) {
            queryParams.period = params.period;
          }
        }
        return {
          url: "/commerce/quotations",
          params: Object.keys(queryParams).length > 0 ? queryParams : undefined,
        };
      },
      providesTags: (result) =>
        result?.data
          ? [
              ...result.data.map(({ id }) => ({
                type: "Estimation" as const,
                id,
              })),
              { type: "Estimation", id: "LIST" },
            ]
          : [{ type: "Estimation", id: "LIST" }],
    }),

    getCommerceQuotationById: builder.query<QuotationSingleResponse, string>({
      query: (id) => `/commerce/quotations/${id}`,
      providesTags: (_result, _error, id) => [{ type: "Estimation", id }],
    }),

    createCommerceQuotation: builder.mutation<
      QuotationSingleResponse,
      CreateQuotationPayload
    >({
      query: (payload) => ({
        url: "/commerce/quotations",
        method: "POST",
        body: sanitizeCommerceQuotationPayload(payload),
      }),
      invalidatesTags: [{ type: "Estimation", id: "LIST" }, "Dashboard"],
    }),

    updateCommerceQuotation: builder.mutation<
      QuotationSingleResponse,
      { id: string; payload: UpdateQuotationPayload }
    >({
      query: ({ id, payload }) => ({
        url: `/commerce/quotations/${id}`,
        method: "PUT",
        body: sanitizeCommerceQuotationPayload(payload),
      }),
      invalidatesTags: (_result, _error, { id }) => [
        { type: "Estimation", id },
        { type: "Estimation", id: "LIST" },
        "Dashboard",
      ],
    }),

    patchCommerceQuotation: builder.mutation<
      QuotationSingleResponse,
      { id: string; payload: PatchQuotationPayload }
    >({
      query: ({ id, payload }) => ({
        url: `/commerce/quotations/${id}`,
        method: "PATCH",
        body: sanitizeCommerceQuotationPayload(payload),
      }),
      invalidatesTags: (_result, _error, { id }) => [
        { type: "Estimation", id },
        { type: "Estimation", id: "LIST" },
        "Dashboard",
      ],
    }),

    deleteCommerceQuotation: builder.mutation<QuotationDeleteResponse, string>({
      query: (id) => ({
        url: `/commerce/quotations/${id}`,
        method: "DELETE",
      }),
      invalidatesTags: [{ type: "Estimation", id: "LIST" }, "Dashboard"],
    }),

    updateCommerceQuotationStatus: builder.mutation<
      QuotationSingleResponse,
      { id: string; status: string }
    >({
      query: ({ id, status }) => ({
        url: `/commerce/quotations/${id}/status`,
        method: "PATCH",
        body: { status },
      }),
      invalidatesTags: (_result, _error, { id }) => [
        { type: "Estimation", id },
        { type: "Estimation", id: "LIST" },
        "Dashboard",
      ],
    }),

    convertCommerceQuotation: builder.mutation<
      ConvertQuotationResponse,
      { id: string; payload: ConvertQuotationPayload }
    >({
      query: ({ id, payload }) => ({
        url: `/commerce/quotations/${id}/convert`,
        method: "POST",
        body: payload,
      }),
      invalidatesTags: (_result, _error, { id }) => [
        { type: "Estimation", id },
        { type: "Estimation", id: "LIST" },
        { type: "ProformaInvoice", id: "LIST" },
        { type: "SaleOrder", id: "LIST" },
        { type: "SalesInvoice", id: "LIST" },
        "Dashboard",
        "SalesReport",
      ],
    }),
  }),
  overrideExisting: false,
});

export const {
  useGetCommerceQuotationsQuery,
  useGetCommerceQuotationByIdQuery,
  useCreateCommerceQuotationMutation,
  useUpdateCommerceQuotationMutation,
  usePatchCommerceQuotationMutation,
  useDeleteCommerceQuotationMutation,
  useUpdateCommerceQuotationStatusMutation,
  useConvertCommerceQuotationMutation,
} = quotationEndpoints;

/**
 * Commerce Quotations API Service
 */
export const quotationApi = {
  /**
   * List quotations
   * GET /commerce/quotations
   */
  getQuotations: async (
    params?: QuotationFilterParams,
  ): Promise<QuotationListResponse> => {
    const queryParams: Record<string, any> = {};

    if (params) {
      if (typeof params.page_no === "number")
        queryParams.page_no = params.page_no;
      if (typeof params.page_size === "number")
        queryParams.page_size = params.page_size;
      if (typeof params.pagination_required !== "undefined") {
        queryParams.pagination_required = String(params.pagination_required);
      }
      if (params.search && params.search.trim()) {
        queryParams.search = params.search.trim();
      }
      if (params.sortOrder) queryParams.sortOrder = params.sortOrder;
      if (params.status && params.status !== "ALL" && params.status !== "All") {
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
      if (
        params.period &&
        params.period !== "all" &&
        params.period !== "All Time"
      ) {
        queryParams.period = params.period;
      }
    }

    const response = await baseClient.get<QuotationListResponse>(
      "/commerce/quotations",
      {
        params: Object.keys(queryParams).length > 0 ? queryParams : undefined,
      },
    );
    return response.data;
  },

  /**
   * Get single quotation with line items
   * GET /commerce/quotations/{id}
   */
  getQuotationById: async (id: string): Promise<QuotationSingleResponse> => {
    const response = await baseClient.get<QuotationSingleResponse>(
      `/commerce/quotations/${id}`,
    );
    return response.data;
  },

  /**
   * Create quotation
   * POST /commerce/quotations
   */
  createQuotation: async (
    payload: CreateQuotationPayload,
  ): Promise<QuotationSingleResponse> => {
    const cleanPayload = sanitizeCommerceQuotationPayload(payload);
    delete (cleanPayload as any).quotationNo;
    const response = await baseClient.post<QuotationSingleResponse>(
      "/commerce/quotations",
      cleanPayload,
    );
    return response.data;
  },

  /**
   * Edit quotation (replaces all lines and re-computes totals)
   * PUT /commerce/quotations/{id}
   */
  updateQuotation: async (
    id: string,
    payload: UpdateQuotationPayload,
  ): Promise<QuotationSingleResponse> => {
    const cleanPayload = sanitizeCommerceQuotationPayload(payload);
    const response = await baseClient.put<QuotationSingleResponse>(
      `/commerce/quotations/${id}`,
      cleanPayload,
    );
    return response.data;
  },

  /**
   * Partially update quotation
   * PATCH /commerce/quotations/{id}
   */
  patchQuotation: async (
    id: string,
    payload: PatchQuotationPayload,
  ): Promise<QuotationSingleResponse> => {
    const cleanPayload = sanitizeCommerceQuotationPayload(payload);
    const response = await baseClient.patch<QuotationSingleResponse>(
      `/commerce/quotations/${id}`,
      cleanPayload,
    );
    return response.data;
  },

  /**
   * Delete / cancel quotation (soft deletes and marks Cancelled)
   * DELETE /commerce/quotations/{id}
   */
  deleteQuotation: async (id: string): Promise<QuotationDeleteResponse> => {
    const response = await baseClient.delete<QuotationDeleteResponse>(
      `/commerce/quotations/${id}`,
    );
    return response.data;
  },

  updateStatus: async (
    id: string,
    statusOrPayload:
      | "Open"
      | "Converted"
      | "Cancelled"
      | "Expired"
      | string
      | QuotationStatusUpdatePayload,
  ): Promise<QuotationSingleResponse> => {
    const payload =
      typeof statusOrPayload === "string"
        ? { status: statusOrPayload }
        : statusOrPayload;
    const response = await baseClient.patch<QuotationSingleResponse>(
      `/commerce/quotations/${id}/status`,
      payload,
    );
    return response.data;
  },

  /**
   * Convert quotation to Invoice / Order / Proforma
   * POST /commerce/quotations/{id}/convert
   */
  convertQuotation: async (
    id: string,
    payload: ConvertQuotationPayload,
  ): Promise<ConvertQuotationResponse> => {
    const response = await baseClient.post<ConvertQuotationResponse>(
      `/commerce/quotations/${id}/convert`,
      payload,
    );
    return response.data;
  },
};
