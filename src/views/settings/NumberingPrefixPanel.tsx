import React, { useRef, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Check,
  ChevronDown,
  Info,
  Loader2,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Trash2,
} from "lucide-react";
import { FirmItem } from "../../api/commerce/firmApi";
import {
  useAddPrefixOptionMutation,
  useDeletePrefixOptionMutation,
  useGetNumberingSettingsQuery,
  useResetNumberingPrefixesMutation,
  useUpdateNumberingSettingsMutation,
  PrefixItem,
  TransactionPrefixesMap,
} from "../../api/platform/numberingApi";
import { toast } from "../../utils/toast";
import { getApiErrorMessage } from "../../utils/formValidation";
import {
  DOCUMENT_NUMBER_ERROR_MESSAGE,
  isValidDocumentNumber,
  sanitizeDocumentNumberInput,
} from "../../utils/validation";
import type { SettingsSuite } from "../../api/platform/settingsSuite";

interface PrefixFieldDef {
  key: string;
  label: string;
}

// 4 Core fields already defined in the Numbering & Prefix module
const CORE_PREFIX_FIELDS: PrefixFieldDef[] = [
  { key: "invoice", label: "Invoice" },
  { key: "proforma", label: "Proforma" },
  { key: "payment", label: "Payment" },
  { key: "quotation", label: "Quotation" },
];

// 11 Specialized workflow module fields already defined in the module
const MODULE_PREFIX_FIELDS: PrefixFieldDef[] = [
  { key: "estimation", label: "Sale Estimation" },
  { key: "proforma_invoice", label: "Sale Proforma Invoice" },
  { key: "sale_invoice", label: "Sale Invoice" },
  { key: "sales_order", label: "Sales Order" },
  { key: "delivery_challan", label: "Delivery Challan" },
  { key: "payment_in", label: "Payment In" },
  { key: "sales_return", label: "Sales Return" },
  { key: "purchase_request", label: "Purchase Request" },
  { key: "purchase_bill", label: "Purchase Bill" },
  { key: "purchase_return", label: "Purchase Return" },
  { key: "payment_out", label: "Payment Out" },
];

const ALL_PREFIX_FIELDS: PrefixFieldDef[] = [
  ...CORE_PREFIX_FIELDS,
  ...MODULE_PREFIX_FIELDS,
];

interface NumberingPrefixPanelProps {
  isAdmin: boolean;
  hideFirmAndModulePrefixes?: boolean;
  suite: SettingsSuite;
  isPlatformAdmin?: boolean;
  firms: FirmItem[];
  firmsLoading: boolean;
  firmsError: string | null;
  onRetryFirms: () => void;
  saveHandlerRef?: React.MutableRefObject<(() => Promise<void>) | null>;
}

const FIELD_KEY_ALIASES: Record<string, string[]> = {
  invoice: ["invoice"],
  proforma: ["proforma"],
  payment: ["payment"],
  quotation: ["quotation"],
  estimation: ["estimation", "saleEstimation", "sale_estimation"],
  proforma_invoice: ["proforma_invoice", "saleProformaInvoice", "sale_proforma_invoice"],
  sale_invoice: ["sale_invoice", "saleInvoice"],
  sales_order: ["sales_order", "sale_order", "salesOrder", "saleOrder"],
  delivery_challan: ["delivery_challan", "deliveryChallan"],
  payment_in: ["payment_in", "paymentIn"],
  sales_return: ["sales_return", "sale_return", "salesReturn", "saleReturn"],
  purchase_request: ["purchase_request", "purchaseRequest"],
  purchase_bill: ["purchase_bill", "purchaseBill", "purchase_order", "purchaseOrder"],
  purchase_return: ["purchase_return", "purchaseReturn"],
  payment_out: ["payment_out", "paymentOut"],
};

const mergeNumberingResponsePrefixes = (
  data?: {
    corePrefixes?: TransactionPrefixesMap;
    modulePrefixes?: TransactionPrefixesMap;
    transactionPrefixes?: TransactionPrefixesMap;
  } | null,
): TransactionPrefixesMap => ({
  ...(data?.corePrefixes || {}),
  ...(data?.modulePrefixes || {}),
  ...(data?.transactionPrefixes || {}),
});

const resolvePrefixItem = (
  apiMap: TransactionPrefixesMap | undefined,
  fieldKey: string,
): PrefixItem | undefined => {
  const candidates = FIELD_KEY_ALIASES[fieldKey] || [fieldKey];
  for (const key of candidates) {
    if (apiMap?.[key]) return apiMap[key];
  }
  return undefined;
};

