import { ProductStockLabel } from "../../../components/common/ProductStockLabel";
import { attachStockQty } from "../../../utils/stockDisplay";
import {
  computeNegativeStockLineErrors,
  computeSaleLineFromStock,
  fetchSalesPickerStocks,
  filterAvailableBatchesForSale,
  isServiceStockItem,
  mapStockApiItemToSalesPickerProduct,
  syncMirroredLineDiscounts,
} from "../../../utils/salesStockPricing";
import { useStopSaleOnNegativeStock } from "../../../hooks/useStopSaleOnNegativeStock";
import { useSyncedItemSettings } from "../../../hooks/useSyncedItemSettings";
import { CommonTableHead } from "../../../components/common/CommonTableHead";
import { ManualDocNumberInput } from "../../../components/common/ManualDocNumberInput";
import { CustomerSearchableSelect } from "../../../components/common/paginated-select";
import { DocumentLineageBadges } from "../../../components/common/DocumentLineageBadges";
import {
  getConversionState,
  resolveDocumentConvertedAt,
  resolveConvertedTarget,
} from "../../../utils/salesDocumentWorkflow";
import { resolveDocumentNumberPreview } from "../../../utils/documentNumbering";
import React, {
  useState,
  useMemo,
  useEffect,
  useRef,
  useCallback,
} from "react";
import {
  FileText,
  Plus,
  Search,
  Filter,
  Eye,
  Pencil,
  Printer,
  Trash2,
  CheckCircle2,
  Clock,
  AlertCircle,
  XCircle,
  IndianRupee,
  TrendingUp,
  TrendingDown,
  Calendar,
  Building2,
  User,
  ArrowRight,
  MoreVertical,
  X,
  Check,
  Download,
  Share2,
  Forward,
  RotateCcw,
  Sparkles,
  ChevronDown,
  ShoppingBag,
  ShoppingCart,
  Ban,
  Calculator,
  Settings,
  Image as ImageIcon,
  FileUp,
  FileEdit,
  AlignLeft,
  Paperclip,
  PlusCircle,
  ArrowLeft,
  Receipt,
  FileSpreadsheet,
  Loader2,
  Phone,
  Truck,
} from "lucide-react";
import {
  useSalesManagementStore,
  SaleProductItem,
  SalesCustomer,
  SaleTransaction,
  InventoryStockItem,
} from "../../../store/useSalesManagementStore";
import { Button } from "../../../components/common/Button";
import { Modal } from "../../../components/common/Modal";
import { DeleteConfirmationModal } from "../../../components/common/DeleteConfirmationModal";
import { Pagination } from "../../../components/common/Pagination";
import { SearchBar } from "../../../components/common/SearchBar";
import { FilterDropdown } from "../../../components/common/FilterDropdown";
import { toast } from "../../../utils/toast";
import { useBillDraft } from "../../../hooks/useBillDraft";
import { DraftSyncIndicator, ResumeDraftBanner } from "../utils/BillDraftUi";
import { DRAFT_MODULES } from "../../../utils/documentDraft";
import {
  loadDraftCustomer,
  loadDraftProducts,
} from "../../../utils/documentDraftRestore";
import { fetchAllReportRows, runReport } from "../../../utils/reportData";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  printBusinessDocument,
  printTableReport,
  downloadBusinessDocument,
  DocumentPrintOptions,
  formatDocumentDiscountCell,
  formatDocumentTaxCell,
} from "../../../utils/printUtils";
import { useCompanyDocumentProfile } from "../../../hooks/useCompanyDocumentProfile";
import { useMultiFirmEnabled } from "../../../hooks/useMultiFirmEnabled";
import { useSaleTaxConfig } from "../../../hooks/useSaleTaxConfig";
import {
  FirmSelectField,
  useActiveFirms,
  resolveFirmDocumentProfile,
  resolveRecordFirmDocument,
  hydrateRecordFirmDetails,
} from "./FirmSelectField";
import { exportTableToExcel } from "../../../utils/excelExport";
import { SaleActionDropdown, ActionIconBadge } from "../utils/SaleActionDropdown";
import {
  DocumentSharePopover,
  formatProformaInvoiceShare,
} from "../../../utils/shareUtils";
import {
  commerceProformaApi,
  mapApiProformaToSaleProforma,
  mapSaleProformaToPayload,
  ProformaFilterParams,
  customerApi,
  mapApiCustomerToSalesCustomer,
  stockApi,
  mapApiStockToInventoryStockItem,
  unpackProducts,
  ExtendedProformaItem,
  SaleProformaInvoice,
  UUID_REGEX,
  ApiStockBatch,
  isProductActive,
  useGetNumberingSettingsQuery,
} from "../../../api";
import { useAppDispatch } from "../../../hooks/redux";
import { baseApi } from "../../../api/baseApi";
import { store } from "../../../store/store";
import {
  isValidIndianPhone,
  normalizeIndianPhoneTo10Digits,
  sanitizeHsnCodeInput,
} from "../../../utils/validation";
import {
  commerceSaleOrderApi,
  SaleOrderRecord,
  mapSaleOrderRecordToPayload,
} from "../../../api/commerce/saleOrderApi";
import {
  commerceDeliveryChallanApi,
  DeliveryChallanRecord,
  mapDeliveryChallanRecordToPayload,
} from "../../../api/commerce/deliveryChallanApi";
import { commerceInvoiceApi } from "../../../api/commerce/invoiceApi";
import {
  syncConvertedOrderToStorage,
  syncConvertedInvoiceToStorage,
  syncConvertedChallanToStorage,
  syncProformaStatusInStorage,
  recordDocumentConversion,
  inferDocType,
  initializeWorkflowIntegrity,
} from "../../../utils/salesDocumentWorkflow";
import {
  FormLabel,
  FORM_INPUT_CLS,
  FORM_SELECT_CLS,
  FORM_TEXTAREA_CLS,
  getFormInputCls,
  handleNonNegativeKeyDown,
} from "../utils/formUtils";
import {
  calculateLineItem,
  calculateDocumentTotals,
  determineGstType,
  parseTaxRate,
  round2,
} from "../../../utils/financialCalculations";
import {
  FieldErrors,
  checkDateNotBefore,
  checkRequiredDate,
  checkRequiredSelection,
  checkTotalConsistency,
  extractApiFieldErrors,
  extractApiStockErrorMessages,
  fieldAttr,
  getApiErrorMessage,
  isStockRejectionApiError,
  isUuid,
  useFieldErrors,
  useRevalidateAfterSubmit,
  useSubmitGuard,
  validateLineItems,
} from "../../../utils/formValidation";
import { useBatchStock } from "../../../hooks/useBatchStock";
import { FormError } from "../../../components/common/FormError";
import { ImageAttachmentBox } from "../utils/ImageAttachmentBox";

const PRODUCT_PICK_MSG = "Please choose the product from the list.";

/** Maps backend field paths (e.g. `items.0.quantity`) onto this form's error keys. */
const mapApiFieldsToForm = (
  apiErrors: FieldErrors,
  rowIndexes: number[],
): FieldErrors => {
  const lineField: Record<string, string> = {
    productId: "product",
    quantity: "quantity",
    unitPrice: "price",
    discountPercent: "discountPercent",
    discountAmount: "discountAmount",
    taxPercent: "taxPercent",
  };
  const topLevel: Record<string, string> = {
    customerId: "customerId",
    date: "date",
    validUntil: "validUntil",
    items: "items",
  };
  const out: FieldErrors = {};
  Object.entries(apiErrors).forEach(([path, message]) => {
    const m = path.match(/^items\.(\d+)\.(\w+)$/);
    if (m) {
      const row = rowIndexes[Number(m[1])] ?? Number(m[1]);
      const f = lineField[m[2]];
      if (f === "quantity" && /stock|insufficient|available/i.test(message)) {
        out[`items.${row}.quantity`] =
          "Not enough stock is available in this batch. Please reduce the quantity.";
      } else if (f) out[`items.${row}.${f}`] = message;
      else out.items = message;
    } else if (topLevel[path]) out[topLevel[path]] = message;
  });
  return out;
};

/**
 * Pure validation for the proforma invoice form. Returns an error map (empty = valid).
 * Proforma lines require a real product id (the API payload needs one), resolved by `ctx.resolveProductId`.
 */
const validateProformaForm = (
  form: {
    partyName: string;
    customerId?: string | null;
    date: string;
    validUntil?: string;
    withGst?: boolean;
    gstType?: "intra_state" | "inter_state";
    items: ExtendedProformaItem[];
  },
  ctx: {
    isInclusive: boolean;
    finalAmount: number;
    roundOff: number;
    resolveProductId: (it: ExtendedProformaItem) => string | undefined;
  },
): FieldErrors => {
  const errors: FieldErrors = {};
  if (!form.partyName?.trim() && !form.customerId) {
    errors.customerId = checkRequiredSelection("", "customer") as string;
  }
  const dateErr = checkRequiredDate(form.date, "invoice date");
  if (dateErr) errors.date = dateErr;
  else {
    const e = checkDateNotBefore(
      form.validUntil,
      form.date,
      "valid-until date",
      "invoice date",
    );
    if (e) errors.validUntil = e;
  }

  const isReal = (i: ExtendedProformaItem) =>
    !!i.productName?.trim() || Number(i.unitPrice) > 0;
  const realRows = form.items.filter(isReal);
  if (realRows.length === 0) {
    errors.items = "Please add at least one item before saving.";
    return errors;
  }
  const lines = form.items.map((it) =>
    isReal(it)
      ? {
          productId: ctx.resolveProductId(it) || "",
          productName: it.productName,
          quantity: it.quantity,
          unitPrice: it.unitPrice,
          discountPercent: it.discountPercent,
          discountAmount: it.discountAmount,
          taxPercent: it.taxPercent,
        }
      : {},
  );
  Object.assign(
    errors,
    validateLineItems(lines, {
      requireProduct: false,
      allowZeroPrice: true,
      priceKey: "unitPrice",
    }),
  );
  form.items.forEach((it, i) => {
    if (
      isReal(it) &&
      !errors[`items.${i}.product`] &&
      !ctx.resolveProductId(it)
    ) {
      errors[`items.${i}.product`] = PRODUCT_PICK_MSG;
    }
  });

  if (Object.keys(errors).length === 0) {
    const expected = round2(
      realRows.reduce(
        (sum, it) => {
          const useAmt =
            it.discountType === "amount" ||
            (Number(it.discountAmount) > 0 && Number(it.discountPercent) === 0);
          return (
            sum +
            calculateLineItem(
              {
                quantity: it.quantity,
                unitPrice: it.unitPrice,
                discountPercent: useAmt ? 0 : it.discountPercent,
                discountAmount: useAmt ? it.discountAmount : 0,
                taxPercent: it.taxPercent,
                isTaxInclusive: ctx.isInclusive,
              },
              { withGst: form.withGst !== false, gstType: form.gstType },
            ).lineTotal
          );
        },
        0,
      ),
    );
    const totalErr = checkTotalConsistency(
      expected,
      round2(ctx.finalAmount - ctx.roundOff),
      "invoice total",
      0.01 * realRows.length + 0.05,
    );
    if (totalErr) errors.total = totalErr;
  }
  return errors;
};
import { AddCustomerModal } from "./AddCustomerModal";
import { AddItemModal } from "../inventory/AddItemModal";
import { DateInput } from "../../../components/common/DateInput";
import { GstConfigurationBar } from "./sales-invoice/GstConfigurationBar";
import {
  SalesDocumentItemsTable,
  type SalesDocumentLineItem,
} from "./SalesDocumentItemsTable";
import { SalesDocumentSummaryPanel } from "./SalesDocumentSummaryPanel";

// Helper for dd/mm/yyyy <-> YYYY-MM-DD
const isoToDdmmyyyy = (iso?: string): string => {
  if (!iso) return "";
  const parts = iso.split("-");
  if (parts.length === 3) {
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }
  return iso;
};

const ddmmyyyyToIso = (dmy?: string): string => {
  if (!dmy) return "";
  const parts = dmy.split("/");
  if (parts.length === 3 && parts[2].length === 4) {
    return `${parts[2]}-${parts[1].padStart(2, "0")}-${parts[0].padStart(2, "0")}`;
  }
  return dmy;
};

const formatDateTime = (
  dateStr?: string | null,
): { date: string; time: string; full: string } | null => {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return null;

  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = d.getFullYear();

  let hours = d.getHours();
  const minutes = String(d.getMinutes()).padStart(2, "0");
  const ampm = hours >= 12 ? "PM" : "AM";
  hours = hours % 12 || 12;
  const hh = String(hours).padStart(2, "0");

  return {
    date: `${dd}/${mm}/${yyyy}`,
    time: `${hh}:${minutes} ${ampm}`,
    full: `${dd}/${mm}/${yyyy} ${hh}:${minutes} ${ampm}`,
  };
};

const getInitials = (name?: string, fallback: string = "PR"): string => {
  if (!name) return fallback;
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return fallback;
};

const STATE_OPTIONS = [
  "Select State",
  "33-Tamil Nadu",
  "29-Karnataka",
  "27-Maharashtra",
  "32-Kerala",
  "36-Telangana",
  "37-Andhra Pradesh",
  "07-Delhi",
  "24-Gujarat",
  "19-West Bengal",
  "09-Uttar Pradesh",
  "08-Rajasthan",
  "03-Punjab",
  "23-Madhya Pradesh",
  "Other",
];

const PERIOD_FILTER_OPTIONS = [
  { label: "All Time", value: "all" },
  { label: "Today", value: "today" },
  { label: "This Week", value: "this_week" },
  { label: "This Month", value: "this_month" },
  { label: "Last Month", value: "last_month" },
  { label: "This Quarter", value: "this_quarter" },
  { label: "This Year", value: "this_year" },
];

const checkDateMatchesPeriod = (dateStr?: string, period?: string): boolean => {
  if (!period || period === "all" || period === "All Time") return true;
  if (!dateStr) return false;
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return true;

  const now = new Date();
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const itemDay = new Date(d.getFullYear(), d.getMonth(), d.getDate());

  switch (period) {
    case "today":
      return itemDay.getTime() === startOfDay.getTime();
    case "this_week": {
      const dayOfWeek = now.getDay();
      const firstDayOfWeek = new Date(startOfDay);
      firstDayOfWeek.setDate(startOfDay.getDate() - dayOfWeek);
      return itemDay >= firstDayOfWeek && itemDay <= now;
    }
    case "this_month":
      return (
        d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth()
      );
    case "last_month": {
      const lastMonth = now.getMonth() === 0 ? 11 : now.getMonth() - 1;
      const lastMonthYear =
        now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear();
      return d.getFullYear() === lastMonthYear && d.getMonth() === lastMonth;
    }
    case "this_quarter": {
      const currentQuarter = Math.floor(now.getMonth() / 3);
      const itemQuarter = Math.floor(d.getMonth() / 3);
      return (
        d.getFullYear() === now.getFullYear() && currentQuarter === itemQuarter
      );
    }
    case "this_year":
      return d.getFullYear() === now.getFullYear();
    default:
      return true;
  }
};

const STATUS_FILTER_OPTIONS = [
  { label: "All Statuses", value: "ALL" },
  { label: "Open", value: "Open", dotColor: "#f59e0b" },
  { label: "Converted", value: "Converted", dotColor: "#10b981" },
  { label: "Cancelled", value: "Cancelled", dotColor: "#ef4444" },
];

export interface TableColumnSettings {
  showItemCategory: boolean;
  showItemCode: boolean;
  showHsnSac: boolean;
  showDescription: boolean;
  showDiscount: boolean;
}

export interface ProformaTabItem {
  id: string;
  title: string;
  num: number;
  formData: {
    customerId: string;
    partyName: string;
    firmId?: string;
    firmName?: string;
    customerPhone: string;
    customerEmail: string;
    customerCompany: string;
    billingAddress: string;
    proformaNo: string;
    proformaInvoiceManualNo: string;
    referenceNo: string;
    date: string;
    validUntil: string;
    stateOfSupply: string;
    withGst: boolean;
    gstType: "intra_state" | "inter_state";
    items: ExtendedProformaItem[];
    notes: string;
    terms: string;
  };
  editingProforma?: SaleProformaInvoice | null;
  enableRoundOff?: boolean;
  manualRoundOff?: number | null;
  columnSettings?: TableColumnSettings;
}

interface ProformaInvoiceViewProps {
  initialMode?: "list" | "form";
}

