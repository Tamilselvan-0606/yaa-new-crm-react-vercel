import React, { useState, useEffect } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { LeadSchema, LeadFormData } from '../../schemas';
import { Lead } from '../../types';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';
import { useAuth } from '../../context/AuthContext';
import { useScopeLock } from '../../hooks/useScopeLock';
import { useActiveOrgType } from '../../hooks/useActiveOrgType';
import { filterBranchesForSuite, excludeInactiveBranches } from '../../utils/branchSuite';
import { RegisteredField } from '../common/FormField';
import { PhoneField } from '../common/PhoneField';
import { LocationFields, LocationMeta } from '../common/LocationFields';
import { lettersOnly, cleanPincode, pincodeMatching } from '../../utils/fieldValidators';
import {
  useCreatePlatformLeadMutation,
  useUpdatePlatformLeadMutation,
  CreatePlatformLeadRequest,
} from '../../api/platform/leadApi';
import {
  clientProductApi,
  ClientProductApiItem,
  subOrganizationApi,
  SubOrganizationApiItem,
  branchApi,
  BranchApiItem,
  organizationApi,
  OrganizationApiItem,
  getStoredOrganizationId,
} from '../../api';
import { CustomSelect } from '../common/CustomSelect';
import { X, Check } from 'lucide-react';

interface LeadFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialLead?: Lead | null;
  onLeadSaved?: () => void;
}

const LEAD_SOURCE_OPTIONS = [
  'Website',
  'Referral',
  'LinkedIn',
  'Cold Call',
  'Campaign',
  'Event',
  'Google',
  'Instagram',
  'Facebook',
  'WhatsApp',
  'Direct',
];

// 'Converted to Client' is set by creating the client from the lead, not by hand.
const LEAD_STATUS_OPTIONS = ['Open', 'Contacted', 'Qualified', 'Inactive', 'Lost'];

const inputClass =
  'w-full h-11 px-4 bg-white border border-slate-200 hover:border-slate-300 rounded-xl text-xs sm:text-[13px] font-medium text-slate-700 outline-none focus:border-primary focus:ring-4 focus:ring-primary/10 transition-all';
const labelClass = 'text-xs sm:text-[13px] font-medium text-slate-500 block mb-1.5';

