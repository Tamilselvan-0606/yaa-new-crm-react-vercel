import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  IndianRupee,
  Calendar,
  Clock,
  CheckCircle2,
  CreditCard,
  History,
  FileText,
  UserCheck,
  Loader2,
  FileSpreadsheet,
  Printer,
  Check,
  Plus,
  Eye,
  ArrowLeft,
} from 'lucide-react';
import type { SaleTransaction, SalesCustomer, SalePaymentRecord } from '../../../store/useSalesManagementStore';
import { CommonTableHead } from '../../../components/common/CommonTableHead';
import { Button } from '../../../components/common/Button';
import { Modal } from '../../../components/common/Modal';
import { Pagination } from '../../../components/common/Pagination';
import { SearchBar } from '../../../components/common/SearchBar';
import { FilterDropdown } from '../../../components/common/FilterDropdown';
import { DateInput } from '../../../components/common/DateInput';
import { FormError } from '../../../components/common/FormError';
import { SaleActionDropdown } from '../utils/SaleActionDropdown';
import { CustomerCell } from '../utils/CustomerCell';
import { FormLabel, FORM_INPUT_CLS, FORM_SELECT_CLS, FORM_TEXTAREA_CLS, handleNonNegativeKeyDown } from '../utils/formUtils';
import { formatDate } from '../utils/dateUtils';
import { fetchAllReportRows, runReport } from '../../../utils/reportData';
import { exportTableToExcel } from '../../../utils/excelExport';
import { printTableReport } from '../../../utils/printUtils';
import { toast } from '../../../utils/toast';
import {
  checkMoney,
  checkRequiredDate,
  checkDateNotBefore,
  checkPaymentWithinBalance,
  useFieldErrors,
  useRevalidateAfterSubmit,
  useSubmitGuard,
  extractApiFieldErrors,
  getApiErrorMessage,
  type FieldErrors,
} from '../../../utils/formValidation';
import {
  sanitizePaymentReferenceInput,
  isValidPaymentReference,
  PAYMENT_REFERENCE_ERROR_MESSAGE,
} from '../../../utils/validation';
import { store } from '../../../store/store';
import { baseApi } from '../../../api/baseApi';
import {
  collectionApi,
  ApiCollectionInvoiceItem,
  CollectionDashboardMetrics,
  CustomerAssignmentItem,
} from '../../../api/commerce/collectionApi';
import { salesRepresentativeApi, ApiSalesRepresentative } from '../../../api/commerce/salesRepresentativeApi';
import { commerceInvoiceApi, mapApiInvoiceToSaleTransaction } from '../../../api/commerce/invoiceApi';
import { commercePaymentInApi } from '../../../api/commerce/paymentInApi';
import { customerApi, mapApiCustomerToSalesCustomer } from '../../../api/commerce/customerApi';

type CollectionFilterTab = 'all' | 'upcoming' | 'due-today' | 'overdue' | 'partially-paid' | 'paid';
type AutoCollectionStatus = 'Upcoming' | 'Due Today' | 'Overdue' | 'Partially Paid' | 'Paid';

interface CollectionItem {
  id: string;
  invoice: SaleTransaction;
  invoiceNumber: string;
  invoiceDate: string;
  dueDate: string;
  customerId: string;
  customerCode: string;
  customerName: string;
  customerPhone: string;
  salesRepId: string;
  salesRepName: string;
  invoiceTotal: number;
  paidAmount: number;
  outstandingAmount: number;
  status: AutoCollectionStatus;
  isPaid: boolean;
  isPartial: boolean;
  isOverdue: boolean;
  isDueToday: boolean;
  isUpcoming: boolean;
  isCancelled: boolean;
}

interface InvoicePaymentHistoryRow {
  id: string;
  receiptNo: string;
  invoiceNo?: string;
  paymentDate: string;
  paymentMethod: string;
  referenceNo?: string;
  notes?: string;
  amount: number;
  status: string;
}

interface CustomerCollectionGroup {
  key: string;
  customerId: string;
  customerCode: string;
  customerName: string;
  customerPhone: string;
  salesRepId: string;
  salesRepName: string;
  invoices: CollectionItem[];
  invoiceCount: number;
  openInvoiceCount: number;
  overdueCount: number;
  dueTodayCount: number;
  partialCount: number;
  paidCount: number;
  earliestDueDate: string;
  invoiceTotal: number;
  paidAmount: number;
  outstandingAmount: number;
  status: AutoCollectionStatus;
  isPaid: boolean;
  isPartial: boolean;
  isOverdue: boolean;
  isDueToday: boolean;
  isUpcoming: boolean;
}

