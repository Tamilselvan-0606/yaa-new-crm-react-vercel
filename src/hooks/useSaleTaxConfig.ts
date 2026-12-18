import { useMemo } from 'react';
import {
  DEFAULT_GST_COMPLIANCE,
  normalizeTaxSettingsData,
  useGetTaxRatesQuery,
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
 * Reactive Sale Management hook backed by General Settings Tax APIs:
 * - `GET /settings/taxes` (compliance switches + fallback slabs)
 * - `GET /settings/tax-rates` (active configured GST slabs)
 */
export function useSaleTaxConfig(): SaleTaxConfigResult {
  const {
    data: taxSettingsRes,
    isLoading: isLoadingSettings,
    isError: isErrorSettings,
  } = useGetTaxSettingsQuery();
  const {
    data: taxRatesRes,
    isLoading: isLoadingRates,
    isError: isErrorRates,
  } = useGetTaxRatesQuery();

  return useMemo(() => {
    const rawSettings = taxSettingsRes?.data;
    const rawRates = Array.isArray(taxRatesRes?.data)
      ? taxRatesRes.data
      : undefined;

    const isLoading = isLoadingSettings || isLoadingRates;
    const isLoaded = Boolean(
      rawSettings || rawRates !== undefined || (isErrorSettings && isErrorRates),
    );

    if (!rawSettings && rawRates === undefined) {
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

    const normalized = normalizeTaxSettingsData(rawSettings, rawRates);
    return {
      ...normalized,
      enableGst: normalized.compliance.enableGst,
      enableHsnSac: normalized.compliance.enableHsnSac,
      enablePlaceOfSupply: normalized.compliance.enablePlaceOfSupply,
      isLoading,
      isLoaded,
    };
  }, [
    taxSettingsRes,
    taxRatesRes,
    isLoadingSettings,
    isLoadingRates,
    isErrorSettings,
    isErrorRates,
  ]);
}
