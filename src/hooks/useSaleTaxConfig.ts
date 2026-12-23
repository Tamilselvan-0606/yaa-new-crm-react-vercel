import { useMemo } from 'react';
import {
  DEFAULT_GST_COMPLIANCE,
  normalizeTaxSettingsData,
  useGetTaxSettingsQuery,
  type NormalizedSaleTaxSettings,
} from '../api/platform/taxSettingsApi';

export interface SaleTaxConfigResult extends NormalizedSaleTaxSettings {
  enableGst: boolean;
  enableHsnSac: boolean;
  enablePlaceOfSupply: boolean;
  isLoading: boolean;
  isLoaded: boolean;
}

/**
 * Reactive Sale Management hook backed by cached `GET /settings/taxes`
 * (`compliance` toggles + configured `taxRates`, invalidated automatically via `TaxSetting` tag).
 */
export function useSaleTaxConfig(): SaleTaxConfigResult {
  const {
    data: taxSettingsRes,
    isLoading,
    isError,
  } = useGetTaxSettingsQuery();

  return useMemo(() => {
    const rawSettings = taxSettingsRes?.data;
    const isLoaded = Boolean(rawSettings || isError);

    if (!rawSettings) {
      return {
        compliance: DEFAULT_GST_COMPLIANCE,
        enableGst: DEFAULT_GST_COMPLIANCE.enableGst,
        enableHsnSac: DEFAULT_GST_COMPLIANCE.enableHsnSac,
        enablePlaceOfSupply: DEFAULT_GST_COMPLIANCE.enablePlaceOfSupply,
        taxRates: [],
        numericRates: [],
        defaultRate: null,
        isLoading,
        isLoaded,
      };
    }

    const normalized = normalizeTaxSettingsData(rawSettings);
    return {
      ...normalized,
      enableGst: normalized.compliance.enableGst,
      enableHsnSac: normalized.compliance.enableHsnSac,
      enablePlaceOfSupply: normalized.compliance.enablePlaceOfSupply,
      isLoading,
      isLoaded,
    };
  }, [taxSettingsRes, isLoading, isError]);
}
