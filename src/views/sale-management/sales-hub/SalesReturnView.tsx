import { fetchAllReportRows, runReport } from "../../../utils/reportData";
import { HistoryTimelineView } from "../../../components/common/HistoryTimelineView";
import { useCompanyDocumentProfile } from "../../../hooks/useCompanyDocumentProfile";
import { CommonTableHead } from "../../../components/common/CommonTableHead";
import { ManualDocNumberInput } from "../../../components/common/ManualDocNumberInput";
import {
  PartyBalanceBadge,
  extractCustomerOutstanding,
} from "../../../components/common/PartyBalanceBadge";
import React, {
  useState,
  useMemo,
  useEffect,
  useRef,
  useCallback,
} from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  RotateCcw,
  Plus,
  Search,
  Filter,
  Eye,
  CheckCircle2,
  Clock,
  AlertCircle,
  XCircle,
  FileText,
  User,
  IndianRupee,
  Package,
  Layers,
  ArrowRight,
  TrendingDown,
  MoreVertical,
  Pencil,
  Trash2,
  PackageCheck,
  Ban,
  Check,
  X,
  Tag,
  Share2,
  Calendar,
  Building2,
  FileSpreadsheet,
  ChevronDown,
  ArrowLeft,
  ShoppingCart,
  Receipt,
  FileUp,
  CreditCard,
  Forward,
  Loader2,
  FileCheck2,
  Download,
  Phone,
  Printer,
  Settings,
} from "lucide-react";
import {
  useSalesManagementStore,
  SalesReturn,
  SalesReturnItem,
  SalesReturnStatus,
  RefundStatus,
  ReturnReason,
  SaleTransaction,
  SalesCustomer,
} from "../../../store/useSalesManagementStore";
import { Button } from "../../../components/common/Button";
import { Modal } from "../../../components/common/Modal";
import { DeleteConfirmationModal } from "../../../components/common/DeleteConfirmationModal";
import { Pagination } from "../../../components/common/Pagination";
import { SearchBar } from "../../../components/common/SearchBar";
import { FilterDropdown } from "../../../components/common/FilterDropdown";
import { exportTableToExcel } from "../../../utils/excelExport";
import {
  downloadBusinessDocument,
  printBusinessDocument,
} from "../../../utils/printUtils";
import {
  UniversalShareDropdown,
  formatSalesReturnShare,
} from "../../../utils/shareUtils";
import { SaleActionDropdown } from "../utils/SaleActionDropdown";
import {
  FirmSelectField,
  useActiveFirms,
  resolveFirmDocumentProfile,
  resolveRecordFirmDocument,
  hydrateRecordFirmDetails,
} from "./FirmSelectField";
import { toast } from "../../../utils/toast";
import { useBillDraft } from "../../../hooks/useBillDraft";
import { DraftSyncIndicator, ResumeDraftBanner } from "../utils/BillDraftUi";
import { DRAFT_MODULES } from "../../../utils/documentDraft";
import {
  loadDraftCustomer,
  loadDraftProducts,
} from "../../../utils/documentDraftRestore";
import { resolveDocumentNumberPreview } from "../../../utils/documentNumbering";
import { useAppDispatch } from "../../../hooks/redux";
import { useMultiFirmEnabled } from "../../../hooks/useMultiFirmEnabled";
import { baseApi } from "../../../api/baseApi";
import {
  commerceSalesReturnApi,
  mapApiSalesReturnToSalesReturn,
  mapSalesReturnToApiPayload,
  UUID_REGEX,
  SalesReturnFilterParams,
} from "../../../api/commerce/salesReturnApi";
import {
  customerApi,
  mapApiCustomerToSalesCustomer,
} from "../../../api/commerce/customerApi";
import {
  commerceInvoiceApi,
  mapApiInvoiceToSaleTransaction,
} from "../../../api/commerce/invoiceApi";
import { productApi } from "../../../api/commerce/productApi";
import { useGetNumberingSettingsQuery } from "../../../api/platform/numberingApi";
import {
  FormLabel,
  FORM_INPUT_CLS,
  FORM_SELECT_CLS,
  FORM_TEXTAREA_CLS,
  handleNonNegativeKeyDown,
  parseNumericValue,
} from "../utils/formUtils";
import {
  checkRequiredText,
  checkRequiredDate,
  checkDateNotBefore,
  checkNumber,
  collectErrors,
  useFieldErrors,
  useRevalidateAfterSubmit,
  useSubmitGuard,
  extractApiFieldErrors,
  getApiErrorMessage,
  type FieldErrors,
} from "../../../utils/formValidation";
import { FormError } from "../../../components/common/FormError";
import { DateInput } from "../../../components/common/DateInput";

// Date format helper
const isoToDdmmyyyy = (iso?: string): string => {
  if (!iso) return "";
  const clean = iso.split("T")[0];
  const parts = clean.split("-");
  if (parts.length === 3) {
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }
  return iso;
};

const PERIOD_FILTER_OPTIONS = [
  { label: "This Month", value: "This Month" },
  { label: "Last 30 Days", value: "Last 30 Days" },
  { label: "This Quarter", value: "This Quarter" },
  { label: "This Financial Year", value: "This Financial Year" },
  { label: "All Time", value: "All Time" },
];

const STATUS_FILTER_OPTIONS = [
  { label: "All Statuses", value: "All" },
  { label: "Approved", value: "Approved", dotColor: "#10b981" },
  { label: "Received", value: "Received", dotColor: "#3b82f6" },
  { label: "Refunded", value: "Refunded", dotColor: "#8b5cf6" },
  { label: "Requested", value: "Requested", dotColor: "#f59e0b" },
  { label: "Rejected", value: "Rejected", dotColor: "#ef4444" },
];

const RETURN_REASONS: ReturnReason[] = [
  "Damaged",
  "Defective",
  "Wrong Product",
  "Wrong Quantity",
  "Customer Changed Mind",
  "Other",
];

export interface UnifiedTransactionRecord {
  id: string;
  date: string;
  refNo: string;
  partyName: string;
  categoryName?: string;
  type: string;
  total: number;
  receivedPaid: number;
  balance: number;
  status?: string;
  originalReturn?: SalesReturn;
  originalSale?: SaleTransaction;
}

