import React, { useMemo, useState } from "react";
import { Check, Info, Pencil, Trash2, X } from "lucide-react";
import { SettingsInfoPopover } from "../../../components/common/SettingsInfoPopover";
import { SETTINGS_INFO } from "../../settings/settingsInfoData";
import type {
  ExpDateFormat,
  ItemCustomFieldConfig,
  ItemCustomFieldType,
  ItemSettingsConfig,
  ItemSettingsUnitOption,
  MfgDateFormat,
} from "./ItemSettingsModal";

interface ItemSettingsPanelProps {
  settings: ItemSettingsConfig;
  onChange: (
    updater:
      | ItemSettingsConfig
      | ((prev: ItemSettingsConfig) => ItemSettingsConfig),
  ) => void;
  unitOptions?: ItemSettingsUnitOption[];
  searchQuery?: string;
  validationErrors?: Record<string, string>;
}

const CUSTOM_FIELD_TYPE_LABELS: Record<ItemCustomFieldType, string> = {
  text: "Text",
  number: "Number",
  date: "Date",
};

const InfoTip: React.FC<{ title: string }> = ({ title }) => (
  <span
    title={title}
    className="inline-flex items-center text-slate-400 hover:text-slate-600 cursor-help shrink-0 transition-colors"
  >
    <Info className="w-4 h-4 text-slate-400" />
  </span>
);

/**
 * Shared 3-column Item Settings layout synchronized across SettingsView
 * and ItemSettingsModal.
 */
