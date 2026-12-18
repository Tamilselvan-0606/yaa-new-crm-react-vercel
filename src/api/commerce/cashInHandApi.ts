import { baseClient, baseApi } from '../baseApi';

export type CashAdjustmentType =
  | 'Add Cash'
  | 'Reduce Cash'
  | 'Deposit to Bank'
  | 'Withdraw from Bank';

export interface CashLedgerSummary {
  currentCashBalance: number;
  totalInflow: number;
  totalOutflow: number;
}

export interface ApiCashLedgerItem {
  id: string;
  source: string;
  sourceRecordId?: string | null;
  type: string;
  flow: 'Inflow' | 'Outflow';
  amount: number;
  date: string;
  documentNo?: string | null;
  name?: string | null;
  paymentMode?: string | null;
  note?: string | null;
  bankAccountId?: string | null;
  bankName?: string | null;
  isAdjustment?: boolean;
  reversalOfId?: string | null;
  reversedById?: string | null;
  isReversed?: boolean;
  createdAt?: string;
}

export interface CashLedgerFilterParams {
  from?: string;
  to?: string;
  type?: string;
  search?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface CashLedgerResponseData {
  summary: CashLedgerSummary;
  transactions: ApiCashLedgerItem[];
}

export interface ApiCashAdjustment {
  id: string;
  organizationId?: string;
  date: string;
  type: CashAdjustmentType;
  amount: number;
  bankAccountId?: string | null;
  bankName?: string | null;
  note?: string | null;
  reversalOfId?: string | null;
  reversedById?: string | null;
  isReversed?: boolean;
  createdBy?: string | null;
  createdAt: string;
  updatedAt?: string;
}

export interface CreateCashAdjustmentPayload {
  date?: string;
  type: CashAdjustmentType;
  amount: number;
  bankAccountId?: string | null;
  note?: string;
}

export interface UpdateCashAdjustmentPayload {
  date?: string;
  type?: CashAdjustmentType;
  amount?: number;
  bankAccountId?: string | null;
  note?: string;
}

export interface ReverseCashAdjustmentPayload {
  reason?: string;
  reversalDate?: string;
}

export interface CashAdjustmentReversalResult {
  originalEntry: ApiCashAdjustment;
  reversalEntry: ApiCashAdjustment;
  summary?: CashLedgerSummary;
}

interface ApiEnvelope<T> {
  success: boolean;
  statusCode: number;
  message: string;
  data: T;
}

const CASH_BASE = '/commerce/cash-in-hand';
const BASE = `${CASH_BASE}/adjustments`;

const buildFilterParams = (params: CashLedgerFilterParams = {}) => {
  const query: Record<string, string> = {};
  if (params.from) query.from = params.from;
  if (params.to) query.to = params.to;
  if (params.type && params.type !== 'All') query.type = params.type;
  if (params.search && params.search.trim()) query.search = params.search.trim();
  if (params.sortOrder) query.sortOrder = params.sortOrder;
  return query;
};

export const cashInHandApi = {
  getLedger: async (
    params: CashLedgerFilterParams = {},
  ): Promise<ApiEnvelope<CashLedgerResponseData>> => {
    const query = buildFilterParams(params);
    const res = await baseClient.get<ApiEnvelope<CashLedgerResponseData>>(
      `${CASH_BASE}/ledger`,
      { params: query },
    );
    return res.data;
  },

  listAdjustments: async (
    params: CashLedgerFilterParams = {},
  ): Promise<ApiEnvelope<ApiCashAdjustment[]>> => {
    const query = buildFilterParams(params);
    const res = await baseClient.get<ApiEnvelope<ApiCashAdjustment[]>>(BASE, {
      params: query,
    });
    return res.data;
  },

  createAdjustment: async (
    payload: CreateCashAdjustmentPayload,
  ): Promise<ApiEnvelope<ApiCashAdjustment>> => {
    const res = await baseClient.post<ApiEnvelope<ApiCashAdjustment>>(BASE, payload);
    return res.data;
  },

  updateAdjustment: async (
    id: string,
    payload: UpdateCashAdjustmentPayload,
  ): Promise<ApiEnvelope<ApiCashAdjustment>> => {
    const res = await baseClient.put<ApiEnvelope<ApiCashAdjustment>>(
      `${BASE}/${id}`,
      payload,
    );
    return res.data;
  },

  reverseAdjustment: async (
    id: string,
    payload: ReverseCashAdjustmentPayload = {},
  ): Promise<ApiEnvelope<CashAdjustmentReversalResult>> => {
    const res = await baseClient.post<ApiEnvelope<CashAdjustmentReversalResult>>(
      `${BASE}/${id}/reverse`,
      payload,
    );
    return res.data;
  },
};

export const cashInHandEndpoints = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getCommerceCashInHandLedger: builder.query<
      ApiEnvelope<CashLedgerResponseData>,
      CashLedgerFilterParams | void
    >({
      query: (params) => ({
        url: `${CASH_BASE}/ledger`,
        params: buildFilterParams(params || {}),
      }),
      providesTags: [{ type: 'CashInHand', id: 'LIST' }],
    }),

