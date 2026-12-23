import React, { useEffect, useId, useState } from "react";
import { createPortal } from "react-dom";
import {
  CalendarDays,
  Camera,
  CheckCircle2,
  Circle,
  Clock,
  Eye,
  EyeOff,
  Key,
  Loader2,
  Lock,
  Mail,
  Phone,
  ReceiptText,
  Save,
  Trash2,
  Upload,
  User,
  type LucideIcon,
} from "lucide-react";
import { PipelineLines } from "../../ui/ui";
import { useAuth } from "../../context/AuthContext";
import {
  useChangeAccountPasswordMutation,
  useGetAccountProfileQuery,
  useUpdateAccountProfileMutation,
} from "../../api/platform/accountSettingsApi";
import { getApiErrorMessage } from "../../utils/formValidation";
import {
  organizationSubscriptionApi,
  type OrganizationSubscriptionApiItem,
} from "../../api/platform/organizationSubscriptionApi";
import { SubscriptionStatusBadge } from "../../components/common/SubscriptionBadges";
import { formatDMY } from "../../components/common/DateInput";
import type { ApiSubscriptionInfo } from "../../api/auth/authTypes";
import { PlanSelection } from "../login/LoginView";

const rupees = (value?: number) => `₹${(Number(value) || 0).toLocaleString("en-IN")}`;

/** The subscription in use, and a newly chosen plan that waits for its payment; else the latest one. */
const relevantSubscriptions = (list: OrganizationSubscriptionApiItem[]) => {
  const current = list.find((s) => s.status === "Active" || s.status === "Expiring Soon");
  const pending = list.find((s) => s.status === "Pending");
  const found = [current, pending].filter((s): s is OrganizationSubscriptionApiItem => !!s);
  return found.length > 0 ? found : list.slice(0, 1);
};

const MESSAGE_BOX_CLASS = "bg-card rounded-md border border-line p-5 text-[13px] space-y-2";

const DAY_MS = 86_400_000;

/** One label and value line of the billing period and price lists. */
const DetailRow: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div className="flex items-center justify-between gap-4 py-2.5 text-[13px]">
    <dt className="text-slate-500">{label}</dt>
    <dd className="font-semibold text-slate-800 text-right tabular-nums">{children}</dd>
  </div>
);

