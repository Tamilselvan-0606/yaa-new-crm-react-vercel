import React, { useEffect } from "react";
import { Loader2, Package, RotateCcw, Save } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import {
  DEFAULT_ITEM_SETTINGS,
  saveItemSettings,
  useItemSettings,
  validateItemSettings,
} from "../sale-management/inventory/ItemSettingsModal";
import { ItemSettingsPanel } from "../sale-management/inventory/ItemSettingsPanel";
import {
  useGetItemSettingsQuery,
  useResetItemSettingsMutation,
  useUpdateItemSettingsMutation,
} from "../../api/platform/itemSettingsApi";
import { getApiErrorMessage } from "../../utils/formValidation";

export const ItemSettingsTabPanel: React.FC = () => {
  const { isAdmin, isSuperAdmin, showToast } = useAuth();
  const canManageSettings = Boolean(isAdmin || isSuperAdmin);

  const [itemCfg, setItemCfg] = useItemSettings();
  const { data: itemSettingsRes } = useGetItemSettingsQuery(undefined, {
    skip: !canManageSettings,
  });
  const [updateItemSettings, { isLoading: isSavingItemSettings }] =
    useUpdateItemSettingsMutation();
  const [resetItemSettings, { isLoading: isResettingItemSettings }] =
    useResetItemSettingsMutation();

  useEffect(() => {
    const serverCfg = itemSettingsRes?.data;
    if (!serverCfg) return;
    const merged = { ...DEFAULT_ITEM_SETTINGS, ...serverCfg };
    setItemCfg(merged);
    saveItemSettings(merged);
  }, [itemSettingsRes]);

  const handleSaveItemSettings = async () => {
    if (!isAdmin) return;
    const errs = validateItemSettings(itemCfg);
    const firstErr = Object.values(errs)[0];
    if (firstErr) {
      showToast("error", "Validation Error", firstErr);
      return;
    }
    try {
      const res = await updateItemSettings(itemCfg).unwrap();
      if (res?.data) {
        const merged = { ...DEFAULT_ITEM_SETTINGS, ...res.data };
        setItemCfg(merged);
        saveItemSettings(merged);
      }
      showToast(
        "success",
        "Item Settings Saved",
        res?.message || "Item settings updated successfully.",
      );
    } catch (err) {
      showToast(
        "error",
        "Save Failed",
        getApiErrorMessage(err, "Failed to save item settings."),
      );
    }
  };

  const handleResetItemSettings = async () => {
    if (!isAdmin) return;
    try {
      const res = await resetItemSettings().unwrap();
      const next = { ...DEFAULT_ITEM_SETTINGS, ...(res?.data || {}) };
      setItemCfg(next);
      saveItemSettings(next);
      showToast(
        "success",
        "Item Settings Reset",
        res?.message || "Item settings restored to defaults.",
      );
    } catch (err) {
      showToast(
        "error",
        "Reset Failed",
        getApiErrorMessage(err, "Failed to reset item settings."),
      );
    }
  };

  return (
    <div className="space-y-6">
      {/* Tab Header Card */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div>
          <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Package className="w-5 h-5 text-[#33077C]" />
            Item Settings
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Configure inventory parameters, units, categories, pricing,
            batch/serial tracking, and custom item attributes.
          </p>
        </div>
        <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
          <button
            type="button"
            disabled={isResettingItemSettings || isSavingItemSettings}
            onClick={() => void handleResetItemSettings()}
            className="h-9 sm:h-10 px-3.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-semibold rounded-xl inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            {isResettingItemSettings ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <RotateCcw className="w-3.5 h-3.5" />
            )}
            <span>{isResettingItemSettings ? "Resetting..." : "Reset"}</span>
          </button>
          <button
            type="button"
            disabled={isSavingItemSettings || isResettingItemSettings}
            onClick={() => void handleSaveItemSettings()}
            className="h-9 sm:h-10 px-4 sm:px-5 bg-[#33077C] hover:bg-[#432eb5] text-white text-xs sm:text-[13px] font-bold rounded-xl shadow-md hover:shadow-lg transition-all active:scale-[0.98] inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            {isSavingItemSettings ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            <span>{isSavingItemSettings ? "Saving..." : "Save Changes"}</span>
          </button>
        </div>
      </div>

      {/* Shared 3-Column Item Settings Layout */}
      <ItemSettingsPanel settings={itemCfg} onChange={setItemCfg} />
    </div>
  );
};
