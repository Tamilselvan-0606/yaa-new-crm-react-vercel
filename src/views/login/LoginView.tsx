import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useAuth } from '../../context/AuthContext';
import { useAuthStore } from '../../store/useAuthStore';
import { authApi } from '../../api/auth/authApi';
import { organizationSubscriptionApi } from '../../api/platform/organizationSubscriptionApi';
import { subscriptionPlanApi, type SubscriptionPlanApiItem } from '../../api/platform/subscriptionPlanApi';
import { api } from '../../services/api';
import type { User } from '../../types';
import { toast } from "../../utils/toast";
import { getApiErrorMessage } from '../../utils/apiErrorMessage';
import { extractApiFieldErrors } from '../../utils/formValidation';
import { FormError } from '../../components/common/FormError';
import { PhoneField } from '../../components/common/PhoneField';
import { MarkedHeadline, Segmented, SplitButton, Wordmark } from '../../ui/ui';
import { BillPrinter } from '../../landing/BillPrinter';
import { GstinField, type GstinCheck } from '../sale-management/utils/formUtils';
import { useSignInSplash } from '../../utils/splash';
import { CustomSelect } from '../../components/common/CustomSelect';
import { FIELD_LABEL_CLASS, fieldClass, ReadOnlyField, TextAreaField, TextField } from '../../components/common/FormField';
import { LocationFields, type LocationMeta } from '../../components/common/LocationFields';
import { gstinApi, isValidGstinFormat, toGstinLookupError, type GstinLookupError } from '../../api/commerce/gstinApi';
import {
  alphabetsOnly,
  alphanumericUpper,
  cleanPincode,
  emailAddress,
  lettersOnly,
  liveGstError,
  livePanError,
  phoneNumber,
  pincodeMatching,
  required,
  strongPassword,
  validateFields,
  validGst,
  validPan,
  type FieldRule,
} from '../../utils/fieldValidators';
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  LogIn,
  ShieldCheck,
  ArrowRight,
  AlertCircle,
  KeyRound,
  Check,
  Clock,
  RotateCw,
  ArrowLeft,
  Grid,
  Smartphone,
  Key,
  Building2,
  X,
  Trash2,
} from 'lucide-react';

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const phoneRegex = /^[+]?[(]?[0-9]{1,4}[)]?[-\s./0-9]{6,15}$/;

const LoginValidationSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'Please enter your mobile number or email address')
    .refine(
      (val) => emailRegex.test(val) || phoneRegex.test(val.replace(/[\s-]/g, '')),
      {
        message: 'Please enter a valid mobile number or email address',
      }
    ),
  password: z.string().min(1, 'Please enter your password'),
  rememberMe: z.boolean().optional(),
});
type LoginFields = z.infer<typeof LoginValidationSchema>;

const ForgotEmailValidationSchema = z.object({
  forgotEmail: z.string().trim().min(1, 'Please enter your registered email address').email('Please enter a valid email address'),
});
type ForgotEmailFields = z.infer<typeof ForgotEmailValidationSchema>;

const SetNewPasswordValidationSchema = z.object({
  newPassword: z.string().min(6, 'Password must be at least 6 characters'),
  confirmPassword: z.string().min(1, 'Please confirm your new password'),
}).refine((data) => data.newPassword === data.confirmPassword, {
  message: 'Passwords do not match',
  path: ['confirmPassword'],
});
type SetNewPasswordFields = z.infer<typeof SetNewPasswordValidationSchema>;

interface BusinessProfileValues {
  logo: string;
  name: string;
  organizationType: string;
  code: string;
  gstNumber: string;
  gstCheck: GstinCheck;
  panNumber: string;
  contactPerson: string;
  phone: string;
  email: string;
  password: string;
  subOrganizationSupport: boolean;
  country: string;
  countryId: string;
  state: string;
  stateId: string;
  district: string;
  districtId: string;
  location: string;
  cityId: string;
  pincode: string;
  signature: string;
  address: string;
}

const INITIAL_BUSINESS_PROFILE: BusinessProfileValues = {
  logo: '',
  name: '',
  organizationType: '',
  code: '',
  gstNumber: '',
  gstCheck: { phase: 'idle' },
  panNumber: '',
  contactPerson: '',
  phone: '',
  email: '',
  password: '',
  subOrganizationSupport: false,
  country: '',
  countryId: '',
  state: '',
  stateId: '',
  district: '',
  districtId: '',
  location: '',
  cityId: '',
  pincode: '',
  signature: '',
  address: '',
};

interface Step {
  label: string;
  title: string;
  subtitle: string;
  /** Error keys that belong to this step. */
  fields: string[];
}

const STEPS: Step[] = [
  {
    label: 'Account',
    title: 'Create your account',
    subtitle: 'Who will manage this workspace?',
    fields: ['contactPerson', 'email', 'phone', 'password'],
  },
  {
    label: 'Business info',
    title: 'Tell us about your business',
    subtitle: 'This appears on your quotes and invoices.',
    fields: ['logo', 'name', 'organizationType'],
  },
  {
    label: 'Address',
    title: 'Where is your business?',
    subtitle: 'Choose from top to bottom. Each list filters the next.',
    fields: ['country', 'state', 'district', 'location', 'pincode', 'address'],
  },
  {
    label: 'GST, PAN & signature',
    title: 'Finish your setup',
    subtitle: 'GST, PAN and signature can be added later.',
    fields: ['gstNumber', 'panNumber', 'signature', 'terms'],
  },
];

/** Index of the first step that shows one of these errors, so a rejected field is never on a hidden step. */
const firstStepWithError = (errors: Record<string, string>): number =>
  Math.max(0, STEPS.findIndex((s) => s.fields.some((f) => errors[f])));

const hasMatchingPhoneDigits = (a: string, b: string): boolean => {
  const da = a.replace(/\D/g, '');
  const db = b.replace(/\D/g, '');
  if (!da || !db) return false;
  if (da === db) return true;
  return (da.length === 10 && db === `91${da}`) || (db.length === 10 && da === `91${db}`);
};

const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
const SECONDARY_BUTTON =
  'h-11 px-7 bg-card hover:bg-paper text-fg font-semibold text-xs sm:text-[13px] border border-line transition-colors cursor-pointer';

const ErrorText: React.FC<{ message?: string }> = ({ message }) =>
  message ? <p className="text-[11px] font-medium text-red-500 mt-1">{message}</p> : null;

