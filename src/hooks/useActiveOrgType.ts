import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import type { ModuleAccess } from '../types';

/** Page address -> plan module id (the ids of the plan form's Module Permissions). A page not listed is never restricted. */
const PAGE_MODULES: Record<string, string> = {
  '/ai-copilot': 'ai_copilot',
  '/organization': 'organizations',
  '/branches': 'branches',
  '/reminders': 'reminders',
  '/announcements': 'announcements',
  '/settings': 'settings',
  // Client Management
  '/leads': 'leads',
  '/products': 'products',
  '/quotes': 'quotes',
  '/proforma': 'proforma',
  '/sales': 'invoices',
  '/customers': 'invoices',
  '/payments': 'payments',
  '/subscriptions': 'subscriptions',
  '/reports': 'reports',
  // Sale Management
  '/sale-management/firms': 'sm_firms',
  '/sale-management/inventory/category': 'sm_inventory_category',
  '/sale-management/inventory/subcategory': 'sm_inventory_subcategory',
  '/sale-management/inventory/products': 'sm_inventory_products',
  '/sale-management/inventory/stocks': 'sm_inventory_stocks',
  '/sale-management/purchase/supplier': 'sm_purchase_supplier',
  '/sale-management/purchase/request': 'sm_purchase_request',
  '/sale-management/purchase/purchase': 'sm_purchase_bills',
  '/sale-management/purchase/return': 'sm_purchase_return',
  '/sale-management/purchase/payment-out': 'sm_purchase_payment_out',
  '/sale-management/purchase/expense': 'sm_purchase_expense',
  '/sale-management/sales/customer': 'sm_sales_hub_customer',
  '/sale-management/sales/sales-representative': 'sm_sales_hub_sales_representative',
  '/sale-management/sales/sales-representatives': 'sm_sales_hub_sales_representative',
  '/sale-management/sales/quotation': 'sm_sales_hub_quotation',
  '/sale-management/sales/estimate': 'sm_sales_hub_quotation',
  '/sale-management/sales/proforma': 'sm_sales_hub_proforma',
  '/sale-management/sales/sale-order': 'sm_sales_hub_sales_order',
  '/sale-management/sales/order': 'sm_sales_hub_sales_order',
  '/sale-management/sales/delivery-challan': 'sm_sales_hub_delivery_challan',
  '/sale-management/sales/challan': 'sm_sales_hub_delivery_challan',
  '/sale-management/sales/sale': 'sm_sales_hub_sales_invoice',
  '/sale-management/sales/payment-in': 'sm_sales_hub_payment_in',
  '/sale-management/sales/payment': 'sm_sales_hub_payment_in',
  '/sale-management/sales/return': 'sm_sales_hub_sales_return',
  '/sale-management/sales/collections': 'sm_sales_hub_collections',
  '/sale-management/sales/collection': 'sm_sales_hub_collections',
  '/sale-management/cash-bank/accounts': 'sm_cash_bank_accounts',
  '/sale-management/cash-bank/cash': 'sm_cash_bank_cash',
  '/sale-management/reports': 'sm_reports',
};

const DASHBOARD_PAGES = ['/', '/sale-management', '/sale-management/dashboard'];
const CLIENT_MODULES = ['products', 'leads', 'quotes', 'proforma', 'invoices', 'payments', 'subscriptions', 'reports'];
const PARENT_MODULES = ['sm_inventory', 'sm_purchase', 'sm_sales_hub', 'sm_cash_bank'];

// Landing pages in menu order. Pages that a role or a setting can also close (Branches, Firms, Settings...) are left out.
const SHARED_LANDING_PAGES = ['/ai-copilot', '/reminders', '/announcements'];
const CLIENT_LANDING_PAGES = [
  '/', '/leads', '/products', '/quotes', '/proforma/invoices', '/sales/invoices', '/payments', '/subscriptions',
  ...SHARED_LANDING_PAGES,
];
const SALE_LANDING_PAGES = [
  '/sale-management',
  ...Object.keys(PAGE_MODULES).filter((page) => /^\/sale-management\/(?!firms)/.test(page)),
  ...SHARED_LANDING_PAGES,
];

