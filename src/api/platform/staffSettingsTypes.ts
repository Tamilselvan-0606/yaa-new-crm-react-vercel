export type StaffStatus = 'Active' | 'Inactive' | 'Invited' | string;

export interface StaffRoleRef {
  id: string;
  name: string;
}

export interface StaffMember {
  id: string;
  organizationId?: string;
  subOrganizationId?: string | null;
  branchId?: string | null;
  name: string;
  email: string;
  phone?: string | null;
  roleId?: string | null;
  role?: StaffRoleRef | null;
  department?: string | null;
  status: StaffStatus;
  createdAt?: string;
  updatedAt?: string;
}

export interface StaffFilterParams {
  search?: string;
  status?: 'Active' | 'Inactive' | 'Invited' | string;
  roleId?: string;
  subOrganizationId?: string;
  branchId?: string;
}

export interface StaffListResponse {
  success: boolean;
  statusCode: number;
  message: string;
  data: StaffMember[];
  meta?: {
    timestamp: string;
    requestId: string;
  };
}

export interface CreateStaffPayload {
  name: string;
  email: string;
  phone?: string;
  roleId?: string;
  department?: string;
  status?: 'Active' | 'Inactive' | 'Invited';
  subOrganizationId?: string | null;
  branchId?: string | null;
}

export interface UpdateStaffPayload {
  name?: string;
  phone?: string | null;
  department?: string | null;
  roleId?: string | null;
  status?: 'Active' | 'Inactive' | 'Invited';
  subOrganizationId?: string | null;
  branchId?: string | null;
}

export interface StaffSingleResponse {
  success: boolean;
  statusCode: number;
  message: string;
  data: StaffMember;
  meta?: {
    timestamp: string;
    requestId: string;
  };
}

export interface StaffDeleteResponse {
  success: boolean;
  statusCode: number;
  message: string;
  data: null;
  meta?: {
    timestamp: string;
    requestId: string;
  };
}