const buildPrefixDraftMap = (
  apiMap?: TransactionPrefixesMap,
): Record<string, string> => {
  const draft: Record<string, string> = {};
  for (const field of ALL_PREFIX_FIELDS) {
    const raw = resolvePrefixItem(apiMap, field.key)?.prefix;
    draft[field.key] = raw && raw.trim() ? raw.trim() : "None";
  }
  return draft;
};

export const NumberingPrefixPanel: React.FC<NumberingPrefixPanelProps> = ({
  isAdmin,
  hideFirmAndModulePrefixes = false,
  suite,
  isPlatformAdmin = false,
  firms,
  firmsLoading,
  firmsError,
  onRetryFirms,
  saveHandlerRef,
}) => {
  const [selectedFirmId, setSelectedFirmId] = useState<string>("");
  const [isFirmDropdownOpen, setIsFirmDropdownOpen] = useState<boolean>(false);
  const [draftPrefixes, setDraftPrefixes] = useState<Record<string, string>>(
    () => buildPrefixDraftMap(undefined),
  );
  const [openDropdownKey, setOpenDropdownKey] = useState<string | null>(null);
  const [newPrefixText, setNewPrefixText] = useState<string>("");
  const [isDirty, setIsDirty] = useState<boolean>(false);
  // Choices not saved yet: adding or deleting a prefix reloads the settings, which must not undo them
  const unsavedPrefixesRef = useRef<Record<string, string>>({});

  const effectiveFirmId = hideFirmAndModulePrefixes ? "" : selectedFirmId;

  const {
    data: numberingRes,
    isLoading: isLoadingNumbering,
    isFetching: isFetchingNumbering,
    isError: isNumberingError,
    error: numberingErrorObj,
    refetch: refetchNumbering,
  } = useGetNumberingSettingsQuery(
    {
      ...(effectiveFirmId ? { firmId: effectiveFirmId } : {}),
      suite,
      stripOrganizationHeader: isPlatformAdmin,
    },
    { skip: !isAdmin || (!hideFirmAndModulePrefixes && !effectiveFirmId) },
  );

  const [updateNumberingSettings, { isLoading: isSavingNumbering }] =
    useUpdateNumberingSettingsMutation();
  const [resetNumberingPrefixes, { isLoading: isResettingNumbering }] =
    useResetNumberingPrefixesMutation();
  const [addPrefixOption, { isLoading: isAddingPrefix }] =
    useAddPrefixOptionMutation();
  const [deletePrefixOption] = useDeletePrefixOptionMutation();

  // Sync selected firm from real Firms API response
  useEffect(() => {
    if (hideFirmAndModulePrefixes) return;
    if (firms.length > 0 && !firms.some((f) => f.id === selectedFirmId)) {
      setSelectedFirmId(firms[0].id);
    }
  }, [hideFirmAndModulePrefixes, firms, selectedFirmId]);

  // Unsaved choices belong to one firm / suite only
  useEffect(() => {
    unsavedPrefixesRef.current = {};
  }, [effectiveFirmId, suite]);

  // Sync prefix draft from backend numbering settings
  useEffect(() => {
    if (!numberingRes?.data) return;
    setDraftPrefixes({
      ...buildPrefixDraftMap(mergeNumberingResponsePrefixes(numberingRes.data)),
      ...unsavedPrefixesRef.current,
    });
    setIsDirty(Object.keys(unsavedPrefixesRef.current).length > 0);
  }, [numberingRes, effectiveFirmId, suite]);

  const prefixOptions = useMemo(() => {
    const raw = numberingRes?.data?.prefixOptions;
    return Array.isArray(raw) ? raw.filter((p) => p && p !== "None") : [];
  }, [numberingRes]);

  const selectedFirm = useMemo(
    () => firms.find((f) => f.id === selectedFirmId) || null,
    [firms, selectedFirmId],
  );

  // Quotation, proforma and invoice numbers of these suites refuse other characters; Retail numbers do not
  const isRestrictedPrefix = hideFirmAndModulePrefixes;

  const updateFieldPrefix = (key: string, prefix: string) => {
    unsavedPrefixesRef.current[key] = prefix || "None";
    setDraftPrefixes((prev) => ({
      ...prev,
      [key]: prefix || "None",
    }));
    setIsDirty(true);
  };

  const handleAddCustomPrefix = async (fieldKey: string) => {
    const trimmed = newPrefixText.trim();
    if (!trimmed) return;
    try {
      await addPrefixOption({
        prefix: trimmed,
        suite,
        stripOrganizationHeader: isPlatformAdmin,
      }).unwrap();
      updateFieldPrefix(fieldKey, trimmed);
      setNewPrefixText("");
      setOpenDropdownKey(null);
      toast.success(`Prefix "${trimmed}" added.`);
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Failed to add custom prefix."));
    }
  };

  const handleDeleteCustomPrefix = async (prefix: string) => {
    try {
      await deletePrefixOption({
        prefix,
        suite,
        stripOrganizationHeader: isPlatformAdmin,
      }).unwrap();
      for (const k of Object.keys(unsavedPrefixesRef.current)) {
        if (unsavedPrefixesRef.current[k] === prefix) delete unsavedPrefixesRef.current[k];
      }
      setDraftPrefixes((prev) => {
        const next = { ...prev };
        for (const k of Object.keys(next)) {
          if (next[k] === prefix) {
            next[k] = "None";
          }
        }
        return next;
      });
      toast.success(`Prefix "${prefix}" removed.`);
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Failed to remove prefix."));
    }
  };

  const handleSave = async () => {
    if (!isAdmin) {
      toast.error("Only Administrators can update numbering configurations.");
      return;
    }
    if (!hideFirmAndModulePrefixes && !selectedFirm) {
      toast.error("Please select a firm first.");
      return;
    }

    const existingMap = mergeNumberingResponsePrefixes(numberingRes?.data);
    // CLIENT_MANAGEMENT / PLATFORM accept only core keys (non-core keys return 400 INVALID_PREFIX_KEY).
    const transactionPrefixesPayload: Record<string, Partial<PrefixItem>> =
      hideFirmAndModulePrefixes ? {} : { ...existingMap };

    const fieldsToSave = hideFirmAndModulePrefixes
      ? CORE_PREFIX_FIELDS
      : ALL_PREFIX_FIELDS;

    for (const field of fieldsToSave) {
      const existing = resolvePrefixItem(existingMap, field.key);
      const nextVal = draftPrefixes[field.key]?.trim() || "None";
      transactionPrefixesPayload[field.key] = {
        prefix: nextVal,
        ...(existing?.nextNumber ? { nextNumber: existing.nextNumber } : {}),
      };
    }

    try {
      await updateNumberingSettings({
        ...(effectiveFirmId ? { firmId: effectiveFirmId } : {}),
        suite,
        stripOrganizationHeader: isPlatformAdmin,
        prefixOptions: numberingRes?.data?.prefixOptions || [],
        transactionPrefixes: transactionPrefixesPayload,
      }).unwrap();
      unsavedPrefixesRef.current = {};
      setIsDirty(false);
      toast.success(
        hideFirmAndModulePrefixes
          ? "Prefixes saved successfully."
          : `Prefixes saved for ${selectedFirm!.name}.`,
      );
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Failed to save prefixes."));
    }
  };

  useEffect(() => {
    if (!saveHandlerRef) return;
    saveHandlerRef.current = handleSave;
    return () => {
      saveHandlerRef.current = null;
    };
  });

  const handleReset = async () => {
    if (!isAdmin) {
      toast.error("Only Administrators can reset numbering prefixes.");
      return;
    }
    if (!hideFirmAndModulePrefixes && !selectedFirm) {
      toast.error("Please select a firm first.");
      return;
    }
    try {
      const res = await resetNumberingPrefixes({
        ...(effectiveFirmId ? { firmId: effectiveFirmId } : {}),
        suite,
        stripOrganizationHeader: isPlatformAdmin,
      }).unwrap();
      unsavedPrefixesRef.current = {};
      setDraftPrefixes(
        buildPrefixDraftMap(
          mergeNumberingResponsePrefixes(res?.data || numberingRes?.data),
        ),
      );
      setOpenDropdownKey(null);
      setIsDirty(false);
      toast.success(res?.message || "Numbering prefixes reset to defaults.");
    } catch (err) {
      toast.error(
        getApiErrorMessage(err, "Unable to reset numbering prefixes."),
      );
    }
  };

  const renderFloatingPrefixSelect = (field: PrefixFieldDef, index: number) => {
    const currentValue = draftPrefixes[field.key] || "None";
    const isOpen = openDropdownKey === field.key;
    const hasValue = currentValue && currentValue !== "None";
    const alignRightLg = index % 4 === 3;

    return (
      <div key={field.key} className="relative">
        {/* Floating label notched on top border */}
        <label
          title={field.label}
          className={`absolute -top-2 left-2.5 z-10 bg-white px-1 text-[11px] font-medium leading-none truncate max-w-[calc(100%-20px)] transition-colors pointer-events-none ${
            isOpen ? "text-primary-text font-semibold" : "text-slate-500"
          }`}
        >
          {field.label}
        </label>

        {/* Outlined trigger matching Vyapar reference */}
        <button
          type="button"
          onClick={() => {
            setIsFirmDropdownOpen(false);
            setOpenDropdownKey(isOpen ? null : field.key);
            setNewPrefixText("");
          }}
          className={`w-full h-11 px-3.5 bg-white rounded-[4px] flex items-center justify-between text-left cursor-pointer transition-all ${
            isOpen
              ? "border-[1.5px] border-primary ring-2 ring-primary/10"
              : "border border-slate-300 hover:border-slate-400"
          }`}
        >
          <span
            className={`text-[13px] truncate ${
              hasValue
                ? "font-semibold text-slate-900"
                : "font-medium text-slate-700"
            }`}
          >
            {hasValue ? currentValue : "None"}
          </span>
          <ChevronDown
            className={`w-4 h-4 shrink-0 ml-2 transition-transform duration-150 ${
              isOpen ? "rotate-180 text-primary-text" : "text-slate-400"
            }`}
          />
        </button>

        {/* Dropdown menu with None, saved options (delete on hover), and inline Add */}
        {isOpen && (
          <>
            <div
              className="fixed inset-0 z-30"
              onClick={() => setOpenDropdownKey(null)}
            />
            <div
              className={`absolute top-full mt-1.5 z-40 w-full min-w-[210px] bg-white rounded-[4px] shadow-xl shadow-slate-900/10 border border-slate-200 p-1.5 space-y-1.5 animate-in fade-in zoom-in-95 duration-100 ${
                alignRightLg ? "left-0 lg:left-auto lg:right-0" : "left-0"
              }`}
            >
              <div className="max-h-48 overflow-y-auto space-y-0.5 custom-scrollbar">
                {/* Explicit None option */}
                <button
                  type="button"
                  onClick={() => {
                    updateFieldPrefix(field.key, "None");
                    setOpenDropdownKey(null);
                  }}
                  className={`w-full px-2.5 py-1.5 rounded-[4px] flex items-center justify-between text-xs cursor-pointer ${
                    !hasValue
                      ? "bg-primary/10 text-primary-text font-bold"
                      : "text-slate-600 font-medium hover:bg-slate-50"
                  }`}
                >
                  <span>None</span>
                  {!hasValue && (
                    <Check className="w-3.5 h-3.5 text-primary-text" />
                  )}
                </button>

                {prefixOptions.length === 0 ? (
                  <div className="px-2.5 py-2 text-[11px] text-slate-400 italic text-center">
                    No custom prefixes yet
                  </div>
                ) : (
                  prefixOptions.map((opt) => {
                    const isSelected = currentValue === opt;
                    return (
                      <div
                        key={opt}
                        onClick={() => {
                          // Saved before the rule: it can still be deleted, but not used
                          if (isRestrictedPrefix && !isValidDocumentNumber(opt)) {
                            toast.error(`Prefix "${opt}" cannot be used. ${DOCUMENT_NUMBER_ERROR_MESSAGE}`);
                            return;
                          }
                          updateFieldPrefix(field.key, opt);
                          setOpenDropdownKey(null);
                        }}
                        className={`group/opt px-2.5 py-1.5 rounded-[4px] flex items-center justify-between text-xs cursor-pointer ${
                          isSelected
                            ? "bg-primary/10 text-primary-text font-bold"
                            : "text-slate-700 font-medium hover:bg-slate-50"
                        }`}
                      >
                        <span className="truncate">{opt}</span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            void handleDeleteCustomPrefix(opt);
                          }}
                          title={`Delete prefix ${opt}`}
                          className="opacity-0 group-hover/opt:opacity-100 p-0.5 text-slate-400 hover:text-rose-600 cursor-pointer shrink-0 ml-1.5"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })
                )}
              </div>

              <div className="pt-1.5 border-t border-slate-100 flex items-center gap-1.5">
                <input
                  type="text"
                  maxLength={24}
                  value={newPrefixText}
                  onChange={(e) =>
                    setNewPrefixText(
                      isRestrictedPrefix ? sanitizeDocumentNumberInput(e.target.value) : e.target.value,
                    )
                  }
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      void handleAddCustomPrefix(field.key);
                    }
                  }}
                  placeholder="Add prefix..."
                  className="flex-1 min-w-0 h-8 px-2.5 text-xs border border-slate-200 rounded-[4px] outline-none focus:border-primary"
                />
                <button
                  type="button"
                  disabled={isAddingPrefix || !newPrefixText.trim()}
                  onClick={() => void handleAddCustomPrefix(field.key)}
                  className="h-8 px-2.5 bg-primary hover:bg-primary disabled:opacity-50 text-white text-[11px] font-bold rounded-[4px] cursor-pointer flex items-center gap-1 uppercase shrink-0"
                >
                  <Plus className="w-3 h-3" />
                  <span>Add</span>
                </button>
              </div>
              {isRestrictedPrefix && (
                <p className="px-1 text-[11px] text-slate-500">Letters, numbers and hyphens (-) only.</p>
              )}
            </div>
          </>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header matching Vyapar Transaction Prefixes layout with crisp divider */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3.5 border-b border-slate-200">
        <div>
          <h3 className="text-[15px] sm:text-base font-bold text-slate-900">
            Transaction Prefixes
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            {hideFirmAndModulePrefixes
              ? "Configure custom numbering prefixes across your modules."
              : "Select a firm to configure custom numbering prefixes across your ERP modules."}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {isDirty && (
            <span className="px-2 py-0.5 rounded-[4px] bg-amber-50 border border-amber-200 text-[11px] font-semibold text-amber-700">
              Unsaved
            </span>
          )}
          <button
            type="button"
            onClick={() => void handleReset()}
            disabled={
              isFetchingNumbering || isSavingNumbering || isResettingNumbering
            }
            className="h-9 sm:h-10 px-4 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 hover:border-slate-300 text-xs sm:text-[13px] font-semibold rounded-xl shadow-2xs transition-all active:scale-[0.98] inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            {isResettingNumbering ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <RotateCcw className="w-4 h-4" />
            )}
            <span>{isResettingNumbering ? "Resetting..." : "Reset"}</span>
          </button>
          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={
              isSavingNumbering ||
              (!hideFirmAndModulePrefixes && !selectedFirm) ||
              isLoadingNumbering
            }
            className="h-9 px-4 bg-primary hover:bg-primary text-white text-xs font-bold rounded-[4px] shadow-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            {isSavingNumbering ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            <span>{isSavingNumbering ? "Saving..." : "Save Changes"}</span>
          </button>
        </div>
      </div>

      {/* Full-width Floating-Label Firm Selector (from real Firms API) */}
      {!hideFirmAndModulePrefixes && (
      <div className="relative">
        <label
          className={`absolute -top-2 left-2.5 z-10 bg-white px-1 text-[11px] font-medium leading-none pointer-events-none ${
            isFirmDropdownOpen
              ? "text-primary-text font-semibold"
              : "text-slate-500"
          }`}
        >
          Firm
        </label>

        {firmsLoading ? (
          <div className="w-full h-11 px-3.5 rounded-[4px] border border-slate-300 bg-slate-50 flex items-center gap-2 text-xs text-slate-500">
            <Loader2 className="w-4 h-4 animate-spin text-primary-text" />
            <span>Loading firms...</span>
          </div>
        ) : firmsError ? (
          <div className="flex items-center gap-2">
            <div className="flex-1 h-11 px-3.5 rounded-[4px] border border-rose-300 bg-rose-50 flex items-center gap-2 text-xs text-rose-700">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span className="truncate">{firmsError}</span>
            </div>
            <button
              type="button"
              onClick={onRetryFirms}
              className="h-11 px-3 rounded-[4px] border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer flex items-center gap-1 shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Retry</span>
            </button>
          </div>
        ) : firms.length === 0 ? (
          <div className="w-full h-11 px-3.5 rounded-[4px] border border-amber-300 bg-amber-50 flex items-center gap-2 text-xs text-amber-800">
            <Info className="w-4 h-4 shrink-0" />
            <span>
              No firms added yet. Add a firm under the Firms module to configure
              prefixes.
            </span>
          </div>
        ) : (
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setOpenDropdownKey(null);
                setIsFirmDropdownOpen((prev) => !prev);
              }}
              className={`w-full h-11 px-3.5 bg-white rounded-[4px] flex items-center justify-between text-left cursor-pointer transition-all ${
                isFirmDropdownOpen
                  ? "border-[1.5px] border-primary ring-2 ring-primary/10"
                  : "border border-slate-300 hover:border-slate-400"
              }`}
            >
              <span className="text-[13px] font-medium text-slate-800 truncate">
                {selectedFirm
                  ? selectedFirm.code && selectedFirm.code !== "-"
                    ? `${selectedFirm.name} (${selectedFirm.code})`
                    : selectedFirm.name
                  : "Select Firm"}
              </span>
              <ChevronDown
                className={`w-4 h-4 shrink-0 ml-2 transition-transform duration-150 ${
                  isFirmDropdownOpen
                    ? "rotate-180 text-primary-text"
                    : "text-slate-400"
                }`}
              />
            </button>

            {isFirmDropdownOpen && (
              <>
                <div
                  className="fixed inset-0 z-30"
                  onClick={() => setIsFirmDropdownOpen(false)}
                />
                <div className="absolute left-0 top-full mt-1.5 z-40 w-full bg-white rounded-[4px] shadow-xl shadow-slate-900/10 border border-slate-200 p-1 max-h-60 overflow-y-auto animate-in fade-in zoom-in-95 duration-100">
                  {firms.map((firm) => {
                    const isSelected = firm.id === selectedFirmId;
                    return (
                      <button
                        key={firm.id}
                        type="button"
                        onClick={() => {
                          setSelectedFirmId(firm.id);
                          setIsFirmDropdownOpen(false);
                          setOpenDropdownKey(null);
                        }}
                        className={`w-full px-3 py-2 rounded-[4px] flex items-center justify-between text-xs cursor-pointer ${
                          isSelected
                            ? "bg-primary/10 text-primary-text font-bold"
                            : "text-slate-700 font-medium hover:bg-slate-50"
                        }`}
                      >
                        <span className="truncate">
                          {firm.code && firm.code !== "-"
                            ? `${firm.name} (${firm.code})`
                            : firm.name}
                        </span>
                        {isSelected && (
                          <Check className="w-3.5 h-3.5 text-primary-text shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        )}
      </div>
      )}

      {/* Loading / Error State for Numbering API */}
      {isLoadingNumbering ? (
        <div className="rounded-[4px] border border-slate-200 bg-white py-12 flex flex-col items-center justify-center gap-2 text-xs text-slate-500">
          <Loader2 className="w-5 h-5 animate-spin text-primary-text" />
          <span>Loading prefixes...</span>
        </div>
      ) : isNumberingError ? (
        <div className="rounded-[4px] border border-rose-200 bg-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
            <div>
              <h4 className="text-sm font-bold text-rose-900">
                Unable to load prefix settings
              </h4>
              <p className="text-xs text-rose-700 mt-0.5">
                {getApiErrorMessage(
                  numberingErrorObj,
                  "GET /settings/numbering did not return a valid configuration.",
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void refetchNumbering()}
            className="h-9 px-3.5 bg-white border border-rose-200 hover:bg-rose-50 text-rose-700 text-xs font-bold rounded-[4px] inline-flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Retry</span>
          </button>
        </div>
      ) : (
        <div className="space-y-6 pt-1">
          {/* Fieldset Box 1: Core Transaction Prefixes (4 fields already in module) */}
          <div className="relative rounded-[4px] border border-slate-300/90 bg-white p-4 sm:p-5">
            <span className="absolute -top-2.5 left-3 bg-white px-1.5 text-xs font-medium text-slate-500">
              Prefixes
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-1">
              {CORE_PREFIX_FIELDS.map(renderFloatingPrefixSelect)}
            </div>
          </div>

          {/* Fieldset Box 2: Module Prefixes (11 fields already in module) */}
          {!hideFirmAndModulePrefixes && (
            <div className="relative rounded-[4px] border border-slate-300/90 bg-white p-4 sm:p-5">
              <span className="absolute -top-2.5 left-3 bg-white px-1.5 text-xs font-medium text-slate-500">
                Module Prefixes
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-1">
                {MODULE_PREFIX_FIELDS.map(renderFloatingPrefixSelect)}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