    getCommerceCashAdjustments: builder.query<
      ApiEnvelope<ApiCashAdjustment[]>,
      CashLedgerFilterParams | void
    >({
      query: (params) => ({
        url: BASE,
        params: buildFilterParams(params || {}),
      }),
      providesTags: (result) =>
        result?.data && Array.isArray(result.data)
          ? [
              ...result.data.map(({ id }) => ({ type: 'CashInHand' as const, id })),
              { type: 'CashInHand', id: 'LIST' },
            ]
          : [{ type: 'CashInHand', id: 'LIST' }],
    }),

    createCommerceCashAdjustment: builder.mutation<
      ApiEnvelope<ApiCashAdjustment>,
      CreateCashAdjustmentPayload
    >({
      query: (payload) => ({ url: BASE, method: 'POST', body: payload }),
      invalidatesTags: [
        { type: 'CashInHand', id: 'LIST' },
        { type: 'BankAccount', id: 'LIST' },
        'Dashboard',
        'SalesReport',
      ],
    }),

    updateCommerceCashAdjustment: builder.mutation<
      ApiEnvelope<ApiCashAdjustment>,
      { id: string; payload: UpdateCashAdjustmentPayload }
    >({
      query: ({ id, payload }) => ({ url: `${BASE}/${id}`, method: 'PUT', body: payload }),
      invalidatesTags: (_result, _error, { id }) => [
        { type: 'CashInHand', id },
        { type: 'CashInHand', id: 'LIST' },
        { type: 'BankAccount', id: 'LIST' },
        'Dashboard',
        'SalesReport',
      ],
    }),

    reverseCommerceCashAdjustment: builder.mutation<
      ApiEnvelope<CashAdjustmentReversalResult>,
      { id: string; payload?: ReverseCashAdjustmentPayload }
    >({
      query: ({ id, payload }) => ({
        url: `${BASE}/${id}/reverse`,
        method: 'POST',
        body: payload || {},
      }),
      invalidatesTags: (_result, _error, { id }) => [
        { type: 'CashInHand', id },
        { type: 'CashInHand', id: 'LIST' },
        { type: 'BankAccount', id: 'LIST' },
        'Dashboard',
        'SalesReport',
      ],
    }),
  }),
  overrideExisting: false,
});

export const {
  useGetCommerceCashInHandLedgerQuery,
  useGetCommerceCashAdjustmentsQuery,
  useCreateCommerceCashAdjustmentMutation,
  useUpdateCommerceCashAdjustmentMutation,
  useReverseCommerceCashAdjustmentMutation,
} = cashInHandEndpoints;

export const isCashReversalEndpointUnsupported = (err: unknown): boolean => {
  const status = (err as { response?: { status?: number } })?.response?.status;
  return status === 404 || status === 405 || status === 501;
};

export interface CashAdjustmentFormValues {
  date: string;
  type: CashAdjustmentType;
  amount: string;
  bankAccountId: string;
  note: string;
}

/**
 * Builds a clean Cash In-Hand adjustment payload containing strictly the
 * values entered/selected by the user (no empty notes or unentered bankAccountId: null).
 */
export const buildCashAdjustmentPayload = (
  form: CashAdjustmentFormValues,
  options: {
    previousBankAccountId?: string | null;
    isEdit?: boolean;
  } = {},
): CreateCashAdjustmentPayload | UpdateCashAdjustmentPayload => {
  const needsBank =
    form.type === 'Deposit to Bank' || form.type === 'Withdraw from Bank';
  const payload: Record<string, any> = {
    type: form.type,
    amount: Number(form.amount),
  };

  const dateVal = form.date.trim();
  if (dateVal) {
    payload.date = dateVal;
  }

  if (needsBank) {
    const bankId = form.bankAccountId.trim();
    if (bankId) {
      payload.bankAccountId = bankId;
    }
  } else if (options.isEdit && options.previousBankAccountId) {
    payload.bankAccountId = null;
  }

  const noteVal = form.note.trim();
  if (noteVal) {
    payload.note = noteVal;
  }

  return payload as CreateCashAdjustmentPayload;
};
