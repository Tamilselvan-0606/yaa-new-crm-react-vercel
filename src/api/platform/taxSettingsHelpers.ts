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

export interface NormalizedSaleTaxSettings {
  compliance: TaxComplianceFlags;
  taxRates: TaxRateItem[];
  numericRates: number[];
  defaultRate: number | null;
}

export interface ProductTaxOption {
  id?: string;
  value: string;
  label: string;
  subLabel?: string;
  badge?: string;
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

/** Returns all active tax slabs from the API sorted ascending by rate (deduplicated by `id` only). */
export const normalizeTaxRateSlabs = (
  rawRates?: TaxRateItem[] | null,
): TaxRateItem[] => {
  if (!Array.isArray(rawRates) || rawRates.length === 0) return [];

  const seenIds = new Set<string>();
  const normalized: TaxRateItem[] = [];

  for (const item of rawRates) {
    if (!item || item.active === false) continue;
    const rateNum = Number(item.rate);
    if (!Number.isFinite(rateNum) || rateNum < 0) continue;

    if (item.id) {
      if (seenIds.has(item.id)) continue;
      seenIds.add(item.id);
    }

    normalized.push({ ...item, rate: rateNum });
  }

  return normalized.sort((a, b) => a.rate - b.rate);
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

  const combinedRawRates = Array.isArray(overrideTaxRates)
    ? overrideTaxRates
    : Array.isArray(data?.taxRates)
      ? data.taxRates
      : [];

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
 * Builds GST percentage options for transaction line items (Sales Hub, Purchase Bill, Expense)
 * strictly from `GET /settings/taxes` (`taxRates`), preserving any legacy (> 0%) rate on edit.
 */
export const buildTransactionGstRateOptions = (
  taxRates: TaxRateItem[],
  currentRate?: number | string | null,
): TransactionGstOption[] => {
  const rateSet = new Set<number>(taxRates.map((r) => r.rate));
  const sortedRates = Array.from(rateSet).sort((a, b) => a - b);

  const options: TransactionGstOption[] = sortedRates.map((rate) => ({
    value: String(rate),
    label: `${rate}%`,
  }));

  if (currentRate !== undefined && currentRate !== null && currentRate !== '') {
    const numCurrent = Number(currentRate);
    if (Number.isFinite(numCurrent) && numCurrent > 0 && !rateSet.has(numCurrent)) {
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

const resolveTaxSlabSubLabel = (slab: TaxRateItem): string | undefined => {
  if (slab.label && slab.label.trim()) return slab.label.trim();
  const hasSplit =
    typeof slab.igst === 'number' ||
    typeof slab.cgst === 'number' ||
    typeof slab.sgst === 'number';
  if (!hasSplit) return undefined;
  const igst = slab.igst ?? slab.rate;
  const cgst = slab.cgst ?? slab.rate / 2;
  const sgst = slab.sgst ?? slab.rate / 2;
  return `IGST@${igst}%, CGST@${cgst}%, SGST@${sgst}%`;
};

/**
 * Builds tax dropdown options for product forms (`AddItemModal`, `InventoryProductsView`, `PurchaseOrderView` quick-add)
 * strictly from API tax slabs (`name`, `rate`, split `label`, `isDefault`), with zero hardcoded options
 * and preserving saved legacy slabs only when editing an older item.
 */
export const buildProductTaxSelectOptions = (
  taxRates: TaxRateItem[],
  currentValue?: string | null,
): ProductTaxOption[] => {
  const options: ProductTaxOption[] = [];

  for (const slab of taxRates) {
    const val = formatProductTaxRateValue(slab.rate);
    const trimmedName = slab.name?.trim();
    const displayLabel = trimmedName
      ? trimmedName.includes('%')
        ? trimmedName
        : `${trimmedName} (${slab.rate}%)`
      : val;
    const subLabel = resolveTaxSlabSubLabel(slab);
    options.push({
      id: slab.id,
      value: val,
      label: displayLabel,
      ...(subLabel ? { subLabel } : {}),
      ...(slab.isDefault ? { badge: 'Default' } : {}),
      rate: slab.rate,
    });
  }

  if (
    currentValue &&
    currentValue !== 'None' &&
    !options.some((opt) => opt.value === currentValue)
  ) {
    options.push({
      value: currentValue,
      label: `${currentValue} (old slab)`,
    });
  }

  return options;
};