export const ItemSettingsPanel: React.FC<ItemSettingsPanelProps> = ({
  settings,
  onChange,
  searchQuery = "",
  validationErrors = {},
}) => {
  const [isAddingCustomField, setIsAddingCustomField] = useState(false);
  const [newCustomFieldName, setNewCustomFieldName] = useState("");
  const [newCustomFieldType, setNewCustomFieldType] = useState<ItemCustomFieldType>("text");
  const [newCustomFieldRequired, setNewCustomFieldRequired] = useState(false);
  const [newCustomFieldPrint, setNewCustomFieldPrint] = useState(true);
  const [customFieldError, setCustomFieldError] = useState("");

  const [editingFieldId, setEditingFieldId] = useState<string | null>(null);
  const [editFieldName, setEditFieldName] = useState("");
  const [editFieldType, setEditFieldType] = useState<ItemCustomFieldType>("text");
  const [editFieldRequired, setEditFieldRequired] = useState(false);
  const [editFieldPrint, setEditFieldPrint] = useState(true);
  const [editFieldError, setEditFieldError] = useState("");

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const query = searchQuery.trim().toLowerCase();
  const matches = useMemo(
    () => (label: string) => !query || label.toLowerCase().includes(query),
    [query],
  );

  const setField = <K extends keyof ItemSettingsConfig>(
    key: K,
    value: ItemSettingsConfig[K],
  ) => {
    onChange((prev) => ({ ...prev, [key]: value }));
  };

  const renderCheckboxRow = (
    key: keyof ItemSettingsConfig,
    label: string,
    tooltip?: string,
    options?: {
      inlineAction?: React.ReactNode;
      belowContent?: React.ReactNode;
      disabled?: boolean;
    },
  ) => {
    if (!matches(label)) return null;
    const checked = Boolean(settings[key]);
    const disabled = Boolean(options?.disabled);

    return (
      <div key={String(key)} className="py-0.5">
        <div className="flex items-center gap-2.5 flex-wrap">
          <label
            onClick={(e) => {
              if (window.getSelection()?.toString()) e.preventDefault();
            }}
            className={`inline-flex items-center gap-3 select-text ${
              disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer"
            }`}
          >
            <input
              type="checkbox"
              checked={checked}
              disabled={disabled}
              onChange={(e) => {
                const nextVal = e.target.checked;
                if (key === "itemWiseTax") {
                  onChange((prev) => ({
                    ...prev,
                    itemWiseTax: nextVal,
                    hsnSacCode: nextVal,
                  }));
                } else {
                  setField(key, nextVal as ItemSettingsConfig[typeof key]);
                }
              }}
              className="w-4 h-4 rounded border-slate-300 text-[#33077C] focus:ring-[#33077C] shrink-0 disabled:opacity-50"
            />
            <span className="text-xs sm:text-[13px] font-medium text-slate-700">
              {label}
            </span>
          </label>
          {options?.inlineAction}
          {SETTINGS_INFO[String(key)] ? (
            <SettingsInfoPopover
              info={SETTINGS_INFO[String(key)]}
              iconClassName="w-4 h-4 text-slate-400"
            />
          ) : (
            tooltip && <InfoTip title={tooltip} />
          )}
        </div>
        {options?.belowContent}
      </div>
    );
  };

  const renderLabelFieldRow = (
    enabledKey: keyof ItemSettingsConfig,
    labelKey: keyof ItemSettingsConfig,
    title: string,
    defaultLabel: string,
    options?: {
      labelTooltip?: string;
      middleControl?: React.ReactNode;
    },
  ) => {
    if (!matches(title) && !matches(defaultLabel)) return null;
    const checked = Boolean(settings[enabledKey]);
    const labelVal = String(settings[labelKey] ?? defaultLabel);
    const labelErr = validationErrors[String(labelKey)];

    return (
      <div key={String(enabledKey)} className="py-0.5 space-y-1">
        <div className="flex items-center justify-between gap-2.5">
          <label
            onClick={(e) => {
              if (window.getSelection()?.toString()) e.preventDefault();
            }}
            className="inline-flex items-center gap-3 cursor-pointer select-text shrink-0"
          >
            <input
              type="checkbox"
              checked={checked}
              onChange={(e) =>
                setField(
                  enabledKey,
                  e.target.checked as ItemSettingsConfig[typeof enabledKey],
                )
              }
              className="w-4 h-4 rounded border-slate-300 text-[#33077C] focus:ring-[#33077C] shrink-0"
            />
            <span className="text-xs sm:text-[13px] font-medium text-slate-700 whitespace-nowrap inline-flex items-center gap-1.5">
              {title}
              {SETTINGS_INFO[String(enabledKey)] ? (
                <SettingsInfoPopover
                  info={SETTINGS_INFO[String(enabledKey)]}
                  iconClassName="w-4 h-4 text-slate-400"
                />
              ) : (
                options?.labelTooltip && <InfoTip title={options.labelTooltip} />
              )}
            </span>
          </label>

          <div className="flex items-center gap-2 shrink-0">
            {options?.middleControl}
            <input
              type="text"
              value={labelVal}
              disabled={!checked}
              onChange={(e) =>
                setField(
                  labelKey,
                  e.target.value as ItemSettingsConfig[typeof labelKey],
                )
              }
              placeholder={defaultLabel}
              className={`w-22 sm:w-24 text-xs font-medium px-2.5 py-1 border rounded-lg text-slate-800 bg-white disabled:bg-slate-50 disabled:text-slate-400 outline-none focus:ring-1 ${
                labelErr
                  ? "border-rose-400 focus:ring-rose-500"
                  : "border-slate-200 focus:ring-[#33077C]"
              }`}
            />
          </div>
        </div>
        {labelErr && (
          <p className="text-[11px] text-rose-500 font-medium text-right">
            {labelErr}
          </p>
        )}
      </div>
    );
  };

  const handleAddCustomField = () => {
    const trimmed = newCustomFieldName.trim();
    if (!trimmed) {
      setCustomFieldError("Enter a field label.");
      return;
    }
    const exists = (settings.customFields || []).some(
      (f) => f.name.trim().toLowerCase() === trimmed.toLowerCase(),
    );
    if (exists) {
      setCustomFieldError(`Field "${trimmed}" already exists.`);
      return;
    }
    const newField: ItemCustomFieldConfig = {
      id: `cf-${Date.now()}`,
      name: trimmed,
      type: newCustomFieldType,
      required: newCustomFieldRequired,
      enabled: true,
      showInPrint: newCustomFieldPrint,
    };
    setField("customFields", [...(settings.customFields || []), newField]);
    setNewCustomFieldName("");
    setNewCustomFieldType("text");
    setNewCustomFieldRequired(false);
    setNewCustomFieldPrint(true);
    setCustomFieldError("");
    setIsAddingCustomField(false);
  };

  const startEditCustomField = (cf: ItemCustomFieldConfig) => {
    setConfirmDeleteId(null);
    setEditingFieldId(cf.id);
    setEditFieldName(cf.name);
    setEditFieldType(cf.type || "text");
    setEditFieldRequired(Boolean(cf.required));
    setEditFieldPrint(Boolean(cf.showInPrint));
    setEditFieldError("");
  };

  const handleSaveEditCustomField = (id: string) => {
    const trimmed = editFieldName.trim();
    if (!trimmed) {
      setEditFieldError("Field label cannot be empty.");
      return;
    }
    const exists = (settings.customFields || []).some(
      (f) => f.id !== id && f.name.trim().toLowerCase() === trimmed.toLowerCase(),
    );
    if (exists) {
      setEditFieldError(`Field "${trimmed}" already exists.`);
      return;
    }
    setField(
      "customFields",
      (settings.customFields || []).map((f) =>
        f.id === id
          ? {
              ...f,
              name: trimmed,
              type: editFieldType,
              required: editFieldRequired,
              showInPrint: editFieldPrint,
            }
          : f,
      ),
    );
    setEditingFieldId(null);
    setEditFieldError("");
  };

  const handleToggleCustomFieldEnabled = (id: string) => {
    setField(
      "customFields",
      (settings.customFields || []).map((f) =>
        f.id === id ? { ...f, enabled: !Boolean(f.enabled) } : f,
      ),
    );
  };

  const handleRemoveCustomField = (id: string) => {
    setField(
      "customFields",
      (settings.customFields || []).filter((f) => f.id !== id),
    );
    if (confirmDeleteId === id) setConfirmDeleteId(null);
    if (editingFieldId === id) setEditingFieldId(null);
  };

  const handleToggleCustomFieldPrint = (id: string) => {
    setField(
      "customFields",
      (settings.customFields || []).map((f) =>
        f.id === id ? { ...f, showInPrint: !f.showInPrint } : f,
      ),
    );
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-[1.02fr_1.35fr_0.85fr] gap-5 items-start">
      {/* COLUMN 1: Item Settings */}
      <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs space-y-5">
        <h3 className="text-xs sm:text-[13px] font-bold text-slate-900 uppercase tracking-wider border-b border-slate-100 pb-2">
          Item Settings
        </h3>

        <div className="space-y-4 pt-0.5">
          {renderCheckboxRow(
            "enableItem",
            "Enable Item",
            "Turn on inventory and item features across vouchers",
          )}

          {renderCheckboxRow(
            "stockMaintenance",
            "Stock Maintenance",
            "Track real-time inventory quantity on hand, in & out",
          )}

          {renderCheckboxRow(
            "itemUnits",
            "Items Unit",
            "Enable units of measurement (PCS, KGS, BOX, etc.)",
          )}

          {renderCheckboxRow(
            "itemCategory",
            "Item Category",
            "Organize items into hierarchical categories & subcategories",
          )}

          {renderCheckboxRow(
            "partyWiseItemRate",
            "Party Wise Item Rate",
            "Remember last agreed selling price specific to each customer",
          )}

          {renderCheckboxRow(
            "itemWiseTax",
            "Item Wise Tax",
            "Specify individual GST rate per product line item",
          )}

          {renderCheckboxRow(
            "itemWiseDiscount",
            "Item Wise Discount",
            "Allow item percentage or flat amount discounts",
          )}

          {renderCheckboxRow(
            "wholesalePrice",
            "Wholesale Price",
            "Enable wholesale pricing tier with minimum wholesale quantity thresholds",
          )}
        </div>
      </div>

      {/* COLUMN 2: Additional Item Fields */}
      <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs space-y-4">
        <h3 className="text-xs sm:text-[13px] font-bold text-slate-900 uppercase tracking-wider border-b border-slate-100 pb-2">
          Additional Item Fields
        </h3>

        {/* MRP/Price */}
        <div className="space-y-4 pt-0.5">
          <h4 className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
            MRP/Price
          </h4>

          <div className="space-y-2">
            {renderLabelFieldRow("mrpEnabled", "mrpLabel", "MRP", "MRP", {
              labelTooltip: "Maximum Retail Price field",
            })}

            {renderCheckboxRow(
              "calculateSalePriceFromMrpDisc",
              "Calculate Sale Price From MRP & Disc.",
              "Automatically recalculate Sale Price and Wholesale Price from MRP and discount percentage",
              { disabled: !settings.mrpEnabled },
            )}

            {renderCheckboxRow(
              "calculateTaxOnMrp",
              "Calculate Tax Based on MRP",
              "Compute GST on MRP valuation instead of discounted unit selling price",
              { disabled: !settings.mrpEnabled },
            )}
          </div>
        </div>

        {/* Batch Tracking */}
        <div className="space-y-4 pt-3 border-t border-slate-100">
          <div className="flex items-center gap-1.5">
            <h4 className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              Batch Tracking
            </h4>
            <SettingsInfoPopover
              info={SETTINGS_INFO.batchTracking}
              iconClassName="w-4 h-4 text-slate-400"
            />
          </div>
          <div className="space-y-2">
            {renderLabelFieldRow(
              "batchNoEnabled",
              "batchNoLabel",
              "Batch No.",
              "Batch No.",
            )}

            {renderLabelFieldRow(
              "expDateEnabled",
              "expDateLabel",
              "Exp Date",
              "Exp. Date",
              {
                middleControl: (
                  <select
                    value={settings.expDateFormat}
                    disabled={!settings.expDateEnabled}
                    onChange={(e) =>
                      setField("expDateFormat", e.target.value as ExpDateFormat)
                    }
                    className="text-xs font-medium px-2 py-1 border border-slate-200 rounded-lg bg-white text-slate-700 disabled:bg-slate-50 disabled:text-slate-400 cursor-pointer outline-none focus:border-[#33077C]"
                  >
                    <option value="mm/yy">mm/yy</option>
                    <option value="dd/mm/yy">dd/mm/yy</option>
                    <option value="mm/yyyy">mm/yyyy</option>
                    <option value="dd/mm/yyyy">dd/mm/yyyy</option>
                  </select>
                ),
              },
            )}

            {renderLabelFieldRow(
              "mfgDateEnabled",
              "mfgDateLabel",
              "Mfg Date",
              "Mfg. Date",
              {
                middleControl: (
                  <select
                    value={settings.mfgDateFormat}
                    disabled={!settings.mfgDateEnabled}
                    onChange={(e) =>
                      setField("mfgDateFormat", e.target.value as MfgDateFormat)
                    }
                    className="text-xs font-medium px-2 py-1 border border-slate-200 rounded-lg bg-white text-slate-700 disabled:bg-slate-50 disabled:text-slate-400 cursor-pointer outline-none focus:border-[#33077C]"
                  >
                    <option value="dd/mm/yy">dd/mm/yy</option>
                    <option value="mm/yy">mm/yy</option>
                    <option value="dd/mm/yyyy">dd/mm/yyyy</option>
                  </select>
                ),
              },
            )}
          </div>
        </div>
      </div>

      {/* COLUMN 3: Item Custom Fields */}
      <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-2">
          <h3 className="text-xs sm:text-[13px] font-bold text-slate-900 uppercase tracking-wider">
            Item Custom Fields
          </h3>
          <SettingsInfoPopover
            info={SETTINGS_INFO.itemCustomFields}
            iconClassName="w-4 h-4 text-slate-400"
          />
        </div>

        <div>
          <button
            type="button"
            onClick={() => setIsAddingCustomField((prev) => !prev)}
            className="text-xs sm:text-[13px] font-semibold text-[#33077C] hover:underline flex items-center gap-1 cursor-pointer"
          >
            <span>Add Custom Fields &gt;</span>
          </button>
        </div>

        {isAddingCustomField && (
          <div className="p-3 rounded-xl border border-purple-200/80 bg-purple-50/40 space-y-4">
            <div>
              <input
                type="text"
                value={newCustomFieldName}
                onChange={(e) => {
                  setNewCustomFieldName(e.target.value);
                  if (customFieldError) setCustomFieldError("");
                }}
                placeholder="Field label (e.g. Color, Brand, Expiry Note)"
                className={`w-full h-9 px-3 rounded-lg border bg-white text-xs font-medium text-slate-800 outline-none ${
                  customFieldError
                    ? "border-rose-400 focus:border-rose-500"
                    : "border-slate-200 focus:border-[#33077C]"
                }`}
              />
              {customFieldError && (
                <p className="text-[11px] font-medium text-rose-500 mt-1">
                  {customFieldError}
                </p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <select
                value={newCustomFieldType}
                onChange={(e) =>
                  setNewCustomFieldType(e.target.value as ItemCustomFieldType)
                }
                aria-label="Custom field type"
                className="h-8 px-2.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 outline-none focus:border-[#33077C]"
              >
                <option value="text">Text</option>
                <option value="number">Number</option>
                <option value="date">Date</option>
              </select>

              <label className="flex items-center gap-2 px-2 h-8 rounded-lg border border-slate-200 bg-white text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={newCustomFieldRequired}
                  onChange={(e) => setNewCustomFieldRequired(e.target.checked)}
                  className="w-4 h-4 "
                />
                <span>Required</span>
              </label>
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
              <input
                type="checkbox"
                checked={newCustomFieldPrint}
                onChange={(e) => setNewCustomFieldPrint(e.target.checked)}
                className="w-4 h-4 "
              />
              <span>Show in invoice print</span>
            </label>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleAddCustomField}
                className="h-8 px-3 rounded-lg bg-[#33077C] hover:bg-[#4309A2] text-white text-xs font-bold cursor-pointer"
              >
                Save Field
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsAddingCustomField(false);
                  setNewCustomFieldName("");
                  setNewCustomFieldType("text");
                  setNewCustomFieldRequired(false);
                  setCustomFieldError("");
                }}
                className="h-8 px-3 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-600 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        <div className="space-y-4 pt-2 border-t border-slate-100">
          <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
            Configured Fields ({(settings.customFields || []).length})
          </span>
          {(settings.customFields || []).length === 0 ? (
            <div className="py-4 px-3 rounded-xl border border-dashed border-slate-200 bg-slate-50/50 text-center">
              <p className="text-xs font-medium text-slate-500">
                No custom fields configured yet.
              </p>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Click &quot;Add Custom Fields &gt;&quot; above to add attributes.
              </p>
            </div>
          ) : (
            settings.customFields.map((cf) => {
              const isEditing = editingFieldId === cf.id;
              const isConfirmingDelete = confirmDeleteId === cf.id;
              const fieldType = cf.type || "text";
              const fieldErr = validationErrors[`customField:${cf.id}`];

              if (isEditing) {
                return (
                  <div
                    key={cf.id}
                    className="p-3 rounded-xl border border-purple-200 bg-purple-50/40 space-y-2"
                  >
                    <input
                      type="text"
                      value={editFieldName}
                      onChange={(e) => {
                        setEditFieldName(e.target.value);
                        if (editFieldError) setEditFieldError("");
                      }}
                      placeholder="Field label"
                      className="w-full h-8 px-2.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-800 outline-none focus:border-[#33077C]"
                    />
                    {editFieldError && (
                      <p className="text-[11px] font-medium text-rose-500">
                        {editFieldError}
                      </p>
                    )}
                    <div className="grid grid-cols-2 gap-2">
                      <select
                        value={editFieldType}
                        onChange={(e) =>
                          setEditFieldType(e.target.value as ItemCustomFieldType)
                        }
                        className="h-8 px-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 outline-none focus:border-[#33077C]"
                      >
                        <option value="text">Text</option>
                        <option value="number">Number</option>
                        <option value="date">Date</option>
                      </select>
                      <label className="flex items-center gap-1.5 px-2 h-8 rounded-lg border border-slate-200 bg-white text-xs text-slate-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={editFieldRequired}
                          onChange={(e) => setEditFieldRequired(e.target.checked)}
                          className="w-4 h-4 "
                        />
                        <span>Required</span>
                      </label>
                    </div>
                    <label className="flex items-center gap-2 text-[11px] text-slate-600 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={editFieldPrint}
                        onChange={(e) => setEditFieldPrint(e.target.checked)}
                        className="w-4 h-4 "
                      />
                      <span>Show in invoice print</span>
                    </label>
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingFieldId(null);
                          setEditFieldError("");
                        }}
                        className="h-7 px-2.5 rounded-lg border border-slate-200 bg-white text-[11px] font-semibold text-slate-600 cursor-pointer inline-flex items-center gap-1"
                      >
                        <X className="w-3 h-3" />
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSaveEditCustomField(cf.id)}
                        className="h-7 px-2.5 rounded-lg bg-[#33077C] text-white text-[11px] font-bold cursor-pointer inline-flex items-center gap-1"
                      >
                        <Check className="w-3 h-3" />
                        Save
                      </button>
                    </div>
                  </div>
                );
              }

              return (
                <div
                  key={cf.id}
                  className={`px-3 py-2 bg-slate-50/80 rounded-xl text-xs font-medium text-slate-700 border space-y-1 ${
                    fieldErr ? "border-rose-300 bg-rose-50/30" : "border-slate-100"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <label
                          onClick={(e) => {
                            if (window.getSelection()?.toString()) e.preventDefault();
                          }}
                          className="inline-flex items-center gap-2 cursor-pointer select-text"
                        >
                          <input
                            type="checkbox"
                            checked={Boolean(cf.enabled)}
                            onChange={() => handleToggleCustomFieldEnabled(cf.id)}
                            className="w-4 h-4 rounded border-slate-300 text-[#33077C] focus:ring-[#33077C] shrink-0"
                          />
                          <span className="truncate font-semibold text-slate-800">
                            {cf.name}
                          </span>
                        </label>
                        <span className="px-1.5 py-0.5 rounded bg-slate-200/70 text-slate-600 text-[10px] font-semibold">
                          {CUSTOM_FIELD_TYPE_LABELS[fieldType]}
                        </span>
                        {cf.required && (
                          <span className="px-1.5 py-0.5 rounded bg-rose-100/80 text-rose-700 text-[10px] font-bold">
                            Required
                          </span>
                        )}
                      </div>
                      <label className="inline-flex items-center gap-1.5 text-[10px] text-slate-400 cursor-pointer ml-6 mt-0.5">
                        <input
                          type="checkbox"
                          checked={cf.showInPrint}
                          onChange={() => handleToggleCustomFieldPrint(cf.id)}
                          className="w-3 h-3 "
                        />
                        <span>Show in print</span>
                      </label>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <span
                        className={`text-[10px] font-semibold mr-1 ${
                          cf.enabled ? "text-emerald-600" : "text-slate-400"
                        }`}
                      >
                        {cf.enabled ? "On" : "Off"}
                      </span>
                      <button
                        type="button"
                        onClick={() => startEditCustomField(cf)}
                        className="p-1 rounded-lg text-slate-400 hover:text-[#33077C] hover:bg-purple-50 cursor-pointer"
                        title="Edit custom field"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmDeleteId((prev) =>
                            prev === cf.id ? null : cf.id,
                          )
                        }
                        className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                        title="Delete custom field"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {isConfirmingDelete && (
                    <div className="flex items-center justify-between gap-2 pt-1.5 mt-1 border-t border-slate-200/70">
                      <span className="text-[11px] font-semibold text-rose-600">
                        Delete &quot;{cf.name}&quot;?
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2 py-0.5 rounded bg-white border border-slate-200 text-[10px] font-semibold text-slate-600 cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveCustomField(cf.id)}
                          className="px-2 py-0.5 rounded bg-rose-600 text-white text-[10px] font-bold cursor-pointer"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  )}

                  {fieldErr && (
                    <p className="text-[11px] font-medium text-rose-500">
                      {fieldErr}
                    </p>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
