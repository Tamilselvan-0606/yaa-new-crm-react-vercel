import React, { useState, useEffect, useRef } from 'react';
import ReactDOM from 'react-dom';
import { useAnnouncementUnread } from '../../hooks/useAnnouncementUnread';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useActiveOrgType } from '../../hooks/useActiveOrgType';
import { useMultiFirmEnabled } from '../../hooks/useMultiFirmEnabled';
import { baseApi } from '../../api/baseApi';
import { store } from '../../store/store';
import {
  LayoutDashboard,
  Boxes,
  UsersRound,
  Building2,
  Building,
  Film,
  CheckSquare,
  CreditCard,
  Repeat,
  Bell,
  Megaphone,
  BarChart3,
  ChevronDown,
  Menu,
  X,
  PlusCircle,
  Receipt,
  FileText,
  FileSpreadsheet,
  Layers,
  Sparkles,
  GitBranch,
  ShoppingBag,
  RotateCcw,
  ShoppingCart,
  Package,
  FolderTree,
  Tag,
  Warehouse,
  Truck,
  FilePlus,
  ArrowDownLeft,
  Clock,
  UserCheck,
  IndianRupee,
  Check,
  Landmark,
  Banknote,
  Settings,
} from 'lucide-react';

interface SubNavItem {
  id: string;
  path?: string;
  label: string;
  icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
  badge?: string;
  count?: number;
  children?: SubNavItem[];
}

interface NavItem {
  id: string;
  path?: string;
  label: string;
  icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
  adminOnly?: boolean;
  badge?: string;
  count?: number;
  children?: SubNavItem[];
}

