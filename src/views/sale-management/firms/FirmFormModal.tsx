import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  BadgeCheck,
  Check,
  ImagePlus,
  Info,
  PenTool,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import {
  gstinApi,
  GstinDetails,
  GstinLookupError,
  isValidGstinFormat,
  normalizeGstin,
  streetAddressFromGstin,
  toGstinLookupError,
} from '../../../api/commerce/gstinApi';
import { Modal } from '../../../components/common/Modal';
import { Button } from '../../../components/common/Button';
import { CustomSelect } from '../../../components/common/CustomSelect';
import { ReadOnlyField } from '../../../components/common/FormField';
import { FirmItem } from '../../../api/commerce/firmApi';
import { toast } from '../../../utils/toast';

export interface FirmFormValues {
  // Core backend fields
  subOrganizationId: string;
  branchId: string;
  name: string;
  code: string;
  mobileNumber: string;
  status: 'Active' | 'Inactive' | 'Suspended';
  // Reference Add Firm business profile fields
  gstin: string;
  email: string;
  logoUrl: string;
  signatureUrl: string;
  businessAddress: string;
  pincode: string;
  state: string;
  businessDescription: string;
  businessType: string;
  businessCategory: string;
}

export interface FirmProfileMeta {
  gstin?: string;
  email?: string;
  logoUrl?: string;
  signatureUrl?: string;
  businessAddress?: string;
  pincode?: string;
  state?: string;
  businessDescription?: string;
  businessType?: string;
  businessCategory?: string;
}

const INDIAN_STATES = [
  'Andaman and Nicobar Islands',
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chandigarh',
  'Chhattisgarh',
  'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jammu and Kashmir',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Ladakh',
  'Lakshadweep',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Puducherry',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
];

const GST_STATE_CODE_MAP: Record<string, string> = {
  '01': 'Jammu and Kashmir',
  '02': 'Himachal Pradesh',
  '03': 'Punjab',
  '04': 'Chandigarh',
  '05': 'Uttarakhand',
  '06': 'Haryana',
  '07': 'Delhi',
  '08': 'Rajasthan',
  '09': 'Uttar Pradesh',
  '10': 'Bihar',
  '11': 'Sikkim',
  '12': 'Arunachal Pradesh',
  '13': 'Nagaland',
  '14': 'Manipur',
  '15': 'Mizoram',
  '16': 'Tripura',
  '17': 'Meghalaya',
  '18': 'Assam',
  '19': 'West Bengal',
  '20': 'Jharkhand',
  '21': 'Odisha',
  '22': 'Chhattisgarh',
  '23': 'Madhya Pradesh',
  '24': 'Gujarat',
  '26': 'Dadra and Nagar Haveli and Daman and Diu',
  '27': 'Maharashtra',
  '29': 'Karnataka',
  '30': 'Goa',
  '31': 'Lakshadweep',
  '32': 'Kerala',
  '33': 'Tamil Nadu',
  '34': 'Puducherry',
  '35': 'Andaman and Nicobar Islands',
  '36': 'Telangana',
  '37': 'Andhra Pradesh',
  '38': 'Ladakh',
};

const BUSINESS_TYPE_OPTIONS = [
  { label: 'None', value: '' },
  { label: 'Retail', value: 'Retail' },
  { label: 'Wholesale', value: 'Wholesale' },
  { label: 'Distributor', value: 'Distributor' },
  { label: 'Manufacturer', value: 'Manufacturer' },
  { label: 'Service', value: 'Service' },
  { label: 'Trader', value: 'Trader' },
  { label: 'Other', value: 'Other' },
];

const STATE_OPTIONS = [
  { label: 'None', value: '' },
  ...INDIAN_STATES.map((s) => ({ label: s, value: s })),
];

const MAX_IMAGE_BYTES = 2 * 1024 * 1024; // 2MB

type GstCheck =
  | { phase: 'idle' }
  | { phase: 'loading' }
  | { phase: 'verified'; details: GstinDetails }
  | { phase: 'error'; gstin: string; error: GstinLookupError };

/** Matches the taxpayer's state to the State dropdown (by name, then by the GST state code). */
const resolveStateOption = (details: GstinDetails): string => {
  const byName = INDIAN_STATES.find(
    (s) => s.toLowerCase() === String(details.state || '').trim().toLowerCase(),
  );
  if (byName) return byName;
  return (details.stateCode && GST_STATE_CODE_MAP[details.stateCode]) || '';
};

