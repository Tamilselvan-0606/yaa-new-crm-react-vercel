import React, { useMemo } from 'react';
import { SearchableSelect, SearchableOption } from '../SearchableSelect';
import { TaxRateOptionRow } from './TaxRateOptionRow';
import { useSaleTaxConfig } from '../../../hooks/useSaleTaxConfig';
import { formatProductTaxRateValue } from '../../../api/platform/taxSettingsHelpers';
import type { TaxRateItem } from '../../../api/platform/taxSettingsTypes';

export interface TaxRateSearchableSelectProps {
  value: string;
  onChange: (value: string, slab?: TaxRateItem) => void;
  /** `'product'` stores canonical `GST @ X%` values; `'rate'` stores numeric string rates (`'18'`). */
  valueType?: 'product' | 'rate';
  label?: string;
  required?: boolean;
  labelClassName?: string;
  disabled?: boolean;
  error?: boolean | string;
  placeholder?: string;
  className?: string;
  triggerClassName?: string;
  size?: 'sm' | 'md' | 'lg';
  allowClear?: boolean;
  /** Shows short percentage text (e.g. `18%`) in narrow table-cell triggers while keeping full TaxRateOptionRow in the menu. */
  compactTrigger?: boolean;
}

/**
 * Searchable Tax Rate dropdown matching ProductSearchableSelect & CustomerSearchableSelect UX,
 * populated strictly from `GET /settings/taxes` (`taxRates`).
 */
export const TaxRateSearchableSelect: React.FC<TaxRateSearchableSelectProps> = ({
  value,
  onChange,
  valueType = 'product',
  label,
  required = false,
  labelClassName = 'text-xs sm:text-[13px] font-medium text-slate-500',
  disabled = false,
  error = false,
  placeholder = 'Select or search tax rate...',
  className = '',
  triggerClassName = '',
  size = 'lg',
  allowClear = true,
  compactTrigger = false,
}) => {
  const { taxRates, isLoading } = useSaleTaxConfig();

  const rawTrimmed = value && value !== 'None' ? String(value) : '';
  const hasZeroRateSlab = taxRates.some((slab) => Number(slab.rate) === 0);
  const normalizedValue =
    valueType === 'rate' && rawTrimmed === '0' && !hasZeroRateSlab
      ? ''
      : rawTrimmed;

  const options: SearchableOption[] = useMemo(() => {
    const list: SearchableOption[] = taxRates.map((slab) => {
      const optValue =
        valueType === 'rate'
          ? String(slab.rate)
          : formatProductTaxRateValue(slab.rate);
      const fullLabel = slab.name?.trim()
        ? slab.name.trim().includes('%')
          ? slab.name.trim()
          : `${slab.name.trim()} (${slab.rate}%)`
        : `GST ${slab.rate}%`;
      const displayLabel = compactTrigger ? `${slab.rate}%` : fullLabel;
      const splitSearch = [
        fullLabel,
        `${slab.rate}%`,
        slab.label,
        slab.igst !== undefined ? `IGST ${slab.igst}%` : '',
        slab.cgst !== undefined ? `CGST ${slab.cgst}%` : '',
        slab.sgst !== undefined ? `SGST ${slab.sgst}%` : '',
        slab.isDefault ? 'Default' : '',
      ]
        .filter(Boolean)
        .join(' • ');

      return {
        id: slab.id,
        value: optValue,
        label: displayLabel,
        subLabel: splitSearch,
        customContent: <TaxRateOptionRow slab={slab} />,
        data: slab,
      };
    });

    if (
      normalizedValue &&
      !(valueType === 'rate' && Number(normalizedValue) === 0) &&
      !list.some((o) => o.value === normalizedValue)
    ) {
      const fallbackRate = Number(
        normalizedValue.replace(/[^0-9.]/g, '') || 0,
      );
      const fallbackLabel =
        valueType === 'rate'
          ? `${normalizedValue}% (old slab)`
          : `${normalizedValue} (old slab)`;
      list.push({
        value: normalizedValue,
        label: compactTrigger ? `${fallbackRate}%` : fallbackLabel,
        subLabel: fallbackLabel,
        customContent: (
          <TaxRateOptionRow
            slab={{
              id: `legacy_${normalizedValue}`,
              name: fallbackLabel,
              rate: Number.isFinite(fallbackRate) ? fallbackRate : 0,
              active: true,
            }}
          />
        ),
      });
    }

    return list;
  }, [taxRates, valueType, normalizedValue, compactTrigger]);

  const selectedItemOption = useMemo(() => {
    if (!normalizedValue) return undefined;
    return options.find((o) => o.value === normalizedValue);
  }, [options, normalizedValue]);

  const hasError = Boolean(error);
  const resolvedTriggerCls = `${
    hasError
      ? '!border-rose-400 !ring-2 !ring-rose-100 hover:!border-rose-400'
      : ''
  } ${triggerClassName}`.trim();

  const selectEl = (
    <SearchableSelect
      value={normalizedValue}
      onChange={(val, opt) => onChange(val, opt?.data)}
      options={options}
      selectedItem={selectedItemOption}
      isLoading={isLoading}
      placeholder={placeholder}
      emptyText="No tax rates configured in Settings"
      disabled={disabled}
      className={className}
      triggerClassName={resolvedTriggerCls}
      size={size}
      allowClear={allowClear}
      countLabel={{ singular: 'tax rate', plural: 'tax rates' }}
      totalCount={options.length}
    />
  );

  if (!label) {
    return selectEl;
  }

  return (
    <div>
      <div className="flex items-center justify-between gap-2 mb-1.5 min-h-[20px]">
        <label className={`${labelClassName} leading-5 whitespace-nowrap min-w-0 truncate`}>
          {label} {required && <span className="text-rose-500 font-bold">*</span>}
        </label>
      </div>
      {selectEl}
    </div>
  );
};