export const ProformaInvoiceView: React.FC<ProformaInvoiceViewProps> = ({
  initialMode = "list",
}) => {
  const companyProfile = useCompanyDocumentProfile();
  const multiFirmEnabled = useMultiFirmEnabled();
  const { enableGst, enablePlaceOfSupply } = useSaleTaxConfig();
  const { firms: activeFirms } = useActiveFirms();
  const navigate = useNavigate();
  const { saveCustomer, saveSale } = useSalesManagementStore();

  const dispatch = useAppDispatch();
  const [liveProformas, setLiveProformas] = useState<SaleProformaInvoice[]>([]);
  const [isApiConnected, setIsApiConnected] = useState<boolean | null>(null);
  const [isApiLoading, setIsApiLoading] = useState(false);
  const [apiErrorMessage, setApiErrorMessage] = useState<string | null>(null);
  const [totalApiRecords, setTotalApiRecords] = useState<number | null>(null);
  const [apiSummary, setApiSummary] = useState<NonNullable<
    Awaited<ReturnType<typeof commerceProformaApi.getProformas>>["summary"]
  > | null>(null);
  const [totalApiPages, setTotalApiPages] = useState<number | null>(null);
  const [liveCustomers, setLiveCustomers] = useState<SalesCustomer[]>([]);
  // Customers shown in the UI come only from the Commerce customers API
  const customers = liveCustomers;
  const [liveStocks, setLiveStocks] = useState<InventoryStockItem[]>([]);
  const [liveProducts, setLiveProducts] = useState<any[]>([]);
  const [liveBatches, setLiveBatches] = useState<ApiStockBatch[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const fe = useFieldErrors();
  const { runOnce } = useSubmitGuard();
  const { enforceStopSale } = useStopSaleOnNegativeStock();
  const [itemSettings] = useSyncedItemSettings();

  // View Mode: 'list' vs 'form'
  const [viewMode, setViewMode] = useState<"list" | "form">(initialMode);

  useEffect(() => {
    setViewMode(initialMode);
  }, [initialMode]);

  // Search & Filters
  const [searchParams] = useSearchParams();
  const [pendingSearch, setPendingSearch] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [pendingPeriod, setPendingPeriod] = useState("all");
  const [appliedPeriod, setAppliedPeriod] = useState("all");
  const [pendingStatus, setPendingStatus] = useState("ALL");
  const [appliedStatus, setAppliedStatus] = useState("ALL");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);

  useEffect(() => {
    const q = searchParams.get("search");
    if (q) {
      setPendingSearch(q);
      setAppliedSearch(q);
    }
  }, [searchParams]);

  // Helper to map UI period names to OpenAPI period values
  const mapPeriodToApiPeriod = (periodStr: string): string => {
    const norm = periodStr.toLowerCase().replace(/\s+/g, "_");
    if (norm.includes("last") && norm.includes("month")) return "last_month";
    if (norm.includes("month")) return "this_month";
    if (norm.includes("week")) return "this_week";
    if (norm.includes("today")) return "today";
    if (norm.includes("quarter")) return "this_quarter";
    if (norm.includes("year")) return "this_year";
    if (norm.includes("all")) return "all";
    return norm || "all";
  };

  // Dropdowns & Action Menu
  const [activeDropdownId, setActiveDropdownId] = useState<string | null>(null);
  const [dropdownPos, setDropdownPos] = useState<{
    top?: number;
    bottom?: number;
    right: number;
  } | null>(null);
  const [activeConvertDropdownId, setActiveConvertDropdownId] = useState<
    string | null
  >(null);
  const [convertDropdownPos, setConvertDropdownPos] = useState<{
    top?: number;
    bottom?: number;
    right: number;
  } | null>(null);

  // Delete Modal State
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [deleteTargetProforma, setDeleteTargetProforma] = useState<{
    id: string;
    proformaNo: string;
  } | null>(null);
  const [isDeletingProforma, setIsDeletingProforma] = useState(false);
  const [deleteProformaError, setDeleteProformaError] = useState<string | null>(
    null,
  );

  // Preview / Print Modal
  const [previewProforma, setPreviewProforma] =
    useState<SaleProformaInvoice | null>(null);

  // Dynamic Table Column Customization State
  const [columnSettings, setColumnSettings] = useState<TableColumnSettings>({
    showItemCategory: false,
    showItemCode: false,
    showHsnSac: false,
    showDescription: false,
    showDiscount: true,
  });
  const [showColumnCustomizePopover, setShowColumnCustomizePopover] =
    useState(false);

  // Price tax mode: without_tax or with_tax
  const [priceTaxMode, setPriceTaxMode] = useState<"Without Tax" | "With Tax">(
    "Without Tax",
  );

  // Bottom action toggles
  const [showTermsSection, setShowTermsSection] = useState(true);
  const [showDescriptionSection, setShowDescriptionSection] = useState(false);
  const [showImageSection, setShowImageSection] = useState(false);
  const [showDocumentSection, setShowDocumentSection] = useState(false);
  const [attachedImageName, setAttachedImageName] = useState<string | null>(
    null,
  );
  const [attachedDocName, setAttachedDocName] = useState<string | null>(null);

  // Round off
  const [enableRoundOff, setEnableRoundOff] = useState(true);
  const [manualRoundOff, setManualRoundOff] = useState<number | null>(null);

  // Customer Creation Modal
  const [isAddCustomerModalOpen, setIsAddCustomerModalOpen] = useState(false);

  // Add Item / Product Modal & Searchable Product Dropdown
  const [isAddItemModalOpen, setIsAddItemModalOpen] = useState(false);
  const [activeItemRowIndex, setActiveItemRowIndex] = useState<number | null>(
    null,
  );
  const [openProductDropdownRow, setOpenProductDropdownRow] = useState<
    number | null
  >(null);
  const [productSearchQuery, setProductSearchQuery] = useState("");
  const productDropdownRef = useRef<HTMLDivElement>(null);
  const productSearchTimerRef = useRef<any>(null);

  // Valid Upto Days (15 - 120 Days)
  const [validUptoDays, setValidUptoDays] = useState<string>("30");

  // Form State
  const [editingProforma, setEditingProforma] =
    useState<SaleProformaInvoice | null>(null);
  const [partySearchOpen, setPartySearchOpen] = useState(false);
  const [partySearchQuery, setPartySearchQuery] = useState("");
  const partySelectRef = useRef<HTMLDivElement>(null);
  const [showShareFooterMenu, setShowShareFooterMenu] = useState(false);

  // Fetch Proforma Invoices from Live Commerce API
  const isFetchingRef = useRef(false);
  const fetchProformas = useCallback(
    async (
      pageNo: number = page,
      size: number = pageSize,
      searchQuery: string = appliedSearch,
      statusVal: string = appliedStatus,
      periodVal: string = appliedPeriod,
    ) => {
      if (isFetchingRef.current) return;
      isFetchingRef.current = true;
      setIsApiLoading(true);
      setApiErrorMessage(null);

      const params: ProformaFilterParams = {
        page_no: pageNo,
        page_size: size,
        pagination_required: true,
        sortOrder: "desc",
      };

      if (searchQuery.trim()) {
        params.search = searchQuery.trim();
      }
      if (statusVal && statusVal !== "ALL") {
        params.status = statusVal;
      }
      if (periodVal) {
        params.period = mapPeriodToApiPeriod(periodVal);
      }

      try {
        const response = await commerceProformaApi.getProformas(params);
        if (response && (response.success || response.data)) {
          const list = Array.isArray(response.data) ? response.data : [];
          const mapped = list.map(mapApiProformaToSaleProforma);

          // Deduplicate any twin Proforma records created within 15s for the same customer & amount during Estimate conversion
          const duplicateIdsToDelete: string[] = [];
          const deduped = mapped.filter((item, idx, arr) => {
            const itemHasLineage =
              String(item.notes || "").includes("Converted from Estimate") ||
              String(item.referenceNo || "")
                .toUpperCase()
                .startsWith("EST-");
            if (itemHasLineage) return true;

            const itemTime = new Date(item.createdAt || item.date).getTime();
            const twinWithLineage = arr.find((other, otherIdx) => {
              if (otherIdx === idx) return false;
              const sameCustomer =
                (item.customerId &&
                  other.customerId &&
                  item.customerId === other.customerId) ||
                (item.partyName &&
                  other.partyName &&
                  item.partyName.trim().toLowerCase() ===
                    other.partyName.trim().toLowerCase());
              if (!sameCustomer) return false;
              if (Math.abs((item.amount || 0) - (other.amount || 0)) > 0.01)
                return false;
              const otherTime = new Date(
                other.createdAt || other.date,
              ).getTime();
              if (
                isNaN(itemTime) ||
                isNaN(otherTime) ||
                Math.abs(itemTime - otherTime) > 15000
              ) {
                return false;
              }
              return Boolean(
                String(other.notes || "").includes("Converted from Estimate") ||
                String(other.referenceNo || "")
                  .toUpperCase()
                  .startsWith("EST-"),
              );
            });

            if (twinWithLineage) {
              if (item.id && UUID_REGEX.test(item.id)) {
                duplicateIdsToDelete.push(item.id);
              }
              return false;
            }
            return true;
          });

          if (duplicateIdsToDelete.length > 0) {
            duplicateIdsToDelete.forEach((dupId) => {
              commerceProformaApi.deleteProforma(dupId).catch(() => {});
            });
          }

          setLiveProformas(deduped);
          setApiSummary(response.summary ?? null);
          setTotalApiRecords(
            Math.max(
              deduped.length,
              (response.pagination?.totalRecords ?? deduped.length) -
                duplicateIdsToDelete.length,
            ),
          );
          setTotalApiPages(response.pagination?.totalPages ?? 1);
          setIsApiConnected(true);
        } else {
          throw new Error(
            response?.message || "Failed to fetch proforma invoices",
          );
        }
      } catch (err: any) {
        console.warn("Commerce Proformas API notice:", err);
        setIsApiConnected(false);
        setApiErrorMessage(err.message || "Commerce API not reachable");
        setLiveProformas([]);
        setTotalApiRecords(0);
        setTotalApiPages(1);
      } finally {
        setIsApiLoading(false);
        isFetchingRef.current = false;
      }
    },
    [appliedSearch, appliedStatus, appliedPeriod, page, pageSize],
  );

  // Trigger API fetch on filter/page change
  useEffect(() => {
    fetchProformas(page, pageSize, appliedSearch, appliedStatus, appliedPeriod);
  }, [
    fetchProformas,
    page,
    pageSize,
    appliedSearch,
    appliedStatus,
    appliedPeriod,
  ]);

  // Listen for sidebar click event to trigger immediate fresh API fetch
  useEffect(() => {
    const handleSidebarNav = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (
        detail?.path === "/sale-management/sales/proforma" ||
        detail?.id === "sales-hub-proforma" ||
        detail?.id === "billing-proforma"
      ) {
        fetchProformas(
          page,
          pageSize,
          appliedSearch,
          appliedStatus,
          appliedPeriod,
        );
      }
    };
    window.addEventListener("crm:sidebar-navigate", handleSidebarNav);
    return () =>
      window.removeEventListener("crm:sidebar-navigate", handleSidebarNav);
  }, [
    fetchProformas,
    page,
    pageSize,
    appliedSearch,
    appliedStatus,
    appliedPeriod,
  ]);

  // Initialize workflow integrity on mount
  useEffect(() => {
    initializeWorkflowIntegrity();
  }, []);

  // Fetch live products with multi-source fallback (Commerce products, client products, stocks)
  const isFetchingProductsRef = useRef(false);
  const [isLoadingProducts, setIsLoadingProducts] = useState(false);
  const fetchLiveProducts = useCallback(async (searchQuery?: string) => {
    if (isFetchingProductsRef.current) return;
    isFetchingProductsRef.current = true;
    setIsLoadingProducts(true);
    try {
      const { raw, items } = await fetchSalesPickerStocks(searchQuery);
      const mappedStocks = raw.map(mapApiStockToInventoryStockItem);
      if (!searchQuery?.trim()) {
        setLiveProducts(items);
        setLiveStocks(mappedStocks);
      } else if (items.length > 0) {
        setLiveProducts((prev) => {
          const map = new Map<string, any>();
          prev.filter(isProductActive).forEach((p) => map.set(p.id, p));
          items.forEach((p) => map.set(p.id, p));
          return Array.from(map.values());
        });
        setLiveStocks((prev) => {
          const map = new Map<string, InventoryStockItem>();
          prev.forEach((s) => map.set(s.productId || s.id, s));
          mappedStocks.forEach((s) => map.set(s.productId || s.id, s));
          return Array.from(map.values());
        });
      }
    } catch (err) {
      console.warn("Failed to search stocks in ProformaInvoiceView:", err);
    } finally {
      setIsLoadingProducts(false);
      isFetchingProductsRef.current = false;
    }
  }, []);

  // Customers: the list rows already carry customerCode from the proforma API, so they are only fetched when the
  // form opens or when a listed row has no customer code to show (fallback lookup).
  const hasLoadedMasterDataRef = useRef(false);
  const hasLoadedCustomersRef = useRef(false);
  const listNeedsCustomerLookup = liveProformas.some(
    (p) => !(p as any).customerCode,
  );
  useEffect(() => {
    if (hasLoadedCustomersRef.current) return;
    if (viewMode !== "form" && !listNeedsCustomerLookup) return;
    hasLoadedCustomersRef.current = true;

    customerApi
      .getCustomers({ pagination_required: false, page_size: 100 })
      .then((res) => {
        const rawCust = unpackProducts(res);
        if (rawCust.length > 0) {
          const mapped = rawCust.map(mapApiCustomerToSalesCustomer);
          setLiveCustomers(mapped);
        }
      })
      .catch((err) => {
        hasLoadedCustomersRef.current = false;
        console.warn("Customer load:", err);
      });
  }, [viewMode, listNeedsCustomerLookup]);

  // Stocks and batches are live (never cached) and only needed by the item rows, so they are NOT loaded when the form
  // opens. They load on the first product dropdown open, or once the form holds a line item (edit / convert / duplicate).
  const stockDataLoadedRef = useRef(false);
  const batchDataLoadedRef = useRef(false);
  const ensureStocks = useCallback(() => {
    if (stockDataLoadedRef.current) return;
    stockDataLoadedRef.current = true;
    fetchSalesPickerStocks()
      .then(({ raw, items }) => {
        if (raw.length > 0) {
          setLiveStocks(raw.map(mapApiStockToInventoryStockItem));
          setLiveProducts(items);
        }
      })
      .catch((err) => {
        stockDataLoadedRef.current = false;
        console.warn("Stock load error:", err);
      });
  }, []);
  const ensureBatches = useCallback(() => {
    if (batchDataLoadedRef.current) return;
    batchDataLoadedRef.current = true;
    stockApi
      .getStockBatches({ pagination_required: false, page_size: 100 })
      .then((res) => {
        const rawBatches = unpackProducts(res);
        if (rawBatches.length > 0) {
          setLiveBatches(rawBatches);
        }
      })
      .catch((err) => {
        batchDataLoadedRef.current = false;
        console.warn("Stock batches load error:", err);
      });
  }, []);

  // Load products when entering form mode if not already loaded
  useEffect(() => {
    if (viewMode === "form") {
      if (!hasLoadedMasterDataRef.current || liveProducts.length === 0) {
        hasLoadedMasterDataRef.current = true;
        fetchLiveProducts();
      }
    }
  }, [viewMode, fetchLiveProducts, liveProducts.length]);

  // Live products and live customers for selectors (strictly excluding mock customers)
  const availableCustomers = useMemo(() => {
    return liveCustomers;
  }, [liveCustomers]);

  const availableProducts = useMemo(() => {
    const list: Array<{
      productId: string;
      id: string;
      productName: string;
      sku: string;
      unitPrice: number;
      category?: string;
      unit?: string;
      taxPercent?: number;
      hsnCode?: string;
      imageUrl?: string;
      batches: Array<{
        id?: string;
        batchNo: string;
        quantity?: number;
        costPrice?: number;
        sellingPrice?: number;
        expDate?: string;
      }>;
      status?: string;
    }> = [];

    const seenIds = new Set<string>();

    const extractTaxPercent = (rateStr?: string | number): number => {
      if (typeof rateStr === "number") return rateStr;
      if (!rateStr) return 0;
      const numMatch = String(rateStr).match(/(\d+(\.\d+)?)/);
      return numMatch ? parseFloat(numMatch[1]) : 0;
    };

    const sourceStocks = liveStocks;

    const getBatchesForProduct = (
      productId: string,
      productCodeOrSku?: string,
      productName?: string,
      rawStockBatches?: any[],
    ) => {
      const resultBatches: Array<{
        id?: string;
        batchNo: string;
        quantity?: number;
        costPrice?: number;
        sellingPrice?: number;
        expDate?: string;
      }> = [];

      const seenBatchNos = new Set<string>();

      const addBatch = (b: any) => {
        if (!b) return;
        const batchNo = String(b.batchNo || b.batch || "").trim();
        if (!batchNo || /^(null|undefined)$/i.test(batchNo) || seenBatchNos.has(batchNo.toLowerCase())) return;
        seenBatchNos.add(batchNo.toLowerCase());
        resultBatches.push({
          id: b.id || `bat_${batchNo}`,
          batchNo,
          quantity:
            typeof b.quantity === "number"
              ? b.quantity
              : typeof b.currentStock === "number"
                ? b.currentStock
                : undefined,
          costPrice: b.costPrice ? Number(b.costPrice) : undefined,
          sellingPrice: b.sellingPrice ? Number(b.sellingPrice) : undefined,
          expDate: b.expDate || b.expiryDate || undefined,
        });
      };

      if (Array.isArray(liveBatches) && liveBatches.length > 0) {
        liveBatches.forEach((b: any) => {
          const matchPid = b.productId && b.productId === productId;
          const matchSku =
            productCodeOrSku &&
            (b.sku === productCodeOrSku || b.productCode === productCodeOrSku);
          const matchName =
            productName &&
            b.productName &&
            b.productName.toLowerCase() === productName.toLowerCase();
          if (matchPid || matchSku || matchName) {
            addBatch(b);
          }
        });
      }

      if (Array.isArray(rawStockBatches) && rawStockBatches.length > 0) {
        rawStockBatches.forEach(addBatch);
      }

      const matchedStock = sourceStocks.find((s) => {
        return (
          (productId && (s.productId === productId || s.id === productId)) ||
          (productCodeOrSku && s.sku === productCodeOrSku) ||
          (productName &&
            s.productName &&
            s.productName.toLowerCase() === productName.toLowerCase())
        );
      });
      if (matchedStock && Array.isArray(matchedStock.batches)) {
        matchedStock.batches.forEach(addBatch);
      }

      return resultBatches;
    };

    // 1. Items from GET /commerce/stocks?activeOnly=true (full pricing + stock + batches)
    liveProducts.forEach((p: any) => {
      if (!isProductActive(p)) return;
      const pid = String(p.id || p.productId || "");
      if (pid && !seenIds.has(pid)) {
        seenIds.add(pid);
        const sku = p.sku || p.productCode || "";
        const name = p.productName || p.name || "Unnamed Product";
        const batches = getBatchesForProduct(
          pid,
          sku,
          name,
          p.batches || p.stockBatches,
        );
        list.push({
          ...p,
          productId: pid,
          id: pid,
          productName: name,
          name,
          sku,
          batches,
        });
      }
    });

    liveStocks.forEach((s: any) => {
      const pid = String(s.productId || s.id || "");
      if (!pid || seenIds.has(pid)) return;
      seenIds.add(pid);
      list.push(mapStockApiItemToSalesPickerProduct(s));
    });

    return attachStockQty(list, liveStocks).filter((s) => {
      const pid = String(s.productId || s.id || "").trim();
      const name = String(s.productName || "").trim();
      if (!pid && !name) return false;
      if (pid.startsWith("mock_")) return false;
      return true;
    });
  }, [liveProducts, liveStocks, liveBatches]);

  // Filter products for the active row dropdown
  // The quantity shown in each product row is read live: refresh the stock whenever a product dropdown opens, so it
  // reflects what the last saved document changed (the stock endpoint is never cached).
  useEffect(() => {
    if (openProductDropdownRow === null || openProductDropdownRow === undefined)
      return;
    stockDataLoadedRef.current = true; // this open fetches fresh stock itself
    ensureBatches();
    let cancelled = false;
    stockApi
      .getStocks({ activeOnly: true, pagination_required: false, page_size: 200 })
      .then((res) => {
        if (cancelled) return;
        const raw = unpackProducts(res);
        if (raw.length > 0) {
          setLiveStocks(raw.map(mapApiStockToInventoryStockItem));
          setLiveProducts(raw.map(mapStockApiItemToSalesPickerProduct));
        }
      })
      .catch(() => {
        /* keep the quantities already shown */
      });
    return () => {
      cancelled = true;
    };
  }, [openProductDropdownRow, ensureBatches]);

  const matchingProducts = useMemo(() => {
    const q = productSearchQuery.toLowerCase().trim();
    if (!q) return availableProducts;
    return availableProducts.filter(
      (p) =>
        p.productName.toLowerCase().includes(q) ||
        (p.sku && p.sku.toLowerCase().includes(q)) ||
        ((p as any).itemCode &&
          (p as any).itemCode.toLowerCase().includes(q)) ||
        (p.category && p.category.toLowerCase().includes(q)),
    );
  }, [availableProducts, productSearchQuery]);

  // Click outside to close product popover
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      if (
        !target.closest(".proforma-product-cell") &&
        !target.closest(".product-dropdown-popover")
      ) {
        setOpenProductDropdownRow(null);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const productOptions = useMemo(() => {
    return availableProducts.map((s) => ({
      value: s.productId || s.id,
      label: s.productName,
      subLabel: s.sku ? `SKU: ${s.sku} • ₹${s.unitPrice}` : `₹${s.unitPrice}`,
      badge: s.sku || undefined,
    }));
  }, [availableProducts]);

  // Helper to build fresh clean proforma formData (no mock items, no canned defaults)
  const createDefaultFormData = (num: number = 1, defaultNo: string = "") => {
    const initialRows: ExtendedProformaItem[] = [
      {
        id: `row_${Date.now()}_1`,
        productId: "",
        productName: "",
        quantity: 0,
        unit: "NONE",
        unitPrice: 0,
        discountPercent: 0,
        discountAmount: 0,
        taxPercent: 0,
        taxAmount: 0,
        total: 0,
      },
    ];

    const todayIso = new Date().toISOString().split("T")[0];
    const validUntilDate = new Date();
    validUntilDate.setDate(validUntilDate.getDate() + 30);
    const validUntilIso = validUntilDate.toISOString().split("T")[0];

    return {
      customerId: "",
      partyName: "",
      firmId: "",
      firmName: "",
      customerPhone: "",
      customerEmail: "",
      customerCompany: "",
      billingAddress: "",
      proformaNo: defaultNo,
      proformaInvoiceManualNo: "",
      referenceNo: "",
      date: todayIso,
      validUntil: validUntilIso,
      stateOfSupply: "33-Tamil Nadu",
      withGst: enableGst,
      gstType: "intra_state" as "intra_state" | "inter_state",
      items: initialRows,
      notes: "",
      terms: "",
    };
  };

  // Initial Form Data
  const [formData, setFormData] = useState(() => createDefaultFormData(1));

  const { data: firmNumberingRes } = useGetNumberingSettingsQuery(
    multiFirmEnabled && formData.firmId ? { firmId: formData.firmId } : undefined,
    { skip: viewMode !== "form" },
  );

  // Computed next preview number reflecting the new backend / firm numbering format (e.g. PI-0001)
  const computedPreviewNo = useMemo(() => {
    return resolveDocumentNumberPreview({
      numberingData: firmNumberingRes?.data,
      moduleKey: "proforma_invoice",
      moduleAliases: ["proforma"],
      defaultPrefix: "PI-",
      defaultPadWidth: 4,
      existingRecords: liveProformas,
      fieldKeys: ["proformaNo"],
    });
  }, [firmNumberingRes, liveProformas]);

  // Existing document opened with line items: its quantities / batches must display, so load stock data now.
  const formHasLineItems = (formData.items || []).some(
    (it: any) => it && (it.productId || it.productName),
  );
  useEffect(() => {
    if (viewMode !== "form" || !formHasLineItems) return;
    ensureStocks();
    ensureBatches();
  }, [viewMode, formHasLineItems, ensureStocks, ensureBatches]);

  // Multi-tab support for proforma invoices
  const [activeTabId, setActiveTabId] = useState("tab_1");
  const [tabs, setTabs] = useState<ProformaTabItem[]>([
    {
      id: "tab_1",
      title: "New Proforma Invoice",
      num: 1,
      formData: createDefaultFormData(1),
      editingProforma: null,
      enableRoundOff: true,
      manualRoundOff: null,
      columnSettings: {
        showItemCategory: false,
        showItemCode: false,
        showHsnSac: false,
        showDescription: false,
        showDiscount: true,
      },
    },
  ]);

  // Filtered party list for Party Search Dropdown
  const filteredCustomers = useMemo(() => {
    const q = partySearchQuery.toLowerCase().trim();
    if (!q) return availableCustomers;
    return availableCustomers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        (c.company && c.company.toLowerCase().includes(q)) ||
        (c.phone && c.phone.includes(q)) ||
        (c.customerCode && c.customerCode.toLowerCase().includes(q)),
    );
  }, [availableCustomers, partySearchQuery]);

  // Form Initializer (Opens New Proforma Invoice)
  const handleOpenCreateForm = () => {
    const initialData = createDefaultFormData(1, "");
    const firstTab: ProformaTabItem = {
      id: "tab_1",
      title: "New Proforma Invoice",
      num: 1,
      formData: initialData,
      editingProforma: null,
      enableRoundOff: true,
      manualRoundOff: null,
      columnSettings: {
        showItemCategory: false,
        showItemCode: false,
        showHsnSac: false,
        showDescription: false,
        showDiscount: true,
      },
    };
    setTabs([firstTab]);
    setActiveTabId("tab_1");
    setFormData(initialData);
    setValidUptoDays("30");
    setEditingProforma(null);
    setEnableRoundOff(true);
    setManualRoundOff(null);
    setViewMode("form");
  };

  // Add New Proforma Tab (clicks + button in tab bar)
  const handleAddNewTab = () => {
    const maxNum = tabs.reduce((max, t) => Math.max(max, t.num || 1), 0);
    const nextNum = Math.max(1, maxNum + 1);
    const newTabId = `tab_${Date.now()}`;
    const newFormData = createDefaultFormData(nextNum, "");
    const newTab: ProformaTabItem = {
      id: newTabId,
      title:
        tabs.length === 0
          ? "New Proforma Invoice"
          : `New Proforma Invoice ${tabs.length + 1}`,
      num: nextNum,
      formData: newFormData,
      editingProforma: null,
      enableRoundOff: true,
      manualRoundOff: null,
      columnSettings: { ...columnSettings },
    };

    setTabs((prev) => [
      ...prev.map((t) =>
        t.id === activeTabId
          ? {
              ...t,
              formData,
              editingProforma,
              enableRoundOff,
              manualRoundOff,
              columnSettings,
            }
          : t,
      ),
      newTab,
    ]);
    setActiveTabId(newTabId);
    setFormData(newFormData);
    setValidUptoDays("30");
    setEditingProforma(null);
    setEnableRoundOff(true);
    setManualRoundOff(null);
  };

  // Switch Active Tab
  const handleSelectTab = (tabId: string) => {
    if (tabId === activeTabId) return;
    setTabs((prev) =>
      prev.map((t) =>
        t.id === activeTabId
          ? {
              ...t,
              formData,
              editingProforma,
              enableRoundOff,
              manualRoundOff,
              columnSettings,
            }
          : t,
      ),
    );
    const target = tabs.find((t) => t.id === tabId);
    if (target) {
      setActiveTabId(tabId);
      setFormData(target.formData);
      setEditingProforma(target.editingProforma || null);
      if (target.formData.date && target.formData.validUntil) {
        const d1 = new Date(target.formData.date).getTime();
        const d2 = new Date(target.formData.validUntil).getTime();
        const diffDays = Math.round((d2 - d1) / (1000 * 60 * 60 * 24));
        setValidUptoDays(diffDays > 0 ? String(diffDays) : "30");
      } else {
        setValidUptoDays("30");
      }
      if (target.enableRoundOff !== undefined)
        setEnableRoundOff(target.enableRoundOff);
      if (target.manualRoundOff !== undefined)
        setManualRoundOff(target.manualRoundOff);
      if (target.columnSettings !== undefined)
        setColumnSettings(target.columnSettings);
    }
  };

  // Close Tab
  const handleCloseTab = (e: React.MouseEvent, tabIdToClose: string) => {
    e.stopPropagation();
    if (tabs.length === 1) {
      setViewMode("list");
      return;
    }
    const filtered = tabs.filter((t) => t.id !== tabIdToClose);
    setTabs(filtered);
    if (activeTabId === tabIdToClose) {
      const nextTab = filtered[filtered.length - 1];
      setActiveTabId(nextTab.id);
      setFormData(nextTab.formData);
      setEditingProforma(nextTab.editingProforma || null);
      if (nextTab.formData.date && nextTab.formData.validUntil) {
        const d1 = new Date(nextTab.formData.date).getTime();
        const d2 = new Date(nextTab.formData.validUntil).getTime();
        const diffDays = Math.round((d2 - d1) / (1000 * 60 * 60 * 24));
        setValidUptoDays(diffDays > 0 ? String(diffDays) : "30");
      } else {
        setValidUptoDays("30");
      }
      if (nextTab.enableRoundOff !== undefined)
        setEnableRoundOff(nextTab.enableRoundOff);
      if (nextTab.manualRoundOff !== undefined)
        setManualRoundOff(nextTab.manualRoundOff);
      if (nextTab.columnSettings !== undefined)
        setColumnSettings(nextTab.columnSettings);
    }
  };

  // Switch to Form Mode for Editing Proforma
  const handleOpenEditForm = async (listProforma: SaleProformaInvoice) => {
    let proforma = listProforma;
    try {
      const res = await commerceProformaApi.getProformaById(listProforma.id);
      if (res?.success && res.data) {
        const mapped = mapApiProformaToSaleProforma(res.data);
        proforma = {
          ...mapped,
          proformaInvoiceManualNo:
            mapped.proformaInvoiceManualNo ||
            listProforma.proformaInvoiceManualNo ||
            "",
        };
      }
    } catch (err) {
      console.warn("Could not fetch proforma details:", err);
    }
    const editWithGst = proforma.withGst !== false;
    const editGstType: "intra_state" | "inter_state" =
      proforma.gstType === "inter_state"
        ? "inter_state"
        : proforma.gstType === "intra_state"
          ? "intra_state"
          : determineGstType(proforma.stateOfSupply);
    const mappedItems: ExtendedProformaItem[] = proforma.items.map((it) => {
      const stockItem = availableProducts.find(
        (s) => s.productId === it.productId || s.productName === it.productName,
      );
      const useAmt =
        Number((it as any).discountAmount) > 0 && Number(it.discountPercent) === 0;
      const lineRes = calculateLineItem(
        {
          quantity: Number(it.quantity) || 0,
          unitPrice: Number(it.unitPrice) || 0,
          discountPercent: useAmt ? 0 : Number(it.discountPercent) || 0,
          discountAmount: useAmt ? Number((it as any).discountAmount) : 0,
          taxPercent: Number(it.taxPercent) || 0,
          isTaxInclusive: priceTaxMode === "With Tax",
        },
        { withGst: editWithGst, gstType: editGstType },
      );
      return {
        ...it,
        id: it.id || `row_${Date.now()}_${Math.random()}`,
        unit: it.unit || "PCS",
        discountType: useAmt ? "amount" : "percent",
        discountPercent: useAmt ? 0 : lineRes.discountPercent,
        discountAmount: useAmt ? lineRes.discountAmount : 0,
        taxPercent: lineRes.taxPercent,
        taxAmount: lineRes.taxAmount,
        category: it.category || (stockItem as any)?.category || "",
        itemCode: it.itemCode || stockItem?.sku || "",
        total: lineRes.lineTotal,
        isWholesaleApplied: Boolean((it as any).isWholesaleApplied),
        _pricingFromStock: true,
      } as any;
    });

    const editData = {
      customerId: proforma.customerId,
      partyName: proforma.partyName,
      firmId: proforma.firmId || "",
      firmName: proforma.firmName || "",
      customerPhone: proforma.customerPhone || "",
      customerEmail: proforma.customerEmail || "",
      customerCompany: proforma.customerCompany || "",
      billingAddress: proforma.billingAddress || "",
      proformaNo: proforma.proformaNo,
      proformaInvoiceManualNo: proforma.proformaInvoiceManualNo || "",
      referenceNo: proforma.referenceNo || "",
      date: proforma.date,
      validUntil: proforma.validUntil,
      stateOfSupply: proforma.stateOfSupply || "33-Tamil Nadu",
      withGst: editWithGst,
      gstType: editGstType,
      items:
        mappedItems.length > 0 ? mappedItems : createDefaultFormData().items,
      notes: proforma.notes || "",
      terms: proforma.terms || "",
    };

    if (proforma.date && proforma.validUntil) {
      const d1 = new Date(proforma.date).getTime();
      const d2 = new Date(proforma.validUntil).getTime();
      const diffDays = Math.round((d2 - d1) / (1000 * 60 * 60 * 24));
      setValidUptoDays(diffDays > 0 ? String(diffDays) : "30");
    } else {
      setValidUptoDays("30");
    }

    setFormData(editData);
    setTabs([
      {
        id: "tab_1",
        title: proforma.proformaNo
          ? `Proforma ${proforma.proformaNo}`
          : "Edit Proforma",
        num: 1,
        formData: editData,
        editingProforma: proforma,
        enableRoundOff:
          proforma.roundOff !== undefined && proforma.roundOff !== 0,
        manualRoundOff: proforma.roundOff || null,
        columnSettings: { ...columnSettings },
      },
    ]);
    setActiveTabId("tab_1");
    setEditingProforma(proforma);
    setAttachedImageName(proforma.attachedImageName || null);
    setAttachedDocName(proforma.attachedDocName || null);
    setViewMode("form");
  };

  // Handler when a product is selected from dropdown popover or after creation
  const handleSelectProduct = (index: number, prod: any) => {
    setFormData((prev) => {
      const newItems = [...prev.items];
      const item = { ...newItems[index] } as any;
      const prevProductId = item.productId || "";
      item.productId = prod.productId || prod.id || "";
      item.productName = prod.productName || prod.name || "";
      item.sku = prod.sku || prod.productCode || "";
      item.itemCode = prod.sku || prod.productCode || "";
      item.itemType = isServiceStockItem(prod) ? "Service" : "Product";
      item.category =
        prod.category || (prod as any).categoryName || item.category || "";
      if (prod.unit && prod.unit !== "NONE") {
        item.unit = prod.unit;
      } else if (!item.unit || item.unit === "NONE") {
        item.unit = "PCS";
      }
      if (prod.hsnCode) {
        item.hsnCode = prod.hsnCode;
      }
      if (item.productId !== prevProductId) {
        item.batch = "";
        item.batchId = undefined;
        item.isCustomBatch = false;
      }
      const validBatches = filterAvailableBatchesForSale(prod.batches);
      const firstActive =
        prod.isBatchTracking !== false && validBatches.length > 0
          ? validBatches[0]
          : undefined;
      if (firstActive && !item.batch) {
        item.batch = firstActive.batchNo || "";
        item.batchId =
          firstActive.id && UUID_REGEX.test(String(firstActive.id))
            ? String(firstActive.id)
            : undefined;
      }
      const chosenBatch =
        validBatches.find((b: any) => b.batchNo === item.batch) || firstActive;
      const computedLine = computeSaleLineFromStock(
        prod,
        Number(item.quantity) || 0,
        {
          chosenBatch,
          itemWiseTaxEnabled: itemSettings.itemWiseTax,
          itemWiseDiscountEnabled: itemSettings.itemWiseDiscount,
          wholesaleEnabled: itemSettings.wholesalePrice,
        },
      );
      const syncedDisc = syncMirroredLineDiscounts({
        quantity: Number(item.quantity) || 0,
        unitPrice: computedLine.unitPrice,
        discountType: computedLine.discountType,
        discountPercent: computedLine.discountPercent,
        discountAmount: computedLine.discountAmount,
      });
      item.unitPrice = computedLine.unitPrice;
      item.discountType = syncedDisc.discountType;
      item.discountPercent = syncedDisc.discountPercent;
      item.discountAmount = syncedDisc.discountAmount;
      item.taxPercent = computedLine.taxPercent;
      item.isWholesaleApplied = computedLine.isWholesaleApplied;
      item._pricingFromStock = true;

      const isInclusive = priceTaxMode === "With Tax";
      const lineRes = calculateLineItem(
        {
          quantity: Number(item.quantity) || 1,
          unitPrice: Number(item.unitPrice) || 0,
          discountPercent: syncedDisc.calcDiscountPercent,
          discountAmount: syncedDisc.calcDiscountAmount,
          taxPercent: item.taxPercent || 0,
          isTaxInclusive: isInclusive,
        },
        { withGst: prev.withGst, gstType: prev.gstType },
      );
      item.taxAmount = lineRes.taxAmount;
      item.total = lineRes.lineTotal;

      newItems[index] = item;
      return { ...prev, items: newItems };
    });
    setOpenProductDropdownRow(null);
  };

  const handleToggleWithGst = (enableGst: boolean) => {
    setFormData((prev) => {
      const isInclusive = priceTaxMode === "With Tax";
      const updatedItems = prev.items.map((it) => {
        const useAmt =
          it.discountType === "amount" ||
          (Number(it.discountAmount) > 0 && Number(it.discountPercent) === 0);
        const lineRes = calculateLineItem(
          {
            quantity: it.quantity,
            unitPrice: it.unitPrice,
            discountPercent: useAmt ? 0 : it.discountPercent,
            discountAmount: useAmt ? it.discountAmount : 0,
            taxPercent: it.taxPercent,
            isTaxInclusive: isInclusive,
          },
          { withGst: enableGst, gstType: prev.gstType },
        );
        return {
          ...it,
          taxAmount: lineRes.taxAmount,
          total: lineRes.lineTotal,
        };
      });
      return { ...prev, withGst: enableGst, items: updatedItems };
    });
  };

  const handleSetGstType = (type: "intra_state" | "inter_state") => {
    setFormData((prev) => ({ ...prev, gstType: type }));
  };

  const handleClearProductRow = (index: number) => {
    setFormData((prev) => {
      const newItems = [...prev.items];
      newItems[index] = {
        ...newItems[index],
        productId: "",
        productName: "",
        sku: "",
        itemCode: "",
        batch: "",
        unitPrice: 0,
        taxPercent: 0,
        discountPercent: 0,
        discountAmount: 0,
        taxAmount: 0,
        total: 0,
      };
      return { ...prev, items: newItems };
    });
  };

  // Row operations
  const handleAddRow = () => {
    const newRow: ExtendedProformaItem = {
      id: `row_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      productId: "",
      productName: "",
      quantity: 0,
      unit: "NONE",
      unitPrice: 0,
      discountPercent: 0,
      discountAmount: 0,
      taxPercent: 0,
      taxAmount: 0,
      total: 0,
    };
    setFormData((prev) => ({
      ...prev,
      items: [...prev.items, newRow],
    }));
  };

  const handleRemoveRow = (index: number) => {
    if (formData.items.length <= 1) {
      toast.error("Proforma invoice must have at least one line item row.");
      return;
    }
    setFormData((prev) => ({
      ...prev,
      items: prev.items.filter((_, i) => i !== index),
    }));
  };

  // Realtime Row Item change & auto-calculations
  const handleRowChange = (
    index: number,
    field: keyof ExtendedProformaItem,
    value: any,
  ) => {
    setFormData((prev) => {
      const newItems = [...prev.items];
      const item = { ...newItems[index], [field]: value };
      const prevProductId = newItems[index].productId || "";
      const resetBatchOnProductChange = () => {
        if ((item.productId || "") !== prevProductId) {
          item.batch = "";
          item.isCustomBatch = false;
        }
      };

      if (field === "productId") {
        const query = String(value).trim().toLowerCase();
        const prod = availableProducts.find(
          (s) =>
            s.productId === value ||
            s.id === value ||
            s.productName.toLowerCase() === query ||
            (s.sku && s.sku.toLowerCase() === query),
        );
        if (prod) {
          item.productId = prod.productId || prod.id;
          item.productName = prod.productName;
          item.sku = prod.sku;
          item.itemCode = prod.sku;
          (item as any).itemType = isServiceStockItem(prod) ? "Service" : "Product";
          item.category =
            (prod as any).category ||
            (prod as any).categoryName ||
            item.category ||
            "";
          if (prod.unit && prod.unit !== "NONE") {
            item.unit = prod.unit;
          } else if (!item.unit || item.unit === "NONE") {
            item.unit = "PCS";
          }
          if (prod.hsnCode) {
            item.hsnCode = prod.hsnCode;
          }
          resetBatchOnProductChange();
          const validBatches = filterAvailableBatchesForSale((prod as any).batches);
          const firstActive =
            (prod as any).isBatchTracking !== false && validBatches.length > 0
              ? validBatches[0]
              : undefined;
          if (firstActive && !item.batch) {
            item.batch = firstActive.batchNo || "";
            (item as any).batchId =
              firstActive.id && UUID_REGEX.test(String(firstActive.id))
                ? String(firstActive.id)
                : undefined;
          }
          const chosenBatch =
            validBatches.find((b: any) => b.batchNo === item.batch) || firstActive;
          const computedLine = computeSaleLineFromStock(
            prod,
            Number(item.quantity) || 0,
            {
              chosenBatch,
              itemWiseTaxEnabled: itemSettings.itemWiseTax,
              itemWiseDiscountEnabled: itemSettings.itemWiseDiscount,
              wholesaleEnabled: itemSettings.wholesalePrice,
            },
          );
          const syncedDisc = syncMirroredLineDiscounts({
            quantity: Number(item.quantity) || 0,
            unitPrice: computedLine.unitPrice,
            discountType: computedLine.discountType,
            discountPercent: computedLine.discountPercent,
            discountAmount: computedLine.discountAmount,
          });
          item.unitPrice = computedLine.unitPrice;
          item.discountType = syncedDisc.discountType;
          item.discountPercent = syncedDisc.discountPercent;
          item.discountAmount = syncedDisc.discountAmount;
          item.taxPercent = computedLine.taxPercent;
          (item as any).isWholesaleApplied = computedLine.isWholesaleApplied;
          (item as any)._pricingFromStock = true;
        }
      } else if (field === "productName") {
        const query = String(value).trim().toLowerCase();
        const matched = availableProducts.find(
          (s) =>
            s.productName.toLowerCase() === query ||
            (s.sku && s.sku.toLowerCase() === query) ||
            s.productId === value ||
            s.id === value,
        );
        if (matched) {
          item.productId =
            matched.productId || matched.id || item.productId || "";
          item.productName = matched.productName;
          item.sku = matched.sku;
          item.itemCode = matched.sku;
          (item as any).itemType = isServiceStockItem(matched) ? "Service" : "Product";
          item.category =
            (matched as any).category ||
            (matched as any).categoryName ||
            item.category ||
            "";
          if (matched.unit && matched.unit !== "NONE") {
            item.unit = matched.unit;
          } else if (!item.unit || item.unit === "NONE") {
            item.unit = "PCS";
          }
          if (matched.hsnCode) {
            item.hsnCode = matched.hsnCode;
          }
          resetBatchOnProductChange();
          const validBatches = filterAvailableBatchesForSale((matched as any).batches);
          const firstActive =
            (matched as any).isBatchTracking !== false && validBatches.length > 0
              ? validBatches[0]
              : undefined;
          if (firstActive && !item.batch) {
            item.batch = firstActive.batchNo || "";
            (item as any).batchId =
              firstActive.id && UUID_REGEX.test(String(firstActive.id))
                ? String(firstActive.id)
                : undefined;
          }
          const chosenBatch =
            validBatches.find((b: any) => b.batchNo === item.batch) || firstActive;
          const computedLine = computeSaleLineFromStock(
            matched,
            Number(item.quantity) || 0,
            {
              chosenBatch,
              itemWiseTaxEnabled: itemSettings.itemWiseTax,
              itemWiseDiscountEnabled: itemSettings.itemWiseDiscount,
              wholesaleEnabled: itemSettings.wholesalePrice,
            },
          );
          const syncedDisc = syncMirroredLineDiscounts({
            quantity: Number(item.quantity) || 0,
            unitPrice: computedLine.unitPrice,
            discountType: computedLine.discountType,
            discountPercent: computedLine.discountPercent,
            discountAmount: computedLine.discountAmount,
          });
          item.unitPrice = computedLine.unitPrice;
          item.discountType = syncedDisc.discountType;
          item.discountPercent = syncedDisc.discountPercent;
          item.discountAmount = syncedDisc.discountAmount;
          item.taxPercent = computedLine.taxPercent;
          (item as any).isWholesaleApplied = computedLine.isWholesaleApplied;
          (item as any)._pricingFromStock = true;
        }
      } else if (field === "itemCode" || field === "sku") {
        const query = String(value).trim().toLowerCase();
        const matched = availableProducts.find(
          (s) =>
            (s.sku && s.sku.toLowerCase() === query) ||
            s.productName.toLowerCase() === query,
        );
        if (matched) {
          item.productId =
            matched.productId || matched.id || item.productId || "";
          item.productName = matched.productName;
          item.sku = matched.sku;
          item.itemCode = matched.sku;
          (item as any).itemType = isServiceStockItem(matched) ? "Service" : "Product";
          item.category =
            (matched as any).category ||
            (matched as any).categoryName ||
            item.category ||
            "";
          if (matched.unit && matched.unit !== "NONE") {
            item.unit = matched.unit;
          } else if (!item.unit || item.unit === "NONE") {
            item.unit = "PCS";
          }
          if (matched.hsnCode) {
            item.hsnCode = matched.hsnCode;
          }
          resetBatchOnProductChange();
          const validBatches = filterAvailableBatchesForSale((matched as any).batches);
          const firstActive =
            (matched as any).isBatchTracking !== false && validBatches.length > 0
              ? validBatches[0]
              : undefined;
          if (firstActive && !item.batch) {
            item.batch = firstActive.batchNo || "";
            (item as any).batchId =
              firstActive.id && UUID_REGEX.test(String(firstActive.id))
                ? String(firstActive.id)
                : undefined;
          }
          const chosenBatch =
            validBatches.find((b: any) => b.batchNo === item.batch) || firstActive;
          const computedLine = computeSaleLineFromStock(
            matched,
            Number(item.quantity) || 0,
            {
              chosenBatch,
              itemWiseTaxEnabled: itemSettings.itemWiseTax,
              itemWiseDiscountEnabled: itemSettings.itemWiseDiscount,
              wholesaleEnabled: itemSettings.wholesalePrice,
            },
          );
          const syncedDisc = syncMirroredLineDiscounts({
            quantity: Number(item.quantity) || 0,
            unitPrice: computedLine.unitPrice,
            discountType: computedLine.discountType,
            discountPercent: computedLine.discountPercent,
            discountAmount: computedLine.discountAmount,
          });
          item.unitPrice = computedLine.unitPrice;
          item.discountType = syncedDisc.discountType;
          item.discountPercent = syncedDisc.discountPercent;
          item.discountAmount = syncedDisc.discountAmount;
          item.taxPercent = computedLine.taxPercent;
          (item as any).isWholesaleApplied = computedLine.isWholesaleApplied;
          (item as any)._pricingFromStock = true;
        }
      } else if (field === "batch") {
        item.batch = String(value || "");
        const query = String(item.productName || "")
          .trim()
          .toLowerCase();
        const matched = availableProducts.find(
          (s) =>
            (item.productId &&
              (s.productId === item.productId || s.id === item.productId)) ||
            (query && s.productName.toLowerCase() === query),
        );
        const hookBatches = item.productId ? batchStock.getBatches(item.productId) : [];
        const selectedBatch =
          hookBatches.find((b: any) => b.batchNo === value) ||
          (matched as any)?.batches?.find((b: any) => b.batchNo === value);
        (item as any).batchId =
          selectedBatch?.id && UUID_REGEX.test(String(selectedBatch.id))
            ? String(selectedBatch.id)
            : undefined;
        if (matched) {
          const computedLine = computeSaleLineFromStock(
            matched,
            Number(item.quantity) || 0,
            {
              chosenBatch: selectedBatch,
              itemWiseTaxEnabled: itemSettings.itemWiseTax,
              itemWiseDiscountEnabled: itemSettings.itemWiseDiscount,
              wholesaleEnabled: itemSettings.wholesalePrice,
            },
          );
          const syncedDisc = syncMirroredLineDiscounts({
            quantity: Number(item.quantity) || 0,
            unitPrice: computedLine.unitPrice,
            discountType: computedLine.discountType,
            discountPercent: computedLine.discountPercent,
            discountAmount: computedLine.discountAmount,
          });
          item.unitPrice = computedLine.unitPrice;
          item.discountType = syncedDisc.discountType;
          item.discountPercent = syncedDisc.discountPercent;
          item.discountAmount = syncedDisc.discountAmount;
          (item as any).isWholesaleApplied = computedLine.isWholesaleApplied;
          (item as any)._pricingFromStock = true;
        }
      } else if (field === "quantity" && (item as any)._pricingFromStock && item.productId) {
        const matched = availableProducts.find(
          (s) => s.productId === item.productId || s.id === item.productId,
        );
        if (matched) {
          const hookBatches = batchStock.getBatches(item.productId);
          const selectedBatch =
            hookBatches.find((b: any) => b.batchNo === item.batch) ||
            (matched as any)?.batches?.find((b: any) => b.batchNo === item.batch);
          const nextQty = Number(value) || 0;
          const computedLine = computeSaleLineFromStock(
            matched,
            nextQty,
            {
              chosenBatch: selectedBatch,
              itemWiseTaxEnabled: itemSettings.itemWiseTax,
              itemWiseDiscountEnabled: itemSettings.itemWiseDiscount,
              wholesaleEnabled: itemSettings.wholesalePrice,
            },
          );
          const syncedDisc = syncMirroredLineDiscounts({
            quantity: nextQty,
            unitPrice: computedLine.unitPrice,
            discountType: computedLine.discountType,
            discountPercent: computedLine.discountPercent,
            discountAmount: computedLine.discountAmount,
          });
          item.unitPrice = computedLine.unitPrice;
          item.discountType = syncedDisc.discountType;
          item.discountPercent = syncedDisc.discountPercent;
          item.discountAmount = syncedDisc.discountAmount;
          (item as any).isWholesaleApplied = computedLine.isWholesaleApplied;
        }
      } else if (field === "unitPrice") {
        (item as any)._pricingFromStock = false;
        (item as any).isWholesaleApplied = false;
      }

      const isInclusive = priceTaxMode === "With Tax";
      let rawDiscPct = Number(item.discountPercent) || 0;
      let rawDiscAmt = Number(item.discountAmount) || 0;
      if (field === "discountPercent") {
        (item as any)._pricingFromStock = false;
        item.discountType = "percent";
        rawDiscPct = Math.min(100, Math.max(0, Number(value) || 0));
        rawDiscAmt = 0;
        item.discountPercent = rawDiscPct;
        item.discountAmount = 0;
      } else if (field === "discountAmount") {
        (item as any)._pricingFromStock = false;
        item.discountType = "amount";
        rawDiscPct = 0;
        rawDiscAmt = Math.max(0, Number(value) || 0);
        item.discountPercent = 0;
      } else if (
        item.discountType === "amount" ||
        (Number(item.discountAmount) > 0 && Number(item.discountPercent) === 0)
      ) {
        rawDiscPct = 0;
      } else {
        rawDiscAmt = 0;
      }

      const lineRes = calculateLineItem(
        {
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          discountPercent: rawDiscPct,
          discountAmount: rawDiscAmt,
          taxPercent: item.taxPercent,
          isTaxInclusive: isInclusive,
        },
        {
          withGst: prev.withGst,
          gstType: prev.gstType,
        },
      );

      item.quantity = lineRes.quantity;
      item.unitPrice = lineRes.unitPrice;
      const mirrored = syncMirroredLineDiscounts({
        quantity: lineRes.quantity,
        unitPrice: lineRes.unitPrice,
        discountType: item.discountType,
        discountPercent:
          item.discountType === "amount"
            ? lineRes.quantity > 0
              ? lineRes.discountPercent
              : Number(item.discountPercent) || 0
            : rawDiscPct,
        discountAmount:
          item.discountType === "amount"
            ? lineRes.quantity > 0
              ? lineRes.discountAmount
              : rawDiscAmt
            : rawDiscAmt,
      });
      item.discountPercent = mirrored.discountPercent;
      item.discountAmount = mirrored.discountAmount;
      item.taxPercent = lineRes.taxPercent;
      item.taxAmount = lineRes.taxAmount;
      item.total = lineRes.lineTotal;

      newItems[index] = item;
      return { ...prev, items: newItems };
    });
  };

  // Form Totals Calculation using Centralized Financial Calculation Engine
  const formCalculations = useMemo(() => {
    const isInclusive = priceTaxMode === "With Tax";
    const docTotals = calculateDocumentTotals({
      items: formData.items.map((it) => {
        const useAmt =
          it.discountType === "amount" ||
          (Number(it.discountAmount) > 0 && Number(it.discountPercent) === 0);
        return {
          quantity: it.quantity,
          unitPrice: it.unitPrice,
          discountPercent: useAmt ? 0 : it.discountPercent,
          discountAmount: useAmt ? it.discountAmount : 0,
          taxPercent: it.taxPercent,
          isTaxInclusive: isInclusive,
        };
      }),
      withGst: formData.withGst,
      gstType: formData.gstType,
      stateOfSupply: formData.stateOfSupply,
      roundMode: enableRoundOff ? "auto" : "none",
      manualRoundOff: manualRoundOff,
    });

    return {
      totalQty: docTotals.totalQty,
      rawSubtotal: docTotals.subtotal,
      totalDiscount: docTotals.totalDiscount,
      taxableAmount: docTotals.taxableAmount,
      totalTax: docTotals.totalTax,
      cgst: docTotals.cgst,
      sgst: docTotals.sgst,
      igst: docTotals.igst,
      lineAmountTotal: docTotals.unroundedTotal,
      roundOffDiff: docTotals.roundOff,
      grandTotal: docTotals.grandTotal,
    };
  }, [
    formData.items,
    formData.stateOfSupply,
    formData.withGst,
    formData.gstType,
    priceTaxMode,
    enableRoundOff,
    manualRoundOff,
  ]);

  // Document draft: the products added to a NEW proforma invoice are saved on the server as a draft while the user types
  // (one draft per tab), restored on refresh, and marked COMPLETE once the proforma invoice itself is saved.
  const billDraft = useBillDraft({
    module: "proforma",
    enabled: viewMode === "form" && !editingProforma,
    contextKey: activeTabId,
    partyId: formData.customerId,
    lines: formData.items,
  });
  const [isResumingDraft, setIsResumingDraft] = useState(false);

  const handleResumeDraft = async () => {
    setIsResumingDraft(true);
    try {
      const restored = await billDraft.resume();
      if (!restored) return;
      const [productMap, customer] = await Promise.all([
        loadDraftProducts(restored.lines.map((l) => l.productId)),
        loadDraftCustomer(restored.draft.customer_id),
      ]);
      const isInclusive = priceTaxMode === "With Tax";
      const rows = restored.lines.map((l, i) => {
        const prod = productMap.get(l.productId);
        const lineRes = calculateLineItem(
          {
            quantity: l.quantity,
            unitPrice: l.unitPrice,
            discountPercent: l.discountPercent,
            taxPercent: l.taxPercent,
            isTaxInclusive: isInclusive,
          },
          { withGst: formData.withGst, gstType: formData.gstType },
        );
        return {
          id: `row_${Date.now()}_${i}`,
          productId: l.productId,
          productName: prod?.productName || "Product",
          sku: prod?.productCode || "",
          itemCode: prod?.productCode || "",
          category: prod?.category || "",
          hsnCode: prod?.hsnCode || "",
          batch: l.batch,
          quantity: l.quantity,
          unit: prod?.unit && prod.unit !== "NONE" ? prod.unit : "PCS",
          unitPrice: l.unitPrice,
          discountPercent: l.discountPercent,
          discountAmount: lineRes.discountAmount,
          taxPercent: l.taxPercent,
          taxAmount: lineRes.taxAmount,
          total: lineRes.lineTotal,
        } as ExtendedProformaItem;
      });
      setFormData((prev) => ({
        ...prev,
        ...(customer
          ? {
              customerId: customer.id,
              partyName: customer.name || "",
              customerPhone: customer.phone || "",
              customerEmail: customer.email || "",
              customerCompany: customer.company || "",
              billingAddress: customer.billingAddress || customer.address || "",
            }
          : {}),
        items: rows.length > 0 ? rows : prev.items,
      }));
      toast.success(`Draft restored with ${rows.length} item${rows.length === 1 ? "" : "s"}.`);
    } finally {
      setIsResumingDraft(false);
    }
  };

  // Errors belong to the active tab's form; never carry them across tabs / modes.
  useEffect(() => {
    fe.reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTabId, viewMode]);

  // Maps a form row to a real product id (UUID) or undefined. Never guesses a different product.
  const resolveProductIdForItem = (
    it: ExtendedProformaItem,
  ): string | undefined => {
    const nameKey = it.productName?.trim().toLowerCase();
    if (it.productId && UUID_REGEX.test(it.productId)) {
      // If the user edited the text after picking a product, the old id no longer matches what they see.
      const known = availableProducts.find(
        (p) => p.productId === it.productId || p.id === it.productId,
      );
      if (
        !known ||
        !nameKey ||
        !known.productName ||
        known.productName.toLowerCase() === nameKey
      ) {
        return it.productId;
      }
    }
    if (!nameKey) return undefined;
    const match = availableProducts.find(
      (p) =>
        (p.productId &&
          UUID_REGEX.test(p.productId) &&
          p.productName.toLowerCase() === nameKey) ||
        (p.id &&
          UUID_REGEX.test(p.id) &&
          p.productName.toLowerCase() === nameKey),
    );
    if (!match) return undefined;
    return match.productId && UUID_REGEX.test(match.productId)
      ? match.productId
      : UUID_REGEX.test(match.id)
        ? match.id
        : undefined;
  };

  // Batch-wise stock: backend data only (useBatchStock). Reservations/allocations by other
  // documents are not in the frontend API data, so none are subtracted. No stock is deducted here.
  const batchStock = useBatchStock();
  const docProductIds = useMemo(
    () =>
      Array.from(
        new Set(
          formData.items
            .map((it) => it.productId)
            .filter((id): id is string => !!id && isUuid(id)),
        ),
      ),
    [formData.items],
  );
  const docProductKey = docProductIds.join(",");
  const prevDocProductIdsRef = useRef<string[]>([]);
  useEffect(() => {
    // Only runs when the set of products on the document changes (not per keystroke).
    const prev = prevDocProductIdsRef.current;
    prev
      .filter((id) => !docProductIds.includes(id))
      .forEach((id) => batchStock.forget(id));
    docProductIds
      .filter((id) => !prev.includes(id))
      .forEach((id) => {
        void batchStock.loadProduct(id);
      });
    prevDocProductIdsRef.current = docProductIds;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [docProductKey]);

  const getProductStockQty = (productId: string): number | undefined => {
    const matched = availableProducts.find(
      (pr: any) => pr.productId === productId || pr.id === productId,
    );
    return matched?.stockQty;
  };

  const getLineItemType = (
    productId: string,
    it: { itemType?: string },
  ): string | undefined => {
    if (it.itemType) return it.itemType;
    const matched = availableProducts.find(
      (pr: any) => pr.productId === productId || pr.id === productId,
    );
    return matched?.itemType;
  };

  // Stock validation is used only when converting a Proforma into Sale Order / Delivery Challan / Sales Invoice.
  // Creating or editing a Proforma Invoice itself allows zero-stock / negative-stock products.
  const computeStockErrors = (
    items: Array<{
      productId?: string;
      productName?: string;
      itemType?: string;
      batch?: string;
      quantity?: unknown;
    }>,
    resolve?: (it: any) => string | undefined,
  ): FieldErrors => {
    return computeNegativeStockLineErrors(items, {
      enforceStopSale,
      resolveProductId: resolve,
      getItemType: getLineItemType,
      getBatchAvailable: (pid, batchNo) => batchStock.getAvailable(pid, batchNo),
      getProductStockQty,
    });
  };
  const liveStockErrors: FieldErrors = {};

  const computeProformaErrors = () => {
    return validateProformaForm(formData, {
      isInclusive: priceTaxMode === "With Tax",
      finalAmount: formCalculations.grandTotal,
      roundOff: formCalculations.roundOffDiff,
      resolveProductId: resolveProductIdForItem,
    });
  };
  // After the first submit attempt, keep errors in sync with the current values.
  useRevalidateAfterSubmit(fe, computeProformaErrors, [
    formData,
    priceTaxMode,
    formCalculations,
    availableProducts,
    batchStock.version,
  ]);

  // Inline (non-toast) error shown on the list when a conversion is blocked by batch stock.
  const [convertStockError, setConvertStockError] = useState<string | null>(
    null,
  );
  // Refreshes stock for the proforma's products, then checks its lines (productId + batch + quantity,
  // exactly what the conversion carries over). Returns true when the conversion must be blocked.
  const isConvertBlockedByStock = async (
    proforma: SaleProformaInvoice,
  ): Promise<boolean> => {
    const items = proforma.items || [];
    await batchStock.refresh(items.map((it) => it.productId));
    const errs = computeStockErrors(items);
    const first = Object.entries(errs)[0];
    if (!first) {
      setConvertStockError(null);
      return false;
    }
    const it = items[Number(first[0].split(".")[1])];
    setConvertStockError(
      `Proforma ${proforma.proformaNo} cannot be converted. ${it?.productName || "Item"}${it?.batch ? ` (batch ${it.batch})` : ""}: ${first[1]}`,
    );
    setActiveConvertDropdownId(null);
    setConvertDropdownPos(null);
    return true;
  };

  // Save Proforma Invoice Handler
  const handleSaveProforma = (andConvert = false) =>
    runOnce(async () => {
      if (andConvert) {
        // Converting immediately into an invoice requires available stock.
        await batchStock.refresh(docProductIds);
        const errs = computeProformaErrors();
        const stockErrs = computeStockErrors(
          formData.items,
          resolveProductIdForItem,
        );
        Object.entries(stockErrs).forEach(([k, v]) => {
          if (!errs[k]) errs[k] = v;
        });
        if (!fe.validateAll(errs)) return;
      } else if (!fe.validateAll(computeProformaErrors())) {
        return;
      }
      const validItems = formData.items.filter(
        (it) => it.productName.trim() || Number(it.unitPrice) > 0,
      );
      // Every row was validated above to resolve to a real product id.
      const resolvedItems: ExtendedProformaItem[] = validItems.map((it) => ({
        ...it,
        productId: resolveProductIdForItem(it) as string,
      }));

      const {
        rawSubtotal,
        totalTax,
        cgst,
        sgst,
        igst,
        totalDiscount,
        roundOffDiff,
        grandTotal,
      } = formCalculations;

      const proformaId = editingProforma
        ? editingProforma.id
        : `pro_${Date.now()}`;
      const newProforma: SaleProformaInvoice = {
        id: proformaId,
        proformaNo: editingProforma ? formData.proformaNo || "" : "",
        proformaInvoiceManualNo: formData.proformaInvoiceManualNo?.trim() || undefined,
        referenceNo: formData.referenceNo || "",
        date: formData.date,
        validUntil: formData.validUntil,
        customerId: formData.customerId || "",
        firmId: multiFirmEnabled && formData.firmId ? formData.firmId : undefined,
        firmName: multiFirmEnabled && formData.firmName ? formData.firmName : undefined,
        partyName: formData.partyName,
        customerPhone: formData.customerPhone,
        customerEmail: formData.customerEmail,
        customerCompany: formData.customerCompany,
        billingAddress: formData.billingAddress,
        shippingAddress: formData.billingAddress,
        stateOfSupply: formData.stateOfSupply,
        items: resolvedItems,
        subtotal: rawSubtotal,
        withGst: formData.withGst,
        gstType: formData.gstType,
        cgst,
        sgst,
        igst,
        discount: totalDiscount,
        taxAmount: totalTax,
        roundOff: roundOffDiff,
        amount: grandTotal,
        balance: grandTotal,
        status: andConvert
          ? "Converted"
          : editingProforma
            ? editingProforma.status
            : "Open",
        convertedToInvoiceNo: undefined,
        convertedAt: andConvert
          ? new Date().toISOString()
          : editingProforma
            ? (editingProforma as any).convertedAt
            : undefined,
        notes: formData.notes,
        terms: formData.terms,
        attachedImageName: attachedImageName || undefined,
        attachedDocName: attachedDocName || undefined,
        createdAt: editingProforma
          ? editingProforma.createdAt
          : new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      setIsSubmitting(true);
      try {
        const isEditing = Boolean(editingProforma && editingProforma.id);
        const payload = mapSaleProformaToPayload(newProforma, !isEditing);
        let targetProformaId = proformaId;

        if (editingProforma) {
          const res = await commerceProformaApi.updateProforma(
            editingProforma.id,
            payload,
          );
          if (res.data?.id) targetProformaId = res.data.id;
          toast.success(
            `Proforma Invoice ${newProforma.proformaNo} updated successfully!`,
          );
        } else {
          const res = await commerceProformaApi.createProforma(payload);
          const backendDocNo =
            res.data?.proformaNo ||
            (res.data as any)?.proformaNumber ||
            (res.data as any)?.proformaCode ||
            (res.data as any)?.code ||
            (res.data as any)?.documentNo;
          if (res.data?.id) {
            targetProformaId = res.data.id;
            newProforma.id = res.data.id;
          }
          if (backendDocNo) {
            newProforma.proformaNo = backendDocNo;
          }
          toast.success(
            `Proforma Invoice ${newProforma.proformaNo} created successfully!`,
          );
          void billDraft.finalize();
        }

        dispatch(
          baseApi.util.invalidateTags([
            { type: "ProformaInvoice", id: "LIST" },
            ...(!editingProforma ? (["NumberingSetting"] as const) : []),
          ]),
        );
        // Fresh batch stock for the next form (no stock is changed by the frontend).
        void batchStock.refresh(docProductIds);

        if (andConvert) {
          try {
            const convRes = await commerceProformaApi.convertProforma(
              targetProformaId,
              {
                targetType: "Invoice",
                dueDate: newProforma.validUntil,
              },
            );
            const convertedNo = convRes.data?.convertedTo?.documentNo;
            newProforma.status = "Converted";
            newProforma.convertedAt = new Date().toISOString();
            if (convertedNo) newProforma.convertedToInvoiceNo = convertedNo;
            toast.success(
              `Proforma converted to Sale Invoice${convertedNo ? ` ${convertedNo}` : ""}!`,
            );
          } catch (convErr: any) {
            console.warn("API convert notice:", convErr);
            if (isStockRejectionApiError(convErr)) {
              const msgs = extractApiStockErrorMessages(convErr);
              toast.error(
                msgs.join(" • ") ||
                  getApiErrorMessage(convErr, "Insufficient stock for conversion."),
              );
              void batchStock.refresh(docProductIds);
              void fetchLiveProducts();
            } else {
              toast.info(
                "Proforma saved. Conversion can be finalized from actions menu.",
              );
            }
          }
        }

        // Re-fetch live list from Commerce API
        fetchProformas(
          page,
          pageSize,
          appliedSearch,
          appliedStatus,
          appliedPeriod,
        );

        if (tabs.length > 1) {
          const remainingTabs = tabs.filter((t) => t.id !== activeTabId);
          setTabs(remainingTabs);
          const nextActive = remainingTabs[remainingTabs.length - 1];
          setActiveTabId(nextActive.id);
          setFormData(nextActive.formData);
          setEditingProforma(nextActive.editingProforma || null);
          if (nextActive.enableRoundOff !== undefined)
            setEnableRoundOff(nextActive.enableRoundOff);
          if (nextActive.manualRoundOff !== undefined)
            setManualRoundOff(nextActive.manualRoundOff);
          if (nextActive.columnSettings !== undefined)
            setColumnSettings(nextActive.columnSettings);
        } else {
          setViewMode("list");
        }
      } catch (err: any) {
        console.error("Failed to save proforma invoice:", err);
        const rowIdx = formData.items
          .map((it, i) =>
            it.productName.trim() || Number(it.unitPrice) > 0 ? i : -1,
          )
          .filter((i) => i >= 0);
        const apiFieldErrors = mapApiFieldsToForm(
          extractApiFieldErrors(err),
          rowIdx,
        );
        if (Object.keys(apiFieldErrors).length > 0) {
          fe.merge(apiFieldErrors);
        } else {
          toast.error(
            getApiErrorMessage(
              err,
              "Failed to save proforma invoice to server.",
            ),
          );
        }
        // The server rejected the data (4xx): keep the form open with the entered values,
        // do not fall back to a local-only save.
        const httpStatus = err?.response?.status ?? err?.status;
        if (
          Object.keys(apiFieldErrors).length > 0 ||
          (typeof httpStatus === "number" &&
            httpStatus >= 400 &&
            httpStatus < 500)
        ) {
          return;
        }
        return;
      } finally {
        setIsSubmitting(false);
      }
    });

  // Determine conversion status across all next stages
  const getProformaStages = (proforma: SaleProformaInvoice) => {
    const lineage: any = undefined;

    const isInvoiceConverted = Boolean(
      lineage?.invoiceNo ||
      lineage?.invoiceId ||
      (proforma.status === "Converted" &&
        proforma.convertedToInvoiceNo &&
        proforma.convertedToInvoiceNo.startsWith("INV-")),
    );

    const isOrderConverted = Boolean(
      lineage?.orderNo ||
      lineage?.orderId ||
      (proforma.status === "Converted" &&
        proforma.convertedToInvoiceNo &&
        (proforma.convertedToInvoiceNo.startsWith("SO-") ||
          proforma.convertedToInvoiceNo.startsWith("ORD-"))),
    );

    const isChallanConverted = Boolean(
      lineage?.challanNo ||
      lineage?.challanId ||
      (proforma.status === "Converted" &&
        proforma.convertedToInvoiceNo &&
        (proforma.convertedToInvoiceNo.startsWith("DC-") ||
          proforma.convertedToInvoiceNo.startsWith("CHAL-"))),
    );

    const availableStages = [
      {
        type: "Order" as const,
        label: "Sale Order",
        isConverted: isOrderConverted,
      },
      {
        type: "Challan" as const,
        label: "Delivery Challan",
        isConverted: isChallanConverted,
      },
      {
        type: "Invoice" as const,
        label: "Sale Invoice",
        isConverted: isInvoiceConverted,
      },
    ].filter((s) => !s.isConverted);

    // A document converts once. When the server reports it converted, no further conversion is offered: every Convert
    // button, menu item, dialog and guard on this page reads these flags.
    const isFullyConverted =
      getConversionState(proforma).isFullyConverted || isInvoiceConverted;
    const remainingStages = isFullyConverted ? [] : availableStages;

    return {
      lineage,
      isInvoiceConverted,
      isOrderConverted,
      isChallanConverted,
      availableStages: remainingStages,
      availableCount: remainingStages.length,
      isFullyConverted,
    };
  };

  // Preconditions shared by every conversion action. Returns a friendly message or null.
  const getConvertBlocker = (proforma: SaleProformaInvoice): string | null => {
    if (!proforma?.id)
      return "This proforma invoice could not be found. Please refresh the list.";
    if (proforma.status === "Cancelled") {
      return `Proforma ${proforma.proformaNo} is cancelled and cannot be converted.`;
    }
    const hasLines = (proforma.items || []).some(
      (it) => Number(it.quantity) > 0 && (it.productName || it.productId),
    );
    if (!hasLines) {
      return `Proforma ${proforma.proformaNo} has no items to convert. Please add items first.`;
    }
    return null;
  };

  // Convert Existing Proforma -> Opens New Sale Invoice page with calculations
  const handleConvertExistingToSale = (proforma: SaleProformaInvoice) =>
    runOnce(async () => {
      const blocker = getConvertBlocker(proforma);
      if (blocker) {
        toast.error(blocker);
        return;
      }
      const stages = getProformaStages(proforma);
      if (stages.isFullyConverted || stages.isInvoiceConverted) {
        toast.info(
          `Proforma ${proforma.proformaNo} has already been converted to an invoice.`,
        );
        return;
      }
      if (await isConvertBlockedByStock(proforma)) return;
      setActiveConvertDropdownId(null);
      setConvertDropdownPos(null);

      navigate("/sale-management/sales/sale", {
        state: {
          convertFrom: {
            sourceType: "Proforma",
            sourceId: proforma.id,
            sourceNo: proforma.proformaNo,
            customerId: proforma.customerId,
            firmId: multiFirmEnabled ? proforma.firmId || "" : "",
            firmName: multiFirmEnabled ? proforma.firmName || "" : "",
            customerName: proforma.partyName,
            customerCompany: proforma.customerCompany,
            customerPhone: proforma.customerPhone,
            customerEmail: proforma.customerEmail,
            billingAddress: proforma.billingAddress,
            shippingAddress:
              proforma.shippingAddress || proforma.billingAddress,
            items: proforma.items,
            subtotal: proforma.subtotal,
            withGst: proforma.withGst,
            gstType: proforma.gstType,
            cgst: proforma.cgst,
            sgst: proforma.sgst,
            igst: proforma.igst,
            discount: proforma.discount || 0,
            totalDiscount: proforma.discount || 0,
            taxAmount: proforma.taxAmount || 0,
            grandTotal: proforma.amount,
            paidAmount: 0,
            paymentMethod: "Bank Transfer",
            paymentTerms: "15 Days",
            dueDate: proforma.validUntil,
            notes: `Converted from Proforma Invoice ${proforma.proformaNo}`,
          },
        },
      });
    });

  // Convert Existing Proforma to Sale Order (Directly creates Order and updates Proforma status)
  const handleConvertExistingToOrder = (proforma: SaleProformaInvoice) =>
    runOnce(async () => {
      const blocker = getConvertBlocker(proforma);
      if (blocker) {
        toast.error(blocker);
        return;
      }
      const stages = getProformaStages(proforma);
      if (stages.isFullyConverted || stages.isOrderConverted) {
        toast.info(`Proforma ${proforma.proformaNo} already has a Sale Order.`);
        return;
      }
      if (await isConvertBlockedByStock(proforma)) return;
      try {
        const upstreamQuotationNo = String(proforma.referenceNo || "")
          .toUpperCase()
          .startsWith("EST")
          ? proforma.referenceNo
          : undefined;

        let convertedNo = "";

        const newOrder: SaleOrderRecord = {
          id: `so_${Date.now()}`,
          orderNo: convertedNo,
          referenceNo: proforma.proformaNo,
          orderDate: new Date().toISOString().split("T")[0],
          dueDate:
            proforma.validUntil ||
            new Date(Date.now() + 15 * 86400000).toISOString().split("T")[0],
          customerId: proforma.customerId,
          partyName: proforma.partyName,
          customerPhone: proforma.customerPhone,
          customerEmail: proforma.customerEmail,
          customerCompany: proforma.customerCompany,
          billingAddress: proforma.billingAddress,
          shippingAddress: proforma.shippingAddress || proforma.billingAddress,
          stateOfSupply: proforma.stateOfSupply,
          paymentType: "Credit",
          items: proforma.items.map((it) => ({
            id: it.id || `item_${Date.now()}_${Math.random()}`,
            productId: it.productId,
            productName: it.productName,
            batch: it.batch,
            quantity: it.quantity,
            unitPrice: it.unitPrice,
            taxPercent: it.taxPercent || 0,
            discountPercent: it.discountPercent || 0,
            discountAmount: it.discountAmount || 0,
            taxAmount: it.taxAmount || 0,
            total: it.total,
            unit: it.unit || "pcs",
          })),
          subtotal: proforma.subtotal,
          withGst: proforma.withGst,
          gstType: proforma.gstType,
          cgst: proforma.cgst,
          sgst: proforma.sgst,
          igst: proforma.igst,
          discount: proforma.discount || 0,
          taxAmount: proforma.taxAmount || 0,
          roundOff: proforma.roundOff,
          amount: proforma.amount,
          advanceAmount: 0,
          balance: proforma.amount,
          status: "Open",
          firmId: multiFirmEnabled ? proforma.firmId : undefined,
          firmName: multiFirmEnabled ? proforma.firmName : undefined,
          notes: `Converted from Proforma Invoice ${proforma.proformaNo}${upstreamQuotationNo ? ` (Origin: ${upstreamQuotationNo})` : ""}`,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };

        try {
          const payload = mapSaleOrderRecordToPayload(newOrder, true);
          const orderRes = await commerceSaleOrderApi.createOrder(payload);
          if (!orderRes.data?.orderNo) {
            throw new Error(
              "The server did not confirm the new sale order. Nothing was converted.",
            );
          }
          convertedNo = orderRes.data.orderNo;
          newOrder.orderNo = convertedNo;
          if (orderRes.data.id) newOrder.id = orderRes.data.id;
        } catch (orderApiErr) {
          // No sale order exists, so the proforma must not be marked Converted: the outer handler shows the error.
          throw orderApiErr;
        }

        // Proforma invoices can only be converted to Invoice via /convert API.
        // For converting to Order, update status to Converted via PATCH /commerce/proformas/{id}/status
        if (UUID_REGEX.test(proforma.id)) {
          try {
            await commerceProformaApi.updateStatus(proforma.id, "Converted");
          } catch (statusErr) {
            toast.error(
              `Sale Order ${convertedNo} was created, but the proforma could not be marked Converted. Please refresh and check it.`,
            );
            fetchProformas(
              page,
              pageSize,
              appliedSearch,
              appliedStatus,
              appliedPeriod,
            );
            return;
          }
        }

        syncConvertedOrderToStorage(newOrder);

        recordDocumentConversion({
          fromType: "Proforma",
          fromNo: proforma.proformaNo,
          toType: "Order",
          toNo: convertedNo,
        });

        syncProformaStatusInStorage(
          proforma.proformaNo,
          "Converted",
          convertedNo,
        );

        dispatch(
          baseApi.util.invalidateTags([
            { type: "ProformaInvoice", id: proforma.id },
            { type: "ProformaInvoice", id: "LIST" },
            { type: "SaleOrder", id: "LIST" },
            "NumberingSetting",
          ]),
        );

        // The list is re-read from the server below: what the proforma shows comes from the server, not from this screen.
        toast.success(
          `Proforma ${proforma.proformaNo} converted to Sale Order${convertedNo ? ` ${convertedNo}` : ""}!`,
        );
        fetchProformas(
          page,
          pageSize,
          appliedSearch,
          appliedStatus,
          appliedPeriod,
        );
      } catch (err: any) {
        console.error("API convert to order fallback error:", err);
        if (isStockRejectionApiError(err)) {
          const msgs = extractApiStockErrorMessages(err);
          setConvertStockError(
            `Proforma ${proforma.proformaNo} cannot be converted: ${msgs.join(" • ")}`,
          );
          void batchStock.refresh((proforma.items || []).map((it) => it.productId));
          void fetchLiveProducts();
        }
        toast.error(
          extractApiStockErrorMessages(err)[0] ||
            getApiErrorMessage(err, "Failed to convert proforma to sale order"),
        );
      } finally {
        setActiveConvertDropdownId(null);
        setConvertDropdownPos(null);
      }
    });

  // Convert Existing Proforma to Delivery Challan
  const handleConvertExistingToChallan = (proforma: SaleProformaInvoice) =>
    runOnce(async () => {
      const blocker = getConvertBlocker(proforma);
      if (blocker) {
        toast.error(blocker);
        return;
      }
      const stages = getProformaStages(proforma);
      if (stages.isFullyConverted || stages.isChallanConverted) {
        toast.info(
          `Proforma ${proforma.proformaNo} already has a Delivery Challan or is fully converted.`,
        );
        return;
      }
      if (await isConvertBlockedByStock(proforma)) return;
      try {
        const convertedNo = "";

        const newChallan: DeliveryChallanRecord = {
          id: `dc_${Date.now()}`,
          challanNo: convertedNo,
          referenceNo: proforma.proformaNo,
          invoiceDate: new Date().toISOString().split("T")[0],
          dueDate:
            proforma.validUntil ||
            new Date(Date.now() + 15 * 86400000).toISOString().split("T")[0],
          customerId: proforma.customerId,
          customerCode: proforma.customerCode || undefined,
          partyName: proforma.partyName,
          customerPhone: proforma.customerPhone,
          customerEmail: proforma.customerEmail,
          customerCompany: proforma.customerCompany,
          billingAddress: proforma.billingAddress,
          shippingAddress: proforma.shippingAddress || proforma.billingAddress,
          stateOfSupply: proforma.stateOfSupply,
          items: proforma.items.map((it) => ({
            id: it.id || `item_${Date.now()}_${Math.random()}`,
            productId: it.productId,
            productName: it.productName,
            sku: it.sku,
            batch: it.batch,
            quantity: it.quantity,
            unitPrice: it.unitPrice,
            taxPercent: it.taxPercent || 0,
            discountPercent: it.discountPercent || 0,
            total: it.total,
            unit: it.unit || "PCS",
          })),
          subtotal: proforma.subtotal,
          withGst: proforma.withGst,
          gstType: proforma.gstType,
          cgst: proforma.cgst,
          sgst: proforma.sgst,
          igst: proforma.igst,
          taxAmount: proforma.taxAmount,
          discount: proforma.discount,
          roundOff: proforma.roundOff,
          amount: proforma.amount,
          balance: proforma.balance ?? proforma.amount,
          status: "Open",
          firmId: multiFirmEnabled ? proforma.firmId : undefined,
          firmName: multiFirmEnabled ? proforma.firmName : undefined,
          notes: `Converted from Proforma Invoice ${proforma.proformaNo}`,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };

        try {
          const payload = mapDeliveryChallanRecordToPayload(newChallan, true);
          const res = await commerceDeliveryChallanApi.createChallan(payload);
          if (!res?.data?.challanNo) {
            throw new Error(
              "The server did not confirm the new delivery challan. Nothing was converted.",
            );
          }
          newChallan.challanNo = res.data.challanNo;
          if (res.data.id) newChallan.id = res.data.id;
        } catch (cErr) {
          // No challan exists, so the proforma must not be reported as converted: the outer handler shows the error.
          throw cErr;
        }

        // Creating the challan does not change the proforma. Tell the server it was converted.
        if (UUID_REGEX.test(proforma.id)) {
          try {
            await commerceProformaApi.updateStatus(proforma.id, "Converted");
          } catch (statusErr) {
            toast.error(
              `Delivery Challan ${newChallan.challanNo} was created, but the proforma could not be marked Converted. Please refresh and check it.`,
            );
            fetchProformas(
              page,
              pageSize,
              appliedSearch,
              appliedStatus,
              appliedPeriod,
            );
            return;
          }
        }
        dispatch(
          baseApi.util.invalidateTags([
            { type: "ProformaInvoice", id: proforma.id },
            { type: "ProformaInvoice", id: "LIST" },
            { type: "DeliveryChallan", id: "LIST" },
            "NumberingSetting",
          ]),
        );

        syncConvertedChallanToStorage(newChallan);
        recordDocumentConversion({
          fromType: "Proforma",
          fromId: proforma.id,
          fromNo: proforma.proformaNo,
          toType: "Challan",
          toId: newChallan.id,
          toNo: newChallan.challanNo,
          partyName: proforma.partyName,
          customerId: proforma.customerId,
          grandTotal: proforma.amount,
        });

        toast.success(
          `Proforma ${proforma.proformaNo} converted to Delivery Challan${newChallan.challanNo ? ` ${newChallan.challanNo}` : ""}!`,
        );
        fetchProformas(
          page,
          pageSize,
          appliedSearch,
          appliedStatus,
          appliedPeriod,
        );
      } catch (err: any) {
        console.error("API convert to challan error:", err);
        if (isStockRejectionApiError(err)) {
          const msgs = extractApiStockErrorMessages(err);
          setConvertStockError(
            `Proforma ${proforma.proformaNo} cannot be converted: ${msgs.join(" • ")}`,
          );
          void batchStock.refresh((proforma.items || []).map((it) => it.productId));
          void fetchLiveProducts();
        }
        toast.error(
          extractApiStockErrorMessages(err)[0] ||
            getApiErrorMessage(
              err,
              "Failed to convert proforma to delivery challan",
            ),
        );
      } finally {
        setActiveConvertDropdownId(null);
        setConvertDropdownPos(null);
      }
    });

  // Duplicate: open the New Proforma form prefilled with this proforma's reusable details.
  // Nothing is saved (and no number is generated) until the user presses Save.
  const handleDuplicateProforma = (proforma: SaleProformaInvoice) => {
    setActiveDropdownId(null);
    setDropdownPos(null);
    if (!proforma?.items || proforma.items.length === 0) {
      toast.error("This proforma has no items to duplicate.");
      return;
    }
    const stamp = Date.now();
    const today = new Date().toISOString().split("T")[0];
    const validUntil = new Date(stamp + 30 * 86400000)
      .toISOString()
      .split("T")[0];
    const copiedItems: ExtendedProformaItem[] = proforma.items.map(
      (it, idx) => ({
        ...it,
        id: `row_${stamp}_${idx}`,
        unit: it.unit || "PCS",
      }),
    ) as ExtendedProformaItem[];
    const dupData = {
      customerId: proforma.customerId,
      partyName: proforma.partyName,
      firmId: proforma.firmId || "",
      firmName: proforma.firmName || "",
      customerPhone: proforma.customerPhone || "",
      customerEmail: proforma.customerEmail || "",
      customerCompany: proforma.customerCompany || "",
      billingAddress: proforma.billingAddress || "",
      proformaNo: "",
      proformaInvoiceManualNo: "",
      referenceNo: "",
      date: today,
      validUntil,
      stateOfSupply: proforma.stateOfSupply || "33-Tamil Nadu",
      withGst: proforma.withGst !== false,
      gstType: (proforma.gstType === "inter_state"
        ? "inter_state"
        : proforma.gstType === "intra_state"
          ? "intra_state"
          : determineGstType(proforma.stateOfSupply)) as "intra_state" | "inter_state",
      items: copiedItems,
      notes: proforma.notes || "",
      terms: proforma.terms || "",
    };
    const hasRoundOff =
      proforma.roundOff !== undefined && proforma.roundOff !== 0;
    setValidUptoDays("30");
    setFormData(dupData);
    setTabs([
      {
        id: "tab_1",
        title: "New Proforma Invoice",
        num: 1,
        formData: dupData,
        editingProforma: null,
        enableRoundOff: hasRoundOff,
        manualRoundOff: proforma.roundOff || null,
        columnSettings: { ...columnSettings },
      },
    ]);
    setActiveTabId("tab_1");
    setEditingProforma(null);
    setEnableRoundOff(hasRoundOff);
    setManualRoundOff(proforma.roundOff || null);
    setAttachedImageName(null);
    setAttachedDocName(null);
    setViewMode("form");
    toast.info(
      `Duplicated ${proforma.proformaNo || "proforma"} into a new form. Save to create it.`,
    );
  };

  // Delete Proforma (DELETE /commerce/proformas/{id}) with confirmation modal
  const handleOpenDeleteModal = (id: string, proformaNo: string) => {
    setActiveDropdownId(null);
    setDropdownPos(null);
    setDeleteTargetProforma({ id, proformaNo });
    setDeleteProformaError(null);
    setIsDeleteModalOpen(true);
  };

  const handleConfirmDeleteProforma = () =>
    runOnce(async () => {
      if (!deleteTargetProforma || !deleteTargetProforma.id) {
        toast.error("Please select a proforma invoice to delete.");
        return;
      }
      setIsDeletingProforma(true);
      setDeleteProformaError(null);
      try {
        await commerceProformaApi.deleteProforma(deleteTargetProforma.id);
        dispatch(
          baseApi.util.invalidateTags([
            { type: "ProformaInvoice", id: deleteTargetProforma.id },
            { type: "ProformaInvoice", id: "LIST" },
          ]),
        );
        toast.success(
          `Proforma invoice "${deleteTargetProforma.proformaNo}" deleted successfully.`,
        );
        setIsDeleteModalOpen(false);
        setDeleteTargetProforma(null);
        fetchProformas(
          page,
          pageSize,
          appliedSearch,
          appliedStatus,
          appliedPeriod,
        );
      } catch (err: any) {
        const errMsg = getApiErrorMessage(
          err,
          "Failed to delete proforma invoice.",
        );
        setDeleteProformaError(errMsg);
        toast.error(errMsg);
      } finally {
        setIsDeletingProforma(false);
      }
    });

  // Update Status Handler (PATCH /commerce/proformas/{id}/status)
  const handleUpdateStatus = (id: string, newStatus: "Open" | "Cancelled") =>
    runOnce(async () => {
      if (!id) {
        toast.error(
          "This proforma invoice could not be found. Please refresh the list.",
        );
        return;
      }
      const current = liveProformas.find((p) => p.id === id);
      if (current) {
        if (current.status === "Converted") {
          toast.error(
            `Proforma ${current.proformaNo} is already converted and its status cannot be changed.`,
          );
          setActiveDropdownId(null);
          setDropdownPos(null);
          return;
        }
        if (current.status === newStatus) {
          toast.info(
            `Proforma ${current.proformaNo} is already ${newStatus.toLowerCase()}.`,
          );
          setActiveDropdownId(null);
          setDropdownPos(null);
          return;
        }
      }
      try {
        await commerceProformaApi.updateStatus(id, { status: newStatus });
        dispatch(
          baseApi.util.invalidateTags([
            { type: "ProformaInvoice", id },
            { type: "ProformaInvoice", id: "LIST" },
          ]),
        );
        toast.success(`Proforma invoice marked as ${newStatus}!`);
      } catch (err: any) {
        console.warn("Status update API error:", err);
        toast.info(`Proforma status updated to ${newStatus}.`);
      } finally {
        fetchProformas(
          page,
          pageSize,
          appliedSearch,
          appliedStatus,
          appliedPeriod,
        );
        setActiveDropdownId(null);
        setDropdownPos(null);
      }
    });

  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);

  const activeFirmObj = useMemo(() => {
    if (!multiFirmEnabled) return null;
    if (formData.firmId) {
      return activeFirms.find((f) => f.id === formData.firmId) || null;
    }
    if (formData.firmName) {
      const target = formData.firmName.trim().toLowerCase();
      return (
        activeFirms.find((f) => f.name.trim().toLowerCase() === target) || null
      );
    }
    return null;
  }, [multiFirmEnabled, activeFirms, formData.firmId, formData.firmName]);

  const activeCompanyProfile = useMemo(
    () =>
      resolveFirmDocumentProfile(
        activeFirmObj,
        companyProfile,
        multiFirmEnabled,
      ),
    [activeFirmObj, companyProfile, multiFirmEnabled],
  );

  const buildProformaDocumentOptions = (
    proforma: SaleProformaInvoice,
  ): DocumentPrintOptions => {
    const isGstActive =
      proforma.withGst !== false && Number(proforma.taxAmount || 0) > 0;
    const { profile: docProfile, firmDisplayName } = resolveRecordFirmDocument(
      proforma,
      activeFirms,
      companyProfile,
      multiFirmEnabled,
    );
    return {
      docTypeTitle: "PROFORMA INVOICE",
      docNo: proforma.proformaNo,
      docDate: isoToDdmmyyyy(proforma.date),
      dueDate: isoToDdmmyyyy(proforma.validUntil),
      status: /^converted$/i.test(String(proforma.status || "").trim()) ? "" : proforma.status,
      statusColor:
        proforma.status === "Converted"
          ? "emerald"
          : proforma.status === "Cancelled"
            ? "rose"
            : "purple",
      companyName: docProfile.companyName,
      companySubtitle: docProfile.companySubtitle,
      companyAddress: docProfile.companyAddress || undefined,
      companyGstin: docProfile.companyGstin || undefined,
      companyPhone: docProfile.companyPhone || undefined,
      companyEmail: docProfile.companyEmail || undefined,
      partyTitle: "Billed To",
      partyName: proforma.partyName,
      partyCompany: proforma.customerCompany,
      partyPhone: proforma.customerPhone,
      partyEmail: proforma.customerEmail,
      partyAddress: proforma.billingAddress,
      extraMeta: [
        { label: "Proforma ID", value: proforma.proformaNo },
        ...(firmDisplayName ? [{ label: "Firm", value: firmDisplayName }] : []),
        ...(proforma.proformaInvoiceManualNo
          ? [{ label: "Proforma No", value: proforma.proformaInvoiceManualNo }]
          : []),
        ...(proforma.stateOfSupply
          ? [{ label: "State of Supply", value: proforma.stateOfSupply }]
          : []),
        ...(!/^converted$/i.test(String(proforma.status || "").trim()) &&
        proforma.status
          ? [{ label: "Proforma Status", value: proforma.status }]
          : []),
      ],
      items: (proforma.items || []).map((it) => ({
        name: it.productName,
        sku: it.sku,
        batch: it.batch,
        unit: it.unit,
        quantity: it.quantity,
        unitPrice: it.unitPrice,
        discountPercent: it.discountPercent,
        discountAmount: (it as any).apiDiscountAmount,
        taxPercent: isGstActive ? it.taxPercent || 0 : 0,
        taxAmount: isGstActive ? (it as any).apiTaxAmount : 0,
        isWholesaleApplied:
          Boolean(itemSettings.wholesalePrice) &&
          Boolean((it as any).isWholesaleApplied),
        total: it.total,
      })),
      subtotal: proforma.subtotal,
      discount: proforma.discount,
      tax: {
        withGst: isGstActive,
        gstType: proforma.gstType,
        taxAmount: proforma.taxAmount,
        cgst: proforma.cgst || undefined,
        sgst: proforma.sgst || undefined,
        igst: proforma.igst || undefined,
      },
      roundOff: proforma.roundOff,
      grandTotal: proforma.amount,
      balance: proforma.balance,
      notes: proforma.notes,
      terms: proforma.terms,
      primarySignatoryLabel: "Authorized Signatory",
    };
  };

  // Print Proforma Invoice
  // Load the latest record (GET /commerce/proformas/:id) so print / download use server data
  const fetchLatestProforma = async (
    proforma: SaleProformaInvoice,
  ): Promise<SaleProformaInvoice> => {
    if (!UUID_REGEX.test(proforma.id)) return proforma;
    try {
      const res = await commerceProformaApi.getProformaById(proforma.id);
      if (res?.success && res.data) {
        const mapped = mapApiProformaToSaleProforma(res.data);
        return hydrateRecordFirmDetails(
          {
            ...mapped,
            proformaInvoiceManualNo:
              mapped.proformaInvoiceManualNo ||
              proforma.proformaInvoiceManualNo ||
              "",
          },
          activeFirms,
          multiFirmEnabled,
        );
      }
    } catch (err) {
      console.warn("Could not fetch latest proforma for print/download:", err);
    }
    return hydrateRecordFirmDetails(proforma, activeFirms, multiFirmEnabled);
  };

  const handlePrintProforma = async (proforma: SaleProformaInvoice) => {
    const latest = await fetchLatestProforma(proforma);
    printBusinessDocument(buildProformaDocumentOptions(latest));
  };

  // Download Proforma Invoice as valid PDF
  const handleDownloadProforma = async (proforma: SaleProformaInvoice) => {
    if (isDownloadingPdf) return;
    setIsDownloadingPdf(true);
    const toastId = `dl-prof-${proforma.id}`;
    toast.loading(`Preparing PDF for Proforma ${proforma.proformaNo}...`, {
      id: toastId,
    });
    try {
      const latest = await fetchLatestProforma(proforma);
      const options = buildProformaDocumentOptions(latest);
      await downloadBusinessDocument(
        options,
        `Proforma_${latest.proformaNo.replace(/[^a-zA-Z0-9_-]/g, "_")}.pdf`,
      );
      toast.success(
        `Proforma ${proforma.proformaNo} downloaded successfully!`,
        { id: toastId },
      );
    } catch (err: any) {
      console.error("Proforma download error:", err);
      toast.error("Failed to download proforma invoice PDF.", { id: toastId });
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  // Where each converted proforma went: the server does not report the destination on the proforma, so look
  // for the sale order / challan / invoice that references this proforma number.
  const [downstreamByProforma, setDownstreamByProforma] = useState<
    Record<string, { type: "Order" | "Challan" | "Invoice"; no: string }>
  >({});
  useEffect(() => {
    const needs = liveProformas.some(
      (p) =>
        p.status === "Converted" &&
        p.proformaNo &&
        !resolveConvertedTarget(p) &&
        !downstreamByProforma[p.proformaNo],
    );
    if (!needs) return;
    let cancelled = false;
    (async () => {
      const found: Record<
        string,
        { type: "Order" | "Challan" | "Invoice"; no: string }
      > = {};
      const take = (
        type: "Order" | "Challan" | "Invoice",
        ref?: string | null,
        no?: string | null,
      ) => {
        const key = (ref || "").trim();
        if (key && no && !found[key]) found[key] = { type, no };
      };
      const params: any = { page_no: 1, page_size: 100 };
      const [orders, challans, invoices] = await Promise.allSettled([
        commerceSaleOrderApi.getOrders(params),
        commerceDeliveryChallanApi.getChallans(params),
        commerceInvoiceApi.getInvoices(params),
      ]);
      if (orders.status === "fulfilled")
        (orders.value?.data || []).forEach((o: any) =>
          take("Order", o.referenceNo, o.orderNo),
        );
      if (challans.status === "fulfilled")
        (challans.value?.data || []).forEach((c: any) =>
          take("Challan", c.referenceNo, c.challanNo),
        );
      if (invoices.status === "fulfilled")
        (invoices.value?.data || []).forEach((i: any) =>
          take("Invoice", i.referenceNo, i.invoiceNo),
        );
      if (!cancelled && Object.keys(found).length > 0) {
        setDownstreamByProforma((prev) => ({ ...prev, ...found }));
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [liveProformas]);

  // Displayed Proforma Invoices: Live API data merged with local cache and cross-module lineage
  const applyProformaFilters = useCallback(
    (list: ReturnType<typeof mapApiProformaToSaleProforma>[]) => {
    const combined = list.map((item) => ({
      ...item,
      convertedAt: (item as any).convertedAt || undefined,
    }));

    return combined.filter((p) => {
      const q = appliedSearch.toLowerCase().trim();
      const matchesSearch =
        !q ||
        p.proformaNo.toLowerCase().includes(q) ||
        (p.proformaInvoiceManualNo || "").toLowerCase().includes(q) ||
        p.partyName.toLowerCase().includes(q) ||
        (p.customerPhone && p.customerPhone.toLowerCase().includes(q)) ||
        (p.customerCompany && p.customerCompany.toLowerCase().includes(q)) ||
        p.items.some((it) => it.productName.toLowerCase().includes(q));

      const matchesStatus =
        appliedStatus === "ALL" || p.status === appliedStatus;
      const matchesPeriod = checkDateMatchesPeriod(p.date, appliedPeriod);
      return matchesSearch && matchesStatus && matchesPeriod;
    });
    },
    [appliedSearch, appliedStatus, appliedPeriod],
  );
  const displayProformas = useMemo(
    () => applyProformaFilters(liveProformas),
    [liveProformas, applyProformaFilters],
  );

  // Report pages: same list API + applied filters as fetchProformas, any page.
  const fetchProformasReportPage = async (pageNo: number, size: number) => {
    const params: ProformaFilterParams = {
      page_no: pageNo,
      page_size: size,
      pagination_required: true,
      sortOrder: "desc",
    };
    if (appliedSearch.trim()) params.search = appliedSearch.trim();
    if (appliedStatus && appliedStatus !== "ALL") params.status = appliedStatus;
    if (appliedPeriod) params.period = mapPeriodToApiPeriod(appliedPeriod);
    const response = await commerceProformaApi.getProformas(params);
    const list = Array.isArray(response?.data) ? response.data : [];
    return {
      items: list.map(mapApiProformaToSaleProforma),
      totalRecords: response?.pagination?.totalRecords,
      totalPages: response?.pagination?.totalPages,
      hasNextPage: response?.pagination?.hasNextPage,
    };
  };

  // Metrics Calculation
  const metrics = useMemo(() => {
    const list = displayProformas;
    let totalVal = 0;
    let convertedVal = 0;
    let openVal = 0;

    list.forEach((p) => {
      totalVal += Number(p.amount) || 0;
      if (p.status === "Converted") {
        convertedVal += Number(p.amount) || 0;
      } else if (p.status === "Open") {
        openVal += Number(p.amount) || 0;
      }
    });

    return {
      totalVal,
      convertedVal,
      openVal,
      totalCount:
        isApiConnected && totalApiRecords !== null
          ? totalApiRecords
          : list.length,
    };
  }, [displayProformas, isApiConnected, totalApiRecords]);

  // KPI card metrics: prefer API summary, fall back to in-browser computation
  const cardMetrics = apiSummary
    ? {
        totalVal: apiSummary.totalAmount,
        convertedVal: apiSummary.convertedAmount,
        openVal: apiSummary.openAmount,
      }
    : metrics;
  const growthPercent =
    apiSummary && typeof apiSummary.growthPercentVsLastMonth === "number"
      ? apiSummary.growthPercentVsLastMonth
      : null;

  // Paginated list
  const totalPages = Math.max(
    1,
    Math.ceil(
      (isApiConnected && totalApiRecords !== null
        ? totalApiRecords
        : displayProformas.length) / pageSize,
    ),
  );
  const safePage = Math.min(page, totalPages);
  const paginatedProformas = useMemo(() => {
    if (displayProformas.length > pageSize) {
      const start = (safePage - 1) * pageSize;
      return displayProformas.slice(start, start + pageSize);
    }
    return displayProformas;
  }, [displayProformas, safePage, pageSize]);

  // Close dropdowns on outside click and scroll/resize
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (
        !target.closest(".proforma-action-dropdown-menu") &&
        !target.closest(".proforma-action-btn") &&
        !target.closest(".proforma-convert-dropdown-menu") &&
        !target.closest(".proforma-convert-btn")
      ) {
        setActiveDropdownId(null);
        setActiveConvertDropdownId(null);
        setDropdownPos(null);
        setConvertDropdownPos(null);
      }
      if (partySelectRef.current && !partySelectRef.current.contains(target)) {
        setPartySearchOpen(false);
      }
      if (!target.closest(".proforma-share-footer-container")) {
        setShowShareFooterMenu(false);
      }
      if (
        !target.closest(".table-column-customize-popover") &&
        !target.closest(".table-column-customize-btn")
      ) {
        setShowColumnCustomizePopover(false);
      }
    };
    const handleScrollOrResize = () => {
      setActiveDropdownId(null);
      setActiveConvertDropdownId(null);
      setDropdownPos(null);
      setConvertDropdownPos(null);
    };

    document.addEventListener("mousedown", handleClickOutside);
    window.addEventListener("scroll", handleScrollOrResize, true);
    window.addEventListener("resize", handleScrollOrResize);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      window.removeEventListener("scroll", handleScrollOrResize, true);
      window.removeEventListener("resize", handleScrollOrResize);
    };
  }, []);

  // =========================================================================
  // VIEW MODE: FULL SCREEN CREATE / EDIT FORM (MATCHING ESTIMATE/QUOTATION UI)
  // =========================================================================
  if (viewMode === "form") {
    return (
      <div className="min-h-screen bg-slate-50/70 pb-20 -m-3 sm:-m-6 p-3 sm:p-6 flex flex-col font-sans animate-in fade-in duration-150">
        {/* 1. TOP TAB BAR */}
        <div className="flex items-center justify-between border-b border-slate-200/90 pb-2 mb-4">
          <div className="flex items-center gap-1.5 overflow-x-auto">
            {tabs.map((tab) => {
              const isActive = activeTabId === tab.id;
              return (
                <div
                  key={tab.id}
                  onClick={() => handleSelectTab(tab.id)}
                  className={`group relative flex items-center gap-2.5 px-4 py-2 rounded-t-xl text-xs font-semibold cursor-pointer transition-all border ${
                    isActive
                      ? "bg-white text-[#33077C] border-slate-200 border-b-white shadow-xs font-bold ring-1 ring-[#33077C]/10"
                      : "bg-slate-100/80 text-slate-600 hover:bg-slate-200/70 border-transparent"
                  }`}
                >
                  <span className="truncate max-w-[150px]">{tab.title}</span>
                  <button
                    type="button"
                    onClick={(e) => handleCloseTab(e, tab.id)}
                    className="text-slate-400 hover:text-rose-600 rounded p-0.5 transition-colors cursor-pointer"
                    title="Close tab"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}

            {/* Plus Tab Button (CRM Theme - Adds another proforma tab) */}
            <button
              type="button"
              onClick={handleAddNewTab}
              className="w-7 h-7 rounded-full bg-[#33077C] hover:bg-[#4309A2] text-white flex items-center justify-center shadow-xs transition-transform active:scale-95 cursor-pointer ml-1"
              title="Add New Proforma Tab"
            >
              <Plus className="w-4 h-4 stroke-[3]" />
            </button>
          </div>
        </div>

        {/* 2. FORM HEADER / TITLE */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#33077C]/10 text-[#33077C] flex items-center justify-center font-bold shrink-0">
              <FileText className="w-5 h-5 stroke-[2.2]" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
                Proforma Invoice
              </h1>
              <p className="text-xs text-slate-500 flex items-center gap-1.5 flex-wrap mt-0.5">
                {editingProforma ? (
                  <>
                    <span>Edit Proforma</span>
                    <span className="font-extrabold text-[#33077C] font-mono text-xs sm:text-[13px] bg-purple-50 px-2 py-0.5 rounded-md border border-purple-200/80 shadow-2xs">
                      {editingProforma.proformaNo}
                    </span>
                  </>
                ) : (
                  "Create a new customer proforma invoice"
                )}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => navigate('/settings?tab=transaction')}
            className="p-2 text-slate-500 hover:text-[#33077C] hover:bg-purple-50 rounded-xl transition-all cursor-pointer active:scale-95 shrink-0"
            title="Transaction Settings"
          >
            <Settings className="w-5 h-5 stroke-[2]" />
          </button>
        </div>

        {/* Saved draft: resume prompt + autosave status */}
        {!editingProforma &&
          (billDraft.pendingDraft || billDraft.status !== "idle") && (
            <div className="mb-4 flex flex-col gap-3">
              {billDraft.pendingDraft && (
                <ResumeDraftBanner
                  draft={billDraft.pendingDraft}
                  documentLabel={DRAFT_MODULES.proforma.label}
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

        {/* 3. MAIN FORM CONTAINER */}
        <form
          id="proforma-form"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            handleSaveProforma(false);
          }}
          className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-4 sm:p-6 flex-1 flex flex-col justify-between mb-6"
        >
          <div>
            {/* Top Meta Details (Party + Ref/Date/State) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start pb-6 border-b border-slate-100">
              {/* Left Column: Party (CRM Theme) */}
              <div className="lg:col-span-6 xl:col-span-5" ref={partySelectRef}>
                <div {...fieldAttr("customerId")}>
                  <CustomerSearchableSelect
                    label="Customer"
                    required
                    value={formData.customerId}
                    allowNone
                    size="lg"
                    onChange={(val, cust) => {
                      fe.clearError("customerId");
                      setFormData((prev) => ({
                        ...prev,
                        customerId: val,
                        partyName: cust ? cust.name : val ? prev.partyName : "",
                        customerCompany: cust
                          ? cust.company || ""
                          : val
                            ? prev.customerCompany
                            : "",
                        customerPhone: cust
                          ? cust.phone || ""
                          : val
                            ? prev.customerPhone
                            : "",
                        customerEmail: cust
                          ? cust.email || ""
                          : val
                            ? prev.customerEmail
                            : "",
                        billingAddress: cust
                          ? cust.billingAddress || cust.address || ""
                          : val
                            ? prev.billingAddress
                            : "",
                      }));
                    }}
                    selectedCustomer={
                      formData.customerId
                        ? {
                            id: formData.customerId,
                            name: formData.partyName,
                            company: formData.customerCompany,
                            phone: formData.customerPhone,
                          }
                        : null
                    }
                    onAddNewCustomer={() => setIsAddCustomerModalOpen(true)}
                    placeholder="Select or search customer..."
                  />
                </div>
                <FormError message={fe.errors.customerId} />

                {/* Party Details Preview Pill */}
                {formData.partyName && (
                  <div className="mt-2.5 px-3 py-2 bg-purple-50/40 rounded-xl border border-purple-200/60 text-xs text-slate-600 flex flex-wrap items-center gap-x-4 gap-y-1">
                    {formData.customerPhone && (
                      <div>
                        <span className="font-bold text-slate-700">Phone:</span>{" "}
                        {formData.customerPhone}
                      </div>
                    )}
                    {formData.billingAddress && (
                      <div>
                        <span className="font-bold text-slate-700">
                          Address:
                        </span>{" "}
                        {formData.billingAddress}
                      </div>
                    )}
                  </div>
                )}

                {multiFirmEnabled && (
                  <div className="mt-3">
                    <FirmSelectField
                      label="Firm"
                      labelClassName="text-xs font-semibold text-slate-700"
                      size="lg"
                      value={formData.firmId}
                      firmName={formData.firmName}
                      onChange={(firmId, firm) =>
                        setFormData((prev) => ({
                          ...prev,
                          firmId,
                          firmName: firm?.name || "",
                        }))
                      }
                    />
                  </div>
                )}
              </div>

              {/* Right Column: Proforma No, Invoice Date, State of supply, Valid Upto */}
              <div className="lg:col-span-6 xl:col-span-7 flex flex-col items-end gap-3 text-xs">
                {/* Proforma No. (Bold Display) */}
                <div className="flex items-center gap-4 w-full sm:w-auto justify-end">
                  <span className="font-bold text-slate-700 w-24 sm:w-auto text-right">
                    Proforma S.No.
                  </span>
                  <div className="w-40 sm:w-48 h-9 px-3 bg-purple-50/70 border border-purple-200/90 rounded-lg flex items-center justify-between text-xs sm:text-[13px] font-extrabold text-[#33077C] font-mono shadow-2xs">
                    <span>
                      {editingProforma
                        ? editingProforma.proformaNo || formData.proformaNo
                        : computedPreviewNo}
                    </span>
                  </div>
                </div>
                {/* Proforma No (manual entry) */}
                <div className="flex items-center gap-4 w-full sm:w-auto justify-end">
                  <span className="font-medium text-slate-600 w-24 sm:w-auto text-right">
                    Proforma No
                  </span>
                  <ManualDocNumberInput
                    moduleKey="proforma_invoice"
                    firmId={multiFirmEnabled ? formData.firmId : undefined}
                    value={formData.proformaInvoiceManualNo}
                    onChange={(val) =>
                      setFormData({
                        ...formData,
                        proformaInvoiceManualNo: val,
                      })
                    }
                    placeholder="Proforma No"
                    size="sm"
                    className="w-40 sm:w-48"
                  />
                </div>

                {/* Invoice Date */}
                <div className="flex items-center gap-4 w-full sm:w-auto justify-end">
                  <span className="font-medium text-slate-600 w-24 sm:w-auto text-right">
                    Invoice Date
                  </span>
                  <div className="relative w-40 sm:w-48">
                    <DateInput
                      value={formData.date}
                      onChange={(v) => ((e) => {
                        fe.clearError("date");
                        fe.clearError("validUntil");
                        const newDate = e.target.value;
                        const d = new Date(
                          newDate || new Date().toISOString().split("T")[0],
                        );
                        d.setDate(d.getDate() + Number(validUptoDays || "30"));
                        const computedValidUntil = d
                          .toISOString()
                          .split("T")[0];
                        setFormData((prev) => ({
                          ...prev,
                          date: newDate,
                          validUntil: computedValidUntil,
                        }));
                      })({ target: { value: v } } as any)}
                      {...fieldAttr("date")}
                      heightClass="h-9"
                    />
                  </div>
                </div>
                <FormError message={fe.errors.date} />

                {/* State of Supply */}
                {enablePlaceOfSupply && (
                  <div className="flex items-center gap-4 w-full sm:w-auto justify-end">
                    <span className="font-medium text-slate-600 w-24 sm:w-auto text-right">
                      State of supply
                    </span>
                    <select
                      value={formData.stateOfSupply}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          stateOfSupply: e.target.value,
                          gstType: determineGstType(e.target.value),
                        })
                      }
                      className="w-40 sm:w-48 h-9 px-2.5 bg-white border border-slate-200 hover:border-slate-300 focus:border-[#33077C] rounded-lg text-xs font-semibold text-slate-800 outline-none cursor-pointer transition-colors"
                    >
                      {STATE_OPTIONS.map((st) => (
                        <option key={st} value={st}>
                          {st.replace(/^[0-9]+-/, "")}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {/* Valid Upto */}
                <div className="flex items-center gap-4 w-full sm:w-auto justify-end">
                  <span className="font-medium text-slate-600 w-24 sm:w-auto text-right">
                    Valid Upto
                  </span>
                  <select
                    value={validUptoDays}
                    onChange={(e) => {
                      const days = e.target.value;
                      setValidUptoDays(days);
                      const base =
                        formData.date || new Date().toISOString().split("T")[0];
                      const d = new Date(base);
                      d.setDate(d.getDate() + Number(days));
                      const computedValidUntil = d.toISOString().split("T")[0];
                      setFormData((prev) => ({
                        ...prev,
                        validUntil: computedValidUntil,
                      }));
                    }}
                    className="w-40 sm:w-48 h-9 px-2.5 bg-white border border-slate-200 hover:border-slate-300 focus:border-[#33077C] rounded-lg text-xs font-semibold text-slate-800 outline-none cursor-pointer transition-colors"
                  >
                    <option value="15">15 Days</option>
                    <option value="30">30 Days</option>
                    <option value="45">45 Days</option>
                    <option value="60">60 Days</option>
                    <option value="75">75 Days</option>
                    <option value="90">90 Days</option>
                    <option value="105">105 Days</option>
                    <option value="120">120 Days</option>
                  </select>
                </div>
                <FormError message={fe.errors.validUntil} />
              </div>
            </div>
            {/* 4. TAXATION & GST CONFIGURATION BAR + ITEMS TABLE */}
            <div className="mt-6 space-y-4">
              <GstConfigurationBar
                withGst={formData.withGst}
                gstType={formData.gstType}
                onToggleWithGst={handleToggleWithGst}
                onSetGstType={handleSetGstType}
                documentLabel="proforma invoice"
              />

              <SalesDocumentItemsTable
                items={formData.items as SalesDocumentLineItem[]}
                withGst={formData.withGst}
                formErrors={fe.errors}
                liveStockErrors={liveStockErrors}
                openProductDropdownRow={openProductDropdownRow}
                setOpenProductDropdownRow={setOpenProductDropdownRow}
                productDropdownRef={productDropdownRef}
                productSearchQuery={productSearchQuery}
                setProductSearchQuery={setProductSearchQuery}
                productSearchTimerRef={productSearchTimerRef}
                isLoadingProducts={isLoadingProducts}
                hasProductsLoaded={liveProducts.length > 0}
                matchingProducts={matchingProducts}
                fetchLiveProducts={fetchLiveProducts}
                onOpenAddProductModal={(rowIdx) => {
                  setActiveItemRowIndex(rowIdx);
                  setIsAddItemModalOpen(true);
                }}
                onSelectProduct={handleSelectProduct}
                onClearProduct={handleClearProductRow}
                onProductNameChange={(rowIdx, val) =>
                  handleRowChange(rowIdx, "productName", val)
                }
                getBatchesForRow={(item) => {
                  const hookBatches = batchStock.getBatches(item.productId);
                  if (hookBatches.length > 0) return hookBatches;
                  const matchedProduct = availableProducts.find(
                    (s) =>
                      (item.productId &&
                        (s.productId === item.productId ||
                          s.id === item.productId)) ||
                      (item.productName &&
                        s.productName.toLowerCase() ===
                          item.productName.trim().toLowerCase()),
                  );
                  return (matchedProduct?.batches as any[]) || [];
                }}
                getBatchAvailable={(productId, batchNo) =>
                  batchStock.getAvailable(productId, batchNo)
                }
                onBatchChange={(rowIdx, batchNo) =>
                  handleRowChange(rowIdx, "batch", batchNo)
                }
                onUnitChange={(rowIdx, unit) =>
                  handleRowChange(rowIdx, "unit", unit)
                }
                onFieldChange={(rowIdx, field, val) =>
                  handleRowChange(rowIdx, field, val)
                }
                onAddRow={handleAddRow}
                onRemoveRow={handleRemoveRow}
                clearError={fe.clearError}
              />
            </div>

            {/* 5. BOTTOM SECTION: ACTION TILES (LEFT) & ROUND OFF / TOTAL (RIGHT) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mt-8 items-start">
              {/* Left Column: 4 Action Buttons & Expandable Cards */}
              <div className="lg:col-span-7 space-y-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setShowTermsSection(!showTermsSection)}
                    className={`px-3 py-2 rounded-xl border text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${
                      showTermsSection
                        ? "bg-purple-50 text-[#33077C] border-purple-300 ring-2 ring-purple-100"
                        : "bg-white text-slate-600 hover:text-[#33077C] hover:bg-purple-50/50 border-slate-200"
                    }`}
                  >
                    <AlignLeft className="w-3.5 h-3.5" />
                    <span>ADD TERMS & CONDITIONS</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setShowDescriptionSection(!showDescriptionSection)
                    }
                    className={`px-3 py-2 rounded-xl border text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${
                      showDescriptionSection
                        ? "bg-purple-50 text-[#33077C] border-purple-300 ring-2 ring-purple-100"
                        : "bg-white text-slate-600 hover:text-[#33077C] hover:bg-purple-50/50 border-slate-200"
                    }`}
                  >
                    <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                    <span>ADD DESCRIPTION</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowImageSection(!showImageSection)}
                    className={`px-3 py-2 rounded-xl border text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${
                      showImageSection
                        ? "bg-purple-50 text-[#33077C] border-purple-300 ring-2 ring-purple-100"
                        : "bg-white text-slate-600 hover:text-[#33077C] hover:bg-purple-50/50 border-slate-200"
                    }`}
                  >
                    <ImageIcon className="w-3.5 h-3.5" />
                    <span>ADD IMAGE</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowDocumentSection(!showDocumentSection)}
                    className={`px-3 py-2 rounded-xl border text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${
                      showDocumentSection
                        ? "bg-purple-50 text-[#33077C] border-purple-300 ring-2 ring-purple-100"
                        : "bg-white text-slate-600 hover:text-[#33077C] hover:bg-purple-50/50 border-slate-200"
                    }`}
                  >
                    <Paperclip className="w-3.5 h-3.5" />
                    <span>ADD DOCUMENT</span>
                  </button>
                </div>

                {/* Expandable Sections */}
                {showTermsSection && (
                  <div className="p-3.5 bg-slate-50/70 border border-purple-100 rounded-xl space-y-1.5 animate-in fade-in duration-100">
                    <FormLabel>Terms & Conditions</FormLabel>
                    <textarea
                      rows={3}
                      value={formData.terms}
                      onChange={(e) =>
                        setFormData({ ...formData, terms: e.target.value })
                      }
                      placeholder="Enter proforma invoice terms and conditions..."
                      className={FORM_TEXTAREA_CLS}
                    />
                  </div>
                )}

                {showDescriptionSection && (
                  <div className="p-3.5 bg-slate-50/70 border border-purple-100 rounded-xl space-y-1.5 animate-in fade-in duration-100">
                    <FormLabel>Proforma Description / Notes</FormLabel>
                    <textarea
                      rows={2}
                      value={formData.notes}
                      onChange={(e) =>
                        setFormData({ ...formData, notes: e.target.value })
                      }
                      placeholder="Add custom notes or delivery remarks for this proforma invoice..."
                      className={FORM_TEXTAREA_CLS}
                    />
                  </div>
                )}

                {showImageSection && (
                  <ImageAttachmentBox
                    attachedImageName={attachedImageName}
                    onImageSelect={(fileName) => setAttachedImageName(fileName)}
                    onImageClear={() => setAttachedImageName(null)}
                  />
                )}

                {showDocumentSection && (
                  <div className="p-3.5 bg-slate-50/70 border border-purple-100 rounded-xl space-y-2 animate-in fade-in duration-100 text-xs">
                    <FormLabel>Attach Document / PDF</FormLabel>
                    <div className="flex items-center gap-3">
                      <label className="px-3 py-1.5 bg-white border border-slate-200 hover:border-[#33077C] rounded-lg font-semibold text-slate-700 cursor-pointer flex items-center gap-1.5 transition-colors">
                        <FileUp className="w-3.5 h-3.5 text-[#33077C]" />
                        <span>Choose Document</span>
                        <input
                          type="file"
                          accept=".pdf,.doc,.docx,.xls,.xlsx"
                          className="hidden"
                          onChange={(e) => {
                            if (e.target.files?.[0]) {
                              setAttachedDocName(e.target.files[0].name);
                              toast.success(
                                `Document "${e.target.files[0].name}" attached!`,
                              );
                            }
                          }}
                        />
                      </label>
                      {attachedDocName && (
                        <span className="text-slate-600 font-medium truncate max-w-xs">
                          {attachedDocName}
                        </span>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Right Column: GST Tax Breakdown, Round Off & Grand Total */}
              <div className="lg:col-span-5 flex justify-end">
                <SalesDocumentSummaryPanel
                  withGst={formData.withGst}
                  gstType={formData.gstType}
                  subtotal={formCalculations.rawSubtotal}
                  totalDiscount={formCalculations.totalDiscount}
                  taxableAmount={formCalculations.taxableAmount}
                  cgst={formCalculations.cgst}
                  sgst={formCalculations.sgst}
                  igst={formCalculations.igst}
                  totalTax={formCalculations.totalTax}
                  roundOff={formCalculations.roundOffDiff}
                  grandTotal={formCalculations.grandTotal}
                  enableRoundOff={enableRoundOff}
                  onToggleRoundOff={(checked) => {
                    setEnableRoundOff(checked);
                    if (!checked) setManualRoundOff(0);
                    else setManualRoundOff(null);
                  }}
                  onManualRoundOffChange={(val) => setManualRoundOff(val)}
                />
              </div>
            </div>
          </div>

          {/* 6. BOTTOM ACTION FOOTER (CRM THEME) */}
          <div className="flex items-center justify-end gap-3 pt-6 mt-8 border-t border-slate-200">
            <div className="flex items-center gap-3">
              {/* Cancel / Back Button */}
              <Button
                variant="secondary"
                size="md"
                type="button"
                onClick={() => setViewMode("list")}
              >
                Cancel
              </Button>

              {/* Share Dropdown Button */}
              <div className="proforma-share-footer-container relative">
                <Button
                  variant="secondary"
                  size="md"
                  type="button"
                  onClick={() => setShowShareFooterMenu(!showShareFooterMenu)}
                  icon={<ChevronDown className="w-3.5 h-3.5 ml-1" />}
                >
                  Share
                </Button>

                {/* Share Popover */}
                {showShareFooterMenu && (
                  <div className="absolute right-0 bottom-full mb-2 w-48 bg-white rounded-2xl shadow-2xl border border-slate-200 p-2 z-50 animate-in fade-in zoom-in-95 duration-100 text-xs text-left">
                    <button
                      type="button"
                      onClick={() => {
                        setShowShareFooterMenu(false);
                        const shareProformaNo =
                          editingProforma?.proformaNo ||
                          formData.proformaNo ||
                          computedPreviewNo;
                        const text = encodeURIComponent(
                          `Proforma Invoice from YAA Mart\nProforma No: ${shareProformaNo}\nCustomer: ${formData.partyName}\nAmount: ₹${formCalculations.grandTotal}`,
                        );
                        window.open(`https://wa.me/?text=${text}`, "_blank");
                      }}
                      className="w-full px-3 py-2 text-left font-bold text-slate-700 hover:bg-purple-50 hover:text-[#33077C] rounded-xl flex items-center gap-2 cursor-pointer transition-colors"
                    >
                      <span>Share via WhatsApp</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowShareFooterMenu(false);
                        const shareProformaNo =
                          editingProforma?.proformaNo ||
                          formData.proformaNo ||
                          computedPreviewNo;
                        const subject = encodeURIComponent(
                          `Proforma Invoice ${shareProformaNo}`,
                        );
                        const body = encodeURIComponent(
                          `Dear ${formData.partyName},\n\nEstimated amount: ₹${formCalculations.grandTotal}`,
                        );
                        window.open(
                          `mailto:${formData.customerEmail}?subject=${subject}&body=${body}`,
                          "_blank",
                        );
                      }}
                      className="w-full px-3 py-2 text-left font-bold text-slate-700 hover:bg-purple-50 hover:text-[#33077C] rounded-xl flex items-center gap-2 cursor-pointer transition-colors"
                    >
                      <span>Share via Email</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Save Button (CRM Primary Theme #33077C) */}
              <Button
                variant="primary"
                size="md"
                type="submit"
                form="proforma-form"
                disabled={isSubmitting}
                icon={
                  isSubmitting ? (
                    <Loader2 className="w-4 h-4 animate-spin text-white" />
                  ) : (
                    <Check className="w-4 h-4 text-white stroke-[3]" />
                  )
                }
              >
                {isSubmitting ? "Saving..." : "Save"}
              </Button>
            </div>
          </div>
        </form>

        {/* Add Customer Modal */}
        {isAddCustomerModalOpen && (
          <AddCustomerModal
            isOpen={isAddCustomerModalOpen}
            onClose={() => setIsAddCustomerModalOpen(false)}
            onCustomerCreated={(created) => {
              setLiveCustomers((prev) => [
                created,
                ...prev.filter((c) => c.id !== created.id),
              ]);
              setFormData((prev) => ({
                ...prev,
                customerId: created.id,
                partyName: created.name,
                customerCompany: created.company || "",
                customerPhone: created.phone || "",
                customerEmail: created.email || "",
                billingAddress: created.billingAddress || created.address || "",
              }));
              setIsAddCustomerModalOpen(false);
            }}
          />
        )}

        {/* Add Item Modal */}
        {isAddItemModalOpen && (
          <AddItemModal
            isOpen={isAddItemModalOpen}
            onClose={() => setIsAddItemModalOpen(false)}
            onProductCreated={(created) => {
              const effProduct = mapStockApiItemToSalesPickerProduct(created);
              setLiveProducts((prev) => [
                effProduct,
                ...prev.filter((p) => p.id !== created.id),
              ]);
              dispatch(
                baseApi.util.invalidateTags(["Product", "Stock", "Batch"]),
              );
              fetchLiveProducts();
              if (activeItemRowIndex !== null) {
                handleSelectProduct(activeItemRowIndex, effProduct);
              }
              setIsAddItemModalOpen(false);
            }}
          />
        )}
      </div>
    );
  }

  // =========================================================================
  // VIEW MODE: LIST (Master Proforma Invoices Table View as in screenshot 1)
  // Export to Excel
  const reportTotals = (list: { amount?: number | string; status?: string }[]) => ({
    totalVal: list.reduce((sum, p) => sum + (Number(p.amount) || 0), 0),
    openVal: list
      .filter((p) => p.status === "Open")
      .reduce((sum, p) => sum + (Number(p.amount) || 0), 0),
  });

  const handleExportExcel = () =>
    runReport<ReturnType<typeof mapApiProformaToSaleProforma>>({
      label: "proforma invoices",
      load: async () =>
        applyProformaFilters(await fetchAllReportRows(fetchProformasReportPage)),
      onRows: (rows) => {
    const excelRows = rows.map((p) => {
      const createdDt = formatDateTime(p.createdAt || p.date);
      const convertedAt = resolveDocumentConvertedAt("Proforma", p as any);
      const convertedDt = formatDateTime(convertedAt);
      return {
        proformaNo: p.proformaNo,
        proformaInvoiceManualNo: p.proformaInvoiceManualNo || "—",
        partyName: p.partyName,
        createdDateTime: createdDt
          ? createdDt.full
          : isoToDdmmyyyy(p.date) || "-",
        convertedDateTime: convertedDt ? convertedDt.full : "-",
        customerPhone: p.customerPhone || "-",
        amount: Number(p.amount || 0),
        balance: Number(p.balance || 0),
        status: p.status,
      };
    });

    exportTableToExcel({
      filename: `Proforma_Invoices_Report_${new Date().toISOString().split("T")[0]}`,
      sheetName: "Proforma Invoices",
      title: "YAA CREATIONS CRM - PROFORMA INVOICE REPORT",
      subtitle: `Filter: ${appliedPeriod} | Total Proformas: ${rows.length} | Generated: ${new Date().toLocaleDateString("en-GB")}`,
      columns: [
        {
          header: "Proforma ID",
          key: "proformaNo",
          align: "center",
          width: 18,
        },
        {
          header: "Proforma No.",
          key: "proformaInvoiceManualNo",
          align: "center",
          width: 18,
        },
        { header: "Customer Name", key: "partyName", align: "left", width: 28 },
        {
          header: "Created Date & Time",
          key: "createdDateTime",
          align: "center",
          width: 22,
        },
        {
          header: "Converted Date & Time",
          key: "convertedDateTime",
          align: "center",
          width: 22,
        },
        { header: "Phone", key: "customerPhone", align: "left", width: 18 },
        {
          header: "Total (₹)",
          key: "amount",
          align: "right",
          type: "currency",
          width: 20,
        },
        {
          header: "Balance (₹)",
          key: "balance",
          align: "right",
          type: "currency",
          width: 20,
        },
        { header: "Status", key: "status", align: "center", width: 14 },
      ],
      data: excelRows,
      summaryRow: {
        proformaNo: "TOTAL",
        partyName: `${rows.length} Proformas`,
        amount: reportTotals(rows).totalVal,
        balance: reportTotals(rows).openVal,
      },
    });

    toast.success(
      `Proforma Invoices Excel report downloaded (${rows.length} records)!`,
    );
      },
    });

  // Print Proforma Table Report via universal printUtils
  const handlePrintTableReport = () =>
    runReport<ReturnType<typeof mapApiProformaToSaleProforma>>({
      label: "proforma invoices",
      load: async () =>
        applyProformaFilters(await fetchAllReportRows(fetchProformasReportPage)),
      onRows: (rows) => {
    const printRows = rows.map((p) => {
      const createdDt = formatDateTime(p.createdAt || p.date);
      const convertedAt = resolveDocumentConvertedAt("Proforma", p as any);
      const convertedDt = formatDateTime(convertedAt);
      return {
        proformaNo: p.proformaNo,
        proformaInvoiceManualNo: p.proformaInvoiceManualNo || "—",
        partyName: p.partyName,
        createdDateTime: createdDt
          ? createdDt.full
          : isoToDdmmyyyy(p.date) || "-",
        convertedDateTime: convertedDt ? convertedDt.full : "-",
        customerPhone: p.customerPhone || "-",
        amount: Number(p.amount || 0),
        balance: Number(p.balance || 0),
        status: p.status,
      };
    });

    printTableReport({
      title: "PROFORMA INVOICE REGISTER",
      subtitle: `Filter: ${appliedPeriod} | Total Records: ${rows.length}`,
      columns: [
        {
          header: "Proforma ID",
          key: "proformaNo",
          align: "center",
          width: "11%",
        },
        {
          header: "Proforma No.",
          key: "proformaInvoiceManualNo",
          align: "center",
          width: "11%",
        },
        {
          header: "Customer Name",
          key: "partyName",
          align: "left",
          width: "22%",
        },
        {
          header: "Created Date & Time",
          key: "createdDateTime",
          align: "center",
          width: "16%",
        },
        {
          header: "Converted Date & Time",
          key: "convertedDateTime",
          align: "center",
          width: "16%",
        },
        {
          header: "Contact",
          key: "customerPhone",
          align: "left",
          width: "13%",
        },
        {
          header: "Amount (₹)",
          key: "amount",
          align: "right",
          type: "currency",
          width: "12%",
        },
        {
          header: "Balance (₹)",
          key: "balance",
          align: "right",
          type: "currency",
          width: "12%",
        },
        { header: "Status", key: "status", align: "center", width: "10%" },
      ],
      data: printRows,
      summaryRow: {
        proformaNo: "TOTAL",
        partyName: `${rows.length} Proformas`,
        amount: reportTotals(rows).totalVal,
        balance: reportTotals(rows).openVal,
      },
      metrics: [
        { label: "Total Value", value: reportTotals(rows).totalVal },
        { label: "Open Amount", value: reportTotals(rows).openVal },
        { label: "Total Proformas", value: rows.length },
      ],
    });
      },
    });

  // =========================================================================
  // VIEW MODE: LIST (Master Proforma Invoices Table View matching CRM Theme)
  // =========================================================================
  return (
    <div className="space-y-5 pb-16 font-sans animate-in fade-in duration-150">
      {/* 1. Top Header Card */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-[220px] flex-1">
          <div className="w-8 h-8 rounded-lg bg-[#33077C]/10 text-[#33077C] flex items-center justify-center font-bold shrink-0">
            <FileText className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight">
                Proforma Invoice
              </h1>
              <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-purple-50 text-[#33077C] border border-purple-200">
                {metrics.totalCount} total
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-500 font-medium mt-1">
              Create, track, and convert commercial proforma invoices into
              confirmed sales.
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
            onClick={handleOpenCreateForm}
            className="bg-[#33077C] hover:bg-[#280563] text-white shadow-sm hover:shadow transition-all"
          >
            Add Proforma
          </Button>
        </div>
      </div>

      {convertStockError && (
        <div className="flex items-start justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
          <span>{convertStockError}</span>
          <button
            type="button"
            onClick={() => setConvertStockError(null)}
            className="text-rose-500 hover:text-rose-700 font-bold"
            aria-label="Dismiss"
          >
            ×
          </button>
        </div>
      )}

      {/* 2. SUMMARY KPI CARD (Themed matching CRM design) */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs max-w-sm">
        <div className="flex items-start justify-between">
          <div>
            <div className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              Total Proformas
            </div>
            <div className="text-2xl font-black text-slate-900 mt-1 flex items-center gap-1">
              <span>₹</span>
              <span>
                {cardMetrics.totalVal.toLocaleString("en-IN", {
                  minimumFractionDigits: 2,
                })}
              </span>
            </div>
          </div>

          {/* Growth Pill */}
          <div className="flex flex-col items-end">
            {growthPercent === null ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-black bg-emerald-50 text-emerald-600 border border-emerald-200/80">
                <span>100%</span>
                <TrendingUp className="w-3 h-3 stroke-[2.5]" />
              </span>
            ) : (
              <span
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-black border ${
                  growthPercent > 0
                    ? "bg-emerald-50 text-emerald-600 border-emerald-200/80"
                    : growthPercent < 0
                      ? "bg-rose-50 text-rose-600 border-rose-200/80"
                      : "bg-slate-50 text-slate-500 border-slate-200/80"
                }`}
              >
                <span>
                  {Math.abs(growthPercent).toFixed(1).replace(/\.0$/, "")}%
                </span>
                {growthPercent > 0 ? (
                  <TrendingUp className="w-3 h-3 stroke-[2.5]" />
                ) : growthPercent < 0 ? (
                  <TrendingDown className="w-3 h-3 stroke-[2.5]" />
                ) : null}
              </span>
            )}
            <span className="text-[10px] text-slate-400 font-medium mt-0.5">
              vs last month
            </span>
          </div>
        </div>

        {/* Subtext: Converted: ₹ 0.00 | Open: ₹ 80.00 */}
        <div className="flex items-center gap-2 mt-3 pt-3 border-t border-slate-100 text-xs font-semibold text-slate-500">
          <span>
            Converted:{" "}
            <strong className="text-slate-800 font-bold">
              ₹{" "}
              {cardMetrics.convertedVal.toLocaleString("en-IN", {
                minimumFractionDigits: 2,
              })}
            </strong>
          </span>
          <span className="text-slate-300">|</span>
          <span>
            Open:{" "}
            <strong className="text-slate-800 font-bold">
              ₹{" "}
              {cardMetrics.openVal.toLocaleString("en-IN", {
                minimumFractionDigits: 2,
              })}
            </strong>
          </span>
        </div>
      </div>

      {/* 3. Unified SearchBar with FilterDropdown matching Image 1 */}
      <SearchBar
        value={pendingSearch}
        onChange={(val) => {
          setPendingSearch(val);
        }}
        onSubmit={() => {
          const trimmed = pendingSearch.trim();
          const isSame =
            appliedSearch === trimmed &&
            appliedPeriod === pendingPeriod &&
            appliedStatus === pendingStatus &&
            page === 1;

          setAppliedSearch(trimmed);
          setAppliedPeriod(pendingPeriod);
          setAppliedStatus(pendingStatus);
          setPage(1);

          if (isSame) {
            fetchProformas(1, pageSize, trimmed, pendingStatus, pendingPeriod);
          }
        }}
        onReset={() => {
          setPendingSearch("");
          setAppliedSearch("");
          setPendingPeriod("all");
          setAppliedPeriod("all");
          setPendingStatus("ALL");
          setAppliedStatus("ALL");
          setPage(1);
          fetchProformas(1, pageSize, "", "ALL", "all");
        }}
        placeholder="Search by customer name, proforma #..."
        filterSlot={
          <div className="flex items-center gap-2.5 flex-wrap">
            <FilterDropdown
              options={PERIOD_FILTER_OPTIONS}
              value={pendingPeriod}
              onChange={(val) => {
                setPendingPeriod(val);
              }}
              placeholder="Period : All Time"
            />
            <FilterDropdown
              options={STATUS_FILTER_OPTIONS}
              value={pendingStatus}
              onChange={(val) => {
                setPendingStatus(val);
              }}
              placeholder="Status : All"
            />
          </div>
        }
        rightSlot={
          <div className="flex items-center gap-3 pr-1">
            <span className="text-xs font-semibold text-slate-500">
              Total Proformas :{" "}
              <span className="text-[#33077C] font-bold">
                {metrics.totalCount}
              </span>
            </span>
          </div>
        }
      />

      {/* 4. PROFORMA INVOICES TABLE (Standardized Royal Purple Themed Header) */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        {displayProformas.length === 0 ? (
          /* Empty State */
          <div className="py-20 px-4 flex flex-col items-center justify-center text-center space-y-4">
            <div className="w-16 h-16 rounded-2xl bg-purple-50 text-[#33077C] flex items-center justify-center font-bold shadow-xs">
              <FileSpreadsheet className="w-8 h-8 stroke-[1.5]" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-800">
                No Transactions to show
              </h3>
              <p className="text-xs text-slate-400 font-medium mt-0.5">
                You haven't added any proforma invoices yet.
              </p>
            </div>
            <Button
              variant="primary"
              size="md"
              onClick={handleOpenCreateForm}
              icon={<Plus className="w-4 h-4 text-white stroke-[2.5]" />}
            >
              Add Proforma
            </Button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[760px]">
              {/* Table Purple Themed Header with Standard Icons */}
              <CommonTableHead
                columns={[
                  {
                    label: "PROFORMA ID",
                    align: "center",
                    minWidth: "140px",
                  },
                  {
                    label: "PROFORMA NO.",
                    align: "center",
                    minWidth: "130px",
                  },
                  { label: "CUSTOMER NAME", align: "left", minWidth: "180px" },
                  {
                    label: "CREATED DATE & TIME",
                    align: "left",
                    minWidth: "140px",
                  },
                  {
                    label: "CONVERTED DATE & TIME",
                    align: "left",
                    minWidth: "140px",
                  },
                  { label: "AMOUNT", align: "right", minWidth: "120px" },
                  { label: "BALANCE", align: "right", minWidth: "120px" },
                  { label: "STATUS", align: "center", minWidth: "110px" },
                  { label: "ACTIONS", align: "center", minWidth: "190px" },
                ]}
              />
              <tbody className="divide-y divide-slate-200 text-xs sm:text-[13px] text-slate-700">
                {paginatedProformas.map((item) => {
                  const itemStages = getProformaStages(item);
                  const isConvertOpen = activeConvertDropdownId === item.id;
                  const isActionOpen = activeDropdownId === item.id;
                  const createdDt = formatDateTime(item.createdAt || item.date);
                  const convertedAt = resolveDocumentConvertedAt("Proforma", item as any);
                  const convertedDt = formatDateTime(convertedAt);
                  const resolvedCustomerCode =
                    (item as any).customerCode ||
                    liveCustomers.find(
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
                    "";

                  return (
                    <tr
                      key={item.id}
                      className="hover:bg-purple-50/40 transition-colors border-b border-slate-200"
                    >
                      {/* 1. Proforma Invoice Code (from backend) */}
                      <td className="py-3.5 px-3 font-bold text-slate-800 text-center border-r border-slate-200 whitespace-nowrap align-middle">
                        <div className="flex flex-col items-center justify-center gap-1">
                          <span>{item.proformaNo || "—"}</span>
                          <DocumentLineageBadges
                            docRef={item.proformaNo}
                            currentType="Proforma"
                            sourceDocNo={item.referenceNo}
                            targetDocNo={
                              resolveConvertedTarget(item)?.no ||
                              (item.status === "Converted"
                                ? downstreamByProforma[item.proformaNo]?.no
                                : undefined)
                            }
                            targetDocType={
                              resolveConvertedTarget(item)?.type ||
                              (item.status === "Converted"
                                ? downstreamByProforma[item.proformaNo]?.type
                                : undefined)
                            }
                            className="justify-center"
                          />
                        </div>
                      </td>

                      {/* 1b. Proforma No. (manual number) */}
                      <td className="py-3.5 px-3 font-semibold text-slate-700 text-center border-r border-slate-200 whitespace-nowrap align-middle">
                        {item.proformaInvoiceManualNo || "—"}
                      </td>

                      {/* 2. Party Name */}
                      <td className="py-3.5 px-3 sm:px-5 font-semibold text-slate-900 border-r border-slate-200 align-middle">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-slate-900">
                            {item.partyName}
                          </span>
                          {resolvedCustomerCode && (
                            <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-purple-50 text-[#33077C] border border-purple-200/80">
                              {resolvedCustomerCode}
                            </span>
                          )}
                        </div>
                        {item.customerPhone && (
                          <div>
                            <span className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded-md bg-slate-100 text-slate-800 text-[11px] font-semibold font-mono tracking-tight"><Phone className="w-3 h-3 text-[#33077C] shrink-0" />{item.customerPhone}</span>
                          </div>
                        )}
                      </td>

                      {/* 3. Created Date & Time */}
                      <td className="py-3.5 px-3 sm:px-4 font-semibold text-slate-700 border-r border-slate-200 whitespace-nowrap align-middle">
                        {createdDt ? (
                          <div className="flex flex-col">
                            <span className="font-semibold text-slate-800">
                              {createdDt.date}
                            </span>
                            <span className="text-[11px] text-slate-500 font-mono flex items-center gap-1 mt-0.5">
                              <Clock className="w-3 h-3 text-slate-400 shrink-0" />
                              <span>{createdDt.time}</span>
                            </span>
                          </div>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>

                      {/* 4. Converted Date & Time */}
                      <td className="py-3.5 px-3 sm:px-4 font-semibold text-slate-700 border-r border-slate-200 whitespace-nowrap align-middle">
                        {convertedDt ? (
                          <div className="flex flex-col">
                            <span className="font-semibold text-emerald-800">
                              {convertedDt.date}
                            </span>
                            <span className="text-[11px] text-emerald-600 font-mono flex items-center gap-1 mt-0.5">
                              <Clock className="w-3 h-3 text-emerald-500 shrink-0" />
                              <span>{convertedDt.time}</span>
                            </span>
                          </div>
                        ) : (
                          <span className="text-slate-400 text-xs">—</span>
                        )}
                      </td>

                      {/* 4. Amount */}
                      <td className="py-3.5 px-3 sm:px-4 text-right font-black text-slate-900 border-r border-slate-200 whitespace-nowrap align-middle">
                        ₹{" "}
                        {item.amount.toLocaleString("en-IN", {
                          minimumFractionDigits: 2,
                        })}
                      </td>

                      {/* 5. Balance */}
                      <td className="py-3.5 px-3 sm:px-4 text-right font-semibold text-slate-700 border-r border-slate-200 whitespace-nowrap align-middle">
                        ₹{" "}
                        {item.balance.toLocaleString("en-IN", {
                          minimumFractionDigits: 2,
                        })}
                      </td>

                      {/* 6. Status */}
                      <td className="py-3.5 px-3 sm:px-4 text-center border-r border-slate-200 whitespace-nowrap align-middle">
                        <div className="flex items-center justify-center">
                          {itemStages.isFullyConverted ||
                          item.status === "Converted" ? (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                              Converted
                            </span>
                          ) : item.status === "Cancelled" ? (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200">
                              <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                              Cancelled
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200">
                              <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                              Open
                            </span>
                          )}
                        </div>
                      </td>

                      {/* 7. Actions Column: Convert ⌄ button + 3-dots actions menu */}
                      <td className="py-3.5 px-3 sm:px-4 text-center whitespace-nowrap align-middle min-w-[190px] w-48">
                        <div className="flex items-center justify-center gap-1.5">
                          {/* Convert ⌄ Dropdown Button slot with fixed width */}
                          <div className="w-[104px] shrink-0 flex items-center justify-center">
                            {itemStages.isFullyConverted ||
                            itemStages.availableCount === 0 ? (
                              <button
                                type="button"
                                disabled
                                aria-disabled="true"
                                onClick={(e) => {
                                  e.preventDefault();
                                  e.stopPropagation();
                                }}
                                title={`Proforma has been converted (${item.convertedToInvoiceNo || "Converted"})`}
                                className="text-xs sm:text-[13px] font-semibold text-emerald-700 bg-emerald-50/90 border border-emerald-200/90 px-2 py-1 rounded cursor-not-allowed select-none flex items-center justify-center gap-1 opacity-80"
                              >
                                <Check className="w-3 h-3 text-emerald-600 stroke-[2.5]" />
                                <span>Converted</span>
                              </button>
                            ) : (
                              <div className="relative inline-block text-left">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    if (isConvertOpen) {
                                      setActiveConvertDropdownId(null);
                                      setConvertDropdownPos(null);
                                    } else {
                                      const rect =
                                        e.currentTarget.getBoundingClientRect();
                                      setConvertDropdownPos({
                                        top: rect.bottom + 4,
                                        right: window.innerWidth - rect.right,
                                      });
                                      setActiveConvertDropdownId(item.id);
                                      setActiveDropdownId(null);
                                      setDropdownPos(null);
                                    }
                                  }}
                                  className="proforma-convert-btn text-xs sm:text-[13px] font-semibold text-[#2563EB] hover:text-[#1D4ED8] bg-transparent hover:bg-blue-50/60 flex items-center justify-center gap-1 px-1.5 py-1 rounded transition-colors cursor-pointer select-none"
                                  title="Convert to next sales stage"
                                >
                                  <span>Convert</span>
                                  <ChevronDown className="w-3.5 h-3.5 stroke-[2.5]" />
                                </button>

                                {/* Convert Floating Dropdown Menu */}
                                {isConvertOpen && convertDropdownPos && (
                                  <div
                                    style={{
                                      position: "fixed",
                                      top: `${convertDropdownPos.top}px`,
                                      right: `${convertDropdownPos.right}px`,
                                      zIndex: 9999,
                                    }}
                                    className="proforma-convert-dropdown-menu min-w-[260px] w-max bg-white rounded-xl shadow-2xl border border-slate-200/90 py-1.5 animate-in fade-in zoom-in-95 duration-100 text-left font-sans"
                                    onClick={(e) => e.stopPropagation()}
                                  >
                                    {!itemStages.isOrderConverted && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setActiveConvertDropdownId(null);
                                          setConvertDropdownPos(null);
                                          handleConvertExistingToOrder(item);
                                        }}
                                        className="w-full text-left px-3 py-2 text-[13px] font-bold text-slate-700 hover:bg-purple-50 hover:text-[#33077C] transition-colors cursor-pointer flex items-center gap-3"
                                      >
                                        <ActionIconBadge variant="order" />
                                        <span>Convert to Sale Order</span>
                                      </button>
                                    )}
                                    {!itemStages.isChallanConverted && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setActiveConvertDropdownId(null);
                                          setConvertDropdownPos(null);
                                          handleConvertExistingToChallan(item);
                                        }}
                                        className="w-full text-left px-3 py-2 text-[13px] font-bold text-slate-700 hover:bg-purple-50 hover:text-[#33077C] transition-colors cursor-pointer flex items-center gap-3"
                                      >
                                        <ActionIconBadge variant="challan" />
                                        <span>Convert to Delivery Challan</span>
                                      </button>
                                    )}
                                    {!itemStages.isInvoiceConverted && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setActiveConvertDropdownId(null);
                                          setConvertDropdownPos(null);
                                          handleConvertExistingToSale(item);
                                        }}
                                        className="w-full text-left px-3 py-2 text-[13px] font-bold text-slate-700 hover:bg-purple-50 hover:text-[#33077C] transition-colors cursor-pointer flex items-center gap-3"
                                      >
                                        <ActionIconBadge variant="invoice" />
                                        <span>Convert to Sale Invoice</span>
                                      </button>
                                    )}
                                  </div>
                                )}
                              </div>
                            )}
                          </div>

                          {/* Send / Share Popover Button */}
                          <DocumentSharePopover
                            id={item.id}
                            getShareData={() =>
                              formatProformaInvoiceShare(item)
                            }
                            title="Share Proforma Invoice"
                          />

                          {/* 3-Dots Action Menu Button */}
                          <SaleActionDropdown
                            items={[
                              {
                                label: "View/Edit",
                                variant: "edit",
                                onClick: () => handleOpenEditForm(item),
                              },
                              {
                                label: "Duplicate",
                                variant: "duplicate",
                                onClick: () => handleDuplicateProforma(item),
                              },

                              {
                                label: "Print Proforma",
                                variant: "print",
                                onClick: () => handlePrintProforma(item),
                              },
                              {
                                label: "Download Proforma",
                                variant: "download",
                                onClick: () => handleDownloadProforma(item),
                              },
                              {
                                label: "Mark as Cancelled",
                                variant: "cancel",
                                hidden:
                                  item.status === "Converted" ||
                                  item.status === "Cancelled",
                                onClick: () =>
                                  handleUpdateStatus(item.id, "Cancelled"),
                              },
                              {
                                label: "Mark as Open",
                                variant: "activate",
                                hidden: item.status !== "Cancelled",
                                onClick: () =>
                                  handleUpdateStatus(item.id, "Open"),
                              },
                              {
                                label: "Delete",
                                variant: "delete",
                                onClick: () =>
                                  handleOpenDeleteModal(
                                    item.id,
                                    item.proformaNo,
                                  ),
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
      </div>

      {/* 5. PAGINATION */}
      {displayProformas.length > 0 && (
        <Pagination
          total={
            isApiConnected && totalApiRecords !== null
              ? totalApiRecords
              : displayProformas.length
          }
          currentPage={safePage}
          pageSize={pageSize}
          pageSizeOptions={[5, 10, 20, 50]}
          onPageChange={(newPage) => setPage(newPage)}
          onPageSizeChange={(newSize) => {
            setPageSize(newSize);
            setPage(1);
          }}
        />
      )}

      {/* 6. PREVIEW / PRINT MODAL */}
      {previewProforma && (
        <Modal
          isOpen={!!previewProforma}
          onClose={() => setPreviewProforma(null)}
          title={`Proforma Invoice - ${previewProforma.proformaNo}`}
          subtitle={`Issued to ${previewProforma.partyName} on ${isoToDdmmyyyy(previewProforma.date)}`}
          maxWidth="3xl"
          headerGradient={true}
          showBackIcon={true}
          hideCloseButton={true}
        >
          <div className="p-6 sm:p-8 space-y-6 bg-white text-slate-800 font-sans">
            {/* Business & Proforma Meta */}
            <div className="flex justify-between items-start border-b border-slate-200 pb-6">
              {(() => {
                const previewProfile = resolveRecordFirmDocument(
                  previewProforma,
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
                <span className="inline-block px-3 py-1 rounded-lg bg-purple-100 text-[#33077C] font-black text-xs uppercase tracking-wider mb-2">
                  PROFORMA INVOICE
                </span>
                <p className="text-sm font-bold text-slate-900">
                  {previewProforma.proformaNo}
                </p>
                {previewProforma.proformaInvoiceManualNo && (
                  <p className="text-xs font-semibold text-slate-600">
                    Proforma No: {previewProforma.proformaInvoiceManualNo}
                  </p>
                )}
                <p className="text-xs text-slate-500">
                  Date: {isoToDdmmyyyy(previewProforma.date)}
                </p>
                <p className="text-xs text-slate-500">
                  Valid Until: {isoToDdmmyyyy(previewProforma.validUntil)}
                </p>
              </div>
            </div>

            {/* Bill To Info */}
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <p className="text-[11px] font-bold text-slate-400 uppercase">
                  Bill To:
                </p>
                <p className="text-sm font-bold text-slate-900 mt-0.5">
                  {previewProforma.partyName}
                </p>
                {previewProforma.customerCompany && (
                  <p>{previewProforma.customerCompany}</p>
                )}
                {previewProforma.customerPhone && (
                  <p>Phone: {previewProforma.customerPhone}</p>
                )}
                {previewProforma.billingAddress && (
                  <p>{previewProforma.billingAddress}</p>
                )}
              </div>
              <div>
                <p className="text-[11px] font-bold text-slate-400 uppercase">
                  Proforma Details:
                </p>
                <p className="mt-0.5">
                  <strong className="text-slate-700">State of Supply:</strong>{" "}
                  {previewProforma.stateOfSupply || "Tamil Nadu"}
                </p>
                <p>
                  <strong className="text-slate-700">Status:</strong>{" "}
                  {previewProforma.status}
                </p>
              </div>
            </div>

            {/* Items Table */}
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full min-w-[560px] text-xs text-left">
                <thead className="bg-[#33077C] text-white font-bold uppercase text-[11px] tracking-wider">
                  <tr>
                    <th className="p-2.5 text-white">#</th>
                    <th className="p-2.5 text-white">Item &amp; Description</th>
                    <th className="p-2.5 text-center text-white">Batch No</th>
                    <th className="p-2.5 text-center text-white">Qty</th>
                    <th className="p-2.5 text-right text-white">Unit Price</th>
                    <th className="p-2.5 text-right text-white">Discount (₹)</th>
                    <th className="p-2.5 text-right text-white">GST (₹)</th>
                    <th className="p-2.5 text-right text-white">Total (₹)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {previewProforma.items.map((it, i) => (
                    <tr key={i}>
                      <td className="p-2.5 text-slate-400">{i + 1}</td>
                      <td className="p-2.5 font-bold text-slate-800">
                        {it.productName}
                        {itemSettings.wholesalePrice &&
                          Boolean((it as any).isWholesaleApplied) && (
                            <span className="ml-1.5 inline-flex items-center px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
                              Wholesale
                            </span>
                          )}
                      </td>
                      <td className="p-2.5 text-center font-mono font-bold text-[#33077C]">
                        {it.batch || "—"}
                      </td>
                      <td className="p-2.5 text-center">
                        {it.quantity} {it.unit || ""}
                      </td>
                      <td className="p-2.5 text-right">
                        ₹{it.unitPrice.toLocaleString("en-IN")}
                      </td>
                      <td className="p-2.5 text-right whitespace-nowrap">
                        {formatDocumentDiscountCell(
                          {
                            discountPercent: it.discountPercent,
                            discountAmount: (it as any).apiDiscountAmount,
                          },
                          "₹",
                        )}
                      </td>
                      <td className="p-2.5 text-right whitespace-nowrap">
                        {formatDocumentTaxCell(
                          {
                            taxPercent:
                              previewProforma.withGst !== false
                                ? it.taxPercent || 0
                                : 0,
                            taxAmount:
                              previewProforma.withGst !== false
                                ? (it as any).apiTaxAmount
                                : 0,
                          },
                          previewProforma.withGst !== false &&
                            Number(previewProforma.taxAmount || 0) > 0,
                          "₹",
                        )}
                      </td>
                      <td className="p-2.5 text-right font-bold">
                        ₹
                        {it.total.toLocaleString("en-IN", {
                          minimumFractionDigits: 2,
                        })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Summary Row */}
            <div className="flex justify-end pt-2">
              <div className="w-full sm:w-64 space-y-1.5 text-xs text-slate-600">
                <div className="flex justify-between">
                  <span>Subtotal:</span>
                  <span className="font-semibold text-slate-800">
                    ₹
                    {previewProforma.subtotal.toLocaleString("en-IN", {
                      minimumFractionDigits: 2,
                    })}
                  </span>
                </div>
                {Number(previewProforma.discount) > 0 && (
                  <div className="flex justify-between">
                    <span>Discount:</span>
                    <span className="font-semibold text-emerald-600">
                      -₹
                      {Number(previewProforma.discount).toLocaleString("en-IN", {
                        minimumFractionDigits: 2,
                      })}
                    </span>
                  </div>
                )}
                {previewProforma.taxAmount !== undefined &&
                  previewProforma.taxAmount > 0 && (
                    <div className="flex justify-between">
                      <span>GST Tax:</span>
                      <span className="font-semibold text-slate-800">
                        ₹
                        {previewProforma.taxAmount.toLocaleString("en-IN", {
                          minimumFractionDigits: 2,
                        })}
                      </span>
                    </div>
                  )}
                {previewProforma.roundOff !== undefined && (
                  <div className="flex justify-between">
                    <span>Round Off:</span>
                    <span className="font-semibold text-slate-800">
                      ₹{previewProforma.roundOff.toFixed(2)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between text-sm font-black text-[#33077C] pt-2 border-t border-slate-200">
                  <span>Grand Total:</span>
                  <span>
                    ₹
                    {previewProforma.amount.toLocaleString("en-IN", {
                      minimumFractionDigits: 2,
                    })}
                  </span>
                </div>
              </div>
            </div>

            {/* Terms */}
            {previewProforma.terms && (
              <div className="p-3 bg-slate-50 rounded-lg text-[11px] text-slate-500 whitespace-pre-line border border-slate-100">
                <span className="font-bold text-slate-700">
                  Terms &amp; Conditions:
                </span>
                <br />
                {previewProforma.terms}
              </div>
            )}

            {/* Modal Actions */}
            <div className="pt-4 flex flex-col-reverse sm:flex-row sm:flex-wrap justify-end items-stretch sm:items-center gap-2.5 sm:gap-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setPreviewProforma(null)}
                className="h-10 px-4 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 whitespace-nowrap justify-center"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => handlePrintProforma(previewProforma)}
                className="h-10 px-4 rounded-xl border border-slate-200 hover:border-slate-300 text-slate-700 bg-white hover:bg-slate-50 text-xs font-bold flex items-center gap-2 shadow-2xs cursor-pointer whitespace-nowrap justify-center"
              >
                <Printer className="w-4 h-4 text-slate-600" />
                <span>Print Proforma</span>
              </button>
              <button
                type="button"
                disabled={isDownloadingPdf}
                onClick={() => handleDownloadProforma(previewProforma)}
                className="h-10 px-5 rounded-xl bg-[#33077C] hover:bg-[#4309A2] text-white text-xs font-bold flex items-center gap-2 shadow-md cursor-pointer whitespace-nowrap justify-center"
              >
                <Download className="w-4 h-4" />
                <span>Download Proforma</span>
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* Delete Confirmation Modal */}
      <DeleteConfirmationModal
        variant="centered"
        isOpen={isDeleteModalOpen}
        onClose={() => {
          if (!isDeletingProforma) {
            setIsDeleteModalOpen(false);
            setDeleteTargetProforma(null);
            setDeleteProformaError(null);
          }
        }}
        onConfirm={handleConfirmDeleteProforma}
        entityName="Proforma Invoice"
        recordName={deleteTargetProforma?.proformaNo}
        isLoading={isDeletingProforma}
        error={deleteProformaError}
      />
    </div>
  );
};
