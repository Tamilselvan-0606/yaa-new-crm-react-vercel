import type {
  TaxComplianceFlags,
  TaxRateItem,
  TaxSettingsData,
} from './taxSettingsTypes';

export const DEFAULT_GST_COMPLIANCE: TaxComplianceFlags = {
  enableGst: true,
  enableHsnSac: true,
  reverseCharge: false,
  enablePlaceOfSupply: true,
  compositeScheme: false,
  enableTcs: false,
  enableTds: false,
};

/** Fallback GST percentages used only before GET /settings/taxes finishes loading. */
export const DEFAULT_FALLBACK_GST_RATES = [0, 0.25, 3, 5, 12, 18, 28] as const;

export interface NormalizedSaleTaxSettings {
  compliance: TaxComplianceFlags;
  taxRates: TaxRateItem[];
  numericRates: number[];
  defaultRate: number | null;
}

export interface ProductTaxOption {
  value: string;
  label: string;
  subLabel?: string;
  rate?: number;
}

export interface TransactionGstOption {
  value: string;
  label: string;
}

const pickBoolean = (
  nested: boolean | undefined,
  flat: boolean | undefined,
  fallback: boolean,
): boolean => {
  if (typeof nested === 'boolean') return nested;
  if (typeof flat === 'boolean') return flat;
  return fallback;
};

/** Deduplicates active tax slabs by numeric rate (preferring `isDefault` / latest update) and sorts ascending. */
export const normalizeTaxRateSlabs = (
  rawRates?: TaxRateItem[] | null,
): TaxRateItem[] => {
  if (!Array.isArray(rawRates) || rawRates.length === 0) return [];

  const byRate = new Map<number, TaxRateItem>();
  for (const item of rawRates) {
    if (!item || item.active === false) continue;
    const rateNum = Number(item.rate);
    if (!Number.isFinite(rateNum) || rateNum < 0) continue;

    const existing = byRate.get(rateNum);
    if (!existing) {
      byRate.set(rateNum, { ...item, rate: rateNum });
      continue;
    }

    const preferIncoming =
      (Boolean(item.isDefault) && !existing.isDefault) ||
      (Boolean(item.isDefault) === Boolean(existing.isDefault) &&
        String(item.updatedAt || '') > String(existing.updatedAt || ''));

    if (preferIncoming) {
      byRate.set(rateNum, { ...item, rate: rateNum });
    }
  }

  return Array.from(byRate.values()).sort((a, b) => a.rate - b.rate);
};

/**
 * Normalizes GET /settings/taxes (+ optional GET /settings/tax-rates list) into flat
 * compliance toggles and sorted, deduplicated active slabs.
 * When `/settings/tax-rates` is provided and non-empty, its slabs take precedence over
 * `data.taxRates` so CRUD updates in General Settings -> Tax Rates reflect immediately.
 */
export const normalizeTaxSettingsData = (
  data?: TaxSettingsData | null,
  overrideTaxRates?: TaxRateItem[] | null,
): NormalizedSaleTaxSettings => {
  const c = data?.compliance;
  const compliance: TaxComplianceFlags = {
    enableGst: pickBoolean(c?.enableGst, data?.enableGst, DEFAULT_GST_COMPLIANCE.enableGst),
    enableHsnSac: pickBoolean(
      c?.enableHsnSac,
      data?.enableHsnSac,
      DEFAULT_GST_COMPLIANCE.enableHsnSac,
    ),
    reverseCharge: pickBoolean(
      c?.reverseCharge,
      data?.reverseCharge,
      DEFAULT_GST_COMPLIANCE.reverseCharge,
    ),
    enablePlaceOfSupply: pickBoolean(
      c?.enablePlaceOfSupply,
      data?.enablePlaceOfSupply,
      DEFAULT_GST_COMPLIANCE.enablePlaceOfSupply,
    ),
    compositeScheme: pickBoolean(
      c?.compositeScheme,
      data?.compositeScheme,
      DEFAULT_GST_COMPLIANCE.compositeScheme,
    ),
    enableTcs: pickBoolean(c?.enableTcs, data?.enableTcs, DEFAULT_GST_COMPLIANCE.enableTcs),
    enableTds: pickBoolean(c?.enableTds, data?.enableTds, DEFAULT_GST_COMPLIANCE.enableTds),
  };

  const primaryRates = Array.isArray(overrideTaxRates) && overrideTaxRates.length > 0
    ? overrideTaxRates
    : undefined;
  const fallbackRates = Array.isArray(data?.taxRates) && data.taxRates.length > 0
    ? data.taxRates
    : undefined;

  const combinedRawRates =
    primaryRates && fallbackRates
      ? [...primaryRates, ...fallbackRates]
      : primaryRates ?? fallbackRates ?? [];

  const taxRates = normalizeTaxRateSlabs(combinedRawRates);
  const numericRates = taxRates.map((r) => r.rate);
  const defaultSlab = taxRates.find((r) => r.isDefault);

  return {
    compliance,
    taxRates,
    numericRates,
    defaultRate: defaultSlab ? defaultSlab.rate : null,
  };
};

