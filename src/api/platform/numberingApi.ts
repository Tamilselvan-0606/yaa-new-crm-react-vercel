import { baseClient, baseApi } from '../baseApi';
import {
  GetNumberingSettingsParams,
  NumberingSettingsResponse,
  UpdateNumberingSettingsPayload,
  ResetNumberingPayload,
  ResetNumberingResponse,
  AddPrefixOptionPayload,
  AddPrefixOptionResponse,
  DeletePrefixOptionParams,
  RemovePrefixOptionResponse,
} from './numberingTypes';

export * from './numberingTypes';

const buildNumberingHeaders = (stripOrganizationHeader?: boolean): Record<string, string> | undefined =>
  stripOrganizationHeader ? { 'x-organization-id': '' } : undefined;

const buildGetNumberingParams = (
  params?: GetNumberingSettingsParams | void,
): Record<string, string> | undefined => {
  if (!params) return undefined;
  const queryParams: Record<string, string> = {};
  if ('firmId' in params && params.firmId) queryParams.firmId = params.firmId;
  if ('suite' in params && params.suite) queryParams.suite = params.suite;
  return Object.keys(queryParams).length > 0 ? queryParams : undefined;
};

export const numberingEndpoints = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getNumberingSettings: builder.query<
      NumberingSettingsResponse,
      GetNumberingSettingsParams | void
    >({
      query: (params) => {
        const queryParams = buildGetNumberingParams(params);
        const headers = buildNumberingHeaders(
          params && 'stripOrganizationHeader' in params ? params.stripOrganizationHeader : false,
        );
        return {
          url: '/settings/numbering',
          ...(queryParams ? { params: queryParams } : {}),
          ...(headers ? { headers } : {}),
        };
      },
      providesTags: ['NumberingSetting'],
    }),

    updateNumberingSettings: builder.mutation<
      NumberingSettingsResponse,
      UpdateNumberingSettingsPayload
    >({
      query: ({ suite, stripOrganizationHeader, firmId, prefixOptions, transactionPrefixes }) => {
        const headers = buildNumberingHeaders(stripOrganizationHeader);
        return {
          url: '/settings/numbering',
          method: 'PUT',
          ...(suite ? { params: { suite } } : {}),
          ...(headers ? { headers } : {}),
          body: {
            ...(firmId ? { firmId } : {}),
            ...(prefixOptions !== undefined ? { prefixOptions } : {}),
            ...(transactionPrefixes !== undefined ? { transactionPrefixes } : {}),
          },
        };
      },
      invalidatesTags: ['NumberingSetting'],
    }),

    patchNumberingSettings: builder.mutation<
      NumberingSettingsResponse,
      UpdateNumberingSettingsPayload
    >({
      query: ({ suite, stripOrganizationHeader, firmId, prefixOptions, transactionPrefixes }) => {
        const headers = buildNumberingHeaders(stripOrganizationHeader);
        return {
          url: '/settings/numbering',
          method: 'PATCH',
          ...(suite ? { params: { suite } } : {}),
          ...(headers ? { headers } : {}),
          body: {
            ...(firmId ? { firmId } : {}),
            ...(prefixOptions !== undefined ? { prefixOptions } : {}),
            ...(transactionPrefixes !== undefined ? { transactionPrefixes } : {}),
          },
        };
      },
      invalidatesTags: ['NumberingSetting'],
    }),

    resetNumberingPrefixes: builder.mutation<
      ResetNumberingResponse,
      ResetNumberingPayload | void
    >({
      query: (payload) => {
        const suite = payload && 'suite' in payload ? payload.suite : undefined;
        const headers = buildNumberingHeaders(
          payload && 'stripOrganizationHeader' in payload ? payload.stripOrganizationHeader : false,
        );
        return {
          url: '/settings/numbering/reset',
          method: 'POST',
          ...(suite ? { params: { suite } } : {}),
          ...(headers ? { headers } : {}),
          body: payload && 'firmId' in payload && payload.firmId ? { firmId: payload.firmId } : {},
        };
      },
      invalidatesTags: ['NumberingSetting'],
    }),

    addPrefixOption: builder.mutation<AddPrefixOptionResponse, AddPrefixOptionPayload>({
      query: ({ prefix, suite, stripOrganizationHeader }) => {
        const headers = buildNumberingHeaders(stripOrganizationHeader);
        return {
          url: '/settings/numbering/prefixes',
          method: 'POST',
          ...(suite ? { params: { suite } } : {}),
          ...(headers ? { headers } : {}),
          body: { prefix },
        };
      },
      invalidatesTags: ['NumberingSetting'],
    }),

    deletePrefixOption: builder.mutation<RemovePrefixOptionResponse, DeletePrefixOptionParams>({
      query: (arg) => {
        const opts = typeof arg === 'string' ? { prefix: arg } : arg;
        const headers = buildNumberingHeaders(opts.stripOrganizationHeader);
        return {
          url: `/settings/numbering/prefixes/${encodeURIComponent(opts.prefix)}`,
          method: 'DELETE',
          ...(opts.suite ? { params: { suite: opts.suite } } : {}),
          ...(headers ? { headers } : {}),
        };
      },
      invalidatesTags: ['NumberingSetting'],
    }),
  }),
  overrideExisting: false,
});

