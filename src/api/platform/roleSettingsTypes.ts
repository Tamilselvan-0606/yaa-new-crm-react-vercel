import type { SettingsSuite } from './settingsSuite';

export interface RolePermissionActionFlags {
  add: boolean;
  view: boolean;
  edit: boolean;
  delete: boolean;
  approval: boolean;
}

export interface ApiRoleModulePermissionItem {
  moduleId: string;
  moduleName: string;
  isSubModule?: boolean;
  parentModuleId?: string | null;
  actions: RolePermissionActionFlags;
}

export interface ApiRolePermissionMapEntry extends Partial<RolePermissionActionFlags> {
  moduleName?: string;
  isSubModule?: boolean;
  parentModuleId?: string | null;
}

export interface ApiRoleRecord {
  id: string;
  serialNo?: number | string;
  name?: string;
  roleName?: string;
  description?: string | null;
  adminAccess: boolean;
  status: 'Active' | 'Inactive' | string;
  type?: 'Custom' | 'System' | string;
  isSystem?: boolean;
  suite?: SettingsSuite | 'ALL' | string;
  permissions?: Record<string, ApiRolePermissionMapEntry>;
  modulePermissions?: ApiRoleModulePermissionItem[];
  staffCount?: number;
  createdAt?: string;
  createdOn?: string;
  updatedAt?: string;
}

export interface RoleFilterParams {
  search?: string;
  status?: 'Active' | 'Inactive' | string;
  suite?: SettingsSuite;
  organizationId?: string;
  /** When true (Platform Administrator without org scope), strips x-organization-id header */
  stripOrganizationHeader?: boolean;
}

export interface RoleListResponse {
  success: boolean;
  statusCode: number;
  message: string;
  data: ApiRoleRecord[];
  meta?: {
    timestamp: string;
    requestId: string;
  };
}

export interface RoleSingleResponse {
  success: boolean;
  statusCode: number;
  message: string;
  data: ApiRoleRecord;
  meta?: {
    timestamp: string;
    requestId: string;
  };
}

export interface RoleDeleteResponse {
  success: boolean;
  statusCode: number;
  message: string;
  data: null;
  meta?: {
    timestamp: string;
    requestId: string;
  };
}

export interface CreateRolePayload {
  roleName: string;
  name?: string;
  description?: string | null;
  adminAccess: boolean;
  status?: 'Active' | 'Inactive';
  type?: 'Custom' | 'System';
  modulePermissions?: Array<{
    moduleId: string;
    moduleName: string;
    isSubModule?: boolean;
    parentModuleId?: string | null;
    actions: RolePermissionActionFlags;
  }>;
  permissions?: Record<string, ApiRolePermissionMapEntry>;
}

export type UpdateRolePayload = Partial<CreateRolePayload>;
