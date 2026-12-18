import React, { useMemo } from "react";
import { CustomSelect, type SelectOption } from "./CustomSelect";
import {
  DEFAULT_FALLBACK_GST_RATES,
  buildTransactionGstRateOptions,
} from "../../api/platform/taxSettingsHelpers";
import { useSaleTaxConfig } from "../../hooks/useSaleTaxConfig";

export const STANDARD_GST_RATES = DEFAULT_FALLBACK_GST_RATES;

interface GstRateSelectProps {
  value: number | string | undefined;
  onChange: (rate: number) => void;
  disabled?: boolean;
  error?: boolean;
  triggerClassName?: string;
}

/** GST percentage selector backed by GET /platform/settings/taxes (`taxRates`). */
export const GstRateSelect: React.FC<GstRateSelectProps> = ({
  value,
  onChange,
  disabled = false,
  error = false,
  triggerClassName = "",
}) => {
  const { taxRates, isLoaded } = useSaleTaxConfig();
  const numericRate = Number(value ?? 0);
  const displayRate = Number.isFinite(numericRate) ? numericRate : 0;

  const options = useMemo<SelectOption[]>(
    () => buildTransactionGstRateOptions(taxRates, displayRate, !isLoaded),
    [taxRates, displayRate, isLoaded],
  );

  return (
    <CustomSelect
      disabled={disabled}
      error={error}
      value={disabled ? "0" : String(displayRate)}
      onChange={(val) => onChange(Number(val))}
      options={options}
      placeholder="0%"
      size="sm"
      triggerClassName={
        triggerClassName ||
        "!h-10 !rounded-xl !border-slate-200 hover:!border-slate-300 font-semibold justify-center"
      }
    />
  );
};
