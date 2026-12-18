import { fetchAllReportRows, runReport } from "../../../utils/reportData";
import { HistoryTimelineView } from "../../../components/common/HistoryTimelineView";
import { CommonTableHead } from "../../../components/common/CommonTableHead";
import { ManualDocNumberInput } from "../../../components/common/ManualDocNumberInput";
import { CustomerSearchableSelect } from "../../../components/common/paginated-select";
import React, {
  useState,
  useMemo,
  useEffect,
  useRef,
  useCallback,
} from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import {
  Plus,
  Search,
  Calendar,
  CreditCard,
  MoreVertical,
  X,
  Check,
  FileText,
  ChevronDown,
  Pencil,
  Printer,
  Trash2,
  Eye,
  IndianRupee,
  TrendingUp,
  FileSpreadsheet,
  CheckCircle2,
  Forward,
  Camera,
  User,
  RotateCcw,
  Loader2,
  FileCheck2,
  Download,
  Phone,
  Settings,
  Info,
} from "lucide-react";
import {
  useSalesManagementStore,
  SalePaymentIn,
  PaymentInType,
  SalesCustomer,
  SaleTransaction,
} from "../../../store/useSalesManagementStore";
import { Button } from "../../../components/common/Button";
import { Modal } from "../../../components/common/Modal";
import { DeleteConfirmationModal } from "../../../components/common/DeleteConfirmationModal";
import { Pagination } from "../../../components/common/Pagination";
import { SearchBar } from "../../../components/common/SearchBar";
import { FilterDropdown } from "../../../components/common/FilterDropdown";
import { useCompanyDocumentProfile } from "../../../hooks/useCompanyDocumentProfile";
import { useMultiFirmEnabled } from "../../../hooks/useMultiFirmEnabled";
import {
  FirmSelectField,
  useActiveFirms,
  resolveFirmDocumentProfile,
  resolveRecordFirmDocument,
  hydrateRecordFirmDetails,
} from "./FirmSelectField";
import { exportTableToExcel } from "../../../utils/excelExport";
import {
  printTableReport,
  downloadBusinessDocument,
  printBusinessDocument,
  downloadTableReport,
  DocumentPrintOptions,
} from "../../../utils/printUtils";
import {
  UniversalShareDropdown,
  formatPaymentInShare,
} from "../../../utils/shareUtils";
import {
  FormLabel,
  FORM_INPUT_CLS,
  FORM_SELECT_CLS,
  FORM_TEXTAREA_CLS,
  handleNonNegativeKeyDown,
} from "../utils/formUtils";
import { IMAGE_FILE_ACCEPT, validateImageFile } from "../utils/imageUpload";
import { SaleActionDropdown } from "../utils/SaleActionDropdown";
import { toast } from "../../../utils/toast";
import { resolveDocumentNumberPreview } from "../../../utils/documentNumbering";
import {
  isValidIndianPhone,
  normalizeIndianPhoneTo10Digits,
  sanitizePaymentReferenceInput,
  isValidPaymentReference,
  PAYMENT_REFERENCE_ERROR_MESSAGE,
} from "../../../utils/validation";
import {
  checkRequiredText,
  checkPhone,
  checkMoney,
  checkRequiredDate,
  checkDateNotBefore,
  checkPaymentWithinBalance,
  collectErrors,
  useFieldErrors,
  useRevalidateAfterSubmit,
  useSubmitGuard,
  extractApiFieldErrors,
  getApiErrorMessage,
  type FieldErrors,
} from "../../../utils/formValidation";
import { FormError } from "../../../components/common/FormError";
import { useAppDispatch } from "../../../hooks/redux";
import { baseApi } from "../../../api/baseApi";
import {
  commercePaymentInApi,
  mapApiPaymentInToSalePaymentIn,
  mapSalePaymentInToApiPayload,
  UUID_REGEX,
  PaymentInFilterParams,
} from "../../../api/commerce/paymentInApi";
import {
  customerApi,
  mapApiCustomerToSalesCustomer,
} from "../../../api/commerce/customerApi";
import {
  commerceInvoiceApi,
  mapApiInvoiceToSaleTransaction,
} from "../../../api/commerce/invoiceApi";
import { useGetNumberingSettingsQuery } from "../../../api/platform/numberingApi";
import { DateInput } from "../../../components/common/DateInput";
import { PaymentModeSelect } from "../../../components/common/PaymentModeSelect";
import { AddBankAccountModal } from "../../../components/common/AddBankAccountModal";
import {
  buildOrganizationBankOptions,
  resolveBankAccountId,
  resolvePaymentModeDisplayValue,
  useOrganizationBanks,
} from "../../../hooks/useOrganizationBanks";
import { SALES_SPLIT_PAYMENT_METHODS } from "../../../utils/splitPayments";

// Helper for DD/MM/YYYY <-> YYYY-MM-DD
const isoToDdmmyyyy = (iso?: string): string => {
  if (!iso) return "";
  const cleanDate = iso.split("T")[0];
  const parts = cleanDate.split("-");
  if (parts.length === 3) {
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }
  return iso;
};

// Convert number to Indian currency words
function numberToWords(num: number): string {
  if (!num || isNaN(num)) return "Zero Rupees Only";
  const a = [
    "",
    "One",
    "Two",
    "Three",
    "Four",
    "Five",
    "Six",
    "Seven",
    "Eight",
    "Nine",
    "Ten",
    "Eleven",
    "Twelve",
    "Thirteen",
    "Fourteen",
    "Fifteen",
    "Sixteen",
    "Seventeen",
    "Eighteen",
    "Nineteen",
  ];
  const b = [
    "",
    "",
    "Twenty",
    "Thirty",
    "Forty",
    "Fifty",
    "Sixty",
    "Seventy",
    "Eighty",
    "Ninety",
  ];

  const inWords = (n: number): string => {
    if (n === 0) return "";
    if (n < 20) return a[n] + " ";
    if (n < 100)
      return (
        b[Math.floor(n / 10)] + " " + (n % 10 !== 0 ? a[n % 10] + " " : "")
      );
    if (n < 1000)
      return (
        a[Math.floor(n / 100)] +
        " Hundred " +
        (n % 100 !== 0 ? inWords(n % 100) : "")
      );
    if (n < 100000)
      return (
        inWords(Math.floor(n / 1000)) +
        "Thousand " +
        (n % 1000 !== 0 ? inWords(n % 1000) : "")
      );
    if (n < 10000000)
      return (
        inWords(Math.floor(n / 100000)) +
        "Lakh " +
        (n % 100000 !== 0 ? inWords(n % 100000) : "")
      );
    return (
      inWords(Math.floor(n / 10000000)) +
      "Crore " +
      (n % 10000000 !== 0 ? inWords(n % 10000000) : "")
    );
  };

  const str = inWords(Math.floor(num)).trim();
  return `${str} Rupees Only`;
}

const resolveFormPaymentMode = (
  item: SalePaymentIn,
  bankOptions: Array<{
    id: string;
    value: string;
    label: string;
    bankName: string;
    accountDisplayName: string;
    isDefault?: boolean;
    raw: any;
  }>,
): string => {
  if (item.bankAccountId) {
    return resolvePaymentModeDisplayValue(
      item.paymentType,
      item.bankAccountId,
      bankOptions,
      item.bankAccountName,
    );
  }
  const rawType = (item.paymentType || "Cash").trim();
  const noteMatch = (item.description || item.notes || "").match(
    /(?:Payment Mode|Bank Account):\s*([^).\n]+)/i,
  );
  if (noteMatch?.[1]) {
    const candidate = noteMatch[1].trim();
    const matchedBank = bankOptions.find(
      (b) => b.value.toLowerCase() === candidate.toLowerCase(),
    );
    if (matchedBank) return matchedBank.value;
    if (rawType.toLowerCase() === "bank transfer") return candidate;
  }
  return rawType || "Cash";
};

// Quick Date Range Presets
const PERIOD_OPTIONS = [
  { label: "This Month", value: "This Month" },
  { label: "Today", value: "Today" },
  { label: "Yesterday", value: "Yesterday" },
  { label: "This Week", value: "This Week" },
  { label: "Last Month", value: "Last Month" },
  { label: "This Quarter", value: "This Quarter" },
  { label: "This Year", value: "This Year" },
  { label: "All Time", value: "All Time" },
];