export const {
  useGetNumberingSettingsQuery,
  useLazyGetNumberingSettingsQuery,
  useUpdateNumberingSettingsMutation,
  usePatchNumberingSettingsMutation,
  useResetNumberingPrefixesMutation,
  useAddPrefixOptionMutation,
  useDeletePrefixOptionMutation,
} = numberingEndpoints;

export const numberingApi = {
  getNumberingSettings: async (
    params?: GetNumberingSettingsParams
  ): Promise<NumberingSettingsResponse> => {
    const response = await baseClient.get<NumberingSettingsResponse>('/settings/numbering', {
      params: buildGetNumberingParams(params),
      headers: buildNumberingHeaders(params?.stripOrganizationHeader),
    });
    return response.data;
  },

  updateNumberingSettings: async (
    payload: UpdateNumberingSettingsPayload
  ): Promise<NumberingSettingsResponse> => {
    const { suite, stripOrganizationHeader, firmId, prefixOptions, transactionPrefixes } = payload;
    const response = await baseClient.put<NumberingSettingsResponse>(
      '/settings/numbering',
      {
        ...(firmId ? { firmId } : {}),
        ...(prefixOptions !== undefined ? { prefixOptions } : {}),
        ...(transactionPrefixes !== undefined ? { transactionPrefixes } : {}),
      },
      {
        params: suite ? { suite } : undefined,
        headers: buildNumberingHeaders(stripOrganizationHeader),
      }
    );
    return response.data;
  },

  patchNumberingSettings: async (
    payload: UpdateNumberingSettingsPayload
  ): Promise<NumberingSettingsResponse> => {
    const { suite, stripOrganizationHeader, firmId, prefixOptions, transactionPrefixes } = payload;
    const response = await baseClient.patch<NumberingSettingsResponse>(
      '/settings/numbering',
      {
        ...(firmId ? { firmId } : {}),
        ...(prefixOptions !== undefined ? { prefixOptions } : {}),
        ...(transactionPrefixes !== undefined ? { transactionPrefixes } : {}),
      },
      {
        params: suite ? { suite } : undefined,
        headers: buildNumberingHeaders(stripOrganizationHeader),
      }
    );
    return response.data;
  },

  resetNumberingPrefixes: async (
    payload?: ResetNumberingPayload
  ): Promise<ResetNumberingResponse> => {
    const response = await baseClient.post<ResetNumberingResponse>(
      '/settings/numbering/reset',
      payload && payload.firmId ? { firmId: payload.firmId } : {},
      {
        params: payload?.suite ? { suite: payload.suite } : undefined,
        headers: buildNumberingHeaders(payload?.stripOrganizationHeader),
      }
    );
    return response.data;
  },

  addPrefixOption: async (
    payload: AddPrefixOptionPayload
  ): Promise<AddPrefixOptionResponse> => {
    const response = await baseClient.post<AddPrefixOptionResponse>(
      '/settings/numbering/prefixes',
      { prefix: payload.prefix },
      {
        params: payload.suite ? { suite: payload.suite } : undefined,
        headers: buildNumberingHeaders(payload.stripOrganizationHeader),
      }
    );
    return response.data;
  },

  deletePrefixOption: async (arg: DeletePrefixOptionParams): Promise<RemovePrefixOptionResponse> => {
    const opts = typeof arg === 'string' ? { prefix: arg } : arg;
    const response = await baseClient.delete<RemovePrefixOptionResponse>(
      `/settings/numbering/prefixes/${encodeURIComponent(opts.prefix)}`,
      {
        params: opts.suite ? { suite: opts.suite } : undefined,
        headers: buildNumberingHeaders(opts.stripOrganizationHeader),
      }
    );
    return response.data;
  },
};