export const LeadFormModal: React.FC<LeadFormModalProps> = ({
  isOpen,
  onClose,
  initialLead,
  onLeadSaved,
}) => {
  const { users, currentUser } = useAuth();
  const [createPlatformLead] = useCreatePlatformLeadMutation();
  const [updatePlatformLead] = useUpdatePlatformLeadMutation();
  const [products, setProducts] = useState<ClientProductApiItem[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(false);

  // Role determination
  const userRole = (currentUser?.role || '').toString().toUpperCase();
  const isSuperAdmin = userRole === 'SUPER_ADMIN' || userRole === 'SUPERADMIN';
  const isSubOrgAdmin =
    userRole === 'SUB_ORG_ADMIN' ||
    userRole === 'SUBORGADMIN' ||
    currentUser?.email?.toLowerCase() === 'suborgadmin@gmail.com' ||
    currentUser?.email?.toLowerCase() === 'yaaadmin@gmail.com';
  const isOrgAdmin = !isSuperAdmin && !isSubOrgAdmin;
  const { lockSubOrg, lockBranch, lockedSubOrgId, lockedBranchId } = useScopeLock();
  const { isSaleManagement } = useActiveOrgType();

  // Organization, SubOrg, Branch State
  const activeOrgId = currentUser?.organizationId || getStoredOrganizationId();
  const [organizations, setOrganizations] = useState<OrganizationApiItem[]>([]);
  const [selectedOrgId, setSelectedOrgId] = useState<string>('');
  const [selectedOrgName, setSelectedOrgName] = useState<string>(() => {
    return (
      localStorage.getItem('active_organization_orgsuperadmin') ||
      localStorage.getItem('active_organization') ||
      currentUser?.organization?.name ||
      'Yaa Creations'
    );
  });

  const [subOrganizations, setSubOrganizations] = useState<SubOrganizationApiItem[]>([]);
  const [loadingSubOrgs, setLoadingSubOrgs] = useState(false);
  const [selectedSubOrgId, setSelectedSubOrgId] = useState<string>('');
  const [selectedSubOrgName, setSelectedSubOrgName] = useState<string>('');

  const [branches, setBranches] = useState<BranchApiItem[]>([]);
  const [loadingBranches, setLoadingBranches] = useState(false);
  const [selectedBranchId, setSelectedBranchId] = useState<string>('');
  const [apiModalError, setApiModalError] = useState<string | null>(null);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [locationMeta, setLocationMeta] = useState<LocationMeta>({ stateRequired: true, districtRequired: true });

  const effectiveOrgId = (isSuperAdmin ? selectedOrgId : activeOrgId) || undefined;

  const {
    register,
    handleSubmit,
    reset,
    control,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<LeadFormData>({
    resolver: zodResolver(LeadSchema),
    defaultValues: {
      leadId: '',
      leadDate: new Date().toISOString().split('T')[0],
      name: '',
      company: '',
      designation: '',
      phone: '',
      whatsapp: '',
      email: '',
      alternatePhone: '',
      address: '',
      city: '',
      state: '',
      country: '',
      district: '',
      countryId: '',
      stateId: '',
      districtId: '',
      pincode: '',
      leadSource: 'Website',
      interestedProducts: [],
      interestedProductOrService: '',
      assignedStaffId: currentUser?.name || '',
      status: 'Open',
      priority: 'Medium',
      interest: 'High',
      tags: '',
      requirements: '',
      expectedBudget: '',
      expectedOnboardingDate: '',
      isContacted: true,
      contactDate: new Date().toISOString().split('T')[0],
      contactMethod: 'Call',
      contactedBy: currentUser?.name || 'Sales Representative',
      feedback: '',
      nextAction: '',
      nextFollowUpDate: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().split('T')[0],
      notes: '',
    },
  });

  // 1. Initialize Form Values & Selected Organization hierarchy when modal opens or lead changes
  useEffect(() => {
    if (!isOpen) return;

    setFormErrors({});
    setApiModalError(null);

    if (!initialLead) {
      reset({
        leadId: '',
        leadDate: new Date().toISOString().split('T')[0],
        name: '',
        company: '',
        designation: '',
        phone: '',
        whatsapp: '',
        email: '',
        alternatePhone: '',
        address: '',
        city: '',
        state: '',
        country: '',
        district: '',
        countryId: '',
        stateId: '',
        districtId: '',
        pincode: '',
        leadSource: 'Website',
        interestedProducts: [],
        interestedProductOrService: '',
        assignedStaffId: currentUser?.name || '',
        status: 'Open',
        priority: 'Medium',
        interest: 'High',
        tags: '',
        requirements: '',
        expectedBudget: '',
        expectedOnboardingDate: '',
        isContacted: true,
        contactDate: new Date().toISOString().split('T')[0],
        contactMethod: 'Call',
        contactedBy: currentUser?.name || 'Sales Representative',
        feedback: '',
        nextAction: '',
        nextFollowUpDate: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        notes: '',
      });
      return;
    }

    const prodInterest =
      initialLead.interestedProductOrService ||
      (initialLead.interestedProducts && initialLead.interestedProducts[0]) ||
      '';

    reset({
      leadId: initialLead.leadId || '',
      leadDate:
        initialLead.leadDate ||
        (initialLead.createdAt ? initialLead.createdAt.split('T')[0] : new Date().toISOString().split('T')[0]),
      name: initialLead.name,
      company: initialLead.company,
      designation: initialLead.designation || '',
      phone: initialLead.phone || initialLead.whatsapp || '',
      whatsapp: initialLead.whatsapp || initialLead.phone || '',
      email: initialLead.email || '',
      alternatePhone: initialLead.alternatePhone || '',
      address: initialLead.address || '',
      city: initialLead.city || (initialLead as any).location || '',
      state: (initialLead as any).stateName || initialLead.state || '',
      country: (initialLead as any).countryName || (initialLead as any).country || '',
      district: (initialLead as any).districtName || (initialLead as any).district || '',
      countryId: initialLead.countryId || (initialLead as any).country_id || '',
      stateId: initialLead.stateId || (initialLead as any).state_id || '',
      districtId: initialLead.districtId || (initialLead as any).district_id || '',
      pincode: initialLead.pincode || '',
      leadSource: initialLead.leadSource || initialLead.source || 'Website',
      interestedProducts: prodInterest ? [prodInterest] : [],
      interestedProductOrService: prodInterest,
      assignedStaffId: initialLead.assignedStaffName || initialLead.assignedStaffId || currentUser?.name || '',
      status: (initialLead.status as any) || 'Open',
      priority: (initialLead.priority as any) || 'Medium',
      interest: initialLead.interest || 'High',
      tags: initialLead.tags?.join(', ') || '',
      requirements: initialLead.requirements || '',
      expectedBudget: initialLead.expectedBudget || '',
      expectedOnboardingDate: initialLead.expectedOnboardingDate || '',
      isContacted: initialLead.isContacted ?? true,
      contactDate: initialLead.contactDate || new Date().toISOString().split('T')[0],
      contactMethod: initialLead.contactMethod || 'Call',
      contactedBy: initialLead.contactedBy || currentUser?.name || 'Sales Representative',
      feedback: initialLead.feedback || initialLead.notes || '',
      nextAction: initialLead.nextAction || '',
      nextFollowUpDate: initialLead.nextFollowUpDate ? initialLead.nextFollowUpDate.split('T')[0] : '',
      notes: initialLead.notes || initialLead.feedback || '',
    });

    const existingOrgId = initialLead.organizationId || (initialLead as any).organization_id || '';
    const existingSubOrgId = initialLead.subOrganizationId || (initialLead as any).sub_organization_id || '';
    const existingBranchId = initialLead.branchId || (initialLead as any).branch_id || '';
    if (existingOrgId) setSelectedOrgId(existingOrgId);
    if (existingSubOrgId) setSelectedSubOrgId(existingSubOrgId);
    if (existingBranchId) setSelectedBranchId(existingBranchId);
  }, [isOpen, initialLead, reset, currentUser]);

  // Sub-org / branch admins are pinned to the scope from their login
  useEffect(() => {
    if (!isOpen) return;
    if (lockSubOrg) setSelectedSubOrgId(lockedSubOrgId);
    if (lockBranch) setSelectedBranchId(lockedBranchId);
  }, [isOpen, lockSubOrg, lockBranch, lockedSubOrgId, lockedBranchId, initialLead, subOrganizations]);

  // 2. Fetch Organizations
  useEffect(() => {
    if (!isOpen) return;

    if (!isSuperAdmin) {
      setSelectedOrgId(activeOrgId || '');
      if (activeOrgId) {
        organizationApi
          .getOrganizationById(activeOrgId)
          .then((res) => {
            if (res?.data?.name) setSelectedOrgName(res.data.name);
          })
          .catch(() => {});
      }
      return;
    }

    organizationApi
      .getOrganizations(1, 100)
      .then((res) => {
        const orgs = Array.isArray(res?.data) ? res.data : [];
        setOrganizations(orgs);
        if (orgs.length > 0 && !selectedOrgId) {
          setSelectedOrgId(orgs[0].id);
          setSelectedOrgName(orgs[0].name);
        }
      })
      .catch((e) => console.warn('Could not load orgs:', e));
  }, [isOpen, isSuperAdmin, activeOrgId]);

  // 3. Sub-organizations depend only on the organization (filtered for Client Management)
  useEffect(() => {
    if (!isOpen) return;
    let isMounted = true;
    setLoadingSubOrgs(true);

    subOrganizationApi
      .getSubOrganizations(
        { page_no: 1, page_size: 100, pagination_required: 'false', subOrganizationType: 1 },
        effectiveOrgId
      )
      .then((res) => {
        if (!isMounted) return;
        const allSubs = Array.isArray(res?.data) ? res.data : [];
        // Only include Client Management (1) or Both (3); exclude pure Sales Management (2)
        const subs = allSubs.filter((s: any) => {
          const t = Number(s.subOrganizationType);
          return isNaN(t) || t === 1 || t === 3;
        });
        setSubOrganizations(subs);

        if (isSubOrgAdmin) {
          const savedSubName = (
            localStorage.getItem('active_sub_organization') ||
            (currentUser as any)?.subOrganization?.name ||
            (currentUser as any)?.subOrganizationName ||
            ''
          ).toLowerCase();
          const matched =
            subs.find(
              (s) => s.name.toLowerCase() === savedSubName || s.id === (currentUser as any)?.subOrganizationId
            ) || subs[0];
          if (matched) {
            setSelectedSubOrgId(matched.id);
            setSelectedSubOrgName(matched.name);
          }
        }
      })
      .catch(() => isMounted && setSubOrganizations([]))
      .finally(() => isMounted && setLoadingSubOrgs(false));

    return () => {
      isMounted = false;
    };
    // currentUser is read by id/name only; depend on those so a new object identity doesn't refetch
  }, [isOpen, effectiveOrgId, isSubOrgAdmin, currentUser?.id]);

  // 4. Branches depend on the organization and the selected sub-organization
  const branchesKey = `${effectiveOrgId || ''}|${selectedSubOrgId}`;
  const [branchesLoadedFor, setBranchesLoadedFor] = useState('');
  useEffect(() => {
    if (!isOpen) {
      setBranchesLoadedFor('');
      return;
    }
    // If no sub-organization has been selected, require selecting sub-organization first
    if (!selectedSubOrgId) {
      setBranches([]);
      setSelectedBranchId('');
      setBranchesLoadedFor(branchesKey);
      setLoadingBranches(false);
      return;
    }
    let isMounted = true;
    setLoadingBranches(true);

    branchApi
      .getBranches(
        {
          page_no: 1,
          page_size: 100,
          pagination_required: 'false',
          sub_organization_id: selectedSubOrgId && selectedSubOrgId !== '__PARENT_ORG__' ? selectedSubOrgId : undefined,
          organization_id: effectiveOrgId,
        },
        effectiveOrgId
      )
      .then((res) => (Array.isArray(res?.data) ? res.data : []))
      .then((rows: BranchApiItem[]) => excludeInactiveBranches(filterBranchesForSuite(rows, isSaleManagement)))
      .then((all: BranchApiItem[]) => {
        let list = !selectedSubOrgId
          ? []
          : selectedSubOrgId === '__PARENT_ORG__'
            ? // Main organization: only branches not attached to a sub-organization
              all.filter((b) => !b.subOrganizationId)
            : all.filter((b) => b.subOrganizationId === selectedSubOrgId);
        const existingBranchId = (initialLead as any)?.branchId || (initialLead as any)?.branch_id;
        if (initialLead && existingBranchId && !list.some((b) => b.id === existingBranchId)) {
          const matchInAll = all.find((b) => b.id === existingBranchId);
          if (matchInAll) {
            list = [matchInAll, ...list];
          }
        }
        return list;
      })
      .catch(() => [] as BranchApiItem[])
      .then((list) => {
        if (!isMounted) return;
        setBranches(list);
        // Drop a branch that belongs to a previously selected sub-organization
        if (!lockBranch && !initialLead) setSelectedBranchId((cur) => (cur && !list.some((b) => b.id === cur) ? '' : cur));
        setBranchesLoadedFor(branchesKey);
        setLoadingBranches(false);
      });

    return () => {
      isMounted = false;
    };
  }, [isOpen, effectiveOrgId, selectedSubOrgId, lockBranch, isSaleManagement]);

  // 5. Products: requested with the selected branch once the branches for the current org/sub-org are loaded
  // (so a stale branch id is never sent). If the server rejects the branch, the org/sub-org products are
  // loaded and filtered by the branch here instead.
  useEffect(() => {
    if (!isOpen || branchesLoadedFor !== branchesKey) return;
    let isMounted = true;
    const branchId = branches.some((b) => b.id === selectedBranchId) ? selectedBranchId : undefined;
    const load = (withBranch: boolean) =>
      clientProductApi.getProducts(
        {
          page: 1,
          limit: 100,
          organizationId: effectiveOrgId,
          subOrganizationId: selectedSubOrgId || undefined,
          branchId: withBranch ? branchId : undefined,
        },
        effectiveOrgId
      );

    setLoadingProducts(true);
    load(true)
      .then((res) => ({ res, filterByBranch: false }))
      .catch((e) =>
        branchId && /branch/i.test(e?.message || '')
          ? load(false).then((res) => ({ res, filterByBranch: true }))
          : Promise.reject(e)
      )
      .then(({ res, filterByBranch }) => {
        if (!isMounted) return;
        const list = Array.isArray(res?.data) ? res.data : [];
        const linkedProductId = branches.find((b) => b.id === branchId)?.productId;
        setProducts(filterByBranch ? list.filter((p) => p.branchId === branchId || p.id === linkedProductId) : list);
      })
      .catch(() => isMounted && setProducts([]))
      .finally(() => isMounted && setLoadingProducts(false));
    return () => {
      isMounted = false;
    };
  }, [isOpen, branchesLoadedFor, branchesKey, branches, effectiveOrgId, selectedSubOrgId, selectedBranchId]);

  // Inactive products cannot be chosen (the one already saved on the lead stays visible when editing).
  const productOptions = products
    .filter((prod) => String(prod.status ?? "Active").toLowerCase() !== "inactive" || prod.name === initialLead?.interestedProductOrService)
    .map((prod) => ({
    value: prod.name,
    label: `${prod.name}${prod.code ? ` (${prod.code})` : ''}`,
  }));

  const validateCustomFields = (data: LeadFormData) => {
    const errs: Record<string, string> = {};
    if (!data.country) errs.country = 'Country is required';
    if (!data.state && locationMeta.stateRequired) errs.state = 'State is required';
    if (!data.district && locationMeta.districtRequired) errs.district = 'District is required';
    if (!data.city && (locationMeta.cityRequired ?? true)) errs.city = 'City is required';
    if (!data.pincode) errs.pincode = 'Pincode is required';
    else {
      const pinError = pincodeMatching(locationMeta.pincodeRegex, locationMeta.pincodeFormat)(data.pincode);
      if (pinError) errs.pincode = pinError;
    }
    if (isSuperAdmin && !selectedOrgId) errs.organization = 'Organization is required';
    // Sub-Organization and Branch are optional
    return errs;
  };

  const extractApiErrorMessage = (e: any): string => {
    const firstFieldError =
      e?.data?.fields?.[0]?.message ||
      e?.response?.data?.fields?.[0]?.message;
    return (
      e?.data?.message ||
      e?.response?.data?.message ||
      e?.response?.data?.error?.message ||
      firstFieldError ||
      e?.message ||
      'Failed to save lead.'
    );
  };

  const onSubmit = async (data: LeadFormData) => {
    const customErrors = validateCustomFields(data);
    if (Object.keys(customErrors).length > 0) {
      setFormErrors(customErrors);
      return;
    }
    setFormErrors({});

    try {
      setApiModalError(null);
      const chosenPlan = data.interestedProductOrService || '';
      const effectivePhone = data.phone?.trim() || data.whatsapp?.trim() || undefined;
      const effectiveEmail = data.email?.trim() || undefined;

      const platformPayload: CreatePlatformLeadRequest = {
        name: data.name,
        company: data.company,
        email: effectiveEmail,
        phone: effectivePhone,
        whatsapp: data.whatsapp || undefined,
        source: data.leadSource || 'Website',
        status: data.status || 'Open',
        priority: data.priority || 'Medium',
        value: 0,
        planInterest: chosenPlan || undefined,
        industry: data.company ? `${data.company} Industry` : 'General Business',
        city: data.city || undefined,
        address: data.address || undefined,
        countryId: data.countryId || undefined,
        stateId: data.stateId || undefined,
        districtId: data.districtId || undefined,
        pincode: data.pincode || undefined,
        followUpDate: data.leadDate ? new Date(data.leadDate).toISOString() : undefined,
        notes: data.feedback || data.notes || '',
        designation: data.designation || undefined,
        organizationId: effectiveOrgId,
        subOrganizationId: (selectedSubOrgId && selectedSubOrgId !== '__PARENT_ORG__') ? selectedSubOrgId : undefined,
        branchId: selectedBranchId || undefined,
      };

      if (initialLead) {
        await updatePlatformLead({ id: initialLead.id, payload: platformPayload }).unwrap();
      } else {
        await createPlatformLead(platformPayload).unwrap();
      }

      if (onLeadSaved) onLeadSaved();
      onClose();
    } catch (e: any) {
      console.error('Failed to save platform lead:', e);
      setApiModalError(extractApiErrorMessage(e));
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={initialLead ? 'Edit Lead' : 'Add Lead'}
      subtitle={
        <span className="text-white/80 text-xs font-normal">
          {initialLead
            ? 'Update lead details, product interest and assignment'
            : 'Register a new sales lead and track its status and communication'}
        </span>
      }
      maxWidth="4xl"
      headerGradient={true}
      showBackIcon={true}
      hideCloseButton={true}
      onBack={onClose}
    >
      <form noValidate onSubmit={handleSubmit(onSubmit)} className="space-y-4 p-0.5 sm:p-2 animate-in fade-in duration-150">
        {apiModalError && (
          <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold rounded-xl flex items-center justify-between">
            <span>{apiModalError}</span>
            <button
              type="button"
              onClick={() => setApiModalError(null)}
              className="text-rose-500 hover:text-rose-700 font-bold ml-2 cursor-pointer"
            >
              ×
            </button>
          </div>
        )}
        {/* Lead Details: 3 fields per row throughout */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Sub-Organization */}
          <div>
            <label className={labelClass}>
              Sub-Organization
            </label>
            {lockSubOrg || initialLead ? (
              <input
                type="text"
                readOnly
                disabled
                value={(() => {
                  const matchedSub =
                    subOrganizations.find(
                      (s) =>
                        s.id === selectedSubOrgId ||
                        s.id === (initialLead as any)?.subOrganizationId ||
                        s.id === (initialLead as any)?.sub_organization_id
                    ) ||
                    (() => {
                      const bId = selectedBranchId || (initialLead as any)?.branchId || (initialLead as any)?.branch_id;
                      const br = branches.find((b) => b.id === bId);
                      return br?.subOrganizationId ? subOrganizations.find((s) => s.id === br.subOrganizationId) : null;
                    })();

                  if (matchedSub?.name) {
                    return `${matchedSub.name}${matchedSub.code ? ` (${matchedSub.code})` : ''}`;
                  }

                  const explicitName =
                    initialLead?.subOrganizationName ||
                    (initialLead as any)?.sub_organization_name ||
                    (initialLead as any)?.subOrganization?.name;
                  if (explicitName) return explicitName;

                  if (
                    selectedSubOrgId === '__PARENT_ORG__' ||
                    (!selectedSubOrgId && initialLead && !(initialLead as any).subOrganizationId && !(initialLead as any).sub_organization_id)
                  ) {
                    return selectedOrgName ? `${selectedOrgName} (Main Organization)` : 'Main Organization';
                  }

                  return loadingSubOrgs ? 'Loading...' : (selectedOrgName ? `${selectedOrgName} (Main Organization)` : 'Main Organization');
                })()}
                title="Sub-organization cannot be modified"
                className={`${inputClass} bg-slate-100/80 cursor-not-allowed text-slate-600 font-semibold`}
              />
            ) : isSubOrgAdmin ? (
              <div>
                <input
                  type="text"
                  readOnly
                  disabled
                  value={selectedSubOrgName || 'Sub Organization'}
                  title="Default sub-organization cannot be modified"
                  className={`${inputClass} bg-slate-100/80 cursor-not-allowed text-slate-600 font-semibold`}
                />
                <span className="text-[11px] text-slate-400 mt-1 block">Default sub-organization (non-editable)</span>
              </div>
            ) : (
              <>
                <CustomSelect
                  value={selectedSubOrgId}
                  error={!!formErrors.subOrganization}
                  onChange={(val) => {
                    setSelectedSubOrgId(val);
                    if (val === '__PARENT_ORG__') {
                      setSelectedSubOrgName(selectedOrgName);
                    } else {
                      const matched = subOrganizations.find((s) => s.id === val);
                      if (matched) setSelectedSubOrgName(matched.name);
                    }
                    setSelectedBranchId('');
                    if (formErrors.subOrganization) setFormErrors((prev) => ({ ...prev, subOrganization: '' }));
                  }}
                  options={(() => {
                    const parentOrgLabel = selectedOrgName ? `${selectedOrgName} (Main Organization)` : 'Main Organization';
                    const list: { value: string; label: string }[] = [];
                    if (selectedOrgId) {
                      list.push({ value: '__PARENT_ORG__', label: parentOrgLabel });
                    }
                    if (subOrganizations.length > 0) {
                      subOrganizations.forEach((s) => {
                        list.push({
                          value: s.id,
                          label: s.code ? `${s.name} (${s.code})` : s.name,
                        });
                      });
                    }
                    if (list.length === 0) {
                      return [{ value: '', label: loadingSubOrgs ? 'Loading Sub-Organizations...' : 'No Sub-Organizations' }];
                    }
                    return list;
                  })()}
                  optionVariant="strong"
                  placeholder={loadingSubOrgs ? 'Loading Sub-Organizations...' : 'Select Sub-Organization'}
                />
                {formErrors.subOrganization && (
                  <p className="text-[11px] font-medium text-red-500 mt-1">{formErrors.subOrganization}</p>
                )}
              </>
            )}
          </div>

          {/* Branch */}
          <div>
            <label className={labelClass}>
              Branch
            </label>
            {lockBranch ? (
              <input
                type="text"
                readOnly
                disabled
                value={branches.find((b) => b.id === lockedBranchId)?.name || (loadingBranches ? 'Loading...' : '')}
                title="Branch cannot be modified"
                className={`${inputClass} bg-slate-100/80 cursor-not-allowed text-slate-600 font-semibold`}
              />
            ) : (
            <CustomSelect
              value={selectedBranchId}
              error={!!formErrors.branch}
              onChange={(val) => {
                setSelectedBranchId(val);
                if (formErrors.branch) setFormErrors((prev) => ({ ...prev, branch: '' }));
              }}
              options={
                (() => {
                  if (!selectedSubOrgId) return [];
                  const existingName =
                    initialLead?.branchName ||
                    (initialLead as any)?.branch?.name ||
                    (initialLead as any)?.branch_name;
                  const combined = [
                    ...branches,
                    ...(selectedBranchId && !branches.some((x) => x.id === selectedBranchId)
                      ? [{ id: selectedBranchId, name: existingName || 'Current Branch', location: '' } as any]
                      : []),
                  ];
                  return combined.map((b) => ({
                    value: b.id,
                    label: `${b.name}${(b as any).code ? ` (${(b as any).code})` : ''}`,
                  }));
                })()
              }
              optionVariant="strong"
              placeholder={
                !selectedSubOrgId
                  ? 'Select Sub-Organization first'
                  : loadingBranches
                  ? 'Loading branches...'
                  : branches.length === 0
                  ? 'No branches in this sub-organization'
                  : 'Select Branch'
              }
            />
            )}
            {formErrors.branch && (
              <p className="text-[11px] font-medium text-red-500 mt-1">{formErrors.branch}</p>
            )}
          </div>

          {/* Lead Code */}
          <div>
            <label className={labelClass}>Lead Code</label>
            <input
              {...register('leadId')}
              type="text"
              readOnly
              placeholder="Auto-generated"
              className="w-full h-11 px-4 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-[13px] font-semibold text-slate-600 outline-none cursor-not-allowed"
            />
          </div>

          {/* Row 2 */}
          <RegisteredField
            label="Lead Name"
            required
            registration={register("company")}
            transform={lettersOnly}
            error={errors.company?.message}
            placeholder="Enter lead name"
          />

          <RegisteredField
            label="Contact Person Name"
            required
            registration={register("name")}
            transform={lettersOnly}
            error={errors.name?.message}
            placeholder="Full Name"
          />

          <RegisteredField
            label="Designation"
            registration={register("designation")}
            error={errors.designation?.message}
            placeholder="e.g. Founder, Ops Manager"
          />

          {/* Row 3 */}
          <Controller
            name="phone"
            control={control}
            render={({ field }) => (
              <PhoneField
                label="Phone Number"
                value={field.value || ''}
                onChange={field.onChange}
                error={errors.phone?.message}
                placeholder="e.g. 9876543210"
              />
            )}
          />

          <Controller
            name="whatsapp"
            control={control}
            render={({ field }) => (
              <PhoneField
                label="WhatsApp Number"
                value={field.value || ''}
                onChange={field.onChange}
                error={errors.whatsapp?.message}
                placeholder="e.g. 9876543210"
              />
            )}
          />

          <RegisteredField
            label="Email"
            type="email"
            registration={register("email")}
            error={errors.email?.message}
            placeholder="name@company.com"
          />

          {/* Row 4 */}
          <div>
            <label className={labelClass}>Lead Source</label>
            <Controller
              name="leadSource"
              control={control}
              render={({ field }) => (
                <CustomSelect
                  value={field.value || 'Website'}
                  onChange={field.onChange}
                  options={LEAD_SOURCE_OPTIONS}
                  placeholder="Select Lead Source"
                />
              )}
            />
          </div>

          <RegisteredField
            label="Date"
            type="date"
            registration={register("leadDate")}
            error={errors.leadDate?.message}
          />

          <div>
            <label className={labelClass}>
              Product Interest
            </label>
            <Controller
              name="interestedProductOrService"
              control={control}
              render={({ field }) => (
                <CustomSelect
                  value={field.value || ''}
                  error={!!errors.interestedProductOrService}
                  onChange={field.onChange}
                  options={
                    productOptions.length > 0
                      ? productOptions
                      : [{ value: '', label: loadingProducts ? 'Loading products...' : 'No products found' }]
                  }
                  placeholder={loadingProducts ? 'Loading products...' : 'Select Product'}
                />
              )}
            />
            {errors.interestedProductOrService && (
              <p className="text-[11px] font-medium text-red-500 mt-1">{errors.interestedProductOrService.message}</p>
            )}
          </div>

          <div>
            <label className={labelClass}>Current Status</label>
            <Controller
              name="status"
              control={control}
              render={({ field }) => (
                <CustomSelect
                  value={field.value || 'Open'}
                  onChange={field.onChange}
                  options={LEAD_STATUS_OPTIONS}
                  placeholder="Select Status"
                />
              )}
            />
          </div>

          <LocationFields
            country={watch('country') || ''}
            state={watch('state') || ''}
            district={watch('district') || ''}
            city={watch('city') || ''}
            errors={{ country: formErrors.country, state: formErrors.state, district: formErrors.district, city: formErrors.city }}
            onMeta={setLocationMeta}
            onChange={(patch) => {
              (Object.keys(patch) as (keyof typeof patch)[]).forEach((k) => setValue(k as any, patch[k] ?? ''));
              setFormErrors((prev) => ({ ...prev, ...Object.fromEntries(Object.keys(patch).map((k) => [k, ''])) }));
            }}
          />

          <RegisteredField
            label="Pincode"
            required
            inputMode="numeric"
            registration={register("pincode")}
            transform={(v: string) => cleanPincode(v, locationMeta.pincodeRegex)}
            error={errors.pincode?.message || formErrors.pincode}
            placeholder="e.g. 600001"
          />

          <RegisteredField
            label="Address"
            required
            registration={register("address")}
            error={errors.address?.message}
            placeholder="Street Address"
          />

          <div>
            <label className={labelClass}>Feedback</label>
            <input
              {...register('feedback')}
              type="text"
              placeholder="Client feedback or notes..."
              className={inputClass}
            />
          </div>
        </div>

        {/* Modal Footer */}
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
            disabled={isSubmitting}
            icon={<Check className="w-4 h-4 stroke-[2.5]" />}
            className="w-full sm:w-auto justify-center"
          >
            {isSubmitting ? 'Saving...' : initialLead ? 'Save Changes' : 'Save'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};
