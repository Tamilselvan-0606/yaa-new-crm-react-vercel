import React from "react";
import { Factory, Layers, Tag } from "lucide-react";
import type { ItemSettingsConfig } from "./ItemSettingsModal";
import { sanitizeDecimalInput } from "./mrpPricingUtils";
import { DateInput } from "../../../components/common/DateInput";
import { FormError } from "../../../components/common/FormError";
import { BatchPrefixInput } from "../utils/BatchPrefixInput";
import {
  FormLabel,
  FORM_INPUT_CLS,
  FORM_INPUT_ERROR_CLS,
  FORM_TEXTAREA_CLS,
} from "../utils/formUtils";

interface ItemDynamicSettingsFieldsProps {
  itemSettings: ItemSettingsConfig;
  itemType: "Product" | "Service";
  showStockFields: boolean;
  // Batch & Serial fields
  batchNo?: string;
  mfgDate?: string;
  expDate?: string;
  modelNo?: string;
  size?: string;
  batchMrp?: string | number;
  serialNo?: string;
  batchNoError?: string;
  expDateError?: string;
  customFieldErrors?: Record<string, string>;
  batchNoInputProps?: React.InputHTMLAttributes<HTMLInputElement>;
  expDateWrapperProps?: Record<string, any>;
  onBatchNoChange: (val: string) => void;
  onMfgDateChange: (val: string) => void;
  onExpDateChange: (val: string) => void;
  onModelNoChange: (val: string) => void;
  onSizeChange: (val: string) => void;
  onBatchMrpChange: (val: string) => void;
  onSerialNoChange: (val: string) => void;
  // Manufacturing fields
  manufacturingCost?: string | number;
  rawMaterialNotes?: string;
  onManufacturingCostChange: (val: string) => void;
  onRawMaterialNotesChange: (val: string) => void;
  // Item Custom Fields
  customFieldValues?: Record<string, string>;
  onCustomFieldValueChange: (fieldName: string, val: string) => void;
}

/**
 * Shared dynamic fields section driven by Item Settings:
 * - Batch & Lot Tracking (Batch No., Mfg Date, Exp Date, Batch MRP)
 * - Manufacturing (Manufacturing Cost & Raw Material Notes)
 * - Item Custom Fields (all user-configured fields from Item Settings)
 */
export const ItemDynamicSettingsFields: React.FC<
  ItemDynamicSettingsFieldsProps
