import { baseClient, baseApi } from '../baseApi';
import {
  CreateRolePayload,
  RoleDeleteResponse,
  RoleFilterParams,
  RoleListResponse,
  RoleSingleResponse,
  UpdateRolePayload,
} from './roleSettingsTypes';
import type { SettingsSuite } from './settingsSuite';

export * from './roleSettingsTypes';

export interface RoleMutationRequestOptions {
  suite?: SettingsSuite;
  organizationId?: string;
  stripOrganizationHeader?: boolean;
}

const buildRoleQueryParams = (params?: RoleFilterParams): Record<string, string> | undefined => {
  if (!params) return undefined;
  const clean: Record<string, string> = {};
  if (params.search && params.search.trim()) clean.search = params.search.trim();
  if (params.status && params.status !== 'All' && params.status !== 'ALL') {
    clean.status = params.status;
  }
  if (params.suite) clean.suite = params.suite;
  return Object.keys(clean).length > 0 ? clean : undefined;
};

const buildOrgHeaders = (opts?: {
  organizationId?: string;
  stripOrganizationHeader?: boolean;
}): Record<string, string> | undefined => {
  if (!opts) return undefined;
  if (opts.organizationId) return { 'x-organization-id': opts.organizationId };
  if (opts.stripOrganizationHeader) return { 'x-organization-id': '' };
  return undefined;
};

export const roleSettingsEndpoints = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getRoles: builder.query<RoleListResponse, RoleFilterParams | void>({
      query: (params) => {
        const clean = buildRoleQueryParams(params || undefined);
        const headers = buildOrgHeaders(params || undefined);
        return {
          url: '/settings/roles',
          ...(clean ? { params: clean } : {}),
          ...(headers ? { headers } : {}),
        };
      },
      providesTags: (result) =>
        result?.data
          ? [
              ...result.data.map(({ id }) => ({ type: 'Role' as const, id })),
              { type: 'Role', id: 'LIST' },
            ]
          : [{ type: 'Role', id: 'LIST' }],
    }),

    getRoleById: builder.query<
      RoleSingleResponse,
      string | { id: string; organizationId?: string; stripOrganizationHeader?: boolean }
    >({
      query: (arg) => {
        const opts = typeof arg === 'string' ? { id: arg } : arg;
        const headers = buildOrgHeaders(opts);
        return {
          url: `/settings/roles/${encodeURIComponent(opts.id)}`,
          ...(headers ? { headers } : {}),
        };
      },
      providesTags: (_result, _error, arg) => [
        { type: 'Role', id: typeof arg === 'string' ? arg : arg.id },
      ],
    }),

    createRole: builder.mutation<
      RoleSingleResponse,
      { payload: CreateRolePayload } & RoleMutationRequestOptions
    >({
      query: ({ payload, suite, organizationId, stripOrganizationHeader }) => {
        const headers = buildOrgHeaders({ organizationId, stripOrganizationHeader });
        return {
          url: '/settings/roles',
          method: 'POST',
          ...(suite ? { params: { suite } } : {}),
          ...(headers ? { headers } : {}),
          body: payload,
        };
      },
      invalidatesTags: [{ type: 'Role', id: 'LIST' }, 'Staff', 'ActivityLog'],
    }),

    updateRole: builder.mutation<
      RoleSingleResponse,
      { id: string; payload: UpdateRolePayload } & RoleMutationRequestOptions
    >({
      query: ({ id, payload, suite, organizationId, stripOrganizationHeader }) => {
        const headers = buildOrgHeaders({ organizationId, stripOrganizationHeader });
        return {
          url: `/settings/roles/${encodeURIComponent(id)}`,
          method: 'PUT',
          ...(suite ? { params: { suite } } : {}),
          ...(headers ? { headers } : {}),
          body: payload,
        };
      },
      invalidatesTags: (_result, _error, { id }) => [
        { type: 'Role', id },
        { type: 'Role', id: 'LIST' },
        'Staff',
        'ActivityLog',
      ],
    }),

    patchRole: builder.mutation<
      RoleSingleResponse,
      { id: string; payload: UpdateRolePayload } & RoleMutationRequestOptions
    >({
      query: ({ id, payload, suite, organizationId, stripOrganizationHeader }) => {
        const headers = buildOrgHeaders({ organizationId, stripOrganizationHeader });
        return {
          url: `/settings/roles/${encodeURIComponent(id)}`,
          method: 'PATCH',
          ...(suite ? { params: { suite } } : {}),
          ...(headers ? { headers } : {}),
          body: payload,
        };
      },
      invalidatesTags: (_result, _error, { id }) => [
        { type: 'Role', id },
        { type: 'Role', id: 'LIST' },
        'Staff',
        'ActivityLog',
      ],
    }),

    deleteRole: builder.mutation<
      RoleDeleteResponse,
      string | ({ id: string } & RoleMutationRequestOptions)
    >({
      query: (arg) => {
        const opts = typeof arg === 'string' ? { id: arg } : arg;
        const headers = buildOrgHeaders(opts);
        return {
          url: `/settings/roles/${encodeURIComponent(opts.id)}`,
          method: 'DELETE',
          ...(opts.suite ? { params: { suite: opts.suite } } : {}),
          ...(headers ? { headers } : {}),
        };
      },
      invalidatesTags: (_result, _error, arg) => [
        { type: 'Role', id: typeof arg === 'string' ? arg : arg.id },
        { type: 'Role', id: 'LIST' },
        'Staff',
        'ActivityLog',
      ],
    }),
  }),
  overrideExisting: false,
});

