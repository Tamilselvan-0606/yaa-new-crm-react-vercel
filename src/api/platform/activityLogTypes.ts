import type { SettingsSuite } from './settingsSuite';

export type ActivityLogStatus = 'Success' | 'Blocked' | 'Failed' | 'All';

export interface ActivityLogItem {
  id: string;
  timestamp?: string;
  userId?: string;
  user?: string | { id?: string; name?: string; email?: string };
  userName?: string;
  userEmail?: string;
  organizationId?: string | null;
  subOrganizationId?: string | null;
  branchId?: string | null;
  suite?: SettingsSuite | string | null;
  action: string;
  module?: string;
  moduleTarget?: string;
  status: 'Success' | 'Blocked' | 'Failed' | string;
  ipAddress?: string;
  details?: string | Record<string, unknown>;
  createdAt?: string;
  updatedAt?: string;
}

export interface ActivityLogPagination {
  page: number;
  limit: number;
  page_no?: number;
  page_size?: number;
  totalRecords: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

export interface ActivityLogsQueryParams {
  page?: number;
  limit?: number;
  search?: string;
  status?: ActivityLogStatus | string;
  module?: string;
  from?: string;
  to?: string;
  suite?: SettingsSuite;
  subOrganizationId?: string;
  branchId?: string;
  stripOrganizationHeader?: boolean;
}

export interface ActivityLogsResponse {
  success: boolean;
  statusCode: number;
  message: string;
  data: ActivityLogItem[];
  pagination: ActivityLogPagination;
  meta?: {
    timestamp: string;
    requestId: string;
  };
}
