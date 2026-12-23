import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Plus } from 'lucide-react';
import {
  useAddPrefixOptionMutation,
  useGetNumberingSettingsQuery,
  PrefixItem,
  TransactionPrefixesMap,
} from '../../api/platform/numberingApi';
import type { SettingsSuite } from '../../api/platform/settingsSuite';
import { useAuth } from '../../context/AuthContext';
import { toast } from '../../utils/toast';
import { getApiErrorMessage } from '../../utils/formValidation';

export type ManualDocNumberModuleKey =
  | 'estimation'
  | 'proforma_invoice'
  | 'sale_invoice'
  | 'sales_order'
  | 'delivery_challan'
  | 'payment_in'
  | 'sales_return'
  | 'purchase_request'
  | 'purchase_bill'
  | 'purchase_return'
  | 'payment_out'
  // Client Management / Platform prefixes
  | 'quotation'
  | 'proforma'
  | 'invoice';

const MODULE_DEFAULT_PREFIXES: Record<ManualDocNumberModuleKey, string> = {
  estimation: 'EST-',
  proforma_invoice: 'PRO-',
  sale_invoice: 'INV-',
  sales_order: 'SO-',
  delivery_challan: 'DC-',
  payment_in: 'PIN-',
  sales_return: 'SR-',
  purchase_request: 'PR-',
  purchase_bill: 'PB-',
  purchase_return: 'PRT-',
  payment_out: 'POUT-',
  // No guessed prefix: only what Settings returns is used
  quotation: '',
  proforma: '',
  invoice: '',
};

const FIELD_KEY_ALIASES: Partial<Record<ManualDocNumberModuleKey, string[]>> = {
  sales_order: ['sales_order', 'sale_order'],
  sales_return: ['sales_return', 'sale_return'],
};

const resolveModulePrefixItem = (
  apiMap: TransactionPrefixesMap | undefined,
  moduleKey: ManualDocNumberModuleKey,
): PrefixItem | undefined => {
  const candidates = FIELD_KEY_ALIASES[moduleKey] || [moduleKey];
  for (const k of candidates) {
    if (apiMap?.[k]) return apiMap[k];
  }
  return undefined;
};

export interface ManualDocNumberInputProps {
  moduleKey: ManualDocNumberModuleKey;
  firmId?: string | null;
  /** Settings suite to read the prefixes from; leave out for the Retail forms. */
  suite?: SettingsSuite;
  /** Platform administrator: prefixes belong to the platform, not to an organization. */
  stripOrganizationHeader?: boolean;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  size?: 'sm' | 'md';
  maxLength?: number;
  sanitizeSuffix?: (raw: string) => string;
  disabled?: boolean;
  hasError?: boolean;
  className?: string;
}

/**
 * Combined document manual-number control with a Settings -> Numbering & Prefix
 * selector on the left (scoped to the active Firm and module) and editable number
 * input on the right.
 */
