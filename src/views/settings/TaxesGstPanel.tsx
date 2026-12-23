import React, { useEffect, useMemo, useState } from "react";
import { Edit2, Loader2, Percent, Plus, Save, Trash2, X } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import {
  normalizeTaxSettingsData,
  useCreateTaxRateMutation,
  useDeleteTaxRateMutation,
  useGetTaxRatesQuery,
  useGetTaxSettingsQuery,
  useUpdateTaxRateMutation,
  useUpdateTaxSettingsMutation,
} from "../../api/platform/taxSettingsApi";
import { SettingsInfoPopover } from "../../components/common/SettingsInfoPopover";
import { DeleteConfirmationModal } from "../../components/common/DeleteConfirmationModal";
import { SETTINGS_INFO } from "./settingsInfoData";
import { getApiErrorMessage } from "../../utils/formValidation";
import { Dialog } from '../../ui/dialog';

export const TaxesGstPanel: React.FC = () => {
  const { isAdmin, isSuperAdmin, showToast } = useAuth();
  const canManageSettings = Boolean(isAdmin || isSuperAdmin);

  const [enableGst, setEnableGst] = useState(true);
  const [enableHsnSac, setEnableHsnSac] = useState(true);
  const [enablePlaceOfSupply, setEnablePlaceOfSupply] = useState(true);

  const { data: taxSettingsRes } = useGetTaxSettingsQuery(undefined, {
    skip: !canManageSettings,
  });
  const [updateTaxSettings, { isLoading: isSavingTaxSettings }] =
    useUpdateTaxSettingsMutation();
  const { data: taxRatesRes, isFetching: isFetchingTaxRates } =
    useGetTaxRatesQuery(undefined, {
      skip: !canManageSettings,
    });
  const [createTaxRate, { isLoading: isCreatingTaxRate }] =
    useCreateTaxRateMutation();
  const [updateTaxRate] = useUpdateTaxRateMutation();
  const [deleteTaxRate] = useDeleteTaxRateMutation();

  useEffect(() => {
    const data = taxSettingsRes?.data;
    if (!data) return;
    const { compliance } = normalizeTaxSettingsData(data);
    setEnableGst(compliance.enableGst);
    setEnableHsnSac(compliance.enableHsnSac);
    setEnablePlaceOfSupply(compliance.enablePlaceOfSupply);
  }, [taxSettingsRes]);

  const taxRates = useMemo(() => {
    if (Array.isArray(taxRatesRes?.data) && taxRatesRes.data.length > 0) {
      return taxRatesRes.data;
    }
    return Array.isArray(taxSettingsRes?.data?.taxRates)
      ? taxSettingsRes.data.taxRates
      : [];
  }, [taxRatesRes, taxSettingsRes]);

  const [isTaxRateModalOpen, setIsTaxRateModalOpen] = useState(false);
  const [newTaxRateName, setNewTaxRateName] = useState("");
  const [newTaxRateValue, setNewTaxRateValue] = useState("");
  const [deleteTaxTarget, setDeleteTaxTarget] = useState<{
    id: string;
    name: string;
  } | null>(null);
  const [isDeletingTaxRate, setIsDeletingTaxRate] = useState(false);
  const [deleteTaxError, setDeleteTaxError] = useState<string | null>(null);

  const handleConfirmDeleteTaxRate = async () => {
    if (!deleteTaxTarget) return;
    setIsDeletingTaxRate(true);
    setDeleteTaxError(null);
    try {
      await deleteTaxRate(deleteTaxTarget.id).unwrap();
      showToast(
        "success",
        "Tax Rate Deleted",
        `${deleteTaxTarget.name} removed.`,
      );
      setDeleteTaxTarget(null);
    } catch (err) {
      const msg = getApiErrorMessage(err, "Failed to delete tax rate.");
      setDeleteTaxError(msg);
      showToast("error", "Delete Failed", msg);
    } finally {
      setIsDeletingTaxRate(false);
    }
  };

  const handleSaveTaxSettings = async () => {
    if (!isAdmin) return;
    try {
      const res = await updateTaxSettings({
        enableGst,
        enableHsnSac,
        enablePlaceOfSupply,
      }).unwrap();
      showToast(
        "success",
        "Taxes & GST Saved",
        res?.message || "Taxes & GST configuration saved successfully.",
      );
    } catch (err) {
      showToast(
        "error",
        "Save Failed",
        getApiErrorMessage(err, "Failed to save Taxes & GST settings."),
      );
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div>
          <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Percent className="w-5 h-5 text-primary-text" />
            Taxes & GST Configuration
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Manage Goods & Services Tax (GST), tax slabs, split rates, and tax
            group mappings.
          </p>
        </div>
        <button
          type="button"
          disabled={isSavingTaxSettings}
          onClick={() => void handleSaveTaxSettings()}
          className="h-9 sm:h-10 px-4 sm:px-5 bg-primary hover:bg-primary text-white text-xs sm:text-[13px] font-bold rounded-xl shadow-md hover:shadow-lg transition-all active:scale-[0.98] inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-auto disabled:opacity-50"
        >
          {isSavingTaxSettings ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Save className="w-4 h-4" />
          )}
          <span>{isSavingTaxSettings ? "Saving..." : "Save Changes"}</span>
        </button>
      </div>

      {/* 2-Column Layout: Column 1 = GST Settings, Column 2 = Tax Rates */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Column 1: GST Settings (Width: 6/12) */}
        <div className="lg:col-span-6 bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs space-y-5">
          <h4 className="text-xs sm:text-[13px] font-bold text-slate-900 uppercase tracking-wider border-b border-slate-100 pb-2">
            GST Settings
          </h4>

          <div className="space-y-4">
            {[
              {
                label: "Enable GST",
                checked: enableGst,
                onChange: setEnableGst,
                info: SETTINGS_INFO.enableGst,
              },
              {
                label: "Enable HSN/SAC Code",
                checked: enableHsnSac,
                onChange: setEnableHsnSac,
                info: SETTINGS_INFO.enableHsnSac,
              },
              {
                label: "Enable Place of Supply",
                checked: enablePlaceOfSupply,
                onChange: setEnablePlaceOfSupply,
                info: SETTINGS_INFO.enablePlaceOfSupply,
              },
            ].map((item) => (
              <label
                key={item.label}
                className="flex items-center gap-3 cursor-pointer py-0.5"
              >
                <input
                  type="checkbox"
                  checked={item.checked}
                  onChange={(e) => item.onChange(e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 text-primary-text focus:ring-primary accent-primary cursor-pointer"
                />
                <span className="text-xs sm:text-[13px] font-medium text-slate-700 flex items-center gap-1.5">
                  {item.label}
                  <SettingsInfoPopover info={item.info} />
                </span>
              </label>
            ))}

            <div className="pt-2">
              <button
                type="button"
                className="text-xs sm:text-[13px] font-semibold text-primary-text hover:underline flex items-center gap-1 cursor-pointer"
              >
                Tax List &gt;
              </button>
            </div>
          </div>
        </div>

        {/* Column 2: Tax Rates (Width: 6/12) */}
        <div className="lg:col-span-6 bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2">
            <h4 className="text-xs sm:text-[13px] font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
              Tax Rates
            </h4>
            <button
              type="button"
              onClick={() => {
                setNewTaxRateName("");
                setNewTaxRateValue("");
                setIsTaxRateModalOpen(true);
              }}
              className="w-6 h-6 rounded-full bg-primary/10 text-primary-text hover:bg-primary hover:text-white transition-all flex items-center justify-center cursor-pointer shadow-2xs"
              title="Add Tax Rate"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
            </button>
          </div>

          <div className="space-y-1 max-h-[680px] overflow-y-auto pr-1 custom-scrollbar divide-y divide-slate-100">
            {isFetchingTaxRates && taxRates.length === 0 ? (
              <div className="py-6 flex items-center justify-center gap-2 text-xs text-slate-400">
                <Loader2 className="w-4 h-4 animate-spin text-primary-text" />
                <span>Loading tax rates...</span>
              </div>
            ) : taxRates.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-400">
                No custom tax rates configured yet.
              </div>
            ) : (
              taxRates.map((tr) => (
                <div
                  key={tr.id}
                  className="py-2.5 flex items-center justify-between gap-2 hover:bg-slate-50/60 px-2 rounded-lg transition-colors group"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs sm:text-[13px] font-medium text-slate-700">
                        {tr.name}
                      </span>
                      {tr.isDefault && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-purple-50 text-[#33077C] font-semibold border border-purple-200/70">
                          Default
                        </span>
                      )}
                    </div>
                    {(tr.label ||
                      typeof tr.igst === "number" ||
                      typeof tr.cgst === "number" ||
                      typeof tr.sgst === "number") && (
                      <p className="text-[11px] text-slate-400 font-mono truncate mt-0.5">
                        {tr.label ||
                          `IGST@${tr.igst ?? tr.rate}%, CGST@${tr.cgst ?? tr.rate / 2}%, SGST@${tr.sgst ?? tr.rate / 2}%`}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-xs font-semibold text-slate-900 min-w-8 text-right">
                      {tr.rate}%
                    </span>
                    <div className="flex items-center gap-1 opacity-70 group-hover:opacity-100 transition-opacity">
                      <button
                        type="button"
                        onClick={async () => {
                          const nextVal = prompt(
                            `Update rate for ${tr.name}:`,
                            String(tr.rate),
                          );
                          if (
                            nextVal !== null &&
                            nextVal.trim() !== "" &&
                            !isNaN(Number(nextVal))
                          ) {
                            try {
                              await updateTaxRate({
                                id: tr.id,
                                payload: { rate: Number(nextVal) },
                              }).unwrap();
                              showToast(
                                "success",
                                "Tax Rate Updated",
                                `${tr.name} updated to ${Number(nextVal)}%.`,
                              );
                            } catch (err) {
                              showToast(
                                "error",
                                "Update Failed",
                                getApiErrorMessage(
                                  err,
                                  "Failed to update tax rate.",
                                ),
                              );
                            }
                          }
                        }}
                        className="p-1 text-slate-400 hover:text-primary-text cursor-pointer rounded"
                        title="Edit rate"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setDeleteTaxError(null);
                          setDeleteTaxTarget({
                            id: tr.id,
                            name: tr.name,
                          });
                        }}
                        className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer rounded"
                        title="Delete rate"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Add Tax Rate Modal */}
      {isTaxRateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-overlay backdrop-blur-xs p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-sm w-full p-5 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h4 className="text-sm font-bold text-slate-900">
                Add New Tax Rate
              </h4>
              <button
                type="button"
                onClick={() => setIsTaxRateModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="text-xs font-medium text-slate-500 block mb-1">
                  Tax Rate Name
                </label>
                <input
                  type="text"
                  placeholder="e.g. IGST@18%"
                  value={newTaxRateName}
                  onChange={(e) => setNewTaxRateName(e.target.value)}
                  className="w-full h-10 px-3 border border-slate-200 rounded-xl text-xs font-medium text-slate-800 outline-none focus:border-primary"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-slate-500 block mb-1">
                  Rate (%)
                </label>
                <input
                  type="number"
                  step="0.01"
                  placeholder="e.g. 18"
                  value={newTaxRateValue}
                  onChange={(e) => setNewTaxRateValue(e.target.value)}
                  className="w-full h-10 px-3 border border-slate-200 rounded-xl text-xs font-medium text-slate-800 outline-none focus:border-primary"
                />
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setIsTaxRateModalOpen(false)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isCreatingTaxRate}
                onClick={async () => {
                  if (!newTaxRateName.trim()) return;
                  try {
                    await createTaxRate({
                      name: newTaxRateName.trim(),
                      rate: Number(newTaxRateValue) || 0,
                    }).unwrap();
                    setIsTaxRateModalOpen(false);
                    showToast(
                      "success",
                      "Tax Rate Added",
                      `${newTaxRateName.trim()} created successfully.`,
                    );
                  } catch (err) {
                    showToast(
                      "error",
                      "Add Rate Failed",
                      getApiErrorMessage(err, "Failed to create tax rate."),
                    );
                  }
                }}
                className="px-4 py-1.5 rounded-lg bg-primary text-white text-xs font-bold hover:bg-primary inline-flex items-center gap-1.5 disabled:opacity-50"
              >
                {isCreatingTaxRate && (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                )}
                <span>{isCreatingTaxRate ? "Adding..." : "Add Rate"}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <DeleteConfirmationModal
        isOpen={Boolean(deleteTaxTarget)}
        onClose={() => {
          if (!isDeletingTaxRate) {
            setDeleteTaxTarget(null);
            setDeleteTaxError(null);
          }
        }}
        onConfirm={() => void handleConfirmDeleteTaxRate()}
        title="Delete Tax Rate"
        entityName="Tax Rate"
        recordName={deleteTaxTarget?.name}
        isLoading={isDeletingTaxRate}
        error={deleteTaxError}
      />
    </div>
  );
};
