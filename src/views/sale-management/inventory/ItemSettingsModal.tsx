import React, { useEffect, useMemo, useState } from "react";
import { AlertTriangle, ArrowLeft, Check, RotateCcw, Search, X } from "lucide-react";
import { ItemSettingsPanel } from "./ItemSettingsPanel";
import { toast } from "../../../utils/toast";
import {
  normalizeCustomFieldConfig,
  validateItemSettings,
} from "./mrpPricingUtils";

export { normalizeCustomFieldConfig, validateItemSettings };

export type ItemCustomFieldType = "text" | "number" | "date";

export interface ItemCustomFieldConfig {
  id: string;
  name: string;
  type: ItemCustomFieldType;
  required: boolean;
  enabled: boolean;
  showInPrint: boolean;
}

export type ExpDateFormat = "mm/yy" | "dd/mm/yy" | "mm/yyyy" | "dd/mm/yyyy";
export type MfgDateFormat = "dd/mm/yy" | "mm/yy" | "dd/mm/yyyy";

export interface ItemSettingsConfig {
  // Column 1: Item Settings
  enableItem: boolean;
  stockMaintenance: boolean;
  manufacturing: boolean;
  showLowStockDialog: boolean;
  itemUnits: boolean;
  defaultUnitEnabled: boolean;
  defaultUnitId: string;
  defaultUnitLabel: string;
  itemCategory: boolean;
  partyWiseItemRate: boolean;
  description: boolean;
  descriptionLabel: string;
  itemWiseTax: boolean;
  hsnSacCode: boolean;
  itemWiseDiscount: boolean;
  updateSalePriceFromTxn: boolean;
  quantityDecimalPlaces: number;
  wholesalePrice: boolean;

  // Column 2: Additional Item Fields -> MRP/Price
  mrpEnabled: boolean;
  mrpLabel: string;
  calculateSalePriceFromMrpDisc: boolean;
  useMrpForBatchTracking: boolean;
  calculateTaxOnMrp: boolean;

  // Column 2: Additional Item Fields -> Serial No. Tracking
  serialNoEnabled: boolean;
  serialNoLabel: string;

  // Column 2: Additional Item Fields -> Batch Tracking
  batchNoEnabled: boolean;
  batchNoLabel: string;
  expDateEnabled: boolean;
  expDateFormat: ExpDateFormat;
  expDateLabel: string;
  mfgDateEnabled: boolean;
  mfgDateFormat: MfgDateFormat;
  mfgDateLabel: string;
  modelNoEnabled: boolean;
  modelNoLabel: string;
  sizeEnabled: boolean;
  sizeLabel: string;

  // Column 3: Item Custom Fields
  customFields: ItemCustomFieldConfig[];
}

export const DEFAULT_ITEM_SETTINGS: ItemSettingsConfig = {
  enableItem: true,
  stockMaintenance: true,
  manufacturing: false,
  showLowStockDialog: true,
  itemUnits: true,
  defaultUnitEnabled: false,
  defaultUnitId: "",
  defaultUnitLabel: "",
  itemCategory: true,
  partyWiseItemRate: false,
  description: false,
  descriptionLabel: "Description",
  itemWiseTax: true,
  hsnSacCode: true,
  itemWiseDiscount: true,
  updateSalePriceFromTxn: true,
  quantityDecimalPlaces: 2,
  wholesalePrice: true,

  mrpEnabled: true,
  mrpLabel: "MRP",
  calculateSalePriceFromMrpDisc: true,
  useMrpForBatchTracking: false,
  calculateTaxOnMrp: true,

  serialNoEnabled: false,
  serialNoLabel: "Serial No.",

  batchNoEnabled: true,
  batchNoLabel: "Batch No.",
  expDateEnabled: true,
  expDateFormat: "mm/yy",
  expDateLabel: "Exp. Date",
  mfgDateEnabled: true,
  mfgDateFormat: "dd/mm/yy",
  mfgDateLabel: "Mfg. Date",
  modelNoEnabled: false,
  modelNoLabel: "Model No.",
  sizeEnabled: false,
  sizeLabel: "Size",

  customFields: [
    { id: "cf-color", name: "Color", type: "text", required: false, enabled: false, showInPrint: true },
    { id: "cf-brand", name: "Brand", type: "text", required: false, enabled: false, showInPrint: true },
    { id: "cf-hsn", name: "HSN/SAC Code", type: "text", required: false, enabled: false, showInPrint: true },
  ],
};

const STORAGE_KEY = "yaa_crm_item_settings_v1";
const SETTINGS_UPDATED_EVENT = "yaa-item-settings-updated";