const getLocalTodayISO = (): string => {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const fmtCurrency = (value: number): string =>
  Number(value || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const ALLOWED_PAYMENT_METHODS = ['Cash', 'UPI', 'Bank Transfer', 'Cheque'] as const;

export const CollectionsView: React.FC = () => {
  const todayStr = getLocalTodayISO();

  // Reference lists loaded read-only (Customer module remains 100% untouched)
  const [customers, setCustomers] = useState<SalesCustomer[]>([]);
  const [liveReps, setLiveReps] = useState<ApiSalesRepresentative[]>([]);
  const [apiAssignments, setApiAssignments] = useState<CustomerAssignmentItem[]>([]);

  // Main collection data
  const [apiInvoices, setApiInvoices] = useState<ApiCollectionInvoiceItem[]>([]);
  const [sales, setSales] = useState<SaleTransaction[]>([]);
  const [dashboardMetrics, setDashboardMetrics] = useState<CollectionDashboardMetrics | null>(null);
  const [isMetricsLoading, setIsMetricsLoading] = useState(false);
  const [isInvoicesLoading, setIsInvoicesLoading] = useState(false);

  // Filters & search
  const [activeTab, setActiveTab] = useState<CollectionFilterTab>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [pendingRepFilter, setPendingRepFilter] = useState<string>('ALL');
  const [selectedRepFilter, setSelectedRepFilter] = useState<string>('ALL');
  const [pendingDueDateFilter, setPendingDueDateFilter] = useState<string>('ALL');
  const [dueDateFilter, setDueDateFilter] = useState<string>('ALL');
  const [pendingExactDueDate, setPendingExactDueDate] = useState<string>('');
  const [exactDueDate, setExactDueDate] = useState<string>('');
  const [pendingPaymentStatusFilter, setPendingPaymentStatusFilter] = useState<string>('ALL');
  const [paymentStatusFilter, setPaymentStatusFilter] = useState<string>('ALL');

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);

  // Modals
  const [selectedItem, setSelectedItem] = useState<CollectionItem | null>(null);
  const [isRecordPaymentModalOpen, setIsRecordPaymentModalOpen] = useState(false);
  const [isInvoiceModalOpen, setIsInvoiceModalOpen] = useState(false);
  const [isHistoryModalOpen, setIsHistoryModalOpen] = useState(false);
  const [selectedCustomerGroupKey, setSelectedCustomerGroupKey] = useState<string | null>(null);
  const [isCustomerInvoicesModalOpen, setIsCustomerInvoicesModalOpen] = useState(false);
  const [historyCustomerGroupKey, setHistoryCustomerGroupKey] = useState<string | null>(null);

  // Invoice detail & payment history state
  const [detailedInvoice, setDetailedInvoice] = useState<SaleTransaction | null>(null);
  const [paymentHistoryRows, setPaymentHistoryRows] = useState<InvoicePaymentHistoryRow[]>([]);
  const [isHistoryLoading, setIsHistoryLoading] = useState(false);

  // Record Payment form state
  const [paymentAmount, setPaymentAmount] = useState<string>('');
  const [paymentDate, setPaymentDate] = useState<string>(todayStr);
  const [paymentMethod, setPaymentMethod] = useState<string>('Cash');
  const [paymentReference, setPaymentReference] = useState<string>('');
  const [paymentNotes, setPaymentNotes] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const payFE = useFieldErrors();
  const payGuard = useSubmitGuard();

  // Load reference Customers + Reps once on mount
  useEffect(() => {
    let cancelled = false;
    fetchAllReportRows(async (page, size) => {
      const res = await customerApi.getCustomers({
        pagination_required: true,
        page_no: page,
        page_size: size,
      });
      return {
        items: res?.success && Array.isArray(res.data) ? res.data.map(mapApiCustomerToSalesCustomer) : [],
        totalRecords: res?.pagination?.totalRecords,
        totalPages: res?.pagination?.totalPages,
        hasNextPage: res?.pagination?.hasNextPage,
      };
    }, 200)
      .then((list) => {
        if (!cancelled) setCustomers(list);
      })
      .catch(() => {});

    salesRepresentativeApi
      .getList({ limit: 200 })
      .then((res) => {
        if (!cancelled && res?.success) setLiveReps(res.data ?? []);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, []);

  const loadMetrics = React.useCallback(async () => {
    try {
      setIsMetricsLoading(true);
      const res = await collectionApi.getCollectionMetrics({
        salesRepresentativeId: selectedRepFilter !== 'ALL' ? selectedRepFilter : undefined,
        referenceDate: todayStr,
      });
      if (res?.success && res.data) {
        setDashboardMetrics(res.data);
      }
    } catch (err) {
      console.error('Failed to load collection metrics:', err);
    } finally {
      setIsMetricsLoading(false);
    }
  }, [selectedRepFilter, todayStr]);

  const requestSeqRef = useRef(0);
  const loadInvoices = React.useCallback(async () => {
    const reqId = ++requestSeqRef.current;
    try {
      setIsInvoicesLoading(true);
      const [colRows, invRows, assignRes] = await Promise.allSettled([
        fetchAllReportRows(async (page, size) => {
          const res = await collectionApi.getCollectionInvoices({
            tab: 'any',
            page,
            limit: size,
          });
          return {
            items: res?.success && Array.isArray(res.data) ? res.data : [],
            totalRecords: res?.pagination?.totalRecords,
            totalPages: res?.pagination?.totalPages,
            hasNextPage: res?.pagination?.hasNextPage,
          };
        }, 200),
        fetchAllReportRows(async (page, size) => {
          const res = await commerceInvoiceApi.getInvoices({
            pagination_required: true,
            page_no: page,
            page_size: size,
          });
          return {
            items: res?.success && Array.isArray(res.data) ? res.data.map(mapApiInvoiceToSaleTransaction) : [],
            totalRecords: res?.pagination?.totalRecords,
            totalPages: res?.pagination?.totalPages,
            hasNextPage: res?.pagination?.hasNextPage,
          };
        }, 200),
        collectionApi.getCustomerAssignments({ limit: 200 }),
      ]);

      if (reqId !== requestSeqRef.current) return;

      if (colRows.status === 'fulfilled') {
        setApiInvoices(colRows.value);
      } else if (colRows.status === 'rejected') {
        setApiInvoices([]);
      }

      if (invRows.status === 'fulfilled') {
        setSales(invRows.value);
      }

      if (assignRes.status === 'fulfilled' && assignRes.value?.success && Array.isArray(assignRes.value.data)) {
        setApiAssignments(assignRes.value.data);
      }
    } catch (err: any) {
      if (reqId === requestSeqRef.current) {
        toast.error(getApiErrorMessage(err, 'Could not load collection invoices.'));
      }
    } finally {
      if (reqId === requestSeqRef.current) setIsInvoicesLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMetrics();
  }, [loadMetrics]);

  useEffect(() => {
    loadInvoices();
  }, [loadInvoices]);

  useEffect(() => {
    const handleSidebarNavigate = (e: Event) => {
      const detail = (e as CustomEvent<{ path: string; id: string }>).detail;
      if (
        detail?.path === '/sale-management/sales/collections' ||
        detail?.id === 'sales-hub-collections' ||
        detail?.id === 'billing-collections'
      ) {
        loadMetrics();
        loadInvoices();
      }
    };
    window.addEventListener('crm:sidebar-navigate', handleSidebarNavigate);
    return () => window.removeEventListener('crm:sidebar-navigate', handleSidebarNavigate);
  }, [loadMetrics, loadInvoices]);

  // Automatic status classification helper (reused consistently for table, filters, and reports)
  const classifyInvoice = React.useCallback(
    (invoiceTotal: number, paidAmount: number, outstandingAmount: number, dueDate: string) => {
      const isPaid = outstandingAmount <= 0;
      const isPartial = !isPaid && paidAmount > 0;
      const isOverdue = !isPaid && Boolean(dueDate) && dueDate < todayStr;
      const isDueToday = !isPaid && Boolean(dueDate) && dueDate === todayStr;
      const isUpcoming = !isPaid && (!dueDate || dueDate > todayStr);

      let status: AutoCollectionStatus = 'Upcoming';
      if (isPaid) status = 'Paid';
      else if (isOverdue) status = 'Overdue';
      else if (isPartial) status = 'Partially Paid';
      else if (isDueToday) status = 'Due Today';
      else status = 'Upcoming';

      return { status, isPaid, isPartial, isOverdue, isDueToday, isUpcoming };
    },
    [todayStr],
  );

  // Merge API collection invoices + sales invoices + Customer->Rep assignments (preserving historical invoice rep)
  const collectionItems = useMemo<CollectionItem[]>(() => {
    const customerById = new Map<string, SalesCustomer>();
    customers.forEach((c) => {
      if (c?.id) customerById.set(c.id, c);
    });

    const assignmentByCustomerId = new Map<string, CustomerAssignmentItem>();
    apiAssignments.forEach((a) => {
      if (a?.id) assignmentByCustomerId.set(a.id, a);
    });

    const repById = new Map<string, ApiSalesRepresentative>();
    const repByName = new Map<string, ApiSalesRepresentative>();
    liveReps.forEach((r) => {
      repById.set(r.id, r);
      if (r.name?.trim()) repByName.set(r.name.trim().toLowerCase(), r);
    });

    const salesByKey = new Map<string, SaleTransaction>();
    sales.forEach((s) => {
      const key = (s.invoiceNo || s.id || '').trim().toUpperCase();
      if (key) salesByKey.set(key, s);
    });

    const resolveRep = (
      invRepId?: string | null,
      invRepName?: string | null,
      customerId?: string | null,
      customerName?: string | null,
    ) => {
      const matchedCust =
        (customerId ? customerById.get(customerId) : undefined) ||
        customers.find(
          (c) => customerName && c.name?.trim().toLowerCase() === customerName.trim().toLowerCase(),
        ) ||
        null;
      const matchedAssignment =
        (customerId ? assignmentByCustomerId.get(customerId) : undefined) ||
        apiAssignments.find(
          (a) => customerName && a.customerName?.trim().toLowerCase() === customerName.trim().toLowerCase(),
        ) ||
        null;

      // Priority 1: Preserve existing historical invoice-level rep association
      const cleanInvRepName =
        invRepName && invRepName.trim().toLowerCase() !== 'unassigned' ? invRepName.trim() : '';
      const invMatchedRepByName = cleanInvRepName ? repByName.get(cleanInvRepName.toLowerCase()) : undefined;

      // Priority 2: Customer module's assigned sales representative
      const resolvedRepId =
        invRepId ||
        invMatchedRepByName?.id ||
        matchedCust?.salesRepresentativeId ||
        matchedAssignment?.salesRepresentative?.id ||
        '';

      const resolvedRep = resolvedRepId ? repById.get(resolvedRepId) : undefined;
      const resolvedRepName =
        cleanInvRepName ||
        resolvedRep?.name ||
        matchedCust?.salesRepresentativeName ||
        matchedAssignment?.salesRepresentative?.name ||
        'Unassigned';

      return {
        matchedCust,
        salesRepId: resolvedRepId,
        salesRepName: resolvedRepName || 'Unassigned',
      };
    };

    const itemsMap = new Map<string, CollectionItem>();

    // 1. Authoritative invoices from /commerce/invoices (has full line items + payments + historical rep)
    sales.forEach((sale) => {
      const key = (sale.invoiceNo || sale.id || '').trim().toUpperCase();
      if (!key) return;

      const isCancelled = sale.saleStatus === 'Cancelled' || (sale as any).status === 'Cancelled';
      const invoiceTotal = Math.max(0, Number(sale.grandTotal || 0));
      const balance =
        sale.balance !== undefined && sale.balance !== null
          ? Math.max(0, Number(sale.balance))
          : Math.max(0, invoiceTotal - Number(sale.paidAmount || 0));
      const paidAmount = Math.max(
        0,
        sale.paidAmount !== undefined && sale.paidAmount !== null
          ? Number(sale.paidAmount)
          : Math.max(0, invoiceTotal - balance),
      );
      const dueDate = sale.dueDate || sale.saleDate || '';
      const flags = classifyInvoice(invoiceTotal, paidAmount, balance, dueDate);
      const { matchedCust, salesRepId, salesRepName } = resolveRep(
        sale.salesRepresentativeId,
        sale.salesRepresentativeName || sale.salesperson,
        sale.customerId,
        sale.customerName,
      );

      itemsMap.set(key, {
        id: sale.id,
        invoice: sale,
        invoiceNumber: sale.invoiceNo,
        invoiceDate: sale.saleDate,
        dueDate,
        customerId: sale.customerId || matchedCust?.id || '',
        customerCode: sale.customerCode || matchedCust?.customerCode || '',
        customerName: sale.customerName || matchedCust?.name || 'Direct Customer',
        customerPhone: sale.customerPhone || matchedCust?.phone || '',
        salesRepId,
        salesRepName,
        invoiceTotal,
        paidAmount,
        outstandingAmount: balance,
        ...flags,
        isCancelled,
      });
    });

    // 2. Overlay / merge any rows from /commerce/collections/invoices
    apiInvoices.forEach((inv) => {
      const key = (inv.invoiceNo || inv.id || '').trim().toUpperCase();
      if (!key) return;

      const matchedSale = salesByKey.get(key);
      const isCancelled =
        (inv as any).status === 'Cancelled' ||
        (inv.paymentStatus as string) === 'Cancelled' ||
        matchedSale?.saleStatus === 'Cancelled' ||
        (matchedSale as any)?.status === 'Cancelled';

      const invoiceTotal = Math.max(0, Number(inv.grandTotal ?? matchedSale?.grandTotal ?? 0));
      const balance =
        inv.balance !== undefined && inv.balance !== null
          ? Math.max(0, Number(inv.balance))
          : Math.max(0, invoiceTotal - Number(inv.paidAmount ?? matchedSale?.paidAmount ?? 0));
      const paidAmount = Math.max(
        0,
        inv.paidAmount !== undefined && inv.paidAmount !== null
          ? Number(inv.paidAmount)
          : Math.max(0, invoiceTotal - balance),
      );
      const dueDate = inv.dueDate || matchedSale?.dueDate || inv.invoiceDate || '';
      const flags = classifyInvoice(invoiceTotal, paidAmount, balance, dueDate);

      const { matchedCust, salesRepId, salesRepName } = resolveRep(
        matchedSale?.salesRepresentativeId || inv.salesRepresentativeId,
        inv.salesRepresentativeName || matchedSale?.salesRepresentativeName || matchedSale?.salesperson,
        inv.customerId || matchedSale?.customerId,
        inv.customerName || matchedSale?.customerName,
      );

      const fallbackSale: SaleTransaction = matchedSale || ({
        id: inv.id,
        invoiceNo: inv.invoiceNo,
        saleDate: inv.invoiceDate,
        dueDate,
        customerId: inv.customerId,
        customerName: inv.customerName,
        customerPhone: inv.customerPhone,
        customerEmail: inv.customerEmail,
        items: [],
        subtotal: invoiceTotal,
        totalDiscount: 0,
        totalTax: 0,
        grandTotal: invoiceTotal,
        paidAmount,
        balance,
        paymentMethod: 'Cash',
        paymentStatus: flags.isPaid ? 'Paid' : flags.isPartial ? 'Partial' : 'Unpaid',
        saleStatus: isCancelled ? 'Cancelled' : 'Confirmed',
        salesRepresentativeId: salesRepId || undefined,
        salesRepresentativeName: salesRepName !== 'Unassigned' ? salesRepName : undefined,
        createdAt: inv.invoiceDate,
        updatedAt: inv.invoiceDate,
      } as any);

      itemsMap.set(key, {
        id: inv.id,
        invoice: fallbackSale,
        invoiceNumber: inv.invoiceNo,
        invoiceDate: inv.invoiceDate,
        dueDate,
        customerId: inv.customerId || matchedCust?.id || '',
        customerCode: matchedSale?.customerCode || matchedCust?.customerCode || '',
        customerName: inv.customerName || matchedCust?.name || 'Direct Customer',
        customerPhone: inv.customerPhone || matchedCust?.phone || '',
        salesRepId,
        salesRepName,
        invoiceTotal,
        paidAmount,
        outstandingAmount: balance,
        ...flags,
        isCancelled,
      });
    });

    return Array.from(itemsMap.values()).sort((a, b) =>
      (b.invoiceDate || '').localeCompare(a.invoiceDate || '') ||
      (b.invoiceNumber || '').localeCompare(a.invoiceNumber || ''),
    );
  }, [apiInvoices, sales, customers, apiAssignments, liveReps, classifyInvoice]);

  const activeItems = useMemo(
    () => collectionItems.filter((item) => !item.isCancelled),
    [collectionItems],
  );

  // Dashboard Card Totals (always consistent with current active collection invoices)
  const kpiSummary = useMemo(() => {
    let totalOutstanding = 0;
    let totalCollected = 0;
    let dueTodayAmount = 0;
    let dueTodayCount = 0;
    let overdueAmount = 0;
    let overdueCount = 0;

    activeItems.forEach((item) => {
      totalOutstanding += item.outstandingAmount;
      totalCollected += item.paidAmount;
      if (item.isDueToday) {
        dueTodayAmount += item.outstandingAmount;
        dueTodayCount += 1;
      }
      if (item.isOverdue) {
        overdueAmount += item.outstandingAmount;
        overdueCount += 1;
      }
    });

    const hasLoadedRows = activeItems.length > 0;
    return {
      totalOutstanding: hasLoadedRows ? totalOutstanding : Number(dashboardMetrics?.totalOutstanding ?? 0),
      totalCollected: hasLoadedRows ? totalCollected : Number(dashboardMetrics?.collectedThisMonth?.amount ?? 0),
      dueTodayAmount: hasLoadedRows ? dueTodayAmount : Number(dashboardMetrics?.dueToday?.amount ?? 0),
      dueTodayCount: hasLoadedRows ? dueTodayCount : Number(dashboardMetrics?.dueToday?.count ?? 0),
      overdueAmount: hasLoadedRows ? overdueAmount : Number(dashboardMetrics?.overdue?.amount ?? 0),
      overdueCount: hasLoadedRows ? overdueCount : Number(dashboardMetrics?.overdue?.count ?? 0),
    };
  }, [activeItems, dashboardMetrics]);

  // Tab counts
  const filterCounts = useMemo(() => {
    return {
      all: activeItems.length,
      upcoming: activeItems.filter((i) => i.status === 'Upcoming').length,
      dueToday: activeItems.filter((i) => i.isDueToday).length,
      overdue: activeItems.filter((i) => i.isOverdue).length,
      partiallyPaid: activeItems.filter((i) => i.isPartial).length,
      paid: activeItems.filter((i) => i.isPaid).length,
    };
  }, [activeItems]);

  // Filtering
  const filteredItems = useMemo(() => {
    return activeItems.filter((item) => {
      // 1. Quick Tab filter
      if (activeTab === 'upcoming' && item.status !== 'Upcoming') return false;
      if (activeTab === 'due-today' && !item.isDueToday) return false;
      if (activeTab === 'overdue' && !item.isOverdue) return false;
      if (activeTab === 'partially-paid' && !item.isPartial) return false;
      if (activeTab === 'paid' && !item.isPaid) return false;

      // 2. Sales Representative filter
      if (selectedRepFilter !== 'ALL') {
        if (item.salesRepId !== selectedRepFilter) return false;
      }

      // 3. Due Date filter
      if (dueDateFilter !== 'ALL') {
        if (dueDateFilter === 'OVERDUE' && !item.isOverdue) return false;
        if (dueDateFilter === 'TODAY' && !item.isDueToday) return false;
        if (dueDateFilter === 'UPCOMING' && !item.isUpcoming) return false;
        if (dueDateFilter === 'THIS_MONTH') {
          const now = new Date();
          const m = String(now.getMonth() + 1).padStart(2, '0');
          const monthStart = `${now.getFullYear()}-${m}-01`;
          const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
          const monthEnd = `${now.getFullYear()}-${m}-${String(lastDay).padStart(2, '0')}`;
          if (!item.dueDate || item.dueDate < monthStart || item.dueDate > monthEnd) return false;
        }
        if (dueDateFilter === 'EXACT' && exactDueDate) {
          if (item.dueDate !== exactDueDate) return false;
        }
      }

      // 4. Payment Status filter
      if (paymentStatusFilter !== 'ALL') {
        if (paymentStatusFilter === 'Upcoming' && item.status !== 'Upcoming') return false;
        if (paymentStatusFilter === 'Due Today' && !item.isDueToday) return false;
        if (paymentStatusFilter === 'Overdue' && !item.isOverdue) return false;
        if (paymentStatusFilter === 'Partially Paid' && !item.isPartial) return false;
        if (paymentStatusFilter === 'Paid' && !item.isPaid) return false;
      }

      // 5. Search (Customer Name, Invoice Number, Phone Number)
      if (appliedSearch) {
        const q = appliedSearch.toLowerCase();
        const hitName = item.customerName.toLowerCase().includes(q);
        const hitInvoice = item.invoiceNumber.toLowerCase().includes(q);
        const hitPhone = item.customerPhone.toLowerCase().includes(q);
        if (!hitName && !hitInvoice && !hitPhone) return false;
      }

      return true;
    });
  }, [
    activeItems,
    activeTab,
    selectedRepFilter,
    dueDateFilter,
    exactDueDate,
    paymentStatusFilter,
    appliedSearch,
  ]);

  const customerGroups = useMemo<CustomerCollectionGroup[]>(() => {
    const groupsMap = new Map<
      string,
      {
        key: string;
        customerId: string;
        customerCode: string;
        customerName: string;
        customerPhone: string;
        salesRepId: string;
        salesRepName: string;
        invoices: CollectionItem[];
      }
    >();

    filteredItems.forEach((item) => {
      const normalizedName = (item.customerName || 'Walk-in Customer').trim();
      const key = item.customerId
        ? item.customerId
        : `name:${normalizedName.toLowerCase()}`;

      let existing = groupsMap.get(key);
      if (!existing) {
        existing = {
          key,
          customerId: item.customerId,
          customerCode: item.customerCode,
          customerName: normalizedName || 'Walk-in Customer',
          customerPhone: item.customerPhone || '',
          salesRepId: item.salesRepId || '',
          salesRepName: item.salesRepName || 'Unassigned',
          invoices: [],
        };
        groupsMap.set(key, existing);
      } else {
        if (!existing.customerCode && item.customerCode) existing.customerCode = item.customerCode;
        if (!existing.customerPhone && item.customerPhone) existing.customerPhone = item.customerPhone;
        if (existing.salesRepName === 'Unassigned' && item.salesRepName && item.salesRepName !== 'Unassigned') {
          existing.salesRepName = item.salesRepName;
          existing.salesRepId = item.salesRepId;
        }
      }
      existing.invoices.push(item);
    });

    const round2 = (n: number) => Math.round(n * 100) / 100;

    return Array.from(groupsMap.values())
      .map((g) => {
        const sortedInvoices = [...g.invoices].sort((a, b) => {
          const aOpen = a.outstandingAmount > 0.005 ? 0 : 1;
          const bOpen = b.outstandingAmount > 0.005 ? 0 : 1;
          if (aOpen !== bOpen) return aOpen - bOpen;
          if (a.isOverdue !== b.isOverdue) return a.isOverdue ? -1 : 1;
          if (a.isDueToday !== b.isDueToday) return a.isDueToday ? -1 : 1;
          if (a.dueDate && b.dueDate && a.dueDate !== b.dueDate) {
            return a.dueDate.localeCompare(b.dueDate);
          }
          return (b.invoiceDate || '').localeCompare(a.invoiceDate || '');
        });

        const invoiceTotal = round2(sortedInvoices.reduce((sum, i) => sum + i.invoiceTotal, 0));
        const paidAmount = round2(sortedInvoices.reduce((sum, i) => sum + i.paidAmount, 0));
        const outstandingAmount = round2(sortedInvoices.reduce((sum, i) => sum + i.outstandingAmount, 0));

        const openInvoices = sortedInvoices.filter((i) => i.outstandingAmount > 0.005);
        const overdueCount = openInvoices.filter((i) => i.isOverdue).length;
        const dueTodayCount = openInvoices.filter((i) => i.isDueToday).length;
        const partialCount = openInvoices.filter((i) => i.isPartial).length;
        const paidCount = sortedInvoices.filter((i) => i.isPaid || i.outstandingAmount <= 0.005).length;

        const openDueDates = openInvoices
          .map((i) => i.dueDate)
          .filter(Boolean)
          .sort((a, b) => a.localeCompare(b));
        const allDueDates = sortedInvoices
          .map((i) => i.dueDate)
          .filter(Boolean)
          .sort((a, b) => b.localeCompare(a));
        const earliestDueDate = openDueDates[0] || allDueDates[0] || '';

        const isPaid = outstandingAmount <= 0.005;
        const isOverdue = !isPaid && overdueCount > 0;
        const isDueToday = !isPaid && dueTodayCount > 0;
        const isPartial = !isPaid && (partialCount > 0 || paidAmount > 0.005);
        const isUpcoming = !isPaid && !isOverdue && !isDueToday && !isPartial;

        let status: AutoCollectionStatus = 'Upcoming';
        if (isPaid) status = 'Paid';
        else if (isOverdue) status = 'Overdue';
        else if (isDueToday) status = 'Due Today';
        else if (isPartial) status = 'Partially Paid';

        return {
          ...g,
          invoices: sortedInvoices,
          invoiceCount: sortedInvoices.length,
          openInvoiceCount: openInvoices.length,
          overdueCount,
          dueTodayCount,
          partialCount,
          paidCount,
          earliestDueDate,
          invoiceTotal,
          paidAmount,
          outstandingAmount,
          status,
          isPaid,
          isPartial,
          isOverdue,
          isDueToday,
          isUpcoming,
        };
      })
      .sort((a, b) => {
        const aOpen = a.outstandingAmount > 0.005 ? 0 : 1;
        const bOpen = b.outstandingAmount > 0.005 ? 0 : 1;
        if (aOpen !== bOpen) return aOpen - bOpen;
        if (a.isOverdue !== b.isOverdue) return a.isOverdue ? -1 : 1;
        if (a.outstandingAmount !== b.outstandingAmount) {
          return b.outstandingAmount - a.outstandingAmount;
        }
        return a.customerName.localeCompare(b.customerName);
      });
  }, [filteredItems]);

  const selectedCustomerGroup = useMemo(
    () =>
      selectedCustomerGroupKey
        ? customerGroups.find((g) => g.key === selectedCustomerGroupKey) || null
        : null,
    [customerGroups, selectedCustomerGroupKey],
  );

  const historyCustomerGroup = useMemo(
    () =>
      historyCustomerGroupKey
        ? customerGroups.find((g) => g.key === historyCustomerGroupKey) || null
        : null,
    [customerGroups, historyCustomerGroupKey],
  );

  const paginatedCustomers = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return customerGroups.slice(start, start + pageSize);
  }, [customerGroups, currentPage, pageSize]);

  useEffect(() => {
    const totalPages = Math.max(1, Math.ceil(customerGroups.length / pageSize));
    if (currentPage > totalPages) {
      setCurrentPage(1);
    }
  }, [customerGroups.length, pageSize, currentPage]);

  const handleApplyFilters = () => {
    setAppliedSearch(searchTerm.trim());
    setSelectedRepFilter(pendingRepFilter);
    setDueDateFilter(pendingDueDateFilter);
    setExactDueDate(pendingExactDueDate);
    setPaymentStatusFilter(pendingPaymentStatusFilter);
    setCurrentPage(1);
  };

  const handleResetFilters = () => {
    setSearchTerm('');
    setAppliedSearch('');
    setPendingRepFilter('ALL');
    setSelectedRepFilter('ALL');
    setPendingDueDateFilter('ALL');
    setDueDateFilter('ALL');
    setPendingExactDueDate('');
    setExactDueDate('');
    setPendingPaymentStatusFilter('ALL');
    setPaymentStatusFilter('ALL');
    setActiveTab('all');
    setCurrentPage(1);
    toast.info('Filters reset');
  };

  // -----------------------------------------------------------------------
  // Record Payment
  // -----------------------------------------------------------------------
  const parsedPaymentAmount = Number(paymentAmount || 0);

  const validateRecordPayment = (): FieldErrors => {
    const errs: FieldErrors = {};
    if (!selectedItem) {
      errs.amount = 'Please select an invoice first.';
      return errs;
    }
    const amtErr = checkMoney(parsedPaymentAmount, 'payment amount');
    if (amtErr) {
      errs.amount = amtErr;
    } else {
      const balErr = checkPaymentWithinBalance(
        parsedPaymentAmount,
        selectedItem.outstandingAmount,
        'payment amount',
      );
      if (balErr) errs.amount = balErr;
    }

    const dateErr = checkRequiredDate(paymentDate, 'payment date');
    if (dateErr) {
      errs.paymentDate = dateErr;
    } else {
      const invDate = selectedItem.invoiceDate ? String(selectedItem.invoiceDate).split('T')[0] : null;
      const d2 = checkDateNotBefore(paymentDate, invDate, 'payment date', 'invoice date');
      if (d2) errs.paymentDate = d2;
    }

    if (!ALLOWED_PAYMENT_METHODS.includes(paymentMethod as any)) {
      errs.paymentMethod = 'Please select a valid payment method.';
    }

    if (!isValidPaymentReference(paymentReference)) {
      errs.paymentReference = PAYMENT_REFERENCE_ERROR_MESSAGE;
    }
    return errs;
  };

  useRevalidateAfterSubmit(payFE, validateRecordPayment, [
    selectedItem,
    paymentAmount,
    paymentDate,
    paymentMethod,
    paymentReference,
  ]);

  useEffect(() => {
    payFE.reset();
  }, [isRecordPaymentModalOpen, payFE.reset]);

  const handleOpenRecordPayment = (item: CollectionItem) => {
    payFE.reset();
    setSelectedItem(item);
    setPaymentAmount(String(item.outstandingAmount));
    setPaymentDate(todayStr);
    setPaymentMethod('Cash');
    setPaymentReference('');
    setPaymentNotes('');
    setIsRecordPaymentModalOpen(true);
  };

  const handleSubmitRecordPayment = (e: React.FormEvent) => {
    e.preventDefault();
    return payGuard.runOnce(async () => {
      if (!selectedItem) return;
      if (!payFE.validateAll(validateRecordPayment())) return;

      try {
        setIsSubmitting(true);
        await collectionApi.recordPayment({
          invoiceId: selectedItem.id,
          customerId: selectedItem.customerId || undefined,
          amount: parsedPaymentAmount,
          paymentDate: paymentDate || todayStr,
          paymentMethod,
          referenceNo: paymentReference.trim() || undefined,
          notes: paymentNotes.trim() || undefined,
          // Preserve existing invoice/customer rep automatically without prompting
          salesRepresentativeId: selectedItem.salesRepId || undefined,
        });

        toast.success(
          `Payment of ₹${fmtCurrency(parsedPaymentAmount)} recorded for Invoice ${selectedItem.invoiceNumber}`,
        );
        setIsRecordPaymentModalOpen(false);
        setSelectedItem(null);

        store.dispatch(
          baseApi.util.invalidateTags([
            'Collection',
            { type: 'Collection', id: 'INVOICES_LIST' },
            { type: 'Collection', id: 'HISTORY_LIST' },
            { type: 'Customer', id: 'LIST' },
            'SalesInvoice',
            'PaymentIn',
            'Payment',
            'SalesRepresentative',
            'Dashboard',
          ]),
        );

        await Promise.all([loadInvoices(), loadMetrics()]);
      } catch (err: any) {
        const fe = extractApiFieldErrors(err);
        const mapped: FieldErrors = {};
        if (fe.amount) mapped.amount = fe.amount;
        if (fe.paymentDate) mapped.paymentDate = fe.paymentDate;
        if (fe.paymentMethod) mapped.paymentMethod = fe.paymentMethod;
        if (Object.keys(mapped).length > 0) {
          payFE.merge(mapped);
        } else {
          toast.error(getApiErrorMessage(err, 'Could not record payment. Please try again.'));
        }
      } finally {
        setIsSubmitting(false);
      }
    });
  };

  // -----------------------------------------------------------------------
  // View Invoice & View Payment History
  // -----------------------------------------------------------------------
  const loadInvoiceAndPayments = async (item: CollectionItem) => {
    setIsHistoryLoading(true);
    setDetailedInvoice(item.invoice);
    setPaymentHistoryRows([]);

    const rowsMap = new Map<string, InvoicePaymentHistoryRow>();
    const addRow = (row: InvoicePaymentHistoryRow) => {
      if (!row.amount || row.amount <= 0) return;
      const key = row.id || `${row.receiptNo}_${row.paymentDate}_${row.amount}`;
      if (!rowsMap.has(key)) rowsMap.set(key, row);
    };

    try {
      const [invDetailRes, payInRes, histRes] = await Promise.allSettled([
        commerceInvoiceApi.getInvoiceById(item.id),
        commercePaymentInApi.getPaymentIns({
          invoiceId: item.id,
          pagination_required: false,
          page_size: 200,
        }),
        collectionApi.getCollectionHistory({
          search: item.invoiceNumber,
          limit: 200,
        }),
      ]);

      if (invDetailRes.status === 'fulfilled' && invDetailRes.value?.data) {
        const mapped = mapApiInvoiceToSaleTransaction(invDetailRes.value.data);
        setDetailedInvoice(mapped);
        (mapped.paymentRecords || []).forEach((pr: SalePaymentRecord) => {
          addRow({
            id: pr.id,
            receiptNo: pr.referenceNo || pr.id,
            paymentDate: pr.paymentDate,
            paymentMethod: pr.method || 'Cash',
            referenceNo: pr.referenceNo,
            notes: pr.notes,
            amount: Number(pr.amount || 0),
            status: pr.status || 'Completed',
          });
        });
      }

      if (payInRes.status === 'fulfilled' && Array.isArray(payInRes.value?.data)) {
        payInRes.value.data.forEach((p) => {
          const matchesInv =
            p.invoiceId === item.id ||
            (p.invoiceNo && item.invoiceNumber && p.invoiceNo.toUpperCase() === item.invoiceNumber.toUpperCase());
          if (!matchesInv) return;
          addRow({
            id: p.id,
            receiptNo: p.receiptNo || p.id,
            paymentDate: p.paymentDate || p.date || p.createdAt,
            paymentMethod: p.paymentType || 'Cash',
            referenceNo: p.referenceNo || undefined,
            notes: p.notes || p.description || undefined,
            amount: Number(p.receivedAmount || 0),
            status: p.status || 'Completed',
          });
        });
      }

      if (histRes.status === 'fulfilled' && Array.isArray(histRes.value?.data)) {
        histRes.value.data.forEach((h) => {
          const histInvNo = (h.invoiceNo || h.invoiceNumber || '').toUpperCase();
          if (histInvNo && item.invoiceNumber && histInvNo !== item.invoiceNumber.toUpperCase()) return;
          addRow({
            id: h.id,
            receiptNo: h.receiptNo || h.id,
            paymentDate: h.paymentDate || h.date || '',
            paymentMethod: h.paymentMethod || h.paymentType || 'Cash',
            referenceNo: h.referenceNo,
            notes: h.notes,
            amount: Number(h.receivedAmount || h.amount || 0),
            status: h.status || 'Completed',
          });
        });
      }

      // Include any paymentRecords already attached on cached invoice if APIs didn't return them
      (item.invoice.paymentRecords || []).forEach((pr) => {
        addRow({
          id: pr.id,
          receiptNo: pr.referenceNo || pr.id,
          paymentDate: pr.paymentDate,
          paymentMethod: pr.method || 'Cash',
          referenceNo: pr.referenceNo,
          notes: pr.notes,
          amount: Number(pr.amount || 0),
          status: pr.status || 'Completed',
        });
      });

      const sorted = Array.from(rowsMap.values()).sort((a, b) =>
        (b.paymentDate || '').localeCompare(a.paymentDate || ''),
      );
      setPaymentHistoryRows(sorted);
    } finally {
      setIsHistoryLoading(false);
    }
  };

  const handleOpenViewInvoice = (item: CollectionItem, keepCustomerContext = false) => {
    if (!keepCustomerContext) setSelectedCustomerGroupKey(null);
    setSelectedItem(item);
    setIsInvoiceModalOpen(true);
    loadInvoiceAndPayments(item);
  };

  const handleOpenPaymentHistory = (item: CollectionItem, keepCustomerContext = false) => {
    if (!keepCustomerContext) setSelectedCustomerGroupKey(null);
    setHistoryCustomerGroupKey(null);
    setSelectedItem(item);
    setIsHistoryModalOpen(true);
    loadInvoiceAndPayments(item);
  };

  const loadCustomerPayments = async (group: CustomerCollectionGroup) => {
    setIsHistoryLoading(true);
    setDetailedInvoice(null);
    setPaymentHistoryRows([]);

    const invoiceIds = new Set(group.invoices.map((inv) => inv.id));
    const invoiceNos = new Set(
      group.invoices.map((inv) => (inv.invoiceNumber || '').toUpperCase()).filter(Boolean),
    );
    const rowsMap = new Map<string, InvoicePaymentHistoryRow>();

    const addRow = (row: InvoicePaymentHistoryRow) => {
      if (!row.amount || row.amount <= 0) return;
      const key = row.id || `${row.receiptNo}_${row.paymentDate}_${row.amount}`;
      if (!rowsMap.has(key)) rowsMap.set(key, row);
    };

    try {
      const [payInRes, histRes] = await Promise.allSettled([
        group.customerId
          ? commercePaymentInApi.getPaymentIns({
              customerId: group.customerId,
              pagination_required: false,
              page_size: 200,
            })
          : Promise.resolve(null),
        collectionApi.getCollectionHistory({
          search: group.customerName,
          limit: 200,
        }),
      ]);

      if (payInRes.status === 'fulfilled' && payInRes.value && Array.isArray(payInRes.value.data)) {
        payInRes.value.data.forEach((p) => {
          const invId = p.invoiceId || p.invoice?.id;
          const invNo = (p.invoiceNo || p.invoice?.invoiceNo || '').toUpperCase();
          const matchesCustomer =
            (p.customerId && p.customerId === group.customerId) ||
            (invId && invoiceIds.has(invId)) ||
            (invNo && invoiceNos.has(invNo));
          if (!matchesCustomer) return;

          addRow({
            id: p.id,
            receiptNo: p.receiptNo || p.id,
            invoiceNo: p.invoiceNo || p.invoice?.invoiceNo || '—',
            paymentDate: p.paymentDate || p.date || p.createdAt,
            paymentMethod: p.paymentType || 'Cash',
            referenceNo: p.referenceNo || undefined,
            notes: p.notes || p.description || undefined,
            amount: Number(p.receivedAmount || 0),
            status: p.status || 'Completed',
          });
        });
      }

      if (histRes.status === 'fulfilled' && Array.isArray(histRes.value?.data)) {
        histRes.value.data.forEach((h) => {
          const custId = h.customer?.id;
          const invNo = (h.invoiceNo || h.invoiceNumber || '').toUpperCase();
          const matchesCustomer =
            (custId && group.customerId && custId === group.customerId) ||
            (invNo && invoiceNos.has(invNo));
          if (!matchesCustomer) return;

          addRow({
            id: h.id || h.receiptNo || `${h.paymentDate}_${h.receivedAmount}`,
            receiptNo: h.receiptNo || h.id || '—',
            invoiceNo: h.invoiceNo || h.invoiceNumber || '—',
            paymentDate: h.paymentDate,
            paymentMethod: h.paymentMethod || 'Cash',
            referenceNo: h.referenceNo || undefined,
            notes: h.notes || undefined,
            amount: Number(h.receivedAmount || 0),
            status: 'Completed',
          });
        });
      }

      group.invoices.forEach((inv) => {
        (inv.invoice.paymentRecords || []).forEach((pr: SalePaymentRecord) => {
          addRow({
            id: pr.id,
            receiptNo: pr.referenceNo || pr.id,
            invoiceNo: inv.invoiceNumber,
            paymentDate: pr.paymentDate,
            paymentMethod: pr.method || 'Cash',
            referenceNo: pr.referenceNo,
            notes: pr.notes,
            amount: Number(pr.amount || 0),
            status: pr.status || 'Completed',
          });
        });
      });

      const sorted = Array.from(rowsMap.values()).sort((a, b) =>
        (b.paymentDate || '').localeCompare(a.paymentDate || ''),
      );
      setPaymentHistoryRows(sorted);
    } finally {
      setIsHistoryLoading(false);
    }
  };

  const handleOpenCustomerInvoices = (group: CustomerCollectionGroup) => {
    setSelectedCustomerGroupKey(group.key);
    setIsCustomerInvoicesModalOpen(true);
  };

  const handleCollectForCustomer = (group: CustomerCollectionGroup) => {
    const openInvoices = group.invoices.filter((inv) => inv.outstandingAmount > 0.005);
    if (openInvoices.length === 1) {
      setSelectedCustomerGroupKey(null);
      handleOpenRecordPayment(openInvoices[0]);
      return;
    }
    if (openInvoices.length > 1) {
      handleOpenCustomerInvoices(group);
      return;
    }
    toast.info('All invoices for this customer are already paid.');
  };

  const handleOpenCustomerHistory = (group: CustomerCollectionGroup) => {
    if (group.invoices.length === 1) {
      handleOpenPaymentHistory(group.invoices[0], false);
      return;
    }
    setSelectedCustomerGroupKey(group.key);
    setSelectedItem(null);
    setHistoryCustomerGroupKey(group.key);
    setIsHistoryModalOpen(true);
    loadCustomerPayments(group);
  };

  // -----------------------------------------------------------------------
  // Excel & Print Reports (Customer-Based)
  // -----------------------------------------------------------------------
  const handleExportExcel = () =>
    runReport<CustomerCollectionGroup>({
      label: 'collections',
      load: async () => customerGroups,
      onRows: (rows) => {
        exportTableToExcel({
          filename: `Collections_Customers_${todayStr}`,
          title: 'Customer Collections Report',
          columns: [
            { header: 'Customer Name', key: 'customerName' },
            { header: 'Phone Number', key: 'customerPhone' },
            { header: 'Total Invoices', key: 'invoiceCount' },
            { header: 'Open Invoices', key: 'openInvoiceCount' },
            { header: 'Next Due Date', key: 'earliestDueDate' },
            { header: 'Total Amount (INR)', key: 'invoiceTotal', type: 'currency' },
            { header: 'Paid Amount (INR)', key: 'paidAmount', type: 'currency' },
            { header: 'Outstanding Amount (INR)', key: 'outstandingAmount', type: 'currency' },
            { header: 'Sales Representative', key: 'salesRepName' },
            { header: 'Collection Status', key: 'status' },
          ],
          data: rows,
        });
        toast.success('Customer collections exported to Excel');
      },
    });

  const handlePrintTableReport = () =>
    runReport<CustomerCollectionGroup>({
      label: 'collections',
      load: async () => customerGroups,
      onRows: (rows) => {
        const totalInvoices = rows.reduce((acc, g) => acc + g.invoiceCount, 0);
        printTableReport({
          title: 'CUSTOMER COLLECTIONS REPORT',
          subtitle: `Filter: ${activeTab.toUpperCase()} | Total Customers: ${rows.length} (${totalInvoices} Invoices)`,
          columns: [
            { header: 'Customer Name', key: 'customerName', align: 'left', width: '20%' },
            { header: 'Invoices', key: 'invoicesSummary', align: 'center', width: '12%' },
            { header: 'Next Due Date', key: 'earliestDueDate', align: 'center', width: '12%' },
            { header: 'Total Amt (₹)', key: 'invoiceTotal', align: 'right', type: 'currency', width: '13%' },
            { header: 'Paid Amt (₹)', key: 'paidAmount', align: 'right', type: 'currency', width: '13%' },
            { header: 'Outstanding (₹)', key: 'outstandingAmount', align: 'right', type: 'currency', width: '14%' },
            { header: 'Sales Rep', key: 'salesRepName', align: 'left', width: '16%' },
          ],
          data: rows.map((r) => ({
            ...r,
            invoicesSummary:
              r.openInvoiceCount > 0
                ? `${r.invoiceCount} (${r.openInvoiceCount} Open)`
                : `${r.invoiceCount} (Paid)`,
            earliestDueDate: r.isPaid ? 'Settled' : formatDate(r.earliestDueDate, '—'),
          })),
          summaryRow: {
            customerName: 'TOTAL',
            invoicesSummary: `${rows.length} Customers / ${totalInvoices} Inv`,
            invoiceTotal: rows.reduce((acc, i) => acc + i.invoiceTotal, 0),
            paidAmount: rows.reduce((acc, i) => acc + i.paidAmount, 0),
            outstandingAmount: rows.reduce((acc, i) => acc + i.outstandingAmount, 0),
          },
        });
      },
    });

  // Status Badge Renderer (shared by Customer rows & Invoice rows)
  const renderPaymentStatusBadge = (item: {
    status: AutoCollectionStatus;
    isPartial: boolean;
    isDueToday: boolean;
  }) => {
    switch (item.status) {
      case 'Paid':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            Paid
          </span>
        );
      case 'Overdue':
        return (
          <div className="inline-flex flex-col items-center gap-1">
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
              <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse" />
              Overdue
            </span>
            {item.isPartial && (
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                Partially Paid
              </span>
            )}
          </div>
        );
      case 'Due Today':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
            Due Today
          </span>
        );
      case 'Partially Paid':
        return (
          <div className="inline-flex flex-col items-center gap-1">
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
              Partially Paid
            </span>
            {item.isDueToday && (
              <span className="text-[10px] font-semibold text-amber-600">Due Today</span>
            )}
          </div>
        );
      case 'Upcoming':
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200">
            <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
            Upcoming
          </span>
        );
    }
  };

  return (
    <div className="space-y-5 pb-14 animate-in fade-in duration-150 font-sans">
      {/* 1. Page Header */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-[220px] flex-1">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary-text flex items-center justify-center font-bold shrink-0">
              <IndianRupee className="w-4.5 h-4.5" />
            </div>
            <h1 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight">
              Collections
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 font-medium mt-0.5">
            Track customer invoices, due dates, representative collections, and record payments.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 w-full sm:w-auto">
          <Button
            variant="secondary"
            size="md"
            className="flex-1 sm:flex-initial justify-center"
            onClick={handleExportExcel}
            icon={<FileSpreadsheet className="w-4 h-4 text-emerald-600" />}
          >
            Excel Report
          </Button>
          <Button
            variant="secondary"
            size="md"
            className="flex-1 sm:flex-initial justify-center hover:border-purple-300"
            onClick={handlePrintTableReport}
            icon={<Printer className="w-4 h-4 text-slate-600" />}
          >
            Print Report
          </Button>
          <Button
            variant="primary"
            size="md"
            className="flex-1 sm:flex-initial justify-center"
            onClick={() => {
              const firstOpen = activeItems.find((i) => i.outstandingAmount > 0);
              if (firstOpen) {
                handleOpenRecordPayment(firstOpen);
              } else {
                toast.info('All invoices are fully paid');
              }
            }}
            icon={<Plus className="w-4 h-4 text-white" />}
          >
            Collect Payment
          </Button>
        </div>
      </div>

      {/* 2. Dashboard Cards (4 Cards) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Total Outstanding */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4.5 sm:p-5 shadow-xs flex items-center justify-between">
          <div>
            <div className="text-[11px] sm:text-xs font-bold text-slate-500 uppercase tracking-wider">
              Total Outstanding
            </div>
            <div className="text-xl sm:text-2xl font-black text-slate-900 mt-1">
              {isMetricsLoading && activeItems.length === 0 ? (
                <span className="inline-block w-24 h-6 bg-slate-100 animate-pulse rounded-md" />
              ) : (
                `₹${fmtCurrency(kpiSummary.totalOutstanding)}`
              )}
            </div>
            <div className="text-[11px] text-slate-400 font-medium mt-0.5">
              Pending customer receivables
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-purple-50 text-primary-text flex items-center justify-center shrink-0">
            <IndianRupee className="w-5 h-5" />
          </div>
        </div>

        {/* Card 2: Total Collected */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4.5 sm:p-5 shadow-xs flex items-center justify-between">
          <div>
            <div className="text-[11px] sm:text-xs font-bold text-emerald-600 uppercase tracking-wider">
              Total Collected
            </div>
            <div className="text-xl sm:text-2xl font-black text-emerald-600 mt-1">
              {isMetricsLoading && activeItems.length === 0 ? (
                <span className="inline-block w-24 h-6 bg-slate-100 animate-pulse rounded-md" />
              ) : (
                `₹${fmtCurrency(kpiSummary.totalCollected)}`
              )}
            </div>
            <div className="text-[11px] text-slate-400 font-medium mt-0.5">
              Total received against invoices
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>

        {/* Card 3: Due Today */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4.5 sm:p-5 shadow-xs flex items-center justify-between">
          <div>
            <div className="text-[11px] sm:text-xs font-bold text-amber-600 uppercase tracking-wider">
              Due Today
            </div>
            <div className="text-xl sm:text-2xl font-black text-amber-600 mt-1">
              {isMetricsLoading && activeItems.length === 0 ? (
                <span className="inline-block w-24 h-6 bg-slate-100 animate-pulse rounded-md" />
              ) : (
                `₹${fmtCurrency(kpiSummary.dueTodayAmount)}`
              )}
            </div>
            <div className="text-[11px] text-amber-700/80 font-medium mt-0.5">
              {kpiSummary.dueTodayCount} invoice{kpiSummary.dueTodayCount === 1 ? '' : 's'} due today
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
            <Calendar className="w-5 h-5" />
          </div>
        </div>

        {/* Card 4: Overdue */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4.5 sm:p-5 shadow-xs flex items-center justify-between">
          <div>
            <div className="text-[11px] sm:text-xs font-bold text-rose-600 uppercase tracking-wider">
              Overdue
            </div>
            <div className="text-xl sm:text-2xl font-black text-rose-600 mt-1">
              {isMetricsLoading && activeItems.length === 0 ? (
                <span className="inline-block w-24 h-6 bg-slate-100 animate-pulse rounded-md" />
              ) : (
                `₹${fmtCurrency(kpiSummary.overdueAmount)}`
              )}
            </div>
            <div className="text-[11px] text-rose-600/80 font-medium mt-0.5">
              {kpiSummary.overdueCount} invoice{kpiSummary.overdueCount === 1 ? '' : 's'} past due date
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
            <Clock className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* 3. Invoice Quick Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2.5">
        {(
          [
            { id: 'all', label: `All (${filterCounts.all})` },
            { id: 'upcoming', label: `Upcoming (${filterCounts.upcoming})` },
            { id: 'due-today', label: `Due Today (${filterCounts.dueToday})` },
            { id: 'overdue', label: `Overdue (${filterCounts.overdue})` },
            { id: 'partially-paid', label: `Partially Paid (${filterCounts.partiallyPaid})` },
            { id: 'paid', label: `Paid (${filterCounts.paid})` },
          ] as const
        ).map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setActiveTab(tab.id);
                setCurrentPage(1);
              }}
              className={`px-4 py-2.5 rounded-xl text-xs sm:text-[13px] font-bold transition-all cursor-pointer flex items-center gap-2 ${
                isActive
                  ? 'bg-primary text-white shadow-sm'
                  : 'bg-white text-slate-700 border border-slate-200 hover:border-slate-300 shadow-2xs'
              }`}
            >
              {isActive && <Check className="w-3.5 h-3.5 stroke-[3] text-white shrink-0" />}
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* 4. Search & Additional Filters */}
      <SearchBar
        placeholder="Search by customer name, phone number, or invoice #..."
        value={searchTerm}
        onChange={setSearchTerm}
        onSubmit={handleApplyFilters}
        onReset={handleResetFilters}
        filterSlot={
          <div className="flex items-center gap-2.5 flex-wrap">
            <FilterDropdown
              placeholder="Sales Representative"
              value={pendingRepFilter}
              options={[
                { label: 'All Representatives', value: 'ALL' },
                ...liveReps.map((rep) => ({
                  label: rep.name,
                  value: rep.id,
                })),
              ]}
              onChange={setPendingRepFilter}
            />

            <FilterDropdown
              placeholder="Due Date"
              value={pendingDueDateFilter}
              options={[
                { label: 'Due Date : All', value: 'ALL' },
                { label: 'Overdue (Past)', value: 'OVERDUE', dotColor: '#ef4444' },
                { label: 'Due Today', value: 'TODAY', dotColor: '#f59e0b' },
                { label: 'Upcoming (Future)', value: 'UPCOMING', dotColor: '#3b82f6' },
                { label: 'Due This Month', value: 'THIS_MONTH', dotColor: '#6366f1' },
                { label: 'Specific Date', value: 'EXACT', dotColor: 'var(--primary)' },
              ]}
              onChange={(val) => {
                setPendingDueDateFilter(val);
                if (val !== 'EXACT') setPendingExactDueDate('');
              }}
            />

            {pendingDueDateFilter === 'EXACT' && (
              <div className="w-40">
                <DateInput
                  heightClass="h-10"
                  value={pendingExactDueDate}
                  onChange={setPendingExactDueDate}
                  placeholder="Pick due date"
                />
              </div>
            )}

            <FilterDropdown
              placeholder="Payment Status"
              value={pendingPaymentStatusFilter}
              options={[
                { label: 'Payment Status : All', value: 'ALL' },
                { label: 'Upcoming', value: 'Upcoming', dotColor: '#3b82f6' },
                { label: 'Due Today', value: 'Due Today', dotColor: '#f59e0b' },
                { label: 'Overdue', value: 'Overdue', dotColor: '#ef4444' },
                { label: 'Partially Paid', value: 'Partially Paid', dotColor: '#f59e0b' },
                { label: 'Paid', value: 'Paid', dotColor: '#10b981' },
              ]}
              onChange={setPendingPaymentStatusFilter}
            />
          </div>
        }
        rightSlot={
          <div className="flex items-center gap-3 pr-1">
            {isInvoicesLoading && (
              <div className="flex items-center gap-1.5 text-xs text-slate-500">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-primary-text" />
                <span>Updating...</span>
              </div>
            )}
            <span className="text-xs font-semibold text-slate-500">
              Total Customers :{' '}
              <span className="text-primary-text font-bold">{customerGroups.length}</span>
              <span className="text-slate-400 font-normal ml-1.5">
                ({filteredItems.length} {filteredItems.length === 1 ? 'invoice' : 'invoices'})
              </span>
            </span>
          </div>
        }
      />

      {/* 5. Main Customer-Based Collections Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="overflow-x-auto min-h-[340px]">
          <table className="w-full text-left border-collapse border border-slate-200 min-w-[1050px]">
            <CommonTableHead
              columns={[
                { label: 'CUSTOMER NAME', align: 'left', minWidth: '205px' },
                { label: 'INVOICES', align: 'center', minWidth: '135px' },
                { label: 'DUE DATE', align: 'left', minWidth: '120px' },
                { label: 'TOTAL AMOUNT', align: 'right', minWidth: '130px' },
                { label: 'PAID AMOUNT', align: 'right', minWidth: '125px' },
                { label: 'OUTSTANDING AMOUNT', align: 'right', minWidth: '145px' },
                { label: 'SALES REPRESENTATIVE', align: 'left', minWidth: '155px' },
                { label: 'COLLECTION STATUS', align: 'center', minWidth: '135px' },
                { label: 'ACTIONS', align: 'center', minWidth: '155px' },
              ]}
            />
            <tbody className="text-sm divide-y divide-slate-100">
              {isInvoicesLoading ? (
                <tr>
                  <td colSpan={9} className="py-16 text-center text-slate-400 font-medium">
                    <Loader2 className="w-8 h-8 mx-auto mb-2 text-primary-text animate-spin" />
                    <p className="font-semibold text-slate-700 text-sm">Loading customer collections...</p>
                  </td>
                </tr>
              ) : paginatedCustomers.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-16 text-center text-slate-400 font-medium">
                    <IndianRupee className="w-10 h-10 mx-auto text-slate-300 mb-2 opacity-60" />
                    <p className="font-semibold text-slate-700 text-sm">No customer collections found</p>
                    <p className="text-xs text-slate-400 mt-1">
                      Try changing filters or clearing search criteria.
                    </p>
                  </td>
                </tr>
              ) : (
                paginatedCustomers.map((group) => (
                  <tr key={group.key} className="hover:bg-slate-50/80 transition-colors">
                    {/* 1. Customer Name */}
                    <td className="py-3.5 px-4 border border-slate-200 whitespace-nowrap">
                      <CustomerCell
                        name={group.customerName}
                        code={group.customerCode}
                        phone={group.customerPhone}
                        onNameClick={() => handleOpenCustomerInvoices(group)}
                      />
                    </td>

                    {/* 2. Invoices Count & Breakdown */}
                    <td className="py-3.5 px-4 border border-slate-200 text-center whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleOpenCustomerInvoices(group)}
                        className="inline-flex flex-col items-center gap-0.5 px-3 py-1 rounded-lg bg-purple-50 hover:bg-purple-100 border border-purple-200/70 transition-colors cursor-pointer"
                      >
                        <span className="font-bold text-primary-text text-xs">
                          {group.invoiceCount} {group.invoiceCount === 1 ? 'Invoice' : 'Invoices'}
                        </span>
                        <span className="text-[10px] font-semibold text-slate-500">
                          {group.openInvoiceCount > 0 ? (
                            <>
                              {group.openInvoiceCount} Open
                              {group.overdueCount > 0 ? (
                                <span className="text-rose-600"> • {group.overdueCount} Overdue</span>
                              ) : null}
                            </>
                          ) : (
                            <span className="text-emerald-600">All Settled</span>
                          )}
                        </span>
                      </button>
                    </td>

                    {/* 3. Earliest Open Due Date */}
                    <td className="py-3.5 px-4 border border-slate-200 whitespace-nowrap text-xs">
                      {group.isPaid ? (
                        <span className="text-emerald-600 font-semibold">Settled</span>
                      ) : (
                        <span
                          className={`font-semibold ${
                            group.isOverdue
                              ? 'text-rose-600'
                              : group.isDueToday
                                ? 'text-amber-600'
                                : 'text-slate-700'
                          }`}
                        >
                          {formatDate(group.earliestDueDate, '—')}
                        </span>
                      )}
                    </td>

                    {/* 4. Total Invoiced Amount */}
                    <td className="py-3.5 px-4 border border-slate-200 text-right whitespace-nowrap font-bold text-slate-900 text-xs sm:text-[13px]">
                      ₹{fmtCurrency(group.invoiceTotal)}
                    </td>

                    {/* 5. Paid Amount */}
                    <td className="py-3.5 px-4 border border-slate-200 text-right whitespace-nowrap font-bold text-emerald-600 text-xs sm:text-[13px]">
                      ₹{fmtCurrency(group.paidAmount)}
                    </td>

                    {/* 6. Outstanding Amount */}
                    <td className="py-3.5 px-4 border border-slate-200 text-right whitespace-nowrap text-xs sm:text-[13px]">
                      <span
                        className={`font-bold ${
                          group.outstandingAmount > 0 ? 'text-rose-600' : 'text-emerald-600'
                        }`}
                      >
                        ₹{fmtCurrency(group.outstandingAmount)}
                      </span>
                    </td>

                    {/* 7. Sales Representative (read-only from Customer / historical Invoice) */}
                    <td className="py-3.5 px-4 border border-slate-200 whitespace-nowrap text-xs">
                      {group.salesRepName !== 'Unassigned' ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800 bg-purple-50/80 px-2.5 py-1 rounded-lg border border-purple-200/60">
                          <UserCheck className="w-3.5 h-3.5 text-primary-text shrink-0" />
                          <span>{group.salesRepName}</span>
                        </span>
                      ) : (
                        <span className="text-xs text-slate-400 font-medium">Unassigned</span>
                      )}
                    </td>

                    {/* 8. Collection Status */}
                    <td className="py-3.5 px-4 border border-slate-200 text-center whitespace-nowrap">
                      {renderPaymentStatusBadge(group)}
                    </td>

                    {/* 9. Actions */}
                    <td className="py-3.5 px-4 border border-slate-200 text-center whitespace-nowrap">
                      <div className="inline-flex items-center justify-center gap-1.5">
                        {group.outstandingAmount > 0 && (
                          <button
                            type="button"
                            onClick={() => handleCollectForCustomer(group)}
                            className="h-8 px-2.5 rounded-lg bg-primary hover:bg-primary text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-2xs transition-colors cursor-pointer"
                          >
                            <CreditCard className="w-3.5 h-3.5" />
                            <span>Collect</span>
                          </button>
                        )}
                        <SaleActionDropdown
                          items={[
                            group.outstandingAmount > 0 && {
                              label:
                                group.openInvoiceCount === 1
                                  ? 'Collect Payment'
                                  : 'Collect Payment (Select Invoice)',
                              variant: 'payment',
                              onClick: () => handleCollectForCustomer(group),
                            },
                            {
                              label:
                                group.invoiceCount === 1
                                  ? 'View Invoice Details'
                                  : `View Invoices (${group.invoiceCount})`,
                              variant: 'view',
                              onClick: () =>
                                group.invoiceCount === 1
                                  ? handleOpenViewInvoice(group.invoices[0])
                                  : handleOpenCustomerInvoices(group),
                            },
                            {
                              label: 'View Payment History',
                              icon: (
                                <History
                                  style={{ width: '13px', height: '13px' }}
                                  className="text-white stroke-[2.2]"
                                />
                              ),
                              badgeBg: 'bg-purple-600',
                              onClick: () => handleOpenCustomerHistory(group),
                            },
                          ]}
                        />
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Pagination */}
      {customerGroups.length > 0 && (
        <Pagination
          currentPage={currentPage}
          onPageChange={setCurrentPage}
          pageSize={pageSize}
          pageSizeOptions={[5, 10, 20, 50]}
          onPageSizeChange={(newSize) => {
            setPageSize(newSize);
            setCurrentPage(1);
          }}
          totalItems={customerGroups.length}
        />
      )}

      {/* =================================================================== */}
      {/* MODAL 1: RECORD PAYMENT                                             */}
      {/* =================================================================== */}
      {isRecordPaymentModalOpen && selectedItem && (
        <Modal
          isOpen={isRecordPaymentModalOpen}
          onClose={() => setIsRecordPaymentModalOpen(false)}
          title={`Collect Payment: ${selectedItem.invoiceNumber}`}
          subtitle="Record customer payment against invoice outstanding balance"
          maxWidth="xl"
          headerGradient={true}
          showBackIcon={true}
          hideCloseButton={true}
          onBack={() => setIsRecordPaymentModalOpen(false)}
        >
          <form noValidate onSubmit={handleSubmitRecordPayment} className="space-y-4 p-2 text-xs">
            {/* Auto-displayed Invoice & Balance Summary */}
            <div className="p-4 rounded-xl bg-purple-50/70 border border-purple-200 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-[11px] font-semibold text-purple-700 block">
                    Customer Name
                  </span>
                  <span className="text-sm font-bold text-slate-900">
                    {selectedItem.customerName}
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-[11px] font-semibold text-slate-500 block">
                    Invoice Number
                  </span>
                  <span className="text-sm font-bold text-primary-text">
                    {selectedItem.invoiceNumber}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-purple-200/70">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                    Invoice Amount
                  </span>
                  <span className="text-xs sm:text-sm font-bold text-slate-900">
                    ₹{fmtCurrency(selectedItem.invoiceTotal)}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 block">
                    Previously Paid
                  </span>
                  <span className="text-xs sm:text-sm font-bold text-emerald-700">
                    ₹{fmtCurrency(selectedItem.paidAmount)}
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-rose-600 block">
                    Current Outstanding
                  </span>
                  <span className="text-sm sm:text-base font-extrabold text-rose-600">
                    ₹{fmtCurrency(selectedItem.outstandingAmount)}
                  </span>
                </div>
              </div>

              {selectedItem.salesRepName !== 'Unassigned' && (
                <div className="pt-2 border-t border-purple-200/70 flex items-center gap-1.5 text-[11px] text-purple-800">
                  <UserCheck className="w-3.5 h-3.5 text-primary-text" />
                  <span>
                    Sales Representative: <strong>{selectedItem.salesRepName}</strong>
                  </span>
                </div>
              )}
            </div>

            {/* Payment Inputs */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <FormLabel required>Payment Amount (₹)</FormLabel>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  max={selectedItem.outstandingAmount}
                  value={paymentAmount}
                  data-field="amount"
                  onKeyDown={handleNonNegativeKeyDown}
                  onChange={(e) => {
                    setPaymentAmount(e.target.value);
                    payFE.clearError('amount');
                  }}
                  placeholder="Enter amount"
                  className={`${FORM_INPUT_CLS} font-bold text-sm`}
                  required
                />
                <FormError message={payFE.errors.amount} />
              </div>

              <div>
                <FormLabel required>Payment Date</FormLabel>
                <DateInput
                  value={paymentDate}
                  onChange={(val) => {
                    setPaymentDate(val);
                    payFE.clearError('paymentDate');
                  }}
                  data-field="paymentDate"
                  required
                />
                <FormError message={payFE.errors.paymentDate} />
              </div>

              <div>
                <FormLabel required>Payment Method</FormLabel>
                <select
                  value={paymentMethod}
                  data-field="paymentMethod"
                  onChange={(e) => {
                    setPaymentMethod(e.target.value);
                    payFE.clearError('paymentMethod');
                  }}
                  className={FORM_SELECT_CLS}
                >
                  {ALLOWED_PAYMENT_METHODS.map((method) => (
                    <option key={method} value={method}>
                      {method}
                    </option>
                  ))}
                </select>
                <FormError message={payFE.errors.paymentMethod} />
              </div>

              <div>
                <FormLabel>Transaction Reference (Optional)</FormLabel>
                <input
                  type="text"
                  value={paymentReference}
                  onChange={(e) => {
                    setPaymentReference(sanitizePaymentReferenceInput(e.target.value));
                    payFE.clearError('paymentReference');
                  }}
                  placeholder="e.g. UTR / UPI Ref / Cheque No"
                  className={FORM_INPUT_CLS}
                />
                <FormError message={payFE.errors.paymentReference} />
              </div>

              <div className="sm:col-span-2">
                <FormLabel>Notes (Optional)</FormLabel>
                <textarea
                  rows={2}
                  value={paymentNotes}
                  onChange={(e) => setPaymentNotes(e.target.value)}
                  placeholder="Additional payment notes..."
                  className={FORM_TEXTAREA_CLS}
                />
              </div>
            </div>

            {/* Live balance preview */}
            {parsedPaymentAmount > 0 && parsedPaymentAmount <= selectedItem.outstandingAmount && (
              <div className="px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-[11px]">
                <span className="font-medium text-slate-600">Remaining Outstanding After Payment:</span>
                <span className="font-bold text-slate-900">
                  ₹{fmtCurrency(Math.max(0, selectedItem.outstandingAmount - parsedPaymentAmount))}
                </span>
              </div>
            )}

            <div className="pt-3 flex justify-end gap-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setIsRecordPaymentModalOpen(false)}
                className="h-9 px-4 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="h-9 px-5 rounded-xl bg-primary hover:bg-primary disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 shadow-md shadow-primary/20 cursor-pointer"
              >
                {isSubmitting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Check className="w-3.5 h-3.5" />
                )}
                <span>{isSubmitting ? 'Recording...' : 'Record Payment'}</span>
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* =================================================================== */}
      {/* MODAL 2: VIEW INVOICE                                               */}
      {/* =================================================================== */}
      {isInvoiceModalOpen && selectedItem && (
        <Modal
          isOpen={isInvoiceModalOpen}
          onClose={() => setIsInvoiceModalOpen(false)}
          title={`Invoice Details: ${selectedItem.invoiceNumber}`}
          subtitle={`Invoice Date: ${formatDate(selectedItem.invoiceDate)} • Due Date: ${formatDate(selectedItem.dueDate, 'N/A')}`}
          maxWidth="2xl"
          headerGradient={true}
          showBackIcon={true}
          hideCloseButton={true}
          onBack={() => setIsInvoiceModalOpen(false)}
        >
          <div className="space-y-4 p-2 text-xs">
            <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-bold text-slate-900 text-sm">{selectedItem.customerName}</p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Phone: <span>{selectedItem.customerPhone || 'N/A'}</span>
                  {' • '}
                  Rep: <span className="font-semibold text-primary-text">{selectedItem.salesRepName}</span>
                </p>
              </div>
              <div>{renderPaymentStatusBadge(selectedItem)}</div>
            </div>

            <div className="rounded-xl border border-slate-200 overflow-x-auto">
              <table className="w-full min-w-[440px] text-left text-xs">
                <thead className="bg-primary text-white text-[10px] font-bold uppercase">
                  <tr>
                    <th className="py-2.5 px-3">Item</th>
                    <th className="py-2.5 px-3 text-right">Qty</th>
                    <th className="py-2.5 px-3 text-right">Rate</th>
                    <th className="py-2.5 px-3 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(detailedInvoice?.items || selectedItem.invoice.items || []).length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-6 text-center text-slate-400">
                        {isHistoryLoading ? 'Loading invoice items...' : 'No line items returned'}
                      </td>
                    </tr>
                  ) : (
                    (detailedInvoice?.items || selectedItem.invoice.items || []).map((it, idx) => (
                      <tr key={it.id || idx} className="hover:bg-slate-50">
                        <td className="py-2 px-3 font-medium text-slate-800">
                          {it.productName || it.name || it.productId}
                        </td>
                        <td className="py-2 px-3 text-right text-slate-600">{it.quantity}</td>
                        <td className="py-2 px-3 text-right text-slate-600">
                          ₹{fmtCurrency(Number(it.unitPrice || it.rate || 0))}
                        </td>
                        <td className="py-2 px-3 text-right font-bold text-slate-800">
                          ₹{fmtCurrency(Number(it.total || it.quantity * Number(it.unitPrice || it.rate || 0)))}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="grid grid-cols-3 gap-3 p-3.5 bg-purple-50/60 rounded-xl border border-purple-100">
              <div>
                <span className="text-[10px] font-bold uppercase text-slate-500 block">Invoice Amount</span>
                <span className="text-sm font-bold text-slate-900">
                  ₹{fmtCurrency(selectedItem.invoiceTotal)}
                </span>
              </div>
              <div>
                <span className="text-[10px] font-bold uppercase text-emerald-700 block">Paid Amount</span>
                <span className="text-sm font-bold text-emerald-700">
                  ₹{fmtCurrency(selectedItem.paidAmount)}
                </span>
              </div>
              <div className="text-right">
                <span className="text-[10px] font-bold uppercase text-rose-600 block">Outstanding</span>
                <span className="text-sm font-bold text-rose-600">
                  ₹{fmtCurrency(selectedItem.outstandingAmount)}
                </span>
              </div>
            </div>

            <div className="pt-2 flex flex-wrap justify-between items-center gap-2 border-t border-slate-100">
              <div className="flex flex-wrap items-center gap-2">
                {selectedCustomerGroup && selectedCustomerGroup.invoices.length > 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsInvoiceModalOpen(false);
                      setIsCustomerInvoicesModalOpen(true);
                    }}
                    className="h-9 px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>All Invoices</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setHistoryCustomerGroupKey(null);
                    setIsInvoiceModalOpen(false);
                    setIsHistoryModalOpen(true);
                  }}
                  className="h-9 px-3.5 rounded-xl border border-purple-200 bg-purple-50 hover:bg-purple-100 text-primary-text text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <History className="w-3.5 h-3.5" />
                  <span>View Payment History ({paymentHistoryRows.length})</span>
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsInvoiceModalOpen(false)}
                  className="h-9 px-4 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Close
                </button>
                {selectedItem.outstandingAmount > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsInvoiceModalOpen(false);
                      handleOpenRecordPayment(selectedItem);
                    }}
                    className="h-9 px-4 rounded-xl bg-primary hover:bg-primary text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <CreditCard className="w-3.5 h-3.5" />
                    <span>Collect Payment</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </Modal>
      )}

      {/* =================================================================== */}
      {/* MODAL 3: VIEW PAYMENT HISTORY (INVOICE OR CUSTOMER-WIDE)            */}
      {/* =================================================================== */}
      {isHistoryModalOpen && (selectedItem || historyCustomerGroup) && (
        <Modal
          isOpen={isHistoryModalOpen}
          onClose={() => setIsHistoryModalOpen(false)}
          title={
            historyCustomerGroup
              ? `Payment History: ${historyCustomerGroup.customerName}`
              : `Payment History: ${selectedItem?.invoiceNumber}`
          }
          subtitle={
            historyCustomerGroup
              ? `${historyCustomerGroup.invoiceCount} Invoices • Rep: ${historyCustomerGroup.salesRepName}`
              : `${selectedItem?.customerName} • Rep: ${selectedItem?.salesRepName}`
          }
          maxWidth="2xl"
          headerGradient={true}
          showBackIcon={true}
          hideCloseButton={true}
          onBack={() => setIsHistoryModalOpen(false)}
        >
          <div className="space-y-4 p-2 text-xs">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 rounded-xl bg-purple-50/70 border border-purple-100">
                <span className="text-[10px] font-bold uppercase text-purple-700 block">
                  {historyCustomerGroup ? 'Total Billed' : 'Invoice Amount'}
                </span>
                <span className="text-sm font-bold text-primary-text">
                  ₹
                  {fmtCurrency(
                    historyCustomerGroup
                      ? historyCustomerGroup.invoiceTotal
                      : selectedItem?.invoiceTotal || 0,
                  )}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-100">
                <span className="text-[10px] font-bold uppercase text-emerald-700 block">Total Paid</span>
                <span className="text-sm font-bold text-emerald-700">
                  ₹
                  {fmtCurrency(
                    historyCustomerGroup
                      ? historyCustomerGroup.paidAmount
                      : selectedItem?.paidAmount || 0,
                  )}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-rose-50/70 border border-rose-100">
                <span className="text-[10px] font-bold uppercase text-rose-700 block">Outstanding</span>
                <span className="text-sm font-bold text-rose-600">
                  ₹
                  {fmtCurrency(
                    historyCustomerGroup
                      ? historyCustomerGroup.outstandingAmount
                      : selectedItem?.outstandingAmount || 0,
                  )}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-col justify-between">
                <span className="text-[10px] font-bold uppercase text-slate-500 block">Status</span>
                <div className="mt-1">
                  {renderPaymentStatusBadge(historyCustomerGroup || selectedItem!)}
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 overflow-x-auto">
              <table className="w-full min-w-[560px] text-left text-xs">
                <thead className="bg-primary text-white text-[10px] font-bold uppercase">
                  <tr>
                    <th className="py-2.5 px-3">Receipt No</th>
                    {historyCustomerGroup && <th className="py-2.5 px-3">Invoice No</th>}
                    <th className="py-2.5 px-3">Payment Date</th>
                    <th className="py-2.5 px-3">Method</th>
                    <th className="py-2.5 px-3">Reference</th>
                    <th className="py-2.5 px-3">Notes</th>
                    <th className="py-2.5 px-3 text-right">Amount</th>
                    <th className="py-2.5 px-3 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {isHistoryLoading ? (
                    <tr>
                      <td colSpan={historyCustomerGroup ? 8 : 7} className="py-10 text-center text-slate-500">
                        <Loader2 className="w-6 h-6 animate-spin mx-auto text-primary-text mb-1.5" />
                        <span>Loading payment transactions...</span>
                      </td>
                    </tr>
                  ) : paymentHistoryRows.length === 0 ? (
                    <tr>
                      <td colSpan={historyCustomerGroup ? 8 : 7} className="py-10 text-center text-slate-400">
                        <FileText className="w-7 h-7 mx-auto text-slate-300 mb-1.5" />
                        <p className="font-semibold text-slate-600">No payments recorded yet</p>
                      </td>
                    </tr>
                  ) : (
                    paymentHistoryRows.map((row) => (
                      <tr key={row.id} className="hover:bg-slate-50">
                        <td className="py-2.5 px-3 font-bold text-primary-text">{row.receiptNo}</td>
                        {historyCustomerGroup && (
                          <td className="py-2.5 px-3 font-semibold text-slate-700">
                            {row.invoiceNo || '—'}
                          </td>
                        )}
                        <td className="py-2.5 px-3 text-slate-600">{formatDate(row.paymentDate)}</td>
                        <td className="py-2.5 px-3">
                          <span className="px-2 py-0.5 rounded bg-slate-100 font-medium text-slate-700">
                            {row.paymentMethod}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-slate-500">{row.referenceNo || '—'}</td>
                        <td className="py-2.5 px-3 text-slate-600 max-w-[180px] truncate" title={row.notes}>
                          {row.notes || '—'}
                        </td>
                        <td className="py-2.5 px-3 text-right font-bold text-emerald-700">
                          ₹{fmtCurrency(row.amount)}
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            {row.status}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="pt-2 flex flex-wrap justify-between items-center gap-2 border-t border-slate-100">
              <div className="flex flex-wrap items-center gap-3">
                {selectedCustomerGroup && selectedCustomerGroup.invoices.length > 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsHistoryModalOpen(false);
                      setIsCustomerInvoicesModalOpen(true);
                    }}
                    className="text-xs font-semibold text-primary-text hover:underline cursor-pointer inline-flex items-center gap-1"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>View Customer Invoices ({selectedCustomerGroup.invoiceCount})</span>
                  </button>
                )}
                {!historyCustomerGroup && selectedItem && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsHistoryModalOpen(false);
                      setIsInvoiceModalOpen(true);
                    }}
                    className="text-xs font-semibold text-primary-text hover:underline cursor-pointer"
                  >
                    View Invoice Details
                  </button>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsHistoryModalOpen(false)}
                  className="h-9 px-4 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Close
                </button>
                {historyCustomerGroup
                  ? historyCustomerGroup.outstandingAmount > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setIsHistoryModalOpen(false);
                          handleCollectForCustomer(historyCustomerGroup);
                        }}
                        className="h-9 px-4 rounded-xl bg-primary hover:bg-primary text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
                      >
                        <CreditCard className="w-3.5 h-3.5" />
                        <span>Collect Payment</span>
                      </button>
                    )
                  : selectedItem &&
                    selectedItem.outstandingAmount > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setIsHistoryModalOpen(false);
                          handleOpenRecordPayment(selectedItem);
                        }}
                        className="h-9 px-4 rounded-xl bg-primary hover:bg-primary text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
                      >
                        <CreditCard className="w-3.5 h-3.5" />
                        <span>Collect Payment</span>
                      </button>
                    )}
              </div>
            </div>
          </div>
        </Modal>
      )}

      {/* =================================================================== */}
      {/* MODAL 4: CUSTOMER INVOICES & COLLECTIONS                            */}
      {/* =================================================================== */}
      {isCustomerInvoicesModalOpen && selectedCustomerGroup && (
        <Modal
          isOpen={isCustomerInvoicesModalOpen}
          onClose={() => setIsCustomerInvoicesModalOpen(false)}
          title={`Customer Invoices: ${selectedCustomerGroup.customerName}`}
          subtitle={[
            selectedCustomerGroup.customerCode,
            selectedCustomerGroup.customerPhone,
            `Rep: ${selectedCustomerGroup.salesRepName}`,
          ]
            .filter(Boolean)
            .join(' • ')}
          maxWidth="3xl"
          headerGradient={true}
          showBackIcon={true}
          hideCloseButton={true}
          onBack={() => setIsCustomerInvoicesModalOpen(false)}
        >
          <div className="space-y-4 p-2 text-xs">
            {/* Customer Summary Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 rounded-xl bg-purple-50/70 border border-purple-100">
                <span className="text-[10px] font-bold uppercase text-purple-700 block">
                  Invoices
                </span>
                <span className="text-sm font-bold text-primary-text">
                  {selectedCustomerGroup.invoiceCount}{' '}
                  <span className="text-[11px] font-semibold text-slate-500">
                    ({selectedCustomerGroup.openInvoiceCount} Open)
                  </span>
                </span>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <span className="text-[10px] font-bold uppercase text-slate-500 block">
                  Total Amount
                </span>
                <span className="text-sm font-bold text-slate-900">
                  ₹{fmtCurrency(selectedCustomerGroup.invoiceTotal)}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-100">
                <span className="text-[10px] font-bold uppercase text-emerald-700 block">
                  Total Paid
                </span>
                <span className="text-sm font-bold text-emerald-700">
                  ₹{fmtCurrency(selectedCustomerGroup.paidAmount)}
                </span>
              </div>
              <div className="p-3 rounded-xl bg-rose-50/70 border border-rose-100">
                <span className="text-[10px] font-bold uppercase text-rose-700 block">
                  Total Outstanding
                </span>
                <span className="text-sm font-bold text-rose-600">
                  ₹{fmtCurrency(selectedCustomerGroup.outstandingAmount)}
                </span>
              </div>
            </div>

            {/* Per-Invoice Breakdown Table */}
            <div className="rounded-xl border border-slate-200 overflow-x-auto">
              <table className="w-full min-w-[660px] text-left text-xs">
                <thead className="bg-primary text-white text-[10px] font-bold uppercase">
                  <tr>
                    <th className="py-2.5 px-3">Invoice No</th>
                    <th className="py-2.5 px-3">Invoice Date</th>
                    <th className="py-2.5 px-3">Due Date</th>
                    <th className="py-2.5 px-3 text-right">Invoice Amt</th>
                    <th className="py-2.5 px-3 text-right">Paid Amt</th>
                    <th className="py-2.5 px-3 text-right">Outstanding</th>
                    <th className="py-2.5 px-3 text-center">Status</th>
                    <th className="py-2.5 px-3 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {selectedCustomerGroup.invoices.map((inv) => (
                    <tr key={inv.id} className="hover:bg-slate-50">
                      <td className="py-2.5 px-3">
                        <button
                          type="button"
                          onClick={() => {
                            setIsCustomerInvoicesModalOpen(false);
                            handleOpenViewInvoice(inv, true);
                          }}
                          className="font-bold text-primary-text hover:underline cursor-pointer"
                        >
                          {inv.invoiceNumber}
                        </button>
                      </td>
                      <td className="py-2.5 px-3 text-slate-600">{formatDate(inv.invoiceDate)}</td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`font-semibold ${
                            inv.isOverdue
                              ? 'text-rose-600'
                              : inv.isDueToday
                                ? 'text-amber-600'
                                : 'text-slate-700'
                          }`}
                        >
                          {formatDate(inv.dueDate, '—')}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right font-semibold text-slate-900">
                        ₹{fmtCurrency(inv.invoiceTotal)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-semibold text-emerald-700">
                        ₹{fmtCurrency(inv.paidAmount)}
                      </td>
                      <td
                        className={`py-2.5 px-3 text-right font-bold ${
                          inv.outstandingAmount > 0 ? 'text-rose-600' : 'text-emerald-600'
                        }`}
                      >
                        ₹{fmtCurrency(inv.outstandingAmount)}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        {renderPaymentStatusBadge(inv)}
                      </td>
                      <td className="py-2.5 px-3 text-center whitespace-nowrap">
                        <div className="inline-flex items-center justify-center gap-1">
                          {inv.outstandingAmount > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                setIsCustomerInvoicesModalOpen(false);
                                handleOpenRecordPayment(inv);
                              }}
                              className="h-7 px-2.5 rounded-lg bg-primary hover:bg-primary text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                              title="Collect payment for this invoice"
                            >
                              <CreditCard className="w-3 h-3" />
                              <span>Collect</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setIsCustomerInvoicesModalOpen(false);
                              handleOpenViewInvoice(inv, true);
                            }}
                            className="h-7 w-7 rounded-lg border border-slate-200 hover:bg-purple-50 text-primary-text inline-flex items-center justify-center cursor-pointer"
                            title="View Invoice"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setIsCustomerInvoicesModalOpen(false);
                              handleOpenPaymentHistory(inv, true);
                            }}
                            className="h-7 w-7 rounded-lg border border-slate-200 hover:bg-purple-50 text-primary-text inline-flex items-center justify-center cursor-pointer"
                            title="View Payment History"
                          >
                            <History className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Footer */}
            <div className="pt-2 flex flex-wrap justify-between items-center gap-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => {
                  setIsCustomerInvoicesModalOpen(false);
                  handleOpenCustomerHistory(selectedCustomerGroup);
                }}
                className="h-9 px-3.5 rounded-xl border border-purple-200 bg-purple-50 hover:bg-purple-100 text-primary-text text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <History className="w-3.5 h-3.5" />
                <span>Customer Payment History</span>
              </button>

              <button
                type="button"
                onClick={() => setIsCustomerInvoicesModalOpen(false)}
                className="h-9 px-4 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};

export default CollectionsView;
