import type { ModuleAccess } from '../../types';
import type { ApiSubscriptionInfo } from '../auth/authTypes';

/** Pending: chosen by the organization, waiting for the payment to be confirmed. */
export type OrgSubscriptionStatus = 'Pending' | 'Active' | 'Expiring Soon' | 'Expired' | 'Cancelled' | 'All';
export type OrgSubscriptionBillingCycle = 'Monthly' | 'Quarterly' | 'Annually' | 'One-Time';
export type OrgSubscriptionSortBy = 'endDate' | 'startDate' | 'amount' | 'createdAt';
export type OrgSubscriptionSortOrder = 'asc' | 'desc';

export interface OrganizationSubscriptionApiItem {
  id: string;
  subscriptionNumber: string;
  organizationId: string;
  orgName: string;
  orgCode: string;
  industry?: string;
  contactPerson?: string;
  email?: string;
  phone?: string;
  planId: string;
  planName: string;
  planCode: string;
  billingCycle: OrgSubscriptionBillingCycle | string;
  amount: number;
  discountType?: string | null;
  /** The percentage or the rupees, by `discountType`. */
  discountValue?: number;
  /** Discount given on the plan price (₹). */
  discountAmount?: number;
  /** Amount after discount, before GST (₹). */
  taxableAmount?: number;
  /** GST rate (%) applied on the amount after discount. */
  gstRate?: number;
  /** GST amount (₹) on the amount after discount. */
  gstAmount?: number;
  /** Final payable amount including GST (₹). */
  amountWithGst?: number;
  /** Extra free months added to the subscription. */
  bonusMonths?: number;
  startDate: string;
  endDate: string;
  status: 'Pending' | 'Active' | 'Expiring Soon' | 'Expired' | 'Cancelled' | string;
  daysRemaining?: number | null;
  autoRenew: boolean;
  notes?: string | null;
  cancelledAt?: string | null;
  cancellationReason?: string | null;
  lastRenewedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface OrganizationSubscriptionPagination {
  page: number;
  limit: number;
  page_no?: number;
  page_size?: number;
  totalRecords: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

export interface OrganizationSubscriptionListParams {
  page?: number;
  limit?: number;
  search?: string;
  status?: string;
  organizationId?: string;
  planId?: string;
  billingCycle?: string;
  autoRenew?: boolean | string;
  endDateFrom?: string;
  endDateTo?: string;
  sortBy?: OrgSubscriptionSortBy | string;
  sortOrder?: OrgSubscriptionSortOrder | string;
}

export interface OrganizationSubscriptionListResponse {
  success: boolean;
  statusCode: number;
  message: string;
  data: OrganizationSubscriptionApiItem[];
  pagination: OrganizationSubscriptionPagination;
  meta?: {
    timestamp: string;
    requestId: string;
  };
}

export interface OrganizationSubscriptionSingleResponse {
  success: boolean;
  statusCode: number;
  message: string;
  data: OrganizationSubscriptionApiItem;
  meta?: {
    timestamp: string;
    requestId: string;
  };
}

export interface CreateOrganizationSubscriptionRequest {
  organizationId: string;
  planId: string;
  billingCycle: OrgSubscriptionBillingCycle | string;
  /** Set by the platform administrator only; the server sets it when an organization chooses its own plan. */
  startDate?: string;
  endDate?: string;
  autoRenew?: boolean;
  notes?: string;
  discountAmount?: number;
  /** GST rate (%). */
  gstRate?: number;
  /** GST amount (₹). */
  gstAmount?: number;
  amountWithGst?: number;
  bonusMonths?: number;
}

export interface RenewOrganizationSubscriptionRequest {
  billingCycle?: OrgSubscriptionBillingCycle | string;
  autoRenew?: boolean;
}

export interface CurrentSubscriptionResponse {
  success: boolean;
  statusCode: number;
  message: string;
  /** `canPerformActions: false`: the trial has ended and the organization is read-only. */
  data: ApiSubscriptionInfo;
}

/** What an organization may send when it chooses its own plan; the server sets the price, GST and dates. */
export interface ChoosePlanRequest {
  planId: string;
  billingCycle: OrgSubscriptionBillingCycle | string;
  autoRenew: boolean;
}

export interface ChoosePlanResponse {
  success: boolean;
  statusCode: number;
  message: string;
  data: {
    planId: string;
    planCode: string;
    planName: string;
    /** 'Pending' for a paid plan, 'Active' for a free one, 'TRIAL_ACTIVE' when the Trial Pack is kept. */
    status: string;
    trialKept?: boolean;
    planSelectionPending?: boolean;
    moduleAccess?: ModuleAccess | null;
  };
}

export const SUBSCRIPTION_PAYMENT_METHODS = ['UPI', 'Bank Transfer', 'Card', 'Cheque', 'Cash', 'Other'] as const;

export interface ConfirmSubscriptionPaymentRequest {
  paymentReference: string;
  amountReceived: number;
  /** yyyy-mm-dd */
  paidAt: string;
  paymentMethod?: string;
}

export interface CancelOrganizationSubscriptionRequest {
  reason?: string;
}
