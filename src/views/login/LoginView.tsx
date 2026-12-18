import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useAuth } from '../../context/AuthContext';
import { useAuthStore } from '../../store/useAuthStore';
import { authApi } from '../../api/auth/authApi';
import type { ApiTrialCompleteOnboardingRequest } from '../../api/auth/authTypes';
import { api } from '../../services/api';
import { toast } from "../../utils/toast";
import { extractApiFieldErrors } from '../../utils/formValidation';
import { FormError } from '../../components/common/FormError';
import { CustomSelect } from '../../components/common/CustomSelect';
import { ReadOnlyField, TextAreaField, TextField } from '../../components/common/FormField';
import { PhoneField } from '../../components/common/PhoneField';
import { LocationFields, type LocationMeta } from '../../components/common/LocationFields';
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
  validGst,
  validateFields,
  validPan,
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
  Upload,
  Image as ImageIcon,
  Trash2,
} from 'lucide-react';

interface BusinessProfileValues {
  logo: string;
  name: string;
  organizationType: string;
  code: string;
  gstNumber: string;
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

type Screen = 'trial-business-details' | 'trial-subscription-plans' | 'login' | 'forgot-email' | 'forgot-otp' | 'forgot-password' | 'forgot-success';
type LoginTab = 'otp' | 'password';
type OnboardingPlanCode = ApiTrialCompleteOnboardingRequest['planCode'];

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

const hasMatchingPhoneDigits = (a: string, b: string): boolean => {
  const da = a.replace(/\D/g, '');
  const db = b.replace(/\D/g, '');
  if (!da || !db) return false;
  if (da === db) return true;
  return (da.length === 10 && db === `91${da}`) || (db.length === 10 && da === `91${db}`);
};

export const LoginView: React.FC = () => {
  const { login, isLoading } = useAuth();
  const navigate = useNavigate();

  const [loginTab, setLoginTab] = useState<LoginTab>('password');
  const [showPassword, setShowPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Screen flow: login (default) -> OTP (registered logs in, unregistered -> business details -> subscription plans)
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
  const [activatingPlan, setActivatingPlan] = useState<OnboardingPlanCode | null>(null);
  const isActivatingPlan = activatingPlan !== null;

  // Trial Business Details State (unified 18 organization profile fields)
  const [businessProfile, setBusinessProfile] = useState<BusinessProfileValues>(INITIAL_BUSINESS_PROFILE);
  const [showBusinessPassword, setShowBusinessPassword] = useState(false);
  const [businessLocationMeta, setBusinessLocationMeta] = useState<LocationMeta>({
    stateRequired: true,
    districtRequired: true,
  });
  const [businessErrors, setBusinessErrors] = useState<Record<string, string>>({});
  const businessLogoInputRef = useRef<HTMLInputElement>(null);

  const updateBusinessProfile = (patch: Partial<BusinessProfileValues>) =>
    setBusinessProfile((prev) => ({ ...prev, ...patch }));

  const setBusinessFieldError = (field: string, message: string) =>
    setBusinessErrors((prev) => (prev[field] === message ? prev : { ...prev, [field]: message }));

  const clearBusinessFieldError = (field: string) =>
    setBusinessErrors((prev) => (prev[field] ? { ...prev, [field]: '' } : prev));

  const handleBusinessFieldChange =
    (field: keyof BusinessProfileValues, clean?: (raw: string) => string, liveError?: (val: string) => string) =>
    (raw: string) => {
      const nextValue = clean ? clean(raw) : raw;
      updateBusinessProfile({ [field]: nextValue });
      setBusinessFieldError(field, liveError ? liveError(nextValue) : '');
    };

  const handleBusinessImageUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
    targetField: 'logo' | 'signature',
    invalidMsg: string
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      toast.error(invalidMsg);
      e.target.value = '';
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      toast.error('Please upload an image smaller than 2MB.');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onloadend = () => {
      updateBusinessProfile({ [targetField]: (reader.result as string) || '' });
      clearBusinessFieldError(targetField);
    };
    reader.readAsDataURL(file);
  };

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
    setActivatingPlan(null);
    setBusinessProfile(INITIAL_BUSINESS_PROFILE);
    setBusinessErrors({});
    setIsOtpSent(false);
    setLoginOtpValues(['', '', '', '', '', '']);
    setOtpMobileError('');
    setErrorMsg(null);
    setLoginTab(tab);
    setCurrentScreen('login');
  };

  const handleSaveBusinessDetails = (e: React.FormEvent) => {
    e.preventDefault();
    const errors = validateFields([
      ['name', businessProfile.name, [required('Organization Name is required')]],
      ['gstNumber', businessProfile.gstNumber, [validGst]],
      ['panNumber', businessProfile.panNumber, [validPan]],
      ['contactPerson', businessProfile.contactPerson, [alphabetsOnly('Contact Person Name')]],
      ['phone', businessProfile.phone, [phoneNumber('Contact Phone')]],
      ['email', businessProfile.email, [emailAddress]],
      ['password', businessProfile.password, [strongPassword]],
      ['pincode', businessProfile.pincode, [pincodeMatching(businessLocationMeta.pincodeRegex, businessLocationMeta.pincodeFormat)]],
    ]);
    if (
      !errors.phone &&
      businessProfile.phone.trim() &&
      verifiedPhone &&
      !hasMatchingPhoneDigits(businessProfile.phone, verifiedPhone)
    ) {
      errors.phone = `Contact Phone must match your verified mobile number (${verifiedPhone})`;
    }
    setBusinessErrors(errors);
    if (Object.keys(errors).length > 0) {
      return;
    }
    setBusinessErrors({});
    toast.success('Business details saved! Please choose a subscription plan.');
    setCurrentScreen('trial-subscription-plans');
  };