const SubscriptionCard: React.FC<{ subscription: OrganizationSubscriptionApiItem }> = ({ subscription: s }) => {
  const isRunning = s.status === "Active" || s.status === "Expiring Soon";
  const totalDays = Math.round((Date.parse(s.endDate) - Date.parse(s.startDate)) / DAY_MS);
  const daysLeft = isRunning && s.daysRemaining != null ? Math.max(0, s.daysRemaining) : null;
  const percentLeft = daysLeft != null && totalDays > 0 ? Math.min(100, (daysLeft / totalDays) * 100) : 0;

  return (
    <article className="rounded-md border border-line overflow-hidden bg-card">
      <div className="on-ink relative overflow-hidden bg-ink text-white p-5 sm:p-6">
        <PipelineLines />
        <div className="relative flex flex-col sm:flex-row sm:items-end justify-between gap-5">
          <div className="min-w-0">
            <SubscriptionStatusBadge status={s.status} />
            <h4 className="mt-2.5 text-2xl font-extrabold tracking-tight break-words">{s.planName}</h4>
            {s.subscriptionNumber && <p className="mt-0.5 text-xs text-text-on-dark">{s.subscriptionNumber}</p>}
          </div>
          <div className="sm:text-right shrink-0">
            <p className="text-3xl font-extrabold tracking-tight tabular-nums">{rupees(s.amountWithGst)}</p>
            <p className="mt-0.5 text-xs text-text-on-dark">{s.billingCycle}, including GST</p>
          </div>
        </div>

        {daysLeft != null && (
          <div className="relative mt-6">
            <div className="flex items-center justify-between gap-3 text-xs">
              <span className="font-bold">
                {daysLeft} day{daysLeft === 1 ? "" : "s"} left
              </span>
              <span className="text-text-on-dark">Ends on {formatDMY(s.endDate)}</span>
            </div>
            <div className="mt-2 h-1.5 rounded-full bg-white/15 overflow-hidden" aria-hidden>
              <div className="h-full rounded-full bg-highlight" style={{ width: `${percentLeft}%` }} />
            </div>
          </div>
        )}
        {s.status === "Pending" && (
          <p className="relative mt-5 flex items-center gap-2 text-[13px] font-semibold">
            <Clock className="w-4 h-4 text-highlight shrink-0" aria-hidden />
            This plan will start once your payment is confirmed.
          </p>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 md:divide-x divide-line">
        <section className="p-5 sm:px-6">
          <h5 className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <CalendarDays className="w-4 h-4 text-primary-text" aria-hidden />
            Billing Period
          </h5>
          <dl className="mt-2 divide-y divide-line">
            <DetailRow label="Billing Cycle">{s.billingCycle || "-"}</DetailRow>
            <DetailRow label="Start Date">{formatDMY(s.startDate) || "-"}</DetailRow>
            <DetailRow label="Expiry Date">{formatDMY(s.endDate) || "-"}</DetailRow>
            {!!s.bonusMonths && <DetailRow label="Bonus Months">{s.bonusMonths}</DetailRow>}
            <DetailRow label="Auto Renew">{s.autoRenew ? "Enabled" : "Disabled"}</DetailRow>
          </dl>
        </section>
        <section className="p-5 sm:px-6 border-t border-line md:border-t-0">
          <h5 className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <ReceiptText className="w-4 h-4 text-primary-text" aria-hidden />
            Price Details
          </h5>
          <dl className="mt-2 divide-y divide-line">
            <DetailRow label="Plan Amount">{rupees(s.amount)}</DetailRow>
            {!!s.discountAmount && <DetailRow label="Discount">- {rupees(s.discountAmount)}</DetailRow>}
            <DetailRow label={`GST (${Number(s.gstRate) || 0}%)`}>{rupees(s.gstAmount)}</DetailRow>
            <div className="flex items-center justify-between gap-4 pt-3 text-sm font-extrabold text-slate-900">
              <dt>Total with GST</dt>
              <dd className="tabular-nums">{rupees(s.amountWithGst)}</dd>
            </div>
          </dl>
        </section>
      </div>
    </article>
  );
};

const trialText = (current: ApiSubscriptionInfo | null, planName?: string) => {
  const plan = current?.planName || planName;
  const endsOn = current?.trialEndsAt ? formatDMY(current.trialEndsAt) : "";
  if (current?.isTrialExpired) {
    return `Your ${plan || "trial"} ended${endsOn ? ` on ${endsOn}` : ""}.`;
  }
  const days = current?.daysRemaining;
  const left = days != null ? ` (${days} day${days === 1 ? "" : "s"} left)` : "";
  return `${plan ? `Your organization is on the ${plan}` : "No paid subscription yet"}${endsOn ? ` until ${endsOn}${left}` : ""}.`;
};

const OrganizationSubscriptionSection: React.FC<{ organizationId: string; planName?: string }> = ({
  organizationId,
  planName,
}) => {
  const [subscriptions, setSubscriptions] = useState<OrganizationSubscriptionApiItem[] | null>(null);
  const [current, setCurrent] = useState<ApiSubscriptionInfo | null>(null);
  const [error, setError] = useState("");
  const [isChoosingPlan, setIsChoosingPlan] = useState(false);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let isCurrent = true;
    setSubscriptions(null);
    setError("");
    // The trial status is extra: without it the subscriptions are still shown
    const trialStatus = organizationSubscriptionApi.getCurrent(organizationId).catch((err) => {
      console.warn("Failed to load the trial status:", err);
      return null;
    });
    Promise.all([organizationSubscriptionApi.getOwnSubscriptions(organizationId), trialStatus])
      .then(([res, status]) => {
        if (!isCurrent) return;
        setSubscriptions(relevantSubscriptions(res.data ?? []));
        setCurrent(status?.data ?? null);
      })
      .catch((err) => {
        console.error("Failed to load the organization's subscription:", err);
        if (isCurrent) setError(getApiErrorMessage(err, "The subscription could not be loaded. Please try again later."));
      });
    return () => {
      isCurrent = false;
    };
  }, [organizationId, reload]);

  // The server refuses a new plan while one is running
  const isRunning = subscriptions?.some((s) => s.status === "Active" || s.status === "Expiring Soon");
  const isPending = subscriptions?.some((s) => s.status === "Pending");
  const showTrial = !isRunning && (subscriptions?.length === 0 || !!current?.trialEndsAt);
  const isReadOnly = current?.canPerformActions === false;

  return (
    <>
      <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-base sm:text-lg font-bold text-slate-900">Subscription</h3>
          <p className="text-xs text-slate-500 mt-0.5">Your organization's plan, billing period and amount.</p>
        </div>
        {subscriptions && !isRunning && (
          <button
            type="button"
            onClick={() => setIsChoosingPlan(true)}
            className="h-9 sm:h-10 px-4 sm:px-5 bg-primary hover:bg-ink text-white text-xs sm:text-[13px] font-bold rounded-xl cursor-pointer whitespace-nowrap self-start sm:self-auto"
          >
            {isPending ? "Change Plan" : "Choose a Plan"}
          </button>
        )}
      </div>
      {isChoosingPlan &&
        createPortal(
          <PlanSelection
            onClose={() => setIsChoosingPlan(false)}
            onChosen={() => {
              setIsChoosingPlan(false);
              setReload((n) => n + 1);
            }}
          />,
          document.body,
        )}
      {error || !subscriptions ? (
        <div className={MESSAGE_BOX_CLASS}>
          {error ? <p className="text-red-500">{error}</p> : <p className="text-slate-500">Loading subscription...</p>}
        </div>
      ) : (
        <>
          {(showTrial || isReadOnly) && (
            <div className={MESSAGE_BOX_CLASS}>
              {showTrial && <p className="font-semibold text-slate-800">{trialText(current, planName)}</p>}
              {isReadOnly && (
                <p className="font-semibold text-red-600">
                  You can view your data, but you cannot add or change anything until a paid plan is active.
                </p>
              )}
            </div>
          )}
          {subscriptions.map((s) => (
            <SubscriptionCard key={s.id} subscription={s} />
          ))}
        </>
      )}
    </>
  );
};

