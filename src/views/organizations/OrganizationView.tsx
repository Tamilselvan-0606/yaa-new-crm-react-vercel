import React, { useState, useEffect, useRef } from 'react';
import { useSearchParams, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import {
  Building2,
  Plus,
  Search,
  CheckCircle2,
  MapPin,
  ExternalLink,
  Users,
  Calendar,
  ShieldCheck,
  Edit2,
  Trash2,
  Globe,
  Tag,
  Briefcase,
  Layers,
  Zap,
  MoreVertical,
  Eye,
  EyeOff,
  Loader2,
  Ban,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Upload,
  Image as ImageIcon,
  AlertCircle,
  X,
  Check,
  Network,
  RefreshCw,
  ArrowLeft,
} from 'lucide-react';
import { Modal } from '../../components/common/Modal';
import { Button } from '../../components/common/Button';
import { SearchBar } from '../../components/common/SearchBar';
import { Pagination } from '../../components/common/Pagination';
import { FilterDropdown } from '../../components/common/FilterDropdown';
import { ConfirmationModal } from '../../utils/confirmationModal';
import { confirmButtonLabel, nextStatus } from '../../utils/statusActions';
import { CustomSelect } from '../../components/common/CustomSelect';
import { useActiveOrgType } from '../../hooks/useActiveOrgType';

import { organizationApi, subOrganizationApi, SubOrganizationApiItem } from '../../api';
import { OrganizationApiItem } from '../../api/platform/organizationTypes';
import { masterApi } from '../../api/platform/masterApi';
import { getStoredOrganizationId } from '../../api/config';
import { extractApiFieldErrors } from '../../utils/formValidation';
import {
  alphabetsOnly,
  alphanumericUpper,
  cleanPincode,
  emailAddress,
  formatPhoneNumber,
  lettersOnly,
  liveGstError,
  livePanError,
  phoneNumber,
  pickFieldErrors,
  pincodeMatching,
  required,
  strongPassword,
  validGst,
  validateFields,
  validPan,
} from '../../utils/fieldValidators';
import { useCopyToClipboard } from '../../hooks/useCopyToClipboard';
import { useRowActionMenu } from '../../hooks/useRowActionMenu';
import { ORGANIZATION_STATUS_TONES, StatusBadge } from '../../components/common/StatusBadge';
import { ContactCopyButtons } from '../../components/common/ContactCopyButtons';
import { ReadOnlyField, TextAreaField, TextField } from '../../components/common/FormField';
import { PhoneField } from '../../components/common/PhoneField';
import { LocationFields, type LocationMeta } from '../../components/common/LocationFields';
import { getApiErrorMessage } from '../../utils/apiErrorMessage';

interface OrganizationItem {
  id: string;
  organizationId?: string;
  name: string;
  code: string;
  country: string;
  state: string;
  district: string;
  pincode: string;
  subOrganizationType?: number | string | null;
  /** Parent organization that owns this sub-organization (sub-org rows only). */
  parentOrganizationId?: string;
  organizationType?: string;
  industry: string;
  location: string;
  subscriptionPlan?: string;
  branchesCount: number;
  membersCount: number;
  status: 'Active' | 'Pending' | 'Inactive' | 'Suspend';
  createdAt: string;
  email?: string;
  phone?: string;
  whatsapp?: string;
  contactPerson?: string;
  logo?: string;
  gstNumber?: string;
  panNumber?: string;
  registrationType?: string;
  address?: string;
  signature?: string;
  subOrganizationSupport?: boolean;
  /** Login user of a sub-organization (only known after the detail call). */
  adminName?: string;
  adminEmail?: string;
  adminRole?: string;
}

interface OrganizationFormValues {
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

const INITIAL_ORG_FORM_VALUES: OrganizationFormValues = {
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

const ORGANIZATION_TYPE_OPTIONS = [
  'Software',
  'Retail',
];

// Sub-organizations must pick one suite, matches ORGANIZATION_TYPE_OPTIONS
const SUB_ORGANIZATION_TYPE_OPTIONS = ORGANIZATION_TYPE_OPTIONS;

// Shows '+919962515246' as '+91 9962515246'. The code is the longest country dial code the number starts with
// (same matching the phone field uses in the edit form).
const spacePhoneCode = (value?: string | null, dialCodes: string[] = []): string => {
  const v = (value || '').trim().replace(/\s+/g, '');
  if (!v.startsWith('+')) return value || '';
  const digits = v.slice(1).replace(/\D/g, '');
  const code = dialCodes
    .filter((c) => c && digits.startsWith(c))
    .sort((a, b) => b.length - a.length)[0];
  return code && digits.length > code.length ? `+${code} ${digits.slice(code.length)}` : v;
};

export const parseOrganizationTypeNumber = (type: string | number | undefined): number => {
  if (typeof type === 'number') return type;
  if (!type) return 1;
  const lower = type.toString().trim().toLowerCase();
  if (lower === '0' || lower === 'all' || lower === 'both') return 0;
  if (lower === '1' || lower === 'software' || lower === 'client management' || lower === 'client') return 1;
  if (lower === '2' || lower === 'retail' || lower === 'sales management' || lower === 'sale management' || lower === 'sales') return 2;
  return 1;
};

export const formatOrganizationTypeName = (type: string | number | undefined): string => {
  if (type === 0 || type === '0') return 'All';
  const lower = (type ?? '').toString().trim().toLowerCase();
  if (lower === 'all' || lower === 'both') return 'All';
  if (lower === '1' || lower === 'software' || lower === 'client management' || lower === 'client') return 'Software';
  if (lower === '2' || lower === 'retail' || lower === 'sales management' || lower === 'sale management' || lower === 'sales') return 'Retail';
  return 'All';
};

/** City of a record: the API's city (name or object), falling back to the older `location` field. */
const cityOf = (r: any): string =>
  (typeof r?.city === 'string' ? r.city : r?.city?.cityName || r?.city?.name) || r?.cityName || r?.location || '';

const mapApiOrgToItem = (apiOrg: OrganizationApiItem): OrganizationItem => {
  return {
    id: apiOrg.id,
    name: apiOrg.name || 'Unnamed Organization',
    code: apiOrg.code || 'ORG',
    country: apiOrg.countryName || apiOrg.country || '',
    state: apiOrg.stateName || apiOrg.state || '',
    district: apiOrg.districtName || apiOrg.district || '',
    pincode: apiOrg.pincode || '',
    organizationType: formatOrganizationTypeName(apiOrg.organizationType),
    industry: apiOrg.industry || '',
    location: cityOf(apiOrg),
    subscriptionPlan: apiOrg.subscriptionPlan || '',
    branchesCount: apiOrg.branchesCount ?? 0,
    membersCount: apiOrg.membersCount ?? 0,
    status: (apiOrg.status as OrganizationItem['status']) || (apiOrg.active ? 'Active' : 'Inactive'),
    createdAt: apiOrg.createdAt ? new Date(apiOrg.createdAt).toISOString().split('T')[0] : '',
    email: apiOrg.email || '',
    phone: apiOrg.phone || '',
    whatsapp: apiOrg.whatsapp || '',
    contactPerson: apiOrg.contactPerson || apiOrg.user?.name || '',
    gstNumber: apiOrg.gstNumber || '',
    panNumber: apiOrg.panNumber || '',
    registrationType: apiOrg.registrationType || '',
    address: apiOrg.address || '',
    logo: apiOrg.logo || '',
    signature: apiOrg.signature || apiOrg.signatureUrl || '',
    subOrganizationSupport: apiOrg.subOrganizationSupport ?? false,
  };
};

const mapSubOrgToItem = (sub: SubOrganizationApiItem): OrganizationItem => {
  const rawStatus = (sub.status || 'Active').toString();
  const normalizedStatus: OrganizationItem['status'] =
    rawStatus.toLowerCase().startsWith('suspend')
      ? 'Suspend'
      : rawStatus.toLowerCase().startsWith('inact')
        ? 'Inactive'
        : rawStatus.toLowerCase().startsWith('pend')
          ? 'Pending'
          : 'Active';

  return {
    id: sub.id,
    organizationId: sub.organizationId || (sub as any).organization_id || '',
    name: sub.name || 'Unnamed Sub-Organization',
    code: sub.code || 'SUB-01',
    country: sub.countryName || sub.country || '',
    state: sub.stateName || sub.state || '',
    district: sub.districtName || sub.district || '',
    pincode: sub.pincode || '',
    subOrganizationType: sub.subOrganizationType,
    parentOrganizationId: sub.organizationId || (sub as any).organization_id,
    organizationType: formatOrganizationTypeName(sub.organizationType),
    industry: sub.industry || '',
    location: cityOf(sub) || sub.address || '',
    subscriptionPlan: sub.subscriptionPlan || '',
    branchesCount: sub.branchesCount ?? 0,
    membersCount: sub.membersCount ?? 0,
    status: normalizedStatus,
    createdAt: sub.createdAt ? new Date(sub.createdAt).toISOString().split('T')[0] : '',
    email: sub.email || sub.user?.email || '',
    phone: sub.phone || '',
    whatsapp: sub.whatsapp || sub.phone || '',
    contactPerson: sub.contactPerson || sub.user?.name || '',
    gstNumber: sub.gstNumber || '',
    panNumber: sub.panNumber || '',
    registrationType: sub.registrationType || '',
    address: sub.address || '',
    logo: sub.logo || '',
    signature: sub.signature || sub.signatureUrl || '',
    subOrganizationSupport: sub.subOrganizationSupport ?? false,
    adminName: sub.user?.name || '',
    adminEmail: sub.user?.email || '',
    adminRole: sub.user?.role?.name || '',
  };
};


/**
 * Whether a sub-organization belongs to the active suite.
 * subOrganizationType: 1 = Client Management, 2 = Sales Management, 3 = Both.
 * Without a numeric type it falls back to the organization type text.
 */
const matchesActiveSuite = (item: OrganizationItem, isSaleManagement: boolean): boolean => {
  const code = Number(item.subOrganizationType);
  if (code === 3) return true;
  if (code === 1) return !isSaleManagement;
  if (code === 2) return isSaleManagement;
  const text = String(item.organizationType || '').toLowerCase();
  if (text.includes('all') || text.includes('both')) return true;
  return isSaleManagement ? (text.includes('sale') || text.includes('retail')) : (!text.includes('sale') && !text.includes('retail'));
};

/** Server-reported errors with these keys are shown under the matching input. */
const API_FORM_FIELDS = ['name', 'email', 'gstNumber', 'panNumber', 'phone', 'whatsapp'] as const;

const formatDate = (dateStr: string) => {
  if (!dateStr) return '-';
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    const day = String(d.getDate()).padStart(2, '0');
    const month = d.toLocaleString('en-US', { month: 'short' });
    const year = d.getFullYear();
    return `${day} ${month}, ${year}`;
  } catch {
    return dateStr;
  }
};

const DEFAULT_CLIENT_SUB_ORGS: OrganizationItem[] = [];

const DEFAULT_SALE_SUB_ORGS: OrganizationItem[] = [];

export const OrganizationView: React.FC = () => {
  const { currentUser, isSuperAdmin, showToast } = useAuth();
  const { activeOrgType, setOrgType, isSaleManagement, isClientManagement, isClientOnly, isSaleOnly, isAll } = useActiveOrgType();

  const userRole = (currentUser?.role || '').toString().toUpperCase();
  const isOrgSuperAdmin =
    userRole === 'ORG_ADMIN' ||
    userRole === 'ORGADMIN' ||
    userRole === 'ADMIN' ||
    currentUser?.role === 'ADMIN' ||
    currentUser?.role === 'Admin' ||
    currentUser?.email?.toLowerCase() === 'orgadmin@gmail.com' ||
    currentUser?.email?.toLowerCase() === 'orgsuperadmin@gmail.com';

  const [searchParams, setSearchParams] = useSearchParams();
  const parentOrgIdParam = searchParams.get('parentOrgId');
  const parentOrgNameParam = searchParams.get('parentOrgName');
  const parentOrgCodeParam = searchParams.get('parentOrgCode');
  const parentOrgTypeParam = searchParams.get('parentOrgType');

  // In-page parent organization context for Sub-Organizations mode
  const [parentOrgContext, setParentOrgContext] = useState<{
    id: string;
    name: string;
    code: string;
    organizationType?: string;
    subscriptionPlan?: string;
    subOrganizationSupport?: boolean;
  } | null>(() => {
    if (parentOrgIdParam) {
      return {
        id: parentOrgIdParam,
        name: parentOrgNameParam || 'Organization',
        code: parentOrgCodeParam || 'ORG',
        organizationType: parentOrgTypeParam || undefined,
      };
    }
    return null;
  });

  // Track whether the current active organization supports sub-organizations
  const [activeOrgSubSupport, setActiveOrgSubSupport] = useState<boolean | null>(null);

  // Fetch parent / current organization details to check subOrganizationSupport
  useEffect(() => {
    const orgId = parentOrgIdParam || currentUser?.organizationId || getStoredOrganizationId();
    if (!orgId) {
      setActiveOrgSubSupport(false);
      return;
    }
    let isMounted = true;
    organizationApi
      .getOrganizationById(orgId)
      .then((res) => {
        if (!isMounted) return;
        if (res?.data) {
          const supports = res.data.subOrganizationSupport ?? false;
          setActiveOrgSubSupport(supports);
          if (parentOrgIdParam) {
            const typeStr = formatOrganizationTypeName(res.data.organizationType);
            setParentOrgContext((prev) =>
              prev
                ? { ...prev, organizationType: typeStr, subOrganizationSupport: supports }
                : null
            );
          }
        }
      })
      .catch((err) => {
        console.warn('Could not fetch organization sub-support status:', err);
        if (isMounted) setActiveOrgSubSupport(false);
      });

    return () => {
      isMounted = false;
    };
  }, [parentOrgIdParam, currentUser?.organizationId]);

  // Keep state in sync with URL search params
  useEffect(() => {
    if (parentOrgIdParam) {
      setParentOrgContext((prev) => ({
        id: parentOrgIdParam,
        name: parentOrgNameParam || 'Organization',
        code: parentOrgCodeParam || 'ORG',
        organizationType: parentOrgTypeParam || prev?.organizationType,
        subOrganizationSupport: prev?.subOrganizationSupport,
      }));
    } else {
      setParentOrgContext(null);
    }
  }, [parentOrgIdParam, parentOrgNameParam, parentOrgCodeParam, parentOrgTypeParam]);

  const isSubOrgMode = isOrgSuperAdmin || !!parentOrgContext;

  const [organizations, setOrganizations] = useState<OrganizationItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  // Pagination states from server
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);
  const [totalRecords, setTotalRecords] = useState(0);

  // Pending state - tracks what's typed/selected (not yet applied)
  const [pendingSearch, setPendingSearch] = useState('');
  const [pendingStatus, setPendingStatus] = useState<'All' | 'Active' | 'Inactive' | 'Suspend'>('All');
  // Applied state - what actually drives the filter (set only on Apply)
  const [appliedSearch, setAppliedSearch] = useState('');
  const [appliedStatus, setAppliedStatus] = useState<'All' | 'Active' | 'Inactive' | 'Suspend'>('All');

  /** Parent organization used for sub-organization calls (drill-down context, else the user's own org). */
  const resolveParentOrgId = (): string | undefined =>
    parentOrgContext?.id || currentUser?.organizationId || getStoredOrganizationId() || undefined;

  const fetchSubOrganizations = async (page: number, limit: number, search: string, status: string) => {
    const empty = { items: [] as OrganizationItem[], total: 0 };
    try {
      // A super admin drilling into a parent org sees all of its sub-orgs, whatever suite they are in.
      const skipSuiteFilter = isSuperAdmin && !!parentOrgContext;
      const res = await subOrganizationApi.getSubOrganizations(
        {
          page_no: page,
          page_size: limit,
          pagination_required: 'true',
          search: search.trim() || undefined,
          status: status === 'All' ? undefined : status === 'Suspend' ? 'Suspended' : status,
          // 1 = client, 2 = sales: the server returns only the active suite's sub-organizations
          subOrganizationType: skipSuiteFilter ? undefined : isSaleManagement ? 2 : 1,
          sortBy: 'createdAt', // newest first
          sortOrder: 'desc',
        },
        resolveParentOrgId()
      );
      if (!res || !(res.success || Array.isArray(res.data))) return empty;

      const mapped = (Array.isArray(res.data) ? res.data : []).map(mapSubOrgToItem);
      const items = skipSuiteFilter ? mapped : mapped.filter((item) => matchesActiveSuite(item, isSaleManagement));

      // The server total counts every record; fall back to the page count once the suite filter removed rows.
      const serverTotal = res.pagination?.totalRecords;
      const useServerTotal = serverTotal !== undefined && items.length === mapped.length;
      return { items, total: useServerTotal ? serverTotal : items.length };
    } catch (apiErr) {
      console.warn('Backend sub-organization listing notice:', apiErr);
      return empty;
    }
  };

  const fetchOrganizations = async (page: number, limit: number, search: string, status: string) => {
    const res = await organizationApi.getOrganizations(page, limit, {
      search,
      status, // the organizations API takes Active | Inactive | Suspend | All (not "Suspended")
      sortBy: 'createdAt', // newest first, so a newly created organization is at the top
      sortOrder: 'desc',
    });
    if (!res?.success || !Array.isArray(res.data)) return { items: [] as OrganizationItem[], total: 0 };
    const items = res.data.map(mapApiOrgToItem);
    return { items, total: res.pagination?.totalRecords || items.length };
  };

  const matchesSearch = (o: OrganizationItem, term: string) => {
    const q = term.trim().toLowerCase();
    if (!q) return true;
    return [o.name, o.code, o.organizationType, o.location, o.industry, o.subscriptionPlan]
      .some((v) => (v || '').toString().toLowerCase().includes(q));
  };

  // Fetch Organizations or Sub-Organizations strictly scoped to the active suite
  const loadOrganizations = async (page = currentPage, limit = pageSize, search = appliedSearch, status = appliedStatus) => {
    setIsLoading(true);
    try {
      const fetchPage = (pg: number, lim: number, term: string) =>
        isSubOrgMode ? fetchSubOrganizations(pg, lim, term, status) : fetchOrganizations(pg, lim, term, status);

      if (search.trim()) {
        // With a search, read the records once (up to 100) and filter and page them here. Filtering only the rows of
        // the current server page hid every match that sat on another page (page 1 empty, page 2 full).
        const all = await fetchPage(1, 100, '');
        const matched = all.items.filter((o) => matchesSearch(o, search));
        setOrganizations(matched.slice((page - 1) * limit, page * limit));
        setTotalRecords(matched.length);
      } else {
        const { items, total } = await fetchPage(page, limit, '');
        setOrganizations(items);
        setTotalRecords(total);
      }
    } catch (err: any) {
      console.error('Failed to load organizations:', err);
      showToast(
        'error',
        isSubOrgMode ? 'Failed to fetch sub-organizations' : 'Failed to fetch organizations',
        err?.message || 'Could not connect to API'
      );
      setOrganizations([]);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadOrganizations(currentPage, pageSize, appliedSearch, appliedStatus);
  }, [currentPage, pageSize, appliedSearch, appliedStatus, isSubOrgMode, parentOrgContext?.id, isOrgSuperAdmin, isSaleManagement]);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [apiModalError, setApiModalError] = useState<string | null>(null);
  const [editingOrg, setEditingOrg] = useState<OrganizationItem | null>(null);
  const [viewingOrg, setViewingOrg] = useState<OrganizationItem | null>(null);
  const [dialCodes, setDialCodes] = useState<string[]>([]);
  useEffect(() => {
    let alive = true;
    masterApi
      .getCountries()
      .then((list) => alive && setDialCodes(list.map((c) => (c.mobileCode || '').replace(/\D/g, '')).filter(Boolean)))
      .catch(() => alive && setDialCodes([]));
    return () => {
      alive = false;
    };
  }, []);
  const [viewLoading, setViewLoading] = useState(false);
  const viewingOrgId = viewingOrg?.id;
  // Sub-organization rows (Org Admin, or a Platform Admin drilled into an organization) are not organization ids.
  const viewingSubOrg = isOrgSuperAdmin || !!parentOrgContext;

  // Opening "View" shows the row immediately, then loads the full record (GET organization by id, or
  // GET sub-organization by id) so the details are accurate.
  // The response is cached and refreshed after an edit, so reopening the same organization is free.
  useEffect(() => {
    if (!viewingOrgId) return;
    let cancelled = false;
    setViewLoading(true);
    const targetParentOrgId = viewingOrg?.organizationId || parentOrgContext?.id;
    const request = viewingSubOrg
      ? subOrganizationApi.getSubOrganizationById(viewingOrgId, targetParentOrgId).then((res) => {
          if (!res?.success || !res.data) return null;
          // This endpoint carries less than the list row (no phone/GST/PAN/address), so it only adds
          // the login user and branches and refreshes the basics; it never blanks a field the row has.
          const d = res.data;
          const patch: Partial<OrganizationItem> = {
            adminName: d.user?.name || '',
            adminEmail: d.user?.email || '',
            adminRole: d.user?.role?.name || '',
          };
          if (Array.isArray(d.branches)) patch.branchesCount = d.branches.length;
          if (d.name) patch.name = d.name;
          if (d.code) patch.code = d.code;
          if (cityOf(d)) patch.location = cityOf(d);
          if (d.subscriptionPlan) patch.subscriptionPlan = d.subscriptionPlan;
          if (d.status) patch.status = mapSubOrgToItem(d).status;
          return { id: d.id, patch };
        })
      : organizationApi.getOrganizationById(viewingOrgId).then((res) => {
          if (!res?.success || !res.data) return null;
          const detail = mapApiOrgToItem(res.data);
          return { id: detail.id, patch: detail as Partial<OrganizationItem> };
        });
    request
      .then((out) => {
        if (cancelled || !out) return;
        setViewingOrg((cur) => (cur && cur.id === out.id ? { ...cur, ...out.patch } : cur));
      })
      .catch(() => {
        /* keep the list data that is already on screen */
      })
      .finally(() => {
        if (!cancelled) setViewLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [viewingOrgId, viewingSubOrg]);
  // 3-dots row menu + click-to-copy contact buttons (shared hooks)
  const rowMenu = useRowActionMenu(240);
  const { copiedKey, copy: handleCopy } = useCopyToClipboard();
  const [confirmAction, setConfirmAction] = useState<{
    type: 'Suspend' | 'Inactive' | 'Delete';
    orgId: string;
    orgName: string;
    /** Status of the record when the action was opened; "Suspended" / "Inactive" turns the action into a resume. */
    currentStatus?: string;
  } | null>(null);
  // Row status is stored as 'Suspend' in this view; the shared toggle helpers expect 'Suspended'.
  const toApiStatus = (s?: string) => (s === 'Suspend' ? 'Suspended' : s);
  const [isProcessingAction, setIsProcessingAction] = useState(false);

  const handleOpenSubOrgManager = (org: OrganizationItem) => {
    const orgTypeStr = formatOrganizationTypeName(org.organizationType);
    setParentOrgContext({
      id: org.id,
      name: org.name,
      code: org.code,
      organizationType: orgTypeStr,
      subscriptionPlan: org.subscriptionPlan,
    });
    setSearchParams({
      parentOrgId: org.id,
      parentOrgName: org.name,
      parentOrgCode: org.code,
      parentOrgType: orgTypeStr,
    });
    // Reset filters and page
    setPendingSearch('');
    setPendingStatus('All');
    setAppliedSearch('');
    setAppliedStatus('All');
    setCurrentPage(1);
  };

  const handleExitSubOrgMode = () => {
    setParentOrgContext(null);
    setSearchParams({});
    setPendingSearch('');
    setPendingStatus('All');
    setAppliedSearch('');
    setAppliedStatus('All');
    setCurrentPage(1);
  };

  const handleUpdateStatus = async (id: string, newStatus: 'Active' | 'Pending' | 'Inactive' | 'Suspend') => {
    try {
      setIsProcessingAction(true);
      if (!isSubOrgMode) {
        await organizationApi.updateOrganizationStatus(id, newStatus as 'Active' | 'Inactive' | 'Suspend');
      } else {
        // The server only finds a sub-org under its own parent org, so use that one.
        const ownerOrgId = organizations.find((o) => o.id === id)?.parentOrganizationId || resolveParentOrgId();
        await subOrganizationApi.updateSubOrganizationStatus(id, newStatus === 'Suspend' ? 'Suspended' : newStatus, ownerOrgId);
      }
      await loadOrganizations(currentPage, pageSize, appliedSearch, appliedStatus);
      rowMenu.close();
      showToast('success', 'Status Updated', `${isSubOrgMode ? 'Sub-organization' : 'Organization'} status updated to ${newStatus}.`);
    } catch (err: any) {
      showToast('error', 'Update Failed', err?.message || 'Could not update status.');
    } finally {
      setIsProcessingAction(false);
    }
  };

  const handleDeleteOrganization = async (id: string, orgName: string) => {
    try {
      setIsProcessingAction(true);
      const res = await organizationApi.deleteOrganization(id);
      showToast('success', 'Organization Deactivated', res?.message || `${orgName} deactivated successfully.`);
      await loadOrganizations(currentPage, pageSize);
    } catch (err: any) {
      showToast('error', 'Delete Failed', err?.message || `Failed to delete ${orgName}.`);
    } finally {
      setIsProcessingAction(false);
      setConfirmAction(null);
    }
  };

  // Unified 18-field Form State
  const [profileValues, setProfileValues] = useState<OrganizationFormValues>(INITIAL_ORG_FORM_VALUES);
  const [showFormPassword, setShowFormPassword] = useState(false);
  const [locationMeta, setLocationMeta] = useState<LocationMeta>({ stateRequired: true, districtRequired: true });
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const logoInputRef = useRef<HTMLInputElement>(null);

  const updateProfileValues = (patch: Partial<OrganizationFormValues>) =>
    setProfileValues((prev) => ({ ...prev, ...patch }));

  const handleProfileFieldChange =
    (field: keyof OrganizationFormValues, clean?: (raw: string) => string, liveError?: (val: string) => string) =>
    (raw: string) => {
      const nextValue = clean ? clean(raw) : raw;
      updateProfileValues({ [field]: nextValue });
      setFieldError(field, liveError ? liveError(nextValue) : '');
    };

  const handleImageFileUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
    targetField: 'logo' | 'signature',
    invalidMsg: string
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      showToast('error', 'Invalid File', invalidMsg);
      e.target.value = '';
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      showToast('error', 'File Too Large', 'Please upload an image smaller than 2MB.');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onloadend = () => {
      updateProfileValues({ [targetField]: (reader.result as string) || '' });
      clearFieldError(targetField);
    };
    reader.readAsDataURL(file);
  };

  const setFieldError = (field: string, message: string) =>
    setFormErrors((prev) => (prev[field] === message ? prev : { ...prev, [field]: message }));
  /** Clears one field's error as soon as the user edits that field. */
  const clearFieldError = (field: string) => setFormErrors((prev) => (prev[field] ? { ...prev, [field]: '' } : prev));

  // Determine allowed sub-organization type options based on parent organization capabilities:
  // If parent is Software -> only 'Software'
  // If parent is Retail -> only 'Retail'
  // If parent has both -> both ['Software', 'Retail']
  const parentOrgTypeEffective = parentOrgContext?.organizationType;
  const isParentClientOnly =
    (parentOrgTypeEffective && (parentOrgTypeEffective === 'Software' || parentOrgTypeEffective === 'Client Management')) ||
    (!parentOrgContext && isClientOnly);
  const isParentSaleOnly =
    (parentOrgTypeEffective && (parentOrgTypeEffective === 'Retail' || parentOrgTypeEffective === 'Sales Management')) ||
    (!parentOrgContext && isSaleOnly);

  const allowedSubOrgTypeOptions = isParentClientOnly
    ? ['Software']
    : isParentSaleOnly
    ? ['Retail']
    : SUB_ORGANIZATION_TYPE_OPTIONS;

  const handleOpenAddModal = () => {
    setEditingOrg(null);
    const defaultType = isSubOrgMode
      ? (allowedSubOrgTypeOptions.length === 1
        ? allowedSubOrgTypeOptions[0]
        : (isSaleManagement ? 'Retail' : 'Software'))
      : '';
    setProfileValues({
      ...INITIAL_ORG_FORM_VALUES,
      organizationType: defaultType,
    });
    setShowFormPassword(false);
    setFormErrors({});
    setApiModalError(null);
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (org: OrganizationItem) => {
    setEditingOrg(org);
    const resolvedType = formatOrganizationTypeName(org.organizationType);
    // 0 = All is shown as All for organizations; a sub-organization has no "All" choice, so it must be picked again.
    setProfileValues({
      logo: org.logo || '',
      name: org.name,
      organizationType: isSubOrgMode && resolvedType === 'All' ? '' : resolvedType,
      code: org.code,
      gstNumber: org.gstNumber || '',
      panNumber: org.panNumber || '',
      contactPerson: org.contactPerson || '',
      phone: org.phone || '',
      email: org.email || '',
      password: '',
      subOrganizationSupport: !!org.subOrganizationSupport,
      country: org.country || '',
      countryId: '',
      state: org.state || '',
      stateId: '',
      district: org.district || '',
      districtId: '',
      location: org.location || '',
      cityId: '',
      pincode: org.pincode || '',
      signature: org.signature || '',
      address: org.address || '',
    });
    setShowFormPassword(false);
    setFormErrors({});
    setApiModalError(null);
    setIsModalOpen(true);
  };

  const entityLabel: 'Organization' | 'Sub Organization' = isSubOrgMode ? 'Sub Organization' : 'Organization';

  /** Only the fields the user actually changed, so the PATCH stays minimal. */
  const buildEditPatch = (current: OrganizationItem): Record<string, any> => {
    const t = (v: string) => v.trim();

    const next: Record<string, string> = {
      name: t(profileValues.name),
      pincode: t(profileValues.pincode),
      location: t(profileValues.location),
      contactPerson: t(profileValues.contactPerson),
      email: t(profileValues.email),
      phone: t(profileValues.phone),
      gstNumber: t(profileValues.gstNumber),
      panNumber: t(profileValues.panNumber),
      address: t(profileValues.address),
      logo: profileValues.logo || '',
      signature: profileValues.signature || '',
    };
    const existing: Record<string, string> = {
      name: current.name,
      pincode: current.pincode || '',
      location: current.location || '',
      contactPerson: current.contactPerson || '',
      email: current.email || '',
      phone: current.phone || '',
      gstNumber: current.gstNumber || '',
      panNumber: current.panNumber || '',
      address: current.address || '',
      logo: current.logo || '',
      signature: current.signature || '',
    };

    const patch: Record<string, any> = {};
    Object.keys(next).forEach((key) => {
      if (next[key] !== existing[key]) patch[key] = next[key];
    });
    if (patch.signature !== undefined) {
      patch.signatureUrl = patch.signature;
    }

    if ((profileValues.organizationType || 'All') !== (current.organizationType || 'All')) {
      patch.organizationType = parseOrganizationTypeNumber(profileValues.organizationType);
    }
    // Country / State / District go as master ids, only when the user picked a new value.
    if (profileValues.countryId && profileValues.country !== current.country) patch.countryId = profileValues.countryId;
    if (profileValues.stateId && profileValues.state !== current.state) patch.stateId = profileValues.stateId;
    if (profileValues.districtId && profileValues.district !== current.district) patch.districtId = profileValues.districtId;
    if (profileValues.cityId && profileValues.location !== current.location) patch.cityId = profileValues.cityId;
    if (!isSubOrgMode && profileValues.subOrganizationSupport !== !!current.subOrganizationSupport) {
      patch.subOrganizationSupport = profileValues.subOrganizationSupport;
    }
    if (t(profileValues.password)) patch.password = t(profileValues.password); // only when a new password is entered
    return patch;
  };

  /** Fields shared by the "create organization" and "create sub organization" payloads. */
  const buildCreateFields = () => {
    const optional = (v: string) => v.trim() || undefined;
    return {
      name: profileValues.name.trim(),
      countryId: optional(profileValues.countryId),
      stateId: optional(profileValues.stateId),
      districtId: optional(profileValues.districtId),
      cityId: optional(profileValues.cityId),
      pincode: optional(profileValues.pincode),
      location: optional(profileValues.location),
      contactPerson: optional(profileValues.contactPerson),
      email: optional(profileValues.email),
      phone: optional(profileValues.phone),
      gstNumber: optional(profileValues.gstNumber),
      panNumber: optional(profileValues.panNumber),
      address: optional(profileValues.address),
      password: optional(profileValues.password),
      logo: profileValues.logo || undefined,
      signature: profileValues.signature || undefined,
      signatureUrl: profileValues.signature || undefined,
      ...(!isSubOrgMode ? { subOrganizationSupport: profileValues.subOrganizationSupport } : {}),
    };
  };

  const saveEdit = async (current: OrganizationItem) => {
    const patch = buildEditPatch(current);
    if (!isSubOrgMode) {
      await organizationApi.updateOrganization(current.id, patch);
      showToast('success', 'Organization Updated', `${profileValues.name} has been updated.`);
      return;
    }
    await subOrganizationApi.updateSubOrganization(current.id, patch, current.parentOrganizationId || resolveParentOrgId());
    showToast('success', 'Sub-Organization Updated', `${profileValues.name} has been updated.`);
  };

  const saveCreate = async () => {
    const fields = buildCreateFields();
    if (!isSubOrgMode) {
      await organizationApi.createOrganization({
        ...fields,
        organizationType: parseOrganizationTypeNumber(profileValues.organizationType),
        status: 'Active',
      });
      showToast('success', 'Organization Created', `${profileValues.name} has been successfully created.`);
      return;
    }

    const suiteType = profileValues.organizationType || 'All';
    await subOrganizationApi.createSubOrganization(
      { ...fields, organizationType: suiteType, status: 'Active' },
      resolveParentOrgId()
    );
    localStorage.removeItem('organizations_catalog_orgsuperadmin');
    window.dispatchEvent(new CustomEvent('orgChanged', { detail: { organizationType: suiteType } }));
    window.dispatchEvent(new CustomEvent('subOrgChanged', { detail: { name: profileValues.name.trim(), organizationType: suiteType } }));
    window.dispatchEvent(new CustomEvent('subOrganizationsChanged'));
    showToast('success', 'Sub-Organization Created', `${profileValues.name} has been successfully created under ${suiteType}.`);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // The name is required, and the type too for an organization; other fields validate format when provided.
    const errors = validateFields([
      ['name', profileValues.name, [required(`${entityLabel} Name is required`)]],
      ['organizationType', profileValues.organizationType, isSubOrgMode ? [] : [required('Organization Type is required')]],
      ['gstNumber', profileValues.gstNumber, [validGst]],
      ['panNumber', profileValues.panNumber, [validPan]],
      ['contactPerson', profileValues.contactPerson, [alphabetsOnly('Contact Person Name')]],
      ['phone', profileValues.phone, [phoneNumber('Contact Phone')]],
      ['email', profileValues.email, [emailAddress]],
      ['password', profileValues.password, [strongPassword]],
      [
        'pincode',
        profileValues.pincode,
        [pincodeMatching(locationMeta.pincodeRegex, locationMeta.pincodeFormat)],
      ],
    ]);
    setFormErrors(errors);
    if (Object.keys(errors).length > 0) return;
    setApiModalError(null);

    setIsSubmitting(true);
    try {
      await (editingOrg ? saveEdit(editingOrg) : saveCreate());
      setIsModalOpen(false);
      await loadOrganizations(currentPage, pageSize, appliedSearch, appliedStatus);
    } catch (err: any) {
      // Field-level problems the server reports are shown under their inputs
      const serverFieldErrors = pickFieldErrors(extractApiFieldErrors(err), API_FORM_FIELDS);
      if (Object.keys(serverFieldErrors).length > 0) {
        setFormErrors((prev) => ({ ...prev, ...serverFieldErrors }));
        return;
      }
      const message = getApiErrorMessage(err, 'Could not save organization.');
      setApiModalError(message);
      showToast('error', 'Operation Failed', message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const searchedOrgs = organizations; // already searched and paged in loadOrganizations

  const filteredOrgs = appliedStatus === 'All'
    ? searchedOrgs
    : searchedOrgs.filter((o) => o.status === appliedStatus);

  // Only updates pending - does NOT filter until Apply is clicked
  const handleSearchChange = (val: string) => setPendingSearch(val);
  const handleStatusFilter = (val: 'All' | 'Active' | 'Inactive' | 'Suspend') => setPendingStatus(val);

  // Apply: copy pending -> applied and reset to page 1
  const handleApply = () => {
    setAppliedSearch(pendingSearch);
    setAppliedStatus(pendingStatus);
    setCurrentPage(1);
  };

  // Reset: clear everything
  const handleReset = () => {
    setPendingSearch('');
    setPendingStatus('All');
    setAppliedSearch('');
    setAppliedStatus('All');
    setCurrentPage(1);
  };

  return (
    <div className="space-y-6 pb-12 font-sans">
      {/* Top Action Header */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2 flex-wrap">
            <span>{isOrgSuperAdmin || isSubOrgMode ? 'Sub Organization' : 'Organizations'}</span>
          </h1>
          <p className="text-sm text-slate-500 font-medium mt-0.5">
            {isOrgSuperAdmin
              ? 'Manage sub organizations, operational units, and corporate profiles'
              : 'Manage enterprise organizations, multi-tenant units, and corporate profiles'}
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0 flex-wrap">
          {parentOrgContext && (
            <button
              type="button"
              onClick={handleExitSubOrgMode}
              className="h-10 px-3.5 rounded-xl border border-slate-200 hover:border-slate-300 bg-white hover:bg-slate-50 flex items-center gap-2 text-slate-700 font-semibold text-xs sm:text-sm transition-all cursor-pointer shadow-2xs active:scale-95"
              title="Back to Organizations"
            >
              <ArrowLeft className="w-4 h-4 text-slate-600" />
              <span>Back</span>
            </button>
          )}

          {/* Add Button: Hidden in Org Admin login; remains in Super Admin (when subOrganizationSupport is enabled in Sub Org mode) */}
          {!isOrgSuperAdmin && (!isSubOrgMode || activeOrgSubSupport === true) && (
            <Button
              variant="primary"
              size="md"
              onClick={handleOpenAddModal}
              icon={<Plus className="w-4 h-4" strokeWidth={2.5} />}
            >
              {isSubOrgMode ? 'Add Sub Organization' : 'Add New Organization'}
            </Button>
          )}
        </div>
      </div>

      {/* Filter / Search row */}
      <SearchBar
        value={pendingSearch}
        onChange={handleSearchChange}
        placeholder={`Search ${isSubOrgMode ? 'sub organizations' : 'organizations'} by name, code, type, industry, location...`}
        onSubmit={handleApply}
        onReset={handleReset}
        filterSlot={
          <FilterDropdown
            options={[
              { label: 'Status : All', value: 'All' },
              { label: 'Active', value: 'Active', dotColor: '#10b981' },
              { label: 'Inactive', value: 'Inactive', dotColor: '#f43f5e' },
              { label: 'Suspend', value: 'Suspend', dotColor: '#f59e0b' },
            ]}
            value={pendingStatus}
            onChange={handleStatusFilter}
          />
        }
        rightSlot={
          <span className="text-xs font-semibold text-slate-500 pr-2">
            {isSubOrgMode ? 'Total Sub Organization' : 'Total Organization'} :{' '}
            <span className="text-primary-text font-bold">{totalRecords}</span>
          </span>
        }
      />

      {/* Organizations Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse border border-slate-200 min-w-[900px]">
            <thead>
              <tr className="bg-primary text-[11px] sm:text-[12px] font-bold text-white tracking-wider uppercase">
                <th className="py-4 px-5 border border-primary/30 bg-primary text-white">{isSubOrgMode ? 'SUB ORGANIZATION & CODE' : 'ORGANIZATION & CODE'}</th>
                <th className="py-4 px-5 border border-primary/30 bg-primary text-white text-center">
                  {isSubOrgMode ? 'CONTACT PERSON' : 'ORGANIZATION TYPE'}
                </th>
                {isSubOrgMode && (
                  <th className="py-4 px-5 border border-primary/30 bg-primary text-white text-center">SUB ORGANIZATION TYPE</th>
                )}
                <th className="py-4 px-4 border border-primary/30 bg-primary text-white text-center">CONTACT INFO</th>
                {!isSubOrgMode && (
                  <th className="py-4 px-5 border border-primary/30 bg-primary text-white">SUBSCRIPTION PLANS</th>
                )}
                <th className="py-4 px-5 border border-primary/30 bg-primary text-white">CITY</th>
                <th className="py-4 px-5 border border-primary/30 bg-primary text-white text-center">STATUS</th>
                <th className="py-4 px-5 border border-primary/30 bg-primary text-white">CREATED DATE</th>
                <th className="py-4 px-5 border border-primary/30 bg-primary text-white text-center">ACTION</th>
              </tr>
            </thead>
            <tbody className="text-sm">
              {isLoading ? (
                <tr>
                  <td colSpan={8} className="py-20 text-center text-slate-500 border border-slate-200">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                      <span className="text-xs font-semibold text-slate-500">Loading organizations...</span>
                    </div>
                  </td>
                </tr>
              ) : filteredOrgs.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-16 text-center text-slate-400 border border-slate-200 font-medium">
                    No organizations found matching your search.
                  </td>
                </tr>
              ) : (
                filteredOrgs.map((org) => {
                  const initials = org.name.substring(0, 2).toUpperCase();
                  const phone = org.phone || '';
                  const whatsappVal = org.whatsapp || org.phone || '';
                  const email = org.email || '';

                  return (
                    <tr key={org.id} className="hover:bg-slate-50/80 transition-colors">
                      {/* 1. Organization & Code */}
                      <td className="py-4 px-5 border border-slate-200">
                        <div className="flex items-center gap-3.5">
                          {org.logo ? (
                            <img src={org.logo} alt={org.name} className="w-10 h-10 rounded-full object-cover shrink-0 border-2 border-primary shadow-xs" />
                          ) : (
                            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary to-primary text-white flex items-center justify-center font-bold text-xs shrink-0 shadow-xs border-2 border-primary">
                              {initials}
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-bold text-slate-900 text-sm">{org.name}</span>
                              <span className="text-xs font-semibold text-primary-text">
                                ({org.code})
                              </span>
                            </div>
                            {!isSubOrgMode && org.contactPerson && (
                              <p className="text-xs text-slate-500 font-medium mt-0.5">
                                {org.contactPerson}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* 2. Contact Person (for Sub Org) or Organization Type (for Parent Org) */}
                      <td className="py-4 px-5 border border-slate-200 text-center">
                        <span className="text-sm font-semibold text-slate-800">
                          {isSubOrgMode ? (org.contactPerson || '-') : (org.organizationType || '-')}
                        </span>
                      </td>

                      {/* Sub Organization Type (Client Management / Sales Management) */}
                      {isSubOrgMode && (
                        <td className="py-4 px-5 border border-slate-200 text-center">
                          <span className="text-sm font-semibold text-slate-800">{org.organizationType || '-'}</span>
                        </td>
                      )}

                      {/* 3. Contact Info Actions */}
                      <td className="py-4 px-4 border border-slate-200">
                        <ContactCopyButtons
                          id={org.id}
                          phone={org.phone}
                          whatsapp={org.whatsapp || org.phone}
                          email={org.email}
                          copiedKey={copiedKey}
                          onCopy={handleCopy}
                        />
                      </td>

                      {/* 3. Subscription Plans (Organization table only) */}
                      {!isSubOrgMode && (
                        <td className="py-4 px-5 border border-slate-200">
                          <div className="flex items-center gap-2">
                            {org.subscriptionPlan ? (
                              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-indigo-50 border border-indigo-200 text-primary-text font-bold text-xs shadow-2xs">
                                <Layers className="w-3.5 h-3.5 text-primary-text shrink-0" />
                                {org.subscriptionPlan}
                              </span>
                            ) : (
                              <span className="text-slate-400 font-semibold text-xs">-</span>
                            )}
                          </div>
                        </td>
                      )}

                      {/* 4. City */}
                      <td className="py-4 px-5 border border-slate-200">
                        <div className="flex items-center gap-2 font-medium text-slate-900">
                          {org.location ? (
                            <>
                              <MapPin className="w-4 h-4 text-primary-text shrink-0" />
                              <span>{org.location}</span>
                            </>
                          ) : (
                            <span className="text-slate-400">-</span>
                          )}
                        </div>
                      </td>

                      {/* 5. Status */}
                      <td className="py-4 px-5 border border-slate-200 text-center">
                        <StatusBadge status={org.status} tones={ORGANIZATION_STATUS_TONES} />
                      </td>

                      {/* 6. Created Date */}
                      <td className="py-4 px-5 border border-slate-200">
                        <div className="font-bold text-slate-900 text-xs">
                          {formatDate(org.createdAt)}
                        </div>
                        <span className="text-[11px] text-slate-400 block mt-0.5">
                          Active Account
                        </span>
                      </td>

                      {/* 7. Action: Three Dots Dropdown */}
                      <td className="py-4 px-5 border border-slate-200 text-center relative" data-row-menu-trigger>
                        <div className="inline-block text-left">
                          <button
                            type="button"
                            onClick={(e) => rowMenu.toggle(e, org.id)}
                            className="w-8 h-8 rounded-xl flex items-center justify-center transition-all cursor-pointer bg-primary hover:bg-primary text-white shadow-xs active:scale-95"
                            title="More Actions"
                          >
                            <MoreVertical className="w-4 h-4 text-white" />
                          </button>

                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Pagination Bar - standalone card */}
      <Pagination
        total={totalRecords}
        currentPage={currentPage}
        pageSize={pageSize}
        onPageChange={(page) => setCurrentPage(page)}
        onPageSizeChange={(size) => { setPageSize(size); setCurrentPage(1); }}
      />

      {/* Action Dropdown Menu Portal / Overlay */}
      {rowMenu.activeId && rowMenu.pos && (() => {
        const targetOrg = organizations.find((o) => o.id === rowMenu.activeId);
        if (!targetOrg) return null;

        return (
          <div
            style={{
              position: 'fixed',
              ...(rowMenu.pos.bottom !== undefined
                ? { bottom: `${rowMenu.pos.bottom}px` }
                : { top: `${rowMenu.pos.top}px` }),
              right: `${rowMenu.pos.right}px`,
            }}
            data-row-menu className="w-56 bg-white rounded-2xl shadow-2xl border border-slate-100 p-2 z-[9999] animate-in fade-in zoom-in-95 duration-100 text-left"
          >
            {/* 1. View */}
            <button
              type="button"
              onClick={() => {
                rowMenu.close();
                setViewingOrg(targetOrg);
              }}
              className="w-full px-3 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50 flex items-center gap-3 transition-colors rounded-xl cursor-pointer"
            >
              <div className="w-7 h-7 rounded-full bg-orange-500 flex items-center justify-center text-white shrink-0 shadow-xs">
                <Eye className="w-3.5 h-3.5 stroke-[2.5]" />
              </div>
              <span className="font-semibold text-slate-800 text-[13px]">View</span>
            </button>

            {/* 2. Edit */}
            <button
              type="button"
              onClick={() => {
                rowMenu.close();
                handleOpenEditModal(targetOrg);
              }}
              className="w-full px-3 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50 flex items-center gap-3 transition-colors rounded-xl cursor-pointer"
            >
              <div className="w-7 h-7 rounded-full bg-primary flex items-center justify-center text-white shrink-0 shadow-xs">
                <Edit2 className="w-3.5 h-3.5 stroke-[2.5]" />
              </div>
              <span className="font-semibold text-slate-800 text-[13px]">Edit</span>
            </button>

            {/* 2.5. Sub-Organizations (only for parent orgs when subOrganizationSupport=true) */}
            {!isSubOrgMode && targetOrg.subOrganizationSupport && (
              <button
                type="button"
                onClick={() => {
                  rowMenu.close();
                  handleOpenSubOrgManager(targetOrg);
                }}
                className="w-full px-3 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50 flex items-center gap-3 transition-colors rounded-xl cursor-pointer"
              >
                <div className="w-7 h-7 rounded-full bg-info flex items-center justify-center text-white shrink-0 shadow-xs">
                  <Network className="w-3.5 h-3.5 stroke-[2.5]" />
                </div>
                <span className="font-semibold text-slate-800 text-[13px] whitespace-nowrap">Sub-Organizations</span>
              </button>
            )}

            {/* 3. Suspend */}
            <button
              type="button"
              onClick={() => {
                rowMenu.close();
                setConfirmAction({
                  type: 'Suspend',
                  orgId: targetOrg.id,
                  orgName: targetOrg.name,
                  currentStatus: targetOrg.status,
                });
              }}
              className="w-full px-3 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50 flex items-center gap-3 transition-colors rounded-xl cursor-pointer"
            >
              <div className="w-7 h-7 rounded-full bg-amber-500 flex items-center justify-center text-white shrink-0 shadow-xs">
                {targetOrg.status === 'Suspend' ? (
                  <CheckCircle2 className="w-3.5 h-3.5 stroke-[2.5]" />
                ) : (
                  <AlertCircle className="w-3.5 h-3.5 stroke-[2.5]" />
                )}
              </div>
              <span className="font-semibold text-slate-800 text-[13px]">{targetOrg.status === 'Suspend' ? 'Resume' : 'Suspend'}</span>
            </button>

            {/* 4. Inactive */}
            <button
              type="button"
              onClick={() => {
                rowMenu.close();
                setConfirmAction({
                  type: 'Inactive',
                  orgId: targetOrg.id,
                  orgName: targetOrg.name,
                  currentStatus: targetOrg.status,
                });
              }}
              className="w-full px-3 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50 flex items-center gap-3 transition-colors rounded-xl cursor-pointer"
            >
              <div className="w-7 h-7 rounded-full bg-slate-500 flex items-center justify-center text-white shrink-0 shadow-xs">
                <Ban className="w-3.5 h-3.5 stroke-[2.5]" />
              </div>
              <span className="font-semibold text-slate-800 text-[13px]">{targetOrg.status === 'Inactive' ? 'Active' : 'Inactive'}</span>
            </button>
          </div>
        );
      })()}

      {/* Modal: Add / Edit Organization */}
      {isModalOpen && (
        <Modal
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          title={
            editingOrg
              ? (isSubOrgMode ? 'Edit Sub Organization' : 'Edit Organization')
              : (isSubOrgMode ? 'Add Sub Organization' : 'Add Organization')
          }
          subtitle={
            isSubOrgMode
              ? 'Configure sub organization profile, credentials, and contact details'
              : 'Configure organization profile, subscription tier, and contact details'
          }
          maxWidth="4xl"
          headerGradient={true}
          showBackIcon={true}
          hideCloseButton={true}
        >
          <form onSubmit={handleSubmit} noValidate className="space-y-4.5 p-2 sm:p-4">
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
            {/* Unified 18-field 3-columns-per-row Grid */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* 1. Organization Logo */}
              <div>
                <label className="text-xs sm:text-[13px] font-medium text-slate-500 block mb-1.5">
                  {entityLabel} Logo
                </label>
                <div className="flex items-center gap-2.5">
                  <input
                    type="file"
                    ref={logoInputRef}
                    onChange={(e) =>
                      handleImageFileUpload(e, 'logo', 'Only image files (PNG, JPG, WEBP) are allowed for the logo.')
                    }
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                  />
                  <div
                    className={`w-11 h-11 rounded-full bg-slate-100 ${
                      !profileValues.logo
                        ? formErrors.logo
                          ? 'border-2 border-red-500'
                          : 'border border-dashed border-slate-300'
                        : 'border-2 border-primary'
                    } flex items-center justify-center overflow-hidden shrink-0 shadow-2xs`}
                  >
                    {profileValues.logo ? (
                      <img src={profileValues.logo} alt="Logo" className="w-full h-full object-cover" />
                    ) : (
                      <ImageIcon className="w-5 h-5 text-slate-400" />
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => logoInputRef.current?.click()}
                    className={`flex-1 h-11 px-3 bg-white hover:bg-slate-50 text-slate-700 font-semibold rounded-xl text-xs sm:text-[13px] border ${
                      formErrors.logo ? 'border-red-500' : 'border-slate-200 hover:border-slate-300'
                    } transition-all cursor-pointer flex items-center justify-center gap-2 shadow-2xs`}
                  >
                    <Upload className="w-3.5 h-3.5 text-primary-text" />
                    <span>{profileValues.logo ? 'Change' : 'Upload Logo'}</span>
                  </button>
                  {profileValues.logo && (
                    <button
                      type="button"
                      onClick={() => updateProfileValues({ logo: '' })}
                      title="Remove logo"
                      className="h-11 px-2.5 text-rose-500 hover:text-rose-600 hover:bg-rose-50 border border-rose-100 rounded-xl text-xs font-semibold transition-all cursor-pointer flex items-center justify-center shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
                {formErrors.logo && <p className="text-[11px] font-medium text-red-500 mt-1">{formErrors.logo}</p>}
              </div>

              {/* 2. Organization Name */}
              <TextField
                label={`${entityLabel} Name`}
                required
                value={profileValues.name}
                error={formErrors.name}
                placeholder={
                  entityLabel === 'Sub Organization' ? 'Enter sub organization name' : 'Enter organization name'
                }
                onValueChange={handleProfileFieldChange('name')}
              />

              {/* 3. Organization Type */}
              <div>
                <label className="text-xs sm:text-[13px] font-medium text-slate-500 block mb-1.5">
                  {entityLabel} Type
                  {!isSubOrgMode && <span className="text-red-500 font-bold"> *</span>}
                </label>
                <CustomSelect
                  value={profileValues.organizationType}
                  onChange={(val) => {
                    updateProfileValues({ organizationType: val });
                    clearFieldError('organizationType');
                  }}
                  options={isSubOrgMode ? allowedSubOrgTypeOptions : ORGANIZATION_TYPE_OPTIONS}
                  placeholder="Select company type"
                  activeColor="brand"
                  error={!!formErrors.organizationType}
                />
                {formErrors.organizationType && (
                  <p className="text-[11px] font-medium text-red-500 mt-1">{formErrors.organizationType}</p>
                )}
              </div>

              {/* 4. Organization Code */}
              <ReadOnlyField label={`${entityLabel} Code`} value={profileValues.code} placeholder="Auto-generated" />

              {/* 5. GST Number */}
              <TextField
                label="GST Number"
                maxLength={15}
                inputClassName="uppercase"
                value={profileValues.gstNumber}
                error={formErrors.gstNumber}
                placeholder="e.g. 33AAAAA0000A1Z5"
                onValueChange={handleProfileFieldChange('gstNumber', (v) => alphanumericUpper(v, 15), liveGstError)}
              />

              {/* 6. PAN Number */}
              <TextField
                label="PAN Number"
                maxLength={10}
                inputClassName="uppercase"
                value={profileValues.panNumber}
                error={formErrors.panNumber}
                placeholder="e.g. AAAAA0000A"
                onValueChange={handleProfileFieldChange('panNumber', (v) => alphanumericUpper(v, 10), livePanError)}
              />

              {/* 7. Contact Person Name */}
              <TextField
                label="Contact Person Name"
                value={profileValues.contactPerson}
                error={formErrors.contactPerson}
                placeholder="Enter contact person name"
                onValueChange={handleProfileFieldChange('contactPerson', lettersOnly)}
              />

              {/* 8. Contact Phone */}
              <PhoneField
                label="Contact Phone"
                value={profileValues.phone}
                error={formErrors.phone}
                placeholder="e.g. 9876543210"
                onChange={(val) => {
                  updateProfileValues({ phone: val });
                  clearFieldError('phone');
                }}
              />

              {/* 9. Official Email */}
              <TextField
                label="Official Email"
                type="email"
                autoComplete="off"
                value={profileValues.email}
                error={formErrors.email}
                placeholder="e.g. admin@organization.com"
                onValueChange={handleProfileFieldChange('email')}
              />

              {/* 10. Password */}
              <div>
                <label className="text-xs sm:text-[13px] font-medium text-slate-500 block mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <input
                    type={showFormPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    placeholder={editingOrg ? 'Leave empty to keep unchanged' : '••••••••'}
                    value={profileValues.password}
                    onChange={(e) => {
                      updateProfileValues({ password: e.target.value });
                      clearFieldError('password');
                    }}
                    className={`w-full h-11 pl-4 pr-10 bg-white rounded-xl text-xs sm:text-[13px] font-medium text-slate-700 outline-none transition-all ${
                      formErrors.password
                        ? 'border border-red-500 focus:border-red-500 focus:ring-4 focus:ring-red-500/10'
                        : 'border border-slate-200 hover:border-slate-300 focus:border-primary focus:ring-4 focus:ring-primary/10'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowFormPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors p-1 cursor-pointer"
                    aria-label={showFormPassword ? 'Hide password' : 'Show password'}
                  >
                    {showFormPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {formErrors.password && <p className="text-[11px] font-medium text-red-500 mt-1">{formErrors.password}</p>}
              </div>

              {/* 11. Sub-Organization Support (Organization only, hidden for Sub-Organization) */}
              {!isSubOrgMode && (
                <div>
                  <label className="text-xs sm:text-[13px] font-medium text-slate-500 block mb-1.5">
                    Sub-Organization Support
                  </label>
                  <div className="h-11 px-3.5 bg-white border border-slate-200 rounded-xl flex items-center justify-between shadow-2xs hover:border-slate-300 transition-all">
                    <span className="text-xs font-semibold text-slate-600">
                      {profileValues.subOrganizationSupport ? 'Enabled' : 'Disabled'}
                    </span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={profileValues.subOrganizationSupport}
                      onClick={() => updateProfileValues({ subOrganizationSupport: !profileValues.subOrganizationSupport })}
                      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                        profileValues.subOrganizationSupport ? 'bg-primary' : 'bg-slate-300'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                          profileValues.subOrganizationSupport ? 'translate-x-5' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>
                </div>
              )}

              {/* 12–15. Country, State, District, City */}
              <LocationFields
                required={false}
                country={profileValues.country}
                state={profileValues.state}
                district={profileValues.district}
                city={profileValues.location}
                errors={{
                  country: formErrors.country,
                  state: formErrors.state,
                  district: formErrors.district,
                  city: formErrors.location,
                }}
                onMeta={setLocationMeta}
                onChange={(patch) => {
                  const next: Partial<OrganizationFormValues> = {};
                  if (patch.countryId !== undefined) next.countryId = patch.countryId;
                  if (patch.stateId !== undefined) next.stateId = patch.stateId;
                  if (patch.districtId !== undefined) next.districtId = patch.districtId;
                  if (patch.cityId !== undefined) next.cityId = patch.cityId;
                  if (patch.city !== undefined) {
                    next.location = patch.city;
                    clearFieldError('location');
                  }
                  if (patch.country !== undefined) {
                    next.country = patch.country;
                    clearFieldError('country');
                  }
                  if (patch.state !== undefined) {
                    next.state = patch.state;
                    clearFieldError('state');
                  }
                  if (patch.district !== undefined) {
                    next.district = patch.district;
                    clearFieldError('district');
                  }
                  updateProfileValues(next);
                }}
              />

              {/* 16. Pincode */}
              <TextField
                label="Pincode"
                inputMode="numeric"
                maxLength={10}
                value={profileValues.pincode}
                error={formErrors.pincode}
                placeholder="e.g. 600001"
                onValueChange={handleProfileFieldChange('pincode', (v) => cleanPincode(v, locationMeta.pincodeRegex))}
              />

              {/* 17. Add Signature */}
              <div>
                <label className="text-xs sm:text-[13px] font-medium text-slate-500 block mb-1.5">
                  Add Signature
                </label>
                <div className="flex items-center gap-2.5">
                  <input
                    id="org-signature-upload"
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={(e) =>
                      handleImageFileUpload(
                        e,
                        'signature',
                        'Only image files (PNG, JPG, WEBP) are allowed for the signature.'
                      )
                    }
                  />
                  <div
                    className={`w-11 h-11 rounded-full bg-slate-100 ${
                      !profileValues.signature ? 'border border-dashed border-slate-300' : 'border-2 border-primary'
                    } flex items-center justify-center overflow-hidden shrink-0 shadow-2xs`}
                  >
                    {profileValues.signature ? (
                      <img src={profileValues.signature} alt="Signature" className="w-full h-full object-cover" />
                    ) : (
                      <ImageIcon className="w-5 h-5 text-slate-400" />
                    )}
                  </div>
                  <label
                    htmlFor="org-signature-upload"
                    className="flex-1 h-11 px-3 bg-white hover:bg-slate-50 text-slate-700 font-semibold rounded-xl text-xs sm:text-[13px] border border-slate-200 hover:border-slate-300 transition-all cursor-pointer flex items-center justify-center gap-2 shadow-2xs"
                  >
                    <Upload className="w-3.5 h-3.5 text-primary-text" />
                    <span>{profileValues.signature ? 'Change' : 'Upload Signature'}</span>
                  </label>
                  {profileValues.signature && (
                    <button
                      type="button"
                      onClick={() => updateProfileValues({ signature: '' })}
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
                value={profileValues.address}
                error={formErrors.address}
                placeholder="Enter complete address"
                onValueChange={handleProfileFieldChange('address')}
              />
            </div>

            <div className="pt-4 flex flex-wrap justify-end items-center gap-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="h-10 px-4 rounded-xl border border-slate-200 hover:border-slate-300 text-xs sm:text-[13px] font-bold text-slate-600 hover:bg-slate-50 hover:text-slate-800 transition-all cursor-pointer shadow-2xs flex items-center gap-2"
              >
                <X className="w-4 h-4 text-slate-500" />
                <span>Cancel</span>
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="h-10 px-5 rounded-xl bg-primary hover:bg-primary disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs sm:text-[13px] font-bold shadow-md hover:shadow-lg transition-all active:scale-[0.98] cursor-pointer flex items-center gap-2"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Saving...</span>
                  </>
                ) : (
                  <>
                    <Check className="w-4 h-4 stroke-[2.5]" />
                    <span>Save</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Modal: View Organization Details */}
      {viewingOrg && (
        <Modal
          isOpen={!!viewingOrg}
          onClose={() => setViewingOrg(null)}
          title={isOrgSuperAdmin ? 'Sub Organization Details' : 'Organization Details'}
          subtitle={
            isOrgSuperAdmin
              ? 'View sub organization profile, contact information, and details'
              : 'View profile, contact information, and active subscription plan'
          }
          maxWidth="4xl"
          headerGradient={true}
          showBackIcon={true}
          hideCloseButton={true}
        >
          <div className="space-y-5" aria-busy={viewLoading}>
            {viewLoading && <p className="text-[11px] font-medium text-slate-400">Loading latest details…</p>}
            {/* Top Overview / Profile Header Card (Matching Card Design) */}
            <div className="bg-white rounded-2xl border border-slate-200/90 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-2xs">
              <div className="flex items-center gap-4">
                {viewingOrg.logo ? (
                  <div className="w-14 h-14 rounded-full bg-white border-2 border-primary p-0.5 flex items-center justify-center overflow-hidden shrink-0 shadow-2xs">
                    <img src={viewingOrg.logo} alt={viewingOrg.name} className="w-full h-full object-cover rounded-full" />
                  </div>
                ) : (
                  <div className="w-14 h-14 rounded-full bg-primary text-white flex items-center justify-center font-bold text-base shrink-0 shadow-xs">
                    {viewingOrg.name.substring(0, 2).toUpperCase()}
                  </div>
                )}
                <div>
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <h3 className="text-xl font-bold text-slate-900 tracking-tight">{viewingOrg.name}</h3>
                    <span className="text-xs font-semibold px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 border border-slate-200">
                      {viewingOrg.code}
                    </span>
                    {viewingOrg.organizationType && (
                      <span className={`text-xs font-bold px-2.5 py-0.5 rounded-md border ${viewingOrg.organizationType === 'Retail' || viewingOrg.organizationType === 'Sales Management'
                        ? 'bg-purple-50 text-primary-text border-purple-200'
                        : 'bg-indigo-50 text-indigo-700 border-indigo-200'
                        }`}>
                        {viewingOrg.organizationType}
                      </span>
                    )}
                  </div>
                  
                  <div className="flex items-center gap-1.5 mt-1.5 text-xs text-slate-500 font-medium">
                    <MapPin className="w-3.5 h-3.5 text-slate-400" />
                    <span>{viewingOrg.location}</span>
                  </div>
                </div>
              </div>

              {/* Status & Plan Pills */}
              <div className="flex sm:flex-col items-start sm:items-end gap-2 shrink-0">
                <StatusBadge status={viewingOrg.status} tones={ORGANIZATION_STATUS_TONES} />

                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-white border border-slate-200 text-primary-text font-bold text-xs shadow-2xs">
                  <Layers className="w-3.5 h-3.5 text-primary-text" />
                  <span>{viewingOrg.subscriptionPlan || '-'}</span>
                </span>
              </div>
            </div>

            {/* Two Column Layout Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
              {/* Left Column: Corporate & Registration Details */}
              <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-2xs space-y-3.5">
                <div className="flex items-center gap-2 pb-3 border-b border-slate-100 text-slate-900 font-bold text-sm">
                  <div className="w-6 h-6 rounded-lg bg-indigo-50 text-primary-text flex items-center justify-center font-bold">
                    <Building2 className="w-3.5 h-3.5" />
                  </div>
                  <span>Corporate & Registration Details</span>
                </div>

                <div className="space-y-3 text-xs sm:text-[13px]">
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-slate-400 font-medium shrink-0">Organization Type</span>
                    <span className="font-bold text-slate-800 text-right">{viewingOrg.organizationType || '-'}</span>
                  </div>
                  <div className="flex items-center justify-between gap-4 pt-2.5 border-t border-slate-100">
                    <span className="text-slate-400 font-medium shrink-0">Registration Type</span>
                    <span className="font-bold text-slate-800 text-right">{viewingOrg.registrationType || '-'}</span>
                  </div>
                  <div className="flex items-center justify-between gap-4 pt-2.5 border-t border-slate-100">
                    <span className="text-slate-400 font-medium shrink-0">GST Number</span>
                    <span className="font-bold text-slate-800 text-right">{viewingOrg.gstNumber || '-'}</span>
                  </div>
                  <div className="flex items-center justify-between gap-4 pt-2.5 border-t border-slate-100">
                    <span className="text-slate-400 font-medium shrink-0">PAN Number</span>
                    <span className="font-bold text-slate-800 text-right">{viewingOrg.panNumber || '-'}</span>
                  </div>
                  <div className="flex items-start justify-between gap-4 pt-2.5 border-t border-slate-100">
                    <span className="text-slate-400 font-medium shrink-0">Industry / Domain</span>
                    <span className="font-bold text-slate-800 text-right leading-snug">{viewingOrg.industry || '-'}</span>
                  </div>
                  <div className="flex items-center justify-between gap-4 pt-2.5 border-t border-slate-100">
                    <span className="text-slate-400 font-medium shrink-0">City</span>
                    <span className="font-bold text-slate-800 text-right">{viewingOrg.location || '-'}</span>
                  </div>
                  <div className="flex items-center justify-between gap-4 pt-2.5 border-t border-slate-100">
                    <span className="text-slate-400 font-medium shrink-0">Country</span>
                    <span className="font-bold text-slate-800 text-right">{viewingOrg.country || '-'}</span>
                  </div>
                  <div className="flex items-center justify-between gap-4 pt-2.5 border-t border-slate-100">
                    <span className="text-slate-400 font-medium shrink-0">State</span>
                    <span className="font-bold text-slate-800 text-right">{viewingOrg.state || '-'}</span>
                  </div>
                  <div className="flex items-center justify-between gap-4 pt-2.5 border-t border-slate-100">
                    <span className="text-slate-400 font-medium shrink-0">District</span>
                    <span className="font-bold text-slate-800 text-right">{viewingOrg.district || '-'}</span>
                  </div>
                  <div className="flex items-center justify-between gap-4 pt-2.5 border-t border-slate-100">
                    <span className="text-slate-400 font-medium shrink-0">Pincode</span>
                    <span className="font-bold text-slate-800 text-right">{viewingOrg.pincode || '-'}</span>
                  </div>
                </div>
              </div>

              {/* Right Column: Contact & Address Details */}
              <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-2xs space-y-3.5">
                <div className="flex items-center gap-2 pb-3 border-b border-slate-100 text-slate-900 font-bold text-sm">
                  <div className="w-6 h-6 rounded-lg bg-indigo-50 text-primary-text flex items-center justify-center font-bold">
                    <Users className="w-3.5 h-3.5" />
                  </div>
                  <span>Contact & Address Details</span>
                </div>

                <div className="space-y-3 text-xs sm:text-[13px]">
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-slate-400 font-medium shrink-0">Contact Person</span>
                    <span className="font-bold text-slate-800 text-right">{viewingOrg.contactPerson || '-'}</span>
                  </div>

                  {/* Contact Phone */}
                  <div className="flex items-center justify-between gap-4 pt-2.5 border-t border-slate-100">
                    <span className="text-slate-400 font-medium shrink-0">Contact Phone</span>
                    <span className="font-bold text-slate-800 text-right">{formatPhoneNumber(viewingOrg.phone) || spacePhoneCode(viewingOrg.phone, dialCodes) || '-'}</span>
                  </div>

                  {/* WhatsApp Number */}
                  <div className="flex items-center justify-between gap-4 pt-2.5 border-t border-slate-100">
                    <span className="text-slate-400 font-medium shrink-0">WhatsApp Number</span>
                    <span className="font-bold text-slate-800 text-right">{formatPhoneNumber(viewingOrg.whatsapp || viewingOrg.phone) || spacePhoneCode(viewingOrg.whatsapp || viewingOrg.phone, dialCodes) || '-'}</span>
                  </div>

                  {/* Official Email */}
                  <div className="flex items-center justify-between gap-4 pt-2.5 border-t border-slate-100">
                    <span className="text-slate-400 font-medium shrink-0">Official Email</span>
                    <span className="font-bold text-slate-800 text-right break-all">{viewingOrg.email || '-'}</span>
                  </div>

                  {/* Registered Address */}
                  <div className="flex items-start justify-between gap-4 pt-2.5 border-t border-slate-100">
                    <span className="text-slate-400 font-medium shrink-0">Address</span>
                    <span className="font-bold text-slate-800 text-right leading-snug">{viewingOrg.address || viewingOrg.location || '-'}</span>
                  </div>

                  {/* Login user of the sub-organization (from the detail call) */}
                  {viewingSubOrg && viewingOrg.adminEmail && (
                    <div className="flex items-start justify-between gap-4 pt-2.5 border-t border-slate-100">
                      <span className="text-slate-400 font-medium shrink-0">Admin Login</span>
                      <span className="font-bold text-slate-800 text-right leading-snug break-all">{viewingOrg.adminEmail}</span>
                    </div>
                  )}
                  {viewingSubOrg && (
                    <div className="flex items-center justify-between gap-4 pt-2.5 border-t border-slate-100">
                      <span className="text-slate-400 font-medium shrink-0">Branches</span>
                      <span className="font-bold text-slate-800 text-right">{viewingOrg.branchesCount ?? 0}</span>
                    </div>
                  )}

                  {/* Sub-Organization Support (Super Admin Only, Parent Organization view) */}
                  {isSuperAdmin && !viewingSubOrg && (
                    <div className="flex items-center justify-between gap-4 pt-2.5 border-t border-slate-100">
                      <span className="text-slate-400 font-medium shrink-0">Sub-Org Support</span>
                      <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-xs font-bold border ${viewingOrg.subOrganizationSupport
                        ? 'bg-purple-50 text-primary-text border-purple-200'
                        : 'bg-slate-100 text-slate-600 border-slate-200'
                        }`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${viewingOrg.subOrganizationSupport ? 'bg-primary' : 'bg-slate-400'}`} />
                        {viewingOrg.subOrganizationSupport ? 'Enabled' : 'Disabled'}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Footer Buttons */}
            <div className="pt-4 flex justify-end items-center gap-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setViewingOrg(null)}
                className="h-10 px-4 rounded-xl border border-slate-200 hover:border-slate-300 text-xs sm:text-[13px] font-bold text-slate-600 hover:bg-slate-50 hover:text-slate-800 transition-all cursor-pointer shadow-2xs flex items-center gap-2"
              >
                <X className="w-4 h-4 text-slate-500" />
                <span>Close</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const orgToEdit = viewingOrg;
                  setViewingOrg(null);
                  handleOpenEditModal(orgToEdit);
                }}
                className="h-10 px-5 rounded-xl bg-primary hover:bg-primary text-white text-xs sm:text-[13px] font-bold shadow-md hover:shadow-lg transition-all active:scale-[0.98] cursor-pointer flex items-center gap-2"
              >
                <Edit2 className="w-4 h-4" />
                <span>Edit Organization</span>
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* Reusable Confirmation Modal: Suspend / Inactive / Delete */}
      <ConfirmationModal
        isOpen={!!confirmAction}
        onClose={() => setConfirmAction(null)}
        type={confirmAction?.type}
        itemTypeLabel={isSubOrgMode ? 'Sub Organization' : 'Organization'}
        itemName={confirmAction?.orgName}
        title={
          !confirmAction || confirmAction.type === 'Delete'
            ? undefined
            : confirmAction.type === 'Suspend'
              ? `${toApiStatus(confirmAction.currentStatus) === 'Suspended' ? 'Resume' : 'Suspend'} ${isSubOrgMode ? 'Sub Organization' : 'Organization'}`
              : `${confirmAction.currentStatus === 'Inactive' ? 'Activate' : 'Deactivate'} ${isSubOrgMode ? 'Sub Organization' : 'Organization'}`
        }
        description={
          !confirmAction || confirmAction.type === 'Delete' ? undefined : (
            <>
              Are you sure you want to{' '}
              {nextStatus(confirmAction.type, toApiStatus(confirmAction.currentStatus)) === 'Active' ? 'resume' : 'mark'}{' '}
              <span className="font-semibold text-slate-700">{confirmAction.orgName}</span>{' '}
              as {nextStatus(confirmAction.type, toApiStatus(confirmAction.currentStatus))}?
            </>
          )
        }
        confirmButtonText={
          confirmAction && confirmAction.type !== 'Delete'
            ? confirmButtonLabel(confirmAction.type, toApiStatus(confirmAction.currentStatus))
            : undefined
        }
        isLoading={isProcessingAction}
        onConfirm={async () => {
          if (!confirmAction) return;
          if (confirmAction.type === 'Delete') {
            await handleDeleteOrganization(confirmAction.orgId, confirmAction.orgName);
          } else {
            const target = nextStatus(confirmAction.type, toApiStatus(confirmAction.currentStatus));
            // The organizations API names the status "Suspend"; sub-organizations get "Suspended" in handleUpdateStatus.
            await handleUpdateStatus(confirmAction.orgId, target === 'Suspended' ? 'Suspend' : target);
            setConfirmAction(null);
          }
        }}
      />
    </div>
  );
};