export function loadItemSettings(): ItemSettingsConfig {
  try {
    if (typeof window === "undefined") return DEFAULT_ITEM_SETTINGS;
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_ITEM_SETTINGS;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return DEFAULT_ITEM_SETTINGS;
    return {
      ...DEFAULT_ITEM_SETTINGS,
      ...parsed,
      manufacturing: false,
      defaultUnitEnabled: false,
      description: false,
      useMrpForBatchTracking: false,
      serialNoEnabled: false,
      modelNoEnabled: false,
      sizeEnabled: false,
      quantityDecimalPlaces: Math.min(
        5,
        Math.max(0, Number(parsed.quantityDecimalPlaces ?? 2) || 0),
      ),
      customFields: Array.isArray(parsed.customFields)
        ? parsed.customFields
            .map((cf: any, idx: number) => normalizeCustomFieldConfig(cf, idx))
            .filter((cf: ItemCustomFieldConfig) => Boolean(cf.name))
        : DEFAULT_ITEM_SETTINGS.customFields,
    };
  } catch {
    return DEFAULT_ITEM_SETTINGS;
  }
}

export function saveItemSettings(next: ItemSettingsConfig): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(
      new CustomEvent<ItemSettingsConfig>(SETTINGS_UPDATED_EVENT, {
        detail: next,
      }),
    );
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export function useItemSettings(): [
  ItemSettingsConfig,
  (
    updater:
      | ItemSettingsConfig
      | ((prev: ItemSettingsConfig) => ItemSettingsConfig),
  ) => void,
] {
  const [settings, setSettingsState] = useState<ItemSettingsConfig>(() =>
    loadItemSettings(),
  );

  useEffect(() => {
    const handleSync = (e: Event) => {
      const detail = (e as CustomEvent<ItemSettingsConfig>).detail;
      setSettingsState(detail || loadItemSettings());
    };
    window.addEventListener(SETTINGS_UPDATED_EVENT, handleSync);
    return () => window.removeEventListener(SETTINGS_UPDATED_EVENT, handleSync);
  }, []);

  const updateSettings = (
    updater:
      | ItemSettingsConfig
      | ((prev: ItemSettingsConfig) => ItemSettingsConfig),
  ) => {
    setSettingsState((prev) => {
      const next = typeof updater === "function" ? updater(prev) : updater;
      saveItemSettings(next);
      return next;
    });
  };

  return [settings, updateSettings];
}

export interface ItemSettingsUnitOption {
  id: string;
  label: string;
}

interface ItemSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings?: ItemSettingsConfig;
  onChange?: (
    updater:
      | ItemSettingsConfig
      | ((prev: ItemSettingsConfig) => ItemSettingsConfig),
  ) => void;
  unitOptions?: ItemSettingsUnitOption[];
}

