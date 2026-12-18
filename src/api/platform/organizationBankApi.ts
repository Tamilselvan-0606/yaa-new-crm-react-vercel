import { baseClient, baseApi } from '../baseApi';

// Route group for the organization-banks endpoints (the API docs list them as /organization-banks;
// the server returns 404 for the bare path, so they are served under the platform group).
const BASE = '/platform/organization-banks';

export interface OrganizationBankItem {
  id: string;
  bankName: string;
  accountHolderName?: string | null;
  accountDisplayName?: string | null;
  accountNumber?: string | null;
  ifscCode?: string | null;
  swiftCode?: string | null;
  ifscOrSwift?: string | null;
  accountType?: string | null;
  branchName?: string | null;
  upiId?: string | null;
  openingBalance?: number;
  asOfDate?: string | null;
  printBankDetailsOnInvoices?: boolean;
  isDefault?: boolean;
  status?: 'Active' | 'Inactive' | string;
  currentBalance?: number;
  totalInflow?: number;
  totalOutflow?: number;
  organizationId?: string | null;
  subOrganizationId?: string | null;
  branchId?: string | null;
  accountName?: string | null;
  accountHolder?: string | null;
  ifsc?: string | null;
  organization?: { id: string; code: string; name: string } | null;
  organizationName?: string | null;
  subOrganization?: { id: string; code: string; name: string } | null;
  subOrganizationName?: string | null;
  branch?: { id: string; code: string; name: string } | null;
  createdBy?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface OrganizationBankListParams {
  page?: number;
  limit?: number;
  organizationId?: string;
  subOrganizationId?: string;
  branchId?: string;
  search?: string;
  status?: 'Active' | 'Inactive' | 'All';
  isDefault?: boolean;
  accountType?: string;
  sortBy?: 'createdAt' | 'bankName' | 'accountHolderName' | 'accountNumber' | 'isDefault' | 'status';
  sortOrder?: 'asc' | 'desc';
}

export interface CreateOrganizationBankRequest {
  accountDisplayName?: string;
  accountName?: string;
  openingBalance?: number;
  asOfDate?: string | null;
  printBankDetailsOnInvoices?: boolean;
  bankName?: string;
  accountHolderName?: string;
  accountNumber?: string | null;
  ifscCode?: string;
  swiftCode?: string | null;
  accountType?: string;
  branchName?: string;
  upiId?: string;
  isDefault?: boolean;
  status?: 'Active' | 'Inactive';
  organizationId?: string;
  subOrganizationId?: string | null;
  branchId?: string | null;
}

export type UpdateOrganizationBankRequest = Partial<Omit<CreateOrganizationBankRequest, 'organizationId' | 'subOrganizationId'>>;

export interface BankSummaryCards {
  activeBankAccounts: number;
  totalReceiptsIn: number;
  totalBankBalance: number;
}

export interface BankTransactionItem {
  id: string;
  source: string;
  sourceRecordId?: string | null;
  type: string;
  flow: 'Inflow' | 'Outflow';
  amount: number;
  date: string;
  documentNo?: string | null;
  name: string;
  paymentMode?: string | null;
  note?: string | null;
  bankAccountId: string;
  bankName?: string | null;
  isAdjustment?: boolean;
  reversalOfId?: string | null;
  reversedById?: string | null;
  createdAt?: string;
}

export interface BankTransactionSummary {
  openingBalance: number;
  totalInflow: number;
  totalOutflow: number;
  currentBalance: number;
}

export interface BankTransactionFilterParams {
  type?: string;
  search?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface BankDepositWithdrawPayload {
  date?: string;
  amount: number;
  note?: string;
}

export interface BankTransferPayload {
  fromBankId: string;
  toBankId: string;
  date?: string;
  amount: number;
  note?: string;
}

export interface BankAdjustPayload {
  direction: 'in' | 'out';
  date?: string;
  amount: number;
  note?: string;
}

interface PaginationMeta {
  page: number;
  limit: number;
  totalRecords: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

interface Envelope<T, E = Record<string, any>> {
  success: boolean;
  statusCode: number;
  message: string;
  data: T;
  pagination?: PaginationMeta;
  extra?: E;
}

export const organizationBankApi = {
  list: async (
    params: OrganizationBankListParams = {},
  ): Promise<
    Envelope<OrganizationBankItem[], { pagination?: PaginationMeta; summary?: BankSummaryCards }>
  > => {
    const query: Record<string, any> = {};
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') query[k] = v;
    });
    const res = await baseClient.get<
      Envelope<OrganizationBankItem[], { pagination?: PaginationMeta; summary?: BankSummaryCards }>
    >(BASE, { params: query });
    return res.data;
  },

