import { baseClient, baseApi } from '../baseApi';
import {
  ApiCollectionInvoiceItem,
  CollectionTabCounts,
  CollectionDashboardMetrics,
  CollectionInvoicesParams,
  CommerceCollectionInvoicesResponse,
  CommerceCollectionMetricsResponse,
  CustomerAssignmentItem,
  CommerceCustomerAssignmentsResponse,
  AssignCustomerPayload,
  CollectionFollowUpItem,
  CommerceFollowUpsResponse,
  CreateCollectionFollowUpPayload,
  CollectionHistoryItem,
  CommerceCollectionHistoryResponse,
  RecordCollectionPaymentPayload,
  RecordPromiseToPayPayload,
  CommerceCustomerTimelineResponse,
} from './collectionTypes';

export * from './collectionTypes';

export const collectionEndpoints = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getCommerceCollectionMetrics: builder.query<
      CommerceCollectionMetricsResponse,
      { salesRepresentativeId?: string; referenceDate?: string; date?: string } | void
    >({
      query: (arg) => {
        const params = (arg || {}) as { salesRepresentativeId?: string; referenceDate?: string; date?: string };
        const queryParams: Record<string, any> = {};
        if (params.salesRepresentativeId) queryParams.salesRepresentativeId = params.salesRepresentativeId;
        if (params.referenceDate || params.date) {
          queryParams.referenceDate = params.referenceDate || params.date;
        }
        return {
          url: '/commerce/collections/dashboard-metrics',
          params: Object.keys(queryParams).length > 0 ? queryParams : undefined,
        };
      },
      providesTags: ['Collection', 'SalesInvoice', 'Customer'],
    }),

    getCommerceCollectionInvoices: builder.query<
      CommerceCollectionInvoicesResponse,
      CollectionInvoicesParams | void
    >({
      query: (params) => {
        const queryParams: Record<string, any> = {};
        if (params) {
          if (params.tab) queryParams.tab = params.tab;
          if (params.search && params.search.trim()) queryParams.search = params.search.trim();
          if (params.salesRepresentativeId && params.salesRepresentativeId !== 'ALL') {
            queryParams.salesRepresentativeId = params.salesRepresentativeId;
          }
          if (params.customerId && params.customerId !== 'ALL') {
            queryParams.customerId = params.customerId;
          }
          if (params.dueDateFilter && params.dueDateFilter !== 'ALL') {
            queryParams.dueDateFilter = params.dueDateFilter;
          }
          if (params.status && params.status !== 'ALL' && params.status !== 'All') queryParams.status = params.status;
          if (params.paymentStatus && params.paymentStatus !== 'ALL' && params.paymentStatus !== 'All') {
            queryParams.paymentStatus = params.paymentStatus;
          }
          if (typeof params.page === 'number') {
            queryParams.page = params.page;
          }
          if (typeof params.limit === 'number') {
            queryParams.limit = params.limit;
          } else if (typeof params.pageSize === 'number') {
            queryParams.limit = params.pageSize;
          }
        }
        return {
          url: '/commerce/collections/invoices',
          params: Object.keys(queryParams).length > 0 ? queryParams : undefined,
        };
      },
      providesTags: (result) =>
        result?.data
          ? [
              ...result.data.map(({ id }) => ({ type: 'Collection' as const, id })),
              { type: 'Collection', id: 'INVOICES_LIST' },
            ]
          : [{ type: 'Collection', id: 'INVOICES_LIST' }],
    }),

    getCommerceCustomerAssignments: builder.query<
      CommerceCustomerAssignmentsResponse,
      { salesRepresentativeId?: string; search?: string; status?: string; page?: number; limit?: number } | void
    >({
      query: (params) => {
        const queryParams: Record<string, any> = {};
        if (params) {
          if (params.salesRepresentativeId && params.salesRepresentativeId !== 'ALL') {
            queryParams.salesRepresentativeId = params.salesRepresentativeId;
          }
          if (params.search && params.search.trim()) queryParams.search = params.search.trim();
          if (params.status && params.status !== 'ALL') queryParams.status = params.status;
          if (typeof params.page === 'number') queryParams.page = params.page;
          if (typeof params.limit === 'number') queryParams.limit = params.limit;
        }
        return {
          url: '/commerce/collections/customer-assignments',
          params: Object.keys(queryParams).length > 0 ? queryParams : undefined,
        };
      },
      providesTags: [{ type: 'Collection', id: 'ASSIGNMENTS_LIST' }, 'Customer', 'SalesRepresentative'],
    }),

    assignCommerceCustomer: builder.mutation<
      {
        success: boolean;
        message?: string;
        data?: {
          invoicesUpdated?: number;
          cascadedInvoiceCount?: number;
          customerId?: string;
          salesRepresentativeId?: string;
          salesRepresentativeName?: string;
          salesRepresentativeType?: string;
        };
      },
      AssignCustomerPayload
    >({
      query: (payload) => ({
        url: '/commerce/collections/assign-customer',
        method: 'POST',
        body: payload,
      }),
      invalidatesTags: [
        { type: 'Collection', id: 'ASSIGNMENTS_LIST' },
        { type: 'Customer', id: 'LIST' },

        { type: 'CustomerLedger' },
        'SalesRepresentative',
      ],
    }),

    getCommerceCollectionFollowUps: builder.query<
      CommerceFollowUpsResponse,
      { salesRepresentativeId?: string; customerId?: string; search?: string; outcome?: string; page?: number; pageSize?: number; limit?: number } | void
    >({
      query: (params) => {
        const queryParams: Record<string, any> = {};
        if (params) {
          if (params.salesRepresentativeId && params.salesRepresentativeId !== 'ALL') {
            queryParams.salesRepresentativeId = params.salesRepresentativeId;
          }
          if (params.customerId && params.customerId !== 'ALL') queryParams.customerId = params.customerId;
          if (params.search && params.search.trim()) queryParams.search = params.search.trim();
          if (params.outcome && params.outcome !== 'ALL') queryParams.outcome = params.outcome;
          if (typeof params.page === 'number') queryParams.page = params.page;
          if (typeof params.pageSize === 'number') queryParams.pageSize = params.pageSize;
          if (typeof params.limit === 'number') queryParams.limit = params.limit;
        }
        return {
          url: '/commerce/sales/collections/follow-ups',
          params: Object.keys(queryParams).length > 0 ? queryParams : undefined,
        };
      },
      providesTags: [{ type: 'Collection', id: 'FOLLOWUPS_LIST' }],
    }),

    createCommerceCollectionFollowUp: builder.mutation<
      { success: boolean; message?: string; data?: any },
      CreateCollectionFollowUpPayload
    >({
      query: (payload) => ({
        url: '/commerce/sales/collections/follow-ups',
        method: 'POST',
        body: payload,
      }),
      invalidatesTags: [
        { type: 'Collection', id: 'FOLLOWUPS_LIST' },
        { type: 'Collection', id: 'INVOICES_LIST' },
        'Collection',
      ],
    }),

    getCommerceCollectionHistory: builder.query<
      CommerceCollectionHistoryResponse,
      { search?: string; salesRepresentativeId?: string; paymentMethod?: string; fromDate?: string; toDate?: string; page?: number; limit?: number } | void
    >({
      query: (params) => {
        const queryParams: Record<string, any> = {};
        if (params) {
          if (params.search && params.search.trim()) queryParams.search = params.search.trim();
          if (params.salesRepresentativeId && params.salesRepresentativeId !== 'ALL') {
            queryParams.salesRepresentativeId = params.salesRepresentativeId;
          }
          if (params.paymentMethod && params.paymentMethod !== 'ALL') queryParams.paymentMethod = params.paymentMethod;
          if (params.fromDate) queryParams.fromDate = params.fromDate;
          if (params.toDate) queryParams.toDate = params.toDate;
          if (typeof params.page === 'number') queryParams.page = params.page;
          if (typeof params.limit === 'number') queryParams.limit = params.limit;
        }
        return {
          url: '/commerce/collections/history',
          params: Object.keys(queryParams).length > 0 ? queryParams : undefined,
        };
      },
      providesTags: [{ type: 'Collection', id: 'HISTORY_LIST' }],
    }),

    recordCommerceCollectionPayment: builder.mutation<
      { success: boolean; message?: string; data?: any },
      RecordCollectionPaymentPayload
    >({
      query: (payload) => ({
        url: '/commerce/sales/collections/record-payment',
        method: 'POST',
        body: payload,
      }),
      invalidatesTags: [
        'Collection',
        { type: 'Collection', id: 'INVOICES_LIST' },
        { type: 'Collection', id: 'HISTORY_LIST' },
        { type: 'SalesInvoice', id: 'LIST' },
        { type: 'PaymentIn', id: 'LIST' },
        { type: 'Customer', id: 'LIST' },

        { type: 'CustomerLedger' },
        'Dashboard',
      ],
    }),

    createCommercePromiseToPay: builder.mutation<
      { success: boolean; message?: string; data?: any },
      RecordPromiseToPayPayload
    >({
      query: (payload) => ({
        url: '/commerce/sales/collections/promises-to-pay',
        method: 'POST',
        body: payload,
      }),
      invalidatesTags: [
        'Collection',
        { type: 'Collection', id: 'INVOICES_LIST' },
        { type: 'Collection', id: 'FOLLOWUPS_LIST' },
      ],
    }),

    getCommerceCustomerTimeline: builder.query<CommerceCustomerTimelineResponse, string>({
      query: (customerId) => `/commerce/customers/${customerId}/collection-timeline`,
      providesTags: (_result, _error, id) => [{ type: 'Collection', id: `TIMELINE_${id}` }],
    }),
  }),
  overrideExisting: false,
});