export const ItemSettingsModal: React.FC<ItemSettingsModalProps> = ({
  isOpen,
  onClose,
  settings: propSettings,
  onChange: propOnChange,
  unitOptions = [],
}) => {
  const [storedSettings, setStoredSettings] = useItemSettings();
  const committedSettings = propSettings ?? storedSettings;
  const commitSettings = propOnChange ?? setStoredSettings;

  const [draftSettings, setDraftSettings] = useState<ItemSettingsConfig>(committedSettings);
  const [baselineSnapshot, setBaselineSnapshot] = useState<string>(() =>
    JSON.stringify(committedSettings),
  );
  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [confirmDiscardOpen, setConfirmDiscardOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [showSearch, setShowSearch] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setDraftSettings(committedSettings);
      setBaselineSnapshot(JSON.stringify(committedSettings));
      setValidationErrors({});
      setConfirmResetOpen(false);
      setConfirmDiscardOpen(false);
    } else {
      setSearchQuery("");
      setShowSearch(false);
      setConfirmResetOpen(false);
      setConfirmDiscardOpen(false);
    }
    // Re-sync draft only when modal opens/closes so mid-edit typing is preserved.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  const hasUnsavedChanges = useMemo(
    () => JSON.stringify(draftSettings) !== baselineSnapshot,
    [draftSettings, baselineSnapshot],
  );

  const handleRequestClose = () => {
    if (hasUnsavedChanges) {
      setConfirmDiscardOpen(true);
      return;
    }
    onClose();
  };

  const handleSaveAndClose = (): boolean => {
    const errors = validateItemSettings(draftSettings);
    if (Object.keys(errors).length > 0) {
      setValidationErrors(errors);
      toast.error(Object.values(errors)[0] || "Please fix validation errors before saving.");
      return false;
    }
    const normalized: ItemSettingsConfig = {
      ...draftSettings,
      mrpLabel: String(draftSettings.mrpLabel || "MRP").trim(),
      batchNoLabel: String(draftSettings.batchNoLabel || "Batch No.").trim(),
      expDateLabel: String(draftSettings.expDateLabel || "Exp. Date").trim(),
      mfgDateLabel: String(draftSettings.mfgDateLabel || "Mfg. Date").trim(),
      customFields: (draftSettings.customFields || []).map((cf, idx) =>
        normalizeCustomFieldConfig(cf, idx),
      ),
    };
    commitSettings(normalized);
    setValidationErrors({});
    toast.success("Item settings saved and applied.");
    onClose();
    return true;
  };

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        if (confirmResetOpen) setConfirmResetOpen(false);
        else if (confirmDiscardOpen) setConfirmDiscardOpen(false);
        else handleRequestClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, hasUnsavedChanges, confirmResetOpen, confirmDiscardOpen]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-60 flex items-center justify-center p-2.5 sm:p-4 bg-slate-950/60 backdrop-blur-xs animate-in fade-in duration-100"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleRequestClose();
      }}
    >
      <div className="relative w-full max-w-6xl bg-white rounded-xl sm:rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92dvh] animate-in zoom-in-95 duration-100 my-auto">
        {/* Header */}
        <div
          className="px-4 sm:px-6 py-3.5 sm:py-4 text-white shrink-0 space-y-2.5"
          style={{
            background: "linear-gradient(135deg, #2D056E 0%, #4A11AF 55%, #6D28D9 100%)",
          }}
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={handleRequestClose}
                className="p-1.5 -ml-1 rounded-xl text-white hover:bg-white/20 active:scale-95 transition-all cursor-pointer flex items-center justify-center shrink-0"
                title="Back"
                aria-label="Back"
              >
                <ArrowLeft className="w-5 h-5 stroke-[2.5]" />
              </button>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h3 className="text-base sm:text-lg font-bold tracking-tight text-white truncate">
                    Item Settings
                  </h3>
                  {hasUnsavedChanges && (
                    <span className="px-2 py-0.5 rounded-full bg-amber-300/20 border border-amber-200/40 text-amber-100 text-[10px] font-bold">
                      Unsaved
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-white/85 font-medium truncate">
                  Configure item behavior, MRP/Price, serial &amp; batch tracking, and custom fields
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setShowSearch((prev) => !prev);
                if (showSearch) setSearchQuery("");
              }}
              className="p-1.5 rounded-xl text-white/85 hover:text-white hover:bg-white/15 transition-colors cursor-pointer shrink-0"
              title="Search settings"
              aria-label="Search settings"
            >
              {showSearch ? <X className="w-5 h-5" /> : <Search className="w-5 h-5" />}
            </button>
          </div>

          {showSearch && (
            <div className="relative">
              <Search className="w-4 h-4 text-white/70 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search item settings..."
                className="w-full h-9 pl-9 pr-3 rounded-xl bg-white/15 border border-white/25 text-xs sm:text-[13px] text-white placeholder:text-white/70 outline-none focus:bg-white/20 focus:border-white/40"
              />
            </div>
          )}
        </div>

        {/* 3-Column Item Settings Body */}
        <div className="flex-1 overflow-y-auto bg-slate-50/70 p-4 sm:p-6">
          <ItemSettingsPanel
            settings={draftSettings}
            onChange={(updater) => {
              setValidationErrors({});
              setDraftSettings((prev) =>
                typeof updater === "function" ? updater(prev) : updater,
              );
            }}
            unitOptions={unitOptions}
            searchQuery={searchQuery}
            validationErrors={validationErrors}
          />
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setConfirmResetOpen(true)}
            className="h-9 px-3.5 rounded-xl border border-slate-200 hover:border-slate-300 bg-white text-xs font-bold text-slate-600 hover:bg-slate-50 flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Defaults</span>
          </button>
          <button
            type="button"
            onClick={handleSaveAndClose}
            className="h-9 px-5 rounded-xl bg-[#33077C] hover:bg-[#4309A2] text-white text-xs font-bold shadow-sm flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Check className="w-4 h-4 stroke-[2.5]" />
            <span>Done</span>
          </button>
        </div>

        {/* Confirmation Dialog: Reset Defaults */}
        {confirmResetOpen && (
          <div className="fixed inset-0 z-70 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-xs">
            <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-sm w-full p-5 space-y-4">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-600 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-slate-900">
                    Reset to Default Settings?
                  </h4>
                  <p className="text-xs text-slate-500 mt-1">
                    All Item Settings, custom labels, date formats, and custom fields will be restored to default values. Click Done afterward to apply.
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setConfirmResetOpen(false)}
                  className="h-8 px-3.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDraftSettings(DEFAULT_ITEM_SETTINGS);
                    setValidationErrors({});
                    setConfirmResetOpen(false);
                    toast.info("Defaults staged. Click Done to save changes.");
                  }}
                  className="h-8 px-3.5 rounded-xl bg-[#33077C] hover:bg-[#4309A2] text-white text-xs font-bold cursor-pointer"
                >
                  Reset Defaults
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Confirmation Dialog: Unsaved Changes */}
        {confirmDiscardOpen && (
          <div className="fixed inset-0 z-70 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-xs">
            <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-sm w-full p-5 space-y-4">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-purple-100 text-[#33077C] flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-slate-900">
                    Unsaved Item Settings
                  </h4>
                  <p className="text-xs text-slate-500 mt-1">
                    You have modified Item Settings without saving. Save before closing or discard your changes?
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-end gap-2 flex-wrap pt-1">
                <button
                  type="button"
                  onClick={() => setConfirmDiscardOpen(false)}
                  className="h-8 px-3 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Keep Editing
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setConfirmDiscardOpen(false);
                    onClose();
                  }}
                  className="h-8 px-3 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 text-xs font-bold cursor-pointer"
                >
                  Discard
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setConfirmDiscardOpen(false);
                    handleSaveAndClose();
                  }}
                  className="h-8 px-3.5 rounded-xl bg-[#33077C] hover:bg-[#4309A2] text-white text-xs font-bold cursor-pointer"
                >
                  Save &amp; Close
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
