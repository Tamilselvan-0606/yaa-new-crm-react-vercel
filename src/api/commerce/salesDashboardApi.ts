import { baseClient, baseApi } from '../baseApi';
import {
  SalesDashboardApiResponse,
  SalesDashboardData,
  SalesDashboardParams,
} from './salesDashboardTypes';

export * from './salesDashboardTypes';

/**
 * Builds clean query parameters object omitting empty/undefined values
 */
export const buildSalesDashboardParams = (params?: SalesDashboardParams): Record<string, any> => {
  const queryParams: Record<string, any> = {};
  if (!params) return queryParams;

  if (params.period) queryParams.period = params.period;
  if (params.from) queryParams.from = params.from;
  if (params.to) queryParams.to = params.to;
  if (params.include !== undefined && params.include !== null) {
    const includeStr = Array.isArray(params.include)
      ? params.include.filter(Boolean).join(',')
      : String(params.include).trim();
    if (includeStr) queryParams.include = includeStr;
  }
  if (params.months !== undefined && params.months !== null && String(params.months).trim()) {
    queryParams.months = String(params.months).trim();
  }
  if (params.limit !== undefined && params.limit !== null) queryParams.limit = params.limit;
  if (params.recentLimit !== undefined && params.recentLimit !== null) {
    queryParams.recentLimit = params.recentLimit;
  }
  if (params.organization_id) queryParams.organization_id = params.organization_id;
  if (params.organizationId) queryParams.organization_id = params.organizationId;
  if (params.sub_organization_id) queryParams.sub_organization_id = params.sub_organization_id;
  if (params.subOrganizationId) queryParams.sub_organization_id = params.subOrganizationId;
  if (params.branch_id) queryParams.branch_id = params.branch_id;
  if (params.branchId) queryParams.branch_id = params.branchId;

  return queryParams;
};

// =========================================================================
// Direct Axios Service for Unified Sales Dashboard
// =========================================================================

export const salesDashboardApi = {
  /**
   * Whole sales dashboard in one call
   * GET /commerce/sales/dashboard
   */
  getDashboard: async (
    params?: SalesDashboardParams
  ): Promise<SalesDashboardApiResponse<SalesDashboardData>> => {
    const response = await baseClient.get<SalesDashboardApiResponse<SalesDashboardData>>(
      '/commerce/sales/dashboard',
      { params: buildSalesDashboardParams(params) }
    );
    return response.data;
  },
};

// =========================================================================
// RTK Query Injected Endpoint for Unified Commerce Sales Dashboard
// =========================================================================

export const salesDashboardEndpoints = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getSalesDashboard: builder.query<
      SalesDashboardApiResponse<SalesDashboardData>,
      SalesDashboardParams | void
    >({
      query: (params) => ({
        url: '/commerce/sales/dashboard',
        params: buildSalesDashboardParams(params || undefined),
      }),
      providesTags: (_result, _error, params) => [
        'Dashboard',
        { type: 'Dashboard', id: `SALES_DASHBOARD_${(params && params.months) || '6'}` },
      ],
    }),
  }),
  overrideExisting: false,
});

export const { useGetSalesDashboardQuery } = salesDashboardEndpoints;
