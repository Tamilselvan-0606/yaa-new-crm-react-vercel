import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Banknote,
  Building2,
  Check,
  ChevronDown,
  CreditCard,
  Globe,
  Landmark,
  Plus,
  ReceiptText,
  Smartphone,
} from 'lucide-react';
import type { OrganizationBankOption } from '../../hooks/useOrganizationBanks';

export interface BasePaymentMethodOption {
  value: string;
  label: string;
}

interface PaymentModeSelectProps {
  value: string;
  onChange: (value: string) => void;
  baseMethods: Array<string | BasePaymentMethodOption>;
  bankOptions?: OrganizationBankOption[];
  onAddBank?: () => void;
  placeholder?: string;
  disabled?: boolean;
  error?: boolean;
  size?: 'compact' | 'md' | 'lg';
  className?: string;
  triggerClassName?: string;
  ariaLabel?: string;
  zIndex?: number;
}

const getPaymentIcon = (value: string, isBankAccount: boolean) => {
  if (isBankAccount) {
    return <Landmark className="w-3.5 h-3.5 text-blue-600 shrink-0" />;
  }
  const lower = value.toLowerCase();
  if (lower.includes('cash')) {
    return <Banknote className="w-3.5 h-3.5 text-emerald-600 shrink-0" />;
  }
  if (lower.includes('cheque') || lower.includes('check')) {
    return <ReceiptText className="w-3.5 h-3.5 text-amber-600 shrink-0" />;
  }
  if (lower.includes('upi')) {
    return <Smartphone className="w-3.5 h-3.5 text-primary-text shrink-0" />;
  }
  if (lower.includes('card')) {
    return <CreditCard className="w-3.5 h-3.5 text-indigo-600 shrink-0" />;
  }
  if (lower.includes('online')) {
    return <Globe className="w-3.5 h-3.5 text-sky-600 shrink-0" />;
  }
  if (lower.includes('credit')) {
    return <Building2 className="w-3.5 h-3.5 text-orange-600 shrink-0" />;
  }
  return <Landmark className="w-3.5 h-3.5 text-blue-600 shrink-0" />;
};