const PRIMARY_BUTTON_CLASS =
  "h-10 px-5 bg-primary hover:bg-ink text-white text-xs sm:text-[13px] font-bold rounded-xl transition-colors cursor-pointer inline-flex items-center justify-center gap-2 whitespace-nowrap w-full sm:w-auto disabled:opacity-50 disabled:cursor-not-allowed";

const PHOTO_BUTTON_CLASS =
  "h-9 px-3.5 rounded-xl border border-white/25 bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition-colors cursor-pointer inline-flex items-center gap-2";

const CARD_FOOTER_CLASS =
  "px-5 sm:px-6 py-4 border-t border-line flex flex-col sm:flex-row sm:items-center justify-between gap-4";

interface AccountFieldProps {
  label: string;
  icon: LucideIcon;
  value: string;
  onChange: (value: string) => void;
  type?: "text" | "email" | "tel" | "password";
  placeholder?: string;
  required?: boolean;
  autoComplete?: string;
}

/** A labelled input with a leading icon; a password also gets its show / hide button. */
const AccountField: React.FC<AccountFieldProps> = ({
  label,
  icon: Icon,
  value,
  onChange,
  type = "text",
  placeholder,
  required,
  autoComplete,
}) => {
  const id = useId();
  const [isShown, setIsShown] = useState(false);
  const isPassword = type === "password";

  return (
    <div>
      <label htmlFor={id} className="text-xs sm:text-[13px] font-medium text-slate-500 block mb-1.5">
        {label} {required && <span className="text-rose-500">*</span>}
      </label>
      <div className="relative">
        <Icon
          className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none"
          aria-hidden
        />
        <input
          id={id}
          type={isPassword && isShown ? "text" : type}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          autoComplete={autoComplete}
          className={`w-full h-11 pl-10 ${isPassword ? "pr-11" : "pr-4"} bg-white border border-slate-200 hover:border-slate-300 rounded-[4px] text-xs sm:text-[13px] font-medium text-slate-800 outline-none focus:border-primary focus:ring-4 focus:ring-primary/10 transition-all`}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setIsShown((shown) => !shown)}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors p-1.5 cursor-pointer"
            aria-label={`${isShown ? "Hide" : "Show"} ${label.toLowerCase()}`}
          >
            {isShown ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        )}
      </div>
    </div>
  );
};

