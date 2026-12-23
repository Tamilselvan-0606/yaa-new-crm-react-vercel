import React, { useEffect, useRef, useState } from "react";
import { AlertTriangle, BadgeCheck, RefreshCw } from "lucide-react";
import { FormError } from "../../../components/common/FormError";
import {
  gstinApi,
  isValidGstinFormat,
  locationFromGstin,
  normalizeGstin,
  toGstinLookupError,
  type GstinDetails,
  type GstinLocation,
  type GstinLookupError,
} from "../../../api/commerce/gstinApi";
import { toast } from "../../../utils/toast";

/**
 * Standard Form Styling Tokens & Utilities for Sale Management
 * Consistent styling across all forms/modals in sales-hub, purchase, and inventory.
 */

// Form Label standard class
export const FORM_LABEL_CLS =
  "text-xs sm:text-[13px] font-medium text-slate-500 block mb-1.5";

// Form Input standard class (h-11, rounded-xl, slate-200 border, purple focus)
export const FORM_INPUT_CLS =
  "w-full h-11 px-4 bg-white border border-slate-200 hover:border-slate-300 rounded-xl text-xs sm:text-[13px] font-medium text-slate-700 outline-none focus:border-primary focus:ring-4 focus:ring-primary/10 transition-all";

// Form Input error state
export const FORM_INPUT_ERROR_CLS =
  "w-full h-11 px-4 bg-white border border-rose-400 hover:border-rose-500 rounded-xl text-xs sm:text-[13px] font-medium text-slate-700 outline-none focus:border-rose-500 focus:ring-4 focus:ring-rose-500/10 transition-all";

// Form Input disabled state
export const FORM_INPUT_DISABLED_CLS =
  "w-full h-11 px-4 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-[13px] font-medium text-slate-500 cursor-not-allowed outline-none";

// Form Select dropdown class
export const FORM_SELECT_CLS =
  "w-full h-11 px-4 bg-white border border-slate-200 hover:border-slate-300 rounded-xl text-xs sm:text-[13px] font-medium text-slate-700 outline-none focus:border-primary focus:ring-4 focus:ring-primary/10 transition-all cursor-pointer";

// Form Select dropdown error state
export const FORM_SELECT_ERROR_CLS =
  "w-full h-11 px-4 bg-white border border-rose-400 hover:border-rose-500 rounded-xl text-xs sm:text-[13px] font-medium text-slate-700 outline-none focus:border-rose-500 focus:ring-4 focus:ring-rose-500/10 transition-all cursor-pointer";

// Form Textarea class
export const FORM_TEXTAREA_CLS =
  "w-full px-4 py-4 leading-relaxed bg-white border border-slate-200 hover:border-slate-300 rounded-xl text-xs sm:text-[13px] font-medium text-slate-700 outline-none focus:border-primary focus:ring-4 focus:ring-primary/10 transition-all resize-none";

// Standard 3-column / 2-column grid containers for modal forms
export const FORM_GRID_3_CLS = "grid grid-cols-1 md:grid-cols-3 gap-4";
export const FORM_GRID_2_CLS = "grid grid-cols-1 sm:grid-cols-2 gap-4";

// Standard Modal Footer Buttons
export const FORM_CANCEL_BTN_CLS =
  "h-10 px-4 rounded-xl border border-slate-200 hover:border-slate-300 text-xs sm:text-[13px] font-bold text-slate-600 hover:bg-slate-50 hover:text-slate-800 transition-all cursor-pointer shadow-2xs flex items-center justify-center gap-2";

export const FORM_SUBMIT_BTN_CLS =
  "h-10 px-5 rounded-xl bg-primary hover:bg-primary text-white text-xs sm:text-[13px] font-bold shadow-md hover:shadow-lg transition-all active:scale-[0.98] cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50";

/**
 * Helper to dynamically compute input class name with error handling
 */
export const getFormInputCls = (hasError?: boolean, extra = ""): string => {
  return `${hasError ? FORM_INPUT_ERROR_CLS : FORM_INPUT_CLS} ${extra}`.trim();
};

/**
 * Standard Form Label Component with optional red asterisk
 */
