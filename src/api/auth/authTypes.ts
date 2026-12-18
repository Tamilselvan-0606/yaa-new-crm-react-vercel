import { Role, User } from '../../types';

export interface ApiUserMembership {
  id?: string;
  organizationId: string;
  subOrganizationId?: string | null;
  organization?: {
    id?: string;
    name?: string;
    organizationType?: number | string;
    organizationTypeName?: string;
  };
  role: {
    id?: string;
    code: string;
    name?: string;
    permissions?: Array<{
      permission: {
        code: string;
      };
    }>;
  };
}

export interface ApiUser {
  id: string;
  email: string;
  name: string;
  phone?: string;
  active: boolean;
  isPlatformAdmin?: boolean;
  roleId?: string | null;
  roleCode?: string | null;
  organizationId?: string | null;
  subOrganizationId?: string | null;
  accessibleBranchIds?: string[];
  organization?: {
    id?: string;
    name?: string;
    organizationType?: number | string;
    organizationTypeName?: string;
  };
  organizationType?: number | string;
  organizationTypeName?: string;
  role?:
    | {
        id?: string;
        code?: string;
        name?: string;
      }
    | Role
    | string
    | null;
  emailVerifiedAt?: string | null;
  memberships?: ApiUserMembership[];
}

export interface ApiLoginRequest {
  email?: string;
  phone?: string;
  mobileNumber?: string;
  identifier?: string;
  password?: string;
}

export interface ApiLoginResponse {
  accessToken: string;
  tokenType: string;
  expiresIn: number;
  user: ApiUser;
  success?: boolean;
  statusCode?: number;
  message?: string;
  data?: {
    token?: string;
    accessToken?: string;
    tokenType?: string;
    expiresIn?: number;
    user?: ApiUser;
  };
}

export interface ApiRefreshTokenResponse {
  accessToken: string;
  tokenType?: string;
  expiresIn?: number;
  user?: ApiUser;
  success?: boolean;
  statusCode?: number;
  message?: string;
  data?: {
    token?: string;
    accessToken?: string;
    tokenType?: string;
    expiresIn?: number;
    user?: ApiUser;
  };
}

export interface ApiForgotPasswordRequest {
  email: string;
}

export interface ApiForgotPasswordResponse {
  message: string;
}

export interface ApiResetPasswordRequest {
  email: string;
  code: string;
  password?: string;
}

export interface ApiVerifyTokenResponse {
  valid: boolean;
  userId: string;
}

export interface ApiMeResponse {
  user: ApiUser;
}

export interface ApiEmailVerificationResponse {
  message: string;
}

export interface ApiVerifyEmailRequest {
  token: string;
}

export interface ApiVerifyEmailResponse {
  message: string;
}

export interface ApiChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
}

export interface ApiSubscriptionInfo {
  planCode: 'TRIAL_PACK' | 'SILVER' | 'DIAMOND' | 'GOLD' | string;
  planName: string;
  status: string;
  trialStartedAt?: string | null;
  trialEndsAt?: string | null;
  planActivatedAt?: string | null;
  daysRemaining?: number;
  isTrialExpired?: boolean;
  canPerformActions?: boolean;
}

export interface ApiTrialSendOtpRequest {
  phone: string;
  agreedToTerms: boolean;
}

export interface ApiTrialSendOtpResponse {
  success?: boolean;
  statusCode?: number;
  message?: string;
  data?: {
    otpSent: boolean;
    identifier: string;
    expiresInSeconds: number;
    resendAfterSeconds: number;
    registered: boolean;
    flow: 'signup' | 'login';
  };
}

export interface ApiTrialVerifyOtpRequest {
  phone: string;
  otp: string;
}

export interface ApiTrialVerifyOtpResponse {
  success?: boolean;
  statusCode?: number;
  message?: string;
  token?: string;
  accessToken?: string;
  tokenType?: string;
  expiresIn?: number;
  user?: ApiUser;
  subscription?: ApiSubscriptionInfo;
  data?: {
    verified?: boolean;
    phone?: string;
    onboardingToken?: string;
    expiresInSeconds?: number;
    registered?: boolean;
    flow?: 'signup' | 'login';
    token?: string;
    accessToken?: string;
    tokenType?: string;
    expiresIn?: number;
    user?: ApiUser;
    subscription?: ApiSubscriptionInfo;
  };
}

export interface ApiTrialCompleteOnboardingRequest {
  onboardingToken: string;
  businessName: string;
  businessPhone?: string;
  businessGstin?: string;
  gstin?: string;
  businessEmail?: string;
  businessVehicleNumber?: string;
  vehicleNumber?: string;
  accountBooksDate?: string;
  businessType?: string;
  businessCategory?: string;
  businessState?: string;
  businessPincode?: string;
  businessAddress?: string;
  signaturePreview?: string;
  signatureUrl?: string;
  logo?: string;
  name?: string;
  organizationType?: 0 | 1 | 2 | number | string;
  registrationType?: string;
  gstNumber?: string;
  panNumber?: string;
  contactPerson?: string;
  phone?: string;
  email?: string;
  password?: string;
  subOrganizationSupport?: boolean;
  countryId?: string;
  state?: string;
  stateId?: string;
  districtId?: string;
  city?: string;
  pincode?: string;
  address?: string;
  planCode: 'TRIAL_PACK' | 'SILVER' | 'DIAMOND' | 'GOLD';
}

export interface ApiTrialCompleteOnboardingResponse {
  success?: boolean;
  statusCode?: number;
  message?: string;
  data?: {
    token?: string;
    accessToken?: string;
    tokenType?: string;
    expiresIn?: number;
    user?: ApiUser;
    organization?: {
      id: string;
      code?: string;
      name: string;
      subscriptionPlan?: string;
      subscriptionStatus?: string;
      trialStartedAt?: string | null;
      trialEndsAt?: string | null;
    };
    subscription?: ApiSubscriptionInfo;
    requestedPlanCode?: string;
  };
}