  getById: async (id: string): Promise<Envelope<OrganizationBankItem>> => {
    const res = await baseClient.get<Envelope<OrganizationBankItem>>(`${BASE}/${id}`);
    return res.data;
  },

  create: async (payload: CreateOrganizationBankRequest): Promise<Envelope<OrganizationBankItem>> => {
    const res = await baseClient.post<Envelope<OrganizationBankItem>>(BASE, payload);
    return res.data;
  },

  update: async (id: string, payload: UpdateOrganizationBankRequest): Promise<Envelope<OrganizationBankItem>> => {
    const res = await baseClient.put<Envelope<OrganizationBankItem>>(`${BASE}/${id}`, payload);
    return res.data;
  },

  patch: async (
    id: string,
    payload: { isDefault?: boolean; status?: 'Active' | 'Inactive' },
  ): Promise<Envelope<OrganizationBankItem>> => {
    const res = await baseClient.patch<Envelope<OrganizationBankItem>>(`${BASE}/${id}`, payload);
    return res.data;
  },

  setDefault: async (id: string): Promise<Envelope<OrganizationBankItem>> => {
    const res = await baseClient.patch<Envelope<OrganizationBankItem>>(`${BASE}/${id}/default`);
    return res.data;
  },

  remove: async (id: string): Promise<Envelope<null>> => {
    const res = await baseClient.delete<Envelope<null>>(`${BASE}/${id}`);
    return res.data;
  },

  listTransactions: async (
    id: string,
    params: BankTransactionFilterParams = {},
  ): Promise<Envelope<BankTransactionItem[], { summary?: BankTransactionSummary }>> => {
    const query: Record<string, any> = {};
    if (params.type && params.type !== 'All') query.type = params.type;
    if (params.search && params.search.trim()) query.search = params.search.trim();
    if (params.sortOrder) query.sortOrder = params.sortOrder;
    const res = await baseClient.get<
      Envelope<BankTransactionItem[], { summary?: BankTransactionSummary }>
    >(`${BASE}/${id}/transactions`, { params: query });
    return res.data;
  },

  deposit: async (
    id: string,
    payload: BankDepositWithdrawPayload,
  ): Promise<Envelope<{ transaction: BankTransactionItem; bank: OrganizationBankItem }>> => {
    const res = await baseClient.post<
      Envelope<{ transaction: BankTransactionItem; bank: OrganizationBankItem }>
    >(`${BASE}/${id}/deposit`, payload);
    return res.data;
  },

  withdraw: async (
    id: string,
    payload: BankDepositWithdrawPayload,
  ): Promise<Envelope<{ transaction: BankTransactionItem; bank: OrganizationBankItem }>> => {
    const res = await baseClient.post<
      Envelope<{ transaction: BankTransactionItem; bank: OrganizationBankItem }>
    >(`${BASE}/${id}/withdraw`, payload);
    return res.data;
  },

  transfer: async (
    payload: BankTransferPayload,
  ): Promise<
    Envelope<{
      transaction: BankTransactionItem;
      fromBank: OrganizationBankItem;
      toBank: OrganizationBankItem;
    }>
  > => {
    const res = await baseClient.post<
      Envelope<{
        transaction: BankTransactionItem;
        fromBank: OrganizationBankItem;
        toBank: OrganizationBankItem;
      }>
    >(`${BASE}/transfers`, payload);
    return res.data;
  },