export interface FormLabelProps extends React.LabelHTMLAttributes<HTMLLabelElement> {
  children: React.ReactNode;
  required?: boolean;
  className?: string;
}

export const FormLabel: React.FC<FormLabelProps> = ({
  children,
  required = false,
  className = "",
  ...props
}) => (
  <label className={`${FORM_LABEL_CLS} ${className}`.trim()} {...props}>
    {children}
    {required && <span className="text-rose-500 ml-1">*</span>}
  </label>
);

/**
 * FormField wrapper container combining FormLabel, input/select children, and FormError
 */
export interface FormFieldProps {
  label?: React.ReactNode;
  required?: boolean;
  error?: string;
  className?: string;
  children: React.ReactNode;
}

export const FormField: React.FC<FormFieldProps> = ({
  label,
  required = false,
  error,
  className = "",
  children,
}) => (
  <div className={className}>
    {label && <FormLabel required={required}>{label}</FormLabel>}
    {children}
    {error && <FormError message={error} />}
  </div>
);

/**
 * Keystroke sanitizer: disallow typing non-numeric characters in number-only fields (e.g. phone)
 */
export const handleNumberOnlyKeyDown = (
  e: React.KeyboardEvent<HTMLInputElement>
) => {
  if (
    e.key === "Backspace" ||
    e.key === "Delete" ||
    e.key === "ArrowLeft" ||
    e.key === "ArrowRight" ||
    e.key === "Tab" ||
    e.key === "Enter" ||
    e.ctrlKey ||
    e.metaKey
  ) {
    return;
  }
  if (!/^[0-9]$/.test(e.key)) {
    e.preventDefault();
  }
};

// Re-export text capitalization utilities
export {
  capitalizeFirstLetter,
  capitalizeWords,
  capitalizeSentences,
  handleCapitalizeChange,
  isExcludedInput,
  useAutoCapitalizeFirstLetter,
  SaleManagementAutoCapitalize,
} from './textUtils';

// Re-export centralized numeric validation architecture
export {
  parseNumericValue,
  requiredPositiveNumber,
  nonNegativeNumber,
  optionalNonNegativeNumber,
  validPercentage,
  validCurrencyAmount,
  validQuantity,
  validRange,
  validSignedAdjustment,
  handleNonNegativeKeyDown,
  sanitizeNonNegativeInput,
} from '../../../utils/validation';

export type GstinCheck =
  | { phase: 'idle' }
  | { phase: 'loading' }
  | { phase: 'verified'; details: GstinDetails }
  | { phase: 'error'; gstin: string; error: GstinLookupError };

/**
 * GSTIN verification for a form (GET /commerce/gstin/{gstin}); render it with `GstinField`.
 * `resetKey` identifies the open form: when it changes (opened, closed, another record) the result is dropped.
 */
export const useGstinCheck = (
  resetKey: string,
  onVerified: (details: GstinDetails, location: GstinLocation | null) => void,
) => {
  const [check, setCheck] = useState<GstinCheck>({ phase: 'idle' });
  const requestRef = useRef(0);
  const onVerifiedRef = useRef(onVerified);
  onVerifiedRef.current = onVerified;

  /** Drops the result, and any lookup still running. */
  const reset = () => {
    requestRef.current += 1;
    setCheck({ phase: 'idle' });
  };

  useEffect(() => {
    reset();
    return () => {
      requestRef.current += 1;
    };
  }, [resetKey]);

  const verify = async (rawGstin: string, refresh = false) => {
    const gstin = normalizeGstin(rawGstin);
    if (!isValidGstinFormat(gstin)) return;
    const requestId = ++requestRef.current;
    setCheck({ phase: 'loading' });
    try {
      const details = await gstinApi.lookup(gstin, refresh);
      const location = await locationFromGstin(details);
      if (requestId !== requestRef.current) return; // edited, or the form was closed meanwhile
      setCheck({ phase: 'verified', details });
      onVerifiedRef.current(details, location);
      if (!details.isActive) {
        toast.warning(`This GSTIN is ${details.status || 'not active'} in the GST records.`);
      }
    } catch (err) {
      if (requestId !== requestRef.current) return;
      setCheck({ phase: 'error', gstin, error: toGstinLookupError(err) });
    }
  };

  /** Call on every edit: the old result no longer applies, and a complete GSTIN is verified straight away. */
  const handleEdit = (gstin: string) => {
    reset();
    if (isValidGstinFormat(gstin)) void verify(gstin);
  };

  /** True (with a toast) while the lookup runs or when the GSTIN was rejected. A lookup outage does not block. */
  const blocksSave = (rawGstin?: string | null): boolean => {
    if (check.phase === 'loading') {
      toast.info('Verifying the GST number, please wait a moment.');
      return true;
    }
    if (check.phase === 'error' && check.error.isInvalid && check.gstin === normalizeGstin(rawGstin || '')) {
      toast.error(check.error.message);
      return true;
    }
    return false;
  };

  return { check, verify, handleEdit, blocksSave };
};

