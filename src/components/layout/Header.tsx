import React, { useState, useRef, useEffect, useMemo } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useAuthStore } from '../../store/useAuthStore';
import {
  Bell,
  CheckCircle2,
  AlertCircle,
  Clock,
  Repeat,
  Menu,
  User,
  Users,
  Settings,
  LogOut,
  Building2,
  ChevronDown,
  MapPin,
  Check,
  ShieldCheck,
  Sparkles,
  KeyRound,
  UsersRound,
  ShoppingCart,
  RotateCcw,
} from 'lucide-react';

import { api } from '../../services/api';
import { Branch } from '../../types';
import { normalizeSuite, readSuiteMap } from '../../utils/branchSuite';
import { subOrganizationApi, branchApi, clientProductApi, getStoredOrganizationId, commerceInvoiceApi } from '../../api';
import { useActiveOrgType } from '../../hooks/useActiveOrgType';
import { formatDateTimeAmPm } from '../../api/platform/adminNotificationApi';
import { IconButton, PipelineLines, Segmented } from '../../ui/ui';
import { Dialog } from '../../ui/dialog';
import { useTheme } from '../../theme/ThemeContext';

// Helper to safely extract a normalized string from primitive or object values (e.g. organizationType)
const normalizeTypeString = (val: any): string => {
  if (val == null) return '';
  if (typeof val === 'string') return val.trim();
  if (typeof val === 'object') {
    const candidate =
      val.name ||
      val.type ||
      val.title ||
      val.organizationType ||
      val.organizationTypeName ||
      val.value ||
      val.label;
    if (typeof candidate === 'string') return candidate.trim();
    if (candidate != null && typeof candidate === 'object') {
      return normalizeTypeString(candidate);
    }
    if (candidate != null) return String(candidate).trim();
    return '';
  }
  return String(val).trim();
};

// Helper to extract the branch location only (e.g., Chennai, Rasipuram, Coimbatore)
const getBranchLocationName = (name: string, location?: string, city?: string) => {
  if (!name || name === 'All' || name === 'All Branches') return 'All';

  // 1. Prioritize explicit location or city field from the branch record
  const rawLoc = (location || city || '').trim();
  if (rawLoc && !['all', 'n/a', 'na', 'none', '-', 'direct organization'].includes(rawLoc.toLowerCase())) {
    // If comma-separated (e.g. "Rasipuram, Namakkal"), take primary location
    const firstPart = rawLoc.split(/[,/\\-]/)[0].trim();
    const cleanWord = firstPart.replace(/\b(Branch|City|Office|Campus)\b/gi, '').trim();
    const candidate = cleanWord || firstPart;
    if (candidate && candidate.length > 1) {
      return candidate.charAt(0).toUpperCase() + candidate.slice(1);
    }
  }

  // 2. Comprehensive check for known locations/cities across Tamil Nadu & Indian hubs
  const knownPlaces = [
    'Chennai', 'Rasipuram', 'Bangalore', 'Coimbatore', 'Mumbai', 'Hyderabad',
    'Kochi', 'Delhi', 'Pune', 'Kolkata', 'Madurai', 'Trichy', 'Salem',
    'Namakkal', 'Erode', 'Tirupur', 'Tirunelveli', 'Vellore', 'Thanjavur',
    'Karur', 'Dindigul', 'Nagercoil', 'Kanchipuram', 'Hosur', 'Pondicherry',
    'Cuddalore', 'Villupuram', 'Kumbakonam', 'Tuticorin', 'Thoothukudi',
    'Tirupati', 'Noida', 'Gurgaon', 'Ahmedabad', 'Mysore'
  ];
  for (const place of knownPlaces) {
    if (
      name.toLowerCase().includes(place.toLowerCase()) ||
      (rawLoc && rawLoc.toLowerCase().includes(place.toLowerCase()))
    ) {
      return place;
    }
  }

  // 3. If location is embedded in name after hyphen, slash, comma, or in parentheses
  // e.g. "NextGen - Rasipuram", "NextGen (Rasipuram)"
  if (name.includes('-')) {
    const parts = name.split('-');
    const afterDash = parts[parts.length - 1].trim();
    const clean = afterDash.replace(/\b(Branch|Office|Campus|HQ)\b/gi, '').trim();
    if (clean && clean.length > 1) {
      return clean.charAt(0).toUpperCase() + clean.slice(1);
    }
  }

  const parenMatch = name.match(/\(([^)]+)\)/);
  if (parenMatch && parenMatch[1]) {
    const inParen = parenMatch[1].trim();
    const clean = inParen.replace(/\b(Branch|Office|Campus)\b/gi, '').trim();
    if (clean && clean.length > 1) {
      return clean.charAt(0).toUpperCase() + clean.slice(1);
    }
  }

  // 4. Strip generic branch/org suffix words if any
  const stripped = name
    .replace(/\b(Branch|Main Branch|Regional Office|Office|Campus|Center|Centre)\b/gi, '')
    .trim();
  if (stripped && stripped.length > 1) {
    return stripped.charAt(0).toUpperCase() + stripped.slice(1);
  }

  return name;
};

interface HeaderProps {
  currentTab?: string;
  onSelectTab?: (tab: string) => void;
  onToggleSidebar?: () => void;
  onOpenAddLead?: () => void;
  onOpenCreateTask?: () => void;
  onOpenCreateContent?: () => void;
  onOpenQuickModal?: (modalType: 'lead' | 'task' | 'content' | 'onboarding') => void;
  searchQuery?: string;
  onSearchChange?: (q: string) => void;
}