export const {
  useGetCommerceCollectionMetricsQuery,
  useGetCommerceCollectionInvoicesQuery,
  useLazyGetCommerceCollectionInvoicesQuery,
  useGetCommerceCustomerAssignmentsQuery,
  useAssignCommerceCustomerMutation,
  useGetCommerceCollectionFollowUpsQuery,
  useCreateCommerceCollectionFollowUpMutation,
  useGetCommerceCollectionHistoryQuery,
  useRecordCommerceCollectionPaymentMutation,
  useCreateCommercePromiseToPayMutation,
  useGetCommerceCustomerTimelineQuery,
} = collectionEndpoints;

export const collectionApi = {
  /**
   * Get collection dashboard summary metrics
   * GET /commerce/collections/dashboard-metrics (Alias: /commerce/collections/metrics)
   */
  getCollectionMetrics: async (params?: {
    salesRepresentativeId?: string;
    referenceDate?: string;
    date?: string;
  }): Promise<CommerceCollectionMetricsResponse> => {
    const dashboardQuery: Record<string, any> = {};
    const aliasQuery: Record<string, any> = {};
    if (params?.salesRepresentativeId) {
      dashboardQuery.salesRepresentativeId = params.salesRepresentativeId;
      aliasQuery.salesRepresentativeId = params.salesRepresentativeId;
    }
    if (params?.referenceDate || params?.date) {
      dashboardQuery.referenceDate = params.referenceDate || params.date;
      aliasQuery.date = params.date || params.referenceDate;
    }

    try {
      const response = await baseClient.get<CommerceCollectionMetricsResponse>(
        '/commerce/collections/dashboard-metrics',
        { params: dashboardQuery }
      );
      return response.data;
    } catch {
      // Fallback to direct alias
      const response = await baseClient.get<CommerceCollectionMetricsResponse>(
        '/commerce/collections/metrics',
        { params: aliasQuery }
      );
      return response.data;
    }
  },

  /**
   * Get receivable collection invoices with tab counts and filters
   * GET /commerce/collections/invoices (fallback: GET /commerce/collections)
   */
  getCollectionInvoices: async (
    params?: CollectionInvoicesParams
  ): Promise<CommerceCollectionInvoicesResponse> => {
    const invoicesQuery: Record<string, any> = {};
    const directQuery: Record<string, any> = {};
    if (params) {
      if (params.tab) {
        invoicesQuery.tab = params.tab;
        directQuery.tab = params.tab;
      }
      if (params.search && params.search.trim()) {
        invoicesQuery.search = params.search.trim();
        directQuery.search = params.search.trim();
      }
      if (params.salesRepresentativeId && params.salesRepresentativeId !== 'ALL') {
        invoicesQuery.salesRepresentativeId = params.salesRepresentativeId;
        directQuery.salesRepresentativeId = params.salesRepresentativeId;
      }
      if (params.customerId && params.customerId !== 'ALL') {
        invoicesQuery.customerId = params.customerId;
        directQuery.customerId = params.customerId;
      }
      if (params.dueDateFilter && params.dueDateFilter !== 'ALL') {
        invoicesQuery.dueDateFilter = params.dueDateFilter;
      }
      if (params.status && params.status !== 'ALL' && params.status !== 'All') {
        invoicesQuery.status = params.status;
      }
      if (params.paymentStatus && params.paymentStatus !== 'ALL' && params.paymentStatus !== 'All') {
        invoicesQuery.paymentStatus = params.paymentStatus;
      }
      if (typeof params.page === 'number') {
        invoicesQuery.page = params.page;
        directQuery.page = params.page;
      }
      if (typeof params.limit === 'number') {
        invoicesQuery.limit = params.limit;
        directQuery.pageSize = params.limit;
      } else if (typeof params.pageSize === 'number') {
        invoicesQuery.limit = params.pageSize;
        directQuery.pageSize = params.pageSize;
      }
      const orgScope = params.organization_id || params.organizationId;
      if (orgScope) directQuery.organization_id = orgScope;
      const subOrgScope = params.sub_organization_id || params.subOrganizationId;
      if (subOrgScope) directQuery.sub_organization_id = subOrgScope;
      const branchScope = params.branch_id || params.branchId;
      if (branchScope) directQuery.branch_id = branchScope;
      const productScope = params.product_id || params.productId;
      if (productScope) directQuery.product_id = productScope;
    }

    try {
      const response = await baseClient.get<CommerceCollectionInvoicesResponse>(
        '/commerce/collections/invoices',
        { params: invoicesQuery }
      );
      return response.data;
    } catch {
      // Fallback to /commerce/collections
      const response = await baseClient.get<CommerceCollectionInvoicesResponse>(
        '/commerce/collections',
        { params: directQuery }
      );
      return response.data;
    }
  },

  /**
   * Get customer accounts and assigned sales representatives register
   * GET /commerce/collections/customer-assignments
   */
  getCustomerAssignments: async (params?: {
    search?: string;
    salesRepresentativeId?: string;
    status?: string;
    page?: number;
    limit?: number;
  }): Promise<CommerceCustomerAssignmentsResponse> => {
    const queryParams: Record<string, any> = {};
    if (params) {
      if (params.search && params.search.trim()) queryParams.search = params.search.trim();
      if (params.salesRepresentativeId && params.salesRepresentativeId !== 'ALL') {
        queryParams.salesRepresentativeId = params.salesRepresentativeId;
      }
      if (params.status && params.status !== 'ALL') queryParams.status = params.status;
      if (typeof params.page === 'number') queryParams.page = params.page;
      if (typeof params.limit === 'number') queryParams.limit = Math.min(params.limit, 200);
    }

    const response = await baseClient.get<CommerceCustomerAssignmentsResponse>(
      '/commerce/collections/customer-assignments',
      { params: queryParams }
    );
    return response.data;
  },

  /**
   * Assign sales representative to customer
   * POST /commerce/collections/assign-customer
   */
  assignCustomer: async (
    payload: AssignCustomerPayload
  ): Promise<{
    success: boolean;
    message?: string;
    data?: {
      invoicesUpdated?: number;
      cascadedInvoiceCount?: number;
      customerId?: string;
      salesRepresentativeId?: string;
      salesRepresentativeName?: string;
      salesRepresentativeType?: string;
    };
  }> => {
    const response = await baseClient.post('/commerce/collections/assign-customer', payload);
    return response.data;
  },

  /**
   * List collection follow-up logs
   * GET /commerce/sales/collections/follow-ups
   */
  getFollowUps: async (params?: {
    search?: string;
    salesRepresentativeId?: string;
    contactMethod?: string;
    outcome?: string;
    dateFrom?: string;
    dateTo?: string;
    page?: number;
    pageSize?: number;
    limit?: number;
  }): Promise<CommerceFollowUpsResponse> => {
    const queryParams: Record<string, any> = {};
    if (params) {
      if (params.search && params.search.trim()) queryParams.search = params.search.trim();
      if (params.salesRepresentativeId && params.salesRepresentativeId !== 'ALL') {
        queryParams.salesRepresentativeId = params.salesRepresentativeId;
      }
      if (params.contactMethod && params.contactMethod !== 'ALL') {
        queryParams.contactMethod = params.contactMethod;
      }
      if (params.outcome && params.outcome !== 'ALL') queryParams.outcome = params.outcome;
      if (params.dateFrom) queryParams.dateFrom = params.dateFrom;
      if (params.dateTo) queryParams.dateTo = params.dateTo;
      if (typeof params.page === 'number') queryParams.page = params.page;
      if (typeof params.pageSize === 'number') queryParams.pageSize = params.pageSize;
      if (typeof params.limit === 'number') queryParams.limit = params.limit;
    }

    try {
      const response = await baseClient.get<CommerceFollowUpsResponse>(
        '/commerce/sales/collections/follow-ups',
        { params: queryParams }
      );
      return response.data;
    } catch {
      const response = await baseClient.get<CommerceFollowUpsResponse>(
        '/commerce/collections/follow-ups',
        { params: queryParams }
      );
      return response.data;
    }
  },

  /**
   * Record collection follow-up and optional Promise to Pay
   * POST /commerce/sales/collections/follow-ups
   */
  createFollowUp: async (
    payload: CreateCollectionFollowUpPayload
  ): Promise<{ success: boolean; message?: string; data?: any }> => {
    const response = await baseClient.post(
      '/commerce/sales/collections/follow-ups',
      payload
    );
    return response.data;
  },

  /**
   * Get collection inward receipts and payment history
   * GET /commerce/collections/history
   */
  getCollectionHistory: async (params?: {
    search?: string;
    salesRepresentativeId?: string;
    paymentMethod?: 'Cash' | 'Bank Transfer' | 'UPI' | 'Cheque' | 'Card' | 'ALL' | string;
    fromDate?: string;
    toDate?: string;
    page?: number;
    limit?: number;
  }): Promise<CommerceCollectionHistoryResponse> => {
    const queryParams: Record<string, any> = {};
    if (params) {
      if (params.search && params.search.trim()) queryParams.search = params.search.trim();
      if (params.salesRepresentativeId && params.salesRepresentativeId !== 'ALL') {
        queryParams.salesRepresentativeId = params.salesRepresentativeId;
      }
      if (params.paymentMethod && params.paymentMethod !== 'ALL') {
        queryParams.paymentMethod = params.paymentMethod;
      }
      if (params.fromDate) queryParams.fromDate = params.fromDate;
      if (params.toDate) queryParams.toDate = params.toDate;
      if (typeof params.page === 'number') queryParams.page = params.page;
      if (typeof params.limit === 'number') queryParams.limit = params.limit;
    }

    const response = await baseClient.get<CommerceCollectionHistoryResponse>(
      '/commerce/collections/history',
      { params: queryParams }
    );
    return response.data;
  },

  /**
   * Record collection payment with atomic ledger updates
   * POST /commerce/sales/collections/record-payment
   */
  recordPayment: async (
    payload: RecordCollectionPaymentPayload
  ): Promise<{ success: boolean; message?: string; data?: any }> => {
    const response = await baseClient.post(
      '/commerce/sales/collections/record-payment',
      payload
    );
    return response.data;
  },

  /**
   * Record standalone Promise to Pay
   * POST /commerce/sales/collections/promises-to-pay
   */
  createPromiseToPay: async (
    payload: RecordPromiseToPayPayload
  ): Promise<{ success: boolean; message?: string; data?: any }> => {
    const response = await baseClient.post(
      '/commerce/sales/collections/promises-to-pay',
      payload
    );
    return response.data;
  },

  /**
   * Unified chronological collection and activity timeline for a customer
   * GET /commerce/customers/{id}/collection-timeline
   */
  getCustomerTimeline: async (customerId: string): Promise<CommerceCustomerTimelineResponse> => {
    const response = await baseClient.get<CommerceCustomerTimelineResponse>(
      `/commerce/customers/${customerId}/collection-timeline`
    );
    return response.data;
  },
};