interface GstinFieldProps {
  id?: string;
  label: string;
  required?: boolean;
  name: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  placeholder?: string;
  gst: Pick<ReturnType<typeof useGstinCheck>, "check" | "verify" | "handleEdit">;
  /** Leaves out the Verify button; a complete number is still checked automatically. */
  hideVerifyButton?: boolean;
}

/** GST number input with a Verify button and its result. The lookup itself lives in `useGstinCheck`. */
export const GstinField: React.FC<GstinFieldProps> = ({
  id,
  label,
  required,
  name,
  value,
  onChange,
  error,
  placeholder = 'e.g. 33AAAAA0000A1Z5',
  gst: { check, verify, handleEdit },
  hideVerifyButton = false,
}) => {
  const rejected = check.phase === 'error' && check.error.isInvalid;
  return (
    <div>
      <FormLabel required={required} htmlFor={id}>{label}</FormLabel>
      <div className="relative">
        <input
          id={id}
          type="text"
          name={name}
          maxLength={15}
          autoComplete="off"
          value={value}
          placeholder={placeholder}
          onChange={(e) => {
            const next = normalizeGstin(e.target.value).slice(0, 15);
            onChange(next);
            handleEdit(next);
          }}
          className={getFormInputCls(!!error || rejected, `${hideVerifyButton ? '' : 'pr-[104px] '}font-mono uppercase`)}
        />
        {!hideVerifyButton && (
          <button
            type="button"
            onClick={() => void verify(value, check.phase === 'verified')}
            disabled={check.phase === 'loading' || !isValidGstinFormat(value)}
            title="Verify GSTIN and auto-fill the business details"
            className="absolute right-1.5 top-1/2 -translate-y-1/2 h-8 px-3 rounded-lg text-[12px] font-semibold text-primary-text bg-purple-50 hover:bg-purple-100 border border-purple-100 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1.5"
          >
            {check.phase === 'loading' ? (
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <BadgeCheck className="w-3.5 h-3.5" />
            )}
            <span>{check.phase === 'loading' ? 'Checking' : 'Verify'}</span>
          </button>
        )}
      </div>
      <FormError message={error} />
      {hideVerifyButton && check.phase === 'loading' && !error && (
        <p className="text-[11px] font-medium mt-1 text-fg-secondary">Checking GST number…</p>
      )}
      {check.phase === 'verified' && (
        <p
          className={`text-[11px] font-semibold mt-1 flex items-center gap-1 ${check.details.isActive ? 'text-emerald-600' : 'text-amber-600'}`}
        >
          {check.details.isActive ? <BadgeCheck className="w-3.5 h-3.5" /> : <AlertTriangle className="w-3.5 h-3.5" />}
          {check.details.isActive
            ? 'GSTIN verified. Details filled from GST records.'
            : `GSTIN found, but its status is ${check.details.status || 'not active'}.`}
        </p>
      )}
      {check.phase === 'error' && !error && (
        <p
          className={`text-[11px] font-medium mt-1 flex items-start gap-1 ${check.error.isInvalid ? 'text-rose-500' : 'text-amber-600'}`}
        >
          <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-px" />
          <span>{check.error.message}</span>
        </p>
      )}
    </div>
  );
};
