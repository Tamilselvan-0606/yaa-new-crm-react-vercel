export interface ApiFirm {
  id: string;
  organization_id?: string;
  organizationId?: string;
  sub_organization_id?: string | null;
  subOrganizationId?: string | null;
  sub_organization_name?: string | null;
  branch_id?: string | null;
  branchId?: string | null;
  branch_name?: string | null;
  firm_name: string;
  firmName?: string;
  firm_code: string;
  firmCode?: string;
  mobile_number: string;
  mobileNumber?: string;
  gstin?: string | null;
  gst_number?: string | null;
  email?: string | null;
  logo_url?: string | null;
  logoUrl?: string | null;
  signature_url?: string | null;
  signatureUrl?: string | null;
  business_address?: string | null;
  businessAddress?: string | null;
  address?: string | null;
  pincode?: string | null;
  state?: string | null;
  business_description?: string | null;
  businessDescription?: string | null;
  business_type?: string | null;
  businessType?: string | null;
  business_category?: string | null;
  businessCategory?: string | null;
  status: 'Active' | 'Inactive' | 'Suspended';
  created_at: string;
  updated_at: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface FirmFilterParams {
  page_no?: number;
  page?: number;
  page_size?: number;
  limit?: number;
  pagination_required?: 'true' | 'false' | boolean;
  search?: string;
  status?: string;
  sort_by?: 'created_at' | 'updated_at' | 'firm_name' | 'firm_code' | 'mobile_number' | 'status' | string;
  sortBy?: string;
  sort_order?: 'asc' | 'desc' | string;
  sortOrder?: 'asc' | 'desc' | string;
  organization_id?: string;
  organizationId?: string;
  sub_organization_id?: string;
  subOrganizationId?: string;
  branch_id?: string;
  branchId?: string;
}

export interface FirmListResponse {
  success: boolean;
  statusCode: number;
  message: string;
  data: ApiFirm[];
  pagination: {
    page: number;
    limit: number;
    page_no?: number;
    page_size?: number;
    totalRecords: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPrevPage: boolean;
  };
  meta?: {
    timestamp: string;
    requestId: string;
  };
}

export interface FirmSingleResponse {
  success: boolean;
  statusCode: number;
  message: string;
  data: ApiFirm;
  meta?: {
    timestamp: string;
    requestId: string;
  };
}

export interface FirmDeleteResponse {
  success: boolean;
  statusCode: number;
  message: string;
  data: null;
  meta?: {
    timestamp: string;
    requestId: string;
  };
}

export interface CreateFirmPayload {
  firm_name: string;
  mobile_number: string;
  sub_organization_id?: string | null;
  branch_id?: string | null;
  status?: 'Active' | 'Inactive' | 'Suspended';
  gstin?: string | null;
  email?: string | null;
  logo_url?: string | null;
  signature_url?: string | null;
  business_address?: string | null;
  pincode?: string | null;
  state?: string | null;
  business_description?: string | null;
  business_type?: string | null;
  business_category?: string | null;
}

export interface UpdateFirmPayload {
  firm_name?: string;
  mobile_number?: string;
  sub_organization_id?: string | null;
  branch_id?: string | null;
  status?: 'Active' | 'Inactive' | 'Suspended';
  gstin?: string | null;
  email?: string | null;
  logo_url?: string | null;
  signature_url?: string | null;
  business_address?: string | null;
  pincode?: string | null;
  state?: string | null;
  business_description?: string | null;
  business_type?: string | null;
  business_category?: string | null;
}

export interface UpdateFirmStatusPayload {
  status: 'Active' | 'Inactive' | 'Suspended';
}

export interface FirmItem {
  id: string;
  name: string;
  code: string;
  subOrganizationId?: string | null;
  subOrganizationName?: string | null;
  branchId?: string | null;
  branchName?: string | null;
  mobileNumber: string;
  phone?: string;
  status: 'Active' | 'Inactive' | 'Suspended';
  createdAt: string;
  updatedAt?: string;
  // Extended Business Details
  gstin?: string;
  email?: string;
  logoUrl?: string;
  signatureUrl?: string;
  businessAddress?: string;
  pincode?: string;
  state?: string;
  businessDescription?: string;
  businessType?: string;
  businessCategory?: string;
  // Kept for backward compatibility in existing components/views
  registrationType?: string;
  gstNumber?: string;
  panNumber?: string;
  contactPerson?: string;
  location?: string;
}

/** Normalized firm metadata returned by GET /commerce/* transaction endpoints. */
export interface DocumentFirmDetails {
  id?: string;
  name?: string;
  code?: string;
  mobileNumber?: string;
  phone?: string;
  gstin?: string;
  email?: string;
  logoUrl?: string;
  signatureUrl?: string;
  businessAddress?: string;
  pincode?: string;
  state?: string;
  businessDescription?: string;
}

export interface DocumentFirmRef {
  firmId?: string;
  firmName?: string;
  firmDetails?: DocumentFirmDetails;
}