/** Preview tile + upload button (+ remove button once there is an image). */
const ImagePicker: React.FC<{
  tileText: string;
  noun: string;
  value: string;
  error?: string;
  onChange: (dataUrl: string) => void;
}> = ({ tileText, noun, value, error, onChange }) => {
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ''; // so the same file can be picked again after it is removed
    if (!file) return;
    if (!IMAGE_TYPES.includes(file.type)) {
      toast.error(`Only image files (PNG, JPG, WEBP) are allowed for the ${noun}.`);
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      toast.error('Please upload an image smaller than 2MB.');
      return;
    }
    const reader = new FileReader();
    reader.onloadend = () => onChange((reader.result as string) || '');
    reader.readAsDataURL(file);
  };

  return (
    <div>
      <div className="flex items-center gap-3">
        <input ref={inputRef} type="file" accept={IMAGE_TYPES.join(',')} onChange={handleFile} className="hidden" />
        <div className="w-14 h-14 shrink-0 rounded-md bg-tint flex items-center justify-center overflow-hidden text-[11px] text-fg-secondary">
          {value ? <img src={value} alt={`Your ${noun}`} className="w-full h-full object-contain" /> : tileText}
        </div>
        <button type="button" onClick={() => inputRef.current?.click()} className={`${SECONDARY_BUTTON} min-w-[200px]`}>
          {value ? 'Change' : 'Upload'} {noun}
        </button>
        {value && (
          <button
            type="button"
            onClick={() => onChange('')}
            aria-label={`Remove ${noun}`}
            className="h-11 w-11 shrink-0 flex items-center justify-center text-danger hover:bg-danger-tint transition-colors cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        )}
      </div>
      <ErrorText message={error} />
    </div>
  );
};

interface BusinessProfileSetupProps {
  values: BusinessProfileValues;
  onChange: (patch: Partial<BusinessProfileValues>) => void;
  errors: Record<string, string>;
  setErrors: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  /** Current step, 0-based. Held by the parent, which opens the step with a rejected field after sign-up fails. */
  step: number;
  onStepChange: (step: number) => void;
  agreedToTerms: boolean;
  onAgreedToTermsChange: (agreed: boolean) => void;
  /** The number verified by OTP; the contact phone must match it. */
  verifiedPhone: string;
  /** Token from the OTP verification; authorises the GST lookup before there is a session. */
  onboardingToken: string;
  /** True while the sign-up request is running. */
  isSubmitting: boolean;
  onCancel: () => void;
  onComplete: () => void;
}

/** Four-step business profile wizard shown to a new user after their mobile number is verified. */
const BusinessProfileSetup: React.FC<BusinessProfileSetupProps> = ({
  values,
  onChange,
  errors,
  setErrors,
  step,
  onStepChange,
  agreedToTerms,
  onAgreedToTermsChange,
  verifiedPhone,
  onboardingToken,
  isSubmitting,
  onCancel,
  onComplete,
}) => {
  const [showPassword, setShowPassword] = useState(false);
  const [locationMeta, setLocationMeta] = useState<LocationMeta>({ stateRequired: true, districtRequired: true });
  const headingRef = useRef<HTMLHeadingElement>(null);
  const shownStep = useRef(step);
  const gstRequest = useRef(0);
  const isLastStep = step === STEPS.length - 1;
  const { gstCheck } = values;

  // Leaving the screen drops a lookup that is still running; clear its "loading" state when the screen opens again.
  useEffect(() => {
    if (gstCheck.phase === 'loading') onChange({ gstCheck: { phase: 'idle' } });
    return () => {
      gstRequest.current += 1;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Start each new step at its title (keyboard, screen reader and scroll position).
  useEffect(() => {
    if (shownStep.current === step) return;
    shownStep.current = step;
    headingRef.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
  }, [step]);

  const setError = (field: string, message: string) =>
    setErrors((prev) => ((prev[field] || '') === message ? prev : { ...prev, [field]: message }));

  const handleField =
    (field: keyof BusinessProfileValues, clean?: (raw: string) => string, liveError?: (val: string) => string) =>
    (raw: string) => {
      const next = clean ? clean(raw) : raw;
      onChange({ [field]: next });
      setError(field, liveError ? liveError(next) : '');
    };

  const handleGstEdit = (raw: string) => {
    gstRequest.current += 1; // an edit makes the previous result, or one still on its way, out of date
    onChange({ gstCheck: { phase: 'idle' } });
    // As in the Firm and Supplier forms, a complete number is verified straight away.
    if (isValidGstinFormat(raw)) void verifyGst(raw);
  };

  const verifyGst = async (gstin: string) => {
    if (!isValidGstinFormat(gstin)) return;
    const requestId = ++gstRequest.current;
    setError('gstNumber', '');
    onChange({ gstCheck: { phase: 'loading' } });
    try {
      const details = await gstinApi.lookupDuringSignup(gstin, onboardingToken);
      if (requestId !== gstRequest.current) return;
      setError('gstNumber', ''); // "please wait", if the form was submitted meanwhile
      // Only the PAN, which is on this step; the name and address were already entered on earlier steps.
      if (details.pan) setError('panNumber', '');
      onChange({ gstCheck: { phase: 'verified', details }, ...(details.pan ? { panNumber: details.pan } : {}) });
    } catch (err: any) {
      if (requestId !== gstRequest.current) return;
      setError('gstNumber', '');
      const error: GstinLookupError =
        err?.response?.status === 401
          ? {
              code: 'UNAUTHORIZED',
              isInvalid: false,
              message: 'GST verification is not available during sign-up right now. You can continue without it.',
            }
          : toGstinLookupError(err);
      onChange({ gstCheck: { phase: 'error', gstin, error } });
    }
  };

  const validateStep = (): Record<string, string> => {
    const rules: FieldRule[][] = [
      [
        ['contactPerson', values.contactPerson, [required('Contact Person Name is required'), alphabetsOnly('Contact Person Name')]],
        ['email', values.email, [required('Official Email is required'), emailAddress]],
        ['phone', values.phone, [phoneNumber('Contact Phone')]],
        ['password', values.password, [required('Password is required'), strongPassword]],
      ],
      [
        ['name', values.name, [required('Organization Name is required')]],
        ['organizationType', values.organizationType, [required('Organization Type is required')]],
      ],
      [['pincode', values.pincode, [pincodeMatching(locationMeta.pincodeRegex, locationMeta.pincodeFormat)]]],
      [
        ['gstNumber', values.gstNumber, [validGst]],
        ['panNumber', values.panNumber, [validPan]],
      ],
    ];
    const found = validateFields(rules[step]);
    if (
      step === 0 &&
      !found.phone &&
      values.phone.trim() &&
      verifiedPhone &&
      !hasMatchingPhoneDigits(values.phone, verifiedPhone)
    ) {
      found.phone = `Contact Phone must match your verified mobile number (${verifiedPhone})`;
    }
    if (isLastStep && !found.gstNumber) {
      if (gstCheck.phase === 'loading') found.gstNumber = 'Verifying your GST number, please wait a moment';
      if (gstCheck.phase === 'error' && gstCheck.error.isInvalid) found.gstNumber = gstCheck.error.message;
    }
    if (isLastStep && !agreedToTerms) {
      found.terms = 'Please agree to the Terms of Service and Privacy Policy to continue';
    }
    return found;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const found = validateStep();
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    if (isLastStep) onComplete();
    else onStepChange(step + 1);
  };

  // Steps stay mounted while hidden, so the address lists keep what they loaded.
  const panel = (index: number) => (step === index ? 'space-y-4' : 'hidden');

  return (
    <div className="flex flex-col md:flex-row min-h-dvh animate-in fade-in duration-200">
      {/* Step list */}
      <aside className="on-ink bg-ink text-white px-6 py-6 md:w-[280px] lg:w-[312px] md:shrink-0 md:px-9 md:py-11 flex flex-col">
        <div className="text-2xl leading-8">
          <Wordmark />
        </div>
        <p className="mt-2 md:mt-5 text-[13px] leading-5 text-white/90">
          Set up your business profile to activate your 7-day free trial.
        </p>
        <ol className="hidden md:block mt-8 space-y-6">
          {STEPS.map(({ label }, i) => (
            <li key={label} aria-current={i === step ? 'step' : undefined} className="flex items-center gap-3">
              <span
                className={`w-9 h-9 shrink-0 rounded-full border-2 border-highlight flex items-center justify-center text-[13px] font-bold ${
                  i === step ? 'bg-highlight text-on-highlight' : 'text-highlight'
                }`}
              >
                {i < step ? <Check className="w-4 h-4" aria-label="Completed" /> : i + 1}
              </span>
              <span className={`text-sm ${i === step ? 'font-bold text-white' : 'font-medium text-white/85'}`}>{label}</span>
            </li>
          ))}
        </ol>
        <p className="hidden md:block mt-auto text-[13px] text-text-on-dark">
          Powered by <mark className="bg-highlight text-on-highlight px-1.5 py-0.5 font-extrabold">YAA Creations</mark>
        </p>
      </aside>

      {/* Current step. Field borders are a shade darker here than in the dense ERP forms. */}
      <form
        noValidate
        onSubmit={handleSubmit}
        className="flex-1 min-w-0 px-5 py-7 sm:px-10 md:py-11 flex [--border:color-mix(in_srgb,var(--text-muted)_55%,var(--card))] [&_label]:text-fg [&_label.block]:font-semibold"
      >
        <div className="w-full max-w-[1000px] md:min-h-[640px] m-auto flex flex-col">
          {/* Progress: ring with the step count, then one segment per step */}
          <div className="flex items-center gap-4 sm:gap-5">
            <div className="relative w-16 h-16 sm:w-[76px] sm:h-[76px] shrink-0">
              <svg viewBox="0 0 76 76" className="w-full h-full -rotate-90" aria-hidden>
                <circle cx="38" cy="38" r="33" fill="none" strokeWidth="7" className="stroke-tint-strong" />
                <circle
                  cx="38"
                  cy="38"
                  r="33"
                  fill="none"
                  strokeWidth="7"
                  strokeLinecap="round"
                  pathLength={100}
                  strokeDasharray={`${((step + 1) / STEPS.length) * 100} 100`}
                  className="stroke-highlight transition-[stroke-dasharray] duration-500 ease-out"
                />
              </svg>
              <span className="absolute inset-0 flex items-center justify-center text-fg font-bold">
                <span className="sr-only">Step {step + 1} of {STEPS.length}</span>
                <span aria-hidden className="text-xl sm:text-2xl leading-none">{step + 1}</span>
                <span aria-hidden className="text-xs text-fg-secondary self-center mt-1">/{STEPS.length}</span>
              </span>
            </div>
            <div className="min-w-0 flex-1">
              <h1 ref={headingRef} tabIndex={-1} className="text-xl sm:text-[28px] leading-7 sm:leading-9 font-bold text-fg outline-none">
                {STEPS[step].title}
              </h1>
              <p className="mt-0.5 text-[13px] text-fg-secondary">{STEPS[step].subtitle}</p>
            </div>
            <span className="hidden sm:inline-flex items-center gap-1.5 shrink-0 px-3.5 py-2 rounded-full bg-tint-strong text-xs text-fg">
              {isLastStep ? (
                <b className="font-semibold">Last step</b>
              ) : (
                <>
                  Next: <b className="font-semibold">{STEPS[step + 1].label}</b>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden />
                </>
              )}
            </span>
          </div>
          <div className="mt-5 mb-7 grid grid-cols-4 gap-2" aria-hidden>
            {STEPS.map(({ label }, i) => (
              <span key={label} className="h-1.5 rounded-full bg-tint-strong overflow-hidden">
                <span
                  className={`block h-full rounded-full transition-[width,background-color] duration-500 ease-out ${
                    i < step ? 'w-full bg-primary' : i === step ? 'w-full bg-highlight' : 'w-0 bg-highlight'
                  }`}
                />
              </span>
            ))}
          </div>

          {/* Step 1: Account */}
          <div className={panel(0)}>
            <TextField
              label="Contact person name"
              required
              autoComplete="name"
              value={values.contactPerson}
              error={errors.contactPerson}
              placeholder="Enter your full name"
              onValueChange={handleField('contactPerson', lettersOnly)}
            />
            <TextField
              label="Official email"
              required
              type="email"
              autoComplete="email"
              value={values.email}
              error={errors.email}
              placeholder="admin@organization.com"
              onValueChange={handleField('email')}
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <PhoneField
                label="Contact phone"
                value={values.phone}
                error={errors.phone}
                placeholder="98765 43210"
                onChange={handleField('phone')}
              />
              <div>
                <label htmlFor="business-password" className={FIELD_LABEL_CLASS}>
                  Password <span className="text-rose-500 font-bold">*</span>
                </label>
                <div className="relative">
                  <input
                    id="business-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    placeholder="At least 8 characters"
                    value={values.password}
                    onChange={(e) => handleField('password')(e.target.value)}
                    className={fieldClass(!!errors.password, 'pr-11')}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-fg-muted hover:text-fg transition-colors cursor-pointer"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <ErrorText message={errors.password} />
              </div>
            </div>
          </div>

          {/* Step 2: Business info */}
          <div className={panel(1)}>
            <ImagePicker
              tileText="Logo"
              noun="logo"
              value={values.logo}
              error={errors.logo}
              onChange={handleField('logo')}
            />
            <TextField
              label="Organization name"
              required
              autoComplete="organization"
              value={values.name}
              error={errors.name}
              placeholder="Enter organization name"
              onValueChange={handleField('name')}
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={FIELD_LABEL_CLASS}>
                  Organization type <span className="text-red-500">*</span>
                </label>
                <CustomSelect
                  value={values.organizationType}
                  onChange={handleField('organizationType')}
                  options={['Software', 'Retail']}
                  placeholder="Select company type"
                  error={!!errors.organizationType}
                />
                <ErrorText message={errors.organizationType} />
              </div>
              <ReadOnlyField label="Organization code" value={values.code} placeholder="Auto-generated" />
            </div>
            <label className="flex items-center gap-3 pt-2 text-[13px] cursor-pointer">
              <input
                type="checkbox"
                checked={values.subOrganizationSupport}
                onChange={(e) => onChange({ subOrganizationSupport: e.target.checked })}
                className="w-4 h-4 shrink-0"
              />
              Enable sub-organization support (branches under this business)
            </label>
          </div>

          {/* Step 3: Address */}
          <div className={panel(2)}>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <LocationFields
                required={false}
                country={values.country}
                state={values.state}
                district={values.district}
                city={values.location}
                errors={{
                  country: errors.country,
                  state: errors.state,
                  district: errors.district,
                  city: errors.location,
                }}
                onMeta={setLocationMeta}
                onChange={({ city, ...patch }) => {
                  onChange(city === undefined ? patch : { ...patch, location: city });
                  if (patch.country !== undefined) setError('country', '');
                  if (patch.state !== undefined) setError('state', '');
                  if (patch.district !== undefined) setError('district', '');
                  if (city !== undefined) setError('location', '');
                }}
              />
              <TextField
                label="Pincode"
                inputMode="numeric"
                autoComplete="postal-code"
                maxLength={10}
                value={values.pincode}
                error={errors.pincode}
                placeholder="e.g. 600001"
                onValueChange={handleField('pincode', (v) => cleanPincode(v, locationMeta.pincodeRegex))}
              />
            </div>
            <TextAreaField
              label="Address"
              value={values.address}
              error={errors.address}
              placeholder="Door no., street, area"
              onValueChange={handleField('address')}
            />
          </div>

          {/* Step 4: Tax & signature */}
          <div className={panel(3)}>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div aria-live="polite">
                <GstinField
                  id="business-gst"
                  label="GST number"
                  name="gstNumber"
                  value={values.gstNumber}
                  error={errors.gstNumber}
                  onChange={handleField('gstNumber', (v) => alphanumericUpper(v, 15), liveGstError)}
                  gst={{ check: gstCheck, verify: verifyGst, handleEdit: handleGstEdit }}
                  hideVerifyButton
                />
              </div>
              <TextField
                label="PAN number"
                maxLength={10}
                value={values.panNumber}
                error={errors.panNumber}
                placeholder="AAAAA0000A"
                onValueChange={handleField('panNumber', (v) => alphanumericUpper(v, 10), livePanError)}
              />
            </div>
            <ImagePicker
              tileText="Sign"
              noun="signature"
              value={values.signature}
              error={errors.signature}
              onChange={handleField('signature')}
            />
            <div className="pt-2">
              <label className="flex items-center gap-3 text-[13px] cursor-pointer">
                <input
                  type="checkbox"
                  checked={agreedToTerms}
                  onChange={(e) => {
                    onAgreedToTermsChange(e.target.checked);
                    setError('terms', '');
                  }}
                  className="w-4 h-4 shrink-0"
                />
                I agree to the Terms of Service and Privacy Policy
              </label>
              <ErrorText message={errors.terms} />
            </div>
          </div>

          <div className="mt-auto pt-8 flex items-center justify-between gap-3">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => (step === 0 ? onCancel() : onStepChange(step - 1))}
              className={`${SECONDARY_BUTTON} disabled:opacity-60 disabled:cursor-not-allowed`}
            >
              {step === 0 ? 'Back to login' : 'Back'}
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="h-11 px-7 bg-primary hover:bg-ink text-white font-bold text-sm transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {isSubmitting ? 'Creating your account...' : isLastStep ? 'Create an account' : 'Save and continue'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};

type Screen = 'trial-business-details' | 'login' | 'forgot-email' | 'forgot-otp' | 'forgot-password' | 'forgot-success';
type LoginTab = 'otp' | 'password';

const ONBOARDING_FIELD_MAP: Record<string, keyof BusinessProfileValues> = {
  businessName: 'name',
  name: 'name',
  businessPhone: 'phone',
  phone: 'phone',
  businessGstin: 'gstNumber',
  gstin: 'gstNumber',
  gstNumber: 'gstNumber',
  panNumber: 'panNumber',
  contactPerson: 'contactPerson',
  businessEmail: 'email',
  email: 'email',
  password: 'password',
  organizationType: 'organizationType',
  businessType: 'organizationType',
  countryId: 'country',
  country: 'country',
  stateId: 'state',
  businessState: 'state',
  state: 'state',
  districtId: 'district',
  district: 'district',
  city: 'location',
  location: 'location',
  businessPincode: 'pincode',
  pincode: 'pincode',
  businessAddress: 'address',
  address: 'address',
  logo: 'logo',
  signatureUrl: 'signature',
  signaturePreview: 'signature',
};

/** Holds the id of a user who has just signed up, until the server's own planSelectionPending is known. */
const PLAN_CHOICE_PENDING_KEY = 'yaa_crm_plan_choice_pending';

/** Only an administrator can choose the organization's plan, so nobody else is held on the plan page. */
export const isPlanChoicePending = (user: User | null | undefined, isAdmin: boolean): boolean => {
  if (!user) return false;
  if (user.planSelectionPending !== undefined) return user.planSelectionPending && isAdmin;
  return localStorage.getItem(PLAN_CHOICE_PENDING_KEY) === user.id;
};

interface PlanCard {
  id: string;
  name: string;
  badge?: string;
  price: number;
  period: string;
  billingCycle?: string;
  gstRate?: number;
  description?: string;
  features: string[];
  isPopular?: boolean;
  isTrial?: boolean;
}

/** The plan sign-up puts every new business on. Always offered, even when the plan list cannot be loaded. */
const TRIAL_PLAN: PlanCard = {
  id: 'TRIAL_PACK',
  name: 'Trial Pack',
  badge: '7 Days Free',
  price: 0,
  period: '/ 7 days',
  description: 'Explore core features with zero commitments.',
  features: ['Full access to core modules', 'Up to 3 team users', 'Basic reporting & invoicing', 'Email support'],
  isTrial: true,
};

const isTrialPlan = (plan: SubscriptionPlanApiItem) => /trial/i.test(`${plan.code} ${plan.name}`);

const toPlanCard = (plan: SubscriptionPlanApiItem): PlanCard => {
  const billingCycle = plan.billingCycle === 'Yearly' ? 'Annually' : plan.billingCycle || 'Monthly';
  const isAnnual = billingCycle === 'Annually';
  const isQuarterly = billingCycle === 'Quarterly';
  return {
    id: plan.id,
    name: plan.name,
    badge: plan.isPopular ? 'Popular' : plan.tier || undefined,
    // A quarter costs 3 x the monthly price, as the server charges it
    price: Number(isAnnual ? plan.annualPrice : isQuarterly ? plan.monthlyPrice * 3 : plan.monthlyPrice) || 0,
    period: isAnnual ? '/ year' : isQuarterly ? '/ quarter' : billingCycle === 'One-Time' ? 'one-time' : '/ month',
    billingCycle,
    gstRate: Number(plan.gstRate) || 0,
    description: plan.description,
    features: plan.features ?? [],
    isPopular: plan.isPopular,
  };
};

/** The server takes the price, GST and dates from the plan and refuses a request that sends them. */
const toSubscriptionRequest = (plan: PlanCard, planId: string) => ({
  planId,
  billingCycle: plan.billingCycle || 'Monthly',
  autoRenew: false,
});

/** Shown in place of the app after sign-up until a plan is chosen; from Settings (`onClose`) it can be left again. */
export const PlanSelection: React.FC<{ onChosen: () => void; onClose?: () => void }> = ({ onChosen, onClose }) => {
  const { currentUser } = useAuth();
  const [paidPlans, setPaidPlans] = useState<PlanCard[]>([]);
  const [trialPlanId, setTrialPlanId] = useState<string>();
  const [activatingId, setActivatingId] = useState<string | null>(null);
  const activationInFlight = useRef(false); // blocks a second click that lands before the buttons are disabled
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let isCurrent = true;
    setLoadState('loading');
    subscriptionPlanApi
      .getAvailablePlans()
      .then((res) => {
        if (!isCurrent) return;
        const plans = res.data ?? [];
        setPaidPlans(plans.filter((plan) => !isTrialPlan(plan)).map(toPlanCard));
        setTrialPlanId((plans.find((plan) => plan.code === 'TRIAL_PACK') ?? plans.find(isTrialPlan))?.id);
        setLoadState('ready');
      })
      .catch((err) => {
        if (!isCurrent) return;
        console.error('Failed to load subscription plans:', err);
        setLoadState('error');
      });
    return () => {
      isCurrent = false;
    };
  }, [attempt]);

  const finish = (message: string, moduleAccess?: User['moduleAccess']) => {
    localStorage.removeItem(PLAN_CHOICE_PENDING_KEY);
    useAuthStore.getState().applyPlanAccess({ moduleAccess, planSelectionPending: false });
    toast.success(message);
    onChosen();
  };

  const choosePlan = async (plan: PlanCard) => {
    if (activationInFlight.current) return;
    const planId = plan.isTrial ? trialPlanId : plan.id;
    if (!planId) {
      toast.error('The Trial Pack could not be loaded. Please try again.');
      setAttempt((n) => n + 1);
      return;
    }
    const organizationId = currentUser?.organizationId;
    if (!organizationId) {
      toast.error('Your organization could not be found. Please sign in again.');
      return;
    }
    activationInFlight.current = true;
    setActivatingId(plan.id);
    try {
      const res = await organizationSubscriptionApi.choosePlan(organizationId, toSubscriptionRequest(plan, planId));
      finish(
        res.data?.status === 'Pending'
          ? `You chose the ${plan.name} plan. It will start once your payment is confirmed.`
          : plan.isTrial
            ? 'Your 7-day free trial is now active.'
            : `Your ${plan.name} plan is now active.`,
        res.data?.moduleAccess
      );
    } catch (err) {
      console.error('Failed to activate the plan:', err);
      toast.error(`The ${plan.name} plan could not be activated. ${getApiErrorMessage(err, 'Please try again.')}`);
    } finally {
      activationInFlight.current = false;
      setActivatingId(null);
    }
  };

  return (
    <div className="on-ink fixed inset-0 z-50 bg-ink overflow-y-auto flex flex-col animate-in fade-in duration-200">
      <div className="flex-1 flex flex-col items-center justify-center p-6 sm:p-10">
        <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight text-center mb-8">
          Select Subscription Plan
        </h2>
        <div className="w-full max-w-7xl mx-auto flex flex-wrap justify-center gap-6">
          {(onClose ? paidPlans : [TRIAL_PLAN, ...paidPlans]).map((plan) => (
            <div
              key={plan.id}
              className={`w-full sm:w-[calc(50%-12px)] lg:w-[calc(25%-18px)] rounded-2xl bg-white p-6 flex flex-col justify-between transition-all ${
                plan.isPopular
                  ? 'border-2 border-primary shadow-lg shadow-purple-900/10'
                  : 'border border-slate-200 hover:border-primary/40 hover:shadow-lg'
              }`}
            >
              <div>
                {plan.badge && (
                  <span
                    className={`inline-block mb-3 text-xs font-bold uppercase tracking-wider px-2.5 py-1 rounded-full ${
                      plan.isPopular ? 'bg-primary text-white' : 'bg-purple-50 text-primary-text'
                    }`}
                  >
                    {plan.badge}
                  </span>
                )}
                <h3 className="text-lg font-extrabold text-fg">{plan.name}</h3>
                <div className="mt-3 flex items-baseline gap-1">
                  <span className="text-3xl font-extrabold text-fg">₹{plan.price.toLocaleString('en-IN')}</span>
                  <span className="text-xs font-medium text-slate-500">{plan.period}</span>
                </div>
                {!!plan.gstRate && <p className="text-[11px] text-slate-500 mt-1">+ {plan.gstRate}% GST</p>}
                {plan.description && <p className="text-xs text-slate-500 mt-2">{plan.description}</p>}
                <ul className="mt-5 space-y-2.5 text-xs text-slate-600">
                  {plan.features.map((feature) => (
                    <li key={feature} className="flex items-start gap-2">
                      <Check className="w-4 h-4 text-emerald-500 shrink-0" />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <button
                type="button"
                disabled={activatingId !== null || (plan.isTrial && loadState === 'loading')}
                onClick={() => void choosePlan(plan)}
                className={`mt-6 w-full py-2.5 px-4 rounded-xl font-bold text-xs sm:text-sm transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${
                  plan.isTrial
                    ? 'border border-primary text-primary-text hover:bg-purple-50'
                    : 'bg-primary hover:bg-ink text-white'
                }`}
              >
                {activatingId === plan.id ? 'Activating...' : plan.isTrial ? 'Start Trial Pack' : `Choose ${plan.name}`}
              </button>
            </div>
          ))}
        </div>
        {onClose && (
          <button
            type="button"
            disabled={activatingId !== null}
            onClick={onClose}
            className="mt-8 text-sm font-bold text-white underline cursor-pointer disabled:opacity-60"
          >
            Back to settings
          </button>
        )}
        <div role="status" className="mt-6 text-sm text-white text-center">
          {loadState === 'loading' && 'Loading more plans...'}
          {loadState === 'error' && (
            <>
              The other plans could not be loaded.{' '}
              <button
                type="button"
                onClick={() => setAttempt((n) => n + 1)}
                className="font-bold underline cursor-pointer"
              >
                Try again
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export const LoginView: React.FC = () => {
  const { login, isLoading } = useAuth();
  const navigate = useNavigate();

  const [loginTab, setLoginTab] = useState<LoginTab>('password');
  const [showPassword, setShowPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Screen flow: login (default) -> OTP (registered logs in, unregistered -> business details -> signed in -> PlanSelection)
  const [currentScreen, setCurrentScreen] = useState<Screen>('login');

  // OTP Login State
  const [otpMobile, setOtpMobile] = useState('');
  const [otpMobileError, setOtpMobileError] = useState('');
  const [loginOtpValues, setLoginOtpValues] = useState<string[]>(['', '', '', '', '', '']);
  const [isOtpSent, setIsOtpSent] = useState(false);
  const [isSendingLoginOtp, setIsSendingLoginOtp] = useState(false);
  const [isVerifyingLoginOtp, setIsVerifyingLoginOtp] = useState(false);
  const [loginOtpTimer, setLoginOtpTimer] = useState(60);
  const [canResendLoginOtp, setCanResendLoginOtp] = useState(false);
  const loginOtpRefs = useRef<(HTMLInputElement | null)[]>([]);

  // Onboarding State
  const [onboardingToken, setOnboardingToken] = useState('');
  const [verifiedPhone, setVerifiedPhone] = useState('');
  const [isCompletingSignup, setIsCompletingSignup] = useState(false);
  const signupInFlight = useRef(false); // blocks a second click that lands before the button is disabled

  // Trial Business Details State (unified 18 organization profile fields)
  const [businessProfile, setBusinessProfile] = useState<BusinessProfileValues>(INITIAL_BUSINESS_PROFILE);
  const [businessStep, setBusinessStep] = useState(0);
  const [agreedToTerms, setAgreedToTerms] = useState(false);
  const [businessErrors, setBusinessErrors] = useState<Record<string, string>>({});

  const updateBusinessProfile = (patch: Partial<BusinessProfileValues>) =>
    setBusinessProfile((prev) => ({ ...prev, ...patch }));

  // Forgot password & OTP state
  const [submittedEmail, setSubmittedEmail] = useState<string>('');
  const [otpValues, setOtpValues] = useState<string[]>(['', '', '', '', '', '']);
  const [otpTimer, setOtpTimer] = useState<number>(60);
  const [canResendOtp, setCanResendOtp] = useState<boolean>(false);
  const [isResendingOtp, setIsResendingOtp] = useState<boolean>(false);
  const otpInputRefs = useRef<(HTMLInputElement | null)[]>([]);

  // OTP Countdown Timer (Forgot Password)
  useEffect(() => {
    if (currentScreen !== 'forgot-otp') return;
    if (otpTimer <= 0) {
      setCanResendOtp(true);
      return;
    }
    const timer = setTimeout(() => {
      setOtpTimer((prev) => prev - 1);
    }, 1000);
    return () => clearTimeout(timer);
  }, [currentScreen, otpTimer]);

  // Login OTP Countdown Timer
  useEffect(() => {
    if (!isOtpSent) return;
    if (loginOtpTimer <= 0) {
      setCanResendLoginOtp(true);
      return;
    }
    const timer = setTimeout(() => {
      setLoginOtpTimer((prev) => prev - 1);
    }, 1000);
    return () => clearTimeout(timer);
  }, [isOtpSent, loginOtpTimer]);

  // Focus the first OTP box upon opening the OTP screen
  useEffect(() => {
    if (currentScreen === 'forgot-otp') {
      setTimeout(() => {
        otpInputRefs.current[0]?.focus();
      }, 100);
    }
  }, [currentScreen]);

  // Focus OTP box when OTP is sent on Login tab
  useEffect(() => {
    if (isOtpSent && loginTab === 'otp') {
      setTimeout(() => {
        loginOtpRefs.current[0]?.focus();
      }, 100);
    }
  }, [isOtpSent, loginTab]);

  // React Hook Form for Login
  const {
    register: registerLogin,
    handleSubmit: handleLoginSubmit,
    setValue: setValueLogin,
    formState: { errors: loginErrors, isSubmitting: isLoginSubmitting },
    getValues: getLoginValues,
  } = useForm<LoginFields>({
    resolver: zodResolver(LoginValidationSchema),
    defaultValues: {
      email: '',
      password: '',
      rememberMe: false,
    },
    mode: 'onSubmit',
  });

  // React Hook Form for Forgot Email
  const {
    register: registerForgot,
    handleSubmit: handleForgotSubmit,
    setValue: setForgotValue,
    formState: { errors: forgotErrors, isSubmitting: isSendingForgot },
  } = useForm<ForgotEmailFields>({
    resolver: zodResolver(ForgotEmailValidationSchema),
    defaultValues: {
      forgotEmail: '',
    },
    mode: 'onSubmit',
  });

  // React Hook Form for Set New Password
  const {
    register: registerReset,
    handleSubmit: handleResetSubmit,
    reset: resetResetForm,
    formState: { errors: resetErrors, isSubmitting: isResetting },
  } = useForm<SetNewPasswordFields>({
    resolver: zodResolver(SetNewPasswordValidationSchema),
    defaultValues: {
      newPassword: '',
      confirmPassword: '',
    },
    mode: 'onSubmit',
  });

  const resetToLogin = () => {
    setCurrentScreen('login');
    setShowPassword(false);
    setShowNewPassword(false);
    setShowConfirmPassword(false);
    setErrorMsg(null);
    setOtpValues(['', '', '', '', '', '']);
    setOtpTimer(60);
    setCanResendOtp(false);
    resetResetForm();
  };

  const cancelOnboardingToLogin = (tab: LoginTab = loginTab) => {
    setOnboardingToken('');
    setVerifiedPhone('');
    setIsCompletingSignup(false);
    setBusinessProfile(INITIAL_BUSINESS_PROFILE);
    setBusinessErrors({});
    setBusinessStep(0);
    setAgreedToTerms(false);
    setIsOtpSent(false);
    setLoginOtpValues(['', '', '', '', '', '']);
    setOtpMobileError('');
    setErrorMsg(null);
    setLoginTab(tab);
    setCurrentScreen('login');
  };

  /** Last step of sign-up: creates the business on the free trial and signs the user in; the plan page comes next. */
  const handleBusinessProfileComplete = async () => {
    if (signupInFlight.current) return;
    if (!onboardingToken) {
      toast.error('Your onboarding session has expired. Please verify your mobile number again.');
      cancelOnboardingToLogin('otp');
      return;
    }

    signupInFlight.current = true;
    setIsCompletingSignup(true);
    try {
      const orgName = businessProfile.name.trim();
      const orgTypeNum =
        businessProfile.organizationType === 'Retail'
          ? 2
          : businessProfile.organizationType === 'All'
            ? 0
            : 1;
      const phoneToSend = businessProfile.phone.trim()
        ? verifiedPhone && hasMatchingPhoneDigits(businessProfile.phone, verifiedPhone)
          ? verifiedPhone
          : businessProfile.phone.trim()
        : '';
      const gst = businessProfile.gstNumber.trim();
      const pan = businessProfile.panNumber.trim();
      const contactPerson = businessProfile.contactPerson.trim();
      const email = businessProfile.email.trim();
      const pincode = businessProfile.pincode.trim();
      const address = businessProfile.address.trim();

      const res = await authApi.completeTrialOnboarding({
        onboardingToken,
        businessName: orgName,
        ...(businessProfile.organizationType
          ? {
              businessType: businessProfile.organizationType,
              organizationType: orgTypeNum,
            }
          : {}),
        ...(phoneToSend ? { businessPhone: phoneToSend } : {}),
        ...(gst ? { businessGstin: gst, gstNumber: gst } : {}),
        ...(pan ? { panNumber: pan } : {}),
        ...(contactPerson ? { contactPerson } : {}),
        ...(email ? { businessEmail: email } : {}),
        ...(businessProfile.password ? { password: businessProfile.password } : {}),
        subOrganizationSupport: businessProfile.subOrganizationSupport,
        ...(businessProfile.logo ? { logo: businessProfile.logo } : {}),
        ...(businessProfile.countryId ? { countryId: businessProfile.countryId } : {}),
        ...(businessProfile.state ? { businessState: businessProfile.state } : {}),
        ...(businessProfile.stateId ? { stateId: businessProfile.stateId } : {}),
        ...(businessProfile.districtId ? { districtId: businessProfile.districtId } : {}),
        ...(businessProfile.location ? { city: businessProfile.location } : {}),
        ...(pincode ? { businessPincode: pincode, pincode } : {}),
        ...(address ? { businessAddress: address } : {}),
        ...(businessProfile.signature ? { signatureUrl: businessProfile.signature } : {}),
        planCode: 'TRIAL_PACK',
      });

      const company = res.data?.organization?.name || orgName;
      const hydratedPayload = {
        ...res,
        data: {
          ...res.data,
          organization: res.data?.organization
            ? {
                ...res.data.organization,
                ...(businessProfile.organizationType
                  ? {
                      organizationType:
                        (res.data.organization as any).organizationType ?? orgTypeNum,
                      organizationTypeName:
                        (res.data.organization as any).organizationTypeName ??
                        (orgTypeNum === 1
                          ? 'CLIENT_MANAGEMENT'
                          : orgTypeNum === 2
                            ? 'SALE_MANAGEMENT'
                            : 'ALL'),
                    }
                  : {}),
              }
            : undefined,
        },
      };
      // Set before the session starts, so the app opens on the plan page.
      if (res.data?.user?.id) localStorage.setItem(PLAN_CHOICE_PENDING_KEY, res.data.user.id);
      await useAuthStore
        .getState()
        .hydrateSessionFromAuthResponse(hydratedPayload, `Welcome to ${company}! Your account has been created.`);
      navigate('/', { replace: true });
    } catch (err: any) {
      if (err?.status === 401 || err?.code === 'INVALID_ONBOARDING_TOKEN') {
        toast.error(err?.message || 'Your onboarding session has expired. Please verify your mobile number again.');
        cancelOnboardingToLogin('otp');
        return;
      }
      const apiFields = extractApiFieldErrors(err);
      const mappedErrors: Record<string, string> = {};
      Object.entries(apiFields).forEach(([apiKey, msg]) => {
        const formKey = ONBOARDING_FIELD_MAP[apiKey];
        if (formKey && !mappedErrors[formKey]) {
          mappedErrors[formKey] = msg;
        }
      });
      if (Object.keys(mappedErrors).length > 0) {
        setBusinessErrors(mappedErrors);
        setBusinessStep(firstStepWithError(mappedErrors));
      }
      toast.error(err?.message || 'Failed to complete onboarding. Please try again.');
    } finally {
      signupInFlight.current = false;
      setIsCompletingSignup(false);
    }
  };

  // Login with OTP Handlers (backed by /auth/trial/send-otp & /auth/trial/verify-otp)
  const handleSendLoginOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setOtpMobileError('');
    setErrorMsg(null);
    const cleanDigits = otpMobile.replace(/\D/g, '');
    const nationalDigits = otpMobile.startsWith('+91') ? cleanDigits.slice(2) : cleanDigits;
    if (!otpMobile.trim() || nationalDigits.length !== 10) {
      setOtpMobileError('Please enter a valid 10-digit mobile number');
      return;
    }

    setIsSendingLoginOtp(true);
    try {
      const res = await authApi.sendTrialOtp({
        phone: otpMobile.trim(),
        agreedToTerms: true,
      });
      setIsOtpSent(true);
      setLoginOtpValues(['', '', '', '', '', '']);
      setLoginOtpTimer(res?.data?.resendAfterSeconds ?? 60);
      setCanResendLoginOtp(false);
      toast.success(res?.message || `Verification OTP sent to ${otpMobile.trim()}`);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to send OTP. Please try again.');
    } finally {
      setIsSendingLoginOtp(false);
    }
  };

  const handleLoginOtpChange = (index: number, val: string) => {
    const cleanVal = val.replace(/\D/g, '');
    if (!cleanVal) {
      const newOtp = [...loginOtpValues];
      newOtp[index] = '';
      setLoginOtpValues(newOtp);
      return;
    }

    if (cleanVal.length > 1) {
      const digits = cleanVal.slice(0, 6).split('');
      const newOtp = [...loginOtpValues];
      digits.forEach((digit, dIdx) => {
        if (index + dIdx < 6) {
          newOtp[index + dIdx] = digit;
        }
      });
      setLoginOtpValues(newOtp);
      const nextIdx = Math.min(index + digits.length, 5);
      loginOtpRefs.current[nextIdx]?.focus();
      return;
    }

    const newOtp = [...loginOtpValues];
    newOtp[index] = cleanVal;
    setLoginOtpValues(newOtp);

    if (index < 5) {
      loginOtpRefs.current[index + 1]?.focus();
    }
  };

  const handleLoginOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      if (!loginOtpValues[index] && index > 0) {
        e.preventDefault();
        const newOtp = [...loginOtpValues];
        newOtp[index - 1] = '';
        setLoginOtpValues(newOtp);
        loginOtpRefs.current[index - 1]?.focus();
      }
    } else if (e.key === 'ArrowLeft' && index > 0) {
      e.preventDefault();
      loginOtpRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < 5) {
      e.preventDefault();
      loginOtpRefs.current[index + 1]?.focus();
    }
  };

  const handleVerifyLoginOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = loginOtpValues.join('');
    if (code.length < 6) {
      setErrorMsg('Please enter the full 6-digit verification code.');
      return;
    }

    setIsVerifyingLoginOtp(true);
    setErrorMsg(null);
    try {
      const res = await authApi.verifyTrialOtp({
        phone: otpMobile.trim(),
        otp: code,
      });

      const hasSessionToken = !!(
        res?.token ||
        res?.accessToken ||
        res?.data?.token ||
        res?.data?.accessToken
      );

      if (res?.data?.registered === true || res?.data?.flow === 'login' || hasSessionToken) {
        const hydrated = await useAuthStore
          .getState()
          .hydrateSessionFromAuthResponse(res, 'Logged in successfully!');
        if (hydrated) {
          navigate('/', { replace: true });
          return;
        }
      }

      if (res?.data?.onboardingToken) {
        const verified = res.data?.phone || otpMobile.trim();
        setOnboardingToken(res.data.onboardingToken);
        setVerifiedPhone(verified);
        setBusinessProfile({ ...INITIAL_BUSINESS_PROFILE, phone: verified });
        setBusinessErrors({});
        setBusinessStep(0);
        setAgreedToTerms(false);
        toast.success(res?.message || 'Mobile number verified! Please complete your business details.');
        setCurrentScreen('trial-business-details');
        return;
      }

      setErrorMsg('Unexpected verification response. Please try again.');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Invalid or expired OTP. Please verify and try again.');
    } finally {
      setIsVerifyingLoginOtp(false);
    }
  };

  const onLoginSubmit = async (data: LoginFields) => {
    setErrorMsg(null);
    try {
      const success = await login(data.email, data.password);
      if (success) {
        if (typeof window !== 'undefined' && 'PasswordCredential' in window && navigator.credentials) {
          try {
            const cred = new (window as any).PasswordCredential({
              id: data.email,
              password: data.password,
              name: data.email,
            });
            await navigator.credentials.store(cred);
          } catch {
            // Context insecure or user denied, safe to ignore
          }
        }
        navigate('/', { replace: true });
      } else {
        setErrorMsg('Invalid email or password. Please verify and try again.');
        // Ensure values remain populated in the inputs on login failure
        setValueLogin('email', data.email, { shouldDirty: true, shouldTouch: true });
        setValueLogin('password', data.password, { shouldDirty: true, shouldTouch: true });
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Authentication failed. Please try again.');
      setValueLogin('email', data.email, { shouldDirty: true, shouldTouch: true });
      setValueLogin('password', data.password, { shouldDirty: true, shouldTouch: true });
    }
  };

  const onForgotSubmit = async (data: ForgotEmailFields) => {
    try {
      const res = await api.forgotPassword(data.forgotEmail);
      setSubmittedEmail(data.forgotEmail);
      setOtpValues(['', '', '', '', '', '']);
      setOtpTimer(60);
      setCanResendOtp(false);
      toast.success(res.message || 'A 6-digit verification code has been sent to your email.');
      setCurrentScreen('forgot-otp');
    } catch (err: any) {
      toast.error(err.message || 'Failed to send password reset request.');
    }
  };

  const handleOtpChange = (index: number, val: string) => {
    const cleanVal = val.replace(/\D/g, '');
    if (!cleanVal) {
      const newOtp = [...otpValues];
      newOtp[index] = '';
      setOtpValues(newOtp);
      return;
    }

    if (cleanVal.length > 1) {
      const digits = cleanVal.slice(0, 6).split('');
      const newOtp = [...otpValues];
      digits.forEach((digit, dIdx) => {
        if (index + dIdx < 6) {
          newOtp[index + dIdx] = digit;
        }
      });
      setOtpValues(newOtp);
      const nextIdx = Math.min(index + digits.length, 5);
      otpInputRefs.current[nextIdx]?.focus();
      return;
    }

    const newOtp = [...otpValues];
    newOtp[index] = cleanVal;
    setOtpValues(newOtp);

    if (index < 5) {
      otpInputRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      if (!otpValues[index] && index > 0) {
        e.preventDefault();
        const newOtp = [...otpValues];
        newOtp[index - 1] = '';
        setOtpValues(newOtp);
        otpInputRefs.current[index - 1]?.focus();
      }
    } else if (e.key === 'ArrowLeft' && index > 0) {
      e.preventDefault();
      otpInputRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < 5) {
      e.preventDefault();
      otpInputRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasteData = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!pasteData) return;
    const digits = pasteData.split('');
    const newOtp = [...otpValues];
    digits.forEach((digit, dIdx) => {
      if (dIdx < 6) {
        newOtp[dIdx] = digit;
      }
    });
    setOtpValues(newOtp);
    const nextIdx = Math.min(digits.length, 5);
    otpInputRefs.current[nextIdx]?.focus();
  };

  const handleResendOtp = async () => {
    if (!submittedEmail || isResendingOtp || !canResendOtp) return;
    setIsResendingOtp(true);
    try {
      await api.forgotPassword(submittedEmail);
      toast.success('A new 6-digit verification code has been sent to your email.');
      setOtpValues(['', '', '', '', '', '']);
      setOtpTimer(60);
      setCanResendOtp(false);
      otpInputRefs.current[0]?.focus();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to resend OTP. Please try again.');
    } finally {
      setIsResendingOtp(false);
    }
  };

  const onVerifyOtpSubmit = () => {
    const fullOtp = otpValues.join('');
    if (fullOtp.length !== 6) {
      toast.error('Please enter the complete 6-digit verification code.');
      return;
    }
    setCurrentScreen('forgot-password');
  };

  const onResetSubmit = async (data: SetNewPasswordFields) => {
    try {
      const fullOtp = otpValues.join('');
      await api.resetPassword(submittedEmail, fullOtp, data.newPassword);
      setCurrentScreen('forgot-success');
      toast.success('Password has been reset successfully!');
      setTimeout(() => {
        resetToLogin();
      }, 2500);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to reset password. Please check your OTP and try again.');
    }
  };

  const formatTimer = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const isBusinessProfileScreen = currentScreen === 'trial-business-details';

  useSignInSplash(isLoginSubmitting || isVerifyingLoginOtp || isLoading);

  return (
    <div className="min-h-screen w-full relative overflow-x-hidden overflow-y-auto bg-page font-sans">
      {/* Plain teal and grey, no pattern: the teal block starts 39% of the way down. */}
      {!isBusinessProfileScreen && (
        <div className="absolute inset-x-0 top-[39%] bottom-0 bg-ink pointer-events-none" aria-hidden />
      )}

      <div className={`relative z-10 mx-auto flex min-h-screen w-full flex-col items-center ${isBusinessProfileScreen ? '' : 'px-4 py-8 sm:py-12'} ${isBusinessProfileScreen ? 'max-w-none' : 'max-w-[440px] lg:max-w-[1360px] lg:px-12'}`}>
        {!isBusinessProfileScreen && (
          <div className="w-full mb-6 sm:mb-8 text-[26px] leading-8 text-primary-text">
            <Wordmark />
          </div>
        )}

        {/* [Web] Desktop: the bill printer on the left, the sign-in form on the right. Phones show the form only. */}
        <div className={isBusinessProfileScreen ? 'contents' : 'w-full lg:grid lg:grid-cols-[minmax(0,1fr)_440px] xl:grid-cols-[minmax(0,1fr)_460px] lg:gap-12 xl:gap-24 lg:items-start'}>
          {!isBusinessProfileScreen && (
            <div className="hidden lg:block min-w-0 h-[min(600px,calc(100dvh-170px))] xl:h-[min(680px,calc(100dvh-170px))] [--printer-max:1.8px]">
              <BillPrinter />
            </div>
          )}

          <div className="w-full min-w-0 flex flex-col items-center">
        {currentScreen === 'login' && (
          <div className="w-full mb-6">
            <MarkedHeadline before="Welcome" marked="back." />
          </div>
        )}

      {/* FOREGROUND LAYER: the card crosses the edge between grey and teal.
          On desktop the printer carries the amber block, so the card drops its own (one per view). */}
      <div className={`relative w-full ${isBusinessProfileScreen ? '' : 'offset lg:before:hidden'}`}>
        <div className={`bg-card text-fg ${isBusinessProfileScreen ? '' : 'rounded-md p-5 sm:p-7'}`}>

          {/* SCREEN 0C: BUSINESS DETAILS ONBOARDING */}
          {currentScreen === 'trial-business-details' && (
            <BusinessProfileSetup
              values={businessProfile}
              onChange={updateBusinessProfile}
              errors={businessErrors}
              setErrors={setBusinessErrors}
              step={businessStep}
              onStepChange={setBusinessStep}
              agreedToTerms={agreedToTerms}
              onAgreedToTermsChange={setAgreedToTerms}
              verifiedPhone={verifiedPhone}
              onboardingToken={onboardingToken}
              isSubmitting={isCompletingSignup}
              onCancel={() => cancelOnboardingToLogin('otp')}
              onComplete={handleBusinessProfileComplete}
            />
          )}

          {/* SCREEN 1: LOGIN */}
          {currentScreen === 'login' && (
            <div className="animate-in fade-in duration-200">
              {/* Header */}
              <div className="mb-5">
                <h2 className="t-h2">Sign in</h2>
                <p className="t-secondary mt-1">Use your password, or a one-time code sent to your phone.</p>
              </div>

              {/* Sign-in method */}
              <div className="mb-5 [&>.segmented]:bg-tint">
                <Segmented
                  label="Sign-in method"
                  value={loginTab}
                  onChange={(v) => {
                    setLoginTab(v);
                    setErrorMsg(null);
                  }}
                  options={[
                    { label: 'Password', value: 'password' },
                    { label: 'OTP', value: 'otp' },
                  ]}
                />
              </div>

              {/* TAB 1: OTP LOGIN FORM */}
              {errorMsg && (
                <div className="notice mb-4" role="alert">
                  <AlertCircle size={18} aria-hidden />
                  <span>{errorMsg}</span>
                </div>
              )}

              {loginTab === 'otp' && (
                <div className="space-y-4">
                  {!isOtpSent ? (
                    <form noValidate onSubmit={handleSendLoginOtp} className="space-y-4">
                      <div>
                        <PhoneField
                          label="Mobile Number"
                          required
                          value={otpMobile}
                          onChange={(val) => {
                            setOtpMobile(val);
                            if (otpMobileError) setOtpMobileError('');
                          }}
                          placeholder="Enter mobile number"
                          error={otpMobileError}
                        />
                      </div>

                      <div className="pt-2">
                        <button
                          type="submit"
                          disabled={isSendingLoginOtp}
                          className="btn btn--primary btn--full"
                        >
                          {isSendingLoginOtp ? (
                            <>
                              <span className="spinner" aria-hidden />
                              <span>Sending OTP...</span>
                            </>
                          ) : (
                            <>
                              <span>Get Verification Code</span>
                              <ArrowRight className="w-4 h-4" />
                            </>
                          )}
                        </button>
                      </div>
                    </form>
                  ) : (
                    <form noValidate onSubmit={handleVerifyLoginOtp} className="space-y-4">
                      <div>
                        <div className="mb-2">
                          <span className="text-xs font-bold text-slate-700">Enter 6-Digit OTP</span>
                        </div>
                        <div className="grid grid-cols-6 gap-2">
                          {loginOtpValues.map((val, idx) => (
                            <input
                              key={idx}
                              ref={(el) => {
                                loginOtpRefs.current[idx] = el;
                              }}
                              type="text"
                              inputMode="numeric"
                              maxLength={6}
                              value={val}
                              onChange={(e) => handleLoginOtpChange(idx, e.target.value)}
                              onKeyDown={(e) => handleLoginOtpKeyDown(idx, e)}
                              className="w-full h-12 text-center text-lg font-bold bg-paper border-[1.5px] border-line rounded-sm text-fg font-mono focus:outline-none focus:border-2 focus:border-primary-text transition-colors"
                            />
                          ))}
                        </div>
                      </div>

                      {/* Resend timer */}
                      <div className="flex items-center justify-between text-xs text-slate-500 pt-1">
                        <span>Didn't receive code?</span>
                        {canResendLoginOtp ? (
                          <button
                            type="button"
                            disabled={isSendingLoginOtp}
                            onClick={() => handleSendLoginOtp()}
                            className="font-bold text-primary-text hover:underline cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            {isSendingLoginOtp ? 'Sending...' : 'Resend OTP'}
                          </button>
                        ) : (
                          <span className="flex items-center gap-1 font-semibold text-slate-400">
                            <Clock className="w-3.5 h-3.5" />
                            <span>Resend in {loginOtpTimer}s</span>
                          </span>
                        )}
                      </div>

                      <div className="space-y-3 pt-2">
                        <button
                          type="submit"
                          disabled={isVerifyingLoginOtp}
                          className="btn btn--primary btn--full"
                        >
                          {isVerifyingLoginOtp ? (
                            <>
                              <span className="spinner" aria-hidden />
                              <span>Verifying...</span>
                            </>
                          ) : (
                            <span>Verify & Login</span>
                          )}
                        </button>

                        <div className="flex justify-end pt-1">
                          <button
                            type="button"
                            onClick={() => {
                              setIsOtpSent(false);
                              setLoginOtpValues(['', '', '', '', '', '']);
                              setOtpMobileError('');
                              setErrorMsg(null);
                              setLoginTab('password');
                            }}
                            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
                          >
                            <ArrowLeft className="w-4 h-4 text-slate-500" />
                            <span>Back to Sign In</span>
                          </button>
                        </div>
                      </div>
                    </form>
                  )}
                </div>
              )}

              {/* TAB 2: PASSWORD LOGIN FORM */}
              {loginTab === 'password' && (
                <form noValidate onSubmit={handleLoginSubmit(onLoginSubmit)} className="space-y-4">
                  {/* Mobile / Email Input */}
                  <div>
                    <label htmlFor="email" className="t-label block mb-2">
                      Mobile Number / Email Address <span className="text-danger" aria-hidden>*</span>
                    </label>
                    <div className="relative flex items-center">
                      <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
                        <Mail className="w-4 h-4" />
                      </div>
                      <input
                        id="email"
                        type="text"
                        {...registerLogin('email')}
                        placeholder="user@login.com"
                        autoComplete="username"
                        className={`w-full pl-10 pr-4 py-3 min-h-[52px] bg-paper border-[1.5px] rounded-sm text-fg text-base placeholder:text-fg-muted focus:outline-none transition-colors ${loginErrors.email ? 'border-2 border-danger' : 'border-line focus:border-2 focus:border-primary-text'
                          }`}
                      />
                    </div>
                    <FormError message={loginErrors.email?.message} />
                  </div>

                  {/* Password Input */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label htmlFor="password" className="t-label block">
                        Password <span className="text-danger" aria-hidden>*</span>
                      </label>
                    </div>
                    <div className="relative flex items-center">
                      <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
                        <Lock className="w-4 h-4" />
                      </div>
                      <input
                        id="password"
                        type={showPassword ? 'text' : 'password'}
                        {...registerLogin('password')}
                        placeholder="Enter your password"
                        autoComplete="current-password"
                        className={`w-full pl-10 pr-10 py-3 min-h-[52px] bg-paper border-[1.5px] rounded-sm text-fg text-base placeholder:text-fg-muted focus:outline-none transition-colors ${loginErrors.password ? 'border-2 border-danger' : 'border-line focus:border-2 focus:border-primary-text'
                          }`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
                        tabIndex={-1}
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    <FormError message={loginErrors.password?.message} />
                  </div>

                  {/* Remember Me & Forgot Password */}
                  <div className="flex items-center justify-between pt-1">
                    <label className="flex items-center gap-2 cursor-pointer select-none">
                      <input
                        id="rememberMe"
                        type="checkbox"
                        {...registerLogin('rememberMe')}
                        className="w-4 h-4 rounded border-slate-300 text-primary-text focus:ring-primary focus:ring-offset-0 cursor-pointer"
                      />
                      <span className="text-xs text-slate-600 font-medium">Remember me</span>
                    </label>

                    <button
                      type="button"
                      onClick={() => {
                        setForgotValue('forgotEmail', getLoginValues('email') || '');
                        setCurrentScreen('forgot-email');
                      }}
                      className="text-xs font-semibold text-primary-text hover:text-fg hover:underline transition-colors cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  </div>

                  {/* Submit Button */}
                  <div className="pt-2">
                    <SplitButton type="submit" loading={isLoginSubmitting || isLoading}>
                      {isLoginSubmitting || isLoading ? 'Signing in…' : 'Sign in'}
                    </SplitButton>
                  </div>
                </form>
              )}
            </div>
          )}

          {/* SCREEN 2: FORGOT PASSWORD - ENTER EMAIL */}
          {currentScreen === 'forgot-email' && (
            <div className="animate-in fade-in duration-200">
              <div className="mb-6 pb-4 border-b border-slate-100 text-center">
                <div className="tile tile--highlight mx-auto mb-3 !w-12 !h-12">
                  <KeyRound className="w-6 h-6" />
                </div>
                <h2 className="text-xl font-bold text-slate-900 tracking-tight">Forgot Password</h2>
                <p className="text-xs text-slate-500 mt-1 max-w-xs mx-auto">
                  Enter your registered email address to receive a secure password reset link.
                </p>
              </div>

              <form noValidate onSubmit={handleForgotSubmit(onForgotSubmit)} className="space-y-4">
                <div>
                  <label htmlFor="forgotEmail" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Registered Email Address <span className="text-danger" aria-hidden>*</span>
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                      <Mail className="w-4 h-4" />
                    </div>
                    <input
                      id="forgotEmail"
                      type="email"
                      {...registerForgot('forgotEmail')}
                      placeholder="e.g. admin@yaa.com"
                      className={`w-full pl-10 pr-4 py-3 bg-slate-50/80 border rounded-xl text-slate-900 text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:bg-white transition-all font-medium ${forgotErrors.forgotEmail ? 'border-rose-400 focus:ring-rose-500/20' : 'border-slate-200 focus:border-primary focus:ring-primary/20'
                        }`}
                    />
                  </div>
                  <FormError message={forgotErrors.forgotEmail?.message} />
                </div>

                <div className="space-y-4 pt-3">
                  <button
                    type="submit"
                    disabled={isSendingForgot}
                    className="btn btn--primary btn--full"
                  >
                    {isSendingForgot ? (
                      <>
                        <span className="spinner" aria-hidden />
                        <span>Sending Request...</span>
                      </>
                    ) : (
                      <>
                        <span>Send Reset Link</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>

                  <div className="flex justify-end pt-1">
                    <button
                      type="button"
                      onClick={resetToLogin}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
                    >
                      <ArrowLeft className="w-4 h-4 text-slate-500" />
                      <span>Back to Sign In</span>
                    </button>
                  </div>
                </div>
              </form>
            </div>
          )}

          {/* SCREEN 3: FORGOT PASSWORD - 6-DIGIT OTP VERIFICATION WITH TIMER */}
          {currentScreen === 'forgot-otp' && (
            <div className="animate-in fade-in duration-200">
              <div className="mb-6 pb-4 border-b border-slate-100 text-center">
                <div className="tile tile--highlight mx-auto mb-3 !w-12 !h-12">
                  <KeyRound className="w-6 h-6" />
                </div>
                <h2 className="text-xl font-bold text-slate-900 tracking-tight">Enter Verification Code</h2>
                <p className="text-xs text-slate-500 mt-1 max-w-xs mx-auto">
                  We sent a 6-digit verification code to{' '}
                  <span className="font-semibold text-primary-text">{submittedEmail || 'your email'}</span>.
                </p>
              </div>

              <div className="space-y-5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-3 text-center">
                    6-Digit Verification Code <span className="text-danger" aria-hidden>*</span>
                  </label>

                  {/* 6 Individual Digit Input Boxes */}
                  <div className="flex items-center justify-center gap-2 sm:gap-3">
                    {otpValues.map((val, idx) => (
                      <input
                        key={idx}
                        ref={(el) => {
                          otpInputRefs.current[idx] = el;
                        }}
                        type="text"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        maxLength={1}
                        value={val}
                        onChange={(e) => handleOtpChange(idx, e.target.value)}
                        onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                        onPaste={handleOtpPaste}
                        className={`w-11 h-12 sm:w-12 sm:h-14 text-center text-xl sm:text-2xl font-bold rounded-xl bg-slate-50/80 border transition-all outline-none select-text ${val
                          ? 'border-primary text-slate-900 shadow-md shadow-purple-900/15 ring-2 ring-primary/30 bg-purple-50/50'
                          : 'border-slate-200 text-slate-800 hover:border-slate-300 focus:border-primary focus:ring-2 focus:ring-primary/20'
                          }`}
                      />
                    ))}
                  </div>
                </div>

                {/* Countdown Timer and Resend Link */}
                <div className="flex items-center justify-center text-xs pt-1">
                  {canResendOtp ? (
                    <button
                      type="button"
                      onClick={handleResendOtp}
                      disabled={isResendingOtp}
                      className="inline-flex items-center gap-1.5 font-bold text-primary-text hover:text-fg transition-all cursor-pointer"
                    >
                      <RotateCw className={`w-3.5 h-3.5 ${isResendingOtp ? 'animate-spin' : ''}`} />
                      <span>{isResendingOtp ? 'Resending...' : 'Resend Code'}</span>
                    </button>
                  ) : (
                    <div className="inline-flex items-center gap-1.5 font-bold text-primary-text">
                      <span>Resend in {formatTimer(otpTimer)}</span>
                      <RotateCw className="w-3.5 h-3.5 text-primary-text animate-spin" />
                    </div>
                  )}
                </div>

                {/* Action Buttons */}
                <div className="space-y-4 pt-3">
                  <button
                    type="button"
                    onClick={onVerifyOtpSubmit}
                    disabled={otpValues.join('').length !== 6}
                    className="btn btn--primary btn--full"
                  >
                    <span>Verify OTP</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>

                  <div className="flex justify-end pt-1">
                    <button
                      type="button"
                      onClick={() => setCurrentScreen('forgot-email')}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
                    >
                      <ArrowLeft className="w-4 h-4 text-slate-500" />
                      <span>Back</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* SCREEN 4: FORGOT PASSWORD - CREATE NEW PASSWORD (TWO FIELDS ONLY) */}
          {currentScreen === 'forgot-password' && (
            <div className="animate-in fade-in duration-200">
              <div className="mb-6 pb-4 border-b border-slate-100 text-center">
                <div className="tile tile--highlight mx-auto mb-3 !w-12 !h-12">
                  <Lock className="w-6 h-6" />
                </div>
                <h2 className="text-xl font-bold text-slate-900 tracking-tight">Set New Password</h2>
                <p className="text-xs text-slate-500 mt-1 max-w-xs mx-auto">
                  Enter and confirm your new account password.
                </p>
              </div>

              <form noValidate onSubmit={handleResetSubmit(onResetSubmit)} className="space-y-4">
                {/* Field 1: New Password */}
                <div>
                  <label htmlFor="newPassword" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    New Password <span className="text-danger" aria-hidden>*</span>
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                      <Lock className="w-4 h-4" />
                    </div>
                    <input
                      id="newPassword"
                      type={showNewPassword ? 'text' : 'password'}
                      {...registerReset('newPassword')}
                      placeholder="At least 6 characters"
                      autoComplete="new-password"
                      className={`w-full pl-10 pr-10 py-2.5 bg-slate-50/80 border rounded-xl text-slate-900 text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:bg-white transition-all font-medium ${resetErrors.newPassword ? 'border-rose-400 focus:ring-rose-500/20' : 'border-slate-200 focus:border-primary focus:ring-primary/20'
                        }`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPassword(!showNewPassword)}
                      className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-600 cursor-pointer"
                      tabIndex={-1}
                    >
                      {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  <FormError message={resetErrors.newPassword?.message} />
                </div>

                {/* Field 2: Confirm Password */}
                <div>
                  <label htmlFor="confirmPassword" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Confirm Password <span className="text-danger" aria-hidden>*</span>
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                      <Lock className="w-4 h-4" />
                    </div>
                    <input
                      id="confirmPassword"
                      type={showConfirmPassword ? 'text' : 'password'}
                      {...registerReset('confirmPassword')}
                      placeholder="Re-enter your new password"
                      autoComplete="new-password"
                      className={`w-full pl-10 pr-10 py-2.5 bg-slate-50/80 border rounded-xl text-slate-900 text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:bg-white transition-all font-medium ${resetErrors.confirmPassword ? 'border-rose-400 focus:ring-rose-500/20' : 'border-slate-200 focus:border-primary focus:ring-primary/20'
                        }`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-600 cursor-pointer"
                      tabIndex={-1}
                    >
                      {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  <FormError message={resetErrors.confirmPassword?.message} />
                </div>

                {/* Actions */}
                <div className="space-y-4 pt-3">
                  <button
                    type="submit"
                    disabled={isResetting}
                    className="btn btn--primary btn--full"
                  >
                    {isResetting ? (
                      <>
                        <span className="spinner" aria-hidden />
                        <span>Updating...</span>
                      </>
                    ) : (
                      <>
                        <Check className="w-4 h-4" />
                        <span>Update Password</span>
                      </>
                    )}
                  </button>

                  <div className="flex justify-end pt-1">
                    <button
                      type="button"
                      onClick={() => setCurrentScreen('forgot-otp')}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
                    >
                      <ArrowLeft className="w-4 h-4 text-slate-500" />
                      <span>Back</span>
                    </button>
                  </div>
                </div>
              </form>
            </div>
          )}

          {/* SCREEN 4: FORGOT PASSWORD - SUCCESS SCREEN */}
          {currentScreen === 'forgot-success' && (
            <div className="py-8 text-center space-y-4 animate-in zoom-in-95 duration-200">
              <div className="w-16 h-16 mx-auto rounded-sm bg-success-tint text-success flex items-center justify-center">
                <Check className="w-8 h-8 stroke-[3]" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-slate-900">Password updated</h2>
                <p className="text-xs text-slate-500 mt-1 max-w-xs mx-auto">
                  Your password has been successfully reset. Redirecting back to sign in...
                </p>
              </div>
              <button
                type="button"
                onClick={resetToLogin}
                className="btn btn--primary mt-4"
              >
                Go to sign in
              </button>
            </div>
          )}
        </div>
      </div>

        {currentScreen === 'login' && (
          <p className="on-ink mt-8 text-center text-[14.5px] text-text-on-dark">
            New to YaaERP?{' '}
            <button
              type="button"
              onClick={() => {
                setLoginTab('otp');
                setErrorMsg(null);
              }}
              className="font-bold text-highlight hover:underline cursor-pointer"
            >
              Request access
            </button>
          </p>
        )}
          </div>
        </div>

        {!isBusinessProfileScreen && (
          <p className="mt-auto pt-10 text-center text-[13px] text-text-on-dark">
            Powered by <mark className="bg-highlight text-on-highlight px-1.5 py-0.5 font-extrabold">YAA Creations</mark>
          </p>
        )}
      </div>
    </div>
  );
};
