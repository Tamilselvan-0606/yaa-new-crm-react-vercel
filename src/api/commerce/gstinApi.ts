import axios from 'axios';
import { baseClient } from '../baseApi';
import { API_BASE_URL } from '../config';
import { masterApi } from '../platform/masterApi';

/** 15-character GSTIN format (structure only; the server also checks the check character). */
export const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;

export const normalizeGstin = (value: string): string => value.replace(/\s+/g, '').toUpperCase();

export const isValidGstinFormat = (value: string): boolean => GSTIN_REGEX.test(normalizeGstin(value));

/** Taxpayer details returned by GET /commerce/gstin/{gstin} (alias: /commerce/gst/verify/{gstin}). */
export interface GstinDetails {
  gstin: string;
  legalName: string;
  tradeName?: string | null;
  displayName?: string | null;
  status: string;
  isActive: boolean;
  constitution?: string | null;
  taxpayerType?: string | null;
  registrationDate?: string | null;
  lastUpdated?: string | null;
  pan?: string | null;
  tan?: string | null;
  /** Full address as one line, ending with ", <State> — <pincode>". */
  address?: string | null;
  district?: string | null;
  state?: string | null;
  stateCode?: string | null;
  pincode?: string | null;
  natureOfBusiness?: string[] | null;
  source?: string;
  fetchedAt?: string;
  cached?: boolean;
}

interface GstinLookupResponse {
  success: boolean;
  statusCode: number;
  message: string;
  data: GstinDetails;
}

/** Error codes the lookup can return (see the API description). */
export type GstinErrorCode =
  | 'VALIDATION_ERROR'
  | 'INVALID_GSTIN'
  | 'GSTIN_NOT_FOUND'
  | 'GSTIN_LOOKUP_RATE_LIMITED'
  | 'GSTIN_LOOKUP_FAILED'
  | 'GSTIN_LOOKUP_UNAVAILABLE'
  | 'GSTIN_LOOKUP_NOT_CONFIGURED'
  | string;

export interface GstinLookupError {
  code: GstinErrorCode;
  message: string;
  /** True when the GSTIN itself is wrong, as opposed to the lookup service being down / busy. */
  isInvalid: boolean;
}

/** Turns a failed lookup into a message a user can act on. */
export const toGstinLookupError = (err: any): GstinLookupError => {
  const code: GstinErrorCode = err?.data?.error?.code || err?.response?.data?.error?.code || '';
  const status: number | undefined = err?.status || err?.response?.status;
  switch (code) {
    case 'VALIDATION_ERROR':
      return { code, isInvalid: true, message: 'Enter a valid 15-character GSTIN.' };
    case 'INVALID_GSTIN':
      return { code, isInvalid: true, message: 'This GSTIN is not valid (check character does not match).' };
    case 'GSTIN_NOT_FOUND':
      return { code, isInvalid: true, message: 'No taxpayer was found for this GSTIN.' };
    case 'GSTIN_LOOKUP_RATE_LIMITED':
      return { code, isInvalid: false, message: 'Too many GST lookups. Please wait a minute and try again.' };
    case 'GSTIN_LOOKUP_NOT_CONFIGURED':
      return { code, isInvalid: false, message: 'GST verification is not set up for this environment.' };
    case 'GSTIN_LOOKUP_UNAVAILABLE':
    case 'GSTIN_LOOKUP_FAILED':
      return { code, isInvalid: false, message: 'GST verification is unavailable right now. You can enter the details manually.' };
    default:
      if (status === 404) return { code, isInvalid: true, message: 'No taxpayer was found for this GSTIN.' };
      if (status === 400 || status === 422) return { code, isInvalid: true, message: 'This GSTIN is not valid. Please check the number.' };
      if (status === 429) return { code, isInvalid: false, message: 'Too many GST lookups. Please wait a minute and try again.' };
      if (status === 502 || status === 503) {
        return { code, isInvalid: false, message: 'GST verification is unavailable right now. You can enter the details manually.' };
      }
      return {
        code,
        isInvalid: false,
        message: err?.message || 'Could not verify the GSTIN. You can enter the details manually.',
      };
  }
};

