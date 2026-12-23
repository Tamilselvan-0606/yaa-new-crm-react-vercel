import { baseClient, baseApi, buildListParams } from '../baseApi';
import {
  OrganizationSubscriptionListParams,
  OrganizationSubscriptionListResponse,
  OrganizationSubscriptionSingleResponse,
  CreateOrganizationSubscriptionRequest,
  RenewOrganizationSubscriptionRequest,
  CancelOrganizationSubscriptionRequest,
  ChoosePlanRequest,
  ChoosePlanResponse,
  ConfirmSubscriptionPaymentRequest,
  CurrentSubscriptionResponse,
} from './organizationSubscriptionTypes';

export * from './organizationSubscriptionTypes';

export const organizationSubscriptionEndpoints = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getPlatformOrgSubscriptions: builder.query<
      OrganizationSubscriptionListResponse,
      OrganizationSubscriptionListParams | void
    >({
      query: (params) => ({
        url: '/platform/organization-subscriptions',
        params: { ...params, ...buildListParams(params as any, { sortBy: 'createdAt', sortOrder: 'desc' }) },
        headers: {
          'x-organization-id': (params && typeof params === 'object' && 'organizationId' in params) ? params.organizationId || '' : '',
        },
      }),
      providesTags: (result) =>
        result?.data
          ? [
              ...result.data.map(({ id }) => ({ type: 'OrgSubscription' as const, id })),
              { type: 'OrgSubscription', id: 'LIST' },
            ]
          : [{ type: 'OrgSubscription', id: 'LIST' }],
    }),

    getPlatformOrgSubscriptionById: builder.query<OrganizationSubscriptionSingleResponse, string>({
      query: (id) => `/platform/organization-subscriptions/${id}`,
      providesTags: (_result, _error, id) => [{ type: 'OrgSubscription', id }],
    }),

    createPlatformOrgSubscription: builder.mutation<
      OrganizationSubscriptionSingleResponse,
      CreateOrganizationSubscriptionRequest
    >({
      query: (payload) => ({
        url: '/platform/organization-subscriptions',
        method: 'POST',
        body: payload,
        headers: {
          'x-organization-id': payload?.organizationId || '',
        },
      }),
      invalidatesTags: [{ type: 'OrgSubscription', id: 'LIST' }],
    }),

    renewPlatformOrgSubscription: builder.mutation<
      OrganizationSubscriptionSingleResponse,
      { id: string; payload?: RenewOrganizationSubscriptionRequest }
    >({
      query: ({ id, payload }) => ({
        url: `/platform/organization-subscriptions/${id}/renew`,
        method: 'POST',
        body: payload || {},
        headers: {
          'x-organization-id': '',
        },
      }),
      invalidatesTags: (_result, _error, { id }) => [
        { type: 'OrgSubscription', id },
        { type: 'OrgSubscription', id: 'LIST' },
      ],
    }),

    cancelPlatformOrgSubscription: builder.mutation<
      OrganizationSubscriptionSingleResponse,
      { id: string; payload?: CancelOrganizationSubscriptionRequest }
    >({
      query: ({ id, payload }) => ({
        url: `/platform/organization-subscriptions/${id}/cancel`,
        method: 'POST',
        body: payload || {},
        headers: {
          'x-organization-id': '',
        },
      }),
      invalidatesTags: (_result, _error, { id }) => [
        { type: 'OrgSubscription', id },
        { type: 'OrgSubscription', id: 'LIST' },
      ],
    }),
  }),
  overrideExisting: false,
});

export const {
  useGetPlatformOrgSubscriptionsQuery,
  useGetPlatformOrgSubscriptionByIdQuery,
  useCreatePlatformOrgSubscriptionMutation,
  useRenewPlatformOrgSubscriptionMutation,
  useCancelPlatformOrgSubscriptionMutation,
} = organizationSubscriptionEndpoints;

export const organizationSubscriptionApi = {
  /** POST /organization-subscriptions: a signed-in business takes a plan for its own organization. */
  choosePlan: async (organizationId: string, payload: ChoosePlanRequest): Promise<ChoosePlanResponse> => {
    const res = await baseClient.post<ChoosePlanResponse>('/organization-subscriptions', payload, {
      headers: { 'x-organization-id': organizationId },
    });
    return res.data;
  },

  /** GET /organization-subscriptions: a signed-in business reads its own organization's subscriptions, newest first. */
  getOwnSubscriptions: async (organizationId: string): Promise<OrganizationSubscriptionListResponse> => {
    const res = await baseClient.get<OrganizationSubscriptionListResponse>('/organization-subscriptions', {
      params: { page: 1, limit: 10, sortBy: 'createdAt', sortOrder: 'desc', organization_id: organizationId },
      headers: { 'x-organization-id': organizationId },
    });
    return res.data;
  },

  /** GET /subscriptions/current: the organization's plan in effect and its trial status. */
  getCurrent: async (organizationId: string): Promise<CurrentSubscriptionResponse> => {
    const res = await baseClient.get<CurrentSubscriptionResponse>('/subscriptions/current', {
      headers: { 'x-organization-id': organizationId },
    });
    return res.data;
  },

  /** POST /platform/organization-subscriptions/{id}/confirm-payment: a Pending subscription becomes Active. */
  confirmPayment: async (
    id: string,
    payload: ConfirmSubscriptionPaymentRequest
  ): Promise<OrganizationSubscriptionSingleResponse> => {
    const res = await baseClient.post<OrganizationSubscriptionSingleResponse>(
      `/platform/organization-subscriptions/${id}/confirm-payment`,
      payload
    );
    return res.data;
  },

  getOrganizationSubscriptions: async (
    params?: OrganizationSubscriptionListParams
  ): Promise<OrganizationSubscriptionListResponse> => {
    const res = await baseClient.get<OrganizationSubscriptionListResponse>(
      '/platform/organization-subscriptions',
      {
        params: { ...params, ...buildListParams(params as any, { sortBy: 'createdAt', sortOrder: 'desc' }) },
        headers: {
          'x-organization-id': params?.organizationId || '',
        },
      }
    );
    return res.data;
  },

  getOrganizationSubscriptionById: async (
    id: string
  ): Promise<OrganizationSubscriptionSingleResponse> => {
    const res = await baseClient.get<OrganizationSubscriptionSingleResponse>(
      `/platform/organization-subscriptions/${id}`
    );
    return res.data;
  },

  createOrganizationSubscription: async (
    payload: CreateOrganizationSubscriptionRequest
  ): Promise<OrganizationSubscriptionSingleResponse> => {
    const res = await baseClient.post<OrganizationSubscriptionSingleResponse>(
      '/platform/organization-subscriptions',
      payload
    );
    return res.data;
  },

  renewOrganizationSubscription: async (
    id: string,
    payload?: RenewOrganizationSubscriptionRequest
  ): Promise<OrganizationSubscriptionSingleResponse> => {
    const res = await baseClient.post<OrganizationSubscriptionSingleResponse>(
      `/platform/organization-subscriptions/${id}/renew`,
      payload || {}
    );
    return res.data;
  },

  cancelOrganizationSubscription: async (
    id: string,
    payload?: CancelOrganizationSubscriptionRequest
  ): Promise<OrganizationSubscriptionSingleResponse> => {
    const res = await baseClient.post<OrganizationSubscriptionSingleResponse>(
      `/platform/organization-subscriptions/${id}/cancel`,
      payload || {}
    );
    return res.data;
  },
};