/**
 * Builds GST percentage options for transaction line items (Sales Hub, Purchase Bill, Expense).
 * Always includes `0%` alongside active slabs from GET /settings/taxes & GET /settings/tax-rates
 * and preserves any legacy rate on edit.
 */
export const buildTransactionGstRateOptions = (
  taxRates: TaxRateItem[],
  currentRate?: number | string | null,
  allowFallback = true,
): TransactionGstOption[] => {
  const configuredRates =
    taxRates.length > 0
      ? taxRates.map((r) => r.rate)
      : allowFallback
        ? [...DEFAULT_FALLBACK_GST_RATES]
        : [];

  const rateSet = new Set<number>([0, ...configuredRates]);
  const sortedRates = Array.from(rateSet).sort((a, b) => a - b);

  const options: TransactionGstOption[] = sortedRates.map((rate) => ({
    value: String(rate),
    label: `${rate}%`,
  }));

  if (currentRate !== undefined && currentRate !== null && currentRate !== '') {
    const numCurrent = Number(currentRate);
    if (Number.isFinite(numCurrent) && !rateSet.has(numCurrent)) {
      options.push({
        value: String(numCurrent),
        label: `${numCurrent}% (old slab)`,
      });
    }
  }

  return options;
};

/** Formats a numeric slab rate to the product API's canonical `GST @ X%` value. */
export const formatProductTaxRateValue = (rate: number): string => `GST @ ${rate}%`;

/**
 * Builds tax dropdown options for product forms (`AddItemModal`, `InventoryProductsView`, `PurchaseOrderView` quick-add).
 * Displays the configured slab name from General Settings -> Tax Rates (e.g., `GST 18%`)
 * while using the backend's canonical `GST @ X%` value, and preserves saved legacy slabs when editing.
 */
export const buildProductTaxSelectOptions = (
  taxRates: TaxRateItem[],
  currentValue?: string | null,
  allowFallback = true,
): ProductTaxOption[] => {
  const options: ProductTaxOption[] = [
    { value: 'None', label: 'None' },
    { value: 'Exempted', label: 'Exempted' },
  ];

  const sourceRates: Array<{ rate: number; name?: string; subLabel?: string }> =
    taxRates.length > 0
      ? taxRates.map((r) => ({ rate: r.rate, name: r.name, subLabel: r.label }))
      : allowFallback
        ? DEFAULT_FALLBACK_GST_RATES.map((rate) => ({ rate }))
        : [];

  const hasZeroSlab = sourceRates.some((r) => r.rate === 0);
  if (!hasZeroSlab) {
    options.push({ value: 'GST @ 0%', label: 'GST @ 0%', rate: 0 });
  }

  for (const slab of sourceRates) {
    const val = formatProductTaxRateValue(slab.rate);
    const trimmedName = slab.name?.trim();
    const displayLabel = trimmedName
      ? trimmedName.includes('%')
        ? trimmedName
        : `${trimmedName} (${slab.rate}%)`
      : val;
    options.push({
      value: val,
      label: displayLabel,
      ...(slab.subLabel ? { subLabel: slab.subLabel } : {}),
      rate: slab.rate,
    });
  }

  if (
    currentValue &&
    !options.some((opt) => opt.value === currentValue || opt.label === currentValue)
  ) {
    options.push({
      value: currentValue,
      label: `${currentValue} (old slab)`,
    });
  }

  return options;
};
