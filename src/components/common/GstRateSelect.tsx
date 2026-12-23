import React from "react";
import { TaxRateSearchableSelect } from "./paginated-select/TaxRateSearchableSelect";

interface GstRateSelectProps {
  value: number | string | undefined;
  onChange: (rate: number) => void;
  disabled?: boolean;
  error?: boolean;
  triggerClassName?: string;
}

/** GST percentage selector backed by GET /platform/settings/taxes (`taxRates`) with rich dropdown UI. */
export const GstRateSelect: React.FC<GstRateSelectProps> = ({
  value,
  onChange,
  disabled = false,
  error = false,
  triggerClassName = "",
}) => {
  const numericRate = Number(value ?? 0);
  const displayRate = Number.isFinite(numericRate) ? numericRate : 0;

  return (
    <TaxRateSearchableSelect
      valueType="rate"
      compactTrigger
      disabled={disabled}
      error={error}
      value={disabled ? "0" : String(displayRate)}
      onChange={(val) => onChange(val ? Number(val) : 0)}
      placeholder="0%"
      size="sm"
      allowClear={!disabled}
      triggerClassName={
        triggerClassName ||
        "!h-10 !rounded-xl !border-slate-200 hover:!border-slate-300 font-semibold"
      }
    />
  );
};