export const gstinApi = {
  /**
   * GET /commerce/gstin/{gstin} - looks the GSTIN up in the GST records to auto-fill customer, supplier and
   * firm forms. Results are cached by the server for 24 hours; `refresh` bypasses the cache (uses a lookup credit).
   */
  async lookup(gstin: string, refresh = false): Promise<GstinDetails> {
    const clean = normalizeGstin(gstin);
    const response = await baseClient.get<GstinLookupResponse>(`/commerce/gstin/${encodeURIComponent(clean)}`, {
      params: refresh ? { refresh: 'true' } : undefined,
    });
    return response.data.data;
  },

  /**
   * The same lookup for the sign-up wizard, where there is no session yet. It uses a bare client because a 401
   * on `baseClient` starts a token refresh and then ends the "session", which would throw the user out of sign-up.
   * The only credential at this point is the onboarding token from /auth/trial/verify-otp, sent as the bearer token.
   */
  async lookupDuringSignup(gstin: string, onboardingToken: string): Promise<GstinDetails> {
    const clean = normalizeGstin(gstin);
    const response = await axios.get<GstinLookupResponse>(`${API_BASE_URL}/commerce/gstin/${encodeURIComponent(clean)}`, {
      timeout: 30000,
      headers: { Authorization: `Bearer ${onboardingToken}` },
    });
    return response.data.data;
  },
};

/**
 * Splits the single-line GST address into the street part only. The API ends the address with
 * ", <State> — <pincode>", which the forms store in their own State / Pincode fields (and printed documents
 * join back together), so it is removed here to avoid printing the state and pincode twice.
 */
export const streetAddressFromGstin = (details: Pick<GstinDetails, 'address' | 'state' | 'pincode'>): string => {
  let address = (details.address || '').trim();
  if (!address) return '';
  address = address.replace(/\s*[—–-]\s*\d{6}\s*$/, '');
  if (details.state) {
    const state = details.state.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    address = address.replace(new RegExp(`[,\\s]*${state}\\s*$`, 'i'), '');
  }
  return address.replace(/[,\s]+$/, '').trim();
};

/** The name a business trades under, falling back to its legal name. */
export const nameFromGstin = (d: Pick<GstinDetails, 'tradeName' | 'legalName' | 'displayName'>): string =>
  d.tradeName || d.legalName || d.displayName || '';

/** A location as the Country / State / District dropdowns (LocationFields) store it. */
export interface GstinLocation {
  country: string;
  countryId: string;
  /** Empty when the GST records hold a name that is not in the master list. */
  state: string;
  stateId: string;
  district: string;
  districtId: string;
}

const sameText = (a?: string | null, b?: string | null) =>
  !!a && !!b && a.trim().toLowerCase() === b.trim().toLowerCase();

/** Matches the state and district of the GST records to the master lists. Null when the lists cannot be read. */
export const locationFromGstin = async (
  details: Pick<GstinDetails, 'state' | 'district'>,
): Promise<GstinLocation | null> => {
  try {
    const country = (await masterApi.getCountries()).find((c) => c.shortName === 'IN' || sameText(c.name, 'India'));
    if (!country) return null;
    const state = (await masterApi.getStates(country.id)).find((s) => sameText(s.stateName, details.state));
    const districts = state ? await masterApi.getDistricts(state.id, country.id).catch(() => []) : [];
    const district = districts.find((d) => sameText(d.districtName, details.district));
    return {
      country: country.name,
      countryId: country.id,
      state: state?.stateName ?? '',
      stateId: state?.id ?? '',
      district: district?.districtName ?? '',
      districtId: district?.id ?? '',
    };
  } catch {
    return null;
  }
};