/** False only when the plan restricts the module this page belongs to. */
export const isPageInPlan = (pathname: string, access?: ModuleAccess | null): boolean => {
  const modules = access?.modules;
  if (!modules) return true;
  const path = pathname.replace(/\/+$/, '') || '/';
  let moduleId: string | undefined = DASHBOARD_PAGES.includes(path) ? 'dashboard' : undefined;
  // /quotes/new belongs to /quotes: drop the last part until a listed page is found
  for (let page = path; !moduleId && page; page = page.slice(0, page.lastIndexOf('/'))) moduleId = PAGE_MODULES[page];
  if (!moduleId) return true;
  const parentId = PARENT_MODULES.find((id) => moduleId!.startsWith(`${id}_`));
  return (modules[moduleId] ?? (parentId ? modules[parentId] : undefined)) !== 'none';
};

/** The first page the plan allows in this suite, or undefined when it allows none. */
export const firstPageInPlan = (isSaleManagement: boolean, access?: ModuleAccess | null): string | undefined =>
  (isSaleManagement ? SALE_LANDING_PAGES : CLIENT_LANDING_PAGES).find((page) => isPageInPlan(page, access));

/** The signed-in user's plan restrictions; the platform super admin has none. */
export function usePlanModules() {
  const { currentUser, isSuperAdmin } = useAuth();
  const access = isSuperAdmin ? null : currentUser?.moduleAccess;
  return { access, isInPlan: (pathname: string) => isPageInPlan(pathname, access) };
}

/** Whether the plan leaves nothing usable in a product: then there is nothing to switch to. */
const isProductRestricted = (access: ModuleAccess | null | undefined, isSaleManagement: boolean): boolean => {
  const modules = Object.entries(access?.modules ?? {}).filter(([id]) =>
    isSaleManagement ? id.startsWith('sm_') : CLIENT_MODULES.includes(id)
  );
  return modules.length > 0 && modules.every(([, value]) => value === 'none');
};

export interface OrgCapabilities {
  isAll: boolean;
  isSaleOnly: boolean;
  isClientOnly: boolean;
}