export const SalesReturnView: React.FC = () => {
  const companyProfile = useCompanyDocumentProfile();
  const multiFirmEnabled = useMultiFirmEnabled();
  const { firms: activeFirms } = useActiveFirms();
  const location = useLocation();
  const navigate = useNavigate();
  const dispatch = useAppDispatch();
  const { saveSalesReturn, deleteSalesReturn: deleteStoreSalesReturn } =
    useSalesManagementStore();
  // Customers and invoices shown in the UI come only from the Commerce API
  const [customers, setCustomers] = useState<SalesCustomer[]>([]);
  const [sales, setSalesList] = useState<SaleTransaction[]>([]);

  // API & List State
  const [salesReturns, setSalesReturns] = useState<SalesReturn[]>([]);
  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [isFetching, setIsFetching] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const retFE = useFieldErrors();
  const saveGuard = useSubmitGuard();
  const deleteGuard = useSubmitGuard();
  const [serverTotal, setServerTotal] = useState(0);
  const [apiSummary, setApiSummary] = useState<NonNullable<
    Awaited<
      ReturnType<typeof commerceSalesReturnApi.getSalesReturns>
    >["summary"]
  > | null>(null);
  const isFetchingRef = useRef(false);
  const hasLoadedPrereqs = useRef(false);

  // Top Filter Controls
  const [pendingPeriod, setPendingPeriod] = useState("This Month");
  const [selectedPeriod, setSelectedPeriod] = useState("This Month");
  const [startDate, setStartDate] = useState<string>(() => {
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    return start.toISOString().split("T")[0];
  });
  const [endDate, setEndDate] = useState<string>(() => {
    const now = new Date();
    const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    return end.toISOString().split("T")[0];
  });
  const [pendingFirm, setPendingFirm] = useState("ALL FIRMS");
  const [selectedFirm, setSelectedFirm] = useState("ALL FIRMS");
  const [pendingStatusFilter, setPendingStatusFilter] = useState("All");
  const [selectedStatusFilter, setSelectedStatusFilter] = useState("All");

  // Search & Pagination
  const [pendingSearch, setPendingSearch] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");

  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);

  // Action Menus & Share Menus
  const [activeMenuId, setActiveMenuId] = useState<string | null>(null);
  const [dropdownPos, setDropdownPos] = useState<{
    top?: number;
    bottom?: number;
    right: number;
  } | null>(null);
  const [activeShareDropdownId, setActiveShareDropdownId] = useState<
    string | null
  >(null);
  const [shareDropdownPos, setShareDropdownPos] = useState<{
    top?: number;
    bottom?: number;
    right: number;
  } | null>(null);

  // Modals
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editingReturn, setEditingReturn] = useState<SalesReturn | null>(null);
  const [isViewModalOpen, setIsViewModalOpen] = useState(false);
  const [selectedReturn, setSelectedReturn] = useState<SalesReturn | null>(
    null,
  );
  const [historyTx, setHistoryTx] = useState<UnifiedTransactionRecord | null>(
    null,
  );

  // Delete Modal State
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [deleteTargetTx, setDeleteTargetTx] =
    useState<UnifiedTransactionRecord | null>(null);
  const [isDeletingTx, setIsDeletingTx] = useState(false);
  const [deleteTxError, setDeleteTxError] = useState<string | null>(null);
  const [isDownloading, setIsDownloading] = useState(false);
  const [isPrinting, setIsPrinting] = useState(false);

  // Create / Edit Form State
  const [selectedInvoiceId, setSelectedInvoiceId] = useState("");
  const [selectedCustomerId, setSelectedCustomerId] = useState("");
  const [partyName, setPartyName] = useState("");
  const [formFirmId, setFormFirmId] = useState("");
  const [formFirmName, setFormFirmName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [returnDate, setReturnDate] = useState(
    new Date().toISOString().split("T")[0],
  );
  const [refNo, setRefNo] = useState("");
  const [salesReturnManualNo, setSalesReturnManualNo] = useState("");
  const [returnItems, setReturnItems] = useState<SalesReturnItem[]>([]);
  const [refundMethod, setRefundMethod] = useState<
    | "Bank Transfer"
    | "UPI"
    | "Cash"
    | "Store Credit"
    | "Original Payment Method"
  >("Store Credit");
  const [refundStatus, setRefundStatus] = useState<RefundStatus>("Refunded");
  const [returnStatus, setReturnStatus] =
    useState<SalesReturnStatus>("Approved");
  const [generalNotes, setGeneralNotes] = useState("");

  const { data: firmNumberingRes } = useGetNumberingSettingsQuery(
    multiFirmEnabled && formFirmId ? { firmId: formFirmId } : undefined,
    { skip: !isCreateModalOpen },
  );

  // Computed next preview number reflecting the new backend / firm numbering format (e.g. SR-0001)
  const computedPreviewNo = useMemo(() => {
    return resolveDocumentNumberPreview({
      numberingData: firmNumberingRes?.data,
      moduleKey: "sales_return",
      moduleAliases: ["sale_return"],
      defaultPrefix: "SR-",
      defaultPadWidth: 4,
      existingRecords: salesReturns || [],
      fieldKeys: ["returnNo"],
    });
  }, [firmNumberingRes, salesReturns]);

  // -------------------------------------------------------------
  // API: Fetch Sales Returns list with current filters and pagination
  // -------------------------------------------------------------
  const fetchSalesReturns = useCallback(
    async (overrides?: {
      page?: number;
      search?: string;
      period?: string;
      status?: string;
      firm?: string;
      from?: string;
      to?: string;
    }) => {
      if (isFetchingRef.current) return;
      isFetchingRef.current = true;
      setIsFetching(true);
      try {
        const targetPage = overrides?.page ?? currentPage;
        const targetSearch =
          overrides?.search !== undefined ? overrides.search : appliedSearch;
        const targetPeriod =
          overrides?.period !== undefined ? overrides.period : selectedPeriod;
        const targetStatus =
          overrides?.status !== undefined
            ? overrides.status
            : selectedStatusFilter;
        const targetFirm =
          overrides?.firm !== undefined ? overrides.firm : selectedFirm;
        const targetFrom =
          overrides?.from !== undefined ? overrides.from : startDate;
        const targetTo = overrides?.to !== undefined ? overrides.to : endDate;

        const params: SalesReturnFilterParams = {
          page_no: targetPage,
          page_size: pageSize,
          pagination_required: true,
          sortOrder: "desc",
        };

        if (targetSearch) {
          params.search = targetSearch;
        }
        if (targetFrom) params.from = targetFrom;
        if (targetTo) params.to = targetTo;

        if (targetPeriod && targetPeriod !== "All Time") {
          const pMap: Record<string, string> = {
            Today: "today",
            "This Week": "this_week",
            "This Month": "this_month",
            "Last Month": "last_month",
            "This Quarter": "this_quarter",
            "This Financial Year": "this_year",
          };
          if (pMap[targetPeriod]) params.period = pMap[targetPeriod];
        }

        if (targetStatus && targetStatus !== "All") {
          params.status = targetStatus;
        }

        if (targetFirm !== "ALL FIRMS" && UUID_REGEX.test(targetFirm)) {
          params.customerId = targetFirm;
        }

        const res = await commerceSalesReturnApi.getSalesReturns(params);
        if (res?.success && Array.isArray(res.data)) {
          const mapped = res.data.map(mapApiSalesReturnToSalesReturn);
          setSalesReturns(mapped);
          setApiSummary(res.summary ?? null);
          if (res.pagination?.totalRecords !== undefined) {
            setServerTotal(res.pagination.totalRecords);
          } else {
            setServerTotal(mapped.length);
          }
        }
      } catch (err: any) {
        console.warn(
          "Commerce Sales Returns API returned error:",
          err?.message || err,
        );
      } finally {
        setIsFetching(false);
        setIsInitialLoading(false);
        isFetchingRef.current = false;
      }
    },
    [
      currentPage,
      pageSize,
      appliedSearch,
      startDate,
      endDate,
      selectedPeriod,
      selectedStatusFilter,
      selectedFirm,
    ],
  );

  // Report: one page of the same list API with the applied filters
  const fetchSalesReturnReportPage = async (page: number, size: number) => {
    const params: SalesReturnFilterParams = {
      page_no: page,
      page_size: size,
      pagination_required: true,
      sortOrder: "desc",
    };
    if (appliedSearch) params.search = appliedSearch;
    if (startDate) params.from = startDate;
    if (endDate) params.to = endDate;
    if (selectedPeriod && selectedPeriod !== "All Time") {
      const pMap: Record<string, string> = {
        Today: "today",
        "This Week": "this_week",
        "This Month": "this_month",
        "Last Month": "last_month",
        "This Quarter": "this_quarter",
        "This Financial Year": "this_year",
      };
      if (pMap[selectedPeriod]) params.period = pMap[selectedPeriod];
    }
    if (selectedStatusFilter && selectedStatusFilter !== "All") {
      params.status = selectedStatusFilter;
    }
    if (selectedFirm !== "ALL FIRMS" && UUID_REGEX.test(selectedFirm)) {
      params.customerId = selectedFirm;
    }
    const res = await commerceSalesReturnApi.getSalesReturns(params);
    return {
      items:
        res?.success && Array.isArray(res.data)
          ? res.data.map(mapApiSalesReturnToSalesReturn)
          : [],
      totalRecords: res?.pagination?.totalRecords,
      totalPages: res?.pagination?.totalPages,
      hasNextPage: res?.pagination?.hasNextPage,
    };
  };

  // Load Customers for firm filter (Runs once on mount)
  const hasLoadedCustomersRef = useRef(false);
  useEffect(() => {
    if (hasLoadedCustomersRef.current) return;
    hasLoadedCustomersRef.current = true;
    customerApi
      .getCustomers({ pagination_required: false })
      .then((res) => {
        if (res?.success && Array.isArray(res.data)) {
          setCustomers(res.data.map(mapApiCustomerToSalesCustomer));
        }
      })
      .catch((e) => console.warn("Customers load notice in SalesReturn:", e));
  }, []);

  // Load Sales Invoices for linking ONLY when Create Return Modal is opened
  const hasLoadedInvoicesRef = useRef(false);
  const loadInvoicesForModal = useCallback(async () => {
    if (hasLoadedInvoicesRef.current) return;
    hasLoadedInvoicesRef.current = true;
    try {
      const invRes = await commerceInvoiceApi.getInvoices({
        pagination_required: false,
      });
      if (invRes?.success && Array.isArray(invRes.data)) {
        setSalesList(invRes.data.map(mapApiInvoiceToSaleTransaction));
      }
    } catch (e) {
      console.warn("Invoices fetch failed in SalesReturn:", e);
    }
  }, []);

  useEffect(() => {
    if (isCreateModalOpen) {
      loadInvoicesForModal();
    }
  }, [isCreateModalOpen, loadInvoicesForModal]);

  // Auto-open and prefill Create Return modal when navigated from SalesView
  const handledNavStateRef = useRef(false);
  useEffect(() => {
    const state = location.state as {
      invoiceNo?: string;
      saleId?: string;
      customerName?: string;
      customerPhone?: string;
      amount?: number;
      items?: any[];
    } | null;

    if (!state || handledNavStateRef.current) return;
    if (state.invoiceNo || state.saleId) {
      handledNavStateRef.current = true;
      loadInvoicesForModal();

      const invId = state.saleId || "";
      setSelectedInvoiceId(invId);
      setPartyName(state.customerName || "");
      setCustomerPhone(state.customerPhone || "");
      setReturnDate(new Date().toISOString().split("T")[0]);
      setRefundMethod("Store Credit");
      setRefundStatus("Refunded");
      setReturnStatus("Approved");
      setGeneralNotes(
        state.invoiceNo ? `Return against Invoice #${state.invoiceNo}` : "",
      );

      if (Array.isArray(state.items) && state.items.length > 0) {
        setReturnItems(
          state.items.map((it: any, idx: number) => {
            const soldQty = Number(it.quantity) || 1;
            const retQty = Math.min(1, soldQty);
            const uPrice = Number(it.unitPrice ?? it.rate ?? 0);
            return {
              id: `ret_item_${Date.now()}_${idx}`,
              productId: it.productId,
              productName: it.productName || it.name || "Unnamed Product",
              sku: it.sku,
              batch: it.batch,
              soldQuantity: soldQty,
              returnQuantity: retQty,
              unitPrice: uPrice,
              returnAmount: retQty * uPrice,
              reason: "Defective",
            };
          }),
        );
      }

      setIsCreateModalOpen(true);
      // Clean up history state so reloading doesn't re-trigger
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [location.state, loadInvoicesForModal, navigate, location.pathname]);

  // Trigger fetch on filter change
  useEffect(() => {
    fetchSalesReturns();
  }, [fetchSalesReturns]);

  // Listen for sidebar click navigation events to immediately re-fetch sales returns
  useEffect(() => {
    const handleSidebarNavigate = (e: Event) => {
      const customEvent = e as CustomEvent<{ path: string; id: string }>;
      if (
        customEvent.detail?.path === "/sale-management/sales/return" ||
        customEvent.detail?.id === "return"
      ) {
        isFetchingRef.current = false;
        fetchSalesReturns();
      }
    };
    window.addEventListener("crm:sidebar-navigate", handleSidebarNavigate);
    return () => {
      window.removeEventListener("crm:sidebar-navigate", handleSidebarNavigate);
    };
  }, [fetchSalesReturns]);

  // Close transaction dropdown and action dropdown on outside click or scroll
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (
        !target.closest(".sales-return-action-dropdown-container") &&
        !target.closest(".sales-return-action-dropdown-menu")
      ) {
        setActiveMenuId(null);
        setDropdownPos(null);
      }
      if (
        !target.closest(".sales-return-share-dropdown-container") &&
        !target.closest(".sales-return-share-dropdown-menu")
      ) {
        setActiveShareDropdownId(null);
        setShareDropdownPos(null);
      }
    };
    const handleScroll = () => {
      if (activeMenuId) {
        setActiveMenuId(null);
        setDropdownPos(null);
      }
      if (activeShareDropdownId) {
        setActiveShareDropdownId(null);
        setShareDropdownPos(null);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("scroll", handleScroll, true);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("scroll", handleScroll, true);
    };
  }, [activeMenuId, activeShareDropdownId]);

  // Handle Date period selector
  const handlePeriodChange = (period: string) => {
    setSelectedPeriod(period);
    const now = new Date();
    if (period === "This Month") {
      const start = new Date(now.getFullYear(), now.getMonth(), 1);
      const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
      setStartDate(start.toISOString().split("T")[0]);
      setEndDate(end.toISOString().split("T")[0]);
    } else if (period === "Last 30 Days") {
      const start = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
      setStartDate(start.toISOString().split("T")[0]);
      setEndDate(now.toISOString().split("T")[0]);
    } else if (period === "This Quarter") {
      const qMonth = Math.floor(now.getMonth() / 3) * 3;
      const start = new Date(now.getFullYear(), qMonth, 1);
      const end = new Date(now.getFullYear(), qMonth + 3, 0);
      setStartDate(start.toISOString().split("T")[0]);
      setEndDate(end.toISOString().split("T")[0]);
    } else if (period === "This Financial Year") {
      const fiscalYear =
        now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;
      const start = new Date(fiscalYear, 3, 1);
      const end = new Date(fiscalYear + 1, 2, 31);
      setStartDate(start.toISOString().split("T")[0]);
      setEndDate(end.toISOString().split("T")[0]);
    } else if (period === "All Time") {
      setStartDate("");
      setEndDate("");
    }
    setCurrentPage(1);
  };

  // When selected invoice changes, prefill items and customer
  const handleInvoiceChange = (invId: string) => {
    setSelectedInvoiceId(invId);
    retFE.reset();
    if (!invId) {
      setReturnItems([]);
      return;
    }
    const inv = sales.find((s) => s.id === invId);
    if (inv) {
      setSelectedCustomerId(inv.customerId || "");
      setPartyName(inv.customerName);
      setCustomerPhone(inv.customerPhone || "");
      setFormFirmId(multiFirmEnabled ? inv.firmId || "" : "");
      setFormFirmName(multiFirmEnabled ? inv.firmName || "" : "");
      setReturnItems(
        inv.items.map((item, idx) => ({
          id: `ret_item_${Date.now()}_${idx}`,
          productId: item.productId,
          productName: item.productName || item.name || "Unnamed Product",
          sku: item.sku,
          batch: item.batch,
          soldQuantity: item.quantity,
          returnQuantity: 0,
          unitPrice: item.unitPrice || item.rate || 0,
          returnAmount: 0,
          reason: "Defective",
        })),
      );
    }
  };

  // Aggregate All Transactions for the Tabular Ledger
  const allTransactions = useMemo<UnifiedTransactionRecord[]>(() => {
    const records: UnifiedTransactionRecord[] = [];

    // Sales Returns
    (salesReturns || []).forEach((ret, index) => {
      const tot = Number(ret?.returnAmount ?? 0) || 0;
      const paid = Number(ret?.refundAmount ?? 0) || 0;
      records.push({
        id: ret?.id || `ret_${index}`,
        date: ret?.returnDate || new Date().toISOString().split("T")[0],
        refNo: ret?.returnNo || String(index + 1),
        partyName: ret?.customerName || "Customer",
        categoryName: ret?.items?.[0]?.productName || "General Goods",
        type: "Sales Return",
        total: tot,
        receivedPaid: paid,
        balance: Math.max(0, tot - paid),
        status: ret?.returnStatus || "Approved",
        originalReturn: ret,
      });
    });

    // Sort by date desc
    return records.sort((a, b) => (b.date > a.date ? 1 : -1));
  }, [salesReturns]);

  // Filter Transactions by search and type
  const filteredTransactions = useMemo(() => {
    return allTransactions.filter((tx) => {
      const q = appliedSearch.toLowerCase().trim();
      const matchesSearch =
        !q ||
        tx.partyName.toLowerCase().includes(q) ||
        tx.refNo.toLowerCase().includes(q) ||
        (tx.originalReturn?.salesReturnManualNo || "")
          .toLowerCase()
          .includes(q) ||
        tx.type.toLowerCase().includes(q);

      let matchesFirm = true;
      if (selectedFirm !== "ALL FIRMS") {
        const found = customers.find((c) => c.id === selectedFirm);
        matchesFirm =
          !found || tx.partyName.toLowerCase() === found.name.toLowerCase();
      }

      return matchesSearch && matchesFirm;
    });
  }, [allTransactions, appliedSearch, selectedFirm, customers]);

  // Computed Bottom Totals
  const ledgerTotals = useMemo(() => {
    let totalSum = 0;
    let balanceSum = 0;

    filteredTransactions.forEach((tx) => {
      totalSum += tx.total;
      balanceSum += tx.balance;
    });

    return {
      totalSum,
      balanceSum,
    };
  }, [filteredTransactions]);

  // Real Excel Report Generator
  const handleExportExcel = () =>
    runReport({
      label: "sales returns",
      load: () => fetchAllReportRows(fetchSalesReturnReportPage),
      onRows: (returns) => {
        // Same ledger rows / search / firm filtering as the on-screen table
        const reportTransactions = returns
          .map<UnifiedTransactionRecord>((ret, index) => {
            const tot = Number(ret?.returnAmount ?? 0) || 0;
            const paid = Number(ret?.refundAmount ?? 0) || 0;
            return {
              id: ret?.id || `ret_${index}`,
              date: ret?.returnDate || new Date().toISOString().split("T")[0],
              refNo: ret?.returnNo || String(index + 1),
              partyName: ret?.customerName || "Customer",
              categoryName: ret?.items?.[0]?.productName || "General Goods",
              type: "Sales Return",
              total: tot,
              receivedPaid: paid,
              balance: Math.max(0, tot - paid),
              status: ret?.returnStatus || "Approved",
              originalReturn: ret,
            };
          })
          .sort((a, b) => (b.date > a.date ? 1 : -1))
          .filter((tx) => {
            const q = appliedSearch.toLowerCase().trim();
            const matchesSearch =
              !q ||
              tx.partyName.toLowerCase().includes(q) ||
              tx.refNo.toLowerCase().includes(q) ||
              (tx.originalReturn?.salesReturnManualNo || "")
                .toLowerCase()
                .includes(q) ||
              tx.type.toLowerCase().includes(q);
            let matchesFirm = true;
            if (selectedFirm !== "ALL FIRMS") {
              const found = customers.find((c) => c.id === selectedFirm);
              matchesFirm =
                !found ||
                tx.partyName.toLowerCase() === found.name.toLowerCase();
            }
            return matchesSearch && matchesFirm;
          });
        const reportTotals = reportTransactions.reduce(
          (acc, tx) => ({
            totalSum: acc.totalSum + tx.total,
            balanceSum: acc.balanceSum + tx.balance,
          }),
          { totalSum: 0, balanceSum: 0 },
        );

        const excelRows = reportTransactions.map((tx, idx) => ({
          srNo: idx + 1,
          date: isoToDdmmyyyy(tx.date),
          refNo: tx.refNo || "-",
          manualNo: tx.originalReturn?.salesReturnManualNo || "—",
          partyName: tx.partyName,
          categoryName: tx.categoryName || "-",
          type: tx.type,
          total: Number(tx.total || 0),
          receivedPaid: Number(tx.receivedPaid || 0),
          balance: Number(tx.balance || 0),
        }));

        exportTableToExcel({
          filename: `Sales_Return_Report_${new Date().toISOString().split("T")[0]}`,
          sheetName: "Sales Return",
          title: "YAA CREATIONS CRM - SALES RETURN & TRANSACTION REPORT",
          subtitle: `Filter: ${selectedPeriod} | Total Records: ${reportTransactions.length} | Generated: ${new Date().toLocaleDateString("en-GB")}`,
          columns: [
            { header: "#", key: "srNo", align: "center", width: 8 },
            { header: "Date", key: "date", align: "center", width: 15 },
            {
              header: "Sales Return ID",
              key: "refNo",
              align: "center",
              width: 18,
            },
            {
              header: "Sales Return No.",
              key: "manualNo",
              align: "center",
              width: 18,
            },
            {
              header: "Customer Name",
              key: "partyName",
              align: "left",
              width: 28,
            },
            {
              header: "Category Name",
              key: "categoryName",
              align: "left",
              width: 20,
            },
            { header: "Type", key: "type", align: "left", width: 16 },
            {
              header: "Total (₹)",
              key: "total",
              align: "right",
              type: "currency",
              width: 18,
            },
            {
              header: "Received/Paid (₹)",
              key: "receivedPaid",
              align: "right",
              type: "currency",
              width: 18,
            },
            {
              header: "Balance (₹)",
              key: "balance",
              align: "right",
              type: "currency",
              width: 18,
            },
          ],
          data: excelRows,
          summaryRow: {
            srNo: "TOTAL",
            partyName: `${reportTransactions.length} Transactions`,
            total: reportTotals.totalSum,
            balance: reportTotals.balanceSum,
          },
        });

        toast.success(
          `Excel report downloaded successfully (${reportTransactions.length} records)!`,
        );
      },
    });

  // Pagination
  const totalPages = Math.ceil(filteredTransactions.length / pageSize) || 1;
  const safePage = Math.min(currentPage, totalPages);
  const paginatedTransactions = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredTransactions.slice(start, start + pageSize);
  }, [filteredTransactions, safePage, pageSize]);

  // Document draft: the rows of a NEW sales return are saved on the server while the user works, restored on
  // refresh, and marked COMPLETE once the return itself is saved.
  const draftLines = useMemo(
    () =>
      returnItems.map((it) => ({
        productId: it.productId,
        batch: it.batch,
        quantity: it.returnQuantity,
        unitPrice: it.unitPrice,
      })),
    [returnItems],
  );
  // Opening the form pre-fills rows from the first invoice. Nothing is saved as a draft until the user changes them.
  const draftBaselineRef = useRef<string | null>(null);
  const draftEditedRef = useRef(false);
  const draftLinesKey = JSON.stringify(draftLines);
  if (!isCreateModalOpen || editingReturn) {
    draftBaselineRef.current = null;
    draftEditedRef.current = false;
  } else if (draftBaselineRef.current === null) {
    draftBaselineRef.current = draftLinesKey;
  } else if (draftLinesKey !== draftBaselineRef.current) {
    draftEditedRef.current = true;
  }
  const billDraft = useBillDraft({
    module: "salesReturn",
    enabled: isCreateModalOpen && !editingReturn && draftEditedRef.current,
    detectResume: isCreateModalOpen && !editingReturn,
    partyId: selectedCustomerId,
    lines: draftLines,
    withGst: false,
  });
  const [isResumingDraft, setIsResumingDraft] = useState(false);

  // Restores the rows + customer only. The original invoice is not part of the draft, so it is chosen again.
  const handleResumeDraft = async () => {
    setIsResumingDraft(true);
    try {
      const restored = await billDraft.resume();
      if (!restored) return;
      const [productMap, customer] = await Promise.all([
        loadDraftProducts(restored.lines.map((l) => l.productId)),
        loadDraftCustomer(restored.draft.customer_id),
      ]);
      const rows: SalesReturnItem[] = restored.lines.map((l, i) => {
        const prod = productMap.get(l.productId);
        return {
          id: `ret_item_${Date.now()}_${i}`,
          productId: l.productId,
          productName: prod?.productName || "Product",
          sku: prod?.productCode || undefined,
          batch: l.batch || undefined,
          soldQuantity: l.quantity,
          returnQuantity: l.quantity,
          unitPrice: l.unitPrice,
          returnAmount: Math.round(l.quantity * l.unitPrice * 100) / 100,
          reason: "Defective",
        };
      });
      if (customer) {
        setSelectedCustomerId(customer.id);
        setPartyName(customer.name || "");
        setCustomerPhone(customer.phone || "");
      }
      if (rows.length > 0) setReturnItems(rows);
      toast.success(
        `Draft restored with ${rows.length} item${rows.length === 1 ? "" : "s"}.`,
      );
    } finally {
      setIsResumingDraft(false);
    }
  };

  // Open Create Return Modal
  const handleOpenCreateModal = () => {
    setEditingReturn(null);
    setFormFirmId("");
    setFormFirmName("");
    const defaultInv = sales[0];
    if (defaultInv) {
      setSelectedInvoiceId(defaultInv.id);
      setSelectedCustomerId(defaultInv.customerId || "");
      setPartyName(defaultInv.customerName);
      setCustomerPhone(defaultInv.customerPhone || "");
      setFormFirmId(multiFirmEnabled ? defaultInv.firmId || "" : "");
      setFormFirmName(multiFirmEnabled ? defaultInv.firmName || "" : "");
      setReturnItems(
        defaultInv.items.map((item, idx) => ({
          id: `ret_item_${Date.now()}_${idx}`,
          productId: item.productId,
          productName: item.productName || item.name || "Unnamed Product",
          sku: item.sku,
          batch: item.batch,
          soldQuantity: item.quantity,
          returnQuantity: 0,
          unitPrice: item.unitPrice || item.rate || 0,
          returnAmount: 0,
          reason: "Defective",
        })),
      );
    } else {
      setSelectedInvoiceId("");
      setSelectedCustomerId("");
      setPartyName("");
      setCustomerPhone("");
      setReturnItems([]);
    }
    setRefNo("");
    setSalesReturnManualNo("");
    setReturnDate(new Date().toISOString().split("T")[0]);
    setRefundMethod("Store Credit");
    setRefundStatus("Refunded");
    setReturnStatus("Approved");
    setGeneralNotes("");
    setIsCreateModalOpen(true);
  };

  // Quantity of a product already returned against the selected invoice (excludes the return being edited
  // and rejected / cancelled returns). Based on the returns currently loaded in the list.
  const alreadyReturnedQty = (productId: string): number =>
    salesReturns
      .filter(
        (r) =>
          r.saleId === selectedInvoiceId &&
          r.id !== editingReturn?.id &&
          r.returnStatus !== "Rejected" &&
          r.refundStatus !== "Cancelled",
      )
      .reduce(
        (sum, r) =>
          sum +
          (r.items || [])
            .filter((i) => i.productId === productId)
            .reduce((s, i) => s + (Number(i.returnQuantity) || 0), 0),
        0,
      );

  // Pure validation for the sales-return form; empty map = valid.
  const validateReturnForm = (): FieldErrors => {
    const errs: FieldErrors = {};
    const linkedInvoice = sales.find((s) => s.id === selectedInvoiceId);
    const isLegacyUnlinkedEdit = !!editingReturn && !editingReturn.saleId;

    if (!selectedInvoiceId && !isLegacyUnlinkedEdit) {
      errs.invoice = "Please select the original invoice for this return.";
    } else if (
      selectedInvoiceId &&
      !linkedInvoice &&
      !(editingReturn && editingReturn.saleId === selectedInvoiceId)
    ) {
      errs.invoice = "Please choose the original invoice from the list.";
    }

    const nameErr = checkRequiredText(partyName, "customer name");
    if (nameErr) {
      errs.customer = nameErr;
    } else if (
      linkedInvoice?.customerName &&
      linkedInvoice.customerName.trim().toLowerCase() !==
        partyName.trim().toLowerCase()
    ) {
      errs.customer = `The customer must match the selected invoice (${linkedInvoice.customerName}).`;
    }

    const dateErr = checkRequiredDate(returnDate, "return date");
    if (dateErr) {
      errs.returnDate = dateErr;
    } else if (linkedInvoice?.saleDate) {
      const d2 = checkDateNotBefore(
        returnDate,
        String(linkedInvoice.saleDate).split("T")[0],
        "return date",
        "invoice date",
      );
      if (d2) errs.returnDate = d2;
    }

    if (returnItems.length === 0) {
      errs.items =
        "Select an original invoice to load the items you want to return.";
    } else {
      // Combined quantity per product (a product may appear on more than one invoice line).
      const soldByProduct = new Map<string, number>();
      const returningByProduct = new Map<string, number>();
      returnItems.forEach((it) => {
        soldByProduct.set(
          it.productId,
          (soldByProduct.get(it.productId) || 0) +
            (Number(it.soldQuantity) || 0),
        );
        returningByProduct.set(
          it.productId,
          (returningByProduct.get(it.productId) || 0) +
            (Number(it.returnQuantity) || 0),
        );
      });

      returnItems.forEach((it, idx) => {
        const key = `items.${idx}.returnQuantity`;
        const qtyErr = checkNumber(it.returnQuantity, "return quantity", {
          allowZero: true,
        });
        if (qtyErr) {
          errs[key] = qtyErr;
          return;
        }
        const priceErr = checkNumber(it.unitPrice, "unit price", {
          allowZero: true,
        });
        if (priceErr) {
          errs[`items.${idx}.unitPrice`] = priceErr;
          return;
        }
        if (Number(it.returnQuantity) > 0) {
          const sold = soldByProduct.get(it.productId) || 0;
          if (sold > 0) {
            const already =
              linkedInvoice || editingReturn
                ? alreadyReturnedQty(it.productId)
                : 0;
            const returnable = Math.max(0, sold - already);
            if (
              (returningByProduct.get(it.productId) || 0) >
              returnable + 1e-9
            ) {
              errs[key] =
                returnable <= 0
                  ? `${it.productName} has already been fully returned for this invoice.`
                  : `You can return at most ${returnable} of ${it.productName} (invoiced ${sold}${already > 0 ? `, already returned ${already}` : ""}).`;
            }
          }
        }
      });

      if (
        !returnItems.some((i) => Number(i.returnQuantity) > 0) &&
        !Object.keys(errs).some((k) => k.startsWith("items."))
      ) {
        errs.items =
          "Please enter a return quantity greater than zero for at least one item.";
      }

      if (
        linkedInvoice &&
        !errs.items &&
        !Object.keys(errs).some((k) => k.startsWith("items."))
      ) {
        const total = returnItems.reduce(
          (s, i) => s + (Number(i.returnAmount) || 0),
          0,
        );
        const invTotal = Number(linkedInvoice.grandTotal) || 0;
        if (invTotal > 0 && total > invTotal + 0.05) {
          errs.items = `The total refund (₹${total.toFixed(2)}) cannot exceed the invoice total of ₹${invTotal.toFixed(2)}.`;
        }
      }
    }
    return errs;
  };

  useRevalidateAfterSubmit(retFE, validateReturnForm, [
    sales,
    editingReturn,
    selectedInvoiceId,
    partyName,
    returnDate,
    returnItems,
  ]);
  useEffect(() => {
    retFE.reset();
  }, [isCreateModalOpen, retFE.reset]);

  // Submit Create / Edit Return via Backend API
  const handleSubmitCreateReturn = (e: React.FormEvent) => {
    e.preventDefault();
    return saveGuard.runOnce(async () => {
      if (!retFE.validateAll(validateReturnForm())) return;
      const validItems = returnItems.filter((i) => i.returnQuantity > 0);

      const matchedCustomer = customers.find(
        (c) =>
          c.id === selectedCustomerId ||
          c.name.toLowerCase() === partyName.toLowerCase(),
      );
      const matchedInvoice = sales.find((s) => s.id === selectedInvoiceId);

      setIsSaving(true);
      try {
        const payload = mapSalesReturnToApiPayload({
          salesReturnManualNo: salesReturnManualNo.trim() || undefined,
          invoiceNo: matchedInvoice?.invoiceNo || undefined,
          saleId:
            selectedInvoiceId && UUID_REGEX.test(selectedInvoiceId)
              ? selectedInvoiceId
              : undefined,
          customerId:
            matchedCustomer?.id && UUID_REGEX.test(matchedCustomer.id)
              ? matchedCustomer.id
              : undefined,
          customerName: partyName.trim(),
          customerCompany: matchedCustomer?.company || undefined,
          firmId: multiFirmEnabled && formFirmId ? formFirmId : undefined,
          firmName: multiFirmEnabled && formFirmName ? formFirmName : undefined,
          returnDate,
          items: validItems,
          refundMethod,
          refundStatus,
          returnStatus,
          notes: generalNotes.trim() || undefined,
        });

        if (
          editingReturn &&
          editingReturn.id &&
          UUID_REGEX.test(editingReturn.id)
        ) {
          const res = await commerceSalesReturnApi.updateSalesReturn(
            editingReturn.id,
            payload,
          );
          if (res?.success && res.data) {
            const mapped = mapApiSalesReturnToSalesReturn(res.data);
            saveSalesReturn(mapped);
            toast.success(
              `Sales Return ${mapped.returnNo} updated successfully!`,
            );
          }
        } else {
          const res = await commerceSalesReturnApi.createSalesReturn(payload);
          if (res?.success && res.data) {
            const mapped = mapApiSalesReturnToSalesReturn(res.data);
            saveSalesReturn(mapped);
            toast.success(
              `Sales Return ${mapped.returnNo} created successfully!`,
            );
            void billDraft.finalize();
          }
        }

        dispatch(
          baseApi.util.invalidateTags([
            { type: "SalesReturn", id: "LIST" },
            { type: "SalesInvoice", id: "LIST" },
            { type: "Stock", id: "LIST" },
            { type: "Customer", id: "LIST" },
            "Dashboard",
            ...(!editingReturn ? (["NumberingSetting"] as const) : []),
          ]),
        );

        setIsCreateModalOpen(false);
        fetchSalesReturns();
      } catch (err: any) {
        console.error("Failed to save sales return:", err);
        const errCode =
          err?.response?.data?.error?.code ||
          err?.data?.error?.code ||
          err?.error?.code ||
          err?.code;
        if (errCode === "RETURN_PRICE_MISMATCH") {
          const mismatchMsg = getApiErrorMessage(
            err,
            "Return unit price must match the price billed on the invoice.",
          );
          toast.error(mismatchMsg);
          const resetItemsFromInvoice = (inv: { items?: any[] } | undefined) => {
            if (!inv || !Array.isArray(inv.items)) return;
            setReturnItems((prev) =>
              prev.map((ri) => {
                const invLine =
                  inv.items!.find(
                    (ii) =>
                      ii.productId === ri.productId &&
                      (!ri.batch || !ii.batch || ii.batch === ri.batch),
                  ) || inv.items!.find((ii) => ii.productId === ri.productId);
                if (!invLine) return ri;
                const invoicePrice =
                  Number(invLine.unitPrice ?? invLine.rate ?? ri.unitPrice) || 0;
                return {
                  ...ri,
                  unitPrice: invoicePrice,
                  returnAmount:
                    Math.round(
                      (Number(ri.returnQuantity) || 0) * invoicePrice * 100,
                    ) / 100,
                };
              }),
            );
          };
          const cachedInv = sales.find((s) => s.id === selectedInvoiceId);
          if (selectedInvoiceId && UUID_REGEX.test(selectedInvoiceId)) {
            try {
              const freshRes =
                await commerceInvoiceApi.getInvoiceById(selectedInvoiceId);
              const freshInv = freshRes?.data
                ? mapApiInvoiceToSaleTransaction(freshRes.data)
                : cachedInv;
              resetItemsFromInvoice(freshInv);
            } catch {
              resetItemsFromInvoice(cachedInv);
            }
          } else {
            resetItemsFromInvoice(cachedInv);
          }
          return;
        }
        const fe = extractApiFieldErrors(err);
        const mapped: FieldErrors = {};
        if (fe.returnDate) mapped.returnDate = fe.returnDate;
        if (fe.saleId) mapped.invoice = fe.saleId;
        if (fe.customerName || fe.customerId)
          mapped.customer = fe.customerName || fe.customerId;
        Object.keys(fe).forEach((k) => {
          const m = /^items\.(\d+)\.(returnQuantity|quantity)$/.exec(k);
          if (m) {
            // Backend indexes refer to the filtered list of lines with a quantity.
            const nonZero = returnItems
              .map((it, i) => (it.returnQuantity > 0 ? i : -1))
              .filter((i) => i >= 0);
            const target = nonZero[Number(m[1])];
            if (target !== undefined)
              mapped[`items.${target}.returnQuantity`] = fe[k];
          }
        });
        if (Object.keys(mapped).length > 0) {
          retFE.merge(mapped);
        } else {
          toast.error(
            getApiErrorMessage(
              err,
              "We could not save the sales return. Please try again.",
            ),
          );
        }
      } finally {
        setIsSaving(false);
      }
    });
  };

  // Open View/Edit
  const handleOpenEdit = (tx: UnifiedTransactionRecord) => {
    setActiveMenuId(null);
    if (tx.originalReturn) {
      setEditingReturn(tx.originalReturn);
      setSelectedReturn(tx.originalReturn);
      setSelectedInvoiceId(tx.originalReturn.saleId || "");
      setSelectedCustomerId(tx.originalReturn.customerId || "");
      setPartyName(tx.originalReturn.customerName);
      setFormFirmId(tx.originalReturn.firmId || "");
      setFormFirmName(tx.originalReturn.firmName || "");
      const cust = customers.find(
        (c) =>
          c.id === tx.originalReturn?.customerId ||
          c.name === tx.originalReturn?.customerName,
      );
      setCustomerPhone(cust?.phone || "");
      setReturnDate(tx.originalReturn.returnDate);
      setRefNo(tx.originalReturn.returnNo);
      setSalesReturnManualNo(tx.originalReturn.salesReturnManualNo || "");
      setReturnItems(tx.originalReturn.items || []);
      setRefundMethod(
        (tx.originalReturn.refundMethod as any) || "Store Credit",
      );
      setRefundStatus(tx.originalReturn.refundStatus || "Refunded");
      setReturnStatus(tx.originalReturn.returnStatus || "Approved");
      setGeneralNotes(tx.originalReturn.notes || "");
      retFE.reset();
      setIsCreateModalOpen(true);
    } else {
      toast.info(`Editing transaction #${tx.refNo}`);
    }
  };

  // Generate e-Invoice
  const handleGenerateEInvoice = (tx: UnifiedTransactionRecord) => {
    setActiveMenuId(null);
    const irn = `IRN-${Math.random().toString(36).substring(2, 10).toUpperCase()}-${Math.random().toString(36).substring(2, 10).toUpperCase()}`;
    toast.success(
      `e-Invoice generated for Sales Return #${tx.refNo}! IRN: ${irn}`,
    );
  };

  // Open the history dialog, then load the latest return (GET /returns/:id)
  const handleOpenHistory = async (row: UnifiedTransactionRecord) => {
    setActiveMenuId(null);
    setHistoryTx(row);
    const original = row.originalReturn;
    if (!original || !UUID_REGEX.test(original.id)) return;
    try {
      const res = await commerceSalesReturnApi.getSalesReturnById(original.id);
      if (res?.success && res.data) {
        const fresh = mapApiSalesReturnToSalesReturn(res.data);
        setHistoryTx((prev) =>
          prev && prev.id === row.id
            ? { ...prev, originalReturn: { ...original, ...fresh } }
            : prev,
        );
      }
    } catch (err) {
      console.warn("Could not fetch sales return history:", err);
    }
  };

  // Open PDF / Preview
  const handleOpenPdf = async (tx: UnifiedTransactionRecord) => {
    setActiveMenuId(null);
    if (tx.originalReturn) {
      let active = tx.originalReturn;
      if (UUID_REGEX.test(tx.originalReturn.id)) {
        try {
          const res = await commerceSalesReturnApi.getSalesReturnById(
            tx.originalReturn.id,
          );
          if (res?.success && res.data) {
            const mapped = mapApiSalesReturnToSalesReturn(res.data);
            active = await hydrateRecordFirmDetails(
              {
                ...tx.originalReturn,
                ...mapped,
                salesReturnManualNo:
                  mapped.salesReturnManualNo ||
                  tx.originalReturn.salesReturnManualNo ||
                  "",
              },
              activeFirms,
              multiFirmEnabled,
            );
          }
        } catch (e) {
          console.warn("Could not fetch latest return for preview:", e);
        }
      }
      setSelectedReturn(active);
    }
    setIsViewModalOpen(true);
  };

  const activeFirmObj = useMemo(() => {
    if (!multiFirmEnabled) return null;
    if (formFirmId) {
      return activeFirms.find((f) => f.id === formFirmId) || null;
    }
    if (formFirmName) {
      const target = formFirmName.trim().toLowerCase();
      return (
        activeFirms.find((f) => f.name.trim().toLowerCase() === target) || null
      );
    }
    return null;
  }, [multiFirmEnabled, activeFirms, formFirmId, formFirmName]);

  const activeCompanyProfile = useMemo(
    () =>
      resolveFirmDocumentProfile(
        activeFirmObj,
        companyProfile,
        multiFirmEnabled,
      ),
    [activeFirmObj, companyProfile, multiFirmEnabled],
  );

  const buildSalesReturnDocumentOptions = (
    txOrReturn: UnifiedTransactionRecord | SalesReturn,
  ) => {
    const isTx = "refNo" in txOrReturn;
    const docNo = isTx ? txOrReturn.refNo : txOrReturn.returnNo;
    const date = isTx
      ? isoToDdmmyyyy(txOrReturn.date)
      : isoToDdmmyyyy(txOrReturn.returnDate);
    const pName = isTx ? txOrReturn.partyName : txOrReturn.customerName;
    const origReturn = isTx ? txOrReturn.originalReturn : txOrReturn;
    const customer = customers.find(
      (c) => c.name.toLowerCase() === pName.toLowerCase(),
    );

    const items =
      origReturn?.items && origReturn.items.length > 0
        ? origReturn.items.map((it) => ({
            name: it.productName,
            sku: it.sku,
            batch: it.batch,
            unit: (it as any).unit || undefined,
            quantity: it.returnQuantity,
            unitPrice: it.unitPrice,
            total: it.returnAmount || it.returnQuantity * it.unitPrice,
            remarks: it.reason
              ? `Reason: ${it.reason}${it.remarks || it.notes ? ` - ${it.remarks || it.notes}` : ""}`
              : undefined,
          }))
        : [];

    const grandTotal = isTx
      ? txOrReturn.total
      : Number(txOrReturn.returnAmount || 0);
    const paidAmount = isTx ? txOrReturn.receivedPaid : 0;
    const balance = isTx ? txOrReturn.balance : grandTotal;
    const returnStatus =
      origReturn?.returnStatus || (isTx ? txOrReturn.status : "");
    const { profile: docProfile, firmDisplayName } = resolveRecordFirmDocument(
      origReturn,
      activeFirms,
      companyProfile,
      multiFirmEnabled,
    );

    return {
      docTypeTitle: "SALES RETURN",
      docNo,
      docDate: date,
      status: returnStatus as string,
      statusColor: "rose" as const,
      companyName: docProfile.companyName,
      companySubtitle: docProfile.companySubtitle,
      companyAddress: docProfile.companyAddress,
      companyGstin: docProfile.companyGstin,
      companyPhone: docProfile.companyPhone,
      companyEmail: docProfile.companyEmail,
      partyTitle: "Customer Details",
      partyName: pName,
      partyCompany: origReturn?.customerCompany || customer?.company,
      partyPhone: customer?.phone,
      partyEmail: customer?.email,
      partyAddress: customer?.billingAddress || customer?.address,
      extraMeta: [
        { label: "Sales Return ID", value: docNo },
        ...(firmDisplayName ? [{ label: "Firm", value: firmDisplayName }] : []),
        ...(origReturn?.salesReturnManualNo
          ? [
              {
                label: "Sales Return No",
                value: origReturn.salesReturnManualNo,
              },
            ]
          : []),
        ...(origReturn?.invoiceNo
          ? [{ label: "Original Invoice", value: origReturn.invoiceNo }]
          : []),
        ...(origReturn?.refundMethod
          ? [{ label: "Refund Method", value: origReturn.refundMethod }]
          : []),
        ...(origReturn?.refundStatus
          ? [{ label: "Refund Status", value: origReturn.refundStatus }]
          : []),
        ...(returnStatus && !/^converted$/i.test(String(returnStatus).trim())
          ? [{ label: "Return Status", value: returnStatus }]
          : []),
      ],
      items,
      subtotal: Number(origReturn?.returnAmount ?? grandTotal),
      grandTotal,
      paidAmount,
      balance,
      paidAmountLabel: "Refunded / Adjusted",
      balanceLabel: "Credit Balance",
      notes: origReturn?.notes,
      primarySignatoryLabel: "Authorized Signatory",
      secondarySignatoryLabel: "Customer's Signature",
    };
  };

  // Load the latest return record (GET /returns/:id) while preserving list manual number
  const resolveLatestSalesReturnSource = async (
    txOrReturn: UnifiedTransactionRecord | SalesReturn,
  ): Promise<UnifiedTransactionRecord | SalesReturn> => {
    const isTx = "refNo" in txOrReturn;
    const original: SalesReturn | undefined = isTx
      ? txOrReturn.originalReturn
      : txOrReturn;
    if (!original || !UUID_REGEX.test(original.id)) return txOrReturn;
    try {
      const res = await commerceSalesReturnApi.getSalesReturnById(original.id);
      if (res?.success && res.data) {
        const mapped = mapApiSalesReturnToSalesReturn(res.data);
        const mergedReturn = await hydrateRecordFirmDetails(
          {
            ...original,
            ...mapped,
            salesReturnManualNo:
              mapped.salesReturnManualNo || original.salesReturnManualNo || "",
          },
          activeFirms,
          multiFirmEnabled,
        );
        return isTx
          ? { ...txOrReturn, originalReturn: mergedReturn }
          : mergedReturn;
      }
    } catch (err) {
      console.warn("Could not fetch latest sales return:", err);
    }
    const hydratedOrig = await hydrateRecordFirmDetails(
      original,
      activeFirms,
      multiFirmEnabled,
    );
    return isTx
      ? { ...txOrReturn, originalReturn: hydratedOrig }
      : hydratedOrig;
  };

  // Print Sales Return — loads the latest return from the API (GET /returns/:id) so the print matches server data
  const handlePrintReturn = async (
    txOrReturn: UnifiedTransactionRecord | SalesReturn,
  ) => {
    setActiveMenuId(null);
    if (isPrinting) return;
    setIsPrinting(true);
    try {
      const source = await resolveLatestSalesReturnSource(txOrReturn);
      await printBusinessDocument(buildSalesReturnDocumentOptions(source));
    } catch (err) {
      console.error("Failed to print sales return:", err);
      toast.error("Failed to print sales return. Please try again.");
    } finally {
      setIsPrinting(false);
    }
  };

  // Download Sales Return — loads the latest return from the API (GET /returns/:id) so the PDF matches server data
  const handleDownloadReturn = async (
    txOrReturn: UnifiedTransactionRecord | SalesReturn,
  ) => {
    setActiveMenuId(null);
    if (isDownloading) return;
    setIsDownloading(true);
    const docNo =
      "refNo" in txOrReturn ? txOrReturn.refNo : txOrReturn.returnNo;
    const filename = `SalesReturn_${(docNo || "return").replace(/[^a-zA-Z0-9_-]/g, "_")}.pdf`;
    try {
      const source = await resolveLatestSalesReturnSource(txOrReturn);
      await downloadBusinessDocument(
        buildSalesReturnDocumentOptions(source),
        filename,
      );
      toast.success(`Downloaded ${filename}`);
    } catch (err) {
      console.error("Failed to download sales return:", err);
      toast.error("Failed to download sales return PDF. Please try again.");
    } finally {
      setIsDownloading(false);
    }
  };

  // Share Handlers (Email, WhatsApp)
  const handleShareEmail = (tx: UnifiedTransactionRecord) => {
    setActiveShareDropdownId(null);
    setShareDropdownPos(null);
    const customer = customers.find(
      (c) => c.name.toLowerCase() === tx.partyName.toLowerCase(),
    );
    const email = customer?.email || "";
    const subject = encodeURIComponent(`Sales Return ${tx.refNo} from YAA CRM`);
    const body = encodeURIComponent(
      `Dear ${tx.partyName},\n\n` +
        `Here are the details of your Sales Return Voucher:\n\n` +
        `Reference No: ${tx.refNo}\n` +
        `Date: ${isoToDdmmyyyy(tx.date)}\n` +
        `Transaction Type: ${tx.type}\n` +
        `Total Return Amount: ₹${Number(tx.total || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}\n` +
        `Refunded / Adjusted: ₹${Number(tx.receivedPaid || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}\n` +
        `Balance Amount: ₹${Number(tx.balance || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}\n\n` +
        `Thank you,\nYAA Sales & Accounts Team`,
    );
    window.open(`mailto:${email}?subject=${subject}&body=${body}`, "_blank");
    toast.success(`Opening email for Sales Return ${tx.refNo}`);
  };

  const handleShareWhatsApp = (tx: UnifiedTransactionRecord) => {
    setActiveShareDropdownId(null);
    setShareDropdownPos(null);
    const customer = customers.find(
      (c) => c.name.toLowerCase() === tx.partyName.toLowerCase(),
    );
    const cleanPhone = (customer?.phone || "").replace(/\D/g, "");
    const text = encodeURIComponent(
      `*SALES RETURN ACKNOWLEDGEMENT*\n` +
        `--------------------------------\n` +
        `*Ref / Return #:* ${tx.refNo}\n` +
        `*Customer Name:* ${tx.partyName}\n` +
        `*Date:* ${isoToDdmmyyyy(tx.date)}\n` +
        `*Transaction Type:* ${tx.type}\n` +
        `*Return Amount:* ₹${Number(tx.total || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}\n` +
        `*Refunded Amount:* ₹${Number(tx.receivedPaid || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}\n` +
        `*Balance:* ₹${Number(tx.balance || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}\n\n` +
        `Thank you for choosing YAA CRM!`,
    );
    const waUrl = cleanPhone
      ? `https://wa.me/${cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone}?text=${text}`
      : `https://wa.me/?text=${text}`;
    window.open(waUrl, "_blank");
    toast.success(`Opening WhatsApp for Sales Return ${tx.refNo}`);
  };

  // Delete / Void Return via Backend API with confirmation modal
  const handleOpenDeleteModal = (tx: UnifiedTransactionRecord) => {
    setActiveMenuId(null);
    setDropdownPos(null);
    if (!tx.originalReturn) {
      toast.info(`Transaction #${tx.refNo} cannot be deleted from here.`);
      return;
    }
    setDeleteTargetTx(tx);
    setDeleteTxError(null);
    setIsDeleteModalOpen(true);
  };

  const handleConfirmDeleteTx = () =>
    deleteGuard.runOnce(async () => {
      if (!deleteTargetTx || !deleteTargetTx.originalReturn) return;
      setIsDeletingTx(true);
      setDeleteTxError(null);
      try {
        if (UUID_REGEX.test(deleteTargetTx.originalReturn.id)) {
          await commerceSalesReturnApi.deleteSalesReturn(
            deleteTargetTx.originalReturn.id,
          );
        }
        dispatch(
          baseApi.util.invalidateTags([
            { type: "SalesReturn", id: deleteTargetTx.originalReturn.id },
            { type: "SalesReturn", id: "LIST" },
            { type: "Stock", id: "LIST" },
            "Dashboard",
          ]),
        );
        deleteStoreSalesReturn(deleteTargetTx.originalReturn.id);
        toast.success(
          `Sales Return #${deleteTargetTx.refNo} deleted successfully.`,
        );
        setIsDeleteModalOpen(false);
        setDeleteTargetTx(null);
        fetchSalesReturns();
      } catch (err: any) {
        console.error("Failed to delete sales return:", err);
        const msg = getApiErrorMessage(
          err,
          "We could not delete the sales return. Please try again.",
        );
        setDeleteTxError(msg);
        toast.error(msg);
      } finally {
        setIsDeletingTx(false);
      }
    });

  // Duplicate Transaction / Return
  const handleDuplicate = (tx: UnifiedTransactionRecord) => {
    setActiveMenuId(null);
    setEditingReturn(null);
    setSelectedInvoiceId(tx.originalReturn?.saleId || "");
    setSelectedCustomerId(tx.originalReturn?.customerId || "");
    setPartyName(tx.partyName);
    setReturnDate(new Date().toISOString().split("T")[0]);
    setRefNo("");
    setSalesReturnManualNo("");
    setReturnItems(tx.originalReturn?.items || []);
    setRefundMethod(tx.originalReturn?.refundMethod || "Store Credit");
    setRefundStatus("Refunded");
    setReturnStatus("Approved");
    setGeneralNotes(`Duplicate of #${tx.refNo}`);
    retFE.reset();
    setIsCreateModalOpen(true);
    toast.info(`Configuring duplicate Sales Return from #${tx.refNo}`);
  };

  return (
    <div className="space-y-5 pb-16 font-sans">
      {/* 1. Top Header Card */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-[220px] flex-1">
          <div className="w-8 h-8 rounded-lg bg-[#33077C]/10 text-[#33077C] flex items-center justify-center font-bold shrink-0">
            <RotateCcw className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight">
                Sales Return
              </h1>
              <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-purple-50 text-[#33077C] border border-purple-200">
                {serverTotal || (salesReturns || []).length} total
              </span>
              {isFetching && (
                <Loader2 className="w-4 h-4 text-[#33077C] animate-spin" />
              )}
            </div>
            <p className="text-xs sm:text-sm text-slate-500 font-medium mt-1">
              Manage sales returns, stock reversals, and customer refund
              balances.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 w-full sm:w-auto">
          <Button
            variant="secondary"
            size="md"
            icon={<FileSpreadsheet className="w-4 h-4 text-emerald-600" />}
            onClick={handleExportExcel}
            className="hover:border-emerald-500 hover:text-emerald-700 transition-colors"
          >
            Excel Report
          </Button>

          <Button
            variant="primary"
            size="md"
            icon={<Plus className="w-4 h-4 text-white stroke-[2.5]" />}
            onClick={handleOpenCreateModal}
            className="bg-[#33077C] hover:bg-[#280563] text-white shadow-sm hover:shadow transition-all"
          >
            Add Sales Return
          </Button>
        </div>
      </div>

      {/* 2. SEARCH BAR & FILTER ROW */}
      <SearchBar
        value={pendingSearch}
        onChange={(val) => {
          setPendingSearch(val);
        }}
        placeholder="Search customer name, return #, or remarks..."
        onSubmit={() => {
          const trimmed = pendingSearch.trim();
          const isSame =
            appliedSearch === trimmed &&
            selectedPeriod === pendingPeriod &&
            selectedStatusFilter === pendingStatusFilter &&
            selectedFirm === pendingFirm &&
            currentPage === 1;

          setAppliedSearch(trimmed);
          handlePeriodChange(pendingPeriod);
          setSelectedStatusFilter(pendingStatusFilter);
          setSelectedFirm(pendingFirm);
          setCurrentPage(1);

          if (isSame) {
            isFetchingRef.current = false;
            fetchSalesReturns();
          }
        }}
        onReset={() => {
          setPendingSearch("");
          setAppliedSearch("");
          setPendingPeriod("This Month");
          handlePeriodChange("This Month");
          setPendingStatusFilter("All");
          setSelectedStatusFilter("All");
          setPendingFirm("ALL FIRMS");
          setSelectedFirm("ALL FIRMS");
          setCurrentPage(1);

          isFetchingRef.current = false;
          fetchSalesReturns({
            page: 1,
            search: "",
            period: "This Month",
            status: "All",
            firm: "ALL FIRMS",
            from: undefined,
            to: undefined,
          });
        }}
        filterSlot={
          <div className="flex items-center gap-2.5 flex-wrap">
            <FilterDropdown
              placeholder="Period : This Month"
              value={pendingPeriod}
              options={PERIOD_FILTER_OPTIONS}
              onChange={(val) => {
                setPendingPeriod(val);
              }}
            />
            <FilterDropdown
              placeholder="Status : All"
              value={pendingStatusFilter}
              options={STATUS_FILTER_OPTIONS}
              onChange={(val) => {
                setPendingStatusFilter(val);
              }}
            />
          </div>
        }
        rightSlot={
          <div className="flex items-center gap-3 pr-1 flex-wrap sm:flex-nowrap">
            <span className="text-xs font-semibold text-slate-500 shrink-0">
              Total Returns :{" "}
              <span className="text-[#33077C] font-bold">
                {serverTotal || filteredTransactions.length}
              </span>
            </span>
          </div>
        }
      />

      {/* 3. Main Data Table / Empty State */}
      <div
        className={`bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden transition-opacity duration-200 ${isFetching ? "opacity-75" : "opacity-100"}`}
      >
        {isInitialLoading && filteredTransactions.length === 0 ? (
          <div className="py-20 px-4 flex flex-col items-center justify-center text-center space-y-3">
            <Loader2 className="w-10 h-10 text-[#33077C] animate-spin" />
            <h3 className="text-base font-bold text-slate-800">
              Loading Sales Returns...
            </h3>
            <p className="text-xs text-slate-400">
              Fetching records from Commerce API
            </p>
          </div>
        ) : filteredTransactions.length === 0 ? (
          /* Empty State */
          <div className="py-20 px-4 flex flex-col items-center justify-center text-center space-y-4">
            <div className="w-20 h-20 rounded-3xl bg-slate-100 flex items-center justify-center text-slate-400 shadow-xs">
              <FileText className="w-10 h-10 stroke-[1.5]" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-800">
                No sales returns available.
              </h3>
              <p className="text-xs sm:text-sm text-slate-400 font-medium mt-0.5">
                Please try again after making relevant changes or recording a
                return.
              </p>
            </div>
            <button
              type="button"
              onClick={handleOpenCreateModal}
              className="h-10 px-5 rounded-xl bg-[#33077C] hover:bg-[#4309A2] text-white text-xs sm:text-sm font-bold shadow-md shadow-[#33077C]/20 hover:shadow-lg transition-all active:scale-[0.98] cursor-pointer flex items-center gap-2"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>Add Sales Return</span>
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-[13px] border-collapse min-w-[900px]">
              {/* Royal Purple Header with Standard Icons */}
              <CommonTableHead
                columns={[
                  {
                    label: "SALES RETURN ID",
                    align: "center",
                    minWidth: "140px",
                  },
                  {
                    label: "SALES RETURN NO.",
                    align: "center",
                    minWidth: "130px",
                  },
                  { label: "CUSTOMER NAME", align: "left", minWidth: "160px" },
                  { label: "DATE", align: "left", minWidth: "110px" },
                  {
                    label: "CATEGORY / ITEM",
                    align: "left",
                    minWidth: "140px",
                  },
                  { label: "TYPE", align: "left", minWidth: "100px" },
                  { label: "TOTAL", align: "right", minWidth: "110px" },
                  { label: "REFUNDED/PAID", align: "right", minWidth: "120px" },
                  { label: "BALANCE", align: "right", minWidth: "110px" },
                  { label: "STATUS", align: "center", minWidth: "110px" },
                  { label: "ACTION", align: "center", minWidth: "100px" },
                ]}
              />

              {/* Table Body */}
              <tbody className="divide-y divide-slate-200 text-slate-800 font-sans">
                {paginatedTransactions.map((row, idx) => {
                  const isActionOpen = activeMenuId === row.id;
                  const rowCustomerId =
                    row.originalReturn?.customerId ||
                    row.originalSale?.customerId ||
                    "";
                  const resolvedCustomerCode =
                    customers.find(
                      (c) =>
                        (rowCustomerId && c.id === rowCustomerId) ||
                        (c.name &&
                          row.partyName &&
                          c.name.trim().toLowerCase() ===
                            row.partyName.trim().toLowerCase()),
                    )?.customerCode ||
                    (rowCustomerId &&
                    !rowCustomerId.startsWith("cust_") &&
                    rowCustomerId.length > 5
                      ? rowCustomerId.slice(0, 8).toUpperCase()
                      : "");

                  const resolvedPhone =
                    row.originalSale?.customerPhone ||
                    customers.find(
                      (c) =>
                        (rowCustomerId && c.id === rowCustomerId) ||
                        (c.name &&
                          row.partyName &&
                          c.name.trim().toLowerCase() ===
                            row.partyName.trim().toLowerCase()),
                    )?.phone ||
                    "";

                  return (
                    <tr
                      key={row.id || idx}
                      className="hover:bg-purple-50/30 transition-colors border-b border-slate-200 group"
                    >
                      {/* REF NO. */}
                      <td className="py-3.5 px-3 text-center text-slate-800 font-bold border-r border-slate-200 whitespace-nowrap align-middle">
                        {row.refNo || "-"}
                      </td>

                      {/* MANUAL SALES RETURN NO. */}
                      <td className="py-3.5 px-3 text-center text-slate-700 font-semibold border-r border-slate-200 whitespace-nowrap align-middle">
                        {row.originalReturn?.salesReturnManualNo || "—"}
                      </td>

                      {/* PARTY NAME */}
                      <td className="py-3.5 px-4 font-bold text-slate-900 border-r border-slate-200 whitespace-nowrap align-middle">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-slate-900">
                            {row.partyName}
                          </span>
                          {resolvedCustomerCode && (
                            <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-purple-50 text-[#33077C] border border-purple-200/80">
                              {resolvedCustomerCode}
                            </span>
                          )}
                        </div>
                        {resolvedPhone && (
                          <div>
                            <span className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded-md bg-slate-100 text-slate-800 text-[11px] font-semibold font-mono tracking-tight">
                              <Phone className="w-3 h-3 text-[#33077C] shrink-0" />
                              {resolvedPhone}
                            </span>
                          </div>
                        )}
                      </td>

                      {/* DATE */}
                      <td className="py-3.5 px-3.5 text-slate-700 font-semibold border-r border-slate-200 whitespace-nowrap align-middle">
                        {isoToDdmmyyyy(row.date)}
                      </td>

                      {/* CATEGORY NAME */}
                      <td className="py-3.5 px-3.5 text-slate-500 font-medium border-r border-slate-200 whitespace-nowrap align-middle">
                        {row.categoryName || "-"}
                      </td>

                      {/* TYPE */}
                      <td className="py-3.5 px-3.5 font-semibold text-slate-700 border-r border-slate-200 whitespace-nowrap align-middle">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-bold ${"bg-purple-50 text-[#33077C] border border-purple-200"}`}
                        >
                          {row.type}
                        </span>
                      </td>

                      {/* TOTAL */}
                      <td className="py-3.5 px-3.5 text-right font-black text-slate-900 border-r border-slate-200 whitespace-nowrap align-middle">
                        ₹{" "}
                        {Number(row.total || 0).toLocaleString("en-IN", {
                          minimumFractionDigits: 2,
                        })}
                      </td>

                      {/* RECEIVED/PAID */}
                      <td className="py-3.5 px-3.5 text-right font-semibold text-slate-600 border-r border-slate-200 whitespace-nowrap align-middle">
                        ₹{" "}
                        {Number(row.receivedPaid || 0).toLocaleString("en-IN", {
                          minimumFractionDigits: 2,
                        })}
                      </td>

                      {/* BALANCE */}
                      <td className="py-3.5 px-3.5 text-right font-black text-slate-900 border-r border-slate-200 whitespace-nowrap align-middle">
                        ₹{" "}
                        {Number(row.balance || 0).toLocaleString("en-IN", {
                          minimumFractionDigits: 2,
                        })}
                      </td>

                      {/* STATUS */}
                      <td className="py-3.5 px-3 text-center border-r border-slate-200 whitespace-nowrap align-middle">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-full text-[11px] font-bold ${
                            row.status === "Approved" ||
                            row.status === "Refunded" ||
                            row.status === "Received" ||
                            row.status === "Completed" ||
                            row.status === "Confirmed"
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                              : row.status === "Rejected" ||
                                  row.status === "Cancelled"
                                ? "bg-rose-50 text-rose-700 border border-rose-200"
                                : "bg-amber-50 text-amber-700 border border-amber-200"
                          }`}
                        >
                          {row.status || "Approved"}
                        </span>
                      </td>

                      {/* SHARE / ACTIONS */}
                      <td className="py-3.5 px-4 text-center whitespace-nowrap align-middle min-w-[130px] w-36">
                        <div className="flex items-center justify-center gap-1.5">
                          {/* 1. Share Dropdown Button */}
                          <UniversalShareDropdown
                            id={row.id}
                            activeShareId={activeShareDropdownId}
                            setActiveShareId={setActiveShareDropdownId}
                            sharePos={shareDropdownPos}
                            setSharePos={setShareDropdownPos}
                            getShareData={() => formatSalesReturnShare(row)}
                            title="Share Sales Return"
                          />

                          {/* 2. 3-Dots Floating Menu */}
                          <SaleActionDropdown
                            items={[
                              {
                                label: "View/Edit",
                                variant: "edit",
                                hidden: !row.originalReturn,
                                onClick: () => handleOpenEdit(row),
                              },

                              {
                                label: "Duplicate",
                                variant: "duplicate",
                                hidden: !row.originalReturn,
                                onClick: () => handleDuplicate(row),
                              },
                              {
                                label: "Print Return",
                                variant: "print",
                                onClick: () => handlePrintReturn(row),
                              },
                              {
                                label: "Download Return",
                                variant: "download",
                                onClick: () => handleDownloadReturn(row),
                              },
                              {
                                label: "View History",
                                variant: "view",
                                onClick: () => handleOpenHistory(row),
                              },
                              {
                                label: "Void / Delete",
                                variant: "delete",
                                onClick: () => handleOpenDeleteModal(row),
                              },
                            ]}
                          />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* 4. Bottom Summary Bar */}
        <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between text-xs sm:text-sm font-bold text-slate-700 gap-2">
          <div>
            Total Amount:{" "}
            <span className="text-[#33077C] font-black">
              ₹
              {Number(
                (apiSummary ? apiSummary.totalAmount : ledgerTotals.totalSum) ||
                  0,
              ).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
            </span>
          </div>
          <div>
            Balance:{" "}
            <span className="text-slate-900 font-black">
              ₹
              {Number(
                (apiSummary
                  ? apiSummary.balanceAmount
                  : ledgerTotals.balanceSum) || 0,
              ).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
            </span>
          </div>
        </div>
      </div>

      {/* 5. Pagination */}
      {filteredTransactions.length > 0 && (
        <Pagination
          total={filteredTransactions.length}
          currentPage={safePage}
          pageSize={pageSize}
          pageSizeOptions={[5, 10, 20, 50]}
          onPageChange={(newPage) => setCurrentPage(newPage)}
          onPageSizeChange={(newSize) => {
            setPageSize(newSize);
            setCurrentPage(1);
          }}
        />
      )}

      {/* ========================================================================= */}
      {/* 6. CREATE SALE RETURN MODAL                               */}
      {/* ========================================================================= */}
      {isCreateModalOpen && (
        <Modal
          isOpen={isCreateModalOpen}
          onClose={() => setIsCreateModalOpen(false)}
          title={
            editingReturn
              ? `Edit Sale Return: ${editingReturn.returnNo}`
              : "Create Sale Return"
          }
          subtitle={
            editingReturn ? (
              "Modify return details and returned quantities"
            ) : (
              <span className="flex items-center gap-1.5 flex-wrap">
                <span>
                  Process product return, calculate refund amount, and update
                  inventory
                </span>
                <span className="px-2 py-0.5 text-xs font-semibold rounded-full bg-purple-50 text-purple-700 border border-purple-200">
                  {computedPreviewNo}
                </span>
                <span className="text-slate-400 text-[11px]">
                  (Preview only. Final number assigned on save.)
                </span>
              </span>
            )
          }
          maxWidth="4xl"
          headerGradient={true}
          showBackIcon={true}
          hideCloseButton={true}
          headerRightSlot={
            <button
              type="button"
              onClick={() => {
                setIsCreateModalOpen(false);
                setEditingReturn(null);
                navigate('/settings?tab=transaction');
              }}
              className="p-1.5 rounded-xl text-white/80 hover:text-white hover:bg-white/20 transition-all cursor-pointer flex items-center justify-center shrink-0 active:scale-95"
              title="Transaction Settings"
            >
              <Settings className="w-5 h-5 stroke-[2]" />
            </button>
          }
        >
          {/* Saved draft: resume prompt + autosave status */}
          {!editingReturn &&
            (billDraft.pendingDraft || billDraft.status !== "idle") && (
              <div className="flex flex-col gap-3">
                {billDraft.pendingDraft && (
                  <ResumeDraftBanner
                    draft={billDraft.pendingDraft}
                    documentLabel={DRAFT_MODULES.salesReturn.label}
                    busy={isResumingDraft}
                    onResume={handleResumeDraft}
                    onDiscard={billDraft.discardPending}
                  />
                )}
                <div className="flex justify-end">
                  <DraftSyncIndicator
                    status={billDraft.status}
                    lastSavedAt={billDraft.lastSavedAt}
                    totals={billDraft.totals}
                    error={billDraft.error}
                  />
                </div>
              </div>
            )}

          <form
            noValidate
            onSubmit={handleSubmitCreateReturn}
            className="p-4 sm:p-6 space-y-5"
          >
            {/* Row 1 & Row 2: Original Invoice, Customer Name, Firm, Return Date, Sales Return No., Return No */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-1">
              <div>
                <FormLabel required>Original Invoice</FormLabel>
                <select
                  value={selectedInvoiceId}
                  data-field="invoice"
                  onChange={(e) => handleInvoiceChange(e.target.value)}
                  className={FORM_SELECT_CLS}
                >
                  <option value="">Select original invoice</option>
                  {sales.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.invoiceNo} - {s.customerName} (₹{s.grandTotal})
                    </option>
                  ))}
                </select>
                <FormError message={retFE.errors.invoice} />
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5 min-h-[20px]">
                  <FormLabel required className="mb-0 leading-5 whitespace-nowrap min-w-0 truncate">
                    Customer Name
                  </FormLabel>
                  {(() => {
                    const matchedCust = customers.find(
                      (c) =>
                        (selectedCustomerId && c.id === selectedCustomerId) ||
                        (partyName &&
                          c.name.trim().toLowerCase() ===
                            partyName.trim().toLowerCase()),
                    );
                    const bal = extractCustomerOutstanding(matchedCust);
                    return (
                      <PartyBalanceBadge
                        label="Customer Balance"
                        balance={bal}
                        customerId={selectedCustomerId || matchedCust?.id}
                      />
                    );
                  })()}
                </div>
                <input
                  type="text"
                  required
                  placeholder="Customer Name"
                  value={partyName}
                  data-field="customer"
                  onChange={(e) => {
                    setPartyName(e.target.value);
                    retFE.clearError("customer");
                  }}
                  className={FORM_INPUT_CLS}
                />
                <FormError message={retFE.errors.customer} />
              </div>

              {multiFirmEnabled && (
                <div>
                  <FirmSelectField
                    label="Firm"
                    size="lg"
                    value={formFirmId}
                    firmName={formFirmName}
                    onChange={(firmId, firm) => {
                      setFormFirmId(firmId);
                      setFormFirmName(firm?.name || "");
                    }}
                  />
                </div>
              )}

              <div>
                <FormLabel required>Return Date</FormLabel>
                <DateInput
                  value={returnDate}
                  onChange={(v) =>
                    ((e) => {
                      setReturnDate(e.target.value);
                      retFE.clearError("returnDate");
                    })({ target: { value: v } } as any)
                  }
                  data-field="returnDate"
                />
                <FormError message={retFE.errors.returnDate} />
              </div>

              <div>
                <FormLabel>Sales Return No.</FormLabel>
                <input
                  type="text"
                  value={
                    editingReturn
                      ? refNo || editingReturn.returnNo
                      : computedPreviewNo
                  }
                  readOnly
                  placeholder="Auto-generated on save"
                  className="w-full h-11 px-4 bg-purple-50/70 border border-purple-200/90 rounded-xl text-xs sm:text-[13px] font-extrabold text-[#33077C] font-mono outline-none cursor-default"
                />
              </div>

              <div>
                <FormLabel>Return No</FormLabel>
                <ManualDocNumberInput
                  moduleKey="sales_return"
                  firmId={multiFirmEnabled ? formFirmId : undefined}
                  value={salesReturnManualNo}
                  onChange={(val) => setSalesReturnManualNo(val)}
                  placeholder="Enter Return No"
                  size="md"
                  className="w-full"
                />
              </div>
            </div>

            {/* Row 2: Items Return Table */}
            <div className="border border-slate-200 rounded-2xl overflow-hidden shadow-2xs">
              <div className="p-3 bg-slate-50 border-b border-slate-200 font-bold text-xs text-slate-700 uppercase flex items-center justify-between">
                <span>Return Items Selection</span>
                <span className="text-[11px] font-semibold text-slate-500 lowercase">
                  (Stock is automatically restored when
                  Approved/Received/Refunded)
                </span>
              </div>
              <div className="overflow-x-auto max-h-60">
                <table className="w-full min-w-[640px] text-left text-xs">
                  <thead className="bg-[#33077C] text-white font-bold uppercase text-[11px] tracking-wider">
                    <tr>
                      <th className="p-2.5 text-white">Item Name</th>
                      <th className="p-2.5 text-center text-white">Batch No</th>
                      <th className="p-2.5 text-center text-white">Sold Qty</th>
                      <th className="p-2.5 text-center text-white">
                        Return Qty
                      </th>
                      <th className="p-2.5 text-right text-white">
                        Unit Price
                      </th>
                      <th className="p-2.5 text-white">Reason</th>
                      <th className="p-2.5 text-right text-white">
                        Refund Amount
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {returnItems.length === 0 ? (
                      <tr>
                        <td
                          colSpan={7}
                          className="p-6 text-center text-slate-400"
                        >
                          {selectedInvoiceId
                            ? "No products found in this invoice."
                            : "Select an original invoice above to populate sold line items."}
                        </td>
                      </tr>
                    ) : (
                      returnItems.map((item, idx) => (
                        <tr key={item.id || idx}>
                          <td className="p-2.5 font-bold text-slate-800">
                            {item.productName}
                          </td>
                          <td className="p-2.5 text-center">
                            <input
                              type="text"
                              value={item.batch || ""}
                              onChange={(e) => {
                                const val = e.target.value;
                                const updated = [...returnItems];
                                updated[idx] = { ...updated[idx], batch: val };
                                setReturnItems(updated);
                              }}
                              placeholder="Batch No"
                              className="w-24 h-8 px-2 text-center bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono font-semibold text-[#33077C] outline-none focus:border-[#4309A2] focus:bg-white"
                            />
                          </td>
                          <td className="p-2.5 text-center text-slate-500">
                            {item.soldQuantity}
                          </td>
                          <td className="p-2.5 text-center">
                            <input
                              type="number"
                              min="0"
                              max={item.soldQuantity || 9999}
                              value={
                                item.returnQuantity === 0
                                  ? ""
                                  : item.returnQuantity || ""
                              }
                              placeholder="0"
                              data-field={`items.${idx}.returnQuantity`}
                              onKeyDown={handleNonNegativeKeyDown}
                              onChange={(e) => {
                                retFE.clearError(`items.${idx}.returnQuantity`);
                                retFE.clearError("items");
                                const parsed = parseNumericValue(
                                  e.target.value,
                                  0,
                                );
                                const qty =
                                  parsed !== null ? Math.max(0, parsed) : 0;
                                const updated = [...returnItems];
                                updated[idx] = {
                                  ...updated[idx],
                                  returnQuantity: qty,
                                  returnAmount: qty * item.unitPrice,
                                };
                                setReturnItems(updated);
                              }}
                              className="w-16 h-8 px-2 text-center bg-white border border-slate-200 rounded-lg font-bold outline-none focus:border-[#4309A2]"
                            />
                            <FormError
                              message={
                                retFE.errors[`items.${idx}.returnQuantity`]
                              }
                              className="justify-center max-w-[11rem] mx-auto text-left"
                            />
                          </td>
                          <td className="p-2.5 text-right font-medium">
                            ₹{item.unitPrice}
                          </td>
                          <td className="p-2.5">
                            <select
                              value={item.reason}
                              onChange={(e) => {
                                const updated = [...returnItems];
                                updated[idx] = {
                                  ...updated[idx],
                                  reason: e.target.value as ReturnReason,
                                };
                                setReturnItems(updated);
                              }}
                              className="h-8 px-2 bg-white border border-slate-200 rounded-lg text-xs outline-none"
                            >
                              {RETURN_REASONS.map((r) => (
                                <option key={r} value={r}>
                                  {r}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="p-2.5 text-right font-bold text-[#33077C]">
                            ₹
                            {item.returnAmount.toLocaleString("en-IN", {
                              minimumFractionDigits: 2,
                            })}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
              <FormError message={retFE.errors.items} className="px-3 pb-2" />
            </div>

            {/* Row 3: Refund Method, Refund Status */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              <div>
                <FormLabel>Refund Method</FormLabel>
                <select
                  value={refundMethod}
                  onChange={(e) => setRefundMethod(e.target.value as any)}
                  className={FORM_SELECT_CLS}
                >
                  <option value="Store Credit">
                    Store Credit (Customer Ledger)
                  </option>
                  <option value="Cash">Cash</option>
                  <option value="UPI">UPI</option>
                  <option value="Bank Transfer">Bank Transfer</option>
                </select>
              </div>

              <div>
                <FormLabel>Refund Status</FormLabel>
                <select
                  value={refundStatus}
                  onChange={(e) => setRefundStatus(e.target.value as any)}
                  className={FORM_SELECT_CLS}
                >
                  <option value="Refunded">Refunded (Settled)</option>
                  <option value="Pending">Pending</option>
                  <option value="Store Credit">Store Credit</option>
                  <option value="Cancelled">Cancelled</option>
                </select>
              </div>
            </div>

            {/* Row 4: Remarks */}
            <div className="pt-1">
              <FormLabel>Remarks / Notes</FormLabel>
              <textarea
                rows={2}
                value={generalNotes}
                onChange={(e) => setGeneralNotes(e.target.value)}
                placeholder="Reason for return, condition of packaging, inspection notes..."
                className={FORM_TEXTAREA_CLS}
              />
            </div>

            {/* Actions */}
            <div className="pt-3 border-t border-slate-100 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setIsCreateModalOpen(false)}
                disabled={isSaving}
                className="h-10 px-4 rounded-xl border border-slate-200 hover:border-slate-300 text-xs sm:text-[13px] font-bold text-slate-600 hover:bg-slate-50 transition-all flex items-center gap-2"
              >
                <X className="w-4 h-4 text-slate-500" />
                <span>Cancel</span>
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="h-10 px-6 rounded-xl bg-[#33077C] hover:bg-[#4309A2] text-white text-xs sm:text-[13px] font-bold shadow-md hover:shadow-lg transition-all active:scale-[0.98] cursor-pointer flex items-center gap-2"
              >
                {isSaving ? (
                  <Loader2 className="w-4 h-4 animate-spin text-white" />
                ) : (
                  <Check className="w-4 h-4 stroke-[2.5]" />
                )}
                <span>
                  {isSaving
                    ? "Saving..."
                    : editingReturn
                      ? "Update Sales Return"
                      : "Save Sales Return"}
                </span>
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* 7. View Details / Print Modal */}
      {isViewModalOpen && selectedReturn && (
        <Modal
          isOpen={isViewModalOpen}
          onClose={() => setIsViewModalOpen(false)}
          title={`Sales Return #${selectedReturn.returnNo}`}
          subtitle={`Issued to ${selectedReturn.customerName} on ${isoToDdmmyyyy(selectedReturn.returnDate)}`}
          maxWidth="3xl"
          headerGradient={true}
          showBackIcon={true}
          hideCloseButton={true}
        >
          <div className="p-6 sm:p-8 space-y-6 bg-white text-slate-800 font-sans">
            <div className="flex justify-between items-start border-b border-slate-200 pb-6">
              {(() => {
                const previewProfile = resolveRecordFirmDocument(
                  selectedReturn,
                  activeFirms,
                  companyProfile,
                  multiFirmEnabled,
                ).profile;
                return (
                  <div>
                    <h2 className="text-2xl font-black text-[#33077C]">
                      {previewProfile.companyName}
                    </h2>
                    <p className="text-xs text-slate-500 mt-1">
                      {previewProfile.companyAddress}
                    </p>
                    <p className="text-xs text-slate-500">
                      GSTIN: {previewProfile.companyGstin} | Phone:{" "}
                      {previewProfile.companyPhone}
                    </p>
                  </div>
                );
              })()}
              <div className="text-right">
                <span className="inline-block px-3 py-1 rounded-lg bg-rose-100 text-rose-700 font-black text-xs uppercase tracking-wider mb-2">
                  SALES RETURN
                </span>
                <p className="text-sm font-bold text-slate-900">
                  {selectedReturn.returnNo}
                </p>
                {selectedReturn.salesReturnManualNo && (
                  <p className="text-xs font-semibold text-slate-600">
                    Sales Return No: {selectedReturn.salesReturnManualNo}
                  </p>
                )}
                <p className="text-xs text-slate-500">
                  Date: {isoToDdmmyyyy(selectedReturn.returnDate)}
                </p>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <p className="text-[11px] font-bold text-slate-400 uppercase">
                  Customer Details:
                </p>
                <p className="text-sm font-bold text-slate-900 mt-0.5">
                  {selectedReturn.customerName}
                </p>
                {selectedReturn.customerCompany && (
                  <p className="text-slate-500">
                    {selectedReturn.customerCompany}
                  </p>
                )}
              </div>
              <div>
                <p className="text-[11px] font-bold text-slate-400 uppercase">
                  Return Information:
                </p>
                <p>
                  <strong className="text-slate-700">Original Invoice:</strong>{" "}
                  {selectedReturn.invoiceNo || "Manual Return"}
                </p>
                <p>
                  <strong className="text-slate-700">Return Status:</strong>{" "}
                  {selectedReturn.returnStatus}
                </p>
                <p>
                  <strong className="text-slate-700">Refund Method:</strong>{" "}
                  {selectedReturn.refundMethod}
                </p>
              </div>
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full min-w-[560px] text-xs text-left">
                <thead className="bg-[#33077C] text-white font-bold uppercase text-[11px] tracking-wider">
                  <tr>
                    <th className="p-2.5 text-white">#</th>
                    <th className="p-2.5 text-white">Returned Item</th>
                    <th className="p-2.5 text-center text-white">Batch No</th>
                    <th className="p-2.5 text-center text-white">Return Qty</th>
                    <th className="p-2.5 text-right text-white">Price</th>
                    <th className="p-2.5 text-white">Reason</th>
                    <th className="p-2.5 text-right text-white">Total (₹)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(selectedReturn.items || []).map((it, i) => (
                    <tr key={i}>
                      <td className="p-2.5 text-slate-400">{i + 1}</td>
                      <td className="p-2.5 font-bold text-slate-800">
                        {it.productName}
                      </td>
                      <td className="p-2.5 text-center font-mono font-bold text-[#33077C]">
                        {it.batch || "—"}
                      </td>
                      <td className="p-2.5 text-center">{it.returnQuantity}</td>
                      <td className="p-2.5 text-right">
                        ₹{Number(it.unitPrice || 0).toLocaleString("en-IN")}
                      </td>
                      <td className="p-2.5 text-slate-600">{it.reason}</td>
                      <td className="p-2.5 text-right font-bold text-[#33077C]">
                        ₹
                        {Number(
                          it.returnAmount ||
                            it.returnQuantity * it.unitPrice ||
                            0,
                        ).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex justify-end pt-2">
              <div className="w-full sm:w-64 space-y-1.5 text-xs text-slate-600">
                <div className="flex justify-between text-sm font-black text-rose-700 pt-2 border-t border-slate-200">
                  <span>Total Refund:</span>
                  <span>
                    ₹
                    {Number(selectedReturn.returnAmount || 0).toLocaleString(
                      "en-IN",
                      { minimumFractionDigits: 2 },
                    )}
                  </span>
                </div>
              </div>
            </div>

            <div className="pt-4 flex flex-col-reverse sm:flex-row sm:flex-wrap justify-end items-stretch sm:items-center gap-2.5 sm:gap-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setIsViewModalOpen(false)}
                className="h-10 px-4 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 whitespace-nowrap justify-center"
              >
                Close
              </button>
              <button
                type="button"
                disabled={isPrinting}
                onClick={() => {
                  if (selectedReturn) {
                    handlePrintReturn(selectedReturn);
                  }
                }}
                className="h-10 px-5 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold flex items-center gap-2 shadow-md transition disabled:opacity-50 whitespace-nowrap justify-center"
              >
                {isPrinting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Printer className="w-4 h-4" />
                )}
                <span>{isPrinting ? "Printing..." : "Print Return"}</span>
              </button>
              <button
                type="button"
                disabled={isDownloading}
                onClick={() => {
                  if (selectedReturn) {
                    handleDownloadReturn(selectedReturn);
                  }
                }}
                className="h-10 px-5 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-bold flex items-center gap-2 shadow-md transition disabled:opacity-50 whitespace-nowrap justify-center"
              >
                {isDownloading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Download className="w-4 h-4" />
                )}
                <span>
                  {isDownloading ? "Generating..." : "Download Return"}
                </span>
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* 8. History Audit Modal */}
      {historyTx && (
        <Modal
          isOpen={!!historyTx}
          onClose={() => setHistoryTx(null)}
          title={`Audit History - Ref #${historyTx.refNo}`}
          subtitle={`Timeline and lifecycle events for ${historyTx.partyName}`}
          maxWidth="2xl"
          headerGradient={true}
          showBackIcon={true}
          hideCloseButton={true}
          onBack={() => setHistoryTx(null)}
        >
          <HistoryTimelineView
            eyebrow={historyTx.type}
            title={`Ref #${historyTx.refNo}`}
            subtitle={historyTx.partyName}
            amount={{
              label: "Total",
              value: `₹${Number(historyTx.total || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}`,
            }}
            badges={[
              {
                label: historyTx.status || "Active",
                tone:
                  historyTx.status === "Rejected" ||
                  historyTx.status === "Cancelled"
                    ? "danger"
                    : historyTx.status === "Pending" ||
                        historyTx.status === "Requested"
                      ? "warning"
                      : "success",
              },
            ]}
            facts={[
              { label: "Date", value: isoToDdmmyyyy(historyTx.date) },
              {
                label: "Received / Paid",
                value: `₹${Number(historyTx.receivedPaid || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}`,
              },
              {
                label: "Balance",
                value: `₹${Number(historyTx.balance || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}`,
              },
            ]}
            events={[
              {
                title: `Transaction Recorded (${historyTx.type})`,
                at: historyTx.originalReturn?.createdAt || historyTx.date,
                tone: "primary",
                description: `Recorded for ${historyTx.partyName}.`,
                details: [
                  { label: "Date", value: isoToDdmmyyyy(historyTx.date) },
                  {
                    label: "Amount",
                    value: `₹${Number(historyTx.total || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}`,
                  },
                  ...(historyTx.originalReturn?.invoiceNo
                    ? [
                        {
                          label: "Invoice",
                          value: historyTx.originalReturn.invoiceNo,
                        },
                      ]
                    : []),
                ],
              },
              ...(historyTx.originalReturn
                ? [
                    {
                      title: `Return Status: ${historyTx.originalReturn.returnStatus}`,
                      at: historyTx.originalReturn.updatedAt,
                      tone:
                        String(historyTx.originalReturn.returnStatus) ===
                        "Rejected"
                          ? ("danger" as const)
                          : String(historyTx.originalReturn.returnStatus) ===
                              "Pending"
                            ? ("warning" as const)
                            : ("success" as const),
                      description: historyTx.originalReturn.rejectionReason
                        ? `Rejected: ${historyTx.originalReturn.rejectionReason}`
                        : "Returned items are restocked into the inventory ledger on approval.",
                      details: [
                        {
                          label: "Refund",
                          value: `${historyTx.originalReturn.refundStatus} via ${historyTx.originalReturn.refundMethod}`,
                        },
                        {
                          label: "Refund Amount",
                          value: `₹${Number(historyTx.originalReturn.refundAmount || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}`,
                        },
                      ],
                    },
                  ]
                : [
                    {
                      title: `Status: ${historyTx.status || "Active"}`,
                      tone: "success" as const,
                      description: "Commerce backend API synchronized.",
                    },
                  ]),
            ]}
            recordId={historyTx.originalReturn?.id || historyTx.id}
            updatedAt={historyTx.originalReturn?.updatedAt}
            onClose={() => setHistoryTx(null)}
          />
        </Modal>
      )}

      {/* Delete Confirmation Modal */}
      <DeleteConfirmationModal
        variant="centered"
        isOpen={isDeleteModalOpen}
        onClose={() => {
          if (!isDeletingTx) {
            setIsDeleteModalOpen(false);
            setDeleteTargetTx(null);
            setDeleteTxError(null);
          }
        }}
        onConfirm={handleConfirmDeleteTx}
        entityName="Sales Return"
        recordName={
          deleteTargetTx?.refNo ? `#${deleteTargetTx.refNo}` : undefined
        }
        isLoading={isDeletingTx}
        error={deleteTxError}
      />
    </div>
  );
};

export default SalesReturnView;
