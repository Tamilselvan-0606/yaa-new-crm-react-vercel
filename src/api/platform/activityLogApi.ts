import { baseClient, baseApi } from '../baseApi';
import {
  ActivityLogsResponse,
  ActivityLogsQueryParams,
} from './activityLogTypes';

export * from './activityLogTypes';

const buildActivityLogQueryParams = (
  params?: ActivityLogsQueryParams | void,
): Record<string, any> | undefined => {
  if (!params) return undefined;
  const queryParams: Record<string, any> = {};
  if (params.page !== undefined) queryParams.page = params.page;
  if (params.limit !== undefined) queryParams.limit = params.limit;
  if (params.search && params.search.trim()) queryParams.search = params.search.trim();
  if (params.status && params.status !== 'All' && params.status !== 'ALL') {
    queryParams.status = params.status;
  }
  if (params.module && params.module.trim()) queryParams.module = params.module.trim();
  if (params.from) queryParams.from = params.from;
  if (params.to) queryParams.to = params.to;
  if (params.suite) queryParams.suite = params.suite;
  if (params.subOrganizationId) queryParams.subOrganizationId = params.subOrganizationId;
  if (params.branchId) queryParams.branchId = params.branchId;
  return Object.keys(queryParams).length > 0 ? queryParams : undefined;
};

export const activityLogsEndpoints = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getActivityLogs: builder.query<ActivityLogsResponse, ActivityLogsQueryParams | void>({
      query: (params) => {
        const queryParams = buildActivityLogQueryParams(params);
        const headers =
          params && 'stripOrganizationHeader' in params && params.stripOrganizationHeader
            ? { 'x-organization-id': '' }
            : undefined;
        return {
          url: '/settings/activity-logs',
          ...(queryParams ? { params: queryParams } : {}),
          ...(headers ? { headers } : {}),
        };
      },
      providesTags: ['ActivityLog'],
    }),
  }),
  overrideExisting: false,
});

export const {
  useGetActivityLogsQuery,
  useLazyGetActivityLogsQuery,
} = activityLogsEndpoints;

export const activityLogsApi = {
  getActivityLogs: async (params?: ActivityLogsQueryParams): Promise<ActivityLogsResponse> => {
    const response = await baseClient.get<ActivityLogsResponse>('/settings/activity-logs', {
      params: buildActivityLogQueryParams(params),
      headers: params?.stripOrganizationHeader ? { 'x-organization-id': '' } : undefined,
    });
    return response.data;
  },
};