  adjust: async (
    id: string,
    payload: BankAdjustPayload,
  ): Promise<Envelope<{ transaction: BankTransactionItem; bank: OrganizationBankItem }>> => {
    const res = await baseClient.post<
      Envelope<{ transaction: BankTransactionItem; bank: OrganizationBankItem }>
    >(`${BASE}/${id}/adjust`, payload);
    return res.data;
  },
};

export const organizationBankEndpoints = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getPlatformOrganizationBanks: builder.query<
      Envelope<OrganizationBankItem[], { pagination?: PaginationMeta; summary?: BankSummaryCards }>,
      OrganizationBankListParams | void
    >({
      query: (params) => {
        const query: Record<string, any> = {};
        if (params) {
          Object.entries(params).forEach(([k, v]) => {
            if (v !== undefined && v !== null && v !== '') query[k] = v;
          });
        }
        return { url: BASE, params: query };
      },
      providesTags: (result) =>
        result?.data && Array.isArray(result.data)
          ? [
              ...result.data.map(({ id }) => ({ type: 'BankAccount' as const, id })),
              { type: 'BankAccount', id: 'LIST' },
            ]
          : [{ type: 'BankAccount', id: 'LIST' }],
    }),

    getPlatformOrganizationBankById: builder.query<Envelope<OrganizationBankItem>, string>({
      query: (id) => `${BASE}/${id}`,
      providesTags: (_result, _error, id) => [{ type: 'BankAccount', id }],
    }),

    getPlatformOrganizationBankTransactions: builder.query<
      Envelope<BankTransactionItem[], { summary?: BankTransactionSummary }>,
      { id: string; params?: BankTransactionFilterParams }
    >({
      query: ({ id, params }) => {
        const query: Record<string, any> = {};
        if (params?.type && params.type !== 'All') query.type = params.type;
        if (params?.search && params.search.trim()) query.search = params.search.trim();
        if (params?.sortOrder) query.sortOrder = params.sortOrder;
        return { url: `${BASE}/${id}/transactions`, params: query };
      },
      providesTags: (_result, _error, { id }) => [{ type: 'BankAccount', id: `TRANS_${id}` }],
    }),

    createPlatformOrganizationBank: builder.mutation<
      Envelope<OrganizationBankItem>,
      CreateOrganizationBankRequest
    >({
      query: (payload) => ({ url: BASE, method: 'POST', body: payload }),
      invalidatesTags: [{ type: 'BankAccount', id: 'LIST' }, { type: 'CashInHand', id: 'LIST' }, 'Dashboard'],
    }),

    updatePlatformOrganizationBank: builder.mutation<
      Envelope<OrganizationBankItem>,
      { id: string; payload: UpdateOrganizationBankRequest }
    >({
      query: ({ id, payload }) => ({ url: `${BASE}/${id}`, method: 'PUT', body: payload }),
      invalidatesTags: (_result, _error, { id }) => [
        { type: 'BankAccount', id },
        { type: 'BankAccount', id: 'LIST' },
        { type: 'CashInHand', id: 'LIST' },
        'Dashboard',
      ],
    }),

    deletePlatformOrganizationBank: builder.mutation<Envelope<null>, string>({
      query: (id) => ({ url: `${BASE}/${id}`, method: 'DELETE' }),
      invalidatesTags: (_result, _error, id) => [
        { type: 'BankAccount', id },
        { type: 'BankAccount', id: 'LIST' },
        { type: 'CashInHand', id: 'LIST' },
        'Dashboard',
      ],
    }),

    depositPlatformOrganizationBank: builder.mutation<
      Envelope<{ transaction: BankTransactionItem; bank: OrganizationBankItem }>,
      { id: string; payload: BankDepositWithdrawPayload }
    >({
      query: ({ id, payload }) => ({ url: `${BASE}/${id}/deposit`, method: 'POST', body: payload }),
      invalidatesTags: (_result, _error, { id }) => [
        { type: 'BankAccount', id },
        { type: 'BankAccount', id: 'LIST' },
        { type: 'BankAccount', id: `TRANS_${id}` },
        { type: 'CashInHand', id: 'LIST' },
        'Dashboard',
      ],
    }),