export const {
  useGetRolesQuery,
  useLazyGetRolesQuery,
  useGetRoleByIdQuery,
  useLazyGetRoleByIdQuery,
  useCreateRoleMutation,
  useUpdateRoleMutation,
  usePatchRoleMutation,
  useDeleteRoleMutation,
} = roleSettingsEndpoints;

export const roleSettingsApi = {
  getRoles: async (params?: RoleFilterParams): Promise<RoleListResponse> => {
    const response = await baseClient.get<RoleListResponse>('/settings/roles', {
      params: buildRoleQueryParams(params),
      headers: buildOrgHeaders(params),
    });
    return response.data;
  },

  getRoleById: async (
    id: string,
    opts?: RoleMutationRequestOptions,
  ): Promise<RoleSingleResponse> => {
    const response = await baseClient.get<RoleSingleResponse>(
      `/settings/roles/${encodeURIComponent(id)}`,
      { headers: buildOrgHeaders(opts) },
    );
    return response.data;
  },

  createRole: async (
    payload: CreateRolePayload,
    opts?: RoleMutationRequestOptions,
  ): Promise<RoleSingleResponse> => {
    const response = await baseClient.post<RoleSingleResponse>('/settings/roles', payload, {
      params: opts?.suite ? { suite: opts.suite } : undefined,
      headers: buildOrgHeaders(opts),
    });
    return response.data;
  },

  updateRole: async (
    id: string,
    payload: UpdateRolePayload,
    opts?: RoleMutationRequestOptions,
  ): Promise<RoleSingleResponse> => {
    const response = await baseClient.put<RoleSingleResponse>(
      `/settings/roles/${encodeURIComponent(id)}`,
      payload,
      {
        params: opts?.suite ? { suite: opts.suite } : undefined,
        headers: buildOrgHeaders(opts),
      },
    );
    return response.data;
  },

  patchRole: async (
    id: string,
    payload: UpdateRolePayload,
    opts?: RoleMutationRequestOptions,
  ): Promise<RoleSingleResponse> => {
    const response = await baseClient.patch<RoleSingleResponse>(
      `/settings/roles/${encodeURIComponent(id)}`,
      payload,
      {
        params: opts?.suite ? { suite: opts.suite } : undefined,
        headers: buildOrgHeaders(opts),
      },
    );
    return response.data;
  },

  deleteRole: async (
    id: string,
    opts?: RoleMutationRequestOptions,
  ): Promise<RoleDeleteResponse> => {
    const response = await baseClient.delete<RoleDeleteResponse>(
      `/settings/roles/${encodeURIComponent(id)}`,
      {
        params: opts?.suite ? { suite: opts.suite } : undefined,
        headers: buildOrgHeaders(opts),
      },
    );
    return response.data;
  },
};