export const ManualDocNumberInput: React.FC<ManualDocNumberInputProps> = ({
  moduleKey,
  firmId,
  suite,
  stripOrganizationHeader,
  value,
  onChange,
  placeholder = 'Enter No',
  size = 'md',
  maxLength,
  sanitizeSuffix,
  disabled = false,
  hasError = false,
  className = '',
}) => {
  const { isAdmin, isSuperAdmin } = useAuth();
  const canManagePrefixes = Boolean(isAdmin || isSuperAdmin);

  const normalizedFirmId = firmId && firmId.trim() ? firmId.trim() : undefined;
  const { data: numberingRes } = useGetNumberingSettingsQuery(
    suite
      ? { suite, stripOrganizationHeader: Boolean(stripOrganizationHeader) }
      : normalizedFirmId
        ? { firmId: normalizedFirmId }
        : undefined,
  );
  const [addPrefixOption, { isLoading: isAddingPrefix }] =
    useAddPrefixOptionMutation();

  const [isOpen, setIsOpen] = useState(false);
  const [preferredPrefix, setPreferredPrefix] = useState<string | null>(null);
  const [newPrefixText, setNewPrefixText] = useState('');
  const [menuPos, setMenuPos] = useState<{
    top: number;
    left: number;
    openUpward: boolean;
  } | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Reset manual prefix override when switching Firm so the new Firm's Settings prefix takes effect
  useEffect(() => {
    setPreferredPrefix(null);
  }, [normalizedFirmId, moduleKey]);

  // A saved prefix with characters the document number refuses would make every save fail
  const isUsablePrefix = (prefix: string) => !suite || !sanitizeSuffix || sanitizeSuffix(prefix) === prefix;

  const configuredModulePrefix = useMemo(() => {
    const item = resolveModulePrefixItem(
      { ...numberingRes?.data?.corePrefixes, ...numberingRes?.data?.transactionPrefixes },
      moduleKey,
    );
    if (item && typeof item.prefix === 'string') {
      const trimmed = item.prefix.trim();
      return trimmed && isUsablePrefix(trimmed) ? trimmed : 'None';
    }
    return MODULE_DEFAULT_PREFIXES[moduleKey] || 'None';
  }, [numberingRes, moduleKey]);

  const availablePrefixes = useMemo(() => {
    const set = new Set<string>();
    const rawOptions = numberingRes?.data?.prefixOptions;
    if (Array.isArray(rawOptions)) {
      for (const opt of rawOptions) {
        const t = typeof opt === 'string' ? opt.trim() : '';
        if (t && t !== 'None' && isUsablePrefix(t)) set.add(t);
      }
    }
    if (configuredModulePrefix && configuredModulePrefix !== 'None') {
      set.add(configuredModulePrefix);
    } else if (set.size === 0 && MODULE_DEFAULT_PREFIXES[moduleKey]) {
      set.add(MODULE_DEFAULT_PREFIXES[moduleKey]);
    }
    return Array.from(set);
  }, [numberingRes, configuredModulePrefix, moduleKey]);

  // Match longest Settings prefix first when splitting an existing value into (prefix, suffix)
  const parsed = useMemo(() => {
    const rawVal = value || '';
    if (!rawVal) {
      const defaultPref = preferredPrefix ?? configuredModulePrefix;
      return { prefix: defaultPref || 'None', suffix: '' };
    }

    const sorted = [...availablePrefixes].sort((a, b) => b.length - a.length);
    for (const pref of sorted) {
      if (rawVal.startsWith(pref)) {
        return {
          prefix: pref,
          suffix: rawVal.slice(pref.length),
        };
      }
    }
    // Existing custom value without a configured prefix stays verbatim under "None"
    return { prefix: 'None', suffix: rawVal };
  }, [value, availablePrefixes, preferredPrefix, configuredModulePrefix]);

  const updateMenuPosition = () => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;
    const openUpward = spaceBelow < 240 && spaceAbove > spaceBelow;
    const menuWidth = Math.max(rect.width, 200);
    const clampedLeft = Math.max(
      8,
      Math.min(rect.left, window.innerWidth - menuWidth - 8),
    );
    setMenuPos({
      top: openUpward ? rect.top - 6 : rect.bottom + 6,
      left: clampedLeft,
      openUpward,
    });
  };

  useEffect(() => {
    if (!isOpen) return;

    const handleScrollOrResize = (e: Event) => {
      if (menuRef.current?.contains(e.target as Node)) return;
      updateMenuPosition();
    };
    const handleClickOutside = (e: MouseEvent) => {
      const t = e.target as Node;
      if (containerRef.current?.contains(t) || menuRef.current?.contains(t)) {
        return;
      }
      setIsOpen(false);
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };

    window.addEventListener('scroll', handleScrollOrResize, true);
    window.addEventListener('resize', handleScrollOrResize);
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('scroll', handleScrollOrResize, true);
      window.removeEventListener('resize', handleScrollOrResize);
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const applyPrefix = (nextPrefix: string) => {
    const clean = nextPrefix && nextPrefix !== 'None' ? nextPrefix : '';
    setPreferredPrefix(nextPrefix || 'None');
    setIsOpen(false);
    if (parsed.suffix) {
      const combined = `${clean}${parsed.suffix}`;
      onChange(maxLength ? combined.slice(0, maxLength) : combined);
    }
    inputRef.current?.focus();
  };

  const handleSuffixChange = (raw: string) => {
    const nextSuffix = sanitizeSuffix ? sanitizeSuffix(raw) : raw;
    if (!nextSuffix) {
      onChange('');
      return;
    }
    const activePref =
      parsed.prefix && parsed.prefix !== 'None' ? parsed.prefix : '';
    const combined = `${activePref}${nextSuffix}`;
    onChange(maxLength ? combined.slice(0, maxLength) : combined);
  };

  const handleAddCustomPrefix = async () => {
    const trimmed = newPrefixText.trim();
    if (!trimmed) return;
    try {
      await addPrefixOption({ prefix: trimmed, suite, stripOrganizationHeader }).unwrap();
      setNewPrefixText('');
      applyPrefix(trimmed);
      toast.success(`Prefix "${trimmed}" added.`);
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to add custom prefix.'));
    }
  };

  const heightCls = size === 'sm' ? 'h-9 rounded-lg' : 'h-11 rounded-xl';
  const inputTextCls =
    size === 'sm' ? 'text-xs font-semibold' : 'text-xs sm:text-[13px] font-medium';
  const hasActivePrefix = Boolean(parsed.prefix && parsed.prefix !== 'None');

  return (
    <div ref={containerRef} className={`relative flex items-stretch ${heightCls} bg-white border transition-all overflow-hidden ${
      disabled
        ? 'bg-slate-100/70 border-slate-200 text-slate-400 cursor-not-allowed'
        : hasError
          ? 'border-rose-400 focus-within:border-rose-500 focus-within:ring-4 focus-within:ring-rose-500/10'
          : 'border-slate-200 hover:border-slate-300 focus-within:border-primary focus-within:ring-4 focus-within:ring-primary/10'
    } ${className}`}>
      {/* Left Prefix Dropdown Trigger from Settings -> Numbering & Prefix */}
      <button
        type="button"
        disabled={disabled}
        onClick={() => {
          if (disabled) return;
          if (!isOpen) updateMenuPosition();
          setIsOpen((prev) => !prev);
          setNewPrefixText('');
        }}
        title="Select numbering prefix from Settings"
        className={`px-2.5 flex items-center gap-1 border-r border-slate-200 shrink-0 transition-colors select-none ${
          disabled
            ? 'cursor-not-allowed bg-slate-100 text-slate-400'
            : hasActivePrefix
              ? 'bg-purple-50/70 hover:bg-purple-100/70 text-primary-text cursor-pointer'
              : 'bg-slate-50 hover:bg-slate-100 text-slate-500 cursor-pointer'
        }`}
      >
        <span className="text-xs font-semibold max-w-[68px] truncate">
          {hasActivePrefix ? parsed.prefix : 'None'}
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 shrink-0 transition-transform duration-150 ${
            isOpen ? 'rotate-180 text-primary-text' : 'text-slate-400'
          }`}
        />
      </button>

      {/* Right Number / Suffix Text Input */}
      <input
        ref={inputRef}
        type="text"
        disabled={disabled}
        value={parsed.suffix}
        onChange={(e) => handleSuffixChange(e.target.value)}
        placeholder={placeholder}
        className={`flex-1 min-w-0 px-3 bg-transparent text-slate-800 placeholder:text-slate-400 outline-none ${inputTextCls} ${
          disabled ? 'cursor-not-allowed text-slate-400' : ''
        }`}
      />

      {/* Portal Dropdown Menu */}
      {isOpen &&
        menuPos &&
        createPortal(
          <div
            ref={menuRef}
            style={{
              position: 'fixed',
              top: menuPos.openUpward ? undefined : menuPos.top,
              bottom: menuPos.openUpward
                ? window.innerHeight - menuPos.top
                : undefined,
              left: menuPos.left,
              minWidth: 205,
              zIndex: 99999,
            }}
            className="bg-white rounded-xl shadow-2xl border border-slate-200 p-1.5 space-y-1.5"
          >
            <div className="max-h-48 overflow-y-auto space-y-0.5 custom-scrollbar">
              <button
                type="button"
                onClick={() => applyPrefix('None')}
                className={`w-full px-2.5 py-1.5 rounded-lg flex items-center justify-between text-xs cursor-pointer ${
                  !hasActivePrefix
                    ? 'bg-primary/10 text-primary-text font-bold'
                    : 'text-slate-600 font-medium hover:bg-slate-50'
                }`}
              >
                <span>None</span>
                {!hasActivePrefix && (
                  <Check className="w-3.5 h-3.5 text-primary-text" />
                )}
              </button>

              {availablePrefixes.map((opt) => {
                const isSelected = parsed.prefix === opt;
                const isModuleDefault = configuredModulePrefix === opt;
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => applyPrefix(opt)}
                    className={`w-full px-2.5 py-1.5 rounded-lg flex items-center justify-between gap-2 text-xs cursor-pointer ${
                      isSelected
                        ? 'bg-primary/10 text-primary-text font-bold'
                        : 'text-slate-700 font-medium hover:bg-slate-50'
                    }`}
                  >
                    <span className="truncate">{opt}</span>
                    <span className="flex items-center gap-1 shrink-0">
                      {isModuleDefault && (
                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-purple-100 text-primary-text">
                          Default
                        </span>
                      )}
                      {isSelected && (
                        <Check className="w-3.5 h-3.5 text-primary-text" />
                      )}
                    </span>
                  </button>
                );
              })}
            </div>

            {canManagePrefixes && (
              <div className="pt-1.5 border-t border-slate-100 flex items-center gap-1.5">
                <input
                  type="text"
                  maxLength={24}
                  value={newPrefixText}
                  onChange={(e) =>
                    setNewPrefixText(suite && sanitizeSuffix ? sanitizeSuffix(e.target.value) : e.target.value)
                  }
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      e.stopPropagation();
                      void handleAddCustomPrefix();
                    }
                  }}
                  placeholder="Add prefix..."
                  className="flex-1 min-w-0 h-8 px-2.5 text-xs border border-slate-200 rounded-lg outline-none focus:border-primary"
                />
                <button
                  type="button"
                  disabled={isAddingPrefix || !newPrefixText.trim()}
                  onClick={() => void handleAddCustomPrefix()}
                  className="h-8 px-2.5 bg-primary hover:bg-primary disabled:opacity-50 text-white text-[11px] font-bold rounded-lg cursor-pointer flex items-center gap-1 uppercase shrink-0"
                >
                  <Plus className="w-3 h-3" />
                  <span>Add</span>
                </button>
              </div>
            )}
          </div>,
          document.body,
        )}
    </div>
  );
};