export const PaymentModeSelect: React.FC<PaymentModeSelectProps> = ({
  value,
  onChange,
  baseMethods,
  bankOptions = [],
  onAddBank,
  placeholder = 'Select Payment Mode',
  disabled = false,
  error = false,
  size = 'compact',
  className = '',
  triggerClassName = '',
  ariaLabel = 'Payment mode',
  zIndex = 999999,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [dropdownPos, setDropdownPos] = useState<{
    top: number;
    left: number;
    width: number;
    openUpward: boolean;
    maxHeight: number;
  } | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const allOptions = useMemo(() => {
    const normalizedBase = baseMethods.map((m) =>
      typeof m === 'string'
        ? { value: m, label: m, isBankAccount: false, subLabel: undefined as string | undefined }
        : { value: m.value, label: m.label, isBankAccount: false, subLabel: undefined as string | undefined },
    );

    const existingValues = new Set(
      normalizedBase.map((o) => o.value.toLowerCase()),
    );

    const dynamicBanks = bankOptions
      .filter((b) => !existingValues.has(b.value.toLowerCase()))
      .map((b) => ({
        value: b.value,
        label: b.label,
        isBankAccount: true,
        subLabel: b.isDefault ? 'Default' : undefined,
      }));

    const combined = [...dynamicBanks, ...normalizedBase];

    if (
      value &&
      !combined.some((o) => o.value.toLowerCase() === value.toLowerCase())
    ) {
      combined.push({
        value,
        label: value,
        isBankAccount: true,
        subLabel: undefined,
      });
    }

    return combined;
  }, [baseMethods, bankOptions, value]);

  const selectedOption = allOptions.find(
    (o) => o.value.toLowerCase() === String(value || '').toLowerCase(),
  );

  const updatePosition = () => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;
    const openUpward = spaceBelow < 240 && spaceAbove > spaceBelow;
    const maxHeight = Math.max(
      140,
      Math.min(270, (openUpward ? spaceAbove : spaceBelow) - 12),
    );
    const viewportWidth = window.innerWidth;
    const menuWidth = Math.min(
      Math.max(rect.width, 190),
      Math.max(160, viewportWidth - 16),
    );
    const clampedLeft = Math.max(
      8,
      Math.min(rect.left, viewportWidth - menuWidth - 8),
    );

    setDropdownPos({
      top: openUpward ? rect.top - 6 : rect.bottom + 6,
      left: clampedLeft,
      width: menuWidth,
      openUpward,
      maxHeight,
    });
  };

  useEffect(() => {
    if (!isOpen) return;
    updatePosition();

    const handleScrollOrResize = () => updatePosition();
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        containerRef.current?.contains(target) ||
        menuRef.current?.contains(target)
      ) {
        return;
      }
      setIsOpen(false);
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setIsOpen(false);
        triggerRef.current?.focus();
      }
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

  const sizeClass =
    size === 'compact'
      ? 'h-8.5 px-2.5 rounded-[6px] text-xs font-semibold'
      : size === 'md'
        ? 'h-10 px-3 rounded-xl text-xs sm:text-[13px] font-medium'
        : 'h-11 px-4 rounded-xl text-xs sm:text-[13px] font-medium';

  return (
    <div ref={containerRef} className={`relative select-none ${className}`}>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        onClick={() => {
          if (disabled) return;
          if (!isOpen) updatePosition();
          setIsOpen((prev) => !prev);
        }}
        className={`w-full ${sizeClass} bg-white border flex items-center justify-between gap-2 transition-all outline-none ${
          disabled
            ? 'bg-slate-100/70 border-slate-200 text-slate-400 cursor-not-allowed'
            : error
              ? 'border-red-500 text-slate-700 focus:border-red-500 focus:ring-2 focus:ring-red-500/15'
              : isOpen
                ? 'border-primary ring-2 ring-primary/10 text-slate-800 cursor-pointer'
                : 'border-slate-200 hover:border-slate-300 text-slate-700 cursor-pointer focus:border-primary focus:ring-2 focus:ring-primary/10'
        } ${triggerClassName}`}
      >
        <span className="flex items-center gap-2 min-w-0 truncate">
          {selectedOption &&
            getPaymentIcon(selectedOption.value, selectedOption.isBankAccount)}
          <span className={selectedOption ? 'truncate' : 'text-slate-400 truncate'}>
            {selectedOption ? selectedOption.label : placeholder}
          </span>
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-slate-400 shrink-0 transition-transform duration-150 ${
            isOpen ? 'rotate-180 text-primary-text' : ''
          }`}
        />
      </button>

      {isOpen &&
        dropdownPos &&
        createPortal(
          <div
            ref={menuRef}
            role="listbox"
            style={{
              position: 'fixed',
              top: dropdownPos.openUpward ? undefined : dropdownPos.top,
              bottom: dropdownPos.openUpward
                ? window.innerHeight - dropdownPos.top
                : undefined,
              left: dropdownPos.left,
              width: dropdownPos.width,
              maxHeight: dropdownPos.maxHeight,
              zIndex,
            }}
            className="bg-white rounded-xl border border-slate-200/90 shadow-2xl shadow-slate-900/15 overflow-hidden flex flex-col text-xs animate-in fade-in zoom-in-95 duration-150"
          >
            <div className="overflow-y-auto p-1 space-y-0.5 flex-1">
              {allOptions.map((opt) => {
                const isSelected =
                  opt.value.toLowerCase() === String(value || '').toLowerCase();
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => {
                      onChange(opt.value);
                      setIsOpen(false);
                    }}
                    className={`w-full px-2.5 py-2 rounded-lg flex items-center justify-between gap-2 text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-primary/10 text-primary-text font-bold'
                        : 'text-slate-700 font-medium hover:bg-purple-50/70 hover:text-primary-text'
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0 flex-1">
                      {getPaymentIcon(opt.value, opt.isBankAccount)}
                      <span className="truncate">{opt.label}</span>
                      {opt.subLabel && (
                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-blue-50 text-blue-600 shrink-0">
                          {opt.subLabel}
                        </span>
                      )}
                    </span>
                    {isSelected && (
                      <Check className="w-3.5 h-3.5 text-primary-text shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>

            {onAddBank && (
              <div className="border-t border-slate-100 p-1 bg-slate-50/60 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setIsOpen(false);
                    onAddBank();
                  }}
                  className="w-full px-2.5 py-2 rounded-lg flex items-center gap-2 text-left text-xs font-bold text-primary-text hover:bg-purple-50 transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5 stroke-[2.5] shrink-0" />
                  <span>Add Bank A/c</span>
                </button>
              </div>
            )}
          </div>,
          document.body,
        )}
    </div>
  );
};