export const PaymentInView: React.FC = () => {
  const navigate = useNavigate();
  const companyProfile = useCompanyDocumentProfile();
  const multiFirmEnabled = useMultiFirmEnabled();
  const { firms: activeFirms } = useActiveFirms();
  const dispatch = useAppDispatch();

  // Settings Drawer State
  const [isSettingsDrawerOpen, setIsSettingsDrawerOpen] = useState(false);
  const [discountDuringPayments, setDiscountDuringPayments] = useState(() => {
    try {
      const saved = localStorage.getItem("paymentInDiscountDuringPayments");
      return saved ? JSON.parse(saved) : false;
    } catch {
      return false;
    }
  });
  const [linkPaymentsToInvoices, setLinkPaymentsToInvoices] = useState(() => {
    try {
      const saved = localStorage.getItem("paymentInLinkPaymentsToInvoices");
      return saved ? JSON.parse(saved) : false;
    } catch {
      return false;
    }
  });

  const handleToggleDiscount = (val: boolean) => {
    setDiscountDuringPayments(val);
    try {
      localStorage.setItem("paymentInDiscountDuringPayments", JSON.stringify(val));
    } catch {
      // ignore
    }
  };

  const handleToggleLinkPayments = (val: boolean) => {
    setLinkPaymentsToInvoices(val);
    try {
      localStorage.setItem("paymentInLinkPaymentsToInvoices", JSON.stringify(val));
    } catch {
      // ignore
    }
  };
  const { savePaymentIn, deletePaymentIn: deleteStorePaymentIn } =
    useSalesManagementStore();
  // Customers and invoices shown in the UI come only from the Commerce API
  const [customers, setCustomersList] = useState<SalesCustomer[]>([]);
  const [sales, setSalesList] = useState<SaleTransaction[]>([]);

  // API & List State
  const [paymentIns, setPaymentIns] = useState<SalePaymentIn[]>([]);
  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [isFetching, setIsFetching] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const payFE = useFieldErrors();
  const quickFE = useFieldErrors();
  const saveGuard = useSubmitGuard();
  const deleteGuard = useSubmitGuard();
  const quickCustomerGuard = useSubmitGuard();
  const [imageError, setImageError] = useState<string | null>(null);
  const [serverTotal, setServerTotal] = useState(0);
  const [apiSummary, setApiSummary] = useState<NonNullable<
    Awaited<ReturnType<typeof commercePaymentInApi.getPaymentIns>>["summary"]
  > | null>(null);
  const isFetchingRef = useRef(false);
  const hasLoadedPrereqs = useRef(false);

  // Filter States
  const [pendingPeriod, setPendingPeriod] = useState<string>("This Month");
  const [selectedPeriod, setSelectedPeriod] = useState<string>("This Month");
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
  const [pendingFirm, setPendingFirm] = useState<string>("All");
  const [selectedFirm, setSelectedFirm] = useState<string>("All");
  const [pendingPaymentType, setPendingPaymentType] = useState<string>("All");
  const [selectedPaymentType, setSelectedPaymentType] = useState<string>("All");
  const [pendingSearch, setPendingSearch] = useState<string>("");
  const [appliedSearch, setAppliedSearch] = useState<string>("");

  // Pagination State
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);

  // Modal States
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editingPaymentIn, setEditingPaymentIn] =
    useState<SalePaymentIn | null>(null);
  const [isViewReceiptModalOpen, setIsViewReceiptModalOpen] = useState(false);
  const [selectedPaymentIn, setSelectedPaymentIn] =
    useState<SalePaymentIn | null>(null);

  // Delete Modal State
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [deleteTargetPayment, setDeleteTargetPayment] =
    useState<SalePaymentIn | null>(null);
  const [isDeletingPayment, setIsDeletingPayment] = useState(false);
  const [deletePaymentError, setDeletePaymentError] = useState<string | null>(
    null,
  );

  // Quick Customer Modal
  const [isQuickCustomerOpen, setIsQuickCustomerOpen] = useState(false);
  const [newCustomerName, setNewCustomerName] = useState("");
  const [newCustomerPhone, setNewCustomerPhone] = useState("");
  const [newCustomerCompany, setNewCustomerCompany] = useState("");

  // Organization Bank Accounts & Add Bank modal state (matching Sales Invoice Payment Mode dropdown)
  const { banks, bankOptions } = useOrganizationBanks();
  const [isAddBankModalOpen, setIsAddBankModalOpen] = useState(false);

  const allowedPaymentModes = useMemo(
    () => [
      ...SALES_SPLIT_PAYMENT_METHODS,
      ...bankOptions.map((b) => b.value),
    ],
    [bankOptions],
  );

  // Form State for Create / Edit Modal
  const [formPartySearchOpen, setFormPartySearchOpen] = useState(false);
  const [formPartyQuery, setFormPartyQuery] = useState("");
  const [selectedCustomerId, setSelectedCustomerId] = useState("");
  const [selectedCustomerObj, setSelectedCustomerObj] = useState<
    SalesCustomer | any | null
  >(null);
  const [formFirmId, setFormFirmId] = useState("");
  const [formFirmName, setFormFirmName] = useState("");
  const [selectedInvoiceId, setSelectedInvoiceId] = useState("");
  const [selectedInvoiceNo, setSelectedInvoiceNo] = useState("");
  const [formPaymentType, setFormPaymentType] = useState<string>("Cash");
  const [formReceiptNo, setFormReceiptNo] = useState("");
  const [formPaymentInManualNo, setFormPaymentInManualNo] = useState("");
  const [formDate, setFormDate] = useState(
    new Date().toISOString().split("T")[0],
  );
  const [formReceivedAmount, setFormReceivedAmount] = useState("");
  const [formReferenceNo, setFormReferenceNo] = useState("");
  const [formStatus, setFormStatus] = useState<
    "Completed" | "Received" | "Cleared" | "In Process"
  >("Completed");
  const [formDescription, setFormDescription] = useState("");
  const [imageAttachment, setImageAttachment] = useState<string | null>(null);

  const { data: firmNumberingRes } = useGetNumberingSettingsQuery(
    multiFirmEnabled && formFirmId ? { firmId: formFirmId } : undefined,
    { skip: !isCreateModalOpen },
  );

  // Computed next preview number reflecting the new backend / firm numbering format (e.g. PIN-0001)
  const computedPreviewNo = useMemo(() => {
    return resolveDocumentNumberPreview({
      numberingData: firmNumberingRes?.data,
      moduleKey: "payment_in",
      moduleAliases: ["payment"],
      defaultPrefix: "PIN-",
      defaultPadWidth: 4,
      existingRecords: paymentIns,
      fieldKeys: ["receiptNo"],
    });
  }, [firmNumberingRes, paymentIns]);

  // 3-Dots Action Dropdown & Share Dropdown & History State
  const [activeDropdownId, setActiveDropdownId] = useState<string | null>(null);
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
  const [historyPaymentIn, setHistoryPaymentIn] =
    useState<SalePaymentIn | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const partySelectDropdownRef = useRef<HTMLDivElement>(null);

  // -------------------------------------------------------------
  // API: Fetch Payment-In list with current filters and pagination
  // -------------------------------------------------------------
  const fetchPaymentIns = useCallback(
    async (overrides?: {
      page?: number;
      search?: string;
      period?: string;
      paymentType?: string;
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
        const targetPaymentType =
          overrides?.paymentType !== undefined
            ? overrides.paymentType
            : selectedPaymentType;
        const targetFirm =
          overrides?.firm !== undefined ? overrides.firm : selectedFirm;
        const targetFrom =
          overrides?.from !== undefined ? overrides.from : startDate;
        const targetTo = overrides?.to !== undefined ? overrides.to : endDate;

        const params: PaymentInFilterParams = {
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

        if (
          targetPeriod &&
          targetPeriod !== "All Time" &&
          targetPeriod !== "Custom"
        ) {
          const pMap: Record<string, string> = {
            Today: "today",
            "This Week": "this_week",
            "This Month": "this_month",
            "Last Month": "last_month",
            "This Quarter": "this_quarter",
            "This Year": "this_year",
          };
          if (pMap[targetPeriod]) params.period = pMap[targetPeriod];
        }

        if (targetPaymentType && targetPaymentType !== "All") {
          params.paymentType = targetPaymentType;
        }

        if (targetFirm && targetFirm !== "All" && UUID_REGEX.test(targetFirm)) {
          params.customerId = targetFirm;
        }

        const res = await commercePaymentInApi.getPaymentIns(params);
        if (res?.success && Array.isArray(res.data)) {
          const mapped = res.data.map(mapApiPaymentInToSalePaymentIn);
          setPaymentIns(mapped);
          setApiSummary(res.summary ?? null);
          if (res.pagination?.totalRecords !== undefined) {
            setServerTotal(res.pagination.totalRecords);
          } else {
            setServerTotal(mapped.length);
          }
        }
      } catch (err: any) {
        console.warn(
          "Commerce Payments In API returned error:",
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
      selectedPaymentType,
      selectedFirm,
    ],
  );

  // Report: one page of the same list API with the applied filters
  const fetchPaymentInReportPage = async (page: number, size: number) => {
    const params: PaymentInFilterParams = {
      page_no: page,
      page_size: size,
      pagination_required: true,
      sortOrder: "desc",
    };
    if (appliedSearch) params.search = appliedSearch;
    if (startDate) params.from = startDate;
    if (endDate) params.to = endDate;
    if (
      selectedPeriod &&
      selectedPeriod !== "All Time" &&
      selectedPeriod !== "Custom"
    ) {
      const pMap: Record<string, string> = {
        Today: "today",
        "This Week": "this_week",
        "This Month": "this_month",
        "Last Month": "last_month",
        "This Quarter": "this_quarter",
        "This Year": "this_year",
      };
      if (pMap[selectedPeriod]) params.period = pMap[selectedPeriod];
    }
    if (selectedPaymentType && selectedPaymentType !== "All") {
      params.paymentType = selectedPaymentType;
    }
    if (
      selectedFirm &&
      selectedFirm !== "All" &&
      UUID_REGEX.test(selectedFirm)
    ) {
      params.customerId = selectedFirm;
    }
    const res = await commercePaymentInApi.getPaymentIns(params);
    return {
      items:
        res?.success && Array.isArray(res.data)
          ? res.data.map(mapApiPaymentInToSalePaymentIn)
          : [],
      totalRecords: res?.pagination?.totalRecords,
      totalPages: res?.pagination?.totalPages,
      hasNextPage: res?.pagination?.hasNextPage,
    };
  };

  // Load Customers for filter dropdown (Runs once on mount)
  const hasLoadedCustomersRef = useRef(false);
  useEffect(() => {
    if (hasLoadedCustomersRef.current) return;
    hasLoadedCustomersRef.current = true;
    customerApi
      .getCustomers({ pagination_required: false })
      .then((res) => {
        if (res?.success && Array.isArray(res.data)) {
          setCustomersList(res.data.map(mapApiCustomerToSalesCustomer));
        }
      })
      .catch((e) => console.warn("Customer load error in PaymentIn:", e));
  }, []);

  // Load Invoices for linking ONLY when Create or Edit Modal is opened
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
      console.warn("Invoices fetch for PaymentIn modal failed:", e);
    }
  }, []);

  useEffect(() => {
    if (isCreateModalOpen || editingPaymentIn) {
      loadInvoicesForModal();
    }
  }, [isCreateModalOpen, editingPaymentIn, loadInvoicesForModal]);

  // Trigger list fetch on dependency changes
  useEffect(() => {
    fetchPaymentIns();
  }, [fetchPaymentIns]);

  // Listen for sidebar click navigation events to immediately re-fetch payment-in records
  useEffect(() => {
    const handleSidebarNavigate = (e: Event) => {
      const customEvent = e as CustomEvent<{ path: string; id: string }>;
      if (
        customEvent.detail?.path === "/sale-management/sales/payment-in" ||
        customEvent.detail?.id === "payment-in"
      ) {
        isFetchingRef.current = false;
        fetchPaymentIns();
      }
    };
    window.addEventListener("crm:sidebar-navigate", handleSidebarNavigate);
    return () => {
      window.removeEventListener("crm:sidebar-navigate", handleSidebarNavigate);
    };
  }, [fetchPaymentIns]);

  // Close dropdowns on outside click or scroll
  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (
        !target.closest(".payment-in-dropdown-container") &&
        !target.closest(".payment-in-dropdown-menu")
      ) {
        setActiveDropdownId(null);
        setDropdownPos(null);
      }
      if (
        !target.closest(".payment-in-share-dropdown-container") &&
        !target.closest(".payment-in-share-dropdown-menu")
      ) {
        setActiveShareDropdownId(null);
        setShareDropdownPos(null);
      }
      if (
        partySelectDropdownRef.current &&
        !partySelectDropdownRef.current.contains(target)
      ) {
        setFormPartySearchOpen(false);
      }
    };
    const handleScroll = () => {
      setActiveDropdownId(null);
      setDropdownPos(null);
      setActiveShareDropdownId(null);
      setShareDropdownPos(null);
    };
    document.addEventListener("mousedown", handleOutside);
    window.addEventListener("scroll", handleScroll, true);
    window.addEventListener("resize", handleScroll);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("scroll", handleScroll, true);
      window.removeEventListener("resize", handleScroll);
    };
  }, []);

  // Update date ranges when period changes
  const handlePeriodChange = (period: string) => {
    setSelectedPeriod(period);
    const now = new Date();
    if (period === "This Month") {
      const start = new Date(now.getFullYear(), now.getMonth(), 1);
      const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
      setStartDate(start.toISOString().split("T")[0]);
      setEndDate(end.toISOString().split("T")[0]);
    } else if (period === "Today") {
      const today = now.toISOString().split("T")[0];
      setStartDate(today);
      setEndDate(today);
    } else if (period === "Yesterday") {
      const y = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
      const yStr = y.toISOString().split("T")[0];
      setStartDate(yStr);
      setEndDate(yStr);
    } else if (period === "This Week") {
      const curr = new Date();
      const day = curr.getDay();
      const diffToMonday = curr.getDate() - day + (day === 0 ? -6 : 1);
      const mon = new Date(curr.getFullYear(), curr.getMonth(), diffToMonday);
      const sun = new Date(
        mon.getFullYear(),
        mon.getMonth(),
        mon.getDate() + 6,
      );
      setStartDate(mon.toISOString().split("T")[0]);
      setEndDate(sun.toISOString().split("T")[0]);
    } else if (period === "Last Month") {
      const start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const end = new Date(now.getFullYear(), now.getMonth(), 0);
      setStartDate(start.toISOString().split("T")[0]);
      setEndDate(end.toISOString().split("T")[0]);
    } else if (period === "This Quarter") {
      const qMonth = Math.floor(now.getMonth() / 3) * 3;
      const start = new Date(now.getFullYear(), qMonth, 1);
      const end = new Date(now.getFullYear(), qMonth + 3, 0);
      setStartDate(start.toISOString().split("T")[0]);
      setEndDate(end.toISOString().split("T")[0]);
    } else if (period === "This Year") {
      const start = new Date(now.getFullYear(), 0, 1);
      const end = new Date(now.getFullYear(), 11, 31);
      setStartDate(start.toISOString().split("T")[0]);
      setEndDate(end.toISOString().split("T")[0]);
    } else if (period === "All Time") {
      setStartDate("");
      setEndDate("");
    }
    setCurrentPage(1);
  };

  // Open Create Modal
  const handleOpenCreateModal = (customer?: SalesCustomer) => {
    setEditingPaymentIn(null);
    setSelectedCustomerId(customer?.id || "");
    setSelectedCustomerObj(customer || null);
    setFormFirmId("");
    setFormFirmName("");
    setSelectedInvoiceId("");
    setSelectedInvoiceNo("");
    setFormPartyQuery(customer ? customer.name : "");
    setFormPaymentType("Cash");
    setFormReceiptNo("");
    setFormPaymentInManualNo("");
    setFormDate(new Date().toISOString().split("T")[0]);
    setFormReceivedAmount("");
    setFormReferenceNo("");
    setFormStatus("Completed");
    setFormDescription("");
    setImageAttachment(null);
    payFE.reset();
    setIsCreateModalOpen(true);
  };

  // Open Edit Modal
  // Open the history dialog, then load the latest record (GET /payments-in/:id)
  const handleOpenHistory = async (item: SalePaymentIn) => {
    setHistoryPaymentIn(item);
    try {
      if (UUID_REGEX.test(item.id)) {
        const res = await commercePaymentInApi.getPaymentInById(item.id);
        if (res?.success && res.data) {
          const fresh = mapApiPaymentInToSalePaymentIn(res.data);
          setHistoryPaymentIn((prev) =>
            prev && prev.id === item.id ? { ...prev, ...fresh } : prev,
          );
        }
      }
    } catch (err) {
      console.warn("Could not fetch payment history:", err);
    }
  };

  const handleOpenEditModal = async (listItem: SalePaymentIn) => {
    let item = listItem;
    if (UUID_REGEX.test(listItem.id)) {
      try {
        const res = await commercePaymentInApi.getPaymentInById(listItem.id);
        if (res?.success && res.data)
          item = mapApiPaymentInToSalePaymentIn(res.data);
      } catch (err) {
        console.warn("Could not fetch payment receipt details:", err);
      }
    }
    setEditingPaymentIn(item);
    setSelectedCustomerId(item.customerId || "");
    setFormFirmId(multiFirmEnabled ? item.firmId || "" : "");
    setFormFirmName(multiFirmEnabled ? item.firmName || "" : "");
    const foundCust = customers.find(
      (c) =>
        c.id === item.customerId ||
        c.name.toLowerCase() === item.partyName.toLowerCase(),
    );
    setSelectedCustomerObj(foundCust || null);
    setSelectedInvoiceId(item.invoiceId || "");
    setSelectedInvoiceNo(item.invoiceNo || "");
    setFormPartyQuery(item.partyName);
    setFormPaymentType(resolveFormPaymentMode(item, bankOptions));
    setFormReceiptNo(item.receiptNo);
    setFormPaymentInManualNo(item.paymentInManualNo || "");
    setFormDate(
      item.date
        ? item.date.split("T")[0]
        : new Date().toISOString().split("T")[0],
    );
    setFormReceivedAmount(String(item.receivedAmount));
    setFormReferenceNo(item.referenceNo || "");
    setFormStatus((item.status as any) || "Completed");
    setFormDescription(item.description || item.notes || "");
    setImageAttachment(item.imageAttachment || null);
    payFE.reset();
    setIsCreateModalOpen(true);
  };

  // Handle Linked Invoice selection change
  const handleInvoiceSelect = (invId: string) => {
    setSelectedInvoiceId(invId);
    payFE.clearError("invoice");
    payFE.clearError("amount");
    if (!invId) {
      setSelectedInvoiceNo("");
      return;
    }
    const inv = sales.find((s) => s.id === invId);
    if (inv) {
      setSelectedInvoiceNo(inv.invoiceNo);
      if (multiFirmEnabled && (inv.firmId || inv.firmName)) {
        setFormFirmId(inv.firmId || "");
        setFormFirmName(inv.firmName || "");
      }
      // Keep customer, amount and remarks in sync with the chosen invoice
      if (selectedCustomerId !== inv.customerId) {
        setSelectedCustomerId(inv.customerId);
        const cust = customers.find((c) => c.id === inv.customerId);
        if (cust) {
          setSelectedCustomerObj(cust);
          setFormPartyQuery(cust.name);
        } else {
          setSelectedCustomerObj(null);
          setFormPartyQuery(inv.customerName);
        }
      }
      const bal = inv.balance > 0 ? inv.balance : inv.grandTotal;
      setFormReceivedAmount(String(bal));
      if (
        !formDescription ||
        /^Payment against Invoice /.test(formDescription)
      ) {
        setFormDescription(`Payment against Invoice ${inv.invoiceNo}`);
      }
    }
  };

  // Filtered Customer Candidates for Modal Dropdown
  const filteredCustomerCandidates = useMemo(() => {
    const q = formPartyQuery.toLowerCase().trim();
    if (!q) return customers.slice(0, 15);
    return customers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        (c.phone && c.phone.toLowerCase().includes(q)) ||
        (c.company && c.company.toLowerCase().includes(q)),
    );
  }, [customers, formPartyQuery]);

  const validateQuickCustomer = (): FieldErrors =>
    collectErrors([
      ["quickName", checkRequiredText(newCustomerName, "customer name", 2)],
      ["quickPhone", checkPhone(newCustomerPhone, isValidIndianPhone)],
    ]);
  useRevalidateAfterSubmit(quickFE, validateQuickCustomer, [
    newCustomerName,
    newCustomerPhone,
  ]);

  // Every modal starts and ends clean: no stale errors from a previous open.
  useEffect(() => {
    quickFE.reset();
  }, [isQuickCustomerOpen, quickFE.reset]);

  // Handle Create Quick Customer
  const handleCreateQuickCustomer = async () => {
    if (!quickFE.validateAll(validateQuickCustomer())) return;
    const newCust: SalesCustomer = {
      id: `cust_${Date.now()}`,
      customerCode: "",
      name: newCustomerName.trim(),
      phone: newCustomerPhone.trim() || "N/A",
      email: "",
      company: newCustomerCompany.trim() || "",
      customerType: "Business",
      status: "Active",
      creditLimit: 50000,
      paymentTerms: "Net 15 Days",
      openingBalance: 0,
      preferredPaymentMethod: "Cash",
      address: "",
      billingAddress: "",
      shippingAddress: "",
      sameAsBilling: true,
      city: "Chennai",
      state: "Tamil Nadu",
      country: "India",
      pincode: "600001",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    try {
      const cleanPhone = newCustomerPhone.trim()
        ? normalizeIndianPhoneTo10Digits(newCustomerPhone)
        : undefined;
      const res = await customerApi.createCustomer({
        name: newCustomerName.trim(),
        phone: cleanPhone,
        company: newCustomerCompany.trim() || undefined,
        customerType: "Business",
      });
      if (res?.success && res.data) {
        const mapped = mapApiCustomerToSalesCustomer(res.data);
        setCustomersList((prev) => [
          mapped,
          ...prev.filter((c) => c.id !== mapped.id),
        ]);
        setSelectedCustomerId(mapped.id);
        setSelectedCustomerObj(mapped);
        setFormPartyQuery(mapped.name);
        payFE.clearError("customer");
        setIsQuickCustomerOpen(false);
        setNewCustomerName("");
        setNewCustomerPhone("");
        setNewCustomerCompany("");
        quickFE.reset();
        toast.success(`Customer "${mapped.name}" added successfully`);
      } else {
        // Never fabricate a local-only customer: a made-up id would later be treated as a real record.
        toast.error(
          getApiErrorMessage(
            null,
            "We could not add the customer. Please try again.",
          ),
        );
      }
    } catch (err: any) {
      const apiFields = extractApiFieldErrors(err);
      const mapped: Record<string, string> = {};
      if (apiFields.name) mapped.quickName = apiFields.name;
      if (apiFields.phone) mapped.quickPhone = apiFields.phone;
      if (Object.keys(mapped).length > 0) {
        quickFE.merge(mapped);
        return;
      }
      toast.error(
        getApiErrorMessage(
          err,
          "We could not add the customer. Please try again.",
        ),
      );
    }
  };

  // Handle Image Upload
  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const validation = validateImageFile(file, {
      maxSizeBytes: 5 * 1024 * 1024,
      tooLargeMessage:
        "The image is larger than 5 MB. Please choose a smaller file.",
    });
    if (!validation.valid) {
      setImageError(validation.error);
      toast.error(validation.error);
      return;
    }
    setImageError(null);
    const reader = new FileReader();
    reader.onload = () => {
      setImageAttachment(reader.result as string);
      toast.success("Receipt image attached");
    };
    reader.readAsDataURL(file);
  };

  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);

  const mapPaymentInToDocumentPrintOptions = (
    item: SalePaymentIn,
  ): DocumentPrintOptions => {
    const { profile: itemProfile, firmDisplayName } = resolveRecordFirmDocument(
      item,
      activeFirms,
      companyProfile,
      multiFirmEnabled,
    );
    return {
      docTypeTitle: "PAYMENT IN RECEIPT",
      docNo: item.receiptNo,
      docDate: isoToDdmmyyyy(item.date),
      status: item.status || "",
      statusColor: "emerald",
      companyName: itemProfile.companyName,
      companySubtitle: itemProfile.companySubtitle,
      companyAddress: itemProfile.companyAddress,
      companyGstin: itemProfile.companyGstin,
      companyPhone: itemProfile.companyPhone,
      companyEmail: itemProfile.companyEmail,
      partyTitle: "Received From (Customer)",
      partyName: item.partyName,
      partyPhone: item.customerPhone,
      partyCompany: item.customerCompany,
      extraMeta: [
        { label: "Payment In ID", value: item.receiptNo },
        ...(firmDisplayName
          ? [{ label: "Firm", value: firmDisplayName }]
          : []),
        ...(item.paymentInManualNo
          ? [{ label: "Payment In No", value: item.paymentInManualNo }]
          : []),
        ...(item.paymentType
          ? [{ label: "Payment Mode", value: item.paymentType }]
          : []),
        ...(item.invoiceNo
          ? [{ label: "Linked Invoice", value: item.invoiceNo }]
          : []),
      ],
      items: [
        {
          name: `Payment Received${item.invoiceNo ? ` against Invoice #${item.invoiceNo}` : ""}`,
          quantity: 1,
          unitPrice: item.receivedAmount,
          total: item.receivedAmount,
          remarks: item.description || item.notes || undefined,
        },
      ],
      grandTotal: item.receivedAmount,
      paidAmount: item.receivedAmount,
      balance: 0,
      paidAmountLabel: "Amount Received",
      notes: item.description || item.notes,
      primarySignatoryLabel: "Authorized Signatory (Cashier / Accounts)",
    };
  };

  const handleDownloadReceipt = async (item: SalePaymentIn) => {
    if (isDownloadingPdf) return;
    setIsDownloadingPdf(true);
    const toastId = `dl-rcpt-${item.id}`;
    toast.loading(`Preparing PDF for Receipt #${item.receiptNo}...`, {
      id: toastId,
    });
    try {
      let activeItem = item;
      if (UUID_REGEX.test(item.id)) {
        try {
          const singleRes = await commercePaymentInApi.getPaymentInById(
            item.id,
          );
          if (singleRes?.success && singleRes.data) {
            const mapped = mapApiPaymentInToSalePaymentIn(singleRes.data);
            activeItem = {
              ...mapped,
              paymentInManualNo:
                mapped.paymentInManualNo || item.paymentInManualNo || "",
            };
          }
        } catch (e) {
          console.warn(
            "Could not fetch latest receipt details for download:",
            e,
          );
        }
      }
      activeItem = await hydrateRecordFirmDetails(
        activeItem,
        activeFirms,
        multiFirmEnabled,
      );
      const options = mapPaymentInToDocumentPrintOptions(activeItem);
      await downloadBusinessDocument(
        options,
        `PaymentReceipt_${activeItem.receiptNo.replace(/[^a-zA-Z0-9_-]/g, "_")}.pdf`,
      );
      toast.success(
        `Payment Receipt #${activeItem.receiptNo} downloaded successfully!`,
        { id: toastId },
      );
    } catch (err: any) {
      console.error("Receipt PDF download error:", err);
      toast.error("Failed to download payment receipt PDF.", { id: toastId });
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  // Print Receipt — same API-backed details and layout as the Download option
  const handlePrintReceipt = async (item: SalePaymentIn) => {
    let activeItem = item;
    if (UUID_REGEX.test(item.id)) {
      try {
        const singleRes = await commercePaymentInApi.getPaymentInById(item.id);
        if (singleRes?.success && singleRes.data) {
          const mapped = mapApiPaymentInToSalePaymentIn(singleRes.data);
          activeItem = {
            ...mapped,
            paymentInManualNo:
              mapped.paymentInManualNo || item.paymentInManualNo || "",
          };
        }
      } catch (e) {
        console.warn("Could not fetch latest receipt details for print:", e);
      }
    }
    try {
      activeItem = await hydrateRecordFirmDetails(
        activeItem,
        activeFirms,
        multiFirmEnabled,
      );
      await printBusinessDocument(
        mapPaymentInToDocumentPrintOptions(activeItem),
      );
    } catch (err: any) {
      console.error("Receipt print error:", err);
      toast.error("Failed to print payment receipt.");
    }
  };

  // Share Handlers (Email, WhatsApp)
  const handleShareEmail = (item: SalePaymentIn) => {
    setActiveShareDropdownId(null);
    setShareDropdownPos(null);
    const customer = customers.find(
      (c) =>
        c.id === item.customerId ||
        c.name.toLowerCase() === item.partyName.toLowerCase(),
    );
    const email = customer?.email || "";
    const subject = encodeURIComponent(
      `Payment Receipt Voucher #${item.receiptNo} from YAA CRM`,
    );
    const body = encodeURIComponent(
      `Dear ${item.partyName},\n\n` +
        `We have received your payment. Here are the receipt details:\n\n` +
        `Receipt No: #${item.receiptNo}\n` +
        `Date: ${isoToDdmmyyyy(item.date)}\n` +
        `Payment Mode: ${item.paymentType}\n` +
        `Amount Received: ₹${item.receivedAmount.toLocaleString("en-IN", { minimumFractionDigits: 2 })}\n` +
        (item.invoiceNo ? `Linked Invoice: ${item.invoiceNo}\n` : "") +
        (item.referenceNo
          ? `Reference / Cheque No: ${item.referenceNo}\n`
          : "") +
        (item.description ? `Notes: ${item.description}\n` : "") +
        `\nThank you for your prompt payment!\n\nBest regards,\nYAA Sales & Accounts Team`,
    );
    window.open(`mailto:${email}?subject=${subject}&body=${body}`, "_blank");
    toast.success(`Opening email for Receipt #${item.receiptNo}`);
  };

  const handleShareWhatsApp = (item: SalePaymentIn) => {
    setActiveShareDropdownId(null);
    setShareDropdownPos(null);
    const cleanPhone = (item.customerPhone || "").replace(/\D/g, "");
    const text = encodeURIComponent(
      `*PAYMENT RECEIPT ACKNOWLEDGEMENT*\n` +
        `--------------------------------\n` +
        `*Receipt #:* #${item.receiptNo}\n` +
        `*Customer Name:* ${item.partyName}\n` +
        `*Date:* ${isoToDdmmyyyy(item.date)}\n` +
        `*Payment Mode:* ${item.paymentType}\n` +
        `*Amount Received:* ₹${item.receivedAmount.toLocaleString("en-IN", { minimumFractionDigits: 2 })}\n` +
        (item.invoiceNo ? `*Linked Invoice:* ${item.invoiceNo}\n` : "") +
        (item.referenceNo ? `*Ref / Txn No:* ${item.referenceNo}\n` : "") +
        (item.description ? `*Note:* ${item.description}\n` : "") +
        `\nThank you for choosing YAA CRM!`,
    );
    const waUrl = cleanPhone
      ? `https://wa.me/${cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone}?text=${text}`
      : `https://wa.me/?text=${text}`;
    window.open(waUrl, "_blank");
    toast.success(`Opening WhatsApp for Receipt #${item.receiptNo}`);
  };

  // Delete / Void Payment Record via Backend API with confirmation modal
  const handleOpenDeleteModal = (payment: SalePaymentIn) => {
    setActiveDropdownId(null);
    setDropdownPos(null);
    setDeleteTargetPayment(payment);
    setDeletePaymentError(null);
    setIsDeleteModalOpen(true);
  };

  const handleConfirmDeletePayment = () =>
    deleteGuard.runOnce(async () => {
      if (!deleteTargetPayment?.id) return;
      setIsDeletingPayment(true);
      setDeletePaymentError(null);
      try {
        if (UUID_REGEX.test(deleteTargetPayment.id)) {
          await commercePaymentInApi.deletePaymentIn(deleteTargetPayment.id);
        }
        dispatch(
          baseApi.util.invalidateTags([
            { type: "PaymentIn", id: deleteTargetPayment.id },
            { type: "PaymentIn", id: "LIST" },
            { type: "SalesInvoice", id: "LIST" },
            { type: "Customer", id: "LIST" },
            "Collection",
            "Dashboard",
          ]),
        );
        setPaymentIns((prev) =>
          prev.filter((p) => p.id !== deleteTargetPayment.id),
        );
        deleteStorePaymentIn(deleteTargetPayment.id);
        toast.success(
          `Payment-In #${deleteTargetPayment.receiptNo} voided successfully.`,
        );
        setIsDeleteModalOpen(false);
        setDeleteTargetPayment(null);
        fetchPaymentIns();
      } catch (err: any) {
        console.error("Failed to void payment:", err);
        const msg = getApiErrorMessage(
          err,
          "We could not void this payment receipt. Please try again.",
        );
        setDeletePaymentError(msg);
        toast.error(msg);
      } finally {
        setIsDeletingPayment(false);
      }
    });

  // Duplicate Payment Record
  const handleDuplicatePayment = (item: SalePaymentIn) => {
    setEditingPaymentIn(null);
    setSelectedCustomerId(item.customerId || "");
    setFormFirmId(multiFirmEnabled ? item.firmId || "" : "");
    setFormFirmName(multiFirmEnabled ? item.firmName || "" : "");
    const foundCust = customers.find(
      (c) =>
        c.id === item.customerId ||
        c.name.toLowerCase() === item.partyName.toLowerCase(),
    );
    setSelectedCustomerObj(foundCust || null);
    setSelectedInvoiceId(item.invoiceId || "");
    setSelectedInvoiceNo(item.invoiceNo || "");
    setFormPartyQuery(item.partyName);
    setFormPaymentType(resolveFormPaymentMode(item, bankOptions));
    setFormReceiptNo("");
    setFormPaymentInManualNo("");
    setFormDate(new Date().toISOString().split("T")[0]);
    setFormReceivedAmount(String(item.receivedAmount));
    setFormReferenceNo("");
    setFormStatus("Completed");
    setFormDescription(item.description ? `Copy: ${item.description}` : "");
    setImageAttachment(null);
    payFE.reset();
    setIsCreateModalOpen(true);
    toast.info(`Configuring duplicate of Receipt #${item.receiptNo}`);
  };

  // Save / Submit Payment-In (Create or Update via Backend API)
  // Pure validation for the Payment-In form. Returns an error map keyed by field; empty map = valid.
  const validatePaymentForm = (): FieldErrors => {
    const errs: FieldErrors = {};
    const resolvedCustomerId = selectedCustomerObj?.id || selectedCustomerId;
    const isLegacyEdit =
      !!editingPaymentIn && !resolvedCustomerId && !!formPartyQuery.trim();

    if (!resolvedCustomerId && !isLegacyEdit) {
      errs.customer = "Please select a customer before saving the payment.";
    } else if (resolvedCustomerId && !UUID_REGEX.test(resolvedCustomerId)) {
      errs.customer = "Please choose the customer from the list.";
    }

    // The receipt number is read-only and assigned by the server ("Auto-generated on save"), so it is
    // never required or duplicate-checked in the form. A server-side problem still shows via apiFields.receiptNo.

    const dateErr = checkRequiredDate(formDate, "payment date");
    if (dateErr) errs.date = dateErr;

    if (!formPaymentType || !formPaymentType.trim()) {
      errs.paymentType = "Please select a payment mode.";
    } else {
      const normalizedMode = formPaymentType.trim().toLowerCase();
      const isValidMode =
        allowedPaymentModes.some((m) => m.toLowerCase() === normalizedMode) ||
        Boolean(
          editingPaymentIn?.paymentType &&
            editingPaymentIn.paymentType.trim().toLowerCase() ===
              normalizedMode,
        );
      if (!isValidMode) {
        errs.paymentType = "Please choose the payment mode from the list.";
      }
    }

    const amountErr = checkMoney(formReceivedAmount, "received amount");
    if (amountErr) errs.amount = amountErr;

    if (!isValidPaymentReference(formReferenceNo)) {
      errs.referenceNo = PAYMENT_REFERENCE_ERROR_MESSAGE;
    }

    // A payment must be linked to an invoice. Only an old payment that was already saved without one can still
    // be edited without choosing an invoice.
    if (
      !selectedInvoiceId &&
      !(editingPaymentIn && !editingPaymentIn.invoiceId)
    ) {
      errs.invoice = "Please select the invoice this payment is for.";
    }

    if (selectedInvoiceId) {
      const linkedInv = sales.find((s) => s.id === selectedInvoiceId);
      const unchangedLinkedInvoice =
        !!editingPaymentIn && editingPaymentIn.invoiceId === selectedInvoiceId;
      if (!linkedInv && !unchangedLinkedInvoice) {
        errs.invoice = "Please choose the invoice from the list.";
      } else if (linkedInv) {
        if (
          resolvedCustomerId &&
          linkedInv.customerId &&
          UUID_REGEX.test(linkedInv.customerId) &&
          linkedInv.customerId !== resolvedCustomerId
        ) {
          errs.invoice =
            "The selected invoice belongs to a different customer. Please choose the matching invoice or customer.";
        }
        if (!errs.invoice) {
          const dErr = !dateErr
            ? checkDateNotBefore(
                formDate,
                linkedInv.saleDate,
                "payment date",
                "invoice date",
              )
            : null;
          if (dErr) errs.date = dErr;
        }
        if (!amountErr && linkedInv.balance > 0) {
          // When editing, the invoice balance already excludes this payment's original amount.
          const allowed =
            linkedInv.balance +
            (unchangedLinkedInvoice
              ? editingPaymentIn!.receivedAmount || 0
              : 0);
          const balErr = checkPaymentWithinBalance(
            formReceivedAmount,
            allowed,
            "received amount",
          );
          if (balErr) errs.amount = balErr;
        }
      }
    }
    return errs;
  };

  useRevalidateAfterSubmit(payFE, validatePaymentForm, [
    selectedCustomerObj,
    selectedCustomerId,
    formPartyQuery,
    formReceiptNo,
    formDate,
    formPaymentType,
    formReceivedAmount,
    selectedInvoiceId,
    paymentIns,
    allowedPaymentModes,
    sales,
    editingPaymentIn,
  ]);
  useEffect(() => {
    payFE.reset();
    setImageError(null);
  }, [isCreateModalOpen, payFE.reset]);

  const handleSavePayment = useCallback(
    () =>
      saveGuard.runOnce(async () => {
        if (!payFE.validateAll(validatePaymentForm())) return;
        const amountNum = parseFloat(formReceivedAmount);

        const partyName = selectedCustomerObj
          ? selectedCustomerObj.name
          : formPartyQuery.trim();

        const matchedCustomer =
          selectedCustomerObj ||
          customers.find(
            (c) =>
              c.id === selectedCustomerId ||
              c.name.toLowerCase() === partyName.toLowerCase(),
          );

        setIsSaving(true);
        try {
          const resolvedBankId = resolveBankAccountId(
            formPaymentType,
            bankOptions,
          );
          const payload = mapSalePaymentInToApiPayload({
            customerId:
              matchedCustomer?.id && UUID_REGEX.test(matchedCustomer.id)
                ? matchedCustomer.id
                : selectedCustomerId && UUID_REGEX.test(selectedCustomerId)
                  ? selectedCustomerId
                  : undefined,
            partyName,
            customerPhone: matchedCustomer?.phone || undefined,
            customerCompany: matchedCustomer?.company || undefined,
            date: formDate,
            paymentType: formPaymentType,
            bankAccountId:
              resolvedBankId ?? (editingPaymentIn ? null : undefined),
            receivedAmount: amountNum,
            paymentInManualNo: formPaymentInManualNo.trim() || undefined,
            firmId: multiFirmEnabled && formFirmId ? formFirmId : undefined,
            firmName: multiFirmEnabled ? formFirmName.trim() || undefined : undefined,
            referenceNo: formReferenceNo.trim() || undefined,
            description: formDescription.trim() || undefined,
            notes: formDescription.trim() || undefined,
            imageAttachment: imageAttachment || undefined,
            invoiceNo: selectedInvoiceNo || undefined,
            invoiceId:
              selectedInvoiceId && UUID_REGEX.test(selectedInvoiceId)
                ? selectedInvoiceId
                : undefined,
          });

          if (
            editingPaymentIn &&
            editingPaymentIn.id &&
            UUID_REGEX.test(editingPaymentIn.id)
          ) {
            const res = await commercePaymentInApi.updatePaymentIn(
              editingPaymentIn.id,
              payload,
            );
            if (res?.success && res.data) {
              const mapped = mapApiPaymentInToSalePaymentIn(res.data);
              setPaymentIns((prev) =>
                prev.map((p) => (p.id === mapped.id ? mapped : p)),
              );
              savePaymentIn(mapped);
              toast.success(
                `Payment-In #${mapped.receiptNo} updated successfully!`,
              );
            }
          } else {
            const res = await commercePaymentInApi.createPaymentIn(payload);
            if (res?.success && res.data) {
              const mapped = mapApiPaymentInToSalePaymentIn(res.data);
              setPaymentIns((prev) => [mapped, ...prev]);
              savePaymentIn(mapped);
              toast.success(
                `Payment-In #${mapped.receiptNo} recorded successfully!`,
              );
            }
          }

          dispatch(
            baseApi.util.invalidateTags([
              { type: "PaymentIn", id: "LIST" },
              { type: "SalesInvoice", id: "LIST" },
              { type: "Customer", id: "LIST" },
              "Collection",
              "Dashboard",
              ...(!editingPaymentIn ? (["NumberingSetting"] as const) : []),
            ]),
          );

          setIsCreateModalOpen(false);
          fetchPaymentIns();
        } catch (err: any) {
          console.error("Failed to save payment receipt:", err);
          const apiFields = extractApiFieldErrors(err);
          const mappedErrs: FieldErrors = {};
          if (apiFields.receiptNo) mappedErrs.receiptNo = apiFields.receiptNo;
          if (apiFields.receivedAmount || apiFields.amount)
            mappedErrs.amount = apiFields.receivedAmount || apiFields.amount;
          if (apiFields.customerId) mappedErrs.customer = apiFields.customerId;
          if (apiFields.invoiceId) mappedErrs.invoice = apiFields.invoiceId;
          if (apiFields.date || apiFields.paymentDate)
            mappedErrs.date = apiFields.date || apiFields.paymentDate;
          if (apiFields.paymentType)
            mappedErrs.paymentType = apiFields.paymentType;
          if (Object.keys(mappedErrs).length > 0) {
            payFE.merge(mappedErrs);
          } else {
            toast.error(
              getApiErrorMessage(
                err,
                "We could not save the payment receipt. Please try again.",
              ),
            );
          }
        } finally {
          setIsSaving(false);
        }
      }),
    [
      sales,
      paymentIns,
      allowedPaymentModes,
      selectedCustomerId,
      formPartyQuery,
      formReceivedAmount,
      formReceiptNo,
      selectedCustomerObj,
      customers,
      editingPaymentIn,
      formDate,
      formPaymentType,
      formReferenceNo,
      formPaymentInManualNo,
      formDescription,
      imageAttachment,
      formStatus,
      selectedInvoiceNo,
      selectedInvoiceId,
      savePaymentIn,
      fetchPaymentIns,
    ],
  );

  // Keyboard shortcut: Alt+S or Ctrl+S to save modal
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.altKey || e.ctrlKey) && (e.key === "s" || e.key === "S")) {
        if (isCreateModalOpen && !isSaving) {
          e.preventDefault();
          handleSavePayment();
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isCreateModalOpen, isSaving, handleSavePayment]);

  // Aggregate Metrics directly from the fetched payments
  const totalAmount = useMemo(() => {
    return paymentIns.reduce(
      (acc, curr) => acc + (curr.receivedAmount || 0),
      0,
    );
  }, [paymentIns]);

  const cashCollections = useMemo(() => {
    return paymentIns
      .filter((p) => p.paymentType === "Cash")
      .reduce((acc, curr) => acc + (curr.receivedAmount || 0), 0);
  }, [paymentIns]);

  const onlineCollections = useMemo(() => {
    return paymentIns
      .filter((p) => p.paymentType !== "Cash")
      .reduce((acc, curr) => acc + (curr.receivedAmount || 0), 0);
  }, [paymentIns]);

  // KPI card metrics: prefer API summary, fall back to in-browser computation
  const cardTotalAmount = apiSummary ? apiSummary.totalAmount : totalAmount;
  const cardTotalCount = apiSummary ? apiSummary.totalCount : paymentIns.length;
  const cardCash = apiSummary ? apiSummary.cashAmount : cashCollections;
  const cardOnline = apiSummary ? apiSummary.onlineAmount : onlineCollections;

  // Ensure list strictly respects pageSize if backend returned all items or merged local items
  const pagedPaymentIns = useMemo(() => {
    if (paymentIns.length > pageSize) {
      const start = (currentPage - 1) * pageSize;
      return paymentIns.slice(start, start + pageSize);
    }
    return paymentIns;
  }, [paymentIns, currentPage, pageSize]);

  // Export to Excel
  const handleExportCSV = () =>
    runReport({
      label: "payment receipts",
      load: () => fetchAllReportRows(fetchPaymentInReportPage),
      onRows: (rows) => {
        const excelRows = rows.map((p, idx) => ({
          srNo: idx + 1,
          receiptNo: p.receiptNo,
          paymentInManualNo: p.paymentInManualNo || "-",
          date: isoToDdmmyyyy(p.date),
          partyName: p.partyName,
          customerPhone: p.customerPhone || "-",
          paymentType: p.paymentType,
          receivedAmount: Number(p.receivedAmount || 0),
          status: p.status || "Completed",
          description: p.description || "-",
        }));

        exportTableToExcel({
          filename: `Payment_In_Report_${new Date().toISOString().split("T")[0]}`,
          sheetName: "Payment Receipts",
          title: "YAA CREATIONS CRM - PAYMENT-IN REPORT",
          subtitle: `Filter: ${selectedPeriod} | Total Records: ${rows.length} | Generated: ${new Date().toLocaleDateString("en-GB")}`,
          columns: [
            { header: "#", key: "srNo", align: "center", width: 8 },
            { header: "Date", key: "date", align: "center", width: 15 },
            {
              header: "Payment In ID",
              key: "receiptNo",
              align: "center",
              width: 16,
            },
            {
              header: "Payment In No.",
              key: "paymentInManualNo",
              align: "center",
              width: 16,
            },
            {
              header: "Customer Name",
              key: "partyName",
              align: "left",
              width: 28,
            },
            { header: "Phone", key: "customerPhone", align: "left", width: 18 },
            {
              header: "Payment Type",
              key: "paymentType",
              align: "left",
              width: 16,
            },
            {
              header: "Amount Received (₹)",
              key: "receivedAmount",
              align: "right",
              type: "currency",
              width: 20,
            },
            { header: "Status", key: "status", align: "center", width: 14 },
            {
              header: "Remarks / Notes",
              key: "description",
              align: "left",
              width: 30,
            },
          ],
          data: excelRows,
          summaryRow: {
            srNo: "TOTAL",
            partyName: `${rows.length} Receipts`,
            receivedAmount: rows.reduce(
              (acc, p) => acc + (Number(p.receivedAmount) || 0),
              0,
            ),
          },
        });

        toast.success(
          `Payment-In Excel report downloaded (${rows.length} records)!`,
        );
      },
    });

  // Print Payment-In Table Report via universal printUtils
  const handlePrintTableReport = () =>
    runReport({
      label: "payment receipts",
      load: () => fetchAllReportRows(fetchPaymentInReportPage),
      onRows: (rows) => {
        const printRows = rows.map((p, idx) => ({
          index: idx + 1,
          receiptNo: p.receiptNo || "-",
          paymentInManualNo: p.paymentInManualNo || "-",
          paymentDate: p.paymentDate,
          partyName: p.partyName,
          invoiceNo: p.invoiceNo || "-",
          paymentType: p.paymentType,
          receivedAmount: Number(p.receivedAmount || 0),
        }));

        printTableReport({
          title: "PAYMENT-IN TRANSACTIONS REPORT",
          subtitle: `Total Payments: ${rows.length}`,
          columns: [
            { header: "#", key: "index", align: "center", width: "6%" },
            {
              header: "Payment In ID",
              key: "receiptNo",
              align: "center",
              width: "12%",
            },
            {
              header: "Payment In No.",
              key: "paymentInManualNo",
              align: "center",
              width: "12%",
            },
            {
              header: "Date",
              key: "paymentDate",
              align: "center",
              width: "14%",
            },
            {
              header: "Customer Name",
              key: "partyName",
              align: "left",
              width: "24%",
            },
            {
              header: "Invoice Ref",
              key: "invoiceNo",
              align: "center",
              width: "14%",
            },
            {
              header: "Mode",
              key: "paymentType",
              align: "center",
              width: "12%",
            },
            {
              header: "Amount Received (₹)",
              key: "receivedAmount",
              align: "right",
              type: "currency",
              width: "14%",
            },
          ],
          data: printRows,
          summaryRow: {
            receiptNo: "TOTAL",
            partyName: `${rows.length} Receipts`,
            receivedAmount: rows.reduce(
              (acc, p) => acc + (Number(p.receivedAmount) || 0),
              0,
            ),
          },
        });
      },
    });

  const handleResetFilters = () => {
    setPendingSearch("");
    setAppliedSearch("");
    setPendingPeriod("This Month");
    handlePeriodChange("This Month");
    setPendingFirm("All");
    setSelectedFirm("All");
    setPendingPaymentType("All");
    setSelectedPaymentType("All");
    setCurrentPage(1);

    isFetchingRef.current = false;
    fetchPaymentIns({
      page: 1,
      search: "",
      period: "This Month",
      paymentType: "All",
      firm: "All",
      from: undefined,
      to: undefined,
    });
  };

  return (
    <div className="space-y-5 pb-16 font-sans">
      {/* 1. TOP HEADER CARD */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-[220px] flex-1">
          <div className="w-8 h-8 rounded-lg bg-[#33077C]/10 text-[#33077C] flex items-center justify-center font-bold shrink-0">
            <CreditCard className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight">
                Payment-In
              </h1>
              <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-purple-50 text-[#33077C] border border-purple-200">
                {serverTotal || paymentIns.length} total
              </span>
              {isFetching && (
                <Loader2 className="w-4 h-4 text-[#33077C] animate-spin" />
              )}
            </div>
            <p className="text-xs sm:text-sm text-slate-500 font-medium mt-1">
              Record customer payment receipts, track cash in counter, and
              monitor digital settlements.
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 w-full sm:w-auto">
          <Button
            variant="secondary"
            size="md"
            icon={<FileSpreadsheet className="w-4 h-4 text-emerald-600" />}
            onClick={handleExportCSV}
            className="hover:border-emerald-500 hover:text-emerald-700 transition-colors"
          >
            Excel Report
          </Button>

          <Button
            variant="secondary"
            size="md"
            icon={<Printer className="w-4 h-4 text-slate-600" />}
            onClick={handlePrintTableReport}
            className="hover:border-purple-300 transition-colors"
          >
            Print Report
          </Button>

          <Button
            variant="primary"
            size="md"
            icon={<Plus className="w-4 h-4 text-white stroke-[2.5]" />}
            onClick={() => handleOpenCreateModal()}
            className="bg-[#33077C] hover:bg-[#280563] text-white shadow-sm hover:shadow transition-all"
          >
            Add Payment-In
          </Button>

          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setIsSettingsDrawerOpen(true);
            }}
            className="p-2 text-slate-500 hover:text-[#33077C] hover:bg-purple-50 rounded-xl transition-all cursor-pointer active:scale-95 shrink-0"
            title="Payment-In Settings"
          >
            <Settings className="w-5 h-5 stroke-[2] pointer-events-none" />
          </button>
        </div>
      </div>

      {/* 2. SUMMARY KPI CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Total Collections */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4.5 sm:p-5 shadow-xs flex items-center justify-between">
          <div>
            <div className="text-[11px] sm:text-xs font-bold text-slate-500 uppercase tracking-wider">
              Total Collections
            </div>
            <div className="text-xl sm:text-2xl font-black text-slate-900 mt-1">
              ₹
              {cardTotalAmount.toLocaleString("en-IN", {
                minimumFractionDigits: 2,
              })}
            </div>
            <div className="text-[11px] text-slate-400 font-medium mt-0.5">
              {cardTotalCount} recorded receipts
            </div>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-purple-50 text-[#33077C] flex items-center justify-center font-bold">
            <IndianRupee className="w-5 h-5 stroke-[2.5]" />
          </div>
        </div>

        {/* Card 2: Cash in Hand */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4.5 sm:p-5 shadow-xs flex items-center justify-between">
          <div>
            <div className="text-[11px] sm:text-xs font-bold text-slate-500 uppercase tracking-wider">
              Cash In Hand
            </div>
            <div className="text-xl sm:text-2xl font-black text-emerald-600 mt-1">
              ₹
              {cardCash.toLocaleString("en-IN", {
                minimumFractionDigits: 2,
              })}
            </div>
            <div className="text-[11px] text-slate-400 font-medium mt-0.5">
              Cash drawer deposits
            </div>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold">
            <TrendingUp className="w-5 h-5 stroke-[2.5]" />
          </div>
        </div>

        {/* Card 3: Online Collections */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4.5 sm:p-5 shadow-xs flex items-center justify-between">
          <div>
            <div className="text-[11px] sm:text-xs font-bold text-slate-500 uppercase tracking-wider">
              Online / Digital
            </div>
            <div className="text-xl sm:text-2xl font-black text-blue-600 mt-1">
              ₹
              {cardOnline.toLocaleString("en-IN", {
                minimumFractionDigits: 2,
              })}
            </div>
            <div className="text-[11px] text-slate-400 font-medium mt-0.5">
              UPI, Bank NEFT, Card
            </div>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center font-bold">
            <CreditCard className="w-5 h-5 stroke-[2.5]" />
          </div>
        </div>

        {/* Card 4: Average Receipt */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4.5 sm:p-5 shadow-xs flex items-center justify-between">
          <div>
            <div className="text-[11px] sm:text-xs font-bold text-slate-500 uppercase tracking-wider">
              Avg. Receipt Size
            </div>
            <div className="text-xl sm:text-2xl font-black text-slate-900 mt-1">
              ₹
              {cardTotalCount > 0
                ? (cardTotalAmount / cardTotalCount).toLocaleString("en-IN", {
                    maximumFractionDigits: 0,
                  })
                : "0"}
            </div>
            <div className="text-[11px] text-slate-400 font-medium mt-0.5">
              Per collection voucher
            </div>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-slate-100 text-slate-700 flex items-center justify-center font-bold">
            <CheckCircle2 className="w-5 h-5 stroke-[2.5]" />
          </div>
        </div>
      </div>

      {/* 3. FILTER BAR */}
      <SearchBar
        value={pendingSearch}
        onChange={(val) => {
          setPendingSearch(val);
        }}
        onSubmit={() => {
          const trimmed = pendingSearch.trim();
          const isSame =
            appliedSearch === trimmed &&
            selectedPeriod === pendingPeriod &&
            selectedPaymentType === pendingPaymentType &&
            selectedFirm === pendingFirm &&
            currentPage === 1;

          setAppliedSearch(trimmed);
          handlePeriodChange(pendingPeriod);
          setSelectedPaymentType(pendingPaymentType);
          setSelectedFirm(pendingFirm);
          setCurrentPage(1);

          if (isSame) {
            isFetchingRef.current = false;
            fetchPaymentIns();
          }
        }}
        onReset={handleResetFilters}
        placeholder="Search by customer name, receipt #, phone, or remarks..."
        filterSlot={
          <div className="flex items-center gap-2.5 flex-wrap">
            <FilterDropdown
              options={PERIOD_OPTIONS}
              value={pendingPeriod}
              onChange={(val) => setPendingPeriod(val)}
              placeholder="Period : This Month"
            />
            <FilterDropdown
              options={[
                { label: "Payment Mode : All", value: "All" },
                ...allowedPaymentModes.map((t) => ({ label: t, value: t })),
              ]}
              value={pendingPaymentType}
              onChange={(val) => {
                setPendingPaymentType(val);
              }}
              placeholder="Payment Mode : All"
            />
            <FilterDropdown
              options={[
                { label: "Customer : All", value: "All" },
                ...customers.map((c) => ({
                  label: c.name || c.company || "Unnamed",
                  value: c.id,
                })),
              ]}
              value={pendingFirm}
              onChange={(val) => {
                setPendingFirm(val);
              }}
              placeholder="Customer : All"
            />
          </div>
        }
        rightSlot={
          <div className="flex items-center gap-3 pr-1">
            <span className="text-xs font-semibold text-slate-500">
              Total Receipts :{" "}
              <span className="text-[#33077C] font-bold">
                {serverTotal || paymentIns.length}
              </span>
            </span>
          </div>
        }
      />

      {/* 4. MAIN CONTENT: EMPTY STATE OR TRANSACTIONS TABLE */}
      {isInitialLoading && paymentIns.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-16 flex flex-col items-center justify-center text-center">
          <Loader2 className="w-10 h-10 text-[#33077C] animate-spin mb-3" />
          <h3 className="text-base font-bold text-slate-800">
            Loading Payment Receipts...
          </h3>
          <p className="text-xs text-slate-400 mt-1">
            Connecting to Commerce API
          </p>
        </div>
      ) : paymentIns.length === 0 ? (
        appliedSearch ||
        selectedFirm !== "All" ||
        selectedPaymentType !== "All" ||
        selectedPeriod !== "This Month" ? (
          /* Filter Empty State */
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-12 sm:p-16 flex flex-col items-center justify-center text-center">
            <div className="w-16 h-16 rounded-2xl bg-purple-50 text-[#33077C] flex items-center justify-center mb-4">
              <Search className="w-8 h-8 stroke-[1.8]" />
            </div>
            <h3 className="text-base sm:text-lg font-bold text-slate-900">
              No payment receipts match your filters
            </h3>
            <p className="text-xs sm:text-sm text-slate-500 mt-1 max-w-md">
              Try adjusting your search terms, date range, payment mode, or
              customer filters.
            </p>
            <div className="mt-6">
              <Button
                variant="secondary"
                size="md"
                onClick={handleResetFilters}
                icon={<RotateCcw className="w-4 h-4" />}
              >
                Reset Filters
              </Button>
            </div>
          </div>
        ) : (
          /* Total Empty State */
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-16 sm:p-20 flex flex-col items-center justify-center text-center">
            <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-3xl bg-purple-50/70 border border-purple-100 flex items-center justify-center mb-6 relative shadow-inner">
              <div className="w-14 h-16 bg-[#33077C]/80 rounded-2xl p-2.5 flex flex-col justify-between shadow-md">
                <div className="flex items-center gap-1.5 border-b border-purple-400/50 pb-1.5">
                  <div className="w-3.5 h-3.5 rounded-full bg-white/90" />
                  <div className="w-6 h-1.5 bg-white/90 rounded-full" />
                </div>
                <div className="space-y-1">
                  <div className="w-full h-1.5 bg-purple-300/80 rounded-full" />
                  <div className="w-3/4 h-1.5 bg-purple-300/80 rounded-full" />
                </div>
              </div>
              <div className="absolute -bottom-2 -right-2 w-7 h-7 rounded-full bg-emerald-500 text-white flex items-center justify-center font-bold shadow-md">
                <Check className="w-4 h-4 stroke-[3]" />
              </div>
            </div>

            <h3 className="text-lg sm:text-xl font-bold text-slate-900">
              No Payment Receipts Found
            </h3>
            <p className="text-xs sm:text-sm text-slate-500 mt-1.5 max-w-md">
              You haven't recorded any customer payment receipts yet. Click
              below to record your first incoming payment.
            </p>

            <div className="mt-8">
              <Button
                variant="primary"
                size="lg"
                onClick={() => handleOpenCreateModal()}
                icon={<Plus className="w-5 h-5 text-white" />}
                className="bg-[#33077C] hover:bg-[#280563]"
              >
                Add Payment-In
              </Button>
            </div>
          </div>
        )
      ) : (
        <>
          {/* Transactions Table */}
          <div
            className={`bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden transition-opacity duration-200 ${isFetching ? "opacity-75" : "opacity-100"}`}
          >
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[760px]">
                <CommonTableHead
                  columns={[
                    {
                      label: "PAYMENT IN ID",
                      align: "center",
                      minWidth: "120px",
                    },
                    {
                      label: "PAYMENT IN NO.",
                      align: "center",
                      minWidth: "120px",
                    },
                    {
                      label: "CUSTOMER NAME",
                      align: "left",
                      minWidth: "180px",
                    },
                    { label: "DATE", align: "left", minWidth: "110px" },
                    {
                      label: "PAYMENT TYPE",
                      align: "center",
                      minWidth: "120px",
                    },
                    {
                      label: "AMOUNT RECEIVED",
                      align: "right",
                      minWidth: "130px",
                    },
                    { label: "DESCRIPTION", align: "left", minWidth: "140px" },
                    { label: "ACTIONS", align: "center", minWidth: "130px" },
                  ]}
                />
                <tbody className="divide-y divide-slate-200 text-xs sm:text-[13px] text-slate-700">
                  {pagedPaymentIns.map((item) => {
                    const isActionOpen = activeDropdownId === item.id;
                    const resolvedCustomerCode =
                      (item as any).customerCode ||
                      customers.find(
                        (c) =>
                          (item.customerId && c.id === item.customerId) ||
                          (c.phone &&
                            item.customerPhone &&
                            c.phone === item.customerPhone) ||
                          (c.name &&
                            item.partyName &&
                            c.name.trim().toLowerCase() ===
                              item.partyName.trim().toLowerCase()),
                      )?.customerCode ||
                      (item.customerId &&
                      !item.customerId.startsWith("cust_") &&
                      item.customerId.length > 5
                        ? item.customerId.slice(0, 8).toUpperCase()
                        : "");

                    return (
                      <tr
                        key={item.id}
                        className="hover:bg-purple-50/30 transition-colors border-b border-slate-200"
                      >
                        {/* Receipt No */}
                        <td className="py-3.5 px-3 font-bold text-slate-800 text-center border-r border-slate-200 whitespace-nowrap align-middle">
                          <div className="flex flex-col items-center justify-center gap-1">
                            <span>{item.receiptNo}</span>
                          </div>
                        </td>

                        {/* Payment In No. (manual) */}
                        <td className="py-3.5 px-3 font-semibold text-slate-700 text-center border-r border-slate-200 whitespace-nowrap align-middle">
                          {item.paymentInManualNo || "—"}
                        </td>

                        {/* Party Name */}
                        <td className="py-4 px-5 font-semibold text-slate-900 border-r border-slate-200 break-words align-middle">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-sm text-slate-900">
                              {item.partyName}
                            </span>
                            {resolvedCustomerCode && (
                              <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-purple-50 text-[#33077C] border border-purple-200/80">
                                {resolvedCustomerCode}
                              </span>
                            )}
                          </div>
                          {item.customerCompany && (
                            <div className="text-xs text-slate-500 font-normal mt-0.5">
                              {item.customerCompany}
                            </div>
                          )}
                          {item.customerPhone && (
                            <div>
                              <span className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded-md bg-slate-100 text-slate-800 text-[11px] font-semibold font-mono tracking-tight">
                                <Phone className="w-3 h-3 text-[#33077C] shrink-0" />
                                {item.customerPhone}
                              </span>
                            </div>
                          )}
                          {item.invoiceNo && (
                            <div className="inline-flex items-center text-[11px] font-semibold text-[#33077C] mt-1 bg-purple-50 px-2 py-0.5 rounded-md border border-purple-200/60 whitespace-nowrap">
                              {String(item.invoiceNo)
                                .replace(/^s*(inv(oice)?s*)?#?s*/i, (m) =>
                                  /^s*inv-/i.test(m + "x") ? m : "",
                                )
                                .trim()}
                            </div>
                          )}
                        </td>

                        {/* Date */}
                        <td className="py-4 px-4 font-semibold text-slate-700 border-r border-slate-200 whitespace-nowrap align-middle">
                          {isoToDdmmyyyy(item.date)}
                        </td>

                        {/* Payment Type Badge */}
                        <td className="py-4 px-4 text-center border-r border-slate-200 whitespace-nowrap align-middle">
                          <span
                            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold ${
                              item.paymentType === "Cash"
                                ? "bg-emerald-50 text-emerald-700 border border-emerald-200/80"
                                : item.paymentType === "UPI"
                                  ? "bg-purple-50 text-purple-700 border border-purple-200/80"
                                  : item.paymentType === "Bank Transfer"
                                    ? "bg-blue-50 text-blue-700 border border-blue-200/80"
                                    : item.paymentType === "Card"
                                      ? "bg-indigo-50 text-indigo-700 border border-indigo-200/80"
                                      : item.paymentType === "Online Payment"
                                        ? "bg-cyan-50 text-cyan-700 border border-cyan-200/80"
                                        : item.paymentType === "Cheque"
                                          ? "bg-amber-50 text-amber-700 border border-amber-200/80"
                                          : "bg-slate-100 text-slate-700 border border-slate-200"
                            }`}
                          >
                            <span
                              className={`w-2 h-2 rounded-full ${
                                item.paymentType === "Cash"
                                  ? "bg-emerald-500"
                                  : item.paymentType === "UPI"
                                    ? "bg-[#33077C]"
                                    : item.paymentType === "Bank Transfer"
                                      ? "bg-blue-500"
                                      : item.paymentType === "Card"
                                        ? "bg-indigo-500"
                                        : item.paymentType === "Online Payment"
                                          ? "bg-cyan-500"
                                          : item.paymentType === "Cheque"
                                            ? "bg-amber-500"
                                            : "bg-slate-400"
                              }`}
                            />
                            <span>{item.paymentType}</span>
                          </span>
                        </td>

                        {/* Amount Received */}
                        <td className="py-4 px-4 text-right font-black text-slate-900 border-r border-slate-200 whitespace-nowrap align-middle">
                          <span className="text-[#33077C] text-sm sm:text-base font-extrabold">
                            ₹{" "}
                            {item.receivedAmount.toLocaleString("en-IN", {
                              minimumFractionDigits: 2,
                            })}
                          </span>
                        </td>

                        {/* Description */}
                        <td className="py-4 px-4 text-slate-600 border-r border-slate-200 max-w-xs truncate align-middle">
                          {item.description || item.notes || (
                            <span className="text-slate-300 italic">None</span>
                          )}
                        </td>

                        {/* Action Buttons Column */}
                        <td className="py-4 px-4 text-center whitespace-nowrap align-middle min-w-[130px] w-36">
                          <div className="flex items-center justify-center gap-1.5">
                            {/* 1. Direct Print Button */}

                            {/* 2. Share Dropdown Button */}
                            <UniversalShareDropdown
                              id={item.id}
                              activeShareId={activeShareDropdownId}
                              setActiveShareId={setActiveShareDropdownId}
                              sharePos={shareDropdownPos}
                              setSharePos={setShareDropdownPos}
                              getShareData={() => formatPaymentInShare(item)}
                              title="Share Payment Receipt"
                            />

                            {/* 3. 3-Dots Menu Button */}
                            <SaleActionDropdown
                              items={[
                                {
                                  label: "View/Edit",
                                  variant: "edit",
                                  onClick: () => handleOpenEditModal(item),
                                },
                                {
                                  label: "Duplicate",
                                  variant: "duplicate",
                                  onClick: () => handleDuplicatePayment(item),
                                },
                                {
                                  label: "Print Receipt",
                                  variant: "print",
                                  onClick: () => handlePrintReceipt(item),
                                },
                                {
                                  label: "Download Receipt",
                                  variant: "download",
                                  onClick: () => handleDownloadReceipt(item),
                                },
                                {
                                  label: "View History",
                                  variant: "view",
                                  onClick: () => handleOpenHistory(item),
                                },
                                {
                                  label: "Void / Delete",
                                  variant: "delete",
                                  onClick: () => handleOpenDeleteModal(item),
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
          </div>

          {/* Pagination */}
          <Pagination
            currentPage={currentPage}
            total={serverTotal || paymentIns.length}
            pageSize={pageSize}
            pageSizeOptions={[5, 10, 20, 50]}
            onPageChange={setCurrentPage}
            onPageSizeChange={(sz) => {
              setPageSize(sz);
              setCurrentPage(1);
            }}
          />
        </>
      )}

      {/* ========================================================================= */}
      {/* 5. ADD / EDIT PAYMENT-IN MODAL                                            */}
      {/* ========================================================================= */}
      {isCreateModalOpen && (
        <Modal
          isOpen={isCreateModalOpen}
          onClose={() => setIsCreateModalOpen(false)}
          title={
            editingPaymentIn
              ? `Edit Payment-In: #${editingPaymentIn.receiptNo}`
              : "Add Payment-In"
          }
          subtitle={
            editingPaymentIn ? (
              `Update payment voucher #${editingPaymentIn.receiptNo} and customer balance`
            ) : (
              <span className="flex items-center gap-1.5 flex-wrap">
                <span>
                  Record client payment receipts, counter cash settlements, and
                  digital collections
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
                setEditingPaymentIn(null);
                navigate('/settings?tab=transaction');
              }}
              className="p-1.5 rounded-xl text-white/80 hover:text-white hover:bg-white/20 transition-all cursor-pointer flex items-center justify-center shrink-0 active:scale-95"
              title="Transaction Settings"
            >
              <Settings className="w-5 h-5 stroke-[2]" />
            </button>
          }
          onBack={() => setIsCreateModalOpen(false)}
        >
          <form
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              handleSavePayment();
            }}
            className="space-y-6 max-h-[75vh] overflow-y-auto p-2 sm:p-4 text-xs animate-in fade-in duration-150"
          >
            {/* Section 1: Customer & Basic Voucher Info */}
            <div>
              <div className="flex items-center gap-2 mb-3 pb-2 border-b border-purple-100">
                <span className="px-2.5 py-1 rounded-lg bg-purple-50 text-[#33077C] font-bold text-xs flex items-center gap-1.5 border border-purple-200">
                  <User className="w-3.5 h-3.5 text-[#4309A2]" />
                  1. Customer & Voucher Information
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
                {/* Customer Name */}
                <div
                  className="sm:col-span-2 relative"
                  ref={partySelectDropdownRef}
                >
                  <CustomerSearchableSelect
                    label="Customer Name"
                    required
                    value={selectedCustomerId}
                    onChange={(val, cust) => {
                      setSelectedCustomerId(val);
                      setSelectedCustomerObj((cust as any) || null);
                      setFormPartyQuery(cust ? cust.name : "");
                      payFE.clearError("customer");
                    }}
                    selectedCustomer={
                      selectedCustomerObj
                        ? {
                            id: selectedCustomerObj.id,
                            name: selectedCustomerObj.name,
                            company: selectedCustomerObj.company,
                            phone: selectedCustomerObj.phone,
                          }
                        : null
                    }
                    onAddNewCustomer={() => setIsQuickCustomerOpen(true)}
                    placeholder="Select or search customer..."
                    size="lg"
                  />
                  <span data-field="customer" />
                  <FormError message={payFE.errors.customer} />
                </div>

                {/* Firm */}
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

                {/* Receipt No */}
                <div>
                  <FormLabel>Payment In S.No</FormLabel>
                  <input
                    type="text"
                    value={
                      editingPaymentIn
                        ? formReceiptNo
                        : formReceiptNo || computedPreviewNo
                    }
                    readOnly
                    placeholder="Auto-generated on save"
                    className="w-full h-11 px-4 bg-purple-50/70 border border-purple-200/90 rounded-xl text-xs sm:text-[13px] font-extrabold text-[#33077C] font-mono outline-none cursor-default"
                  />
                  <FormError message={payFE.errors.receiptNo} />
                </div>

                {/* Payment In No (manual) */}
                <div>
                  <FormLabel>Payment In No</FormLabel>
                  <ManualDocNumberInput
                    moduleKey="payment_in"
                    firmId={multiFirmEnabled ? formFirmId : undefined}
                    value={formPaymentInManualNo}
                    onChange={(val) => setFormPaymentInManualNo(val)}
                    placeholder="Enter Payment In No"
                    size="md"
                    className="w-full"
                  />
                </div>

                {/* Date */}
                <div>
                  <FormLabel required>Payment Date</FormLabel>
                  <DateInput
                    value={formDate}
                    onChange={(v) =>
                      ((e) => {
                        setFormDate(e.target.value);
                        payFE.clearError("date");
                      })({ target: { value: v } } as any)
                    }
                    data-field="date"
                  />
                  <FormError message={payFE.errors.date} />
                </div>

                {/* Linked Invoice Selector */}
                <div className="sm:col-span-2">
                  <FormLabel required>Linked Invoice</FormLabel>
                  <select
                    value={selectedInvoiceId}
                    data-field="invoice"
                    onChange={(e) => handleInvoiceSelect(e.target.value)}
                    className={FORM_SELECT_CLS}
                  >
                    <option value="">Select invoice</option>
                    {sales
                      .filter(
                        (s) =>
                          !selectedCustomerId ||
                          s.customerId === selectedCustomerId ||
                          s.id === selectedInvoiceId,
                      )
                      .map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.invoiceNo} - {s.customerName} (Bal: ₹{s.balance})
                        </option>
                      ))}
                  </select>
                  <FormError message={payFE.errors.invoice} />
                </div>

                {/* Payment Mode / Type */}
                <div data-field="paymentType">
                  <div className="flex items-center justify-between mb-1.5">
                    <FormLabel required className="mb-0">
                      Payment Mode
                    </FormLabel>
                  </div>
                  <PaymentModeSelect
                    value={formPaymentType}
                    onChange={(val) => {
                      setFormPaymentType(val as PaymentInType);
                      payFE.clearError("paymentType");
                    }}
                    baseMethods={SALES_SPLIT_PAYMENT_METHODS}
                    bankOptions={bankOptions}
                    onAddBank={() => setIsAddBankModalOpen(true)}
                    error={Boolean(payFE.errors.paymentType)}
                    size="lg"
                    className="w-full"
                    ariaLabel="Payment Mode"
                  />
                  <FormError message={payFE.errors.paymentType} />
                </div>
              </div>
            </div>

            {/* Section 2: Payment & Amount Details */}
            <div>
              <div className="flex items-center gap-2 mb-3 pb-2 border-b border-purple-100">
                <span className="px-2.5 py-1 rounded-lg bg-purple-50 text-[#33077C] font-bold text-xs flex items-center gap-1.5 border border-purple-200">
                  <CreditCard className="w-3.5 h-3.5 text-[#4309A2]" />
                  2. Amount & Settlement Details
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
                {/* Received Amount Input */}
                <div className="sm:col-span-2">
                  <FormLabel required>Received Amount (₹)</FormLabel>
                  <div className="relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-sm font-bold text-slate-400 pointer-events-none">
                      ₹
                    </span>
                    <input
                      type="number"
                      step="any"
                      min="0.01"
                      placeholder="0.00"
                      value={formReceivedAmount}
                      data-field="amount"
                      onKeyDown={handleNonNegativeKeyDown}
                      onChange={(e) => {
                        setFormReceivedAmount(e.target.value);
                        payFE.clearError("amount");
                      }}
                      autoFocus
                      className={`${FORM_INPUT_CLS} pl-8 text-base font-extrabold text-[#33077C]`}
                    />
                  </div>
                  <FormError message={payFE.errors.amount} />
                  {formReceivedAmount && parseFloat(formReceivedAmount) > 0 && (
                    <div className="text-xs text-slate-500 font-medium italic mt-1.5">
                      {numberToWords(parseFloat(formReceivedAmount))}
                    </div>
                  )}
                </div>

                {/* Reference Number */}
                <div>
                  <FormLabel>Cheque / UPI / Ref No.</FormLabel>
                  <input
                    type="text"
                    value={formReferenceNo}
                    onChange={(e) => {
                      setFormReferenceNo(
                        sanitizePaymentReferenceInput(e.target.value),
                      );
                      payFE.clearError("referenceNo");
                    }}
                    placeholder="e.g. UPI-UTR-9918237192"
                    className={FORM_INPUT_CLS}
                  />
                  <FormError message={payFE.errors.referenceNo} />
                </div>
              </div>
            </div>

            {/* Section 3: Remarks & Proof Attachments */}
            <div>
              <div className="flex items-center gap-2 mb-3 pb-2 border-b border-purple-100">
                <span className="px-2.5 py-1 rounded-lg bg-purple-50 text-[#33077C] font-bold text-xs flex items-center gap-1.5 border border-purple-200">
                  <FileText className="w-3.5 h-3.5 text-[#4309A2]" />
                  3. Description & Receipt Attachment
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-start pt-1">
                {/* Description Textarea */}
                <div className="sm:col-span-2">
                  <FormLabel>Description / Remarks</FormLabel>
                  <textarea
                    rows={3}
                    value={formDescription}
                    onChange={(e) => setFormDescription(e.target.value)}
                    placeholder="Enter transaction remarks, invoice reference, or settlement notes..."
                    className={FORM_TEXTAREA_CLS}
                  />
                </div>

                {/* Camera / Receipt Image Upload */}
                <div>
                  <FormLabel>Receipt Photo / Attachment</FormLabel>
                  <input
                    type="file"
                    ref={fileInputRef}
                    onChange={handleImageUpload}
                    accept={IMAGE_FILE_ACCEPT}
                    className="hidden"
                  />
                  <FormError message={imageError ?? undefined} />
                  {!imageAttachment ? (
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="w-full h-24 rounded-xl border-2 border-dashed border-slate-200 hover:border-[#33077C] text-slate-500 hover:text-[#33077C] hover:bg-purple-50/40 flex flex-col items-center justify-center gap-1.5 transition-all cursor-pointer"
                    >
                      <Camera className="w-5 h-5 text-slate-400" />
                      <span className="text-xs font-bold">
                        Upload Photo Proof
                      </span>
                    </button>
                  ) : (
                    <div className="relative inline-block border border-slate-200 rounded-xl p-1.5 bg-slate-50">
                      <img
                        src={imageAttachment}
                        alt="Receipt Proof"
                        className="w-full h-24 object-cover rounded-lg"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setImageAttachment(null);
                          setImageError(null);
                        }}
                        className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-rose-500 text-white flex items-center justify-center shadow-md cursor-pointer"
                        title="Remove image"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Modal Bottom Actions */}
            <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-3">
              <Button
                variant="secondary"
                size="md"
                type="button"
                onClick={() => setIsCreateModalOpen(false)}
                disabled={isSaving}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                size="md"
                type="submit"
                disabled={isSaving}
                className="bg-[#33077C] hover:bg-[#280563]"
                icon={
                  isSaving ? (
                    <Loader2 className="w-4 h-4 animate-spin text-white" />
                  ) : (
                    <Check className="w-4 h-4 text-white" />
                  )
                }
              >
                {isSaving
                  ? "Saving..."
                  : editingPaymentIn
                    ? "Update Payment"
                    : "Save Payment"}
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* ========================================================================= */}
      {/* 6. QUICK ADD CUSTOMER MODAL                                               */}
      {/* ========================================================================= */}
      {isQuickCustomerOpen && (
        <Modal
          isOpen={isQuickCustomerOpen}
          onClose={() => setIsQuickCustomerOpen(false)}
          title="Add New Customer"
          subtitle="Create customer record directly from voucher entry"
          maxWidth="md"
          headerGradient={true}
          showBackIcon={true}
          hideCloseButton={true}
          onBack={() => setIsQuickCustomerOpen(false)}
        >
          <form
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              handleCreateQuickCustomer();
            }}
            className="p-2 space-y-4 text-xs sm:text-sm pt-3"
          >
            <div>
              <FormLabel required>Customer Name</FormLabel>
              <input
                type="text"
                value={newCustomerName}
                data-field="quickName"
                onChange={(e) => {
                  setNewCustomerName(e.target.value);
                  quickFE.clearError("quickName");
                }}
                placeholder="e.g. Acme Technologies Pvt Ltd"
                className={FORM_INPUT_CLS}
              />
              <FormError message={quickFE.errors.quickName} />
            </div>

            <div>
              <FormLabel>Company / Firm Name</FormLabel>
              <input
                type="text"
                value={newCustomerCompany}
                onChange={(e) => setNewCustomerCompany(e.target.value)}
                placeholder="e.g. Acme Group"
                className={FORM_INPUT_CLS}
              />
            </div>

            <div>
              <FormLabel>Phone Number</FormLabel>
              <input
                type="text"
                value={newCustomerPhone}
                data-field="quickPhone"
                onChange={(e) => {
                  setNewCustomerPhone(e.target.value);
                  quickFE.clearError("quickPhone");
                }}
                placeholder="Enter phone number"
                className={FORM_INPUT_CLS}
              />
              <FormError message={quickFE.errors.quickPhone} />
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
              <Button
                variant="secondary"
                size="md"
                type="button"
                onClick={() => setIsQuickCustomerOpen(false)}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                size="md"
                type="submit"
                className="bg-[#33077C] hover:bg-[#280563]"
              >
                Save Customer
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* ========================================================================= */}
      {/* 7. ADD BANK ACCOUNT MODAL                                                 */}
      {/* ========================================================================= */}
      <AddBankAccountModal
        isOpen={isAddBankModalOpen}
        onClose={() => setIsAddBankModalOpen(false)}
        hasExistingBanks={bankOptions.length > 0}
        onCreated={(bankName, createdBank) => {
          const nextBanks = banks.some((b) => b.id === createdBank.id)
            ? banks
            : [...banks, createdBank];
          const resolvedLabel =
            buildOrganizationBankOptions(nextBanks).find(
              (o) => o.id === createdBank.id,
            )?.value || bankName;
          setFormPaymentType(resolvedLabel as PaymentInType);
          payFE.clearError("paymentType");
        }}
      />

      {/* ========================================================================= */}
      {/* 8. VIEW RECEIPT VOUCHER MODAL                                            */}
      {/* ========================================================================= */}
      {isViewReceiptModalOpen && selectedPaymentIn && (
        <Modal
          isOpen={isViewReceiptModalOpen}
          onClose={() => {
            setIsViewReceiptModalOpen(false);
            setSelectedPaymentIn(null);
          }}
          title={`Payment Receipt Voucher #${selectedPaymentIn.receiptNo}`}
          subtitle="Official receipt record breakdown"
          maxWidth="lg"
          headerGradient={true}
          showBackIcon={true}
          hideCloseButton={true}
          onBack={() => {
            setIsViewReceiptModalOpen(false);
            setSelectedPaymentIn(null);
          }}
        >
          <div className="space-y-6 text-xs sm:text-sm p-2">
            <div className="bg-purple-50/70 border-2 border-[#33077C]/20 rounded-2xl p-6 text-center">
              <div className="text-xs font-bold text-[#33077C] uppercase tracking-wider">
                Amount Received
              </div>
              <div className="text-4xl font-black text-[#33077C] mt-1.5">
                ₹{" "}
                {selectedPaymentIn.receivedAmount.toLocaleString("en-IN", {
                  minimumFractionDigits: 2,
                })}
              </div>
              <div className="text-xs sm:text-sm text-slate-500 font-medium italic mt-1.5">
                {numberToWords(selectedPaymentIn.receivedAmount)}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200">
                <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                  Customer Name
                </div>
                <div className="font-bold text-base text-slate-900 mt-1">
                  {selectedPaymentIn.partyName}
                </div>
                {selectedPaymentIn.customerCompany && (
                  <div className="text-slate-500 text-xs mt-0.5">
                    {selectedPaymentIn.customerCompany}
                  </div>
                )}
                {selectedPaymentIn.customerPhone && (
                  <div className="text-slate-400 text-xs mt-0.5">
                    {selectedPaymentIn.customerPhone}
                  </div>
                )}
              </div>

              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-slate-500">Receipt No:</span>
                  <span className="font-bold text-slate-900">
                    #{selectedPaymentIn.receiptNo}
                  </span>
                </div>
                {selectedPaymentIn.paymentInManualNo && (
                  <div className="flex justify-between">
                    <span className="text-slate-500">Payment In No:</span>
                    <span className="font-bold text-slate-900">
                      {selectedPaymentIn.paymentInManualNo}
                    </span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-slate-500">Date:</span>
                  <span className="font-bold text-slate-900">
                    {isoToDdmmyyyy(selectedPaymentIn.date)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Payment Mode:</span>
                  <span className="font-bold text-emerald-700">
                    {selectedPaymentIn.paymentType}
                  </span>
                </div>
                {selectedPaymentIn.invoiceNo && (
                  <div className="flex justify-between">
                    <span className="text-slate-500">Linked Invoice:</span>
                    <span className="font-bold text-[#33077C]">
                      {selectedPaymentIn.invoiceNo}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {selectedPaymentIn.description && (
              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200">
                <div className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">
                  Remarks / Description
                </div>
                <div className="text-slate-800 font-medium">
                  {selectedPaymentIn.description}
                </div>
              </div>
            )}

            {selectedPaymentIn.imageAttachment && (
              <div>
                <div className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
                  Attached Receipt Proof
                </div>
                <img
                  src={selectedPaymentIn.imageAttachment}
                  alt="Proof"
                  className="max-h-56 rounded-2xl border border-slate-200 object-contain shadow-xs"
                />
              </div>
            )}

            <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
              <Button
                variant="secondary"
                size="md"
                type="button"
                onClick={() => {
                  setIsViewReceiptModalOpen(false);
                  handleOpenEditModal(selectedPaymentIn);
                }}
                icon={<Pencil className="w-4 h-4" />}
              >
                Edit
              </Button>
              <Button
                variant="primary"
                size="md"
                type="button"
                onClick={() => handlePrintReceipt(selectedPaymentIn)}
                icon={<Printer className="w-4 h-4" />}
                className="bg-[#33077C] hover:bg-[#280563]"
              >
                Print Receipt
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* ========================================================================= */}
      {/* 9. PAYMENT HISTORY / AUDIT MODAL                                          */}
      {/* ========================================================================= */}
      {historyPaymentIn && (
        <Modal
          isOpen={Boolean(historyPaymentIn)}
          onClose={() => setHistoryPaymentIn(null)}
          title={`Payment History - Receipt #${historyPaymentIn.receiptNo}`}
          maxWidth="md"
          subtitle="Complete lifecycle progression and timeline audit log"
          headerGradient={true}
          showBackIcon={true}
          hideCloseButton={true}
          onBack={() => setHistoryPaymentIn(null)}
        >
          <HistoryTimelineView
            eyebrow="Receipt No"
            title={`#${historyPaymentIn.receiptNo}`}
            subtitle={historyPaymentIn.partyName}
            amount={{
              label: "Amount Received",
              value: `₹${Number(historyPaymentIn.receivedAmount || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}`,
            }}
            badges={[
              {
                label: historyPaymentIn.status || "Completed",
                tone:
                  historyPaymentIn.status === "Cancelled"
                    ? "danger"
                    : historyPaymentIn.status === "Pending" ||
                        historyPaymentIn.status === "In Process"
                      ? "warning"
                      : "success",
              },
              { label: String(historyPaymentIn.paymentType), tone: "primary" },
            ]}
            facts={[
              {
                label: "Receipt Date",
                value: isoToDdmmyyyy(historyPaymentIn.date),
              },
              {
                label: "Payment In No",
                value: historyPaymentIn.paymentInManualNo,
              },
              { label: "Invoice", value: historyPaymentIn.invoiceNo },
              { label: "Reference No", value: historyPaymentIn.referenceNo },
              { label: "Firm", value: historyPaymentIn.firmName },
              {
                label: "Sales Rep",
                value: historyPaymentIn.salesRepresentativeName,
              },
            ]}
            events={[
              {
                title: "Payment-In Recorded",
                at: historyPaymentIn.createdAt || historyPaymentIn.date,
                tone: "primary",
                description: `Payment received from ${historyPaymentIn.partyName}.`,
                details: [
                  {
                    label: "Date",
                    value: isoToDdmmyyyy(historyPaymentIn.date),
                  },
                  {
                    label: "Mode",
                    value: String(historyPaymentIn.paymentType),
                  },
                  { label: "Reference", value: historyPaymentIn.referenceNo },
                ],
              },
              ...(historyPaymentIn.invoiceNo
                ? [
                    {
                      title: "Applied to Invoice",
                      tone: "info" as const,
                      description: `Receipt settled against invoice ${historyPaymentIn.invoiceNo}.`,
                    },
                  ]
                : []),
              {
                title: "Receipt Voucher Generated",
                at:
                  historyPaymentIn.updatedAt &&
                  historyPaymentIn.updatedAt !== historyPaymentIn.createdAt
                    ? historyPaymentIn.updatedAt
                    : undefined,
                tone:
                  historyPaymentIn.status === "Cancelled"
                    ? "danger"
                    : "success",
                description: `Voucher #${historyPaymentIn.receiptNo} marked as ${historyPaymentIn.status || "Completed"}.`,
              },
              ...(historyPaymentIn.description || historyPaymentIn.notes
                ? [
                    {
                      title: "Remarks",
                      tone: "muted" as const,
                      description: `"${historyPaymentIn.description || historyPaymentIn.notes}"`,
                    },
                  ]
                : []),
            ]}
            recordId={historyPaymentIn.id}
            updatedAt={historyPaymentIn.updatedAt}
            onClose={() => setHistoryPaymentIn(null)}
          />
        </Modal>
      )}

      {/* Delete Confirmation Modal */}
      <DeleteConfirmationModal
        variant="centered"
        isOpen={isDeleteModalOpen}
        onClose={() => {
          if (!isDeletingPayment) {
            setIsDeleteModalOpen(false);
            setDeleteTargetPayment(null);
            setDeletePaymentError(null);
          }
        }}
        onConfirm={handleConfirmDeletePayment}
        entityName="Payment In"
        recordName={
          deleteTargetPayment?.receiptNo
            ? `#${deleteTargetPayment.receiptNo}`
            : undefined
        }
        isLoading={isDeletingPayment}
        error={deletePaymentError}
      />

      {/* ==========================================
          PAYMENT-IN SETTINGS SIDE DRAWER
         ========================================== */}
      {isSettingsDrawerOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <div className="fixed inset-0 z-[9999] flex justify-end font-sans">
            {/* Backdrop */}
            <div
              className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity animate-in fade-in"
              onClick={() => setIsSettingsDrawerOpen(false)}
            />

            {/* Drawer Panel */}
            <div className="relative w-full max-w-sm sm:max-w-md bg-white shadow-2xl h-full flex flex-col z-10 animate-in slide-in-from-right duration-200">
              {/* Drawer Header */}
              <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
                <h3 className="text-sm sm:text-base font-bold text-slate-900">
                  Payment-In Settings
                </h3>
                <button
                  type="button"
                  onClick={() => setIsSettingsDrawerOpen(false)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5 stroke-[2]" />
                </button>
              </div>

              {/* Drawer Content */}
              <div className="flex-1 overflow-y-auto">
                {/* Category: General Header Bar */}
                <div className="bg-slate-100/70 px-5 py-2">
                  <span className="text-xs font-semibold text-slate-700">
                    General
                  </span>
                </div>

                {/* Items List matching reference image */}
                <div className="px-5 py-3 space-y-4">
                  <label className="flex items-center gap-3 cursor-pointer select-none group text-slate-700 hover:text-slate-900">
                    <input
                      type="checkbox"
                      checked={discountDuringPayments}
                      onChange={(e) => handleToggleDiscount(e.target.checked)}
                      className="w-4 h-4 rounded border-slate-300 text-[#33077C] focus:ring-[#33077C] accent-[#33077C] cursor-pointer"
                    />
                    <span className="text-xs sm:text-[13px] font-medium flex items-center gap-1.5 flex-1">
                      Discount during Payments
                      <span
                        title="Enable cash discount or rebate deduction during receipt settlement"
                        className="inline-flex text-slate-400 hover:text-slate-600 transition-colors cursor-help"
                      >
                        <Info className="w-3.5 h-3.5" />
                      </span>
                    </span>
                  </label>

                  <label className="flex items-center gap-3 cursor-pointer select-none group text-slate-700 hover:text-slate-900">
                    <input
                      type="checkbox"
                      checked={linkPaymentsToInvoices}
                      onChange={(e) => handleToggleLinkPayments(e.target.checked)}
                      className="w-4 h-4 rounded border-slate-300 text-[#33077C] focus:ring-[#33077C] accent-[#33077C] cursor-pointer"
                    />
                    <span className="text-xs sm:text-[13px] font-medium flex items-center gap-1.5 flex-1">
                      Link Payments to Invoices
                      <span
                        title="Map customer receipts against specific outstanding sales invoices"
                        className="inline-flex text-slate-400 hover:text-slate-600 transition-colors cursor-help"
                      >
                        <Info className="w-3.5 h-3.5" />
                      </span>
                    </span>
                  </label>
                </div>
              </div>

              {/* Drawer Footer with "More Settings" */}
              <div className="p-4 border-t border-slate-200 bg-slate-50/60 flex items-center justify-center">
                <button
                  type="button"
                  onClick={() => {
                    setIsSettingsDrawerOpen(false);
                    navigate("/settings?tab=transaction");
                  }}
                  className="inline-flex items-center gap-2 text-xs sm:text-[13px] font-bold text-slate-700 hover:text-[#33077C] transition-colors cursor-pointer py-1 px-3"
                >
                  <Settings className="w-4 h-4 stroke-[2]" />
                  <span>More Settings</span>
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};

export default PaymentInView;