interface SidebarProps {
  currentTab?: string;
  onSelectTab?: (tab: string) => void;
  isOpen?: boolean;
  onClose?: () => void;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentTab,
  onSelectTab,
  isOpen = true,
  onClose,
  collapsed = false,
  onToggleCollapse,
}) => {
  const { currentUser, role, isAdmin, isSuperAdmin, isOrgSuperAdmin, unreadRemindersCount } = useAuth();
  const multiFirmEnabled = useMultiFirmEnabled();
  const [hoveredTip, setHoveredTip] = useState<{
    label: string;
    subtitle?: string;
    badge?: string;
    count?: number;
    children?: SubNavItem[];
    top: number;
    arrowTop?: number;
    left: number;
  } | null>(null);
  const hideTimerRef = useRef<number | null>(null);

  const clearHideTimer = () => {
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
  };

  useEffect(() => {
    if (!collapsed) {
      clearHideTimer();
      setHoveredTip(null);
    }
    return () => clearHideTimer();
  }, [collapsed]);

  const flattenSubItems = (items: SubNavItem[]): SubNavItem[] =>
    items.flatMap((it) =>
      it.children && it.children.length > 0 ? flattenSubItems(it.children) : [it]
    );

  const showTip = (
    e: React.MouseEvent<HTMLElement> | React.FocusEvent<HTMLElement>,
    data: { label: string; subtitle?: string; badge?: string; count?: number; children?: SubNavItem[] }
  ) => {
    if (!collapsed) return;
    clearHideTimer();
    const rect = e.currentTarget.getBoundingClientRect();
    const flatChildren = data.children && data.children.length > 0 ? flattenSubItems(data.children) : undefined;

    if (flatChildren && flatChildren.length > 0) {
      const estHeight = Math.min(window.innerHeight - 24, 52 + flatChildren.length * 36);
      const top = Math.max(12, Math.min(rect.top - 6, window.innerHeight - estHeight - 12));
      const arrowTop = Math.max(16, Math.min(rect.top + rect.height / 2 - top, estHeight - 16));
      setHoveredTip({
        ...data,
        children: flatChildren,
        top,
        arrowTop,
        left: rect.right + 10,
      });
      return;
    }

    setHoveredTip({
      ...data,
      top: rect.top + rect.height / 2,
      left: rect.right + 12,
    });
  };

  const scheduleHideTip = () => {
    clearHideTimer();
    hideTimerRef.current = window.setTimeout(() => {
      setHoveredTip(null);
    }, 120);
  };

  const hideTip = () => {
    clearHideTimer();
    setHoveredTip(null);
  };
  // Organization users receive announcements from the Platform Administrator; the badge shows the unread ones.
  const unreadAnnouncements = useAnnouncementUnread(!!currentUser && !isSuperAdmin);
  const location = useLocation();
  const navigate = useNavigate();

  const isTasksRouteActive =
    location.pathname.startsWith('/content') ||
    location.pathname.startsWith('/tasks') ||
    currentTab === 'content' ||
    currentTab === 'tasks';

  const isSalesRouteActive =
    location.pathname.startsWith('/sales') ||
    location.pathname.startsWith('/customers') ||
    currentTab === 'customers' ||
    currentTab === 'new-sale' ||
    currentTab === 'sales-invoices';

  const isProformaRouteActive =
    location.pathname.startsWith('/proforma') ||
    currentTab === 'new-proforma-invoice' ||
    currentTab === 'proforma-invoices';

  const isSaleManagementRouteActive =
    location.pathname.startsWith('/sale-management');

  const isBillingPartiesRouteActive =
    location.pathname.startsWith('/sale-management/sales/customer') ||
    location.pathname.startsWith('/sale-management/purchase/supplier') ||
    location.pathname.startsWith('/customers');

  const isBillingInventoryRouteActive =
    location.pathname.startsWith('/sale-management/inventory');

  const isBillingSalesRouteActive =
    location.pathname.startsWith('/sale-management/sales');

  const isBillingPurchaseRouteActive =
    location.pathname.startsWith('/sale-management/purchase/purchase') ||
    location.pathname.startsWith('/sale-management/purchase/request') ||
    location.pathname.startsWith('/sale-management/purchase/return');

  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    'tasks-group': isTasksRouteActive,
    'sales-group': isSalesRouteActive,
    'proforma-group': isProformaRouteActive,
    'sm-inventory': location.pathname.startsWith('/sale-management/inventory'),
    'sm-sales-hub': location.pathname.startsWith('/sale-management/sales'),
    'sm-purchase': location.pathname.startsWith('/sale-management/purchase'),
    'sm-cash-bank': location.pathname.startsWith('/sale-management/cash-bank'),
    'billing-parties-group': isBillingPartiesRouteActive,
    'billing-inventory-group': isBillingInventoryRouteActive,
    'billing-sales-group': isBillingSalesRouteActive,
    'billing-purchase-group': isBillingPurchaseRouteActive,
  });

  useEffect(() => {
    if (isTasksRouteActive) {
      setOpenGroups((prev) => ({ ...prev, 'tasks-group': true }));
    }
  }, [isTasksRouteActive]);

  useEffect(() => {
    if (isSalesRouteActive) {
      setOpenGroups((prev) => ({ ...prev, 'sales-group': true }));
    }
  }, [isSalesRouteActive]);

  useEffect(() => {
    if (isProformaRouteActive) {
      setOpenGroups((prev) => ({ ...prev, 'proforma-group': true }));
    }
  }, [isProformaRouteActive]);

  useEffect(() => {
    if (location.pathname.startsWith('/sale-management/inventory')) {
      setOpenGroups((prev) => ({ ...prev, 'sm-inventory': true }));
    }
    if (location.pathname.startsWith('/sale-management/sales')) {
      setOpenGroups((prev) => ({ ...prev, 'sm-sales-hub': true }));
    }
    if (location.pathname.startsWith('/sale-management/purchase')) {
      setOpenGroups((prev) => ({ ...prev, 'sm-purchase': true }));
    }
    if (location.pathname.startsWith('/sale-management/cash-bank')) {
      setOpenGroups((prev) => ({ ...prev, 'sm-cash-bank': true }));
    }
  }, [location.pathname]);

  useEffect(() => {
    setOpenGroups((prev) => ({
      ...prev,
      'billing-parties-group': isBillingPartiesRouteActive ? true : prev['billing-parties-group'],
      'billing-inventory-group': isBillingInventoryRouteActive ? true : prev['billing-inventory-group'],
      'billing-sales-group': isBillingSalesRouteActive ? true : prev['billing-sales-group'],
      'billing-purchase-group': isBillingPurchaseRouteActive ? true : prev['billing-purchase-group'],
    }));
  }, [isBillingPartiesRouteActive, isBillingInventoryRouteActive, isBillingSalesRouteActive, isBillingPurchaseRouteActive, location.pathname]);

  const toggleGroup = (groupId: string) => {
    setOpenGroups((prev) => ({
      ...prev,
      [groupId]: !prev[groupId],
    }));
  };

  // Separate Top-Level Modules for Inventory, Sales Hub, Purchase, and Sale Report
  const inventoryNavItem: NavItem = {
    id: 'sm-inventory',
    label: 'Inventory',
    icon: Package,
    adminOnly: false,
    children: [
      { id: 'inventory-category', path: '/sale-management/inventory/category', label: 'Category', icon: Tag },
      { id: 'inventory-subcategory', path: '/sale-management/inventory/subcategory', label: 'Subcategory', icon: FolderTree },
      { id: 'inventory-products', path: '/sale-management/inventory/products', label: 'Products', icon: Boxes },
      { id: 'inventory-stocks', path: '/sale-management/inventory/stocks', label: 'Stocks', icon: Warehouse },
    ],
  };

  const salesHubNavItem: NavItem = {
    id: 'sm-sales-hub',
    label: 'Sales Hub',
    icon: ShoppingCart,
    adminOnly: false,
    children: [
      { id: 'sales-hub-customer', path: '/sale-management/sales/customer', label: 'Customer', icon: UsersRound },
      { id: 'sales-hub-sales-representative', path: '/sale-management/sales/sales-representatives', label: 'Sales Representative', icon: UserCheck },
      { id: 'sales-hub-quotation', path: '/sale-management/sales/quotation', label: 'Estimate / Quotation', icon: FileSpreadsheet },
      { id: 'sales-hub-proforma', path: '/sale-management/sales/proforma', label: 'Proforma Invoice', icon: FileText },
      { id: 'sales-hub-order', path: '/sale-management/sales/sale-order', label: 'Sales Order', icon: ShoppingBag },
      { id: 'sales-hub-challan', path: '/sale-management/sales/delivery-challan', label: 'Delivery Challan', icon: Truck },
      { id: 'sales-hub-sales', path: '/sale-management/sales/sale', label: 'Sales Invoice', icon: ShoppingCart },
      { id: 'sales-hub-payment-in', path: '/sale-management/sales/payment-in', label: 'Payment-In', icon: CreditCard },
      { id: 'sales-hub-returns', path: '/sale-management/sales/return', label: 'Sales Return', icon: RotateCcw },
      { id: 'sales-hub-collections', path: '/sale-management/sales/collections', label: 'Collections', icon: IndianRupee },
    ],
  };

  const purchaseNavItem: NavItem = {
    id: 'sm-purchase',
    label: 'Purchase',
    icon: Truck,
    adminOnly: false,
    children: [
      { id: 'purchase-supplier', path: '/sale-management/purchase/supplier', label: 'Supplier', icon: UsersRound },
      { id: 'purchase-request', path: '/sale-management/purchase/request', label: 'Purchase Request', icon: FilePlus },
      { id: 'purchase-order', path: '/sale-management/purchase/purchase', label: 'Purchase Bills', icon: ShoppingBag },
      { id: 'purchase-returns', path: '/sale-management/purchase/return', label: 'Purchase Return', icon: ArrowDownLeft },
      { id: 'purchase-payment-out', path: '/sale-management/purchase/payment-out', label: 'Payment Out', icon: CreditCard },
      { id: 'purchase-expense', path: '/sale-management/purchase/expense', label: 'Expense', icon: Receipt },
    ],
  };

  const saleReportNavItem: NavItem = {
    id: 'sm-reports',
    path: '/sale-management/reports',
    label: 'Sale Report',
    icon: BarChart3,
    adminOnly: false,
  };

  const cashBankNavItem: NavItem = {
    id: 'sm-cash-bank',
    label: 'Cash & Bank',
    icon: Landmark,
    adminOnly: false,
    children: [
      { id: 'cash-bank-accounts', path: '/sale-management/cash-bank/accounts', label: 'Bank Accounts', icon: Landmark },
      { id: 'cash-bank-cash', path: '/sale-management/cash-bank/cash', label: 'Cash In-Hand', icon: Banknote },
    ],
  };

  const {
    activeOrgType,
    setOrgType,
    isSaleManagement,
    isAll: isOrgAll,
    isSaleOnly,
    isClientOnly,
  } = useActiveOrgType();

  const orgCaps = {
    isAll: isOrgAll,
    isSaleOnly,
    isClientOnly,
  };

  const handleSwitchOrgType = (type: 'Client Management' | 'Sales Management') => {
    setOrgType(type);
    if (type === 'Sales Management') {
      navigate('/sale-management');
    } else {
      navigate('/');
    }
  };

  // Billing Software Specialized Module Groups for Sales Management
  const billingPartiesGroup: NavItem = {
    id: 'billing-parties-group',
    label: 'Parties',
    icon: UsersRound,
    children: [
      { id: 'billing-customers', path: '/sale-management/sales/customer', label: 'Customers', icon: UsersRound },
      { id: 'billing-suppliers', path: '/sale-management/purchase/supplier', label: 'Suppliers', icon: Truck },
    ],
  };

  const billingInventoryGroup: NavItem = {
    id: 'billing-inventory-group',
    label: 'Items & Inventory',
    icon: Package,
    children: [
      { id: 'billing-products', path: '/sale-management/inventory/products', label: 'Items & Products', icon: Boxes },
      { id: 'billing-stocks', path: '/sale-management/inventory/stocks', label: 'Stock Summary', icon: Warehouse },
      { id: 'billing-category', path: '/sale-management/inventory/category', label: 'Categories', icon: Tag },
      { id: 'billing-subcategory', path: '/sale-management/inventory/subcategory', label: 'Subcategories', icon: FolderTree },
    ],
  };

  const billingSalesGroup: NavItem = {
    id: 'billing-sales-group',
    label: 'Sales Hub',
    icon: ShoppingCart,
    children: [
      { id: 'billing-customers', path: '/sale-management/sales/customer', label: 'Customer', icon: UsersRound },
      { id: 'billing-sales-representatives', path: '/sale-management/sales/sales-representatives', label: 'Sales Representative', icon: UserCheck },
      { id: 'billing-quotes', path: '/sale-management/sales/quotation', label: 'Estimate / Quotation', icon: FileSpreadsheet },
      { id: 'billing-proforma', path: '/sale-management/sales/proforma', label: 'Proforma Invoice', icon: FileText },
      { id: 'billing-sale-order', path: '/sale-management/sales/sale-order', label: 'Sales Order', icon: ShoppingBag },
      { id: 'billing-challan', path: '/sale-management/sales/delivery-challan', label: 'Delivery Challan', icon: Truck },
      { id: 'billing-sales-list', path: '/sale-management/sales/sale', label: 'Sales Invoice', icon: Receipt },
      { id: 'billing-payment-in', path: '/sale-management/sales/payment-in', label: 'Payment-In', icon: CreditCard },
      { id: 'billing-sales-returns', path: '/sale-management/sales/return', label: 'Sales Return', icon: RotateCcw },
      { id: 'billing-collections', path: '/sale-management/sales/collections', label: 'Collections', icon: IndianRupee },
    ],
  };

  const billingPurchaseGroup: NavItem = {
    id: 'billing-purchase-group',
    label: 'Purchase & Bills',
    icon: ShoppingBag,
    children: [
      { id: 'billing-purchase-bills', path: '/sale-management/purchase/purchase', label: 'Purchase Bills', icon: ShoppingBag },
      { id: 'billing-purchase-request', path: '/sale-management/purchase/request', label: 'Purchase Orders / Req', icon: FilePlus },
      { id: 'billing-purchase-returns', path: '/sale-management/purchase/return', label: 'Purchase Return (Debit Note)', icon: ArrowDownLeft },
      { id: 'billing-purchase-expense', path: '/sale-management/purchase/expense', label: 'Expense', icon: Receipt },
    ],
  };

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

  const isSubOrgAdmin =
    userRole === 'SUB_ORG_ADMIN' ||
    userRole === 'SUBORGADMIN' ||
    currentUser?.email?.toLowerCase() === 'suborgadmin@gmail.com' ||
    currentUser?.email?.toLowerCase() === 'yaaadmin@gmail.com';

  const isOrgAdminUser =
    isOrgSuperAdmin ||
    userRole === 'ORG_ADMIN' ||
    userRole === 'ORGADMIN' ||
    userRole === 'ADMIN' ||
    currentUser?.email?.toLowerCase() === 'orgadmin@gmail.com' ||
    currentUser?.email?.toLowerCase() === 'orgsuperadmin@gmail.com';

  const isStaffUser =
    userRole === 'STAFF' ||
    (!isAdmin && !isSuperAdmin && !isOrgSuperAdmin && !isOrgAdminUser && !isBranchAdmin && !isSubOrgAdmin);

  // Sales Management Suite Navigation Items (The 4 modules in the image)
  const salesManagementNavItems: NavItem[] = [
    { id: 'dashboard', path: '/sale-management', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'ai-copilot', path: '/ai-copilot', label: 'AI Copilot', icon: Sparkles },
    ...(isOrgSuperAdmin || isOrgAdminUser
      ? [{ id: 'organization', path: '/organization', label: 'Sub Organization', icon: Building2 }]
      : []),
    { id: 'branches', path: '/branches', label: 'Branches', icon: GitBranch, adminOnly: true },
    ...(multiFirmEnabled ? [{ id: 'firms', path: '/sale-management/firms', label: 'Firms', icon: Building, adminOnly: true }] : []),
    inventoryNavItem,
    purchaseNavItem,
    salesHubNavItem,
    cashBankNavItem,
    saleReportNavItem,
    { id: 'reminders', path: '/reminders', label: 'Reminders', icon: Bell, count: unreadRemindersCount },
    { id: 'announcements', path: '/announcements', label: 'Announcements', icon: Megaphone, count: unreadAnnouncements },
    ...(isAdmin ? [{ id: 'settings', path: '/settings', label: 'Settings', icon: Settings, adminOnly: true }] : []),
  ];

  // Client Management Suite Menu Items (Remaining modules)
  const clientManagementNavItems: NavItem[] = [
    { id: 'dashboard', path: '/', label: 'Dashboard', icon: LayoutDashboard, adminOnly: false },
    { id: 'ai-copilot', path: '/ai-copilot', label: 'AI Copilot', icon: Sparkles, adminOnly: false },
    ...(isOrgSuperAdmin || isOrgAdminUser
      ? [{ id: 'organization', path: '/organization', label: 'Sub Organization', icon: Building2 }]
      : []),
    { id: 'branches', path: '/branches', label: 'Branches', icon: GitBranch, adminOnly: true },
    { id: 'products', path: '/products', label: 'Products', icon: Boxes, adminOnly: false },
    { id: 'leads', path: '/leads', label: 'Clients & leads', icon: UsersRound, adminOnly: false },
    { id: 'quotes', path: '/quotes', label: 'Quotations', icon: FileText, adminOnly: false },
    {
      id: 'proforma-group',
      label: 'Proforma Invoices',
      icon: FileSpreadsheet,
      adminOnly: false,
      children: [
        { id: 'new-proforma-invoice', path: '/proforma/new', label: 'New Proforma Invoice', icon: PlusCircle },
        { id: 'proforma-invoices', path: '/proforma/invoices', label: 'Proforma Invoices', icon: Receipt },
      ],
    },
    {
      id: 'sales-group',
      label: 'Invoices',
      icon: Building2,
      adminOnly: false,
      children: [
        { id: 'new-sale', path: '/sales/new', label: 'New Invoice', icon: PlusCircle },
        { id: 'sales-invoices', path: '/sales/invoices', label: 'Invoices', icon: Receipt },
      ],
    },
    // Temporarily commented out Work Management
    // {
    //   id: 'tasks-group',
    //   label: 'Work Management',
    //   icon: CheckSquare,
    //   adminOnly: false,
    //   children: [
    //     { id: 'content', path: '/content', label: 'Content Planner', icon: Film },
    //     { id: 'tasks', path: '/tasks', label: "Today's Tasks", icon: CheckSquare },
    //   ],
    // },
    { id: 'payments', path: '/payments', label: 'Payments', icon: CreditCard, adminOnly: false },
    { id: 'subscriptions', path: '/subscriptions', label: 'Subscriptions', icon: Repeat, adminOnly: false },
    { id: 'reminders', path: '/reminders', label: 'Reminders', icon: Bell, adminOnly: false, count: unreadRemindersCount },
    { id: 'announcements', path: '/announcements', label: 'Announcements', icon: Megaphone, adminOnly: false, count: unreadAnnouncements },
    { id: 'reports', path: '/reports', label: 'Reports & Analytics', icon: BarChart3, adminOnly: true },
    ...(isAdmin ? [{ id: 'settings', path: '/settings', label: 'Settings', icon: Settings, adminOnly: true }] : []),
  ];

  // Specific navigation modules for Super Admin:
  // Order: Dashboard, Organization, Quotes, Proforma Invoices, Invoices, Subscription Plans, Organization Subscriptions
  const superAdminNavItems: NavItem[] = [
    { id: 'dashboard', path: '/', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'organization', path: '/organization', label: 'Organizations', icon: Building2 },
    { id: 'quotes', path: '/quotes', label: 'Quotations', icon: FileText },
    {
      id: 'proforma-group',
      label: 'Proforma Invoices',
      icon: FileSpreadsheet,
      children: [
        { id: 'new-proforma-invoice', path: '/proforma/new', label: 'New Proforma Invoice', icon: PlusCircle },
        { id: 'proforma-invoices', path: '/proforma/invoices', label: 'Proforma Invoices', icon: Receipt },
      ],
    },
    {
      id: 'sales-group',
      label: 'Invoices',
      icon: Building2,
      children: [
        { id: 'new-sale', path: '/sales/new', label: 'New Invoice', icon: PlusCircle },
        { id: 'sales-invoices', path: '/sales/invoices', label: 'Invoices', icon: Receipt },
      ],
    },
    { id: 'subscription-plans', path: '/subscription-plans', label: 'Subscription Plans', icon: Sparkles },
    { id: 'organization-subscriptions', path: '/organization-subscriptions', label: 'Organization Subscriptions', icon: Repeat },
    { id: 'reminders', path: '/reminders', label: 'Reminders', icon: Bell, count: unreadRemindersCount },
    { id: 'announcements', path: '/announcements', label: 'Announcements', icon: Megaphone },
    ...(isAdmin ? [{ id: 'settings', path: '/settings', label: 'Settings', icon: Settings, adminOnly: true }] : []),
  ];

  // Dynamic visible items based on logged in user role & organization type
  const getRoleBasedItems = (): NavItem[] => {
    // 1. Super Admin: Full multi-tenant governance, root licensing, quotations, proforma, and global subscriptions
    if (isSuperAdmin) {
      return superAdminNavItems;
    }

    // 2. Organisation Admin: Multi-branch, Sub-organizations, and complete Client / Sales ERP suites
    if (isOrgAdminUser) {
      return isSaleManagement
        ? salesManagementNavItems
        : clientManagementNavItems;
    }

    // 3. Sub Organisation Admin (e.g. Yaa Creations / Company Admin): Company CRM, leads, quotes, invoices, tasks, inventory
    if (isSubOrgAdmin) {
      const items = isSaleManagement
        ? salesManagementNavItems
        : clientManagementNavItems;
      return items.filter((item) => item.id !== 'organization');
    }

    // 4. Branch Admin: Location-scoped leads, quotes, invoices, inventory, payments, reminders
    if (isBranchAdmin) {
      const items = isSaleManagement
        ? salesManagementNavItems
        : clientManagementNavItems;
      return items.filter((item) => item.id !== 'organization' && item.id !== 'branches');
    }

    // 5. Staff / Sales Executive: Operational execution (Dashboard, Leads, Quotes, Invoices, Tasks, Inventory)
    if (isStaffUser) {
      const staffAllowedIds = [
        'dashboard',
        'ai-copilot',
        'leads',
        'quotes',
        'proforma-group',
        'sales-group',
        'tasks-group',
        'products',
        'billing-parties-group',
        'billing-inventory-group',
        'billing-sales-group',
        'sm-inventory',
        'sm-purchase',
        'sm-sales-hub',
        'sm-cash-bank',
        'sm-reports',
        'reminders',
        'announcements',
      ];
      const items = isSaleManagement
        ? salesManagementNavItems
        : clientManagementNavItems;
      return items.filter((item) => staffAllowedIds.includes(item.id) && !item.adminOnly);
    }

    // Default Fallback
    return isSaleManagement
      ? salesManagementNavItems
      : clientManagementNavItems;
  };

  const visibleItems = getRoleBasedItems();

  const isCurrentActive = (item: NavItem | SubNavItem): boolean => {
    if (item.children && item.children.length > 0) {
      return item.children.some((child) => isCurrentActive(child));
    }
    if (currentTab) {
      return currentTab === item.id;
    }
    if (item.path === '/sale-management') {
      return location.pathname === '/sale-management' || location.pathname === '/sale-management/dashboard';
    }
    if (item.path === '/') {
      return location.pathname === '/';
    }
    if (item.id === 'new-proforma-invoice') {
      return location.pathname === '/proforma/new' || location.pathname === '/proforma';
    }
    if (item.id === 'proforma-invoices') {
      return location.pathname === '/proforma/invoices';
    }
    if (item.id === 'new-sale') {
      return location.pathname === '/sales/new' || location.pathname === '/sales';
    }
    if (item.id === 'sales-invoices') {
      return location.pathname === '/customers' || location.pathname === '/sales/invoices';
    }
    if (item.id === 'organization') {
      return location.pathname === '/organization' || location.pathname.startsWith('/organization/');
    }
    return item.path
      ? location.pathname === item.path || location.pathname.startsWith(`${item.path}/`)
      : false;
  };

  const handleNavClick = (item: NavItem | SubNavItem) => {
    if (!item.path) return;
    // Clicking the item of the page you are ALREADY on means "refresh this page". Clicking any other item is
    // plain navigation: the target page reuses its cached responses while they are still fresh.
    const isRefreshOfCurrentPage = location.pathname === item.path;
    if (onSelectTab) {
      onSelectTab(item.id);
    }
    navigate(item.path);
    if (onClose) {
      onClose();
    }

    if (!isRefreshOfCurrentPage) return;

    // Explicit refresh: invalidate RTK Query cache tags and emit crm:sidebar-navigate so the mounted view reloads
    const tagMap: Record<string, any[]> = {
      '/sale-management/sales/customer': [{ type: 'Customer', id: 'LIST' }],
      '/sale-management/sales/sales-representatives': [{ type: 'SalesRepresentative', id: 'LIST' }],
      '/sale-management/sales/sales-representative': [{ type: 'SalesRepresentative', id: 'LIST' }],
      '/sale-management/sales/quotation': [{ type: 'Estimation', id: 'LIST' }],
      '/sale-management/sales/estimate': [{ type: 'Estimation', id: 'LIST' }],
      '/sale-management/sales/proforma': [{ type: 'ProformaInvoice', id: 'LIST' }],
      '/sale-management/sales/sale-order': [{ type: 'SaleOrder', id: 'LIST' }],
      '/sale-management/sales/order': [{ type: 'SaleOrder', id: 'LIST' }],
      '/sale-management/sales/delivery-challan': [{ type: 'DeliveryChallan', id: 'LIST' }],
      '/sale-management/sales/challan': [{ type: 'DeliveryChallan', id: 'LIST' }],
      '/sale-management/sales/sale': [{ type: 'SalesInvoice', id: 'LIST' }],
      '/sale-management/sales/payment-in': [{ type: 'PaymentIn', id: 'LIST' }],
      '/sale-management/sales/return': [{ type: 'SalesReturn', id: 'LIST' }],
      '/sale-management/sales/collections': ['Collection', { type: 'Collection', id: 'INVOICES_LIST' }],
      '/sale-management/inventory/products': [{ type: 'Product', id: 'LIST' }],
      '/sale-management/inventory/stocks': [{ type: 'Stock', id: 'LIST' }],
      '/sale-management/inventory/category': [{ type: 'Category', id: 'LIST' }],
      '/sale-management/inventory/subcategory': [{ type: 'Subcategory', id: 'LIST' }],
      '/sale-management/purchase/supplier': [{ type: 'Supplier', id: 'LIST' }],
      '/sale-management/purchase/request': [{ type: 'PurchaseRequest', id: 'LIST' }],
      '/sale-management/purchase/purchase': [{ type: 'PurchaseBill', id: 'LIST' }, { type: 'PurchaseOrder', id: 'LIST' }],
      '/sale-management/purchase/return': [{ type: 'PurchaseReturn', id: 'LIST' }],
      '/sale-management/purchase/payment-out': [{ type: 'PaymentOut', id: 'LIST' }],
      '/sale-management/purchase/expense': [{ type: 'Expense', id: 'LIST' }],
    };

    const tagsToInvalidate = tagMap[item.path];
    if (tagsToInvalidate) {
      store.dispatch(baseApi.util.invalidateTags(tagsToInvalidate));
    }

    window.dispatchEvent(
      new CustomEvent('crm:sidebar-navigate', {
        detail: { path: item.path, id: item.id },
      })
    );
  };

  const renderSubNav = (items: SubNavItem[], level: number = 1) => {
    return items.map((subItem) => {
      const SubIcon = subItem.icon;
      const hasChildren = subItem.children && subItem.children.length > 0;
      const active = isCurrentActive(subItem);
      const isSubOpen = !!openGroups[subItem.id];

      if (hasChildren) {
        return (
          <div key={subItem.id} className="mt-1 mb-0.5 first:mt-0.5">
            <button
              id={`sidebar-subgroup-${subItem.id}`}
              onClick={() => toggleGroup(subItem.id)}
              className={`w-full text-left cursor-pointer flex items-center justify-between px-3 py-2 rounded-lg transition-all duration-150 ${active || isSubOpen
                  ? 'bg-white/10 text-white font-bold shadow-xs'
                  : 'text-white/80 hover:bg-white/5 hover:text-white font-semibold'
                }`}
              style={{
                marginLeft: '12px',
                width: 'calc(100% - 12px)',
              }}
            >
              <div className="flex items-center flex-1 min-w-0">
                <div
                  className={`w-6 h-6 rounded-md flex items-center justify-center shrink-0 transition-colors ${active || isSubOpen ? 'bg-white/20 text-white' : 'bg-white/5 text-white/70'
                    }`}
                >
                  <SubIcon className="w-3.5 h-3.5" />
                </div>
                <span className="ml-2.5 flex-1 text-[13.5px] truncate tracking-wide">
                  {subItem.label}
                </span>
              </div>
              <ChevronDown
                className={`w-3.5 h-3.5 text-white/60 transition-transform duration-200 shrink-0 ${isSubOpen ? 'rotate-180' : ''
                  }`}
              />
            </button>

            <div
              className={`grid transition-all duration-200 ease-in-out ${isSubOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0 pointer-events-none'
                }`}
            >
              <div className="overflow-hidden">
                <div
                  className="space-y-0.5 pt-1 pb-1 my-0.5 ml-6 pl-2.5 border-l-2 border-white/15"
                >
                  {renderSubNav(subItem.children!, level + 1)}
                </div>
              </div>
            </div>
          </div>
        );
      }

      return (
        <button
          key={subItem.id}
          id={`sidebar-sublink-${subItem.id}`}
          onClick={() => handleNavClick(subItem)}
          className={`sidebar-link sidebar-sublink w-full text-left cursor-pointer flex items-center py-2 px-2.5 rounded-lg transition-all ${active ? 'active font-bold text-white bg-white/15' : 'text-white/70 hover:text-white hover:bg-white/5'
            }`}
        >
          <div className="flex items-center w-full min-w-0">
            <SubIcon
              className={`w-4 h-4 shrink-0 transition-colors mr-2.5 ${active ? 'text-white' : 'text-white/60'
                }`}
            />
            <span
              className={`text-[13px] truncate leading-relaxed ${active ? 'font-bold text-white' : 'font-normal text-white/80'
                }`}
            >
              {subItem.label}
            </span>
          </div>
        </button>
      );
    });
  };

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpen && onClose && (
        <div
          onClick={onClose}
          className="fixed inset-0 bg-black/50 z-40 lg:hidden backdrop-blur-xs transition-opacity"
        />
      )}

      <aside
        id="main-sidebar"
        style={{
          backgroundColor: '#33077C',
          color: '#FFFFFF',
          borderColor: 'rgba(255, 255, 255, 0.12)',
        }}
        className={`fixed lg:static top-0 bottom-0 left-0 z-50 flex flex-col shrink-0 transition-[width,transform] duration-200 ease-in-out border-r select-none overflow-x-hidden print:hidden ${collapsed ? 'w-20' : 'w-72'
          } ${isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
          }`}
      >
        {/* Brand Header */}
        <div
          className={`${collapsed ? 'px-3 py-4 flex-col gap-2.5' : 'p-5 justify-between'} flex items-center border-b`}
          style={{ borderColor: 'rgba(255, 255, 255, 0.12)' }}
        >
          <div
            className="flex items-center gap-3 cursor-pointer min-w-0"
            onClick={() => visibleItems[0] && handleNavClick(visibleItems[0])}
            onMouseEnter={(e) => showTip(e, { label: 'CoreCentral', subtitle: 'Enterprise Suite' })}
            onMouseLeave={hideTip}
          >
            <div
              style={{
                backgroundColor: 'rgba(255, 255, 255, 0.15)',
                color: '#FFFFFF',
              }}
              className="w-9 h-9 rounded-lg flex items-center justify-center font-bold text-base shadow-xs shrink-0 border border-white/20"
            >
              C
            </div>
            {!collapsed && (
              <div className="flex flex-col min-w-0">
                <span className="font-bold tracking-tight text-lg leading-tight text-white truncate">
                  CoreCentral
                </span>
                <span className="text-[11px] font-semibold tracking-wider uppercase mt-0.5 text-white/70 truncate">
                  Enterprise Suite
                </span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {onToggleCollapse && (
              <button
                type="button"
                id="sidebar-collapse-toggle"
                onClick={() => {
                  hideTip();
                  onToggleCollapse();
                }}
                onMouseEnter={(e) =>
                  showTip(e, { label: 'Expand sidebar', subtitle: 'Show full navigation labels' })
                }
                onMouseLeave={hideTip}
                onFocus={(e) =>
                  showTip(e, { label: 'Expand sidebar', subtitle: 'Show full navigation labels' })
                }
                onBlur={hideTip}
                title={collapsed ? undefined : 'Collapse sidebar'}
                aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                className="hidden lg:inline-flex items-center justify-center w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-white/90 hover:text-white border border-white/15 transition-all cursor-pointer"
              >
                <Menu className="w-4.5 h-4.5" />
              </button>
            )}

            {onClose && (
              <button
                onClick={onClose}
                className="lg:hidden p-1.5 text-white/70 hover:text-white rounded-md hover:bg-white/10 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            )}
          </div>
        </div>

        {/* Module Switcher for Organization Type 0 (ALL) - Hidden for Super Admin */}
        {!isSuperAdmin && orgCaps.isAll && !collapsed && (
          <div className="px-3 pt-3 pb-2 border-b border-white/10">
            <div className="flex items-center gap-2">
              <button
                type="button"
                id="switch-client-management-button"
                onClick={() => handleSwitchOrgType('Client Management')}
                className={`flex-1 py-2 px-2.5 rounded-xl text-xs font-bold transition-all duration-150 cursor-pointer flex items-center justify-center gap-1.5 ${
                  activeOrgType === 'Client Management'
                    ? 'bg-white text-[#33077C] shadow-sm font-extrabold'
                    : 'bg-white/10 text-white/80 hover:text-white hover:bg-white/20 border border-white/15 font-semibold'
                }`}
              >
                {activeOrgType === 'Client Management' && (
                  <Check className="w-3.5 h-3.5 stroke-[3] text-[#33077C] shrink-0" />
                )}
                <span className="truncate">Client Mgmt</span>
              </button>

              <button
                type="button"
                id="switch-sales-management-button"
                onClick={() => handleSwitchOrgType('Sales Management')}
                className={`flex-1 py-2 px-2.5 rounded-xl text-xs font-bold transition-all duration-150 cursor-pointer flex items-center justify-center gap-1.5 ${
                  activeOrgType === 'Sales Management'
                    ? 'bg-white text-[#33077C] shadow-sm font-extrabold'
                    : 'bg-white/10 text-white/80 hover:text-white hover:bg-white/20 border border-white/15 font-semibold'
                }`}
              >
                {activeOrgType === 'Sales Management' && (
                  <Check className="w-3.5 h-3.5 stroke-[3] text-[#33077C] shrink-0" />
                )}
                <span className="truncate">Sale Mgmt</span>
              </button>
            </div>
          </div>
        )}

        {!isSuperAdmin && orgCaps.isAll && collapsed && (
          <div className="px-2 pt-2.5 pb-2 flex justify-center border-b border-white/10">
            <button
              type="button"
              id="switch-module-collapsed-button"
              onClick={() => {
                hideTip();
                handleSwitchOrgType(activeOrgType === 'Sales Management' ? 'Client Management' : 'Sales Management');
              }}
              onMouseEnter={(e) =>
                showTip(e, {
                  label: activeOrgType === 'Sales Management' ? 'Sale Management' : 'Client Management',
                  subtitle: 'Click to switch workspace',
                })
              }
              onMouseLeave={hideTip}
              onFocus={(e) =>
                showTip(e, {
                  label: activeOrgType === 'Sales Management' ? 'Sale Management' : 'Client Management',
                  subtitle: 'Click to switch workspace',
                })
              }
              onBlur={hideTip}
              className="w-10 h-10 rounded-xl bg-white text-[#33077C] hover:bg-slate-50 flex items-center justify-center transition-all cursor-pointer shadow-xs font-bold text-xs"
            >
              {activeOrgType === 'Sales Management' ? 'SM' : 'CM'}
            </button>
          </div>
        )}

        {/* Navigation Links */}
        <nav
          onScroll={hideTip}
          className="mt-2 flex-1 overflow-y-auto overflow-x-hidden space-y-1 px-3 py-2 no-scrollbar"
        >
          {visibleItems.map((item) => {
            const Icon = item.icon;

            // Handle Dropdown with Children (e.g. Sales group, Tasks group)
            if (item.children && item.children.length > 0) {
              const isGroupActive = item.children.some((child) => isCurrentActive(child));
              const isGroupOpen = !!openGroups[item.id];

              return (
                <div key={item.id} className="space-y-0.5">
                  <button
                    id={`sidebar-link-${item.id}`}
                    onClick={() => {
                      hideTip();
                      if (collapsed && onToggleCollapse) {
                        onToggleCollapse();
                        setOpenGroups((prev) => ({ ...prev, [item.id]: true }));
                      } else {
                        toggleGroup(item.id);
                      }
                    }}
                    onMouseEnter={(e) =>
                      showTip(e, {
                        label: item.label,
                        children: item.children,
                      })
                    }
                    onMouseLeave={scheduleHideTip}
                    onFocus={(e) =>
                      showTip(e, {
                        label: item.label,
                        children: item.children,
                      })
                    }
                    onBlur={scheduleHideTip}
                    className={`sidebar-link sidebar-group-toggle w-full text-left cursor-pointer flex items-center ${collapsed ? 'justify-center' : 'justify-between'} ${isGroupActive ? 'active' : ''
                      }`}
                  >
                    <div className={`flex items-center min-w-0 ${collapsed ? 'justify-center' : 'flex-1'}`}>
                      <Icon
                        className="w-5 h-5 shrink-0 transition-colors"
                        style={{
                          color: isGroupActive ? '#FFFFFF' : 'rgba(255, 255, 255, 0.75)',
                        }}
                      />
                      {!collapsed && (
                        <span className={`ml-3.5 flex-1 text-[15px] truncate leading-relaxed ${isGroupActive ? 'font-extrabold text-white' : 'font-medium text-white/80'
                          }`}>
                          {item.label}
                        </span>
                      )}
                    </div>

                    {!collapsed && (
                      <ChevronDown
                        className={`w-4.5 h-4.5 text-white/70 transition-transform duration-200 shrink-0 ${isGroupOpen ? 'rotate-180' : ''
                          }`}
                      />
                    )}
                  </button>

                  {/* Dropdown Children with smooth height & opacity transition */}
                  {!collapsed && (
                    <div
                      className={`grid transition-all duration-200 ease-in-out ${isGroupOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0 pointer-events-none'
                        }`}
                    >
                      <div className="overflow-hidden">
                        <div className="space-y-0.5 pt-0.5 pb-0.5">
                          {renderSubNav(item.children, 1)}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            }

            const active = isCurrentActive(item);

            return (
              <button
                key={item.id}
                id={`sidebar-link-${item.id}`}
                onClick={() => {
                  hideTip();
                  handleNavClick(item);
                }}
                onMouseEnter={(e) =>
                  showTip(e, {
                    label: item.label,
                    badge: item.badge,
                    count: item.count,
                  })
                }
                onMouseLeave={hideTip}
                onFocus={(e) =>
                  showTip(e, {
                    label: item.label,
                    badge: item.badge,
                    count: item.count,
                  })
                }
                onBlur={hideTip}
                className={`sidebar-link w-full text-left cursor-pointer ${collapsed ? 'justify-center' : ''} ${active ? 'active' : ''
                  }`}
              >
                <div className="relative inline-flex items-center justify-center shrink-0">
                  <Icon
                    className="w-5 h-5 shrink-0 transition-colors"
                    style={{
                      color: active ? '#FFFFFF' : 'rgba(255, 255, 255, 0.75)',
                    }}
                  />
                  {collapsed && item.count !== undefined && item.count > 0 && (
                    <span className="absolute -top-1.5 -right-1.5 min-w-[16px] h-4 px-1 rounded-full bg-rose-500 text-white text-[9px] font-bold flex items-center justify-center shadow-xs">
                      {item.count > 99 ? '99+' : item.count}
                    </span>
                  )}
                </div>

                {!collapsed && (
                  <span className={`ml-3.5 flex-1 text-[15px] truncate leading-relaxed ${active ? 'font-extrabold text-white' : 'font-medium text-white/80'
                    }`}>
                    {item.label}
                  </span>
                )}

                {!collapsed && item.badge && (
                  <span
                    className="text-[10px] font-mono px-1.5 py-0.5 rounded border"
                    style={{
                      backgroundColor: 'rgba(255, 255, 255, 0.15)',
                      borderColor: 'rgba(255, 255, 255, 0.25)',
                      color: '#FFFFFF',
                    }}
                  >
                    {item.badge}
                  </span>
                )}

                {!collapsed && item.count !== undefined && item.count > 0 && (
                  <span
                    style={{
                      backgroundColor: 'var(--accent)',
                      color: 'var(--accent-contrast)',
                    }}
                    className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${active ? '' : 'animate-pulse'
                      }`}
                  >
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* User Profile Footer */}
        <div
          className="mt-auto border-t p-4"
          style={{
            borderColor: 'rgba(255, 255, 255, 0.12)',
            backgroundColor: 'rgba(0, 0, 0, 0.2)',
          }}
        >
          <div
            className={`flex items-center gap-3 ${collapsed ? 'justify-center cursor-default' : ''}`}
            onMouseEnter={(e) => {
              const roleLabel =
                isOrgSuperAdmin || isOrgAdminUser
                  ? 'Organisation Administrator'
                  : isSuperAdmin
                    ? 'Super Administrator'
                    : isSubOrgAdmin
                      ? 'Sub Org Administrator'
                      : isBranchAdmin
                        ? 'Branch Administrator'
                        : 'Staff Member';
              showTip(e, {
                label: roleLabel,
                subtitle: currentUser?.name || undefined,
              });
            }}
            onMouseLeave={hideTip}
          >
            <div
              style={{
                backgroundColor: 'rgba(255, 255, 255, 0.2)',
                color: '#FFFFFF',
              }}
              className="w-9.5 h-9.5 rounded-full flex items-center justify-center font-bold text-xs shrink-0 shadow-xs ring-2 ring-white/20 border border-white/20"
            >
              {currentUser?.name
                ? currentUser.name
                  .split(' ')
                  .map((n) => n[0])
                  .join('')
                  .substring(0, 2)
                  .toUpperCase()
                : 'JD'}
            </div>
            {!collapsed && (
              <div className="flex-1 min-w-0">
                <p className="text-[15px] font-bold truncate tracking-wide text-white">
                  {isOrgSuperAdmin || isOrgAdminUser
                    ? 'Organisation Administrator'
                    : isSuperAdmin
                      ? 'Super Administrator'
                      : isSubOrgAdmin
                        ? 'Sub Org Administrator'
                        : isBranchAdmin
                          ? 'Branch Administrator'
                          : 'Staff Member'}
                </p>
              </div>
            )}
          </div>
        </div>
      </aside>

      {/* Floating Portal Tooltip / Submodules Flyout for Collapsed Sidebar */}
      {collapsed &&
        hoveredTip &&
        typeof document !== 'undefined' &&
        ReactDOM.createPortal(
          hoveredTip.children && hoveredTip.children.length > 0 ? (
            <div
              role="menu"
              onMouseEnter={clearHideTimer}
              onMouseLeave={scheduleHideTip}
              style={{
                position: 'fixed',
                top: `${hoveredTip.top}px`,
                left: `${hoveredTip.left - 10}px`,
              }}
              className="z-[9999] pl-[10px] hidden lg:block animate-in fade-in zoom-in-95 duration-100"
            >
              <div className="relative bg-[#ece6f5] text-[#1E103C] border border-[#33077C]/20 rounded-xl py-2 shadow-xl shadow-purple-950/15 min-w-[220px] max-w-[260px] max-h-[calc(100vh-24px)] flex flex-col">
                {/* Left-pointing arrow */}
                <span
                  aria-hidden="true"
                  style={{ top: `${hoveredTip.arrowTop ?? 20}px` }}
                  className="absolute -left-1.5 -translate-y-1/2 w-2.5 h-2.5 bg-[#ece6f5] border-l border-b border-[#33077C]/20 rotate-45"
                />
                {/* Group Header */}
                <div className="px-3.5 pb-1.5 mb-1 border-b border-[#33077C]/15 flex items-center justify-between gap-2 shrink-0">
                  <span className="text-xs font-extrabold tracking-wide text-[#33077C] uppercase">
                    {hoveredTip.label}
                  </span>
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-[#33077C]/10 text-[#33077C]">
                    {hoveredTip.children.length}
                  </span>
                </div>
                {/* Submodules List */}
                <div className="overflow-y-auto px-1.5 space-y-0.5 no-scrollbar">
                  {hoveredTip.children.map((sub) => {
                    const SubIcon = sub.icon;
                    const active = isCurrentActive(sub);
                    return (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() => {
                          hideTip();
                          handleNavClick(sub);
                        }}
                        className={`w-full text-left flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#33077C] text-white font-bold shadow-xs'
                            : 'text-[#1E103C] hover:bg-[#33077C]/10 hover:text-[#33077C] font-medium'
                        }`}
                      >
                        <SubIcon
                          className={`w-4 h-4 shrink-0 ${active ? 'text-white' : 'text-[#33077C]/80'}`}
                        />
                        <span className="truncate flex-1">{sub.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            <div
              role="tooltip"
              style={{
                position: 'fixed',
                top: `${hoveredTip.top}px`,
                left: `${hoveredTip.left}px`,
                transform: 'translateY(-50%)',
              }}
              className="z-[9999] pointer-events-none hidden lg:block animate-in fade-in zoom-in-95 duration-100"
            >
              <div className="relative bg-[#ece6f5] text-[#1E103C] border border-[#33077C]/20 rounded-xl px-3.5 py-2 shadow-xl shadow-purple-950/15 min-w-max">
                {/* Left-pointing arrow */}
                <span
                  aria-hidden="true"
                  className="absolute -left-1.5 top-1/2 -translate-y-1/2 w-2.5 h-2.5 bg-[#ece6f5] border-l border-b border-[#33077C]/20 rotate-45"
                />
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold tracking-wide text-[#33077C] whitespace-nowrap">
                    {hoveredTip.label}
                  </span>
                  {hoveredTip.badge && (
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#33077C]/10 border border-[#33077C]/20 text-[#33077C]">
                      {hoveredTip.badge}
                    </span>
                  )}
                  {hoveredTip.count !== undefined && hoveredTip.count > 0 && (
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-rose-500 text-white">
                      {hoveredTip.count}
                    </span>
                  )}
                </div>
                {hoveredTip.subtitle && (
                  <p className="text-[10px] text-[#5B3A91] font-medium mt-0.5 whitespace-nowrap">
                    {hoveredTip.subtitle}
                  </p>
                )}
              </div>
            </div>
          ),
          document.body
        )}
    </>
  );
};