  const handleSelectPlan = async (planName: string) => {
    if (isActivatingPlan) return;
    if (!onboardingToken) {
      toast.error('Your onboarding session has expired. Please verify your mobile number again.');
      cancelOnboardingToLogin('otp');
      return;
    }

    const planCodeMap: Record<string, OnboardingPlanCode> = {
      'Trial Pack': 'TRIAL_PACK',
      Silver: 'SILVER',
      Diamond: 'DIAMOND',
      Gold: 'GOLD',
    };
    const planCode = planCodeMap[planName] || 'TRIAL_PACK';

    setActivatingPlan(planCode);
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
        planCode,
      });

      const company = res.data?.organization?.name || orgName;
      await useAuthStore
        .getState()
        .hydrateSessionFromAuthResponse(res, `Welcome to ${company}! Your 7-day free trial is now active.`);
      navigate('/organization', { replace: true });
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
        setBusinessErrors((prev) => ({ ...prev, ...mappedErrors }));
        setCurrentScreen('trial-business-details');
      }
      toast.error(err?.message || 'Failed to complete onboarding. Please try again.');
    } finally {
      setActivatingPlan(null);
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

  return (
    <div className="min-h-screen w-full bg-[#120422] relative flex items-center justify-center overflow-x-hidden overflow-y-auto select-none font-sans p-4 sm:p-6 lg:p-10">
      {/* BACKGROUND SPLIT LAYER: Left and Right backgrounds */}
      <div className="fixed inset-0 w-full h-full flex flex-col lg:flex-row pointer-events-none z-0">
        {/* LEFT SIDE BACKGROUND: 3D CRM Illustration */}
        <div className="relative w-full lg:w-1/2 h-1/2 lg:h-full overflow-hidden bg-[#1B0A33]">
          <div
            className="absolute inset-0 bg-cover bg-center bg-no-repeat"
            style={{
              backgroundImage: `url('/crm_illustration.jpg')`,
            }}
          />
          {/* Violet Gradient Overlay on left */}
          <div className="absolute inset-0 bg-gradient-to-t from-[#120422] via-[#2A0845]/40 to-transparent lg:bg-gradient-to-r lg:from-[#1B0A33]/20 lg:via-[#2A0845]/40 lg:to-[#120422]/90" />
          <div className="absolute inset-0 bg-[#3B0764]/20 mix-blend-overlay" />

          {/* Top Logo on Left */}
          <div className="absolute top-6 left-6 sm:top-10 sm:left-10 z-10">
            <div className="inline-flex items-center gap-3 p-2.5 px-4 bg-white/95 rounded-2xl shadow-2xl shadow-purple-950/60 border border-purple-300/30">
              <img
                src="/yaa-creations-logo.png"
                alt="Yaa Creations Logo"
                className="h-9 sm:h-10 w-auto object-contain"
                onError={(e) => {
                  (e.target as HTMLElement).style.display = 'none';
                }}
              />
            </div>
          </div>

          {/* Bottom Left Highlights */}
          <div className="hidden lg:block absolute bottom-12 left-10 max-w-md z-10 space-y-3">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#2A0845]/85 backdrop-blur-md border border-[#A855F7]/40 text-xs font-semibold text-purple-200">
              <span className="w-2 h-2 rounded-full bg-[#A855F7] animate-ping" />
              Next-Gen Enterprise CRM
            </div>
            <h2 className="text-2xl font-black text-white tracking-tight leading-tight drop-shadow-md">
              Seamless Operations & Growth
            </h2>
          </div>
        </div>

        {/* RIGHT SIDE BACKGROUND: Laptop CRM & #4309A2 shade */}
        <div className="relative w-full lg:w-1/2 h-1/2 lg:h-full overflow-hidden bg-[#120422]">
          <div
            className="absolute inset-0 bg-cover bg-center bg-no-repeat"
            style={{
              backgroundImage: `url('/crm_laptop_bg.jpg')`,
            }}
          />
          {/* #4309A2 Color Shade Tint & Ambient Glass Overlay */}
          <div className="absolute inset-0 bg-gradient-to-t from-[#120422] via-[#4309A2]/75 to-[#120422]/85 lg:bg-gradient-to-r lg:from-[#120422]/90 lg:via-[#4309A2]/70 lg:to-[#2B085A]/85 backdrop-blur-[2px]" />
          <div className="absolute top-1/4 right-1/4 w-[350px] h-[350px] rounded-full bg-[#4309A2]/40 blur-[120px]" />
          <div className="absolute bottom-10 left-10 w-[300px] h-[300px] rounded-full bg-[#33077C]/50 blur-[100px]" />
        </div>
      </div>

      {/* FOREGROUND LAYER: Login Card Placed Dead-Center */}
      <div className={`relative z-20 w-full my-auto py-6 transition-all duration-300 ${(currentScreen === 'trial-business-details' || currentScreen === 'trial-subscription-plans') ? 'max-w-6xl' : 'max-w-[460px]'}`}>
        <div className={`${currentScreen === 'trial-subscription-plans' ? 'bg-transparent border-0 shadow-none ring-0' : 'bg-[#ffffff] border border-slate-200 rounded-3xl shadow-2xl shadow-purple-950/25 text-slate-900 ring-1 ring-slate-900/5'} ${currentScreen === 'trial-business-details' ? 'overflow-hidden' : currentScreen === 'trial-subscription-plans' ? '' : 'p-6 sm:p-8'}`}>

          {/* SCREEN 0C: BUSINESS DETAILS ONBOARDING */}
          {currentScreen === 'trial-business-details' && (
            <div className="animate-in fade-in duration-200">
              {/* Purple Header Bar matching Add Sub Organization */}
              <div className="bg-[#33077C] px-6 py-4 flex items-center gap-3 text-white">
                <button
                  type="button"
                  onClick={() => cancelOnboardingToLogin('otp')}
                  className="p-1.5 rounded-lg hover:bg-white/10 text-white transition-colors cursor-pointer"
                  aria-label="Back"
                >
                  <ArrowLeft className="w-4 h-4 stroke-[2.5]" />
                </button>
                <div>
                  <h2 className="text-xl font-bold text-white leading-tight">
                    Setup Your Business Profile
                  </h2>
                  <p className="text-sm mt-0.5 text-white/90 font-medium">
                    Complete your business details to activate your 7-day free trial
                  </p>
                </div>
              </div>

              <form noValidate onSubmit={handleSaveBusinessDetails} className="p-4 sm:p-7 space-y-5">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {/* 1. Organization Logo */}
                  <div>
                    <label className="text-xs sm:text-[13px] font-medium text-slate-500 block mb-1.5">
                      Organization Logo
                    </label>
                    <div className="flex items-center gap-2.5">
                      <input
                        type="file"
                        ref={businessLogoInputRef}
                        onChange={(e) =>
                          handleBusinessImageUpload(
                            e,
                            'logo',
                            'Only image files (PNG, JPG, WEBP) are allowed for the logo.'
                          )
                        }
                        accept="image/png,image/jpeg,image/webp"
                        className="hidden"
                      />
                      <div
                        className={`w-11 h-11 rounded-full bg-slate-100 ${
                          !businessProfile.logo ? 'border border-dashed border-slate-300' : 'border-2 border-[#33077C]'
                        } flex items-center justify-center overflow-hidden shrink-0 shadow-2xs`}
                      >
                        {businessProfile.logo ? (
                          <img src={businessProfile.logo} alt="Logo" className="w-full h-full object-cover" />
                        ) : (
                          <ImageIcon className="w-5 h-5 text-slate-400" />
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => businessLogoInputRef.current?.click()}
                        className="flex-1 h-11 px-3 bg-white hover:bg-slate-50 text-slate-700 font-semibold rounded-xl text-xs sm:text-[13px] border border-slate-200 hover:border-slate-300 transition-all cursor-pointer flex items-center justify-center gap-2 shadow-2xs"
                      >
                        <Upload className="w-3.5 h-3.5 text-[#33077C]" />
                        <span>{businessProfile.logo ? 'Change' : 'Upload Logo'}</span>
                      </button>
                      {businessProfile.logo && (
                        <button
                          type="button"
                          onClick={() => updateBusinessProfile({ logo: '' })}
                          title="Remove logo"
                          className="h-11 px-2.5 text-rose-500 hover:text-rose-600 hover:bg-rose-50 border border-rose-100 rounded-xl text-xs font-semibold transition-all cursor-pointer flex items-center justify-center shrink-0"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* 2. Organization Name */}
                  <TextField
                    label="Organization Name"
                    required
                    value={businessProfile.name}
                    error={businessErrors.name}
                    placeholder="Enter organization name"
                    onValueChange={handleBusinessFieldChange('name')}
                  />

                  {/* 3. Organization Type */}
                  <div>
                    <label className="text-xs sm:text-[13px] font-medium text-slate-500 block mb-1.5">
                      Organization Type
                    </label>
                    <CustomSelect
                      value={businessProfile.organizationType}
                      onChange={(val) => {
                        updateBusinessProfile({ organizationType: val });
                        clearBusinessFieldError('organizationType');
                      }}
                      options={['Software', 'Retail']}
                      placeholder="Select company type"
                      activeColor="brand"
                      error={!!businessErrors.organizationType}
                    />
                  </div>

                  {/* 4. Organization Code */}
                  <ReadOnlyField label="Organization Code" value={businessProfile.code} placeholder="Auto-generated" />

                  {/* 5. GST Number */}
                  <TextField
                    label="GST Number"
                    maxLength={15}
                    inputClassName="uppercase"
                    value={businessProfile.gstNumber}
                    error={businessErrors.gstNumber}
                    placeholder="e.g. 33AAAAA0000A1Z5"
                    onValueChange={handleBusinessFieldChange('gstNumber', (v) => alphanumericUpper(v, 15), liveGstError)}
                  />

                  {/* 6. PAN Number */}
                  <TextField
                    label="PAN Number"
                    maxLength={10}
                    inputClassName="uppercase"
                    value={businessProfile.panNumber}
                    error={businessErrors.panNumber}
                    placeholder="e.g. AAAAA0000A"
                    onValueChange={handleBusinessFieldChange('panNumber', (v) => alphanumericUpper(v, 10), livePanError)}
                  />

                  {/* 7. Contact Person Name */}
                  <TextField
                    label="Contact Person Name"
                    value={businessProfile.contactPerson}
                    error={businessErrors.contactPerson}
                    placeholder="Enter contact person name"
                    onValueChange={handleBusinessFieldChange('contactPerson', lettersOnly)}
                  />

                  {/* 8. Contact Phone */}
                  <PhoneField
                    label="Contact Phone"
                    value={businessProfile.phone}
                    error={businessErrors.phone}
                    placeholder="e.g. 9876543210"
                    onChange={(val) => {
                      updateBusinessProfile({ phone: val });
                      clearBusinessFieldError('phone');
                    }}
                  />

                  {/* 9. Official Email */}
                  <TextField
                    label="Official Email"
                    type="email"
                    autoComplete="off"
                    value={businessProfile.email}
                    error={businessErrors.email}
                    placeholder="e.g. admin@organization.com"
                    onValueChange={handleBusinessFieldChange('email')}
                  />

                  {/* 10. Password */}
                  <div>
                    <label className="text-xs sm:text-[13px] font-medium text-slate-500 block mb-1.5">
                      Password
                    </label>
                    <div className="relative">
                      <input
                        type={showBusinessPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        placeholder="••••••••"
                        value={businessProfile.password}
                        onChange={(e) => {
                          updateBusinessProfile({ password: e.target.value });
                          clearBusinessFieldError('password');
                        }}
                        className={`w-full h-11 pl-4 pr-10 bg-white rounded-xl text-xs sm:text-[13px] font-medium text-slate-700 outline-none transition-all ${
                          businessErrors.password
                            ? 'border border-red-500 focus:border-red-500 focus:ring-4 focus:ring-red-500/10'
                            : 'border border-slate-200 hover:border-slate-300 focus:border-[#4309A2] focus:ring-4 focus:ring-[#4309A2]/10'
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowBusinessPassword((prev) => !prev)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors p-1 cursor-pointer"
                        aria-label={showBusinessPassword ? 'Hide password' : 'Show password'}
                      >
                        {showBusinessPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    {businessErrors.password && (
                      <p className="text-[11px] font-medium text-red-500 mt-1">{businessErrors.password}</p>
                    )}
                  </div>

                  {/* 11. Sub-Organization Support */}
                  <div>
                    <label className="text-xs sm:text-[13px] font-medium text-slate-500 block mb-1.5">
                      Sub-Organization Support
                    </label>
                    <div className="h-11 px-3.5 bg-white border border-slate-200 rounded-xl flex items-center justify-between shadow-2xs hover:border-slate-300 transition-all">
                      <span className="text-xs font-semibold text-slate-600">
                        {businessProfile.subOrganizationSupport ? 'Enabled' : 'Disabled'}
                      </span>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={businessProfile.subOrganizationSupport}
                        onClick={() =>
                          updateBusinessProfile({ subOrganizationSupport: !businessProfile.subOrganizationSupport })
                        }
                        className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                          businessProfile.subOrganizationSupport ? 'bg-[#33077C]' : 'bg-slate-300'
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                            businessProfile.subOrganizationSupport ? 'translate-x-5' : 'translate-x-0'
                          }`}
                        />
                      </button>
                    </div>
                  </div>

                  {/* 12–15. Country, State, District, City */}
                  <LocationFields
                    required={false}
                    country={businessProfile.country}
                    state={businessProfile.state}
                    district={businessProfile.district}
                    city={businessProfile.location}
                    errors={{
                      country: businessErrors.country,
                      state: businessErrors.state,
                      district: businessErrors.district,
                      city: businessErrors.location,
                    }}
                    onMeta={setBusinessLocationMeta}
                    onChange={(patch) => {
                      const next: Partial<BusinessProfileValues> = {};
                      if (patch.countryId !== undefined) next.countryId = patch.countryId;
                      if (patch.stateId !== undefined) next.stateId = patch.stateId;
                      if (patch.districtId !== undefined) next.districtId = patch.districtId;
                      if (patch.cityId !== undefined) next.cityId = patch.cityId;
                      if (patch.city !== undefined) {
                        next.location = patch.city;
                        clearBusinessFieldError('location');
                      }
                      if (patch.country !== undefined) {
                        next.country = patch.country;
                        clearBusinessFieldError('country');
                      }
                      if (patch.state !== undefined) {
                        next.state = patch.state;
                        clearBusinessFieldError('state');
                      }
                      if (patch.district !== undefined) {
                        next.district = patch.district;
                        clearBusinessFieldError('district');
                      }
                      updateBusinessProfile(next);
                    }}
                  />

                  {/* 16. Pincode */}
                  <TextField
                    label="Pincode"
                    inputMode="numeric"
                    maxLength={10}
                    value={businessProfile.pincode}
                    error={businessErrors.pincode}
                    placeholder="e.g. 600001"
                    onValueChange={handleBusinessFieldChange('pincode', (v) =>
                      cleanPincode(v, businessLocationMeta.pincodeRegex)
                    )}
                  />

                  {/* 17. Add Signature */}
                  <div>
                    <label className="text-xs sm:text-[13px] font-medium text-slate-500 block mb-1.5">
                      Add Signature
                    </label>
                    <div className="flex items-center gap-2.5">
                      <input
                        id="trial-signature-upload"
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="hidden"
                        onChange={(e) =>
                          handleBusinessImageUpload(
                            e,
                            'signature',
                            'Only image files (PNG, JPG, WEBP) are allowed for the signature.'
                          )
                        }
                      />
                      <div
                        className={`w-11 h-11 rounded-full bg-slate-100 ${
                          !businessProfile.signature ? 'border border-dashed border-slate-300' : 'border-2 border-[#33077C]'
                        } flex items-center justify-center overflow-hidden shrink-0 shadow-2xs`}
                      >
                        {businessProfile.signature ? (
                          <img src={businessProfile.signature} alt="Signature" className="w-full h-full object-cover" />
                        ) : (
                          <ImageIcon className="w-5 h-5 text-slate-400" />
                        )}
                      </div>
                      <label
                        htmlFor="trial-signature-upload"
                        className="flex-1 h-11 px-3 bg-white hover:bg-slate-50 text-slate-700 font-semibold rounded-xl text-xs sm:text-[13px] border border-slate-200 hover:border-slate-300 transition-all cursor-pointer flex items-center justify-center gap-2 shadow-2xs"
                      >
                        <Upload className="w-3.5 h-3.5 text-[#33077C]" />
                        <span>{businessProfile.signature ? 'Change' : 'Upload Signature'}</span>
                      </label>
                      {businessProfile.signature && (
                        <button
                          type="button"
                          onClick={() => updateBusinessProfile({ signature: '' })}
                          title="Remove signature"
                          className="h-11 px-2.5 text-rose-500 hover:text-rose-600 hover:bg-rose-50 border border-rose-100 rounded-xl text-xs font-semibold transition-all cursor-pointer flex items-center justify-center shrink-0"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* 18. Address */}
                  <TextAreaField
                    className="md:col-span-3"
                    label="Address"
                    value={businessProfile.address}
                    error={businessErrors.address}
                    placeholder="Enter complete address"
                    onValueChange={handleBusinessFieldChange('address')}
                  />
                </div>

                {/* Footer Actions */}
                <div className="flex flex-wrap items-center justify-end gap-3 pt-4 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => cancelOnboardingToLogin('otp')}
                    className="px-5 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-bold text-xs sm:text-sm transition-all cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-6 py-2.5 rounded-xl bg-[#33077C] hover:bg-[#280564] active:scale-[0.99] text-white font-bold text-xs sm:text-sm shadow-md shadow-[#33077C]/25 flex items-center gap-2 transition-all cursor-pointer"
                  >
                    <span>Save Changes</span>
                    <ArrowRight className="w-4 h-4 stroke-[2.5]" />
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* SCREEN 0D: SUBSCRIPTION PLANS (FULL SCREEN) */}
          {currentScreen === 'trial-subscription-plans' && (
            <div className="fixed inset-0 z-50 bg-transparent overflow-y-auto flex flex-col animate-in fade-in duration-200">
              <div className="flex-1 flex flex-col items-center justify-center p-6 sm:p-10">
                <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight text-center mb-8">
                  Select Subscription Plan
                </h2>
                <div className="w-full max-w-7xl mx-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                  {/* Plan 1: Trial Pack */}
                  <div className="rounded-2xl border border-slate-200 bg-white p-6 flex flex-col justify-between hover:border-[#33077C]/40 hover:shadow-lg transition-all">
                    <div>
                      <div className="flex items-center justify-between mb-3">
                        <span className="text-xs font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-purple-50 text-[#33077C]">
                          7 Days Free
                        </span>
                      </div>
                      <h3 className="text-lg font-extrabold text-[#0B1536]">Trial Pack</h3>
                      <div className="mt-3 flex items-baseline gap-1">
                        <span className="text-3xl font-extrabold text-[#0B1536]">₹0</span>
                        <span className="text-xs font-medium text-slate-500">/ 7 days</span>
                      </div>
                      <p className="text-xs text-slate-500 mt-2">
                        Explore core features with zero commitments.
                      </p>
                      <ul className="mt-5 space-y-2.5 text-xs text-slate-600">
                        <li className="flex items-center gap-2">
                          <Check className="w-4 h-4 text-emerald-500 shrink-0" />
                          <span>Full access to core modules</span>
                        </li>
                        <li className="flex items-center gap-2">
                          <Check className="w-4 h-4 text-emerald-500 shrink-0" />
                          <span>Up to 3 team users</span>
                        </li>
                        <li className="flex items-center gap-2">
                          <Check className="w-4 h-4 text-emerald-500 shrink-0" />
                          <span>Basic reporting &amp; invoicing</span>
                        </li>
                        <li className="flex items-center gap-2">
                          <Check className="w-4 h-4 text-emerald-500 shrink-0" />
                          <span>Email support</span>
                        </li>
                      </ul>
                    </div>
                    <button
                      type="button"
                      disabled={isActivatingPlan}
                      onClick={() => handleSelectPlan('Trial Pack')}
                      className="mt-6 w-full py-2.5 px-4 rounded-xl border border-[#33077C] text-[#33077C] hover:bg-purple-50 font-bold text-xs sm:text-sm transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                    >
                      {activatingPlan === 'TRIAL_PACK' ? 'Activating...' : 'Start Trial Pack'}
                    </button>
                  </div>

                  {/* Plan 2: Silver */}
                  <div className="rounded-2xl border border-slate-200 bg-white p-6 flex flex-col justify-between hover:border-[#33077C]/40 hover:shadow-lg transition-all">
                    <div>
                      <div className="flex items-center justify-between mb-3">
                        <span className="text-xs font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-slate-100 text-slate-700">
                          Starter
                        </span>
                      </div>
                      <h3 className="text-lg font-extrabold text-[#0B1536]">Silver</h3>
                      <div className="mt-3 flex items-baseline gap-1">
                        <span className="text-3xl font-extrabold text-[#0B1536]">₹499</span>
                        <span className="text-xs font-medium text-slate-500">/ month</span>
                      </div>
                      <p className="text-xs text-slate-500 mt-2">
                        Ideal for growing businesses &amp; teams.
                      </p>
                      <ul className="mt-5 space-y-2.5 text-xs text-slate-600">
                        <li className="flex items-center gap-2">
                          <Check className="w-4 h-4 text-emerald-500 shrink-0" />
                          <span>Everything in Trial Pack</span>
                        </li>
                        <li className="flex items-center gap-2">
                          <Check className="w-4 h-4 text-emerald-500 shrink-0" />
                          <span>Up to 10 team users</span>
                        </li>
                        <li className="flex items-center gap-2">
                          <Check className="w-4 h-4 text-emerald-500 shrink-0" />
                          <span>GST billing &amp; inventory management</span>
                        </li>
                        <li className="flex items-center gap-2">
                          <Check className="w-4 h-4 text-emerald-500 shrink-0" />
                          <span>Priority email support</span>
                        </li>
                      </ul>
                    </div>
                    <button
                      type="button"
                      disabled={isActivatingPlan}
                      onClick={() => handleSelectPlan('Silver')}
                      className="mt-6 w-full py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-900 text-white font-bold text-xs sm:text-sm transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                    >
                      {activatingPlan === 'SILVER' ? 'Activating...' : 'Choose Silver'}
                    </button>
                  </div>

                  {/* Plan 3: Diamond */}
                  <div className="rounded-2xl border-2 border-[#33077C] bg-white p-6 flex flex-col justify-between shadow-lg shadow-purple-900/10 relative">
                    <div>
                      <div className="flex items-center justify-between mb-3">
                        <span className="text-xs font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-[#33077C] text-white">
                          Popular
                        </span>
                      </div>
                      <h3 className="text-lg font-extrabold text-[#0B1536]">Diamond</h3>
                      <div className="mt-3 flex items-baseline gap-1">
                        <span className="text-3xl font-extrabold text-[#0B1536]">₹999</span>
                        <span className="text-xs font-medium text-slate-500">/ month</span>
                      </div>
                      <p className="text-xs text-slate-500 mt-2">
                        Best for scaling operations &amp; multi-team workflows.
                      </p>
                      <ul className="mt-5 space-y-2.5 text-xs text-slate-600">
                        <li className="flex items-center gap-2">
                          <Check className="w-4 h-4 text-emerald-500 shrink-0" />
                          <span>Everything in Silver</span>
                        </li>
                        <li className="flex items-center gap-2">
                          <Check className="w-4 h-4 text-emerald-500 shrink-0" />
                          <span>Up to 25 team users</span>
                        </li>
                        <li className="flex items-center gap-2">
                          <Check className="w-4 h-4 text-emerald-500 shrink-0" />
                          <span>Multi-branch &amp; CRM automation</span>
                        </li>
                        <li className="flex items-center gap-2">
                          <Check className="w-4 h-4 text-emerald-500 shrink-0" />
                          <span>Priority email &amp; chat support</span>
                        </li>
                      </ul>
                    </div>
                    <button
                      type="button"
                      disabled={isActivatingPlan}
                      onClick={() => handleSelectPlan('Diamond')}
                      className="mt-6 w-full py-2.5 px-4 rounded-xl bg-[#33077C] hover:bg-[#280564] text-white font-bold text-xs sm:text-sm shadow-md shadow-[#33077C]/25 transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                    >
                      {activatingPlan === 'DIAMOND' ? 'Activating...' : 'Choose Diamond'}
                    </button>
                  </div>

                  {/* Plan 4: Gold */}
                  <div className="rounded-2xl border border-slate-200 bg-white p-6 flex flex-col justify-between hover:border-amber-400 hover:shadow-lg transition-all">
                    <div>
                      <div className="flex items-center justify-between mb-3">
                        <span className="text-xs font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                          Enterprise
                        </span>
                      </div>
                      <h3 className="text-lg font-extrabold text-[#0B1536]">Gold</h3>
                      <div className="mt-3 flex items-baseline gap-1">
                        <span className="text-3xl font-extrabold text-[#0B1536]">₹1,499</span>
                        <span className="text-xs font-medium text-slate-500">/ month</span>
                      </div>
                      <p className="text-xs text-slate-500 mt-2">
                        Complete suite for multi-branch enterprises.
                      </p>
                      <ul className="mt-5 space-y-2.5 text-xs text-slate-600">
                        <li className="flex items-center gap-2">
                          <Check className="w-4 h-4 text-emerald-500 shrink-0" />
                          <span>Everything in Diamond</span>
                        </li>
                        <li className="flex items-center gap-2">
                          <Check className="w-4 h-4 text-emerald-500 shrink-0" />
                          <span>Unlimited users &amp; branches</span>
                        </li>
                        <li className="flex items-center gap-2">
                          <Check className="w-4 h-4 text-emerald-500 shrink-0" />
                          <span>Advanced analytics &amp; API access</span>
                        </li>
                        <li className="flex items-center gap-2">
                          <Check className="w-4 h-4 text-emerald-500 shrink-0" />
                          <span>24/7 dedicated account support</span>
                        </li>
                      </ul>
                    </div>
                    <button
                      type="button"
                      disabled={isActivatingPlan}
                      onClick={() => handleSelectPlan('Gold')}
                      className="mt-6 w-full py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs sm:text-sm shadow-md shadow-amber-500/20 transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                    >
                      {activatingPlan === 'GOLD' ? 'Activating...' : 'Choose Gold'}
                    </button>
                  </div>
                </div>
                <div className="mt-8 flex justify-center">
                  <button
                    type="button"
                    disabled={isActivatingPlan}
                    onClick={() => setCurrentScreen('trial-business-details')}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white font-semibold text-xs sm:text-sm backdrop-blur-sm transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Back to Business Profile</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* SCREEN 1: LOGIN */}
          {currentScreen === 'login' && (
            <div className="animate-in fade-in duration-200">
              {/* Header */}
              <div className="mb-6 text-center">
                <div className="w-12 h-12 mx-auto rounded-2xl bg-[#33077C] flex items-center justify-center text-white mb-3 shadow-md shadow-[#33077C]/25">
                  <Lock className="w-6 h-6" />
                </div>
                <h2 className="text-2xl font-extrabold text-[#0B1536] tracking-tight">
                  Welcome Back!
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Choose your preferred login method
                </p>
              </div>

              {/* Login Method Tabs: 1st Password Login, 2nd OTP Login (text only) */}
              <div className="mb-6 grid grid-cols-2 p-1 bg-slate-100 rounded-2xl border border-slate-200/80">
                <button
                  type="button"
                  onClick={() => {
                    setLoginTab('password');
                    setErrorMsg(null);
                  }}
                  className={`flex items-center justify-center py-3 rounded-xl text-sm font-bold transition-all cursor-pointer ${loginTab === 'password'
                    ? 'bg-white text-[#33077C] shadow-sm shadow-slate-300/50'
                    : 'text-slate-600 hover:text-slate-900'
                    }`}
                >
                  <span>Password Login</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLoginTab('otp');
                    setErrorMsg(null);
                  }}
                  className={`flex items-center justify-center py-3 rounded-xl text-sm font-bold transition-all cursor-pointer ${loginTab === 'otp'
                    ? 'bg-white text-[#33077C] shadow-sm shadow-slate-300/50'
                    : 'text-slate-600 hover:text-slate-900'
                    }`}
                >
                  <span>OTP Login</span>
                </button>
              </div>



              {/* TAB 1: OTP LOGIN FORM */}
              {errorMsg && (
                <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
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
                          className="w-full py-3.5 px-4 rounded-xl bg-[#33077C] hover:bg-[#280564] active:scale-[0.99] text-white font-bold text-sm shadow-md shadow-[#33077C]/25 flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          {isSendingLoginOtp ? (
                            <>
                              <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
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
                              className="w-full h-12 text-center text-lg font-bold bg-[#33077C]/[0.06] hover:bg-[#33077C]/[0.09] border border-[#33077C]/20 rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:border-[#33077C] focus:ring-[#33077C]/20 focus:bg-white transition-all"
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
                            className="font-bold text-[#33077C] hover:underline cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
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
                          className="w-full py-3.5 px-4 rounded-xl bg-[#33077C] hover:bg-[#280564] active:scale-[0.99] text-white font-bold text-sm shadow-md shadow-[#33077C]/25 flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          {isVerifyingLoginOtp ? (
                            <>
                              <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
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
                    <label htmlFor="email" className="block text-xs font-bold text-slate-700 mb-1.5">
                      Mobile Number / Email Address <span className="text-rose-500">*</span>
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
                        className={`w-full pl-10 pr-4 py-3 bg-[#33077C]/[0.06] hover:bg-[#33077C]/[0.09] border rounded-xl text-slate-900 text-sm font-medium placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:bg-white transition-all ${loginErrors.email ? 'border-rose-400 focus:ring-rose-500/20' : 'border-[#33077C]/20 focus:border-[#33077C] focus:ring-[#33077C]/20'
                          }`}
                      />
                    </div>
                    <FormError message={loginErrors.email?.message} />
                  </div>

                  {/* Password Input */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label htmlFor="password" className="block text-xs font-bold text-slate-700">
                        Password <span className="text-rose-500">*</span>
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
                        className={`w-full pl-10 pr-10 py-3 bg-[#33077C]/[0.06] hover:bg-[#33077C]/[0.09] border rounded-xl text-slate-900 text-sm font-medium placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:bg-white transition-all ${loginErrors.password ? 'border-rose-400 focus:ring-rose-500/20' : 'border-[#33077C]/20 focus:border-[#33077C] focus:ring-[#33077C]/20'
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
                        className="w-4 h-4 rounded border-slate-300 text-[#33077C] focus:ring-[#33077C] focus:ring-offset-0 cursor-pointer"
                      />
                      <span className="text-xs text-slate-600 font-medium">Remember me</span>
                    </label>

                    <button
                      type="button"
                      onClick={() => {
                        setForgotValue('forgotEmail', getLoginValues('email') || '');
                        setCurrentScreen('forgot-email');
                      }}
                      className="text-xs font-semibold text-[#33077C] hover:text-[#25045B] hover:underline transition-colors cursor-pointer"
                    >
                      Forgot password?
                    </button>
                  </div>

                  {/* Submit Button */}
                  <div className="pt-2">
                    <button
                      type="submit"
                      disabled={isLoginSubmitting || isLoading}
                      className="w-full py-3.5 px-4 rounded-xl bg-[#33077C] hover:bg-[#280564] active:scale-[0.99] text-white font-bold text-sm shadow-md shadow-[#33077C]/25 flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {isLoginSubmitting || isLoading ? (
                        <>
                          <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                          <span>Signing In...</span>
                        </>
                      ) : (
                        <span>Sign In to Dashboard</span>
                      )}
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}

          {/* SCREEN 2: FORGOT PASSWORD - ENTER EMAIL */}
          {currentScreen === 'forgot-email' && (
            <div className="animate-in fade-in duration-200">
              <div className="mb-6 pb-4 border-b border-slate-100 text-center">
                <div className="w-12 h-12 mx-auto rounded-2xl bg-[#33077C] flex items-center justify-center text-white mb-3 shadow-md shadow-[#33077C]/25">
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
                    Registered Email Address <span className="text-rose-500">*</span>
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
                      className={`w-full pl-10 pr-4 py-3 bg-slate-50/80 border rounded-xl text-slate-900 text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:bg-white transition-all font-medium ${forgotErrors.forgotEmail ? 'border-rose-400 focus:ring-rose-500/20' : 'border-slate-200 focus:border-[#4309A2] focus:ring-[#4309A2]/20'
                        }`}
                    />
                  </div>
                  <FormError message={forgotErrors.forgotEmail?.message} />
                </div>

                <div className="space-y-4 pt-3">
                  <button
                    type="submit"
                    disabled={isSendingForgot}
                    className="w-full py-3.5 px-4 rounded-xl bg-[#33077C] hover:bg-[#280564] active:scale-[0.99] text-white font-bold text-sm shadow-md shadow-[#33077C]/25 flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isSendingForgot ? (
                      <>
                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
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
                <div className="w-12 h-12 mx-auto rounded-2xl bg-[#33077C] flex items-center justify-center text-white mb-3 shadow-md shadow-[#33077C]/25">
                  <KeyRound className="w-6 h-6" />
                </div>
                <h2 className="text-xl font-bold text-slate-900 tracking-tight">Enter Verification Code</h2>
                <p className="text-xs text-slate-500 mt-1 max-w-xs mx-auto">
                  We sent a 6-digit verification code to{' '}
                  <span className="font-semibold text-[#4309A2]">{submittedEmail || 'your email'}</span>.
                </p>
              </div>

              <div className="space-y-5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-3 text-center">
                    6-Digit Verification Code <span className="text-rose-500">*</span>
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
                          ? 'border-[#4309A2] text-slate-900 shadow-md shadow-purple-900/15 ring-2 ring-[#4309A2]/30 bg-purple-50/50'
                          : 'border-slate-200 text-slate-800 hover:border-slate-300 focus:border-[#4309A2] focus:ring-2 focus:ring-[#4309A2]/20'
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
                      className="inline-flex items-center gap-1.5 font-bold text-[#33077C] hover:text-[#25045B] transition-all cursor-pointer"
                    >
                      <RotateCw className={`w-3.5 h-3.5 ${isResendingOtp ? 'animate-spin' : ''}`} />
                      <span>{isResendingOtp ? 'Resending...' : 'Resend Code'}</span>
                    </button>
                  ) : (
                    <div className="inline-flex items-center gap-1.5 font-bold text-[#2B3991]">
                      <span>Resend in {formatTimer(otpTimer)}</span>
                      <RotateCw className="w-3.5 h-3.5 text-[#2B3991] animate-spin" />
                    </div>
                  )}
                </div>

                {/* Action Buttons */}
                <div className="space-y-4 pt-3">
                  <button
                    type="button"
                    onClick={onVerifyOtpSubmit}
                    disabled={otpValues.join('').length !== 6}
                    className="w-full py-3.5 px-4 rounded-xl bg-[#33077C] hover:bg-[#280564] active:scale-[0.99] text-white font-bold text-sm shadow-md shadow-[#33077C]/25 flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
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
                <div className="w-12 h-12 mx-auto rounded-2xl bg-[#33077C] flex items-center justify-center text-white mb-3 shadow-md shadow-[#33077C]/25">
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
                    New Password <span className="text-rose-500">*</span>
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
                      className={`w-full pl-10 pr-10 py-2.5 bg-slate-50/80 border rounded-xl text-slate-900 text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:bg-white transition-all font-medium ${resetErrors.newPassword ? 'border-rose-400 focus:ring-rose-500/20' : 'border-slate-200 focus:border-[#4309A2] focus:ring-[#4309A2]/20'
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
                    Confirm Password <span className="text-rose-500">*</span>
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
                      className={`w-full pl-10 pr-10 py-2.5 bg-slate-50/80 border rounded-xl text-slate-900 text-sm placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:bg-white transition-all font-medium ${resetErrors.confirmPassword ? 'border-rose-400 focus:ring-rose-500/20' : 'border-slate-200 focus:border-[#4309A2] focus:ring-[#4309A2]/20'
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
                    className="w-full py-3.5 px-4 rounded-xl bg-[#33077C] hover:bg-[#280564] active:scale-[0.99] text-white font-bold text-sm shadow-md shadow-[#33077C]/25 flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isResetting ? (
                      <>
                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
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
              <div className="w-16 h-16 mx-auto rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-500 flex items-center justify-center">
                <Check className="w-8 h-8 stroke-[3]" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-slate-900">Password Updated!</h2>
                <p className="text-xs text-slate-500 mt-1 max-w-xs mx-auto">
                  Your password has been successfully reset. Redirecting back to sign in...
                </p>
              </div>
              <button
                type="button"
                onClick={resetToLogin}
                className="mt-4 px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#2B3991] to-[#4309A2] text-xs font-bold text-white shadow-md cursor-pointer hover:opacity-95"
              >
                Go to Sign In Now
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