/** "2025-11-17" -> "17/11/2025". */
const formatIsoDate = (iso?: string | null): string => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || '');
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso || '';
};

interface FirmFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  editingFirm: FirmItem | null;
  formData: FirmFormValues;
  formErrors: Record<string, string>;
  onUpdateField: (field: keyof FirmFormValues, value: string) => void;
  onSubmit: (e: React.FormEvent) => void;
  submitting: boolean;
  fetchingDetails: boolean;
  branches: Array<{
    id: string;
    name: string;
    code?: string;
    subOrganizationId?: string;
  }>;
  subOrgs: Array<{ id: string; name: string; code?: string }>;
  defaultOrgName: string;
}

const INPUT_CLS =
  'w-full h-10 px-3 rounded-lg border border-slate-200 bg-white text-[13px] font-medium text-slate-900 placeholder:text-slate-400 hover:border-slate-300 focus:outline-none focus:border-primary focus:ring-3 focus:ring-primary/10 transition-all';

/**
 * Add / Edit Firm modal aligned with the reference layout and YAA ERP purple theme.
 */
export const FirmFormModal: React.FC<FirmFormModalProps> = ({
  isOpen,
  onClose,
  editingFirm,
  formData,
  formErrors,
  onUpdateField,
  onSubmit,
  submitting,
  fetchingDetails,
  branches,
  subOrgs,
  defaultOrgName,
}) => {
  const [activeTab, setActiveTab] = useState<'business' | 'organization'>('business');
  const logoInputRef = useRef<HTMLInputElement>(null);
  const signatureInputRef = useRef<HTMLInputElement>(null);

  // GSTIN verification (GET /commerce/gstin/{gstin}) that auto-fills the business details.
  const [gstCheck, setGstCheck] = useState<GstCheck>({ phase: 'idle' });
  const gstRequestRef = useRef(0);

  // A fresh form / another firm starts with no verification result.
  useEffect(() => {
    gstRequestRef.current += 1;
    setGstCheck({ phase: 'idle' });
  }, [isOpen, editingFirm?.id]);

  const verifyGstin = async (rawGstin: string, refresh = false) => {
    const gstin = normalizeGstin(rawGstin);
    if (!isValidGstinFormat(gstin)) return;
    const requestId = ++gstRequestRef.current;
    setGstCheck({ phase: 'loading' });
    try {
      const details = await gstinApi.lookup(gstin, refresh);
      if (requestId !== gstRequestRef.current) return; // the GSTIN was edited meanwhile
      setGstCheck({ phase: 'verified', details });

      // Fill the details held by the GST records. Firm name is only filled when still empty.
      onUpdateField('gstin', details.gstin || gstin);
      if (!formData.name.trim()) {
        const name = details.tradeName || details.legalName || details.displayName;
        if (name) onUpdateField('name', name);
      }
      const street = streetAddressFromGstin(details);
      if (street) onUpdateField('businessAddress', street);
      const state = resolveStateOption(details);
      if (state) onUpdateField('state', state);
      if (details.pincode) onUpdateField('pincode', details.pincode);
      if (!details.isActive) {
        toast.warning(`This GSTIN is ${details.status || 'not active'} in the GST records.`);
      }
    } catch (err) {
      if (requestId !== gstRequestRef.current) return;
      setGstCheck({ phase: 'error', gstin, error: toGstinLookupError(err) });
    }
  };

  const handleGstinChange = (value: string) => {
    const next = normalizeGstin(value).slice(0, 15);
    onUpdateField('gstin', next);
    // Any edit invalidates the previous result; a complete GSTIN is verified straight away.
    gstRequestRef.current += 1;
    setGstCheck({ phase: 'idle' });
    if (next.length === 15 && isValidGstinFormat(next)) {
      void verifyGstin(next);
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    if (gstCheck.phase === 'loading') {
      e.preventDefault();
      toast.info('Verifying the GST number, please wait a moment.');
      return;
    }
    if (
      gstCheck.phase === 'error' &&
      gstCheck.error.isInvalid &&
      gstCheck.gstin === normalizeGstin(formData.gstin)
    ) {
      e.preventDefault();
      toast.error(gstCheck.error.message);
      return;
    }
    onSubmit(e);
  };

  const handleImageUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
    field: 'logoUrl' | 'signatureUrl',
    label: string,
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error(`Please select a valid image file for ${label}.`);
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      toast.error(`${label} image must be 2 MB or smaller.`);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUpdateField(field, reader.result);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={editingFirm ? 'Edit Firm' : 'Add Firm'}
      subtitle={
        editingFirm
          ? 'Update firm profile, business details, and assignment'
          : 'Configure business profile, tax info, address, and signature'
      }
      maxWidth="4xl"
      headerGradient={true}
      showBackIcon={true}
      hideCloseButton={true}
      onBack={onClose}
    >
      <form
        noValidate
        onSubmit={handleFormSubmit}
        className="space-y-5 p-1 sm:p-2 animate-in fade-in duration-150 font-sans"
      >
        {fetchingDetails && (
          <div className="flex items-center gap-2 p-3 bg-purple-50 text-primary-text text-xs font-medium rounded-xl border border-purple-100">
            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
            Loading latest firm details from server...
          </div>
        )}

        {/* Unified 3-fields-per-row Grid matching Add New Branch */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* 1. Firm Logo */}
          <div>
            <label className="text-xs sm:text-[13px] font-medium text-slate-500 block mb-1.5">
              Firm Logo
            </label>
            <div className="flex items-center gap-2.5">
              <input
                ref={logoInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => handleImageUpload(e, 'logoUrl', 'Firm Logo')}
              />
              <div
                className={`w-11 h-11 rounded-full bg-slate-100 ${!formData.logoUrl ? 'border border-dashed border-slate-300' : 'border-2 border-primary'} flex items-center justify-center overflow-hidden shrink-0 shadow-2xs`}
              >
                {formData.logoUrl ? (
                  <img
                    src={formData.logoUrl}
                    alt="Firm Logo"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <ImagePlus className="w-5 h-5 text-slate-400" />
                )}
              </div>
              <button
                type="button"
                onClick={() => logoInputRef.current?.click()}
                className="flex-1 h-11 px-3 bg-white hover:bg-slate-50 text-slate-700 font-semibold rounded-xl text-xs sm:text-[13px] border border-slate-200 hover:border-slate-300 transition-all cursor-pointer flex items-center justify-center gap-2 shadow-2xs"
              >
                <ImagePlus className="w-3.5 h-3.5 text-primary-text" />
                <span>{formData.logoUrl ? 'Change' : 'Upload Logo'}</span>
              </button>
              {formData.logoUrl && (
                <button
                  type="button"
                  onClick={() => onUpdateField('logoUrl', '')}
                  title="Remove logo"
                  className="h-11 px-2.5 text-rose-500 hover:text-rose-600 hover:bg-rose-50 border border-rose-100 rounded-xl text-xs font-semibold transition-all cursor-pointer flex items-center justify-center shrink-0"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {/* 2. Sub-Organization */}
          <div>
            <label className="text-xs sm:text-[13px] font-medium text-slate-500 block mb-1.5">
              Select Sub-Organization
            </label>
            {editingFirm ? (
              <ReadOnlyField
                label=""
                value={(() => {
                  if (!formData.subOrganizationId) return defaultOrgName || 'Main Organization';
                  if (formData.subOrganizationId === '__PARENT_ORG__') {
                    return defaultOrgName
                      ? `${defaultOrgName} (Main Organization)`
                      : 'Main Organization';
                  }
                  const found = subOrgs.find((s) => s.id === formData.subOrganizationId);
                  return found
                    ? `${found.name}${found.code ? ` (${found.code})` : ''}`
                    : editingFirm.subOrganizationName || 'Main Organization';
                })()}
                placeholder="Sub-Organization"
              />
            ) : (
              <CustomSelect
                value={formData.subOrganizationId}
                onChange={(val) => {
                  onUpdateField('subOrganizationId', val);
                  const matchedBranches = branches.filter((b) =>
                    val === '__PARENT_ORG__'
                      ? !b.subOrganizationId
                      : b.subOrganizationId === val,
                  );
                  onUpdateField(
                    'branchId',
                    matchedBranches.length > 0 ? matchedBranches[0].id : '',
                  );
                }}
                options={(() => {
                  const parentOrgLabel = defaultOrgName
                    ? `${defaultOrgName} (Main Organization)`
                    : 'Main Organization';
                  const list: { value: string; label: string }[] = [];
                  if (defaultOrgName) {
                    list.push({ value: '__PARENT_ORG__', label: parentOrgLabel });
                  }
                  subOrgs.forEach((sub) => {
                    list.push({
                      value: sub.id,
                      label: `${sub.name}${sub.code ? ` (${sub.code})` : ''}`,
                    });
                  });
                  return list;
                })()}
                placeholder="Select Sub-Organization"
                optionVariant="strong"
                activeColor="brand"
              />
            )}
          </div>

          {/* 3. Branch */}
          <div>
            <label className="text-xs sm:text-[13px] font-medium text-slate-500 block mb-1.5">
              Branch
            </label>
            {editingFirm ? (
              <ReadOnlyField
                label=""
                value={(() => {
                  const found = branches.find((b) => b.id === formData.branchId);
                  return found
                    ? `${found.name}${found.code ? ` (${found.code})` : ''}`
                    : editingFirm.branchName || 'All Branches';
                })()}
                placeholder="Branch"
              />
            ) : (
              <CustomSelect
                value={formData.branchId}
                onChange={(val) => onUpdateField('branchId', val)}
                options={(() => {
                  if (!formData.subOrganizationId) return [];
                  const filtered = branches.filter((b) =>
                    formData.subOrganizationId === '__PARENT_ORG__'
                      ? !b.subOrganizationId
                      : b.subOrganizationId === formData.subOrganizationId,
                  );
                  return filtered.map((b) => ({
                    value: b.id,
                    label: `${b.name}${b.code ? ` (${b.code})` : ''}`,
                  }));
                })()}
                placeholder={
                  !formData.subOrganizationId
                    ? 'Select Sub-Organization first'
                    : branches.filter((b) =>
                        formData.subOrganizationId === '__PARENT_ORG__'
                          ? !b.subOrganizationId
                          : b.subOrganizationId === formData.subOrganizationId,
                      ).length === 0
                    ? 'No branches in this sub-organization'
                    : 'Select Branch'
                }
                optionVariant="strong"
                activeColor="brand"
              />
            )}
          </div>

          {/* 4. Firm Name */}
          <div>
            <label className="text-xs sm:text-[13px] font-medium text-slate-500 block mb-1.5">
              Firm Name <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              value={formData.name}
              onChange={(e) => onUpdateField('name', e.target.value)}
              placeholder="Enter firm name"
              className={`w-full h-11 px-3.5 bg-white border ${formErrors.name ? 'border-rose-400 focus:ring-2 focus:ring-rose-500/15' : 'border-slate-200 hover:border-slate-300 focus:border-primary focus:ring-2 focus:ring-primary/15'} rounded-xl text-xs sm:text-[13px] text-slate-800 placeholder:text-slate-400 focus:outline-none transition-all`}
            />
            {formErrors.name && (
              <p className="text-[11px] font-medium text-rose-500 mt-1">{formErrors.name}</p>
            )}
          </div>

          {/* 5. Firm Code */}
          <ReadOnlyField
            label="Firm Code"
            value={formData.code}
            placeholder="Auto-generated"
          />

          {/* 6. Mobile Number */}
          <div>
            <label className="text-xs sm:text-[13px] font-medium text-slate-500 block mb-1.5">
              Mobile Number <span className="text-rose-500">*</span>
            </label>
            <input
              type="tel"
              value={formData.mobileNumber}
              onChange={(e) => onUpdateField('mobileNumber', e.target.value)}
              placeholder="e.g. 9876543210"
              className={`w-full h-11 px-3.5 bg-white border ${formErrors.mobileNumber ? 'border-rose-400 focus:ring-2 focus:ring-rose-500/15' : 'border-slate-200 hover:border-slate-300 focus:border-primary focus:ring-2 focus:ring-primary/15'} rounded-xl text-xs sm:text-[13px] text-slate-800 placeholder:text-slate-400 focus:outline-none transition-all`}
            />
            {formErrors.mobileNumber && (
              <p className="text-[11px] font-medium text-rose-500 mt-1">{formErrors.mobileNumber}</p>
            )}
          </div>

          {/* 7. GST Number */}
          <div>
            <label className="text-xs sm:text-[13px] font-medium text-slate-500 block mb-1.5">
              GST Number
            </label>
            <div className="relative">
              <input
                type="text"
                value={formData.gstin}
                maxLength={15}
                onChange={(e) => handleGstinChange(e.target.value)}
                placeholder="E.G. 33AAAAA0000A1Z5"
                className={`w-full h-11 pl-3.5 pr-[88px] bg-white border ${formErrors.gstin || (gstCheck.phase === 'error' && gstCheck.error.isInvalid) ? 'border-rose-400 focus:ring-2 focus:ring-rose-500/15' : gstCheck.phase === 'verified' ? 'border-emerald-400 focus:ring-2 focus:ring-emerald-500/15' : 'border-slate-200 hover:border-slate-300 focus:border-primary focus:ring-2 focus:ring-primary/15'} rounded-xl text-xs sm:text-[13px] text-slate-800 placeholder:text-slate-400 focus:outline-none transition-all uppercase`}
              />
              <button
                type="button"
                onClick={() => void verifyGstin(formData.gstin, gstCheck.phase === 'verified')}
                disabled={gstCheck.phase === 'loading' || !isValidGstinFormat(formData.gstin)}
                title="Verify GSTIN and auto-fill the business details"
                className="absolute right-1.5 top-1/2 -translate-y-1/2 h-8 px-3 rounded-lg text-[12px] font-semibold text-primary-text bg-purple-50 hover:bg-purple-100 border border-purple-100 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1.5"
              >
                {gstCheck.phase === 'loading' ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <BadgeCheck className="w-3.5 h-3.5" />
                )}
                <span>{gstCheck.phase === 'loading' ? 'Checking' : 'Verify'}</span>
              </button>
            </div>
            {formErrors.gstin && (
              <p className="text-[11px] font-medium text-rose-500 mt-1">{formErrors.gstin}</p>
            )}
            {gstCheck.phase === 'verified' && (
              <p
                className={`text-[11px] font-semibold mt-1 flex items-center gap-1 ${gstCheck.details.isActive ? 'text-emerald-600' : 'text-amber-600'}`}
              >
                {gstCheck.details.isActive ? (
                  <BadgeCheck className="w-3.5 h-3.5" />
                ) : (
                  <AlertTriangle className="w-3.5 h-3.5" />
                )}
                {gstCheck.details.isActive
                  ? 'GSTIN verified. Details filled from GST records.'
                  : `GSTIN found, but its status is ${gstCheck.details.status || 'not active'}.`}
              </p>
            )}
            {gstCheck.phase === 'error' && (
              <p
                className={`text-[11px] font-medium mt-1 flex items-start gap-1 ${gstCheck.error.isInvalid ? 'text-rose-500' : 'text-amber-600'}`}
              >
                <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-px" />
                <span>{gstCheck.error.message}</span>
              </p>
            )}
          </div>

          {/* 8. Status */}
          <div>
            <label className="text-xs sm:text-[13px] font-medium text-slate-500 block mb-1.5">
              Status <span className="text-rose-500">*</span>
            </label>
            <CustomSelect
              value={formData.status}
              onChange={(val) => onUpdateField('status', val)}
              options={[
                { label: 'Active', value: 'Active' },
                { label: 'Inactive', value: 'Inactive' },
                { label: 'Suspended', value: 'Suspended' },
              ]}
              placeholder="Select Status"
              optionVariant="strong"
              activeColor="brand"
            />
          </div>

          {/* 9. Email (optional) */}
          <div>
            <label className="text-xs sm:text-[13px] font-medium text-slate-500 block mb-1.5">
              Email
            </label>
            <input
              type="email"
              value={formData.email}
              onChange={(e) => onUpdateField('email', e.target.value)}
              placeholder="e.g. accounts@yourfirm.com"
              className={`w-full h-11 px-3.5 bg-white border ${formErrors.email ? 'border-rose-400 focus:ring-2 focus:ring-rose-500/15' : 'border-slate-200 hover:border-slate-300 focus:border-primary focus:ring-2 focus:ring-primary/15'} rounded-xl text-xs sm:text-[13px] text-slate-800 placeholder:text-slate-400 focus:outline-none transition-all`}
            />
            {formErrors.email && (
              <p className="text-[11px] font-medium text-rose-500 mt-1">{formErrors.email}</p>
            )}
          </div>

          {/* 10. Authorized Signature (optional, printed above "Authorized Signatory" on bills) */}
          <div className="md:col-span-3">
            <label className="text-xs sm:text-[13px] font-medium text-slate-500 block mb-1.5">
              Authorized Signature
            </label>
            <div className="flex items-center gap-2.5 md:max-w-[calc((100%-2rem)/3)]">
              <input
                ref={signatureInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => handleImageUpload(e, 'signatureUrl', 'Signature')}
              />
              <div
                className={`w-20 h-11 rounded-lg bg-white ${!formData.signatureUrl ? 'border border-dashed border-slate-300' : 'border border-slate-200'} flex items-center justify-center overflow-hidden shrink-0 shadow-2xs`}
              >
                {formData.signatureUrl ? (
                  <img
                    src={formData.signatureUrl}
                    alt="Authorized Signature"
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <PenTool className="w-5 h-5 text-slate-400" />
                )}
              </div>
              <button
                type="button"
                onClick={() => signatureInputRef.current?.click()}
                className="flex-1 h-11 px-3 bg-white hover:bg-slate-50 text-slate-700 font-semibold rounded-xl text-xs sm:text-[13px] border border-slate-200 hover:border-slate-300 transition-all cursor-pointer flex items-center justify-center gap-2 shadow-2xs"
              >
                <PenTool className="w-3.5 h-3.5 text-primary-text" />
                <span>{formData.signatureUrl ? 'Change' : 'Upload Signature'}</span>
              </button>
              {formData.signatureUrl && (
                <button
                  type="button"
                  onClick={() => onUpdateField('signatureUrl', '')}
                  title="Remove signature"
                  className="h-11 px-2.5 text-rose-500 hover:text-rose-600 hover:bg-rose-50 border border-rose-100 rounded-xl text-xs font-semibold transition-all cursor-pointer flex items-center justify-center shrink-0"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
            <p className="text-[11px] text-slate-400 mt-1">
              PNG, JPG or WebP up to 2 MB. A transparent PNG on a plain background looks best on bills.
            </p>
          </div>

          {/* 11. Address (Full Width) */}
          <div className="md:col-span-3">
            <label className="text-xs sm:text-[13px] font-medium text-slate-500 block mb-1.5">
              Address
            </label>
            <textarea
              rows={3}
              value={formData.businessAddress}
              onChange={(e) => onUpdateField('businessAddress', e.target.value)}
              placeholder="Enter complete address"
              className="w-full p-3.5 bg-white border border-slate-200 hover:border-slate-300 focus:border-primary focus:ring-2 focus:ring-primary/15 rounded-xl text-xs sm:text-[13px] text-slate-800 placeholder:text-slate-400 focus:outline-none transition-all resize-none"
            />
            {(formData.state || formData.pincode) && (
              <p className="text-[11px] text-slate-500 mt-1">
                {[formData.state, formData.pincode].filter(Boolean).join(' — ')}
              </p>
            )}
          </div>

          {/* 10. GST record details (shown after a successful verification) */}
          {gstCheck.phase === 'verified' && (
            <div className="md:col-span-3 rounded-xl border border-emerald-200 bg-emerald-50/60 p-3.5">
              <div className="flex items-center gap-1.5 text-[12px] font-bold text-emerald-700 mb-2">
                <BadgeCheck className="w-4 h-4" />
                GST registration details
              </div>
              <dl className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-x-4 gap-y-2 text-[12px]">
                {[
                  ['Legal name', gstCheck.details.legalName],
                  ['Trade name', gstCheck.details.tradeName],
                  ['Status', gstCheck.details.status],
                  ['Constitution', gstCheck.details.constitution],
                  ['Taxpayer type', gstCheck.details.taxpayerType],
                  ['Registered on', formatIsoDate(gstCheck.details.registrationDate)],
                  ['PAN', gstCheck.details.pan],
                  ['District', gstCheck.details.district],
                  [
                    'Nature of business',
                    (gstCheck.details.natureOfBusiness || []).join(', '),
                  ],
                ]
                  .filter(([, value]) => Boolean(value))
                  .map(([label, value]) => (
                    <div key={label} className="min-w-0">
                      <dt className="text-slate-500">{label}</dt>
                      <dd className="font-semibold text-slate-800 break-words">{value}</dd>
                    </div>
                  ))}
              </dl>
            </div>
          )}
        </div>

        {/* Footer Buttons */}
        <div className="pt-4 flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 sm:gap-3 border-t border-slate-100">
          <Button
            type="button"
            variant="secondary"
            size="md"
            icon={<X className="w-4 h-4 text-slate-500" />}
            onClick={onClose}
            className="w-full sm:w-auto justify-center"
          >
            Cancel
          </Button>
          <Button
            type="submit"
            variant="primary"
            size="md"
            disabled={submitting}
            icon={<Check className="w-4 h-4 stroke-[2.5]" />}
            className="w-full sm:w-auto justify-center min-w-[110px]"
          >
            {submitting ? 'Saving...' : editingFirm ? 'Save Changes' : 'Save'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