> = ({
  itemSettings,
  itemType,
  showStockFields,
  batchNo,
  mfgDate,
  expDate,
  batchMrp,
  batchNoError,
  expDateError,
  customFieldErrors = {},
  batchNoInputProps,
  expDateWrapperProps,
  onBatchNoChange,
  onMfgDateChange,
  onExpDateChange,
  manufacturingCost,
  rawMaterialNotes,
  onManufacturingCostChange,
  onRawMaterialNotesChange,
  customFieldValues = {},
  onCustomFieldValueChange,
}) => {
  const isProduct = itemType === "Product";

  const showBatchCard =
    isProduct &&
    showStockFields &&
    (Boolean(itemSettings.batchNoEnabled) ||
      Boolean(itemSettings.mfgDateEnabled) ||
      Boolean(itemSettings.expDateEnabled));

  const showManufacturingCard =
    isProduct && Boolean(itemSettings.manufacturing);
  const customFields = (itemSettings.customFields || []).filter((cf) =>
    Boolean(cf.enabled),
  );

  if (!showBatchCard && !showManufacturingCard && customFields.length === 0) {
    return null;
  }

  return (
    <div className="space-y-4">
      {/* Batch & Lot Tracking Card */}
      {showBatchCard && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary-text flex items-center justify-center font-bold shrink-0">
              <Tag className="w-4.5 h-4.5 text-primary-text" />
            </div>
            <div>
              <h4 className="text-xs sm:text-sm font-bold text-slate-900">
                Batch &amp; Lot Tracking
              </h4>
              <p className="text-[11px] text-slate-500 font-medium mt-0.5">
                Configured batch tracking attributes for inventory management.
              </p>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-3 gap-4">
            {itemSettings.batchNoEnabled && (
              <div>
                <FormLabel>
                  {itemSettings.batchNoLabel?.trim() || "Batch No."}
                </FormLabel>
                <BatchPrefixInput
                  value={batchNo}
                  onChange={onBatchNoChange}
                  inputProps={batchNoInputProps}
                  className={FORM_INPUT_CLS}
                />
                <FormError message={batchNoError} showIcon />
                <span className="text-[10px] text-slate-400 mt-1 block">
                  Batch code identifier
                </span>
              </div>
            )}

            {itemSettings.mfgDateEnabled && (
              <div>
                <FormLabel>
                  {itemSettings.mfgDateLabel?.trim() || "Mfg. Date"}
                </FormLabel>
                <DateInput value={mfgDate || ""} onChange={onMfgDateChange} />
                <span className="text-[10px] text-slate-400 mt-1 block">
                  Format: {itemSettings.mfgDateFormat || "dd/mm/yy"}
                </span>
              </div>
            )}

            {itemSettings.expDateEnabled && (
              <div {...(expDateWrapperProps || {})}>
                <FormLabel>
                  {itemSettings.expDateLabel?.trim() || "Exp. Date"}
                </FormLabel>
                <DateInput value={expDate || ""} onChange={onExpDateChange} />
                <FormError message={expDateError} showIcon />
                <span className="text-[10px] text-slate-400 mt-1 block">
                  Format: {itemSettings.expDateFormat || "mm/yy"}
                </span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Manufacturing Card */}
      {showManufacturingCard && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary-text flex items-center justify-center font-bold shrink-0">
              <Factory className="w-4.5 h-4.5 text-primary-text" />
            </div>
            <div>
              <h4 className="text-xs sm:text-sm font-bold text-slate-900">
                Manufacturing &amp; BOM
              </h4>
              <p className="text-[11px] text-slate-500 font-medium mt-0.5">
                Configure production cost and raw material details.
              </p>
            </div>
          </div>
          <div className="pt-2 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <FormLabel>Manufacturing Cost (₹)</FormLabel>
              <input
                type="text"
                inputMode="decimal"
                placeholder="0.00"
                value={manufacturingCost ?? ""}
                onChange={(e) =>
                  onManufacturingCostChange(
                    sanitizeDecimalInput(e.target.value),
                  )
                }
                className={FORM_INPUT_CLS}
              />
            </div>
            <div>
              <FormLabel>Raw Materials / BOM Notes</FormLabel>
              <textarea
                rows={1}
                placeholder="e.g. Steel 2kg, Screw 4pcs"
                value={rawMaterialNotes ?? ""}
                onChange={(e) => onRawMaterialNotesChange(e.target.value)}
                className={FORM_TEXTAREA_CLS}
              />
            </div>
          </div>
        </div>
      )}

      {/* Item Custom Fields Card */}
      {customFields.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary-text flex items-center justify-center font-bold shrink-0">
              <Layers className="w-4.5 h-4.5 text-primary-text" />
            </div>
            <div>
              <h4 className="text-xs sm:text-sm font-bold text-slate-900">
                Item Custom Fields
              </h4>
              <p className="text-[11px] text-slate-500 font-medium mt-0.5">
                Custom attributes configured in Item Settings.
              </p>
            </div>
          </div>
          <div className="pt-2 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {customFields.map((cf) => {
              const err = customFieldErrors[`customField:${cf.name}`];
              const val = customFieldValues[cf.name] ?? "";
              const fieldType = cf.type || "text";
              return (
                <div key={cf.id}>
                  <FormLabel required={Boolean(cf.required)}>
                    {cf.name}
                    {cf.showInPrint ? (
                      <span className="ml-1.5 text-[10px] font-medium text-primary-text">
                        (Print)
                      </span>
                    ) : null}
                  </FormLabel>
                  {fieldType === "date" ? (
                    <DateInput
                      value={val}
                      onChange={(next) => onCustomFieldValueChange(cf.name, next)}
                    />
                  ) : fieldType === "number" ? (
                    <input
                      type="text"
                      inputMode="decimal"
                      placeholder={`Enter ${cf.name}`}
                      value={val}
                      onChange={(e) =>
                        onCustomFieldValueChange(
                          cf.name,
                          sanitizeDecimalInput(e.target.value),
                        )
                      }
                      className={err ? FORM_INPUT_ERROR_CLS : FORM_INPUT_CLS}
                    />
                  ) : (
                    <input
                      type="text"
                      placeholder={`Enter ${cf.name}`}
                      value={val}
                      onChange={(e) =>
                        onCustomFieldValueChange(cf.name, e.target.value)
                      }
                      className={err ? FORM_INPUT_ERROR_CLS : FORM_INPUT_CLS}
                    />
                  )}
                  <FormError message={err} showIcon />
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
