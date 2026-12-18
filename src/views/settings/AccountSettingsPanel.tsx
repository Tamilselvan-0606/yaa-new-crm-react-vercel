import React, { useEffect, useState } from "react";
import { Eye, EyeOff, Key, Loader2, Save, Trash2, Upload } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import {
  useChangeAccountPasswordMutation,
  useGetAccountProfileQuery,
  useUpdateAccountProfileMutation,
} from "../../api/platform/accountSettingsApi";
import { getApiErrorMessage } from "../../utils/formValidation";

export const AccountSettingsPanel: React.FC = () => {
  const { currentUser, isAdmin, isSuperAdmin, showToast } = useAuth();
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
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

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
    if (newPassword.length < 8 || newPassword.length > 128) {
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-base sm:text-lg font-bold text-slate-900">
            Profile Information
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Personal identity, corporate employee credentials, and contact
            touchpoints.
          </p>
        </div>
        <button
          type="button"
          disabled={isSavingAccount || isFetchingAccount}
          onClick={() => void handleSaveAccountProfile()}
          className="h-9 sm:h-10 px-4 sm:px-5 bg-[#33077C] hover:bg-[#432eb5] text-white text-xs sm:text-[13px] font-bold rounded-xl shadow-md hover:shadow-lg transition-all active:scale-[0.98] inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-auto disabled:opacity-50"
        >
          {isSavingAccount ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Save className="w-4 h-4" />
          )}
          <span>{isSavingAccount ? "Saving..." : "Save Changes"}</span>
        </button>
      </div>

      <div className="bg-white rounded-[4px] border border-slate-200/90 p-5 sm:p-6 shadow-2xs space-y-5">
        {/* Profile Photo Row */}
        <div className="pb-4 border-b border-slate-100 max-w-sm">
          <label className="text-xs sm:text-[13px] font-medium text-slate-500 block mb-1.5">
            Profile Photo <span className="text-rose-500 font-bold">*</span>
          </label>
          <div className="flex items-center gap-3">
            <label className="relative group shrink-0 cursor-pointer">
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    const reader = new FileReader();
                    reader.onload = () =>
                      setAccountProfilePhoto(reader.result as string);
                    reader.readAsDataURL(file);
                  }
                }}
              />
              <div
                className={`w-16 h-16 rounded-full bg-[#33077C] text-white font-bold text-lg ${!accountProfilePhoto ? "border-2 border-[#33077C]" : "border-2 border-[#33077C]"} flex items-center justify-center overflow-hidden shrink-0 shadow-2xs transition-all`}
              >
                {accountProfilePhoto ? (
                  <img
                    src={accountProfilePhoto}
                    alt="Profile"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span>
                    {accountFullName
                      .split(" ")
                      .map((n) => n[0])
                      .slice(0, 2)
                      .join("")
                      .toUpperCase()}
                  </span>
                )}
              </div>
            </label>

            <label className="flex-1 h-11 px-4 bg-white hover:bg-slate-50 text-slate-700 font-semibold rounded-[4px] text-xs sm:text-[13px] border border-slate-200 hover:border-slate-300 transition-all cursor-pointer flex items-center justify-center gap-2 shadow-2xs">
              <Upload className="w-4 h-4 text-[#33077C]" />
              <span>{accountProfilePhoto ? "Change" : "Upload Photo"}</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    const reader = new FileReader();
                    reader.onload = () =>
                      setAccountProfilePhoto(reader.result as string);
                    reader.readAsDataURL(file);
                  }
                }}
              />
            </label>

            {accountProfilePhoto && (
              <button
                type="button"
                onClick={() => setAccountProfilePhoto(null)}
                title="Remove photo"
                className="h-11 px-3 text-rose-500 hover:text-rose-600 hover:bg-rose-50 border border-rose-100 rounded-[4px] text-xs font-semibold transition-all cursor-pointer flex items-center justify-center shrink-0"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Profile Fields Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-5 gap-y-5 pt-1">
          <div>
            <label className="text-xs sm:text-[13px] font-medium text-slate-500 block mb-1.5">
              Full Name <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              value={accountFullName}
              onChange={(e) => setAccountFullName(e.target.value)}
              placeholder="John Doe"
              className="w-full h-11 px-4 bg-white border border-slate-200 hover:border-slate-300 rounded-[4px] text-xs sm:text-[13px] font-medium text-slate-800 outline-none focus:border-[#4309A2] focus:ring-4 focus:ring-[#4309A2]/10 transition-all"
            />
          </div>

          <div>
            <label className="text-xs sm:text-[13px] font-medium text-slate-500 block mb-1.5">
              Email Address <span className="text-rose-500">*</span>
            </label>
            <input
              type="email"
              value={accountEmail}
              onChange={(e) => setAccountEmail(e.target.value)}
              placeholder="user@yaacreations.com"
              className="w-full h-11 px-4 bg-white border border-slate-200 hover:border-slate-300 rounded-[4px] text-xs sm:text-[13px] font-medium text-slate-800 outline-none focus:border-[#4309A2] focus:ring-4 focus:ring-[#4309A2]/10 transition-all"
            />
          </div>

          <div>
            <label className="text-xs sm:text-[13px] font-medium text-slate-500 block mb-1.5">
              Mobile Number <span className="text-rose-500">*</span>
            </label>
            <input
              type="tel"
              value={accountPhone}
              onChange={(e) => setAccountPhone(e.target.value)}
              placeholder="+91 98765 43210"
              className="w-full h-11 px-4 bg-white border border-slate-200 hover:border-slate-300 rounded-[4px] text-xs sm:text-[13px] font-medium text-slate-800 outline-none focus:border-[#4309A2] focus:ring-4 focus:ring-[#4309A2]/10 transition-all"
            />
          </div>
        </div>
      </div>

      {/* SECTION B: Login & Security */}
      <div className="pt-2">
        <h3 className="text-base sm:text-lg font-bold text-slate-900">
          Login &amp; Security
        </h3>
        <p className="text-xs text-slate-500 mt-0.5">
          Change your login password and manage account security.
        </p>
      </div>

      <div className="bg-white rounded-[4px] border border-slate-200/90 p-5 sm:p-6 shadow-2xs space-y-5">
        {/* Change Password Sub-form */}
        <form noValidate onSubmit={handlePasswordUpdate} className="space-y-4">
          <div className="flex items-center justify-between pb-1">
            <span className="text-xs sm:text-[13px] font-semibold text-slate-800">
              Change Password
            </span>
            <span className="text-xs text-slate-400">
              Requires minimum 8 characters
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-5 gap-y-4">
            <div>
              <label className="text-xs sm:text-[13px] font-medium text-slate-500 block mb-1.5">
                Current Password
              </label>
              <div className="relative">
                <input
                  type={showCurrentPassword ? "text" : "password"}
                  placeholder="••••••••"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full h-11 pl-4 pr-10 bg-white border border-slate-200 hover:border-slate-300 rounded-[4px] text-xs sm:text-[13px] font-medium text-slate-800 outline-none focus:border-[#4309A2] focus:ring-4 focus:ring-[#4309A2]/10 transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors p-1"
                  aria-label={
                    showCurrentPassword
                      ? "Hide current password"
                      : "Show current password"
                  }
                >
                  {showCurrentPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <div>
              <label className="text-xs sm:text-[13px] font-medium text-slate-500 block mb-1.5">
                New Password
              </label>
              <div className="relative">
                <input
                  type={showNewPassword ? "text" : "password"}
                  placeholder="••••••••"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full h-11 pl-4 pr-10 bg-white border border-slate-200 hover:border-slate-300 rounded-[4px] text-xs sm:text-[13px] font-medium text-slate-800 outline-none focus:border-[#4309A2] focus:ring-4 focus:ring-[#4309A2]/10 transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPassword(!showNewPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors p-1"
                  aria-label={
                    showNewPassword ? "Hide new password" : "Show new password"
                  }
                >
                  {showNewPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <div>
              <label className="text-xs sm:text-[13px] font-medium text-slate-500 block mb-1.5">
                Confirm New Password
              </label>
              <div className="relative">
                <input
                  type={showConfirmPassword ? "text" : "password"}
                  placeholder="••••••••"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full h-11 pl-4 pr-10 bg-white border border-slate-200 hover:border-slate-300 rounded-[4px] text-xs sm:text-[13px] font-medium text-slate-800 outline-none focus:border-[#4309A2] focus:ring-4 focus:ring-[#4309A2]/10 transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors p-1"
                  aria-label={
                    showConfirmPassword
                      ? "Hide confirm password"
                      : "Show confirm password"
                  }
                >
                  {showConfirmPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>
          </div>

          <div className="flex justify-end pt-1">
            <button
              type="submit"
              disabled={isUpdatingPassword || !currentPassword || !newPassword}
              className="h-10 px-5 bg-[#33077C] hover:bg-[#432eb5] disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs sm:text-[13px] font-bold rounded-[4px] shadow-sm transition-all cursor-pointer flex items-center gap-2 uppercase tracking-wider"
            >
              {isUpdatingPassword ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Updating...</span>
                </>
              ) : (
                <>
                  <Key className="w-4 h-4" />
                  <span>Update Password</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