export function useActiveOrgType() {
  const { currentUser } = useAuth();

  const getCapabilities = useCallback((): OrgCapabilities => {
    const org =
      (currentUser as any)?.organization ||
      (currentUser as any)?.memberships?.[0]?.organization;
    const rawType =
      org?.organizationType ??
      (currentUser as any)?.organizationType ??
      localStorage.getItem('user_organization_type');
    const rawTypeName = (
      org?.organizationTypeName ??
      (currentUser as any)?.organizationTypeName ??
      localStorage.getItem('user_organization_type_name') ??
      ''
    )
      .toString()
      .toUpperCase();
    const normalizedTypeName = rawTypeName.replace(/_/g, ' ').trim();
    const orgName = (
      org?.name ||
      currentUser?.name ||
      localStorage.getItem('active_organization') ||
      ''
    ).toLowerCase();

    const rawTypeStr = rawType !== undefined && rawType !== null ? String(rawType).trim() : '';
    const rawTypeUpper = rawTypeStr.toUpperCase();

    let isAll = false;
    let isSaleOnly = false;
    let isClientOnly = false;

    // Strict capability detection:
    // 1 / CLIENT_MANAGEMENT / Software -> Client Management Only
    // 2 / SALE_MANAGEMENT / Retail -> Sale Management Only
    // 0 / ALL -> Both Suites Switchable
    if (
      rawTypeStr === '1' ||
      rawTypeUpper === 'SOFTWARE' ||
      normalizedTypeName === 'SOFTWARE' ||
      normalizedTypeName === 'CLIENT MANAGEMENT' ||
      rawTypeName === 'CLIENT_MANAGEMENT' ||
      rawTypeName === 'CLIENT'
    ) {
      isClientOnly = true;
    } else if (
      rawTypeStr === '2' ||
      rawTypeUpper === 'RETAIL' ||
      normalizedTypeName === 'RETAIL' ||
      normalizedTypeName === 'SALE MANAGEMENT' ||
      normalizedTypeName === 'SALES MANAGEMENT' ||
      rawTypeName === 'SALE_MANAGEMENT' ||
      rawTypeName === 'SALES_MANAGEMENT' ||
      rawTypeName === 'SALE' ||
      rawTypeName === 'SALES'
    ) {
      isSaleOnly = true;
    } else if (
      rawTypeStr === '0' ||
      rawTypeStr === '3' ||
      rawTypeUpper === 'ALL' ||
      rawTypeUpper === 'BOTH' ||
      rawTypeName === 'ALL' ||
      normalizedTypeName === 'ALL' ||
      rawTypeName === 'BOTH' ||
      normalizedTypeName === 'BOTH'
    ) {
      isAll = true;
    } else {
      if (orgName.includes('yaa creations') || orgName.includes('yaa connect')) {
        isAll = true;
      } else if (
        ['fts academy', 'fyndus academy', 'polihills'].includes(orgName) ||
        orgName.includes('sale')
      ) {
        isSaleOnly = true;
      } else if (orgName.includes('client')) {
        isClientOnly = true;
      } else {
        isAll = true;
      }
    }

    if (isAll) {
      const noClient = isProductRestricted(currentUser?.moduleAccess, false);
      const noSale = isProductRestricted(currentUser?.moduleAccess, true);
      if (noClient !== noSale) return { isAll: false, isSaleOnly: noClient, isClientOnly: noSale };
    }

    return { isAll, isSaleOnly, isClientOnly };
  }, [currentUser]);

  const getActiveType = useCallback((): 'Client Management' | 'Sales Management' => {
    const caps = getCapabilities();
    if (caps.isClientOnly) return 'Client Management';
    if (caps.isSaleOnly) return 'Sales Management';

    const savedType =
      localStorage.getItem('active_org_type_view') ||
      localStorage.getItem('active_org_type_orgsuperadmin');
    if (savedType) {
      if (savedType.toLowerCase().includes('sale')) return 'Sales Management';
      if (savedType.toLowerCase().includes('client')) return 'Client Management';
    }
    return 'Client Management';
  }, [getCapabilities]);

  const [activeOrgType, setActiveOrgTypeState] = useState<'Client Management' | 'Sales Management'>(
    getActiveType
  );

  const setOrgType = useCallback(
    (type: 'Client Management' | 'Sales Management') => {
      const caps = getCapabilities();
      if (caps.isClientOnly && type !== 'Client Management') return;
      if (caps.isSaleOnly && type !== 'Sales Management') return;

      setActiveOrgTypeState(type);
      localStorage.setItem('active_org_type_view', type);
      localStorage.setItem('active_org_type_orgsuperadmin', type);
      window.dispatchEvent(new CustomEvent('orgTypeChanged', { detail: type }));
    },
    [getCapabilities]
  );

  useEffect(() => {
    setActiveOrgTypeState(getActiveType());

    const handleOrgTypeChange = (e: any) => {
      const caps = getCapabilities();
      if (caps.isClientOnly) {
        setActiveOrgTypeState('Client Management');
        return;
      }
      if (caps.isSaleOnly) {
        setActiveOrgTypeState('Sales Management');
        return;
      }
      if (e?.detail) {
        const val = typeof e.detail === 'string' ? e.detail : e.detail.organizationType || '';
        if (val.toLowerCase().includes('sale')) {
          setActiveOrgTypeState('Sales Management');
        } else if (val.toLowerCase().includes('client')) {
          setActiveOrgTypeState('Client Management');
        } else {
          setActiveOrgTypeState(getActiveType());
        }
      } else {
        setActiveOrgTypeState(getActiveType());
      }
    };

    const handleOrgChange = (e: any) => {
      const caps = getCapabilities();
      if (caps.isClientOnly) {
        setActiveOrgTypeState('Client Management');
        return;
      }
      if (caps.isSaleOnly) {
        setActiveOrgTypeState('Sales Management');
        return;
      }
      if (e?.detail?.organizationType) {
        const val = e.detail.organizationType;
        if (val.toLowerCase().includes('sale')) {
          setActiveOrgTypeState('Sales Management');
        } else if (val.toLowerCase().includes('client')) {
          setActiveOrgTypeState('Client Management');
        }
      }
    };

    window.addEventListener('orgTypeChanged', handleOrgTypeChange);
    window.addEventListener('orgChanged', handleOrgChange);
    window.addEventListener('storage', handleOrgTypeChange);

    return () => {
      window.removeEventListener('orgTypeChanged', handleOrgTypeChange);
      window.removeEventListener('orgChanged', handleOrgChange);
      window.removeEventListener('storage', handleOrgTypeChange);
    };
  }, [getActiveType, getCapabilities]);

  const caps = getCapabilities();
  const resolvedActiveType = caps.isClientOnly
    ? 'Client Management'
    : caps.isSaleOnly
    ? 'Sales Management'
    : activeOrgType;

  const isSaleManagement = resolvedActiveType === 'Sales Management';
  const isClientManagement = !isSaleManagement;

  return {
    activeOrgType: resolvedActiveType,
    setOrgType,
    isSaleManagement,
    isClientManagement,
    isAll: caps.isAll,
    isSaleOnly: caps.isSaleOnly,
    isClientOnly: caps.isClientOnly,
  };
}
