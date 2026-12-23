import React from 'react';
import type { TaxRateItem } from '../../../api/platform/taxSettingsTypes';

export interface TaxRateOptionRowProps {
  slab: TaxRateItem;
}

/**
 * Rich tax rate option row matching ProductOptionRow / CustomerSearchableSelect card design,
 * displaying all details from `GET /settings/taxes` (`name`, `rate`, `igst`/`cgst`/`sgst` or `label`,
 * `active` status, and `isDefault` badge).
 */
export const TaxRateOptionRow: React.FC<TaxRateOptionRowProps> = ({ slab }) => {
  const rateNum = Number(slab.rate ?? 0);
  const igst = slab.igst ?? rateNum;
  const cgst = slab.cgst ?? Math.round((rateNum / 2) * 1000) / 1000;
  const sgst = slab.sgst ?? Math.round((rateNum / 2) * 1000) / 1000;
  const isInactive = slab.active === false;
  const splitLabel =
    slab.label?.trim() || `IGST@${igst}%, CGST@${cgst}%, SGST@${sgst}%`;

  return (
    <div className="w-full flex items-center gap-2.5 text-xs text-left">
      <div className="w-8 h-8 rounded-full bg-purple-100 text-[#33077C] font-bold text-[11px] flex items-center justify-center shrink-0 border border-purple-200/60 tabular-nums">
        {rateNum}%
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="font-bold text-slate-900 truncate">
            {slab.name || `GST ${rateNum}%`}
          </span>
          <span
            className={`text-[10px] px-2 py-0.5 rounded-full font-semibold border ${
              isInactive
                ? 'bg-rose-50 text-rose-700 border-rose-200/60'
                : 'bg-emerald-50 text-emerald-700 border-emerald-200/60'
            }`}
          >
            {isInactive ? 'Inactive' : 'Active'}
          </span>
          {slab.isDefault && (
            <span className="text-[10px] px-2 py-0.5 rounded-full font-semibold bg-purple-50 text-[#33077C] border border-purple-200/70">
              Default
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 text-[11px] text-slate-500 mt-0.5 flex-wrap font-mono">
          <span>{splitLabel}</span>
        </div>
      </div>
    </div>
  );
};