/** One password rule, ticked once it is met. */
const PasswordRule: React.FC<{ isMet: boolean; children: React.ReactNode }> = ({ isMet, children }) => {
  const Icon = isMet ? CheckCircle2 : Circle;
  return (
    <li className={`relative flex items-center gap-1.5 ${isMet ? "font-semibold text-emerald-700" : "text-slate-500"}`}>
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden />
      {children}
      <span className="sr-only">{isMet ? "(done)" : "(not done)"}</span>
    </li>
  );
};

export const AccountSettingsPanel: React.FC = () => {
  const { currentUser, isAdmin, isSuperAdmin, isOrgSuperAdmin, showToast } = useAuth();
  const canManageSettings = Boolean(isAdmin || isSuperAdmin);

  const { data: accountRes, isFetching: isFetchingAccount } =
    useGetAccountProfileQuery(undefined, { skip: !canManageSettings });
  const [updateAccountProfile, { isLoading: isSavingAccount }] =
    useUpdateAccountProfileMutation();
  const [changeAccountPassword, { isLoading: isUpdatingPassword }] =
    useChangeAccountPasswordMutation();

  const [accountProfilePhoto, setAccountProfilePhoto] = useState<string | null>(
    null,
  );
  const [accountFullName, setAccountFullName] = useState(
    currentUser?.name || "",
  );
  const [accountEmail, setAccountEmail] = useState(
    currentUser?.email || "",
  );
  const [accountPhone, setAccountPhone] = useState("");

  useEffect(() => {
    const profile = accountRes?.data;
    if (!profile) return;
    setAccountFullName(profile.name || "");
    setAccountEmail(profile.email || "");
    setAccountPhone(profile.phone || "");
    setAccountProfilePhoto(profile.avatarUrl ?? null);
  }, [accountRes]);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const isPasswordLengthValid = newPassword.length >= 8 && newPassword.length <= 128;

  const handlePhotoSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // Lets the same file be picked again after it was removed
    e.target.value = "";
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setAccountProfilePhoto(reader.result as string);
    reader.readAsDataURL(file);
  };

  const handleSaveAccountProfile = async () => {
    if (!accountFullName.trim() || !accountEmail.trim()) {
      showToast(
        "error",
        "Validation Error",
        "Full name and email address are required.",
      );
      return;
    }
    try {
      const res = await updateAccountProfile({
        name: accountFullName.trim(),
        email: accountEmail.trim(),
        phone: accountPhone.trim() || undefined,
        avatarUrl: accountProfilePhoto || null,
      }).unwrap();
      if (res?.data) {
        setAccountFullName(res.data.name || accountFullName.trim());
        setAccountEmail(res.data.email || accountEmail.trim());
        setAccountPhone(res.data.phone || "");
        setAccountProfilePhoto(res.data.avatarUrl ?? null);
      }
      showToast(
        "success",
        "Account Saved",
        res?.message || "Account profile updated successfully.",
      );
    } catch (err: any) {
      showToast(
        "error",
        "Save Failed",
        getApiErrorMessage(err, "Failed to save account profile."),
      );
    }
  };

  const handlePasswordUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentPassword || !newPassword) {
      showToast(
        "error",
        "Validation Error",
        "Please enter your current and new password.",
      );
      return;
    }
    if (!isPasswordLengthValid) {
      showToast(
        "error",
        "Validation Error",
        "New password must be between 8 and 128 characters.",
      );
      return;
    }
    if (newPassword !== confirmPassword) {
      showToast(
        "error",
        "Password Mismatch",
        "New password and confirmation do not match.",
      );
      return;
    }

    try {
      const res = await changeAccountPassword({
        currentPassword,
        newPassword,
        confirmPassword,
      }).unwrap();
      showToast(
        "success",
        "Password Updated",
        res?.message ||
          "Your password has been changed and other sessions revoked.",
      );
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err: any) {
      showToast(
        "error",
        "Update Failed",
        getApiErrorMessage(
          err,
          "Failed to update password. Please check your credentials.",
        ),
      );
    }
  };

  return (
    <div className="space-y-6">
      {/* SECTION A: Profile Information */}
      <div>
        <h3 className="text-base sm:text-lg font-bold text-slate-900">Profile Information</h3>
        <p className="text-xs text-slate-500 mt-0.5">Your photo, name and contact details.</p>
      </div>

      <div className="rounded-md border border-line overflow-hidden bg-card">
        <div className="on-ink relative overflow-hidden bg-ink text-white p-5 sm:p-6">
          <PipelineLines />
          <div className="relative flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-5">
            <label className="relative w-20 h-20 shrink-0 cursor-pointer rounded-full focus-within:ring-4 focus-within:ring-white/30">
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="sr-only"
                aria-label="Profile photo"
                onChange={handlePhotoSelected}
              />
              <span className="w-full h-full rounded-full border-2 border-white/30 bg-white/10 text-2xl font-extrabold flex items-center justify-center overflow-hidden">
                {accountProfilePhoto ? (
                  <img src={accountProfilePhoto} alt="" className="w-full h-full object-cover" />
                ) : (
                  accountFullName
                    .split(" ")
                    .map((n) => n[0])
                    .slice(0, 2)
                    .join("")
                    .toUpperCase() || <User className="w-8 h-8" aria-hidden />
                )}
              </span>
              <span className="absolute bottom-0 right-0 w-7 h-7 rounded-full bg-highlight text-ink flex items-center justify-center">
                <Camera className="w-3.5 h-3.5" aria-hidden />
              </span>
            </label>

            <div className="min-w-0 flex-1">
              <h4 className="text-xl font-extrabold tracking-tight break-words">{accountFullName || "Your name"}</h4>
              {accountEmail && <p className="mt-0.5 text-[13px] text-text-on-dark break-all">{accountEmail}</p>}
              {currentUser?.organization?.name && (
                <p className="mt-0.5 text-xs text-text-on-dark break-words">{currentUser.organization.name}</p>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <label className={`relative focus-within:ring-4 focus-within:ring-white/30 ${PHOTO_BUTTON_CLASS}`}>
                <Upload className="w-4 h-4" aria-hidden />
                {accountProfilePhoto ? "Change Photo" : "Upload Photo"}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="sr-only"
                  onChange={handlePhotoSelected}
                />
              </label>
              {accountProfilePhoto && (
                <button type="button" onClick={() => setAccountProfilePhoto(null)} className={PHOTO_BUTTON_CLASS}>
                  <Trash2 className="w-4 h-4" aria-hidden />
                  Remove
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="p-5 sm:p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          <AccountField
            label="Full Name"
            icon={User}
            required
            value={accountFullName}
            onChange={setAccountFullName}
            placeholder="John Doe"
            autoComplete="name"
          />
          <AccountField
            label="Email Address"
            icon={Mail}
            type="email"
            required
            value={accountEmail}
            onChange={setAccountEmail}
            placeholder="user@yaacreations.com"
            autoComplete="email"
          />
          <AccountField
            label="Mobile Number"
            icon={Phone}
            type="tel"
            required
            value={accountPhone}
            onChange={setAccountPhone}
            placeholder="+91 98765 43210"
            autoComplete="tel"
          />
        </div>

        <div className={CARD_FOOTER_CLASS}>
          <p className="text-xs text-slate-500">A new photo is also saved with this button.</p>
          <button
            type="button"
            disabled={isSavingAccount || isFetchingAccount}
            onClick={() => void handleSaveAccountProfile()}
            className={PRIMARY_BUTTON_CLASS}
          >
            {isSavingAccount ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            {isSavingAccount ? "Saving..." : "Save Changes"}
          </button>
        </div>
      </div>

      {/* SECTION B: Login & Security */}
      <div className="pt-2">
        <h3 className="text-base sm:text-lg font-bold text-slate-900">Login &amp; Security</h3>
        <p className="text-xs text-slate-500 mt-0.5">Change the password you use to log in.</p>
      </div>

      <form
        noValidate
        onSubmit={handlePasswordUpdate}
        className="rounded-md border border-line overflow-hidden bg-card"
      >
        <div className="px-5 sm:px-6 pt-5 sm:pt-6 flex items-center gap-3">
          <span className="w-10 h-10 rounded-md bg-tint text-primary-text flex items-center justify-center shrink-0">
            <Key className="w-5 h-5" aria-hidden />
          </span>
          <div>
            <h4 className="text-sm font-bold text-slate-900">Change Password</h4>
            <p className="text-xs text-slate-500 mt-0.5">Your other devices will be logged out.</p>
          </div>
        </div>

        <div className="p-5 sm:p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          <AccountField
            label="Current Password"
            icon={Lock}
            type="password"
            value={currentPassword}
            onChange={setCurrentPassword}
            placeholder="Current password"
            autoComplete="current-password"
          />
          <AccountField
            label="New Password"
            icon={Lock}
            type="password"
            value={newPassword}
            onChange={setNewPassword}
            placeholder="New password"
            autoComplete="new-password"
          />
          <AccountField
            label="Confirm New Password"
            icon={Lock}
            type="password"
            value={confirmPassword}
            onChange={setConfirmPassword}
            placeholder="Repeat password"
            autoComplete="new-password"
          />
        </div>

        <div className={CARD_FOOTER_CLASS}>
          <ul className="flex flex-wrap gap-x-5 gap-y-2 text-xs">
            <PasswordRule isMet={isPasswordLengthValid}>8 to 128 characters</PasswordRule>
            <PasswordRule isMet={!!newPassword && newPassword === confirmPassword}>Both new passwords match</PasswordRule>
          </ul>
          <button
            type="submit"
            disabled={isUpdatingPassword || !currentPassword || !newPassword}
            className={PRIMARY_BUTTON_CLASS}
          >
            {isUpdatingPassword ? <Loader2 className="w-4 h-4 animate-spin" /> : <Key className="w-4 h-4" />}
            {isUpdatingPassword ? "Updating..." : "Update Password"}
          </button>
        </div>
      </form>

      {/* SECTION C: the organization's own subscription; only its administrator can read it */}
      {isOrgSuperAdmin && currentUser?.organizationId && (
        <OrganizationSubscriptionSection
          organizationId={currentUser.organizationId}
          planName={currentUser.moduleAccess?.planName}
        />
      )}
    </div>
  );
};
