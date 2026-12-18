import React from "react";
import { Info } from "lucide-react";
import { ItemSettingsConfig } from "./ItemSettingsModal";
import { computeTaxBasisFromMrp, sanitizeDecimalInput } from "./mrpPricingUtils";

interface MrpPricingCardProps {
  itemSettings: ItemSettingsConfig;
  itemType: "Product" | "Service";
  mrp: string | number | undefined;
  discOnMrpForSale: string | number | undefined;
  discOnMrpForWholesale: string | number | undefined;
  calculateTaxOnMrp: boolean;
  taxRate?: string;
  onMrpChange: (value: string) => void;
  onDiscOnMrpForSaleChange: (value: string) => void;
  onDiscOnMrpForWholesaleChange: (value: string) => void;
  onCalculateTaxOnMrpChange: (checked: boolean) => void;
  mrpError?: string;
  saleDiscError?: string;
  wholesaleDiscError?: string;
}

/**
 * Shared MRP Pricing Card rendered inside Pricing tab of AddItemModal and InventoryProductsView.
 * Captures MRP, Disc. On MRP For Sale (%), Disc. On MRP For Wholesale (%),
 * and Calculate Tax based on MRP checkbox.
 */
export const MrpPricingCard: React.FC<MrpPricingCardProps> = ({
  itemSettings,
  itemType,
  mrp,
  discOnMrpForSale,
  discOnMrpForWholesale,
  calculateTaxOnMrp,
  taxRate,
  onMrpChange,
  onDiscOnMrpForSaleChange,
  onDiscOnMrpForWholesaleChange,
  onCalculateTaxOnMrpChange,
  mrpError,
  saleDiscError,
  wholesaleDiscError,
}) => {
  if (!itemSettings.mrpEnabled) return null;

  const mrpLabel = itemSettings.mrpLabel?.trim() || "MRP";
  const showDiscFields = Boolean(itemSettings.calculateSalePriceFromMrpDisc);
  const showWholesaleDisc =
    showDiscFields &&
    Boolean(itemSettings.wholesalePrice) &&
    itemType === "Product";
  const showTaxCheckbox = Boolean(itemSettings.calculateTaxOnMrp);

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs sm:text-[13px] font-bold text-slate-800">
          {mrpLabel}
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-start">
        {/* MRP Currency Input */}
        <div className="flex flex-col">
          <label className="text-[11px] font-semibold text-slate-500 mb-1.5">
            {mrpLabel}
          </label>
          <div
            className={`relative flex items-center h-11 bg-white rounded-xl transition-all ${
              mrpError
                ? "border border-rose-400 focus-within:border-rose-500 focus-within:ring-4 focus-within:ring-rose-500/10"
                : "border border-slate-200 hover:border-slate-300 focus-within:border-[#4309A2] focus-within:ring-4 focus-within:ring-[#4309A2]/10"
            }`}
          >
            <span className="pl-3.5 pr-1 text-xs font-semibold text-slate-400 select-none">
              ₹
            </span>
            <input
              type="text"
              inputMode="decimal"
              placeholder="0.00"
              value={mrp ?? ""}
              onChange={(e) => onMrpChange(sanitizeDecimalInput(e.target.value))}
              className="flex-1 min-w-0 h-full pr-2 bg-transparent text-xs sm:text-[13px] font-medium text-slate-800 placeholder:text-slate-400 outline-none"
            />
            <span
              title="Maximum Retail Price used for MRP-based pricing & tax calculation"
              className="pr-3 text-slate-400 hover:text-[#33077C] cursor-help shrink-0"
            >
              <Info className="w-3.5 h-3.5" />
            </span>
          </div>
          {mrpError && (
            <p className="text-[11px] font-medium text-rose-500 mt-1">
              {mrpError}
            </p>
          )}
        </div>

        {/* Disc. On MRP For Sale (%) */}
        {showDiscFields && (
          <div className="flex flex-col">
            <label className="text-[11px] font-semibold text-slate-500 mb-1.5 truncate">
              Disc. On {mrpLabel} For Sale (%)
            </label>
            <div
              className={`relative flex items-center h-11 bg-white rounded-xl transition-all ${
                saleDiscError
                  ? "border border-rose-400 focus-within:border-rose-500 focus-within:ring-4 focus-within:ring-rose-500/10"
                  : "border border-slate-200 hover:border-slate-300 focus-within:border-[#4309A2] focus-within:ring-4 focus-within:ring-[#4309A2]/10"
              }`}
            >
              <input
                type="text"
                inputMode="decimal"
                placeholder="0"
                value={discOnMrpForSale ?? ""}
                onChange={(e) =>
                  onDiscOnMrpForSaleChange(sanitizeDecimalInput(e.target.value))
                }
                className="flex-1 min-w-0 h-full px-3 sm:px-3.5 bg-transparent text-xs sm:text-[13px] font-medium text-slate-800 placeholder:text-slate-400 outline-none"
              />
            </div>
            {saleDiscError && (
              <p className="text-[11px] font-medium text-rose-500 mt-1">
                {saleDiscError}
              </p>
            )}
          </div>
        )}

        {/* Disc. On MRP For Wholesale (%) */}
        {showWholesaleDisc && (
          <div className="flex flex-col">
            <label className="text-[11px] font-semibold text-slate-500 mb-1.5 truncate">
              Disc. On {mrpLabel} For Wholesale (%)
            </label>
            <div
              className={`relative flex items-center h-11 bg-white rounded-xl transition-all ${
                wholesaleDiscError
                  ? "border border-rose-400 focus-within:border-rose-500 focus-within:ring-4 focus-within:ring-rose-500/10"
                  : "border border-slate-200 hover:border-slate-300 focus-within:border-[#4309A2] focus-within:ring-4 focus-within:ring-[#4309A2]/10"
              }`}
            >
              <input
                type="text"
                inputMode="decimal"
                placeholder="0"
                value={discOnMrpForWholesale ?? ""}
                onChange={(e) =>
                  onDiscOnMrpForWholesaleChange(
                    sanitizeDecimalInput(e.target.value),
                  )
                }
                className="flex-1 min-w-0 h-full px-3 sm:px-3.5 bg-transparent text-xs sm:text-[13px] font-medium text-slate-800 placeholder:text-slate-400 outline-none"
              />
            </div>
            {wholesaleDiscError && (
              <p className="text-[11px] font-medium text-rose-500 mt-1">
                {wholesaleDiscError}
              </p>
            )}
          </div>
        )}

        {/* Calculate Tax Based on MRP */}
        {showTaxCheckbox && (
          <div className="flex flex-col justify-end lg:pt-5">
            <label
              onClick={(e) => {
                if (window.getSelection()?.toString()) e.preventDefault();
              }}
              className="h-11 inline-flex items-center gap-2.5 cursor-pointer select-text px-1"
            >
              <input
                type="checkbox"
                checked={calculateTaxOnMrp}
                onChange={(e) => onCalculateTaxOnMrpChange(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 accent-[#33077C] cursor-pointer"
              />
              <span className="text-xs sm:text-[13px] font-semibold text-slate-700 whitespace-nowrap">
                Calculate Tax Based on {mrpLabel}
              </span>
            </label>
            {calculateTaxOnMrp &&
              (() => {
                const basis = computeTaxBasisFromMrp(mrp, taxRate);
                if (!basis) return null;
                return (
                  <p className="text-[10px] font-medium text-[#33077C] pl-1">
                    Tax on ₹{basis.mrp.toLocaleString("en-IN")} @ {basis.rate}% = ₹
                    {basis.taxAmount.toLocaleString("en-IN", {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </p>
                );
              })()}
          </div>
        )}
      </div>
    </div>
  );
};