    withdrawPlatformOrganizationBank: builder.mutation<
      Envelope<{ transaction: BankTransactionItem; bank: OrganizationBankItem }>,
      { id: string; payload: BankDepositWithdrawPayload }
    >({
      query: ({ id, payload }) => ({ url: `${BASE}/${id}/withdraw`, method: 'POST', body: payload }),
      invalidatesTags: (_result, _error, { id }) => [
        { type: 'BankAccount', id },
        { type: 'BankAccount', id: 'LIST' },
        { type: 'BankAccount', id: `TRANS_${id}` },
        { type: 'CashInHand', id: 'LIST' },
        'Dashboard',
      ],
    }),

    transferPlatformOrganizationBank: builder.mutation<
      Envelope<{
        transaction: BankTransactionItem;
        fromBank: OrganizationBankItem;
        toBank: OrganizationBankItem;
      }>,
      BankTransferPayload
    >({
      query: (payload) => ({ url: `${BASE}/transfers`, method: 'POST', body: payload }),
      invalidatesTags: (_result, _error, { fromBankId, toBankId }) => [
        { type: 'BankAccount', id: fromBankId },
        { type: 'BankAccount', id: toBankId },
        { type: 'BankAccount', id: `TRANS_${fromBankId}` },
        { type: 'BankAccount', id: `TRANS_${toBankId}` },
        { type: 'BankAccount', id: 'LIST' },
        'Dashboard',
      ],
    }),
  }),
  overrideExisting: false,
});

export const {
  useGetPlatformOrganizationBanksQuery,
  useGetPlatformOrganizationBankByIdQuery,
  useGetPlatformOrganizationBankTransactionsQuery,
  useCreatePlatformOrganizationBankMutation,
  useUpdatePlatformOrganizationBankMutation,
  useDeletePlatformOrganizationBankMutation,
  useDepositPlatformOrganizationBankMutation,
  useWithdrawPlatformOrganizationBankMutation,
  useTransferPlatformOrganizationBankMutation,
} = organizationBankEndpoints;

export interface BankAccountFormValues {
  accountDisplayName: string;
  openingBalance: string;
  asOfDate: string;
  accountNumber: string;
  ifscCode: string;
  bankName: string;
  accountHolderName: string;
  branchName: string;
  accountType: string;
  printBankDetailsOnInvoices: boolean;
  isDefault: boolean;
}

/**
 * Builds a clean Bank Account create/update payload containing strictly the
 * values entered/selected in the form (no duplicate aliases, zero defaults, or nulls).
 */
export const buildBankAccountPayload = (
  form: BankAccountFormValues,
  options: {
    editingBank?: OrganizationBankItem | null;
    previousPrintBankDetails?: boolean;
  } = {},
): CreateOrganizationBankRequest | UpdateOrganizationBankRequest => {
  const displayName = form.accountDisplayName.trim();
  const payload: Record<string, any> = {
    accountDisplayName: displayName,
  };

  const openingRaw = form.openingBalance.trim();
  if (openingRaw !== '') {
    payload.openingBalance = Number(openingRaw);
  }

  const asOfRaw = form.asOfDate.trim();
  if (asOfRaw !== '') {
    payload.asOfDate = asOfRaw;
  }

  if (form.printBankDetailsOnInvoices) {
    payload.printBankDetailsOnInvoices = true;
    const accNo = form.accountNumber.trim();
    const bankName = form.bankName.trim();
    const ifsc = form.ifscCode.trim().toUpperCase();
    const holder = form.accountHolderName.trim();
    const branch = form.branchName.trim();
    const accType = form.accountType.trim();

    if (accNo) payload.accountNumber = accNo;
    if (bankName) payload.bankName = bankName;
    if (ifsc) payload.ifscCode = ifsc;
    if (holder) payload.accountHolderName = holder;
    if (branch) payload.branchName = branch;
    if (accType) payload.accountType = accType;
  } else if (options.editingBank && options.previousPrintBankDetails) {
    payload.printBankDetailsOnInvoices = false;
  }

  if (options.editingBank) {
    if (form.isDefault !== Boolean(options.editingBank.isDefault)) {
      payload.isDefault = form.isDefault;
    }
  } else if (form.isDefault) {
    payload.isDefault = true;
  }

  return payload as CreateOrganizationBankRequest;
};