export const Header: React.FC<HeaderProps> = ({
  currentTab,
  onSelectTab,
  onToggleSidebar,
  onOpenAddLead,
  onOpenCreateTask,
  onOpenCreateContent,
  onOpenQuickModal,
  searchQuery = '',
  onSearchChange,
}) => {
  const {
    currentUser,
    role,
    isAdmin,
    isSuperAdmin,
    isOrgSuperAdmin,
    reminders,
    unreadRemindersCount,
    markReminderCompleted,
    refreshReminders,
    logout,
    showToast,
  } = useAuth();
  const { preference: themePreference, setPreference: setThemePreference } = useTheme();

  const location = useLocation();
  const navigate = useNavigate();

  const userRole = (currentUser?.role || role || '').toString().toUpperCase();
  const isBranchAdmin =
    (userRole === 'BRANCH_ADMIN' ||
      userRole === 'BRANCHADMIN' ||
      currentUser?.email?.toLowerCase() === 'branchadmin@gmail.com') &&
    userRole !== 'ORG_ADMIN' &&
    userRole !== 'ORGADMIN' &&
    userRole !== 'ADMIN' &&
    userRole !== 'SUPER_ADMIN' &&
    userRole !== 'SUPERADMIN';

  const isOrgAdmin =
    isOrgSuperAdmin ||
    userRole === 'ORG_ADMIN' ||
    userRole === 'ORGADMIN' ||
    userRole === 'ADMIN' ||
    currentUser?.email?.toLowerCase() === 'orgadmin@gmail.com' ||
    currentUser?.email?.toLowerCase() === 'orgsuperadmin@gmail.com';

  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [notifTab, setNotifTab] = useState<'app' | 'transactions'>('app');
  const [recentTxnNotifs, setRecentTxnNotifs] = useState<Array<{ id: string; no: string; party: string; amount: number; date: string }>>([]);
  const [isUserSwitcherOpen, setIsUserSwitcherOpen] = useState(false);
  const [isBranchDropdownOpen, setIsBranchDropdownOpen] = useState(false);
  const [isSubOrgDropdownOpen, setIsSubOrgDropdownOpen] = useState(false);
  const [isOrgDropdownOpen, setIsOrgDropdownOpen] = useState(false);
  const [isProductDropdownOpen, setIsProductDropdownOpen] = useState(false);
  const [isOrgTypeDropdownOpen, setIsOrgTypeDropdownOpen] = useState(false);

  // Organization Types for Org Super Admin
  const orgTypeOptions = [
    { id: 'client_management', name: 'Client Management' },
    { id: 'sales_management', name: 'Sales Management' },
  ];

  const {
    activeOrgType,
    setOrgType,
    isSaleManagement,
    isClientManagement,
    isAll: isOrgAll,
    isSaleOnly,
    isClientOnly,
  } = useActiveOrgType();

  // The bell and the Reminders page list the notifications of the active management type.
  const notificationType = isSaleManagement ? 'SALES' : 'CLIENT';
  useEffect(() => {
    refreshReminders(notificationType);
    // Poll every 5 minutes while the tab is active
    const timer = setInterval(() => {
      if (!document.hidden) refreshReminders(notificationType);
    }, 5 * 60 * 1000);
    return () => {
      clearInterval(timer);
    };
  }, [notificationType, currentUser?.id]);

  const selectedOrgType = activeOrgType;
  const orgCaps = {
    isAll: isOrgAll,
    isSaleOnly,
    isClientOnly,
  };

  // 1. Organization selector state
  const [selectedOrg, setSelectedOrg] = useState<string>(() => {
    if (isOrgSuperAdmin || isOrgAdmin) {
      const savedOrgSuper = localStorage.getItem('active_organization_orgsuperadmin');
      if (savedOrgSuper && savedOrgSuper !== 'All' && !savedOrgSuper.toLowerCase().includes('yaa connect')) {
        return savedOrgSuper;
      }
      return currentUser?.name || 'Yaa Creations';
    }
    const saved = localStorage.getItem('active_organization');
    if (saved) return saved;
    return currentUser?.name || 'All';
  });

  const isSalesMode = isSaleManagement;

  // Track trigger events
  const [subOrgChangeTrigger, setSubOrgChangeTrigger] = useState(0);
  const [branchChangeTrigger, setBranchChangeTrigger] = useState(0);

  useEffect(() => {
    const handleSubOrgChanged = () => setSubOrgChangeTrigger((prev) => prev + 1);
    const handleBranchesChanged = () => setBranchChangeTrigger((prev) => prev + 1);

    window.addEventListener('orgChanged', handleSubOrgChanged);
    window.addEventListener('organizationsChanged', handleSubOrgChanged);
    window.addEventListener('subOrganizationsChanged', handleSubOrgChanged);
    window.addEventListener('branchesChanged', handleBranchesChanged);
    window.addEventListener('storage', handleSubOrgChanged);

    return () => {
      window.removeEventListener('orgChanged', handleSubOrgChanged);
      window.removeEventListener('organizationsChanged', handleSubOrgChanged);
      window.removeEventListener('subOrganizationsChanged', handleSubOrgChanged);
      window.removeEventListener('branchesChanged', handleBranchesChanged);
      window.removeEventListener('storage', handleSubOrgChanged);
    };
  }, []);

  // 2. Fetch API Sub-Organizations (Real API only)
  const [apiSubOrgs, setApiSubOrgs] = useState<{ id: string; name: string; organizationType?: string; subOrganizationType?: any }[]>([]);

  useEffect(() => {
    if (isSuperAdmin) return;
    let isMounted = true;
    const fetchApiSubOrgs = async () => {
      try {
        const activeOrgId = currentUser?.organizationId || getStoredOrganizationId();
        if (!activeOrgId || activeOrgId === '11111111-1111-4111-8111-111111111111') {
          return;
        }
        const res = await subOrganizationApi.getSubOrganizations(
          {
            page_no: 1,
            page_size: 100,
            pagination_required: 'false',
          },
          activeOrgId
        );
        if (isMounted && res && Array.isArray(res.data)) {
          const mapped = res.data.map((item: any) => ({
            id: item.id,
            name: typeof item.name === 'string' ? item.name : String(item.name || ''),
            subOrganizationType: item.subOrganizationType ?? item.sub_organization_type,
            organizationType: normalizeTypeString(item.organizationType || item.organizationTypeName),
          }));
          setApiSubOrgs(mapped);
        }
      } catch (err) {
        // Fallback gracefully
      }
    };
    fetchApiSubOrgs();
    return () => {
      isMounted = false;
    };
  }, [subOrgChangeTrigger, currentUser, isSuperAdmin]);

  // Clean sub-organization options strictly from API
  const subOrgOptions = useMemo(() => {
    const list: { id: string; name: string; organizationType?: string }[] = [
      { id: 'all', name: 'All' },
    ];
    const isSales = isSalesMode;
    const seenNames = new Set<string>(['all']);

    const isMatch = (sub: { subOrganizationType?: any; organizationType?: any }) => {
      const code = Number(sub.subOrganizationType);
      // Explicit numeric typing: 1 = Client Management, 2 = Sales Management, 3 = Both
      if (code === 3) return true;
      if (code === 1) return !isSales;
      if (code === 2) return isSales;

      // Textual fallback
      const t = String(normalizeTypeString(sub.organizationType) || '').toLowerCase();
      if (t.includes('both') || t.includes('all')) return true;
      if (isSales) {
        return t.includes('sale');
      } else {
        return t.includes('client');
      }
    };

    apiSubOrgs.forEach((s) => {
      const sName = typeof s.name === 'string' ? s.name : String(s.name || '');
      const lower = sName.toLowerCase().trim();
      if (isMatch(s) && lower && !seenNames.has(lower)) {
        seenNames.add(lower);
        list.push({
          id: s.id,
          name: sName.trim(),
          organizationType: isSales ? 'Sales Management' : 'Client Management',
        });
      }
    });

    return list;
  }, [isSalesMode, apiSubOrgs]);

  const [selectedSubOrg, setSelectedSubOrg] = useState<string>(() => {
    const isSales = normalizeTypeString(selectedOrgType).toLowerCase().includes('sale');
    const savedKey = isSales ? 'active_sub_organization_sales' : 'active_sub_organization_client';
    return localStorage.getItem(savedKey) || localStorage.getItem('active_sub_organization') || 'All';
  });

  useEffect(() => {
    const savedKey = isSalesMode ? 'active_sub_organization_sales' : 'active_sub_organization_client';
    const saved = localStorage.getItem(savedKey) || 'All';
    setSelectedSubOrg(saved);
    localStorage.setItem('active_sub_organization', saved);
    syncAppliedRef.current = true;
  }, [isSalesMode]);

  // Resolve active sub-organization ID
  const currentSubOrgId = useMemo(() => {
    if (!selectedSubOrg || selectedSubOrg === 'All') return undefined;
    const match = subOrgOptions.find((s) => (s.name || '').toLowerCase() === (selectedSubOrg || '').toLowerCase());
    return match && match.id !== 'all' ? match.id : undefined;
  }, [selectedSubOrg, subOrgOptions]);

  /**
   * The filter that is actually in effect (sent with API calls and broadcast to the pages). The dropdowns only
   * change the draft (selectedSubOrg / selectedBranch / selectedProduct); Apply copies the draft here, Reset clears it.
   */
  const [applied, setApplied] = useState<{
    sub?: string;
    subName: string;
    branch?: string;
    branchName: string;
    product?: string;
    productName: string;
  }>({ subName: 'All', branchName: 'All', productName: 'All' });
  // True until the saved filter has been resolved to ids (first load, or after switching Sales / Client).
  const syncAppliedRef = useRef(true);

  const lastBroadcastRef = useRef<{ id?: string; name?: string; isSales?: boolean }>({});

  // Keep active_sub_organization_id persisted and broadcast when resolved on mount/refresh
  useEffect(() => {
    if (isSuperAdmin) return;
    const last = lastBroadcastRef.current;
    if (last.id === applied.sub && last.name === applied.subName && last.isSales === isSalesMode) {
      return;
    }
    lastBroadcastRef.current = { id: applied.sub, name: applied.subName, isSales: isSalesMode };

    if (applied.sub) {
      localStorage.setItem('active_sub_organization_id', applied.sub);
      window.dispatchEvent(
        new CustomEvent('subOrgChanged', {
          detail: {
            name: applied.subName,
            id: applied.sub,
            subOrganizationId: applied.sub,
            organizationType: isSalesMode ? 'Sales Management' : 'Client Management',
          },
        })
      );
    } else if (applied.subName === 'All') {
      localStorage.removeItem('active_sub_organization_id');
    }
  }, [applied.sub, applied.subName, isSalesMode, isSuperAdmin]);
  useEffect(() => {
    if (applied.sub) {
      localStorage.setItem('active_sub_organization_id', applied.sub);
      if (isSalesMode) {
        localStorage.setItem('active_sub_organization_id_sales', applied.sub);
      }
    } else {
      localStorage.removeItem('active_sub_organization_id');
      if (isSalesMode) {
        localStorage.removeItem('active_sub_organization_id_sales');
      }
    }
  }, [applied.sub, isSalesMode]);

  // 3. Fetch API Branches filtered by active sub-organization (Real API only)
  const [apiBranches, setApiBranches] = useState<Branch[]>([]);

  useEffect(() => {
    if (isSuperAdmin) return;
    let isMounted = true;
    const fetchApiBranches = async () => {
      try {
        const activeOrgId = currentUser?.organizationId || getStoredOrganizationId();
        const res = await branchApi.getBranches(
          {
            page_no: 1,
            page_size: 100,
            pagination_required: 'false',
            organization_id: activeOrgId || undefined,
          },
          activeOrgId || undefined
        );

        if (isMounted && res && Array.isArray(res.data)) {
          const mapped: Branch[] = res.data.map((item: any) => ({
            id: item.id || '',
            name: item.name || '',
            code: item.code || item.id || '',
            createdAt: item.createdAt || '',
            location:
              item.location ||
              item.city ||
              item.branch_location ||
              item.branchLocation ||
              item.address ||
              item.location_name ||
              '',
            city:
              item.city ||
              item.location ||
              item.branch_location ||
              '',
            // The API may send the type as a name or as 1 / 2 / 3; normalizeSuite reads both
            organizationType:
              normalizeSuite(item.organizationType ?? item.organization_type ?? item.branchType ?? item.organizationTypeName) || '',
            status: item.status || 'Active',
            subOrganizationId:
              item.subOrganizationId ||
              item.sub_organization_id ||
              item.subOrganization?.id ||
              '',
          }));
          setApiBranches(mapped);
        } else if (isMounted) {
          setApiBranches([]);
        }
      } catch (err) {
        if (isMounted) setApiBranches([]);
      }
    };
    fetchApiBranches();
    return () => {
      isMounted = false;
    };
  }, [branchChangeTrigger, currentUser, isSalesMode, isSuperAdmin]); // not keyed on the draft: choosing a sub-organization filters this list locally, with no API call

  const branches = useMemo<Branch[]>(() => {
    // Same rule as the Branches page: the branch's own type, else the type remembered for it,
    // else the type of its sub-organization. "All" belongs to both Client and Sales Management.
    const suiteMap = readSuiteMap();
    const isMatch = (b: Branch) => {
      let suite = (normalizeSuite(b.organizationType) || suiteMap[b.id] || '').toLowerCase();
      if (!suite) {
        const sub = apiSubOrgs.find((s) => s.id === b.subOrganizationId);
        if (sub) {
          const code = Number(sub.subOrganizationType);
          suite =
            code === 1 ? 'client' : code === 2 ? 'sales' : code === 3 ? 'all' : (normalizeSuite(sub.organizationType) || '').toLowerCase();
        }
      }
      if (suite === 'all') return true;
      return isSalesMode ? suite.includes('sale') : suite.includes('client');
    };
    return apiBranches.filter((b) => {
      if (!isMatch(b)) return false;
      // When a specific sub-organization is selected in the header, ONLY show branches of that sub-organization
      if (currentSubOrgId) {
        return b.subOrganizationId === currentSubOrgId;
      }
      return true;
    });
  }, [isSalesMode, apiBranches, apiSubOrgs, currentSubOrgId]);

  const branchOptions = useMemo(() => {
    const list: { id: string; name: string; fullBranchName: string; location?: string }[] = [
      { id: 'all', name: 'All', fullBranchName: 'All' },
    ];
    const seenNames = new Set<string>(['all']);

    branches.forEach((b) => {
      const locName = getBranchLocationName(b.name, b.location, b.city);
      if (!seenNames.has(locName.toLowerCase())) {
        seenNames.add(locName.toLowerCase());
        list.push({
          id: b.id,
          name: locName,
          fullBranchName: b.name,
          location: b.location || b.city,
        });
      }
    });
    return list;
  }, [branches]);

  const [selectedBranch, setSelectedBranch] = useState<string>(() => {
    const isSales = normalizeTypeString(selectedOrgType).toLowerCase().includes('sale');
    const savedKey = isSales ? 'active_branch_sales' : 'active_branch_client';
    return localStorage.getItem(savedKey) || localStorage.getItem('active_branch') || 'All';
  });

  useEffect(() => {
    const savedKey = isSalesMode ? 'active_branch_sales' : 'active_branch_client';
    const saved = localStorage.getItem(savedKey) || 'All';
    setSelectedBranch(saved);
    localStorage.setItem('active_branch', saved);
    syncAppliedRef.current = true;
  }, [isSalesMode]);

  // Resolve active branch ID
  const currentBranchId = useMemo(() => {
    if (!selectedBranch || selectedBranch === 'All') return undefined;
    const match = branchOptions.find(
      (b) =>
        (b.name || '').toLowerCase() === (selectedBranch || '').toLowerCase() ||
        (b.fullBranchName || '').toLowerCase() === (selectedBranch || '').toLowerCase() ||
        (b.location && (b.location || '').toLowerCase() === (selectedBranch || '').toLowerCase())
    );
    return match && match.id !== 'all' ? match.id : undefined;
  }, [selectedBranch, branchOptions]);

  useEffect(() => {
    if (applied.branch) {
      localStorage.setItem('active_branch_id', applied.branch);
      if (isSalesMode) {
        localStorage.setItem('active_branch_id_sales', applied.branch);
      }
    } else {
      localStorage.removeItem('active_branch_id');
      if (isSalesMode) {
        localStorage.removeItem('active_branch_id_sales');
      }
    }
  }, [applied.branch, isSalesMode]);

  // 4. Fetch Products filtered by active branch & sub-organization (Real API only)
  const [productsList, setProductsList] = useState<any[]>([]);

  useEffect(() => {
    if (isSuperAdmin || isSalesMode) return;
    let isMounted = true;
    const fetchApiProducts = async () => {
      try {
        const activeOrgId = currentUser?.organizationId || getStoredOrganizationId();
        const res = await clientProductApi.getProducts(
          {
            page: 1,
            limit: 100,
            organizationId: activeOrgId || undefined,
          },
          activeOrgId || undefined
        );

        if (isMounted && res && Array.isArray(res.data)) {
          setProductsList(res.data);
        } else if (isMounted) {
          setProductsList([]);
        }
      } catch (err) {
        if (isMounted) setProductsList([]);
      }
    };
    fetchApiProducts();
    return () => {
      isMounted = false;
    };
  }, [currentUser, isSuperAdmin, isSalesMode]); // loaded once; the branch / sub-organization choice filters it locally

  const productOptions = useMemo(() => {
    const list: { id: string; name: string }[] = [{ id: 'all', name: 'All' }];
    const seen = new Set<string>(['all']);
    productsList.forEach((item) => {
      // Follow the draft choice in the header without another API call.
      if (currentBranchId) {
        if ((item.branchId || item.branch?.id) !== currentBranchId) return;
      } else if (currentSubOrgId) {
        if ((item.subOrganizationId || item.branch?.subOrganizationId) !== currentSubOrgId) return;
      }
      const itemName = (item.name || '').trim();
      if (itemName && !seen.has(itemName.toLowerCase())) {
        seen.add(itemName.toLowerCase());
        list.push({ id: item.id || itemName, name: itemName });
      }
    });
    return list;
  }, [productsList, currentBranchId, currentSubOrgId]);

  const [selectedProduct, setSelectedProduct] = useState<string>(() => {
    return localStorage.getItem('active_product') || 'All';
  });

  const currentProductId = useMemo(() => {
    if (!selectedProduct || selectedProduct === 'All') return undefined;
    const match = productOptions.find((x) => x.name.toLowerCase() === selectedProduct.toLowerCase());
    return match && match.id !== 'all' ? match.id : undefined;
  }, [selectedProduct, productOptions]);

  // Keep branch & product valid when options change
  useEffect(() => {
    if (selectedBranch !== 'All' && branchOptions.length > 0) {
      const exists = branchOptions.some(
        (b) =>
          b.name.toLowerCase() === selectedBranch.toLowerCase() ||
          b.fullBranchName?.toLowerCase() === selectedBranch.toLowerCase() ||
          (b.location && b.location.toLowerCase() === selectedBranch.toLowerCase())
      );
      if (!exists) {
        setSelectedBranch('All');
        localStorage.setItem('active_branch', 'All');
      }
    }
  }, [branchOptions, selectedBranch]);

  useEffect(() => {
    if (selectedProduct !== 'All' && productOptions.length > 0) {
      const exists = productOptions.some(
        (p) => p.name.toLowerCase() === selectedProduct.toLowerCase()
      );
      if (!exists) {
        setSelectedProduct('All');
        localStorage.setItem('active_product', 'All');
      }
    }
  }, [productOptions, selectedProduct]);

  // Dropdowns only change the draft; the filter takes effect when Apply is pressed.
  const handleSelectSubOrg = (subOrgName: string) => {
    setSelectedSubOrg(subOrgName);
    // The branch and product lists depend on the sub-organization, so they start over.
    setSelectedBranch('All');
    setSelectedProduct('All');
    setIsSubOrgDropdownOpen(false);
    // Clear branch IDs immediately from localStorage so other tabs don't query mismatched branch + sub-org
    localStorage.setItem('active_branch', 'All');
    localStorage.removeItem('active_branch_id');
    if (isSalesMode) {
      localStorage.setItem('active_branch_sales', 'All');
      localStorage.removeItem('active_branch_id_sales');
    }
  };

  const handleSelectBranch = (branchName: string) => {
    setSelectedBranch(branchName);
    setSelectedProduct('All');
    setIsBranchDropdownOpen(false);
  };

  const handleSelectProduct = (productName: string) => {
    setSelectedProduct(productName);
    setIsProductDropdownOpen(false);
  };

  // Resolve the draft names to ids and make them the active filter.
  const commitFilters = (subName: string, branchName: string, productName: string) => {
    const subMatch = subOrgOptions.find((x) => x.name.toLowerCase() === subName.toLowerCase());
    const subId = subMatch && subMatch.id !== 'all' ? subMatch.id : undefined;
    const branchMatch = branchOptions.find(
      (b) =>
        b.name.toLowerCase() === branchName.toLowerCase() ||
        b.fullBranchName?.toLowerCase() === branchName.toLowerCase() ||
        (b.location && b.location.toLowerCase() === branchName.toLowerCase())
    );
    const branchId = branchMatch && branchMatch.id !== 'all' ? branchMatch.id : undefined;
    const prodMatch = productOptions.find((x) => x.name.toLowerCase() === productName.toLowerCase());
    const prodId = prodMatch && prodMatch.id !== 'all' ? prodMatch.id : undefined;

    const modeSuffix = isSalesMode ? 'sales' : 'client';
    localStorage.setItem('active_sub_organization', subName);
    localStorage.setItem(`active_sub_organization_${modeSuffix}`, subName);
    localStorage.setItem('active_branch', branchName);
    localStorage.setItem(`active_branch_${modeSuffix}`, branchName);
    localStorage.setItem('active_product', productName);
    if (prodId) localStorage.setItem('active_product_id', prodId);
    else localStorage.removeItem('active_product_id');
    if (branchId) localStorage.setItem('active_branch_id', branchId);
    else localStorage.removeItem('active_branch_id');
    if (subId) localStorage.setItem('active_sub_organization_id', subId);
    else localStorage.removeItem('active_sub_organization_id');

    const subChanged = subId !== applied.sub || subName !== applied.subName;
    const branchChanged = branchId !== applied.branch || branchName !== applied.branchName;
    const productChanged = prodId !== applied.product || productName !== applied.productName;

    setApplied({ sub: subId, subName, branch: branchId, branchName, product: prodId, productName });

    if (subChanged) {
      window.dispatchEvent(
        new CustomEvent('subOrgChanged', {
          detail: {
            name: subName,
            id: subId,
            subOrganizationId: subId,
            organizationType: isSalesMode ? 'Sales Management' : 'Client Management',
          },
        })
      );
    }
    if (subChanged || branchChanged) {
      window.dispatchEvent(
        new CustomEvent('branchChanged', {
          detail: { branch: branchName, name: branchName, id: branchId, branchId },
        })
      );
    }
    if (subChanged || branchChanged || productChanged) {
      window.dispatchEvent(
        new CustomEvent('productChanged', {
          detail: { product: productName, name: productName, id: prodId, productId: prodId },
        })
      );
    }
    return subChanged || branchChanged || productChanged;
  };

  const handleApplyFilters = () => {
    setIsSubOrgDropdownOpen(false);
    setIsBranchDropdownOpen(false);
    setIsProductDropdownOpen(false);
    commitFilters(selectedSubOrg, selectedBranch, selectedProduct);
  };

  const handleResetFilters = () => {
    setIsSubOrgDropdownOpen(false);
    setIsBranchDropdownOpen(false);
    setIsProductDropdownOpen(false);
    setSelectedSubOrg('All');
    setSelectedBranch('All');
    setSelectedProduct('All');
    commitFilters('All', 'All', 'All');
  };

  // Resolve the saved filter into the applied one on first load and after switching Sales / Client.
  useEffect(() => {
    if (!syncAppliedRef.current) return;
    const subOk = selectedSubOrg === 'All' || !!currentSubOrgId;
    const branchOk = selectedBranch === 'All' || !!currentBranchId;
    const productOk = isSalesMode || isSuperAdmin || selectedProduct === 'All' || !!currentProductId;
    if (!(subOk && branchOk && productOk)) return;
    syncAppliedRef.current = false;
    setApplied({
      sub: currentSubOrgId,
      subName: selectedSubOrg,
      branch: currentBranchId,
      branchName: selectedBranch,
      product: currentProductId,
      productName: selectedProduct,
    });
  }, [selectedSubOrg, selectedBranch, selectedProduct, currentSubOrgId, currentBranchId, currentProductId, isSalesMode, isSuperAdmin]);

  const filterButtons = (
    <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
      <button
        type="button"
        onClick={handleApplyFilters}
        className="inline-flex items-center gap-1.5 h-8 sm:h-9 px-2.5 md:px-3 bg-highlight text-on-highlight text-xs font-bold rounded-sm transition-transform active:scale-[0.97] cursor-pointer"
        title="Apply the selected sub-organization, branch and product"
        aria-label="Apply filters"
      >
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
        <span className="hidden md:inline">Apply</span>
      </button>
      <button
        type="button"
        onClick={handleResetFilters}
        className="inline-flex items-center gap-1.5 h-8 sm:h-9 px-2.5 md:px-3 bg-white/15 hover:bg-white/20 border border-white/35 text-white text-xs font-semibold rounded-sm transition-colors cursor-pointer"
        title="Reset to All"
        aria-label="Reset filters"
      >
        <RotateCcw className="w-3.5 h-3.5 shrink-0" />
        <span className="hidden md:inline">Reset</span>
      </button>
    </div>
  );

  const notifRef = useRef<HTMLDivElement>(null);
  const userRef = useRef<HTMLDivElement>(null);
  const branchRef = useRef<HTMLDivElement>(null);
  const subOrgRef = useRef<HTMLDivElement>(null);
  const orgRef = useRef<HTMLDivElement>(null);
  const prodRef = useRef<HTMLDivElement>(null);
  const orgTypeRef = useRef<HTMLDivElement>(null);

  // Close dropdowns on outside click
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(event.target as Node)) {
        setIsNotificationsOpen(false);
      }
      if (userRef.current && !userRef.current.contains(event.target as Node)) {
        setIsUserSwitcherOpen(false);
      }
      if (subOrgRef.current && !subOrgRef.current.contains(event.target as Node)) {
        setIsSubOrgDropdownOpen(false);
      }
      if (branchRef.current && !branchRef.current.contains(event.target as Node)) {
        setIsBranchDropdownOpen(false);
      }
      if (orgRef.current && !orgRef.current.contains(event.target as Node)) {
        setIsOrgDropdownOpen(false);
      }
      if (prodRef.current && !prodRef.current.contains(event.target as Node)) {
        setIsProductDropdownOpen(false);
      }
      if (orgTypeRef.current && !orgTypeRef.current.contains(event.target as Node)) {
        setIsOrgTypeDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Only sync suite mode if user navigates to an exclusive suite-specific sub-route via actual URL change
  const lastPathRef = useRef(location.pathname);
  useEffect(() => {
    const isNewPath = lastPathRef.current !== location.pathname;
    lastPathRef.current = location.pathname;
    if (!isNewPath) return;

    if (location.pathname.startsWith('/sale-management')) {
      if (isClientOnly) {
        navigate('/');
      } else if (!isSaleManagement) {
        setOrgType('Sales Management');
      }
    } else if (
      location.pathname.startsWith('/leads') ||
      location.pathname.startsWith('/quotes') ||
      location.pathname.startsWith('/proforma') ||
      location.pathname.startsWith('/sales') ||
      location.pathname.startsWith('/customers') ||
      location.pathname.startsWith('/digital-marketing') ||
      location.pathname.startsWith('/content') ||
      location.pathname.startsWith('/tasks') ||
      location.pathname.startsWith('/payments') ||
      location.pathname.startsWith('/subscriptions')
    ) {
      if (isSaleOnly) {
        navigate('/sale-management');
      } else if (isSaleManagement) {
        setOrgType('Client Management');
      }
    }
  }, [location.pathname, isSaleManagement, isClientOnly, isSaleOnly, setOrgType, navigate]);

  // Build clean organization options
  const orgOptions = useMemo(() => {
    if (isOrgSuperAdmin || isOrgAdmin) {
      const currentOrgName = currentUser?.name || 'Yaa Creations';
      const isSales = normalizeTypeString(selectedOrgType).toLowerCase().includes('sale');

      const targetList: { id: string; name: string; organizationType?: string }[] = [
        {
          id: 'org_current',
          name: currentOrgName,
          organizationType: isSales ? 'Sales Management' : 'Client Management',
        },
      ];
      return targetList;
    }

    const list: { id: string; name: string; organizationType?: string }[] = [
      {
        id: 'org_current',
        name: currentUser?.name || 'Yaa Creations',
        organizationType: selectedOrgType,
      },
    ];
    return list;
  }, [isOrgSuperAdmin, isOrgAdmin, currentUser, selectedOrgType]);

  // Ensure Org Super Admin always has a valid organization from orgOptions (defaulting to 1st organization)
  useEffect(() => {
    if (isOrgSuperAdmin || isOrgAdmin) {
      const validNames = orgOptions.map((o) => o.name.toLowerCase());
      if (!selectedOrg || selectedOrg === 'All' || !validNames.includes(selectedOrg.toLowerCase())) {
        const defaultFirstOrg = orgOptions[0]?.name || currentUser?.name || 'Yaa Creations';
        setSelectedOrg(defaultFirstOrg);
        localStorage.setItem('active_organization_orgsuperadmin', defaultFirstOrg);
      }
    }
  }, [isOrgSuperAdmin, isOrgAdmin, selectedOrg, orgOptions, currentUser]);

  const handleSelectOrgType = (typeName: string) => {
    setOrgType(typeName as any);
    setSelectedBranch('All');
    localStorage.setItem('active_branch', 'All');
    setIsOrgTypeDropdownOpen(false);
    showToast?.('success', 'Organisation Type Switched', `Active organisation type set to ${typeName}`);
  };

  const handleSelectOrg = (orgName: string) => {
    setSelectedOrg(orgName);
    if (isOrgSuperAdmin) {
      localStorage.setItem('active_organization_orgsuperadmin', orgName);
    } else {
      localStorage.setItem('active_organization', orgName);
    }

    const matched = orgOptions.find((o) => o.name.toLowerCase() === orgName.toLowerCase());
    const orgType =
      (matched as any)?.organizationType ||
      (orgName.toLowerCase().includes('sale') ? 'Sales Management' : 'Client Management');

    if (isOrgSuperAdmin && orgType !== selectedOrgType) {
      setOrgType(orgType);
      localStorage.setItem('active_org_type_orgsuperadmin', orgType);
    }

    setIsOrgDropdownOpen(false);
    showToast?.('success', 'Organization Switched', `Active organization set to ${orgName} (${orgType})`);
    window.dispatchEvent(
      new CustomEvent('orgChanged', { detail: { name: orgName, organizationType: orgType } })
    );
    window.dispatchEvent(new CustomEvent('orgTypeChanged', { detail: orgType }));
  };

  const getPageTitle = () => {
    const path = location.pathname;
    if (path === '/' || currentTab === 'dashboard') return 'Dashboard';
    if (path.startsWith('/branches') || currentTab === 'branches') return 'Branches';
    if (path.startsWith('/organization-subscriptions') || currentTab === 'organization-subscriptions') return 'Organization Subscriptions';
    if (path.startsWith('/organization') || currentTab === 'organization') {
      // A platform admin who opened an organization's sub-organizations has ?parentOrgId in the URL.
      const viewingSubOrgs = isOrgSuperAdmin || new URLSearchParams(location.search).has('parentOrgId');
      return viewingSubOrgs ? 'Sub Organization' : 'Organizations';
    }
    if (path.startsWith('/subscription-plans') || currentTab === 'subscription-plans') return 'Subscription Plans';
    if (path.startsWith('/products') || currentTab === 'products') return 'Products';
    if (path.startsWith('/leads') || currentTab === 'leads') return 'Clients & leads';
    if (path.startsWith('/quotes') || currentTab === 'quotes') return 'Quotations';
    if (path === '/proforma/new' || path.startsWith('/proforma/new') || currentTab === 'new-proforma-invoice') return 'New Proforma Invoice';
    if (path.startsWith('/proforma') || currentTab === 'proforma-invoices') return 'Proforma Invoices';
    if (path === '/sales/new' || path.startsWith('/sales/new') || currentTab === 'new-sale') return 'New Invoice';
    if (path.startsWith('/sales') || path.startsWith('/customers') || currentTab === 'customers' || currentTab === 'sales-invoices') return 'Invoices';
    if (path.startsWith('/digital-marketing') || currentTab === 'marketing') return 'Digital Marketing';
    if (path.startsWith('/content') || currentTab === 'content') return 'Content Planner';
    if (path.startsWith('/tasks') || currentTab === 'tasks') return "Today's Tasks";
    if (path.startsWith('/payments') || currentTab === 'payments') return 'Payments';
    if (path.startsWith('/subscriptions') || currentTab === 'subscriptions') return 'Subscriptions';
    if (path.startsWith('/reminders') || currentTab === 'reminders') return 'Reminders';
    if (path.startsWith('/announcements/new')) return 'Create Announcement';
    if (path.startsWith('/announcements/templates')) return 'Announcement Templates';
    if (path.startsWith('/announcements') || currentTab === 'announcements') return 'Announcements';
    if (path.startsWith('/reports') || currentTab === 'reports') return 'Reports & Analytics';
    if (path.startsWith('/employees') || currentTab === 'employees') return 'Employees';
    if (path.startsWith('/settings') || currentTab === 'settings') return 'Settings';

    // Sale Management - Inventory
    if (path.startsWith('/sale-management/inventory/category') || currentTab === 'inventory-category') return 'Category';
    if (path.startsWith('/sale-management/inventory/subcategory') || currentTab === 'inventory-subcategory') return 'Subcategory';
    if (path.startsWith('/sale-management/inventory/products') || currentTab === 'inventory-products') return 'Inventory Products';
    if (path.startsWith('/sale-management/inventory/stocks') || currentTab === 'inventory-stocks') return 'Stocks';
    if (path.startsWith('/sale-management/inventory/report') || currentTab === 'inventory-report') return 'Inventory Report';

    // Sale Management - Sales Hub
    if (path.startsWith('/sale-management/sales/customer') || currentTab === 'sales-hub-customer') return 'Customer';
    if (path.startsWith('/sale-management/sales/sales-representatives') || currentTab === 'sales-hub-sales-representative') return 'Sales Representatives';
    if (path.startsWith('/sale-management/sales/quotation') || path.startsWith('/sale-management/sales/estimate') || currentTab === 'sales-hub-quotation') return 'Estimate/Quotation';
    if (path.startsWith('/sale-management/sales/proforma') || currentTab === 'sales-hub-proforma') return 'Proforma Invoice';
    if (path.startsWith('/sale-management/sales/sale-order') || currentTab === 'sales-hub-order') return 'Sales Order';
    if (path.startsWith('/sale-management/sales/delivery-challan') || currentTab === 'sales-hub-challan') return 'Delivery Challan';
    if (path === '/sale-management/sales/sale' || path.startsWith('/sale-management/sales/sale/') || currentTab === 'sales-hub-sales') return 'Sales Invoice';
    if (path.startsWith('/sale-management/sales/payment-in') || path.startsWith('/sale-management/sales/payment') || currentTab === 'sales-hub-payment-in') return 'Payment-In';
    if (path.startsWith('/sale-management/sales/return') || currentTab === 'sales-hub-returns') return 'Sales Return';
    if (path.startsWith('/sale-management/sales/collections') || currentTab === 'sales-hub-collections') return 'Collections';
    if (path.startsWith('/sale-management/sales/report') || currentTab === 'sales-hub-report') return 'Sales Report';

    // Sale Management - Purchase
    if (path.startsWith('/sale-management/purchase/supplier') || currentTab === 'purchase-supplier') return 'Supplier';
    if (path.startsWith('/sale-management/purchase/request') || currentTab === 'purchase-request') return 'Purchase Request';
    if (path.startsWith('/sale-management/purchase/purchase') || currentTab === 'purchase-order') return 'Purchase Bills';
    if (path.startsWith('/sale-management/purchase/return') || currentTab === 'purchase-returns') return 'Purchase Return';
    if (path.startsWith('/sale-management/purchase/payment-out') || currentTab === 'purchase-payment-out') return 'Payment Out';
    if (path.startsWith('/sale-management/purchase/expense') || currentTab === 'purchase-expense' || currentTab === 'billing-purchase-expense') return 'Expense';

    // Sale Management - Reports & Extended Modules
    if (path.startsWith('/sale-management/reports') || currentTab === 'sm-reports') return 'Sale Report';
    if (path.startsWith('/sale-management/cash-bank/accounts')) return 'Bank Accounts';
    if (path.startsWith('/sale-management/cash-bank/cash')) return 'Cash In-Hand';

    return 'Dashboard';
  };

  const getReminderIcon = (type: string) => {
    switch (type) {
      case 'Lead Follow-up':
      case 'Overdue Follow-up':
        return <Clock className="w-4 h-4 text-primary-text" />;
      case 'Task Deadline':
        return <CheckCircle2 className="w-4 h-4 text-purple-600" />;
      case 'Payment Due':
      case 'Payment Overdue':
        return <AlertCircle className="w-4 h-4 text-rose-500" />;
      case 'Subscription Expiry':
        return <Repeat className="w-4 h-4 text-amber-500" />;
      default:
        return <Bell className="w-4 h-4 text-slate-500" />;
    }
  };

  return (
    <header
      id="app-header"
      className="on-ink relative h-[68px] bg-ink text-white flex items-center justify-between px-[var(--page-x)] shrink-0 z-20 sticky top-0 print:hidden gap-1.5 sm:gap-2"
    >
      {/* Overflow stays visible so the dropdowns below can hang out of the header; the lines clip themselves. */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none" aria-hidden>
        <PipelineLines />
      </div>

      {/* Left: Mobile Toggle */}
      <div className="relative flex items-center gap-1.5 sm:gap-3 min-w-0 shrink">
        {onToggleSidebar && (
          <IconButton
            icon={Menu}
            label="Open menu"
            variant="glass"
            onClick={onToggleSidebar}
            className="lg:hidden"
          />
        )}
      </div>

      {/* Right: Organization Selector, Branch Selector, Notification Bell & User Avatar */}
      <div className="relative flex items-center gap-1 sm:gap-2 lg:gap-3 shrink-0 justify-end min-w-0">

        {/* Organisation Admin Header Filters: Sub-Org Dropdown, Branch Dropdown, Products Dropdown (Client only) */}
        {isOrgSuperAdmin || isOrgAdmin ? (
          <>
            {/* Sub-Organization Selector (Converted from Org Dropdown) */}
            <div className="relative shrink-0" ref={subOrgRef}>
              <button
                id="suborg-selector-button"
                type="button"
                onClick={() => setIsSubOrgDropdownOpen(!isSubOrgDropdownOpen)}
                className="inline-flex items-center gap-0.5 sm:gap-1.5 h-8 sm:h-10 px-1.5 sm:px-3 bg-transparent hover:bg-white/10 text-white rounded-sm active:scale-[0.98] transition-all duration-150 cursor-pointer select-none text-xs sm:text-[13px] font-semibold text-slate-700 rounded-xl"
                title="Select Sub-Organization"
              >
                <span className="whitespace-nowrap truncate max-w-[55px] xs:max-w-[75px] sm:max-w-[130px] xl:max-w-none">
                  <span className="hidden xl:inline text-text-on-dark font-normal">Sub Org: </span>
                  <span className="text-white font-semibold">{selectedSubOrg}</span>
                </span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-text-on-dark shrink-0 transition-transform duration-150 ${isSubOrgDropdownOpen ? 'rotate-180 text-white' : ''}`}
                />
              </button>

              {isSubOrgDropdownOpen && (
                <div
                  className="absolute top-full mt-1.5 left-0 sm:left-auto sm:right-0 min-w-[190px] max-w-[calc(100vw-1.5rem)] text-fg bg-card border border-line p-1 z-50 overflow-hidden space-y-0.5 rounded-xl max-h-72 overflow-y-auto"
                >
                  {subOrgOptions.map((sub) => {
                    const isActive =
                      selectedSubOrg.toLowerCase() === sub.name.toLowerCase();

                    return (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() => handleSelectSubOrg(sub.name)}
                        className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 text-xs font-semibold transition-colors text-left cursor-pointer rounded-lg ${isActive
                          ? 'bg-primary/10 text-primary-text'
                          : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                          }`}
                      >
                        <span className="truncate">{sub.name}</span>
                        {isActive && (
                          <Check className="w-3.5 h-3.5 text-primary-text shrink-0 stroke-[2.5]" />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Branch Selector */}
            <div className="relative shrink-0" ref={branchRef}>
              <button
                id="branch-selector-button"
                type="button"
                onClick={() => setIsBranchDropdownOpen(!isBranchDropdownOpen)}
                className="inline-flex items-center gap-0.5 sm:gap-1.5 h-8 sm:h-10 px-1.5 sm:px-3 bg-transparent hover:bg-white/10 text-white rounded-sm active:scale-[0.98] transition-all duration-150 cursor-pointer select-none text-xs sm:text-[13px] font-semibold text-slate-700 rounded-xl"
                title="Switch Branch"
              >
                <span className="whitespace-nowrap truncate max-w-[50px] xs:max-w-[70px] sm:max-w-[100px] xl:max-w-none">
                  <span className="hidden xl:inline text-text-on-dark font-normal">Branch: </span>
                  <span className="text-white font-semibold">{selectedBranch}</span>
                </span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-text-on-dark shrink-0 transition-transform duration-150 ${isBranchDropdownOpen ? 'rotate-180 text-white' : ''}`}
                />
              </button>

              {isBranchDropdownOpen && (
                <div
                  className="absolute top-full mt-1.5 left-0 sm:left-auto sm:right-0 min-w-[170px] max-w-[calc(100vw-1.5rem)] text-fg bg-card border border-line p-1 z-50 overflow-hidden space-y-0.5 rounded-xl max-h-72 overflow-y-auto"
                >
                  {branchOptions.map((b) => {
                    const isActive =
                      selectedBranch.toLowerCase() === b.name.toLowerCase() ||
                      (selectedBranch.toLowerCase().includes(b.name.toLowerCase()) && b.name !== 'All');

                    return (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => handleSelectBranch(b.name)}
                        className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 text-xs font-semibold transition-colors text-left cursor-pointer rounded-lg ${isActive
                          ? 'bg-primary/10 text-primary-text'
                          : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                          }`}
                      >
                        <span className="truncate">{b.name}</span>
                        {isActive && (
                          <Check className="w-3.5 h-3.5 text-primary-text shrink-0 stroke-[2.5]" />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Products Selector: Only Rendered in Client Management, Removed in Sale Management */}
            {!isSalesMode && (
              <div className="relative hidden sm:block shrink-0" ref={prodRef}>
                <button
                  id="product-selector-button"
                  type="button"
                  onClick={() => setIsProductDropdownOpen(!isProductDropdownOpen)}
                  className="inline-flex items-center gap-1.5 h-9 sm:h-10 px-2.5 sm:px-3 bg-transparent hover:bg-white/10 text-white rounded-sm active:scale-[0.98] transition-all duration-150 cursor-pointer select-none text-xs sm:text-[13px] font-semibold text-slate-700 rounded-xl"
                  title="Select Products"
                >
                  <span className="whitespace-nowrap truncate max-w-[90px] xl:max-w-none">
                    <span className="hidden xl:inline text-text-on-dark font-normal">Products: </span>
                    <span className="text-white font-semibold">{selectedProduct}</span>
                  </span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 text-text-on-dark shrink-0 transition-transform duration-150 ${isProductDropdownOpen ? 'rotate-180 text-white' : ''}`}
                  />
                </button>

                {isProductDropdownOpen && (
                  <div
                    className="absolute top-full mt-1.5 left-0 sm:left-auto sm:right-0 min-w-[170px] max-w-[calc(100vw-1.5rem)] text-fg bg-card border border-line p-1 z-50 overflow-hidden space-y-0.5 rounded-xl max-h-72 overflow-y-auto"
                  >
                    {productOptions.map((prod) => {
                      const isActive =
                        selectedProduct.toLowerCase() === prod.name.toLowerCase();

                      return (
                        <button
                          key={prod.id}
                          type="button"
                          onClick={() => handleSelectProduct(prod.name)}
                          className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 text-xs font-semibold transition-colors text-left cursor-pointer rounded-lg ${isActive
                            ? 'bg-primary/10 text-primary-text'
                            : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                            }`}
                        >
                          <span className="truncate">{prod.name}</span>
                          {isActive && (
                            <Check className="w-3.5 h-3.5 text-primary-text shrink-0 stroke-[2.5]" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {filterButtons}
          </>
        ) : (
          <>
            {/* Branch Selector Dropdown - Visible in Admin (Hidden for Branch Admin) */}
            {!isSuperAdmin && !isBranchAdmin && (
              <div className="relative shrink-0" ref={branchRef}>
                <button
                  id="branch-selector-button"
                  type="button"
                  onClick={() => setIsBranchDropdownOpen(!isBranchDropdownOpen)}
                  className="inline-flex items-center gap-1 sm:gap-1.5 h-9 sm:h-10 px-2 sm:px-3 bg-transparent hover:bg-white/10 text-white rounded-sm active:scale-[0.98] transition-all duration-150 cursor-pointer select-none text-xs sm:text-[13px] font-semibold text-slate-700 rounded-xl"
                  title="Switch Branch"
                >
                  <span className="whitespace-nowrap truncate max-w-[80px] sm:max-w-[150px] xl:max-w-none">
                    <span className="hidden md:inline text-text-on-dark font-normal">Select Branch: </span>
                    <span className="text-white font-semibold">{selectedBranch}</span>
                  </span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 text-text-on-dark shrink-0 transition-transform duration-150 ${isBranchDropdownOpen ? 'rotate-180 text-white' : ''}`}
                  />
                </button>

                {isBranchDropdownOpen && (
                  <div
                    className="absolute top-full mt-1.5 right-0 min-w-[170px] max-w-[calc(100vw-1.5rem)] max-h-72 overflow-y-auto text-fg bg-card border border-line p-1 z-50 overflow-hidden space-y-0.5 rounded-xl"
                  >
                    {branchOptions.map((b) => {
                      const isActive =
                        selectedBranch.toLowerCase() === b.name.toLowerCase() ||
                        (selectedBranch.toLowerCase().includes(b.name.toLowerCase()) && b.name !== 'All');

                      return (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => handleSelectBranch(b.name)}
                          className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 text-xs font-semibold transition-colors text-left cursor-pointer rounded-lg ${isActive
                            ? 'bg-primary/10 text-primary-text'
                            : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                            }`}
                        >
                          <span className="truncate">{b.name}</span>
                          {isActive && (
                            <Check className="w-3.5 h-3.5 text-primary-text shrink-0 stroke-[2.5]" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Product Selector Dropdown - Visible in Admin */}
            {!isSuperAdmin && (
              <div className="relative shrink-0" ref={prodRef}>
                <button
                  id="product-selector-button"
                  type="button"
                  onClick={() => setIsProductDropdownOpen(!isProductDropdownOpen)}
                  className="inline-flex items-center gap-1 sm:gap-1.5 h-9 sm:h-10 px-2 sm:px-3 bg-transparent hover:bg-white/10 text-white rounded-sm active:scale-[0.98] transition-all duration-150 cursor-pointer select-none text-xs sm:text-[13px] font-semibold text-slate-700 rounded-xl"
                  title="Select Product"
                >
                  <span className="whitespace-nowrap truncate max-w-[85px] sm:max-w-[150px] xl:max-w-none">
                    <span className="hidden md:inline text-text-on-dark font-normal">Product: </span>
                    <span className="text-white font-semibold">{selectedProduct}</span>
                  </span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 text-text-on-dark shrink-0 transition-transform duration-150 ${isProductDropdownOpen ? 'rotate-180 text-white' : ''}`}
                  />
                </button>

                {isProductDropdownOpen && (
                  <div
                    className="absolute top-full mt-1.5 right-0 min-w-[170px] max-w-[calc(100vw-1.5rem)] max-h-72 overflow-y-auto text-fg bg-card border border-line p-1 z-50 overflow-hidden space-y-0.5 rounded-xl"
                  >
                    {productOptions.map((prod) => {
                      const isActive =
                        selectedProduct.toLowerCase() === prod.name.toLowerCase();

                      return (
                        <button
                          key={prod.id}
                          type="button"
                          onClick={() => handleSelectProduct(prod.name)}
                          className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 text-xs font-semibold transition-colors text-left cursor-pointer rounded-xs ${isActive
                            ? 'bg-primary/10 text-primary-text'
                            : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                            }`}
                        >
                          <span className="truncate">{prod.name}</span>
                          {isActive && (
                            <Check className="w-3.5 h-3.5 text-primary-text shrink-0 stroke-[2.5]" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {!isSuperAdmin && filterButtons}
          </>
        )}

        {/* Notification Icon */}
        <div className="relative" ref={notifRef}>
          <button
            id="notification-bell-button"
            onClick={() => {
              if (!isNotificationsOpen) {
                refreshReminders(notificationType);
              }
              setIsNotificationsOpen(!isNotificationsOpen);
            }}
            className="icon-btn icon-btn--glass"
            title="Notifications & Reminders"
            aria-label={unreadRemindersCount > 0 ? `Notifications, ${unreadRemindersCount} new` : 'Notifications'}
            aria-expanded={isNotificationsOpen}
          >
            <Bell className="w-[18px] h-[18px]" aria-hidden />
            {unreadRemindersCount > 0 && (
              <span className="count-badge" aria-hidden>
                {unreadRemindersCount > 9 ? '9+' : unreadRemindersCount}
              </span>
            )}
          </button>

          {isNotificationsOpen && (
            <div className="text-fg fixed sm:absolute left-3 right-3 sm:left-auto sm:right-0 top-[72px] sm:top-full sm:mt-2 w-auto sm:w-96 max-w-[calc(100vw-1.5rem)] bg-card rounded-md border border-line overflow-hidden z-50">
              <div className="on-ink relative overflow-hidden flex items-center justify-between px-4 py-3 bg-ink text-white">
                <PipelineLines />
                <div className="relative flex items-center gap-2">
                  <Bell className="w-4 h-4 text-highlight" aria-hidden />
                  <h4 className="text-xs font-bold uppercase tracking-wider">Notifications</h4>
                </div>
                <span className="relative text-[10px] font-semibold bg-white/15 px-2 py-0.5 rounded">
                  {unreadRemindersCount} Active
                </span>
              </div>

              {/* §2 / §10 App Notifications & All Transactions Sub-tabs */}
              <div className="flex border-b border-slate-200 bg-slate-50 px-2 pt-2 gap-1">
                <button
                  type="button"
                  onClick={() => setNotifTab('app')}
                  className={`flex-1 py-1.5 rounded-t-lg text-[11px] font-bold cursor-pointer ${
                    notifTab === 'app'
                      ? 'bg-white text-primary-text border border-b-0 border-slate-200'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  App Notifications
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setNotifTab('transactions');
                    commerceInvoiceApi
                      .getInvoices({ page_no: 1, page_size: 5, pagination_required: true })
                      .then((res) => {
                        setRecentTxnNotifs(
                          (res?.data || []).map((inv: any) => ({
                            id: inv.id,
                            no: inv.invoiceNo || 'INV',
                            party: inv.customerName || 'Walk-in Customer',
                            amount: Number(inv.grandTotal || 0),
                            date: inv.saleDate || inv.createdAt || '',
                          })),
                        );
                      })
                      .catch(() => {});
                  }}
                  className={`flex-1 py-1.5 rounded-t-lg text-[11px] font-bold cursor-pointer ${
                    notifTab === 'transactions'
                      ? 'bg-white text-primary-text border border-b-0 border-slate-200'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  All Transactions
                </button>
              </div>

              <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                {notifTab === 'transactions' ? (
                  recentTxnNotifs.length === 0 ? (
                    <div className="p-6 text-center text-xs text-slate-400">
                      No notifications as of yet.
                    </div>
                  ) : (
                    recentTxnNotifs.map((tx) => (
                      <div
                        key={tx.id}
                        onClick={() => {
                          setIsNotificationsOpen(false);
                          navigate('/sale-management/sales/sale');
                        }}
                        className="p-3.5 flex items-center justify-between gap-3 hover:bg-purple-50/40 cursor-pointer text-xs"
                      >
                        <div>
                          <div className="font-bold text-slate-900">{tx.party}</div>
                          <div className="text-[11px] text-slate-500 font-mono">
                            {tx.no} • {(tx.date || '').slice(0, 10)}
                          </div>
                        </div>
                        <div className="font-extrabold text-primary-text">
                          ₹{tx.amount.toLocaleString('en-IN')}
                        </div>
                      </div>
                    ))
                  )
                ) : reminders.filter((r) => !r.isCompleted).length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-400">
                    No notifications as of yet.
                  </div>
                ) : (
                  reminders
                    .filter((r) => !r.isCompleted)
                    .slice(0, 6)
                    .map((rem) => (
                      <div
                        key={rem.id}
                        className={`p-3.5 flex items-start gap-3 hover:bg-page transition-colors ${!rem.isRead ? 'bg-amber-50/30' : ''
                          }`}
                      >
                        <div className="p-2 rounded-md bg-slate-100 shrink-0">
                          {getReminderIcon(rem.type)}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-semibold text-slate-900 leading-snug">{rem.title}</p>
                          <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-2">{rem.description}</p>
                          <div className="flex items-center justify-between mt-2">
                            <span className="text-[10px] text-slate-400 font-medium">
                              {formatDateTimeAmPm(rem.dueDate)}
                            </span>
                            <button
                              onClick={() => markReminderCompleted(rem.id)}
                              className="text-[10px] font-semibold text-primary-text hover:underline flex items-center gap-1 cursor-pointer"
                            >
                              <CheckCircle2 className="w-3 h-3" /> Mark as read
                            </button>
                          </div>
                        </div>
                      </div>
                    ))
                )}
              </div>

              <div className="p-2.5 bg-slate-50 border-t border-line text-center">
                <button
                  onClick={() => {
                    setIsNotificationsOpen(false);
                    if (onSelectTab) onSelectTab('reminders');
                    navigate('/reminders');
                  }}
                  className="text-xs font-semibold text-primary-text hover:text-primary-text transition-colors cursor-pointer"
                >
                  View All Reminders & Schedule -&gt;
                </button>
              </div>
            </div>
          )}
        </div>

        {/* User Role Switcher Circular Avatar */}
        <div className="relative" ref={userRef}>
          <button
            id="user-profile-switcher-btn"
            onClick={() => setIsUserSwitcherOpen(!isUserSwitcherOpen)}
            className="icon-btn icon-btn--glass text-[13px] font-extrabold tracking-[0.4px]"
            title={`${currentUser?.name || 'User'} (${role})`}
            aria-label="Account menu"
            aria-expanded={isUserSwitcherOpen}
          >
            {currentUser?.name
              ? currentUser.name
                .split(' ')
                .map((n) => n[0])
                .join('')
                .substring(0, 2)
                .toUpperCase()
              : 'SA'}
          </button>

          {isUserSwitcherOpen && (
            <div className="text-fg fixed sm:absolute right-3 sm:right-0 top-[72px] sm:top-full sm:mt-2 w-72 max-w-[calc(100vw-1.5rem)] max-h-[calc(100dvh-5rem)] overflow-y-auto bg-card rounded-md border border-line z-50 p-2">
              {/* User Summary Header */}
              <div className="px-3.5 py-3 border-b border-slate-100 flex items-center gap-3">
                <div className="tile tile--highlight" aria-hidden>
                  {currentUser?.name
                    ? currentUser.name
                      .split(' ')
                      .map((n) => n[0])
                      .join('')
                      .substring(0, 2)
                      .toUpperCase()
                    : 'SA'}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-slate-900 truncate">
                    {currentUser?.name || 'James Wilson'}
                  </p>
                  <p className="text-xs text-slate-500 truncate mt-0.5">
                    {currentUser?.email || (role === 'ADMIN' ? 'admin@apexgroup.com' : 'staff@apexgroup.com')}
                  </p>
                </div>
              </div>

              {/* Menu Links */}
              <div className="py-1.5 space-y-1">
                {isSuperAdmin ? (
                  <>
                    <button
                      onClick={() => {
                        setIsUserSwitcherOpen(false);
                        if (onSelectTab) onSelectTab('settings');
                        navigate('/settings?tab=account');
                      }}
                      className="w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-semibold text-slate-800 hover:text-slate-900 hover:bg-tint rounded-sm transition-colors cursor-pointer text-left"
                    >
                      <User className="w-4.5 h-4.5 text-slate-600" strokeWidth={1.8} />
                      <span>Account</span>
                    </button>

                    <button
                      onClick={() => {
                        setIsUserSwitcherOpen(false);
                        if (onSelectTab) onSelectTab('settings');
                        navigate('/settings');
                      }}
                      className="w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-semibold text-slate-800 hover:text-slate-900 hover:bg-tint rounded-sm transition-colors cursor-pointer text-left"
                    >
                      <Settings className="w-4.5 h-4.5 text-slate-600" strokeWidth={1.8} />
                      <span>Settings</span>
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      onClick={() => {
                        setIsUserSwitcherOpen(false);
                        if (onSelectTab) onSelectTab('settings');
                        navigate('/settings?tab=account');
                      }}
                      className="w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-semibold text-slate-800 hover:text-slate-900 hover:bg-tint rounded-sm transition-colors cursor-pointer text-left"
                    >
                      <User className="w-4.5 h-4.5 text-slate-600" strokeWidth={1.8} />
                      <span>Account</span>
                    </button>

                    <button
                      onClick={() => {
                        setIsUserSwitcherOpen(false);
                        if (onSelectTab) onSelectTab('settings');
                        navigate('/settings');
                      }}
                      className="w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-semibold text-slate-800 hover:text-slate-900 hover:bg-tint rounded-sm transition-colors cursor-pointer text-left"
                    >
                      <Settings className="w-4.5 h-4.5 text-slate-600" strokeWidth={1.8} />
                      <span>Settings</span>
                    </button>
                  </>
                )}
              </div>

              {/* Appearance */}
              <div className="px-3.5 pt-2 pb-3 border-t border-slate-100">
                <p className="t-label mb-2">Appearance</p>
                <Segmented
                  label="Appearance"
                  value={themePreference}
                  onChange={setThemePreference}
                  options={[
                    { label: 'System', value: 'system' },
                    { label: 'Light', value: 'light' },
                    { label: 'Dark', value: 'dark' },
                  ]}
                />
              </div>

              {/* Logout Button */}
              <div className="pt-1.5 border-t border-slate-100">
                <button
                  onClick={() => {
                    setIsUserSwitcherOpen(false);
                    Dialog.alert('Sign out?', 'You will need to sign in again to use YaaERP on this device.', [
                      { text: 'Cancel', style: 'cancel' },
                      {
                        text: 'Sign out',
                        style: 'destructive',
                        onPress: async () => {
                          // logout() already shows the "Logged out" toast; do not add a second one here.
                          await logout();
                          navigate('/login', { replace: true });
                        },
                      },
                    ]);
                  }}
                  className="w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-semibold text-rose-600 hover:text-rose-700 hover:bg-danger-tint rounded-sm transition-colors cursor-pointer text-left"
                >
                  <LogOut className="w-4.5 h-4.5 text-rose-500" strokeWidth={1.8} />
                  <span>Logout</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};

