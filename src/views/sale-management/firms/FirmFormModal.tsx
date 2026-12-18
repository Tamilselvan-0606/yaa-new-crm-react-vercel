import React, { useRef, useState } from 'react';
import {
  Check,
  ImagePlus,
  Info,
  PenTool,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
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
  'w-full h-10 px-3 rounded-lg border border-slate-200 bg-white text-[13px] font-medium text-slate-900 placeholder:text-slate-400 hover:border-slate-300 focus:outline-none focus:border-[#33077C] focus:ring-3 focus:ring-[#33077C]/10 transition-all';

/**
 * Add / Edit Firm modal aligned with the reference layout and YAA CRM purple theme.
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
        onSubmit={onSubmit}
        className="space-y-5 p-1 sm:p-2 animate-in fade-in duration-150 font-sans"
      >
        {fetchingDetails && (
          <div className="flex items-center gap-2 p-3 bg-purple-50 text-[#33077C] text-xs font-medium rounded-xl border border-purple-100">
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
                className={`w-11 h-11 rounded-full bg-slate-100 ${!formData.logoUrl ? 'border border-dashed border-slate-300' : 'border-2 border-[#33077C]'} flex items-center justify-center overflow-hidden shrink-0 shadow-2xs`}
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
                <ImagePlus className="w-3.5 h-3.5 text-[#33077C]" />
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
              className={`w-full h-11 px-3.5 bg-white border ${formErrors.name ? 'border-rose-400 focus:ring-2 focus:ring-rose-500/15' : 'border-slate-200 hover:border-slate-300 focus:border-[#33077C] focus:ring-2 focus:ring-[#33077C]/15'} rounded-xl text-xs sm:text-[13px] text-slate-800 placeholder:text-slate-400 focus:outline-none transition-all`}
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
              className={`w-full h-11 px-3.5 bg-white border ${formErrors.mobileNumber ? 'border-rose-400 focus:ring-2 focus:ring-rose-500/15' : 'border-slate-200 hover:border-slate-300 focus:border-[#33077C] focus:ring-2 focus:ring-[#33077C]/15'} rounded-xl text-xs sm:text-[13px] text-slate-800 placeholder:text-slate-400 focus:outline-none transition-all`}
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
            <input
              type="text"
              value={formData.gstin}
              onChange={(e) => onUpdateField('gstin', e.target.value.toUpperCase())}
              placeholder="E.G. 33AAAAA0000A1Z5"
              className={`w-full h-11 px-3.5 bg-white border ${formErrors.gstin ? 'border-rose-400 focus:ring-2 focus:ring-rose-500/15' : 'border-slate-200 hover:border-slate-300 focus:border-[#33077C] focus:ring-2 focus:ring-[#33077C]/15'} rounded-xl text-xs sm:text-[13px] text-slate-800 placeholder:text-slate-400 focus:outline-none transition-all uppercase`}
            />
            {formErrors.gstin && (
              <p className="text-[11px] font-medium text-rose-500 mt-1">{formErrors.gstin}</p>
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

          {/* 9. Address (Full Width) */}
          <div className="md:col-span-3">
            <label className="text-xs sm:text-[13px] font-medium text-slate-500 block mb-1.5">
              Address
            </label>
            <textarea
              rows={3}
              value={formData.businessAddress}
              onChange={(e) => onUpdateField('businessAddress', e.target.value)}
              placeholder="Enter complete address"
              className="w-full p-3.5 bg-white border border-slate-200 hover:border-slate-300 focus:border-[#33077C] focus:ring-2 focus:ring-[#33077C]/15 rounded-xl text-xs sm:text-[13px] text-slate-800 placeholder:text-slate-400 focus:outline-none transition-all resize-none"
            />
          </div>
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
