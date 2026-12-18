import { baseClient, baseApi } from '../baseApi';
import {
  StaffFilterParams,
  StaffListResponse,
  CreateStaffPayload,
  UpdateStaffPayload,
  StaffSingleResponse,
  StaffDeleteResponse,
} from './staffSettingsTypes';

export * from './staffSettingsTypes';

const buildStaffQueryParams = (params?: StaffFilterParams): Record<string, string> | undefined => {
  if (!params) return undefined;
  const clean: Record<string, string> = {};
  if (params.search && params.search.trim()) clean.search = params.search.trim();
  if (params.status && params.status !== 'ALL') clean.status = params.status;
  if (params.roleId && params.roleId.trim()) clean.roleId = params.roleId.trim();
  if (params.subOrganizationId && params.subOrganizationId.trim()) {
    clean.subOrganizationId = params.subOrganizationId.trim();
  }
  if (params.branchId && params.branchId.trim()) {
    clean.branchId = params.branchId.trim();
  }
  return Object.keys(clean).length > 0 ? clean : undefined;
};

export const staffSettingsEndpoints = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getStaffMembers: builder.query<StaffListResponse, StaffFilterParams | void>({
      query: (params) => {
        const clean = buildStaffQueryParams(params || undefined);
        return clean ? { url: '/settings/staff', params: clean } : '/settings/staff';
      },
      providesTags: (result) =>
        result?.data
          ? [
              ...result.data.map(({ id }) => ({ type: 'Staff' as const, id })),
              { type: 'Staff', id: 'LIST' },
            ]
          : [{ type: 'Staff', id: 'LIST' }],
    }),

    getStaffMemberById: builder.query<StaffSingleResponse, string>({
      query: (id) => `/settings/staff/${encodeURIComponent(id)}`,
      providesTags: (_result, _error, id) => [{ type: 'Staff', id }],
    }),

    addStaffMember: builder.mutation<StaffSingleResponse, CreateStaffPayload>({
      query: (payload) => ({
        url: '/settings/staff',
        method: 'POST',
        body: payload,
      }),
      invalidatesTags: [{ type: 'Staff', id: 'LIST' }, 'Role', 'ActivityLog'],
    }),

    updateStaffMember: builder.mutation<
      StaffSingleResponse,
      { id: string; payload: UpdateStaffPayload }
    >({
      query: ({ id, payload }) => ({
        url: `/settings/staff/${encodeURIComponent(id)}`,
        method: 'PUT',
        body: payload,
      }),
      invalidatesTags: (_result, _error, { id }) => [
        { type: 'Staff', id },
        { type: 'Staff', id: 'LIST' },
        'Role',
        'ActivityLog',
      ],
    }),

    patchStaffMember: builder.mutation<
      StaffSingleResponse,
      { id: string; payload: UpdateStaffPayload }
    >({
      query: ({ id, payload }) => ({
        url: `/settings/staff/${encodeURIComponent(id)}`,
        method: 'PATCH',
        body: payload,
      }),
      invalidatesTags: (_result, _error, { id }) => [
        { type: 'Staff', id },
        { type: 'Staff', id: 'LIST' },
        'Role',
        'ActivityLog',
      ],
    }),

    deleteStaffMember: builder.mutation<StaffDeleteResponse, string>({
      query: (id) => ({
        url: `/settings/staff/${encodeURIComponent(id)}`,
        method: 'DELETE',
      }),
      invalidatesTags: (_result, _error, id) => [
        { type: 'Staff', id },
        { type: 'Staff', id: 'LIST' },
        'Role',
        'ActivityLog',
      ],
    }),
  }),
  overrideExisting: false,
});

export const {
  useGetStaffMembersQuery,
  useLazyGetStaffMembersQuery,
  useGetStaffMemberByIdQuery,
  useLazyGetStaffMemberByIdQuery,
  useAddStaffMemberMutation,
  useUpdateStaffMemberMutation,
  usePatchStaffMemberMutation,
  useDeleteStaffMemberMutation,
} = staffSettingsEndpoints;

export const staffSettingsApi = {
  getStaffMembers: async (params?: StaffFilterParams): Promise<StaffListResponse> => {
    const response = await baseClient.get<StaffListResponse>('/settings/staff', {
      params: buildStaffQueryParams(params),
    });
    return response.data;
  },

  getStaffMemberById: async (id: string): Promise<StaffSingleResponse> => {
    const response = await baseClient.get<StaffSingleResponse>(
      `/settings/staff/${encodeURIComponent(id)}`,
    );
    return response.data;
  },

  addStaffMember: async (payload: CreateStaffPayload): Promise<StaffSingleResponse> => {
    const response = await baseClient.post<StaffSingleResponse>('/settings/staff', payload);
    return response.data;
  },

  updateStaffMember: async (
    id: string,
    payload: UpdateStaffPayload,
  ): Promise<StaffSingleResponse> => {
    const response = await baseClient.put<StaffSingleResponse>(
      `/settings/staff/${encodeURIComponent(id)}`,
      payload,
    );
    return response.data;
  },

  patchStaffMember: async (
    id: string,
    payload: UpdateStaffPayload,
  ): Promise<StaffSingleResponse> => {
    const response = await baseClient.patch<StaffSingleResponse>(
      `/settings/staff/${encodeURIComponent(id)}`,
      payload,
    );
    return response.data;
  },

  deleteStaffMember: async (id: string): Promise<StaffDeleteResponse> => {
    const response = await baseClient.delete<StaffDeleteResponse>(
      `/settings/staff/${encodeURIComponent(id)}`,
    );
    return response.data;
  },
};
