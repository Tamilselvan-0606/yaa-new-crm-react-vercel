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
import {
  BulkAttachToSaleModal,
  buildBulkConvertState,
} from "./BulkAttachToSaleModal";
import { resolveDocumentNumberPreview } from "../../../utils/documentNumbering";
import React, {
  useState,
  useMemo,
  useEffect,
  useRef,
  useCallback,
} from "react";
import {
  Truck,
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
  FileText,
  User,
  IndianRupee,
  TrendingUp,
  Calendar,
  Building2,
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
  ChevronUp,
  ShoppingBag,
  ShoppingCart,
  FileCheck,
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
  Package,
  Loader2,
  FileSpreadsheet,
  Phone,
} from "lucide-react";
import { AddCustomerModal } from "./AddCustomerModal";
import { AddItemModal } from "../inventory/AddItemModal";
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
import { SearchableSelect } from "../../../components/common/SearchableSelect";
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
import {
  SaleActionDropdown,
  ActionIconBadge,
} from "../utils/SaleActionDropdown";
import {
  DocumentSharePopover,
  formatDeliveryChallanShare,
} from "../../../utils/shareUtils";
import { useAppDispatch } from "../../../hooks/redux";
import { baseApi } from "../../../api/baseApi";
import {
  commerceDeliveryChallanApi,
  mapApiDeliveryChallanToRecord,
  mapDeliveryChallanRecordToPayload,
  DeliveryChallanRecord,
  ExtendedChallanItem,
  UUID_REGEX,
} from "../../../api/commerce/deliveryChallanApi";
import { customerApi } from "../../../api/commerce/customerApi";
import { productApi, isProductActive } from "../../../api/commerce/productApi";
import { ApiCustomer } from "../../../api/commerce/customerTypes";
import { ApiProduct } from "../../../api/commerce/productTypes";
import {
  stockApi,
  mapApiStockToInventoryStockItem,
  ApiStockBatch,
  unpackProducts,
  mapApiCustomerToSalesCustomer,
  useGetNumberingSettingsQuery,
} from "../../../api";
import {
  recordDocumentConversion,
  initializeWorkflowIntegrity,
  isMockChallan,
} from "../../../utils/salesDocumentWorkflow";
import { DocumentLineageBadges } from "../../../components/common/DocumentLineageBadges";
import {
  getConversionState,
  resolveDocumentConvertedAt,
  resolveConvertedTarget,
} from "../../../utils/salesDocumentWorkflow";
import {
  FormLabel,
  FORM_INPUT_CLS,
  getFormInputCls,
  handleNumberOnlyKeyDown,
  handleNonNegativeKeyDown,
} from "../utils/formUtils";
import { ImageAttachmentBox } from "../utils/ImageAttachmentBox";
import { normalizeIndianPhoneTo10Digits } from "../../../utils/validation";
import { FormError } from "../../../components/common/FormError";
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
  useFieldErrors,
  useRevalidateAfterSubmit,
  useSubmitGuard,
  validateLineItems,
} from "../../../utils/formValidation";
import { useBatchStock } from "../../../hooks/useBatchStock";
import { DateInput } from "../../../components/common/DateInput";
import {
  calculateLineItem,
  calculateDocumentTotals,
  determineGstType,
  round2,
} from "../../../utils/financialCalculations";
import { GstConfigurationBar } from "./sales-invoice/GstConfigurationBar";
import {
  SalesDocumentItemsTable,
  type SalesDocumentLineItem,
} from "./SalesDocumentItemsTable";
import { SalesDocumentSummaryPanel } from "./SalesDocumentSummaryPanel";

const PRODUCT_PICK_MSG = "Please choose the product from the list.";
const STOCK_REJECTED_MSG =
  "Not enough stock is available in this batch. Please reduce the quantity.";

/**
 * Batch-stock errors (`items.{i}.quantity`) for the dispatch rows of a challan. Used by both the
 * live display and the save validator so they always agree. No credit is given when editing: the
 * frontend has no reservation data and a challan at this stage is not known to hold stock.
 */
const computeChallanStockErrors = (
  items: ExtendedChallanItem[],
  ctx: {
    enforceStopSale?: boolean;
    resolveProductId: (it: ExtendedChallanItem) => string | undefined;
    getItemType?: (productId: string, it: ExtendedChallanItem) => string | undefined;
    getAvailable?: (productId: string, batch: string) => number | null;
    getProductStockQty?: (productId: string) => number | null | undefined;
  },
): FieldErrors => {
  return computeNegativeStockLineErrors(items, {
    enforceStopSale: ctx.enforceStopSale !== false,
    resolveProductId: (it) => ctx.resolveProductId(it as ExtendedChallanItem),
    getItemType: ctx.getItemType
      ? (pid, it) => ctx.getItemType!(pid, it as ExtendedChallanItem)
      : undefined,
    getBatchAvailable: ctx.getAvailable,
    getProductStockQty: ctx.getProductStockQty,
  });
};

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
    invoiceDate: "invoiceDate",
    challanDate: "invoiceDate",
    dueDate: "dueDate",
    items: "items",
  };
  const out: FieldErrors = {};
  Object.entries(apiErrors).forEach(([path, message]) => {
    const m = path.match(/^items\.(\d+)\.(\w+)$/);
    if (m) {
      const row = rowIndexes[Number(m[1])] ?? Number(m[1]);
      const f = lineField[m[2]];
      if (f) out[`items.${row}.${f}`] = message || (f === "quantity" ? STOCK_REJECTED_MSG : message);
      else out.items = message;
    } else if (topLevel[path]) out[topLevel[path]] = message;
  });
  return out;
};

/**
 * Pure validation for the delivery challan form. Returns an error map (empty = valid).
 * The challan API needs a real customer id and a real product id on every line, so both must resolve.
 * Vehicle / driver fields are optional in the existing form and DTO, so they are not required here.
 */
const validateChallanForm = (
  form: {
    partyName: string;
    customerId?: string | null;
    invoiceDate: string;
    dueDate?: string;
    withGst?: boolean;
    gstType?: "intra_state" | "inter_state";
    items: ExtendedChallanItem[];
  },
  ctx: {
    enforceStopSale?: boolean;
    resolveCustomerId: () => string | undefined;
    resolveProductId: (it: ExtendedChallanItem) => string | undefined;
    getItemType?: (productId: string, it: ExtendedChallanItem) => string | undefined;
    /** Batch stock from the backend (null = unknown, never an error). */
    getAvailable?: (productId: string, batch: string) => number | null;
    /** Overall product stock quantity (used when enforceStopSale is enabled). */
    getProductStockQty?: (productId: string) => number | null | undefined;
    finalAmount: number;
    roundOff: number;
  },
): FieldErrors => {
  const errors: FieldErrors = {};
  if (!form.partyName?.trim() && !form.customerId) {
    errors.customerId = checkRequiredSelection("", "customer") as string;
  } else if (!ctx.resolveCustomerId()) {
    errors.customerId = "Please choose the customer from the list.";
  }
  const dateErr = checkRequiredDate(form.invoiceDate, "challan date");
  if (dateErr) errors.invoiceDate = dateErr;
  else {
    const e = checkDateNotBefore(
      form.dueDate,
      form.invoiceDate,
      "delivery due date",
      "challan date",
    );
    if (e) errors.dueDate = e;
  }

  const isReal = (i: ExtendedChallanItem) =>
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
  // Dispatch quantity must not exceed the selected batch's available stock (combined across rows).
  Object.entries(computeChallanStockErrors(form.items, ctx)).forEach(
    ([k, msg]) => {
      if (!errors[k]) errors[k] = msg;
    },
  );

  if (Object.keys(errors).length === 0) {
    const expected = round2(
      realRows.reduce((sum, it) => {
        const useAmt =
          it.discountType === "amount" ||
          (Number((it as any).discountAmount) > 0 &&
            Number(it.discountPercent) === 0);
        return (
          sum +
          calculateLineItem(
            {
              quantity: it.quantity,
              unitPrice: it.unitPrice,
              discountPercent: useAmt ? 0 : it.discountPercent,
              discountAmount: useAmt ? (it as any).discountAmount : 0,
              taxPercent: it.taxPercent,
            },
            { withGst: form.withGst !== false, gstType: form.gstType },
          ).lineTotal
        );
      }, 0),
    );
    const totalErr = checkTotalConsistency(
      expected,
      round2(ctx.finalAmount - ctx.roundOff),
      "challan total",
      0.01 * realRows.length + 0.05,
    );
    if (totalErr) errors.total = totalErr;
  }
  return errors;
};

// Helper for dd/mm/yyyy <-> YYYY-MM-DD
const isoToDdmmyyyy = (iso?: string): string => {
  if (!iso) return "";
  const clean = iso.includes("T") ? iso.split("T")[0] : iso;
  const parts = clean.split("-");
  if (parts.length === 3) {
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }
  return clean;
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

const mapPeriodToApiPeriod = (periodLabel: string): string => {
  switch (periodLabel) {
    case "Today":
      return "today";
    case "This Week":
      return "this_week";
    case "This Month":
      return "this_month";
    case "Last 30 Days":
    case "Last Month":
      return "last_month";
    case "This Quarter":
      return "this_quarter";
    case "This Financial Year":
    case "This Year":
      return "this_year";
    case "All Time":
    default:
      return "all";
  }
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
  { label: "This Month", value: "This Month" },
  { label: "Last 30 Days", value: "Last 30 Days" },
  { label: "This Quarter", value: "This Quarter" },
  { label: "This Financial Year", value: "This Financial Year" },
  { label: "All Time", value: "All Time" },
];

const STATUS_FILTER_OPTIONS = [
  { label: "All Statuses", value: "ALL" },
  { label: "Open", value: "Open", dotColor: "#f59e0b" },
  { label: "Converted", value: "Converted", dotColor: "#10b981" },
  { label: "Delivered", value: "Delivered", dotColor: "#3b82f6" },
  { label: "Cancelled", value: "Cancelled", dotColor: "#ef4444" },
];

export interface TableColumnSettings {
  showItemCategory: boolean;
  showItemCode: boolean;
  showHsnSac: boolean;
  showDescription: boolean;
  showDiscount: boolean;
}

export interface ChallanTabItem {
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
    shippingAddress: string;
    challanNo: string;
    deliveryChallanManualNo: string;
    referenceNo: string;
    invoiceDate: string;
    dueDate: string;
    stateOfSupply: string;
    withGst: boolean;
    gstType: "intra_state" | "inter_state";
    items: ExtendedChallanItem[];
    notes: string;
    terms: string;
    vehicleNo?: string;
    driverName?: string;
    driverPhone?: string;
  };
  editingChallan?: DeliveryChallanRecord | null;
  enableRoundOff?: boolean;
  manualRoundOff?: number | null;
  columnSettings?: TableColumnSettings;
}

interface DeliveryChallanViewProps {
  initialMode?: "list" | "form";
}

export const DeliveryChallanView: React.FC<DeliveryChallanViewProps> = ({
  initialMode = "list",
}) => {
  const companyProfile = useCompanyDocumentProfile();
  const multiFirmEnabled = useMultiFirmEnabled();
  const { enableGst, enablePlaceOfSupply } = useSaleTaxConfig();
  const { firms: activeFirms } = useActiveFirms();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const dispatch = useAppDispatch();
  const { setCustomersList, setStocksList } = useSalesManagementStore();

  useEffect(() => {
    initializeWorkflowIntegrity();
  }, []);

  // Delivery Challan State with LocalStorage Cache (purging any mock records)
  const [challans, setChallans] = useState<DeliveryChallanRecord[]>([]);

  const persistChallans = (updated: DeliveryChallanRecord[]) => {
    setChallans(updated.filter((c) => !isMockChallan(c)));
  };

  // Master Data Cache
  const [liveCustomers, setLiveCustomers] = useState<any[]>([]);
  const [liveProducts, setLiveProducts] = useState<ApiProduct[]>([]);
  const [liveStocks, setLiveStocks] = useState<InventoryStockItem[]>([]);
  const [liveBatches, setLiveBatches] = useState<ApiStockBatch[]>([]);

  // API State & Loading Indicators
  const [isApiLoading, setIsApiLoading] = useState(false);
  const [isApiConnected, setIsApiConnected] = useState(true);
  const [isActionLoading, setIsActionLoading] = useState(false);
  const fe = useFieldErrors();
  const { runOnce } = useSubmitGuard();
  const { enforceStopSale } = useStopSaleOnNegativeStock();
  const [itemSettings] = useSyncedItemSettings();
  // Batch-wise stock (backend data, cached per product). Single source for stock shown/validated here.
  const {
    loadProduct: loadBatchStock,
    refresh: refreshBatchStock,
    forget: forgetBatchStock,
    getBatches: getStockBatches,
    getAvailable: getBatchAvailable,
  } = useBatchStock();
  const [totalApiRecords, setTotalApiRecords] = useState(0);
  const [apiSummary, setApiSummary] = useState<NonNullable<
    Awaited<
      ReturnType<typeof commerceDeliveryChallanApi.getChallans>
    >["summary"]
  > | null>(null);
  const [totalApiPages, setTotalApiPages] = useState(1);

  // View Mode: 'list' vs 'form'
  const [viewMode, setViewMode] = useState<"list" | "form">(initialMode);

  useEffect(() => {
    setViewMode(initialMode);
  }, [initialMode]);

  // Search & Filters
  const [pendingSearch, setPendingSearch] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [pendingPeriod, setPendingPeriod] = useState("This Month");
  const [appliedPeriod, setAppliedPeriod] = useState("This Month");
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

  // Party Dropdown
  const [isPartyDropdownOpen, setIsPartyDropdownOpen] = useState(false);
  const [partySearchQuery, setPartySearchQuery] = useState("");
  const partyDropdownRef = useRef<HTMLDivElement>(null);

  // Preview Modal
  const [previewChallan, setPreviewChallan] =
    useState<DeliveryChallanRecord | null>(null);

  // 3-Dots Action Dropdown State
  const [activeDropdownId, setActiveDropdownId] = useState<string | null>(null);
  const [dropdownPos, setDropdownPos] = useState<{
    top?: number;
    bottom?: number;
    right: number;
  } | null>(null);

  // Convert dropdown (Convert ⌄ -> Convert to Sale Invoice)
  const [activeConvertDropdownId, setActiveConvertDropdownId] = useState<
    string | null
  >(null);
  const [convertDropdownPos, setConvertDropdownPos] = useState<{
    top: number;
    right: number;
  } | null>(null);

  // Bulk Convert Modal State
  const [isBulkConvertModalOpen, setIsBulkConvertModalOpen] = useState(false);

  // Delete Modal State
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [deleteTargetChallan, setDeleteTargetChallan] =
    useState<DeliveryChallanRecord | null>(null);
  const [isDeletingChallan, setIsDeletingChallan] = useState(false);
  const [deleteChallanError, setDeleteChallanError] = useState<string | null>(
    null,
  );

  // Table Column Settings
  const [columnSettings, setColumnSettings] = useState<TableColumnSettings>({
    showItemCategory: false,
    showItemCode: false,
    showHsnSac: false,
    showDescription: false,
    showDiscount: true,
  });
  const [showColumnCustomizePopover, setShowColumnCustomizePopover] =
    useState(false);
  const [showShareFooterMenu, setShowShareFooterMenu] = useState(false);

  // Tax Mode
  const [priceTaxMode, setPriceTaxMode] = useState<"Without Tax" | "With Tax">(
    "Without Tax",
  );

  // Bottom action toggles
  const [showTermsSection, setShowTermsSection] = useState(true);
  const [showDescriptionSection, setShowDescriptionSection] = useState(false);
  const [showTransportSection, setShowTransportSection] = useState(false);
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
  const [isLoadingProducts, setIsLoadingProducts] = useState(false);
  const isFetchingProductsRef = useRef(false);

  // Single-call billing item loader via GET /commerce/stocks?activeOnly=true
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
        setStocksList(mappedStocks);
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
      console.warn("Failed to search stocks in DeliveryChallanView:", err);
    } finally {
      setIsLoadingProducts(false);
      isFetchingProductsRef.current = false;
    }
  }, [setStocksList]);

  // Click outside to close product popover
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      if (
        !target.closest(".dc-product-cell") &&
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

  // Close dropdown on outside click or scroll
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (
        !target.closest(".delivery-challan-action-dropdown-container") &&
        !target.closest(".delivery-challan-action-dropdown-menu")
      ) {
        setActiveDropdownId(null);
        setDropdownPos(null);
      }
      if (
        !target.closest(".challan-convert-dropdown-container") &&
        !target.closest(".challan-convert-dropdown-menu")
      ) {
        setActiveConvertDropdownId(null);
        setConvertDropdownPos(null);
      }
    };
    const handleScroll = () => {
      if (activeDropdownId) {
        setActiveDropdownId(null);
        setDropdownPos(null);
      }
      setActiveConvertDropdownId(null);
      setConvertDropdownPos(null);
    };
    window.addEventListener("mousedown", handleOutsideClick);
    window.addEventListener("scroll", handleScroll, true);
    return () => {
      window.removeEventListener("mousedown", handleOutsideClick);
      window.removeEventListener("scroll", handleScroll, true);
    };
  }, [activeDropdownId]);

  const [isSearchingProducts, setIsSearchingProducts] = useState(false);
  const hasLoadedMasterDataRef = useRef(false);

  // Load Customers, Stocks, and Batches master data on mount so list view and form view both have customer codes and stock items
  const hasLoadedFormMasterDataRef = useRef(false);

  // Customers are needed by the list (customer code column, actions) as well as the form
  const loadCustomers = useCallback(async () => {
    try {
      const custRes = await customerApi.getCustomers({
        pagination_required: false,
        page_size: 100,
      });
      const rawCust = unpackProducts(custRes);
      {
        const mapped = rawCust.map(mapApiCustomerToSalesCustomer);
        setLiveCustomers(mapped);
        setCustomersList(mapped);
      }
    } catch (e) {
      console.warn("Customer load error in DeliveryChallanView:", e);
    }
  }, [setCustomersList]);

  const loadMasterData = useCallback(async () => {
    hasLoadedFormMasterDataRef.current = true;
    fetchLiveProducts();

    await loadCustomers();
  }, [fetchLiveProducts, loadCustomers]);

  // Stocks and batches are live data and are only needed once a product dropdown opens or the form already holds
  // items (edit / convert / duplicate), so they are NOT fetched just because the form opened.
  const hasLoadedStockDataRef = useRef(false);
  const ensureStockData = useCallback(async () => {
    if (hasLoadedStockDataRef.current) return;
    hasLoadedStockDataRef.current = true;
    try {
      const { raw, items } = await fetchSalesPickerStocks();
      if (raw.length > 0) {
        const mapped = raw.map(mapApiStockToInventoryStockItem);
        setLiveStocks(mapped);
        setStocksList(mapped);
        setLiveProducts(items);
      }
    } catch (e) {
      console.warn("Stock load error in DeliveryChallanView:", e);
    }

    try {
      const batchRes = await stockApi.getStockBatches({
        pagination_required: false,
        page_size: 100,
      });
      const rawBatches = unpackProducts(batchRes);
      if (rawBatches.length > 0) {
        setLiveBatches(rawBatches);
      }
    } catch (e) {
      console.warn("Batch load error in DeliveryChallanView:", e);
    }
  }, [setStocksList]);

  // List view only needs customers; products/stocks/batches load when the form opens
  useEffect(() => {
    loadCustomers();
  }, [loadCustomers]);

  useEffect(() => {
    if (viewMode === "form" && !hasLoadedFormMasterDataRef.current) {
      loadMasterData();
    }
  }, [viewMode, loadMasterData]);

  // Load products when entering form mode if not already loaded
  useEffect(() => {
    if (viewMode === "form") {
      if (!hasLoadedMasterDataRef.current || liveProducts.length === 0) {
        hasLoadedMasterDataRef.current = true;
        fetchLiveProducts();
      }
    }
  }, [viewMode, fetchLiveProducts, liveProducts.length]);

  // On-demand product search: calls products API
  const handleProductSearch = useCallback(
    async (query: string) => {
      const trimmed = query.trim();
      if (!trimmed) return;
      fetchLiveProducts(trimmed);
    },
    [fetchLiveProducts],
  );

  // Fetch Delivery Challans from Live Backend API
  const isFetchingChallansRef = useRef(false);
  const fetchDeliveryChallans = useCallback(
    async (overrides?: {
      page?: number;
      search?: string;
      status?: string;
      period?: string;
    }) => {
      if (isFetchingChallansRef.current) return;
      isFetchingChallansRef.current = true;
      setIsApiLoading(true);
      try {
        const targetPage = overrides?.page ?? page;
        const targetSearch =
          overrides?.search !== undefined ? overrides.search : appliedSearch;
        const targetStatus =
          overrides?.status !== undefined ? overrides.status : appliedStatus;
        const targetPeriod =
          overrides?.period !== undefined ? overrides.period : appliedPeriod;

        const apiPeriod = mapPeriodToApiPeriod(targetPeriod);
        const apiStatus = targetStatus === "ALL" ? undefined : targetStatus;
        const res = await commerceDeliveryChallanApi.getChallans({
          page_no: targetPage,
          page_size: pageSize,
          pagination_required: true,
          search: targetSearch.trim() || undefined,
          status: apiStatus,
          period: apiPeriod,
          sortOrder: "desc",
        });

        if (res && Array.isArray(res.data)) {
          const apiRecords = res.data
            .map((item) => mapApiDeliveryChallanToRecord(item))
            .filter((c) => !isMockChallan(c));

          const enriched = apiRecords;

          persistChallans(enriched);
          setApiSummary(res.summary ?? null);
          setTotalApiRecords(res.pagination?.totalRecords ?? enriched.length);
          setTotalApiPages(
            res.pagination?.totalPages ??
              Math.max(1, Math.ceil(enriched.length / pageSize)),
          );
          setIsApiConnected(true);
        }
      } catch (err: any) {
        console.warn("Could not reach Commerce Delivery Challans API:", err);
        setIsApiConnected(false);
        persistChallans([]);
        setApiSummary(null);
        setTotalApiRecords(0);
        setTotalApiPages(1);
      } finally {
        setIsApiLoading(false);
        isFetchingChallansRef.current = false;
      }
    },
    [page, pageSize, appliedSearch, appliedStatus, appliedPeriod],
  );

  useEffect(() => {
    fetchDeliveryChallans();
  }, [fetchDeliveryChallans]);

  // Listen for converted challan events from Sale Order or other modules
  useEffect(() => {
    const handleChallansUpdated = () => {
      isFetchingChallansRef.current = false;
      fetchDeliveryChallans();
    };
    window.addEventListener("yaa_crm_challans_updated", handleChallansUpdated);
    return () => {
      window.removeEventListener(
        "yaa_crm_challans_updated",
        handleChallansUpdated,
      );
    };
  }, [fetchDeliveryChallans]);

  // Listen for sidebar click navigation events to immediately re-fetch delivery challans
  useEffect(() => {
    const handleSidebarNavigate = (e: Event) => {
      const customEvent = e as CustomEvent<{ path: string; id: string }>;
      if (
        customEvent.detail?.path ===
          "/sale-management/sales/delivery-challan" ||
        customEvent.detail?.id === "delivery-challan"
      ) {
        isFetchingChallansRef.current = false;
        fetchDeliveryChallans();
      }
    };
    window.addEventListener("crm:sidebar-navigate", handleSidebarNavigate);
    return () => {
      window.removeEventListener("crm:sidebar-navigate", handleSidebarNavigate);
    };
  }, [fetchDeliveryChallans]);

  // Combined Customers (Live API + Local Store)
  const allCustomers = useMemo(() => {
    if (liveCustomers.length > 0) {
      return liveCustomers.map((c) => ({
        id: c.id,
        customerCode: c.customerCode || "CUST",
        name: c.name,
        phone: c.phone || "",
        email: c.email || "",
        company: c.company || "",
        address: c.address || c.billingAddress || "",
        billingAddress: c.billingAddress || c.address || "",
        shippingAddress:
          c.shippingAddress || c.billingAddress || c.address || "",
        state: c.state || "",
        openingBalance: c.openingBalance || 0,
      }));
    }
    return [] as typeof liveCustomers;
  }, [liveCustomers]);

  // Helper to extract batches for a product
  const getBatchesForProduct = useCallback(
    (productId: string, sku: string, name: string, explicitBatches?: any[]) => {
      if (Array.isArray(explicitBatches) && explicitBatches.length > 0) {
        return explicitBatches;
      }
      const matched = liveBatches.filter((b) => {
        const bPid = String(
          (b as any).productId || (b as any).product_id || "",
        );
        if (productId && bPid && bPid === productId) return true;
        if (sku && (b as any).sku && (b as any).sku === sku) return true;
        if (
          name &&
          (b as any).productName &&
          (b as any).productName.toLowerCase() === name.toLowerCase()
        )
          return true;
        return false;
      });
      return matched;
    },
    [liveBatches],
  );

  // Combined Stock Items / Products (Live API + Live Stocks + Local Store)
  const allStockItems = useMemo(() => {
    const map = new Map<string, any>();

    // 1. Items from GET /commerce/stocks?activeOnly=true (full pricing + stock + batches)
    liveProducts.forEach((p: any) => {
      if (!isProductActive(p)) return;
      const pid = String(p.id || p.productId || "");
      if (!pid) return;
      const sku = p.sku || p.productCode || "";
      const name = p.productName || p.name || "Unnamed Product";
      const batches = getBatchesForProduct(
        pid,
        sku,
        name,
        p.batches || p.stockBatches,
      );
      map.set(pid, {
        ...p,
        id: pid,
        productId: pid,
        productName: name,
        name,
        sku,
        batches,
      });
    });

    (liveStocks || []).forEach((s: any) => {
      const pid = String(s.productId || s.id || "");
      if (!pid || map.has(pid)) return;
      map.set(pid, mapStockApiItemToSalesPickerProduct(s));
    });

    return attachStockQty(Array.from(map.values()), liveStocks).filter(
      (s: any) => {
        const pid = String(s.productId || s.id || "").trim();
        const name = String(s.productName || "").trim();
        if (!pid && !name) return false;
        if (pid.startsWith("mock_")) return false;
        return true;
      },
    );
  }, [liveProducts, liveStocks, getBatchesForProduct]);

  const productOptions = useMemo(() => {
    return allStockItems.map((s: any) => ({
      value: s.productId || s.id,
      label: s.productName,
      subLabel: s.sku
        ? `SKU: ${s.sku} • ₹${Number(s.unitPrice || 0).toLocaleString("en-IN")}`
        : `₹${Number(s.unitPrice || 0).toLocaleString("en-IN")}`,
      badge: s.sku || undefined,
    }));
  }, [allStockItems]);

  // Filter products for the active row popover
  // The quantity shown in each product row is read live: refresh the stock whenever a product dropdown opens, so it
  // reflects what the last saved document changed (the stock endpoint is never cached).
  useEffect(() => {
    if (openProductDropdownRow === null || openProductDropdownRow === undefined)
      return;
    // First open loads stocks + batches (ensureStockData); every later open just refreshes the stock quantities.
    if (!hasLoadedStockDataRef.current) {
      ensureStockData();
      return;
    }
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
  }, [openProductDropdownRow, ensureStockData]);

  const matchingProducts = useMemo(() => {
    const q = productSearchQuery.toLowerCase().trim();
    if (!q) return allStockItems;
    return allStockItems.filter(
      (p: any) =>
        (p.productName && p.productName.toLowerCase().includes(q)) ||
        (p.sku && p.sku.toLowerCase().includes(q)) ||
        (p.itemCode && p.itemCode.toLowerCase().includes(q)) ||
        (p.category && p.category.toLowerCase().includes(q)),
    );
  }, [allStockItems, productSearchQuery]);

  // Handle select product from searchable popover
  const handleSelectProduct = (index: number, product: any) => {
    const newProductId = product.productId || product.id;
    const currentRows = activeTab.formData.items;
    const oldProductId = currentRows[index]?.productId;
    if (
      oldProductId &&
      oldProductId !== newProductId &&
      !currentRows.some((r, i) => i !== index && r.productId === oldProductId)
    ) {
      forgetBatchStock(oldProductId);
    }
    loadBatchStock(newProductId);
    updateActiveTabFormData((prev) => {
      const updatedItems = [...prev.items];
      const existing = updatedItems[index] as any;
      const validBatches = filterAvailableBatchesForSale(product.batches);
      const activeBatch =
        product.isBatchTracking !== false && validBatches.length > 0
          ? validBatches[0]
          : undefined;
      const computedLine = computeSaleLineFromStock(
        product,
        Number(existing.quantity) || 0,
        {
          chosenBatch: activeBatch,
          itemWiseTaxEnabled: itemSettings.itemWiseTax,
          itemWiseDiscountEnabled: itemSettings.itemWiseDiscount,
          wholesaleEnabled: itemSettings.wholesalePrice,
        },
      );

      const syncedDisc = syncMirroredLineDiscounts({
        quantity: Number(existing.quantity) || 0,
        unitPrice: computedLine.unitPrice,
        discountType: computedLine.discountType,
        discountPercent: computedLine.discountPercent,
        discountAmount: computedLine.discountAmount,
      });

      const target: any = {
        ...existing,
        productId: newProductId,
        productName: product.productName || product.name || "",
        sku: product.sku || product.productCode || "",
        itemType: isServiceStockItem(product) ? "Service" : "Product",
        unit: product.unit && product.unit !== "NONE" ? product.unit : "PCS",
        category: product.category || "",
        hsnCode: product.hsnCode || "",
        unitPrice: computedLine.unitPrice,
        discountType: syncedDisc.discountType,
        discountPercent: syncedDisc.discountPercent,
        discountAmount: syncedDisc.discountAmount,
        taxPercent: computedLine.taxPercent,
        isWholesaleApplied: computedLine.isWholesaleApplied,
        batch:
          oldProductId !== newProductId
            ? itemSettings.batchNoEnabled && activeBatch
              ? activeBatch.batchNo
              : ""
            : existing.batch,
        batchId:
          oldProductId !== newProductId
            ? itemSettings.batchNoEnabled &&
              activeBatch?.id &&
              UUID_REGEX.test(String(activeBatch.id))
              ? String(activeBatch.id)
              : undefined
            : existing.batchId,
        _pricingFromStock: true,
      };
      const lineRes = calculateLineItem(
        {
          quantity: Number(target.quantity) || 1,
          unitPrice: target.unitPrice,
          discountPercent: syncedDisc.calcDiscountPercent,
          discountAmount: syncedDisc.calcDiscountAmount,
          taxPercent: target.taxPercent,
        },
        { withGst: prev.withGst, gstType: prev.gstType },
      );
      target.taxAmount = lineRes.taxAmount;
      target.total = lineRes.lineTotal;
      updatedItems[index] = target;
      return { ...prev, items: updatedItems };
    });
    setOpenProductDropdownRow(null);
  };

  // Initial Form Data State
  const createEmptyFormData = (customNum = 1, defaultNo = "") => {
    return {
      customerId: "",
      partyName: "",
      firmId: "",
      firmName: "",
      customerPhone: "",
      customerEmail: "",
      customerCompany: "",
      billingAddress: "",
      shippingAddress: "",
      challanNo: defaultNo, // Preview only; server-assigned on save
      deliveryChallanManualNo: "",
      referenceNo: "",
      invoiceDate: new Date().toISOString().split("T")[0],
      dueDate: new Date(Date.now() + 7 * 86400000).toISOString().split("T")[0],
      stateOfSupply: "33-Tamil Nadu",
      withGst: enableGst,
      gstType: "intra_state" as "intra_state" | "inter_state",
      items: [
        {
          id: `dci_item_${Date.now()}_1`,
          productId: "",
          productName: "",
          sku: "",
          quantity: 0,
          unit: "PCS",
          unitPrice: 0,
          discountPercent: 0,
          taxPercent: 0,
          total: 0,
        },
      ] as ExtendedChallanItem[],
      notes: "",
      terms:
        "1. Received the goods listed above in good order and condition.\n2. Delivery Challan does not transfer ownership until full payment is settled.\n3. Goods sent for inspection / delivery.",
      vehicleNo: "",
      driverName: "",
      driverPhone: "",
    };
  };

  // Multiple Tabs System
  const [tabs, setTabs] = useState<ChallanTabItem[]>([
    {
      id: "tab-1",
      title: "New Delivery Challan",
      num: 1,
      formData: createEmptyFormData(1),
      editingChallan: null,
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
  const [activeTabId, setActiveTabId] = useState<string>("tab-1");

  const activeTab = useMemo(() => {
    return tabs.find((t) => t.id === activeTabId) || tabs[0];
  }, [tabs, activeTabId]);

  const { data: firmNumberingRes } = useGetNumberingSettingsQuery(
    multiFirmEnabled && activeTab?.formData?.firmId
      ? { firmId: activeTab.formData.firmId }
      : undefined,
    { skip: viewMode !== "form" },
  );

  // Computed next preview number reflecting the new backend / firm numbering format (e.g. DC-0001)
  const computedPreviewNo = useMemo(() => {
    return resolveDocumentNumberPreview({
      numberingData: firmNumberingRes?.data,
      moduleKey: "delivery_challan",
      defaultPrefix: "DC-",
      defaultPadWidth: 4,
      existingRecords: challans,
      fieldKeys: ["challanNo"],
    });
  }, [firmNumberingRes, challans]);

  // An existing document (edit / convert / duplicate) already has items: load stock so quantities and validation work.
  const activeTabHasItems = Boolean(
    activeTab?.formData?.items?.some((i: any) => i.productId || i.productName),
  );
  useEffect(() => {
    if (viewMode === "form" && activeTabHasItems) ensureStockData();
  }, [viewMode, activeTabHasItems, ensureStockData]);

  // Errors belong to the active tab's form; never carry them across tabs / modes.
  useEffect(() => {
    fe.reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTabId, viewMode]);

  const updateActiveTabFormData = (
    updater: (prev: typeof activeTab.formData) => typeof activeTab.formData,
  ) => {
    setTabs((prev) =>
      prev.map((t) =>
        t.id === activeTabId ? { ...t, formData: updater(t.formData) } : t,
      ),
    );
  };

  // Add Tab
  const handleAddNewTab = () => {
    const nextNum = tabs.length + 1;
    const newTabId = `tab-${Date.now()}`;
    const newTab: ChallanTabItem = {
      id: newTabId,
      title:
        tabs.length === 0
          ? "New Delivery Challan"
          : `New Delivery Challan ${nextNum}`,
      num: nextNum,
      formData: createEmptyFormData(nextNum, ""),
      editingChallan: null,
      enableRoundOff: true,
      manualRoundOff: null,
    };
    setTabs((prev) => [...prev, newTab]);
    setActiveTabId(newTabId);
  };

  // Close Tab
  const handleCloseTab = (tabIdToClose: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (tabs.length === 1) {
      setViewMode("list");
      return;
    }
    const filtered = tabs.filter((t) => t.id !== tabIdToClose);
    setTabs(filtered);
    if (activeTabId === tabIdToClose) {
      setActiveTabId(filtered[filtered.length - 1].id);
    }
  };

  // Open Create Form
  const handleOpenCreateForm = () => {
    loadMasterData();
    const nextNum = tabs.length;
    const newForm = createEmptyFormData(nextNum, "");
    const newTabId = `tab-${Date.now()}`;
    setTabs([
      {
        id: newTabId,
        title: "New Delivery Challan",
        num: nextNum,
        formData: newForm,
        editingChallan: null,
        enableRoundOff: true,
      },
    ]);
    setActiveTabId(newTabId);
    setViewMode("form");
  };

  // Open Edit Form
  const handleOpenEditForm = async (listChallan: DeliveryChallanRecord) => {
    let challan = listChallan;
    try {
      const res = await commerceDeliveryChallanApi.getChallanById(
        listChallan.id,
      );
      if (res?.success && res.data) {
        const mapped = mapApiDeliveryChallanToRecord(res.data);
        challan = {
          ...mapped,
          deliveryChallanManualNo:
            mapped.deliveryChallanManualNo ||
            listChallan.deliveryChallanManualNo ||
            "",
        };
      }
    } catch (err) {
      console.warn("Could not fetch delivery challan details:", err);
    }
    loadMasterData();
    const editTabId = `tab-edit-${challan.id}`;
    const newTab: ChallanTabItem = {
      id: editTabId,
      title: `Edit ${challan.challanNo}`,
      num: 1,
      formData: {
        customerId: challan.customerId,
        partyName: challan.partyName,
        firmId: challan.firmId || "",
        firmName: challan.firmName || "",
        customerPhone: challan.customerPhone || "",
        customerEmail: challan.customerEmail || "",
        customerCompany: challan.customerCompany || "",
        billingAddress: challan.billingAddress || "",
        shippingAddress:
          challan.shippingAddress || challan.billingAddress || "",
        challanNo: challan.challanNo,
        deliveryChallanManualNo: challan.deliveryChallanManualNo || "",
        referenceNo: challan.referenceNo || "1",
        invoiceDate: challan.invoiceDate,
        dueDate: challan.dueDate,
        stateOfSupply: challan.stateOfSupply || "33-Tamil Nadu",
        withGst: challan.withGst !== false,
        gstType: (challan.gstType === "inter_state"
          ? "inter_state"
          : challan.gstType === "intra_state"
            ? "intra_state"
            : determineGstType(challan.stateOfSupply)) as "intra_state" | "inter_state",
        items: (() => {
          const editWithGst = challan.withGst !== false;
          const editGstType: "intra_state" | "inter_state" =
            challan.gstType === "inter_state"
              ? "inter_state"
              : challan.gstType === "intra_state"
                ? "intra_state"
                : determineGstType(challan.stateOfSupply);
          if (challan.items.length === 0) return createEmptyFormData().items;
          return challan.items.map((it) => {
            const useAmt =
              Number((it as any).discountAmount) > 0 &&
              Number(it.discountPercent) === 0;
            const lineRes = calculateLineItem(
              {
                quantity: Number(it.quantity) || 0,
                unitPrice: Number(it.unitPrice) || 0,
                discountPercent: useAmt ? 0 : Number(it.discountPercent) || 0,
                discountAmount: useAmt ? Number((it as any).discountAmount) : 0,
                taxPercent: Number(it.taxPercent) || 0,
              },
              { withGst: editWithGst, gstType: editGstType },
            );
            return {
              ...it,
              discountType: useAmt ? "amount" : "percent",
              discountAmount: useAmt ? lineRes.discountAmount : 0,
              taxAmount: lineRes.taxAmount,
              total: lineRes.lineTotal,
              isWholesaleApplied: Boolean((it as any).isWholesaleApplied),
              _pricingFromStock: true,
            };
          });
        })(),
        notes: challan.notes || "",
        terms: challan.terms || "",
        vehicleNo: challan.vehicleNo || "",
        driverName: challan.driverName || "",
        driverPhone: challan.driverPhone || "",
      },
      editingChallan: challan,
      enableRoundOff: challan.roundOff !== undefined,
      manualRoundOff: challan.roundOff || null,
    };
    setTabs([newTab]);
    setActiveTabId(editTabId);
    setAttachedImageName(challan.attachedImageName || null);
    setAttachedDocName(challan.attachedDocName || null);
    setViewMode("form");
  };

  // Select Customer from dropdown list
  const handleSelectCustomer = (customer: any) => {
    if (!customer || !customer.id) {
      updateActiveTabFormData((prev) => ({
        ...prev,
        customerId: "",
        partyName: "",
        customerPhone: "",
        customerEmail: "",
        customerCompany: "",
        billingAddress: "",
        shippingAddress: "",
      }));
      setPartySearchQuery("");
      setIsPartyDropdownOpen(false);
      return;
    }
    updateActiveTabFormData((prev) => ({
      ...prev,
      customerId: customer.id,
      partyName: customer.name,
      customerPhone: customer.phone || "",
      customerEmail: customer.email || "",
      customerCompany: customer.company || "",
      billingAddress: customer.billingAddress || customer.address || "",
      shippingAddress:
        customer.shippingAddress ||
        customer.billingAddress ||
        customer.address ||
        "",
      stateOfSupply: customer.state ? `${customer.state}` : prev.stateOfSupply,
      gstType: customer.state
        ? determineGstType(`${customer.state}`)
        : prev.gstType,
    }));
    setPartySearchQuery(customer.name);
    setIsPartyDropdownOpen(false);
  };

  // Handle Items Table Changes
  const handleItemChange = (
    index: number,
    field: keyof ExtendedChallanItem,
    value: any,
  ) => {
    updateActiveTabFormData((prev) => {
      const updatedItems = [...prev.items];
      const target = { ...updatedItems[index], [field]: value } as any;

      if (field === "productId") {
        const foundStock = allStockItems.find(
          (s: any) =>
            s.productId === value ||
            s.id === value ||
            (s.productName &&
              s.productName.toLowerCase() === String(value).toLowerCase()) ||
            (s.sku && s.sku.toLowerCase() === String(value).toLowerCase()),
        );
        if (foundStock) {
          const validBatches = filterAvailableBatchesForSale(foundStock.batches);
          const activeBatch =
            foundStock.isBatchTracking !== false && validBatches.length > 0
              ? validBatches[0]
              : undefined;
          const computedLine = computeSaleLineFromStock(
            foundStock,
            Number(target.quantity) || 0,
            {
              chosenBatch: activeBatch,
              itemWiseTaxEnabled: itemSettings.itemWiseTax,
              itemWiseDiscountEnabled: itemSettings.itemWiseDiscount,
              wholesaleEnabled: itemSettings.wholesalePrice,
            },
          );
          target.productId = (foundStock as any).productId || foundStock.id;
          target.productName = foundStock.productName;
          target.itemType = isServiceStockItem(foundStock) ? "Service" : "Product";
          target.unitPrice = computedLine.unitPrice;
          target.unit = foundStock.unit || "PCS";
          target.category = foundStock.category;
          target.sku = foundStock.sku;
          target.hsnCode = foundStock.hsnCode || target.hsnCode || "";
          target.taxPercent = computedLine.taxPercent;
          target.isWholesaleApplied = computedLine.isWholesaleApplied;
          const syncedProdDisc = syncMirroredLineDiscounts({
            quantity: Number(target.quantity) || 0,
            unitPrice: computedLine.unitPrice,
            discountType: computedLine.discountType,
            discountPercent: computedLine.discountPercent,
            discountAmount: computedLine.discountAmount,
          });
          target.discountType = syncedProdDisc.discountType;
          target.discountPercent = syncedProdDisc.discountPercent;
          target.discountAmount = syncedProdDisc.discountAmount;
          target.batch = itemSettings.batchNoEnabled && activeBatch ? activeBatch.batchNo : "";
          target.batchId =
            itemSettings.batchNoEnabled &&
            activeBatch?.id &&
            UUID_REGEX.test(String(activeBatch.id))
              ? String(activeBatch.id)
              : undefined;
          target._pricingFromStock = true;
        }
      } else if (field === "batch") {
        const prod = allStockItems.find(
          (s: any) => s.productId === target.productId || s.id === target.productId,
        );
        const liveBatchesForRow = getStockBatches(target.productId);
        const selectedBatch =
          liveBatchesForRow.find((b: any) => b.batchNo === String(value)) ||
          prod?.batches?.find((b: any) => b.batchNo === String(value));
        target.batchId =
          selectedBatch?.id && UUID_REGEX.test(String(selectedBatch.id))
            ? String(selectedBatch.id)
            : undefined;
        if (prod) {
          const computedLine = computeSaleLineFromStock(
            prod,
            Number(target.quantity) || 0,
            {
              chosenBatch: selectedBatch,
              itemWiseTaxEnabled: itemSettings.itemWiseTax,
              itemWiseDiscountEnabled: itemSettings.itemWiseDiscount,
              wholesaleEnabled: itemSettings.wholesalePrice,
            },
          );
          const syncedDisc = syncMirroredLineDiscounts({
            quantity: Number(target.quantity) || 0,
            unitPrice: computedLine.unitPrice,
            discountType: computedLine.discountType,
            discountPercent: computedLine.discountPercent,
            discountAmount: computedLine.discountAmount,
          });
          target.unitPrice = computedLine.unitPrice;
          target.discountType = syncedDisc.discountType;
          target.discountPercent = syncedDisc.discountPercent;
          target.discountAmount = syncedDisc.discountAmount;
          target.isWholesaleApplied = computedLine.isWholesaleApplied;
          target._pricingFromStock = true;
        }
      } else if (field === "quantity" && target._pricingFromStock && target.productId) {
        const prod = allStockItems.find(
          (s: any) => s.productId === target.productId || s.id === target.productId,
        );
        if (prod) {
          const liveBatchesForRow = getStockBatches(target.productId);
          const selectedBatch =
            liveBatchesForRow.find((b: any) => b.batchNo === target.batch) ||
            prod?.batches?.find((b: any) => b.batchNo === target.batch);
          const nextQty = Number(value) || 0;
          const computedLine = computeSaleLineFromStock(
            prod,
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
          target.unitPrice = computedLine.unitPrice;
          target.discountType = syncedDisc.discountType;
          target.discountPercent = syncedDisc.discountPercent;
          target.discountAmount = syncedDisc.discountAmount;
          target.isWholesaleApplied = computedLine.isWholesaleApplied;
        }
      } else if (field === "unitPrice") {
        target._pricingFromStock = false;
        target.isWholesaleApplied = false;
      }

      let rawDiscPct = Number(target.discountPercent) || 0;
      let rawDiscAmt = Number(target.discountAmount) || 0;
      if (field === "discountPercent") {
        target._pricingFromStock = false;
        target.discountType = "percent";
        rawDiscPct = Math.min(100, Math.max(0, Number(value) || 0));
        rawDiscAmt = 0;
        target.discountPercent = rawDiscPct;
        target.discountAmount = 0;
      } else if (field === "discountAmount") {
        target._pricingFromStock = false;
        target.discountType = "amount";
        rawDiscPct = 0;
        rawDiscAmt = Math.max(0, Number(value) || 0);
        target.discountPercent = 0;
      } else if (
        target.discountType === "amount" ||
        (Number(target.discountAmount) > 0 && Number(target.discountPercent) === 0)
      ) {
        rawDiscPct = 0;
      } else {
        rawDiscAmt = 0;
      }

      const lineRes = calculateLineItem(
        {
          quantity: target.quantity,
          unitPrice: target.unitPrice,
          discountPercent: rawDiscPct,
          discountAmount: rawDiscAmt,
          taxPercent: target.taxPercent,
        },
        {
          withGst: prev.withGst,
          gstType: prev.gstType,
        },
      );

      target.quantity = lineRes.quantity;
      target.unitPrice = lineRes.unitPrice;
      const mirrored = syncMirroredLineDiscounts({
        quantity: lineRes.quantity,
        unitPrice: lineRes.unitPrice,
        discountType: target.discountType,
        discountPercent:
          target.discountType === "amount"
            ? lineRes.quantity > 0
              ? lineRes.discountPercent
              : Number(target.discountPercent) || 0
            : rawDiscPct,
        discountAmount:
          target.discountType === "amount"
            ? lineRes.quantity > 0
              ? lineRes.discountAmount
              : rawDiscAmt
            : rawDiscAmt,
      });
      target.discountPercent = mirrored.discountPercent;
      target.discountAmount = mirrored.discountAmount;
      target.taxPercent = lineRes.taxPercent;
      target.taxAmount = lineRes.taxAmount;
      target.total = lineRes.lineTotal;

      updatedItems[index] = target;
      return { ...prev, items: updatedItems };
    });
  };

  const handleToggleWithGst = (enableGst: boolean) => {
    updateActiveTabFormData((prev) => {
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
    updateActiveTabFormData((prev) => ({ ...prev, gstType: type }));
  };

  const handleClearProductRow = (index: number) => {
    updateActiveTabFormData((prev) => {
      const updatedItems = [...prev.items];
      updatedItems[index] = {
        ...updatedItems[index],
        productId: "",
        productName: "",
        sku: "",
        batch: "",
        unitPrice: 0,
        taxPercent: 0,
        discountPercent: 0,
        discountAmount: 0,
        taxAmount: 0,
        total: 0,
      };
      return { ...prev, items: updatedItems };
    });
  };

  const handleAddRow = () => {
    updateActiveTabFormData((prev) => ({
      ...prev,
      items: [
        ...prev.items,
        {
          id: `dci_item_${Date.now()}_${prev.items.length + 1}`,
          productId: "",
          productName: "",
          sku: "",
          quantity: 0,
          unit: "PCS",
          unitPrice: 0,
          discountPercent: 0,
          discountAmount: 0,
          taxPercent: 0,
          total: 0,
        },
      ],
    }));
  };

  const handleRemoveRow = (index: number) => {
    if (activeTab.formData.items.length <= 1) {
      toast.info("At least one item row is required.");
      return;
    }
    updateActiveTabFormData((prev) => ({
      ...prev,
      items: prev.items.filter((_, idx) => idx !== index),
    }));
  };

  // Computed Totals for Current Form using Centralized Financial Engine
  const currentCalculations = useMemo(() => {
    const docTotals = calculateDocumentTotals({
      items: (activeTab.formData.items || []).map((it) => {
        const useAmt =
          it.discountType === "amount" ||
          (Number(it.discountAmount) > 0 && Number(it.discountPercent) === 0);
        return {
          quantity: it.quantity,
          unitPrice: it.unitPrice,
          discountPercent: useAmt ? 0 : it.discountPercent,
          discountAmount: useAmt ? it.discountAmount : 0,
          taxPercent: it.taxPercent,
        };
      }),
      withGst: activeTab.formData.withGst,
      gstType: activeTab.formData.gstType,
      stateOfSupply: activeTab.formData.stateOfSupply,
      roundMode: enableRoundOff ? "auto" : "none",
      manualRoundOff: manualRoundOff,
    });

    return {
      totalQty: docTotals.totalQty,
      subtotalGross: docTotals.subtotal,
      totalDiscount: docTotals.totalDiscount,
      netTaxable: docTotals.taxableAmount,
      totalTax: docTotals.totalTax,
      cgst: docTotals.cgst,
      sgst: docTotals.sgst,
      igst: docTotals.igst,
      roundOff: docTotals.roundOff,
      finalAmount: docTotals.grandTotal,
    };
  }, [
    activeTab.formData.items,
    activeTab.formData.stateOfSupply,
    activeTab.formData.withGst,
    activeTab.formData.gstType,
    enableRoundOff,
    manualRoundOff,
  ]);

  // Maps a form row to a real product id (UUID) or undefined. Never guesses a different product.
  const resolveProductIdForItem = (
    it: ExtendedChallanItem,
  ): string | undefined => {
    const nameKey = it.productName?.trim().toLowerCase();
    if (it.productId && UUID_REGEX.test(it.productId)) {
      // If the user edited the text after picking a product, the old id no longer matches what they see.
      const known: any = allStockItems.find(
        (p: any) => p.productId === it.productId || p.id === it.productId,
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
    const match = allStockItems.find(
      (p: any) =>
        (p.productId &&
          UUID_REGEX.test(p.productId) &&
          p.productName?.toLowerCase() === nameKey) ||
        (p.id &&
          UUID_REGEX.test(p.id) &&
          p.productName?.toLowerCase() === nameKey) ||
        (p.sku && p.sku.toLowerCase() === nameKey),
    );
    if (!match) return undefined;
    return match.productId && UUID_REGEX.test(match.productId)
      ? match.productId
      : UUID_REGEX.test(match.id)
        ? match.id
        : undefined;
  };

  // Maps the selected customer to a real customer id (UUID) or undefined. Never picks a different customer.
  const resolveCustomerIdForForm = (): string | undefined => {
    const form = activeTab.formData;
    if (form.customerId && UUID_REGEX.test(form.customerId))
      return form.customerId;
    const matched = liveCustomers.find(
      (c) =>
        (form.customerId && c.id === form.customerId) ||
        c.name.toLowerCase() === (form.partyName || "").trim().toLowerCase(),
    );
    return matched && UUID_REGEX.test(matched.id) ? matched.id : undefined;
  };

  const getProductStockQty = (productId: string): number | undefined => {
    const matched = allStockItems.find(
      (s: any) => s.productId === productId || s.id === productId,
    );
    return matched?.stockQty;
  };

  const getLineItemType = (
    productId: string,
    it: ExtendedChallanItem,
  ): string | undefined => {
    if (it.itemType) return it.itemType;
    const matched = allStockItems.find(
      (s: any) => s.productId === productId || s.id === productId,
    );
    return matched?.itemType;
  };

  const computeChallanErrors = () =>
    validateChallanForm(activeTab.formData, {
      enforceStopSale,
      resolveCustomerId: resolveCustomerIdForForm,
      resolveProductId: resolveProductIdForItem,
      getItemType: getLineItemType,
      getAvailable: getBatchAvailable,
      getProductStockQty,
      finalAmount: currentCalculations.finalAmount,
      roundOff: currentCalculations.roundOff,
    });
  // After the first submit attempt, keep errors in sync with the current values.
  useRevalidateAfterSubmit(fe, computeChallanErrors, [
    activeTab.formData,
    currentCalculations,
    allStockItems,
    getBatchAvailable,
    enforceStopSale,
  ]);

  // LIVE stock errors (explicit exception to submit-first): shown under the Qty cell as soon as
  // quantity / product / batch changes, without waiting for a save attempt. Never a toast.
  const liveStockErrors = useMemo(
    () =>
      computeChallanStockErrors(activeTab.formData.items, {
        enforceStopSale,
        resolveProductId: resolveProductIdForItem,
        getItemType: getLineItemType,
        getAvailable: getBatchAvailable,
        getProductStockQty,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeTab.formData.items, getBatchAvailable, allStockItems, enforceStopSale],
  );

  // Load batch stock once per product already on the form (edit / converted / reopened rows).
  const formProductIdsKey = Array.from(
    new Set(
      activeTab.formData.items
        .map((it) => it.productId)
        .filter((id): id is string => !!id && UUID_REGEX.test(id)),
    ),
  ).join(",");
  useEffect(() => {
    if (viewMode !== "form" || !formProductIdsKey) return;
    formProductIdsKey.split(",").forEach((id) => loadBatchStock(id));
  }, [viewMode, formProductIdsKey, loadBatchStock]);

  // Document draft: the products added to a NEW delivery challan are saved on the server as a draft while the user types
  // (one draft per tab), restored on refresh, and marked COMPLETE once the document itself is saved.
  const billDraft = useBillDraft({
    module: "deliveryChallan",
    enabled: viewMode === "form" && !activeTab.editingChallan,
    contextKey: activeTab.id,
    partyId: activeTab.formData.customerId,
    lines: activeTab.formData.items,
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
      const draftGstType = customer?.state
        ? determineGstType(`${customer.state}`)
        : activeTab.formData.gstType;
      const rows = restored.lines.map((l, i) => {
        const prod = productMap.get(l.productId);
        const lineRes = calculateLineItem(
          {
            quantity: l.quantity,
            unitPrice: l.unitPrice,
            discountPercent: l.discountPercent,
            taxPercent: l.taxPercent,
          },
          { withGst: activeTab.formData.withGst, gstType: draftGstType },
        );
        const lineDiscountAmount = lineRes.discountAmount;
        const lineTaxAmount = lineRes.taxAmount;
        const lineTotal = lineRes.lineTotal;
        return {
          id: `dci_item_${Date.now()}_${i}`,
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
          discountAmount: lineDiscountAmount,
          taxPercent: l.taxPercent,
          taxAmount: lineTaxAmount,
          total: lineTotal,
        } as ExtendedChallanItem;
      });
      updateActiveTabFormData((prev) => ({
        ...prev,
        ...(customer
          ? {
              customerId: customer.id,
              partyName: customer.name || "",
              customerPhone: customer.phone || "",
              customerEmail: customer.email || "",
              customerCompany: customer.company || "",
              billingAddress: customer.billingAddress || customer.address || "",
              shippingAddress:
                customer.shippingAddress ||
                customer.billingAddress ||
                customer.address ||
                "",
              stateOfSupply: customer.state ? `${customer.state}` : prev.stateOfSupply,
              gstType: customer.state
                ? determineGstType(`${customer.state}`)
                : prev.gstType,
            }
          : {}),
        items: rows.length > 0 ? rows : prev.items,
      }));
      toast.success(`Draft restored with ${rows.length} item${rows.length === 1 ? "" : "s"}.`);
    } finally {
      setIsResumingDraft(false);
    }
  };

  // Save / Update Delivery Challan (Live Backend Integration)
  const handleSaveChallan = (andConvert = false) =>
    runOnce(async () => {
      const form = activeTab.formData;
      // Re-read stock for every distinct product so changes since the form was opened are checked.
      const stockProductIds = Array.from(
        new Set(
          form.items
            .map((it) => resolveProductIdForItem(it))
            .filter((id): id is string => !!id),
        ),
      );
      await refreshBatchStock(stockProductIds);
      if (!fe.validateAll(computeChallanErrors())) return;
      const validItems = form.items.filter(
        (i) => i.productName.trim() || Number(i.unitPrice) > 0,
      );

      setIsActionLoading(true);
      try {
        // 1. Customer id (required by the API) was validated above to resolve to a real customer.
        const resolvedCustomerId = resolveCustomerIdForForm() as string;

        // 2. Every row was validated above to resolve to a real product id.
        const resolvedItems: ExtendedChallanItem[] = validItems.map((it) => ({
          ...it,
          productId: resolveProductIdForItem(it) || "",
        }));

        const isEdit = !!(
          activeTab.editingChallan &&
          UUID_REGEX.test(activeTab.editingChallan.id)
        );

        const challanPayloadRecord = {
          challanNo: form.challanNo,
          deliveryChallanManualNo: form.deliveryChallanManualNo,
          referenceNo: form.referenceNo,
          invoiceDate: form.invoiceDate,
          customerId: resolvedCustomerId,
          firmId: multiFirmEnabled && form.firmId ? form.firmId : undefined,
          firmName: multiFirmEnabled && form.firmName ? form.firmName : undefined,
          partyName: form.partyName,
          customerPhone: form.customerPhone,
          customerEmail: form.customerEmail,
          customerCompany: form.customerCompany,
          billingAddress: form.billingAddress,
          shippingAddress: form.shippingAddress,
          stateOfSupply: form.stateOfSupply,
          items: resolvedItems,
          withGst: form.withGst,
          gstType: form.gstType,
          roundOff: currentCalculations.roundOff,
          vehicleNo: form.vehicleNo,
          driverName: form.driverName,
          driverPhone: form.driverPhone,
          notes: form.notes,
          terms: form.terms,
          attachedImageName: attachedImageName || undefined,
          attachedDocName: attachedDocName || undefined,
        };

        const apiPayload = mapDeliveryChallanRecordToPayload(
          challanPayloadRecord,
          !isEdit,
        );

        let savedChallanId = activeTab.editingChallan?.id;
        let finalChallanNo = form.challanNo;

        if (isEdit && activeTab.editingChallan) {
          // Edit / Update existing delivery challan via PUT /commerce/challans/{id}
          const updateRes = await commerceDeliveryChallanApi.updateChallan(
            activeTab.editingChallan.id,
            apiPayload,
          );
          if (updateRes?.data) {
            finalChallanNo = updateRes.data.challanNo || finalChallanNo;
            savedChallanId = updateRes.data.id;
          }
          toast.success(
            `Delivery Challan ${finalChallanNo} updated successfully!`,
          );
        } else {
          // Create new delivery challan via POST /commerce/challans
          const createRes =
            await commerceDeliveryChallanApi.createChallan(apiPayload);
          if (createRes?.data) {
            finalChallanNo = createRes.data.challanNo || finalChallanNo;
            savedChallanId = createRes.data.id;
          }
          toast.success(
            `Delivery Challan ${finalChallanNo} created successfully!`,
          );
          dispatch(baseApi.util.invalidateTags(["NumberingSetting"]));
          void billDraft.finalize();
        }

        // Refresh batch stock so the next form shows current figures (no stock adjustment is made here).
        void refreshBatchStock(stockProductIds);

        // If "Save & Convert to Sale" clicked
        if (andConvert) {
          navigate("/sale-management/sales/sale", {
            state: {
              convertFrom: {
                sourceType: "Challan",
                sourceId: savedChallanId,
                sourceNo: finalChallanNo,
                customerId: form.customerId,
                customerName: form.partyName,
                customerCompany: form.customerCompany,
                customerPhone: form.customerPhone,
                customerEmail: form.customerEmail,
                billingAddress: form.billingAddress,
                shippingAddress: form.shippingAddress || form.billingAddress,
                items: form.items,
                subtotal: currentCalculations.subtotalGross,
                withGst: form.withGst,
                gstType: form.gstType,
                cgst: currentCalculations.cgst,
                sgst: currentCalculations.sgst,
                igst: currentCalculations.igst,
                discount: currentCalculations.totalDiscount || 0,
                totalDiscount: currentCalculations.totalDiscount || 0,
                taxAmount: currentCalculations.totalTax || 0,
                roundOff: currentCalculations.roundOff || 0,
                grandTotal: currentCalculations.finalAmount,
                paidAmount: 0,
                paymentMethod: "Bank Transfer",
                paymentTerms: "15 Days",
                dueDate: form.dueDate,
                notes: `Converted from Delivery Challan ${finalChallanNo}`,
              },
            },
          });
          return;
        }

        // Refresh list from live API
        await fetchDeliveryChallans();
        setViewMode("list");
      } catch (err: any) {
        console.error("Save delivery challan failed:", err);
        const rowIdx = form.items
          .map((it, i) =>
            it.productName.trim() || Number(it.unitPrice) > 0 ? i : -1,
          )
          .filter((i) => i >= 0);
        const apiFieldErrors = mapApiFieldsToForm(
          extractApiFieldErrors(err),
          rowIdx,
        );
        const stockRejected =
          isStockRejectionApiError(err) ||
          Object.keys(apiFieldErrors).some((k) => k.endsWith(".quantity"));
        const stockMessages = stockRejected ? extractApiStockErrorMessages(err) : [];
        if (stockRejected) {
          // Stock changed on the server: show fresh figures and flag the quantity inline.
          void refreshBatchStock(stockProductIds);
          void fetchLiveProducts();
          if (
            !Object.keys(apiFieldErrors).some((k) => k.endsWith(".quantity"))
          ) {
            const target =
              rowIdx.find((i) => form.items[i]?.batch) ?? rowIdx[0];
            if (target !== undefined)
              apiFieldErrors[`items.${target}.quantity`] =
                stockMessages[0] || STOCK_REJECTED_MSG;
          }
        }
        if (Object.keys(apiFieldErrors).length > 0) {
          fe.merge(apiFieldErrors);
          if (stockMessages.length > 1) {
            toast.error(stockMessages.join(" • "));
          }
        } else {
          toast.error(
            stockMessages[0] || getApiErrorMessage(err, "Failed to save delivery challan"),
          );
        }
      } finally {
        setIsActionLoading(false);
      }
    });

  // Determine conversion status for Delivery Challan
  const getChallanStages = (challan: DeliveryChallanRecord) => {
    const isInvoiceConverted = Boolean(
      challan.status === "Converted" ||
      (challan.convertedToInvoiceNo &&
        challan.convertedToInvoiceNo.startsWith("INV-")),
    );

    // A document converts once. When the server reports it converted, no further conversion is offered.
    return {
      isInvoiceConverted,
      isFullyConverted:
        getConversionState(challan).isFullyConverted || isInvoiceConverted,
    };
  };

  // Convert to Sale Invoice from Table -> Opens New Sale Invoice page with calculations
  // Preconditions shared by every conversion action. Returns a friendly message or null.
  const getConvertBlocker = (challan: DeliveryChallanRecord): string | null => {
    if (!challan?.id)
      return "This delivery challan could not be found. Please refresh the list.";
    if (challan.status === "Cancelled") {
      return `Delivery Challan ${challan.challanNo} is cancelled and cannot be converted.`;
    }
    const hasLines = (challan.items || []).some(
      (it) => Number(it.quantity) > 0 && (it.productName || it.productId),
    );
    if (!hasLines) {
      return `Delivery Challan ${challan.challanNo} has no items to convert. Please add items first.`;
    }
    return null;
  };

  const handleConvertExistingToSale = async (
    challan: DeliveryChallanRecord,
  ) => {
    const stages = getChallanStages(challan);
    if (stages.isFullyConverted || stages.isInvoiceConverted) {
      toast.info(`Delivery Challan ${challan.challanNo} is already converted.`);
      return;
    }
    const blocker = getConvertBlocker(challan);
    if (blocker) {
      toast.error(blocker);
      return;
    }

    navigate("/sale-management/sales/sale", {
      state: {
        convertFrom: {
          sourceType: "Challan",
          sourceId: challan.id,
          sourceNo: challan.challanNo,
          customerId: challan.customerId,
          firmId: multiFirmEnabled ? challan.firmId || "" : "",
          firmName: multiFirmEnabled ? challan.firmName || "" : "",
          customerName: challan.partyName,
          customerCompany: challan.customerCompany,
          customerPhone: challan.customerPhone,
          customerEmail: challan.customerEmail,
          billingAddress: challan.billingAddress,
          shippingAddress: challan.shippingAddress || challan.billingAddress,
          items: challan.items,
          subtotal: challan.subtotal,
          withGst: challan.withGst,
          gstType: challan.gstType,
          cgst: challan.cgst,
          sgst: challan.sgst,
          igst: challan.igst,
          discount: challan.discount || 0,
          totalDiscount: challan.discount || 0,
          taxAmount: challan.taxAmount || 0,
          grandTotal: challan.amount,
          paidAmount: 0,
          paymentMethod: "Bank Transfer",
          paymentTerms: "15 Days",
          dueDate: challan.dueDate,
          notes: `Converted from Delivery Challan ${challan.challanNo}`,
        },
      },
    });
  };

  // Delete Delivery Challan (DELETE /commerce/challans/{id}) with confirmation modal
  const handleOpenDeleteModal = (challan: DeliveryChallanRecord) => {
    setActiveDropdownId(null);
    setDropdownPos(null);
    setDeleteTargetChallan(challan);
    setDeleteChallanError(null);
    setIsDeleteModalOpen(true);
  };

  const handleConfirmDeleteChallan = () =>
    runOnce(async () => {
      if (!deleteTargetChallan || !deleteTargetChallan.id) {
        toast.error("Please select a delivery challan to delete.");
        return;
      }
      if (deleteTargetChallan.status === "Converted") {
        const msg = `Delivery Challan ${deleteTargetChallan.challanNo} is already converted and cannot be deleted.`;
        setDeleteChallanError(msg);
        toast.error(msg);
        return;
      }
      setIsDeletingChallan(true);
      setDeleteChallanError(null);
      try {
        if (UUID_REGEX.test(deleteTargetChallan.id)) {
          await commerceDeliveryChallanApi.deleteChallan(
            deleteTargetChallan.id,
          );
          toast.success(
            `Delivery challan "${deleteTargetChallan.challanNo}" deleted successfully.`,
          );
        } else {
          const updated = challans.filter(
            (c) => c.id !== deleteTargetChallan.id,
          );
          persistChallans(updated);
          toast.success(
            `Delivery challan "${deleteTargetChallan.challanNo}" removed.`,
          );
        }
        dispatch(
          baseApi.util.invalidateTags([
            { type: "DeliveryChallan", id: deleteTargetChallan.id },
            { type: "DeliveryChallan", id: "LIST" },
          ]),
        );
        setIsDeleteModalOpen(false);
        setDeleteTargetChallan(null);
        await fetchDeliveryChallans();
      } catch (err: any) {
        console.error("Delete failed:", err);
        const errMsg = getApiErrorMessage(
          err,
          "Failed to delete delivery challan",
        );
        setDeleteChallanError(errMsg);
        toast.error(errMsg);
      } finally {
        setIsDeletingChallan(false);
      }
    });

  // Cancel Delivery Challan Status (PATCH /commerce/challans/{id}/status)
  const handleCancelChallan = (challan: DeliveryChallanRecord) =>
    runOnce(async () => {
      if (!challan?.id) {
        toast.error(
          "This delivery challan could not be found. Please refresh the list.",
        );
        return;
      }
      if (challan.status === "Cancelled") {
        toast.info(
          `Delivery challan ${challan.challanNo} is already cancelled.`,
        );
        return;
      }
      if (challan.status === "Converted") {
        toast.error(
          `Delivery challan ${challan.challanNo} is already converted and cannot be cancelled.`,
        );
        return;
      }
      try {
        setIsActionLoading(true);
        if (UUID_REGEX.test(challan.id)) {
          await commerceDeliveryChallanApi.updateStatus(
            challan.id,
            "Cancelled",
          );
        } else {
          const updated = challans.map((c) =>
            c.id === challan.id ? { ...c, status: "Cancelled" as const } : c,
          );
          persistChallans(updated);
        }
        dispatch(
          baseApi.util.invalidateTags([
            { type: "DeliveryChallan", id: challan.id },
            { type: "DeliveryChallan", id: "LIST" },
          ]),
        );
        toast.success(
          `Delivery Challan ${challan.challanNo} marked as Cancelled.`,
        );
        await fetchDeliveryChallans();
      } catch (err: any) {
        console.error("Cancel challan failed:", err);
        toast.error(
          getApiErrorMessage(err, "Failed to cancel delivery challan"),
        );
      } finally {
        setIsActionLoading(false);
      }
    });

  // Duplicate Delivery Challan
  const handleDuplicateChallan = (item: DeliveryChallanRecord) => {
    const nextNum = challans.length + 1;
    const duplicatedTab: ChallanTabItem = {
      id: `tab-dup-${Date.now()}`,
      title: `Copy ${item.challanNo}`,
      num: nextNum,
      formData: {
        customerId: item.customerId,
        partyName: item.partyName,
        firmId: item.firmId || "",
        firmName: item.firmName || "",
        customerPhone: item.customerPhone || "",
        customerEmail: item.customerEmail || "",
        customerCompany: item.customerCompany || "",
        billingAddress: item.billingAddress || "",
        shippingAddress: item.shippingAddress || item.billingAddress || "",
        challanNo: "",
        deliveryChallanManualNo: "",
        referenceNo: "",
        invoiceDate: new Date().toISOString().split("T")[0],
        dueDate: new Date(Date.now() + 7 * 86400000)
          .toISOString()
          .split("T")[0],
        stateOfSupply: item.stateOfSupply || "33-Tamil Nadu",
        withGst: item.withGst !== false,
        gstType: (item.gstType === "inter_state"
          ? "inter_state"
          : item.gstType === "intra_state"
            ? "intra_state"
            : determineGstType(item.stateOfSupply)) as "intra_state" | "inter_state",
        items: item.items.length > 0 ? item.items : createEmptyFormData().items,
        notes: item.notes || "",
        terms: item.terms || "",
        vehicleNo: item.vehicleNo || "",
        driverName: item.driverName || "",
        driverPhone: item.driverPhone || "",
      },
      editingChallan: null,
      enableRoundOff: item.roundOff !== undefined,
      manualRoundOff: item.roundOff || null,
    };
    setTabs([duplicatedTab]);
    setActiveTabId(duplicatedTab.id);
    setViewMode("form");
    toast.success(`Duplicated ${item.challanNo} into create form.`);
  };

  const fetchBulkAttachChallans = useCallback(
    async ({
      customerId,
      from,
      to,
    }: {
      customerId?: string;
      from?: string;
      to?: string;
    }): Promise<DeliveryChallanRecord[]> => {
      const res = await commerceDeliveryChallanApi.getChallans({
        pagination_required: false,
        customerId,
        from,
        to,
      });
      return (res?.data || [])
        .map(mapApiDeliveryChallanToRecord)
        .filter((c) => !isMockChallan(c));
    },
    [],
  );

  // Bulk Attach -> Combine selected Delivery Challans into Sales Invoice creation form
  const handleAttachChallansToSale = async (
    selectedChallans: DeliveryChallanRecord[],
    selectedCustomer: ApiCustomer | null,
  ): Promise<boolean> => {
    const eligibleChallans = selectedChallans.filter(
      (c) =>
        (c.status === "Open" || c.status === "Delivered") &&
        !getChallanStages(c).isInvoiceConverted,
    );
    if (eligibleChallans.length === 0) {
      toast.error(
        "Please select at least one open or delivered delivery challan to attach",
      );
      return false;
    }

    setIsActionLoading(true);
    try {
      const hydratedChallans = await Promise.all(
        eligibleChallans.map(async (challan) => {
          if ((challan.items || []).length === 0 && UUID_REGEX.test(challan.id)) {
            try {
              const detail = await commerceDeliveryChallanApi.getChallanById(
                challan.id,
              );
              if (detail?.data) {
                return mapApiDeliveryChallanToRecord(detail.data);
              }
            } catch {
              // Fall back to list record if detail fetch fails
            }
          }
          return challan;
        }),
      );

      const blocked = hydratedChallans
        .map((c) => ({ c, msg: getConvertBlocker(c) }))
        .find((x) => x.msg);
      if (blocked) {
        toast.error(blocked.msg as string);
        return false;
      }

      const convertFrom = buildBulkConvertState(
        "Challan",
        hydratedChallans,
        selectedCustomer
          ? {
              id: selectedCustomer.id,
              name: selectedCustomer.name,
              company: selectedCustomer.company,
              phone: selectedCustomer.phone,
              email: selectedCustomer.email,
              billingAddress:
                selectedCustomer.billingAddress || selectedCustomer.address,
            }
          : undefined,
      );

      setIsBulkConvertModalOpen(false);
      navigate("/sale-management/sales/sale", {
        state: { convertFrom },
      });
      return true;
    } finally {
      setIsActionLoading(false);
    }
  };

  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);

  const activeFirmObj = useMemo(() => {
    if (!multiFirmEnabled) return null;
    const fId = activeTab?.formData?.firmId;
    const fName = activeTab?.formData?.firmName;
    if (fId) {
      return activeFirms.find((f) => f.id === fId) || null;
    }
    if (fName) {
      const target = fName.trim().toLowerCase();
      return (
        activeFirms.find((f) => f.name.trim().toLowerCase() === target) || null
      );
    }
    return null;
  }, [multiFirmEnabled, activeFirms, activeTab?.formData?.firmId, activeTab?.formData?.firmName]);

  const activeCompanyProfile = useMemo(
    () =>
      resolveFirmDocumentProfile(
        activeFirmObj,
        companyProfile,
        multiFirmEnabled,
      ),
    [activeFirmObj, companyProfile, multiFirmEnabled],
  );

  const buildChallanDocumentOptions = (
    item: DeliveryChallanRecord,
  ): DocumentPrintOptions => {
    const isGstActive =
      item.withGst !== false && Number(item.taxAmount || 0) > 0;
    const { profile: docProfile, firmDisplayName } = resolveRecordFirmDocument(
      item,
      activeFirms,
      companyProfile,
      multiFirmEnabled,
    );
    return {
      docTypeTitle: "DELIVERY CHALLAN",
      docNo: item.challanNo,
      docDate: isoToDdmmyyyy(item.invoiceDate),
      dueDate: isoToDdmmyyyy(item.dueDate),
      status: /^converted$/i.test(String(item.status || "").trim()) ? "" : item.status,
      statusColor:
        item.status === "Delivered"
          ? "emerald"
          : item.status === "Cancelled"
            ? "rose"
            : "purple",
      companyName: docProfile.companyName,
      companySubtitle: docProfile.companySubtitle,
      companyAddress: docProfile.companyAddress || undefined,
      companyGstin: docProfile.companyGstin || undefined,
      companyPhone: docProfile.companyPhone || undefined,
      companyEmail: docProfile.companyEmail || undefined,
      partyTitle: "Consignee / Customer",
      partyName: item.partyName,
      partyCompany: item.customerCompany,
      partyPhone: item.customerPhone,
      partyEmail: item.customerEmail,
      partyAddress: item.billingAddress,
      extraMeta: [
        { label: "Challan ID", value: item.challanNo },
        ...(firmDisplayName ? [{ label: "Firm", value: firmDisplayName }] : []),
        ...(item.deliveryChallanManualNo
          ? [{ label: "Challan No", value: item.deliveryChallanManualNo }]
          : []),
        ...(item.vehicleNo
          ? [{ label: "Vehicle No", value: item.vehicleNo }]
          : []),
        ...(item.driverName
          ? [{ label: "Driver / Transporter", value: item.driverName }]
          : []),
        ...(item.stateOfSupply
          ? [{ label: "State of Supply", value: item.stateOfSupply }]
          : []),
        ...(!/^converted$/i.test(String(item.status || "").trim()) &&
        item.status
          ? [{ label: "Challan Status", value: item.status }]
          : []),
      ],
      items: (item.items || []).map((it) => ({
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
      subtotal: item.subtotal,
      discount: item.discount,
      tax: {
        withGst: isGstActive,
        gstType: item.gstType,
        taxAmount: item.taxAmount,
        cgst: item.cgst || undefined,
        sgst: item.sgst || undefined,
        igst: item.igst || undefined,
      },
      roundOff: item.roundOff,
      grandTotal: item.amount,
      balance: item.balance,
      balanceLabel: "Balance Value",
      notes: item.notes,
      terms: item.terms,
      secondarySignatoryLabel: "Receiver's Signature & Stamp",
      primarySignatoryLabel: "Authorized Signatory",
    };
  };

  // Print Delivery Challan
  // Load the latest record (GET /commerce/challans/:id) so print / download use server data
  const fetchLatestChallan = async (
    item: DeliveryChallanRecord,
  ): Promise<DeliveryChallanRecord> => {
    if (!UUID_REGEX.test(item.id)) return item;
    try {
      const res = await commerceDeliveryChallanApi.getChallanById(item.id);
      if (res?.success && res.data) {
        const mapped = mapApiDeliveryChallanToRecord(res.data);
        return hydrateRecordFirmDetails(
          {
            ...mapped,
            deliveryChallanManualNo:
              mapped.deliveryChallanManualNo ||
              item.deliveryChallanManualNo ||
              "",
          },
          activeFirms,
          multiFirmEnabled,
        );
      }
    } catch (err) {
      console.warn("Could not fetch latest challan for print/download:", err);
    }
    return hydrateRecordFirmDetails(item, activeFirms, multiFirmEnabled);
  };

  const handlePrintChallan = async (item: DeliveryChallanRecord) => {
    const latest = await fetchLatestChallan(item);
    printBusinessDocument(buildChallanDocumentOptions(latest));
  };

  // Download Delivery Challan as valid PDF
  const handleDownloadChallan = async (item: DeliveryChallanRecord) => {
    if (isDownloadingPdf) return;
    setIsDownloadingPdf(true);
    const toastId = `dl-dc-${item.id}`;
    toast.loading(`Preparing PDF for Delivery Challan ${item.challanNo}...`, {
      id: toastId,
    });
    try {
      const latest = await fetchLatestChallan(item);
      const options = buildChallanDocumentOptions(latest);
      await downloadBusinessDocument(
        options,
        `DeliveryChallan_${latest.challanNo.replace(/[^a-zA-Z0-9_-]/g, "_")}.pdf`,
      );
      toast.success(
        `Delivery Challan ${item.challanNo} downloaded successfully!`,
        { id: toastId },
      );
    } catch (err: any) {
      console.error("Delivery challan download error:", err);
      toast.error("Failed to download delivery challan PDF.", { id: toastId });
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  // Export to Excel
  // Report pages: same list API + applied filters as fetchDeliveryChallans, any page.
  const fetchChallansReportPage = async (pageNo: number, size: number) => {
    const res = await commerceDeliveryChallanApi.getChallans({
      page_no: pageNo,
      page_size: size,
      pagination_required: true,
      search: appliedSearch.trim() || undefined,
      status: appliedStatus === "ALL" ? undefined : appliedStatus,
      period: mapPeriodToApiPeriod(appliedPeriod),
      sortOrder: "desc",
    });
    return {
      items: Array.isArray(res?.data)
        ? res.data
            .map((item) => mapApiDeliveryChallanToRecord(item))
            .filter((c) => !isMockChallan(c))
        : [],
      totalRecords: res?.pagination?.totalRecords,
      totalPages: res?.pagination?.totalPages,
      hasNextPage: res?.pagination?.hasNextPage,
    };
  };

  const reportTotals = (list: DeliveryChallanRecord[]) => ({
    totalVal: list.reduce((sum, c) => sum + c.amount, 0),
    openVal: list
      .filter((c) => c.status === "Open")
      .reduce((sum, c) => sum + c.amount, 0),
  });

  const handleExportExcel = () =>
    runReport<DeliveryChallanRecord>({
      label: "delivery challans",
      load: () => fetchAllReportRows(fetchChallansReportPage),
      onRows: (rows) => {
    const excelRows = rows.map((c) => {
      const createdDt = formatDateTime(c.createdAt);
      const convertedAt = resolveDocumentConvertedAt("Challan", c as any);
      const convertedDt = formatDateTime(convertedAt);
      return {
        date: isoToDdmmyyyy(c.invoiceDate),
        dueDate: isoToDdmmyyyy(c.dueDate),
        createdDt: createdDt ? createdDt.full : "—",
        convertedDt: convertedDt ? convertedDt.full : "—",
        challanNo: c.challanNo,
        deliveryChallanManualNo: c.deliveryChallanManualNo || "—",
        referenceNo: c.referenceNo || "-",
        partyName: c.partyName,
        customerPhone: c.customerPhone || "-",
        vehicleNo: c.vehicleNo || "-",
        amount: Number(c.amount || 0),
        balance: Number(c.balance || 0),
        status: c.status,
      };
    });

    exportTableToExcel({
      filename: `Delivery_Challans_Report_${new Date().toISOString().split("T")[0]}`,
      sheetName: "Delivery Challans",
      title: "YAA CREATIONS CRM - DELIVERY CHALLAN REPORT",
      subtitle: `Filter: ${appliedPeriod} | Total Records: ${rows.length} | Generated: ${new Date().toLocaleDateString("en-GB")}`,
      columns: [
        {
          header: "Created Date & Time",
          key: "createdDt",
          align: "center",
          width: 22,
        },
        {
          header: "Converted Date & Time",
          key: "convertedDt",
          align: "center",
          width: 22,
        },
        { header: "Challan ID", key: "challanNo", align: "center", width: 18 },
        { header: "Challan No.", key: "deliveryChallanManualNo", align: "center", width: 18 },
        { header: "Ref No.", key: "referenceNo", align: "center", width: 12 },
        { header: "Customer Name", key: "partyName", align: "left", width: 28 },
        { header: "Phone", key: "customerPhone", align: "left", width: 18 },
        { header: "Vehicle No", key: "vehicleNo", align: "left", width: 16 },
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
        createdDt: "TOTAL",
        partyName: `${rows.length} Challans`,
        amount: rows.reduce((sum, c) => sum + (c.amount || 0), 0),
        balance: rows.reduce((sum, c) => sum + (c.balance || 0), 0),
      },
    });

    toast.success(
      `Delivery Challans Excel report downloaded (${rows.length} records)!`,
    );
      },
    });

  // Print Delivery Challans Table Report via universal printUtils
  const handlePrintTableReport = () =>
    runReport<DeliveryChallanRecord>({
      label: "delivery challans",
      load: () => fetchAllReportRows(fetchChallansReportPage),
      onRows: (rows) => {
    const printRows = rows.map((c) => {
      const createdDt = formatDateTime(c.createdAt);
      const convertedAt = resolveDocumentConvertedAt("Challan", c as any);
      const convertedDt = formatDateTime(convertedAt);
      return {
        challanNo: c.challanNo,
        deliveryChallanManualNo: c.deliveryChallanManualNo || "—",
        createdDt: createdDt ? createdDt.full : "—",
        convertedDt: convertedDt ? convertedDt.full : "—",
        partyName: c.partyName,
        customerPhone: c.customerPhone || "-",
        amount: Number(c.amount || 0),
        balance: Number(c.balance || 0),
        status: c.status,
      };
    });

    printTableReport({
      title: "DELIVERY CHALLAN REGISTER",
      subtitle: `Filter: ${appliedPeriod} | Total Challans: ${rows.length}`,
      columns: [
        {
          header: "Challan ID",
          key: "challanNo",
          align: "center",
          width: "12%",
        },
        {
          header: "Challan No.",
          key: "deliveryChallanManualNo",
          align: "center",
          width: "12%",
        },
        {
          header: "Created At",
          key: "createdDt",
          align: "center",
          width: "18%",
        },
        {
          header: "Converted At",
          key: "convertedDt",
          align: "center",
          width: "18%",
        },
        {
          header: "Customer Name",
          key: "partyName",
          align: "left",
          width: "22%",
        },
        {
          header: "Contact",
          key: "customerPhone",
          align: "left",
          width: "12%",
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
        challanNo: "TOTAL",
        partyName: `${rows.length} Challans`,
        amount: reportTotals(rows).totalVal,
        balance: reportTotals(rows).openVal,
      },
      metrics: [
        { label: "Total Value", value: reportTotals(rows).totalVal },
        { label: "Open Amount", value: reportTotals(rows).openVal },
        { label: "Total Challans", value: rows.length },
      ],
    });
      },
    });

  // Metrics
  const metrics = useMemo(() => {
    let totalVal = 0;
    let convertedVal = 0;
    let openVal = 0;

    challans.forEach((c) => {
      totalVal += c.amount;
      if (c.status === "Converted" || c.status === "Delivered") {
        convertedVal += c.amount;
      } else if (c.status === "Open") {
        openVal += c.amount;
      }
    });

    return {
      totalVal,
      convertedVal,
      openVal,
      totalCount: totalApiRecords || challans.length,
    };
  }, [challans, totalApiRecords]);

  // Filtered List for client-side search fallback
  const filteredChallans = useMemo(() => {
    return challans.filter((c) => {
      const q = appliedSearch.toLowerCase().trim();
      const matchesSearch =
        !q ||
        c.challanNo.toLowerCase().includes(q) ||
        (c.deliveryChallanManualNo || "").toLowerCase().includes(q) ||
        c.partyName.toLowerCase().includes(q) ||
        (c.referenceNo && c.referenceNo.toLowerCase().includes(q)) ||
        (c.vehicleNo && c.vehicleNo.toLowerCase().includes(q)) ||
        (c.customerPhone && c.customerPhone.toLowerCase().includes(q));

      const matchesStatus =
        appliedStatus === "ALL" || c.status === appliedStatus;

      return matchesSearch && matchesStatus;
    });
  }, [challans, appliedSearch, appliedStatus]);

  const totalPages = Math.max(
    1,
    totalApiPages || Math.ceil(filteredChallans.length / pageSize),
  );
  const safePage = Math.min(page, totalPages);
  const paginatedChallans = useMemo(() => {
    // If backend already paginates, use full returned list; otherwise slice
    if (challans.length <= pageSize) return filteredChallans;
    const start = (safePage - 1) * pageSize;
    return filteredChallans.slice(start, start + pageSize);
  }, [filteredChallans, challans.length, pageSize, safePage]);

  // Filtered Customers for Party Picker Popup
  const filteredCustomerOptions = useMemo(() => {
    const q = partySearchQuery.toLowerCase().trim();
    if (!q) return allCustomers.slice(0, 15);
    return allCustomers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        (c.phone && c.phone.toLowerCase().includes(q)) ||
        (c.company && c.company.toLowerCase().includes(q)),
    );
  }, [allCustomers, partySearchQuery]);

  // Close party dropdown and product popover on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        partyDropdownRef.current &&
        !partyDropdownRef.current.contains(e.target as Node)
      ) {
        setIsPartyDropdownOpen(false);
      }
      const target = e.target as HTMLElement;
      if (
        !target.closest(".dc-product-cell") &&
        !target.closest(".dc-product-dropdown")
      ) {
        setOpenProductDropdownRow(null);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const totalChallanAmt = filteredChallans.reduce(
    (sum, c) => sum + (c.amount || 0),
    0,
  );
  const openChallans = filteredChallans.filter((c) => c.status === "Open");
  const deliveredChallans = filteredChallans.filter(
    (c) => c.status === "Delivered" || c.status === "Converted",
  );

  // KPI card metrics: prefer API summary, fall back to in-browser computation
  const cardMetrics = apiSummary
    ? {
        totalAmount: apiSummary.totalAmount,
        totalCount: apiSummary.totalCount,
        openCount: apiSummary.openCount,
        openAmount: apiSummary.openAmount,
        deliveredCount: apiSummary.deliveredCount ?? apiSummary.convertedCount,
        cancelledCount: apiSummary.cancelledCount,
      }
    : {
        totalAmount: totalChallanAmt,
        totalCount: totalApiRecords || filteredChallans.length,
        openCount: openChallans.length,
        openAmount: openChallans.reduce((sum, c) => sum + (c.amount || 0), 0),
        deliveredCount: deliveredChallans.length,
        cancelledCount: challans.filter((c) => c.status === "Cancelled").length,
      };

  // =========================================================================
  // VIEW MODE: FORM (Delivery Challan Create / Edit Screen)
  // =========================================================================
  if (viewMode === "form") {
    return (
      <div className="min-h-screen bg-slate-50/70 pb-20 -m-3 sm:-m-6 p-3 sm:p-6 flex flex-col font-sans animate-in fade-in duration-150">
        {/* 1. TOP TABS BAR (CRM THEME) */}
        <div className="flex items-center justify-between border-b border-slate-200/90 pb-2 mb-4">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {tabs.map((tab) => {
              const isActive = tab.id === activeTabId;
              return (
                <div
                  key={tab.id}
                  onClick={() => setActiveTabId(tab.id)}
                  className={`flex items-center gap-2 px-4 py-2 rounded-t-xl text-xs sm:text-[13px] font-bold cursor-pointer transition-all border-t border-x ${
                    isActive
                      ? "bg-white text-[#33077C] border-slate-200 shadow-2xs"
                      : "bg-slate-200/70 text-slate-600 border-transparent hover:bg-slate-200"
                  }`}
                >
                  <Truck className="w-3.5 h-3.5 text-[#33077C]" />
                  <span>{tab.title}</span>
                  {tabs.length > 1 && (
                    <button
                      type="button"
                      onClick={(e) => handleCloseTab(tab.id, e)}
                      className="p-0.5 rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors ml-1 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
              );
            })}
            <button
              type="button"
              onClick={handleAddNewTab}
              className="w-7 h-7 rounded-full bg-[#33077C] hover:bg-[#4309A2] text-white flex items-center justify-center shadow-xs transition-transform active:scale-95 cursor-pointer ml-1"
              title="Add New Delivery Challan Tab"
            >
              <Plus className="w-4 h-4 stroke-[3]" />
            </button>
          </div>
        </div>

        {/* 2. FORM HEADER / TITLE */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#33077C]/10 text-[#33077C] flex items-center justify-center font-bold shrink-0">
              <Truck className="w-5 h-5 stroke-[2.2]" />
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
                  Delivery Challan
                </h1>
                {activeTab.editingChallan && (
                  <div className="flex items-center gap-1.5">
                    <span className="font-extrabold text-[#33077C] font-mono text-xs sm:text-[13px] bg-purple-50 px-2 py-0.5 rounded-md border border-purple-200/80 shadow-2xs">
                      {activeTab.editingChallan.challanNo}
                    </span>
                  </div>
                )}
              </div>
              <p className="text-xs text-slate-500">
                {activeTab.editingChallan
                  ? `Edit Delivery Challan #${activeTab.editingChallan.challanNo}`
                  : "Issue delivery challans for goods transport, sample dispatches, and scheduled fulfillment"}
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
        {!activeTab.editingChallan &&
          (billDraft.pendingDraft || billDraft.status !== "idle") && (
            <div className="mb-4 flex flex-col gap-3">
              {billDraft.pendingDraft && (
                <ResumeDraftBanner
                  draft={billDraft.pendingDraft}
                  documentLabel={DRAFT_MODULES.deliveryChallan.label}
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
          id="challan-form"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            handleSaveChallan(false);
          }}
          className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-4 sm:p-6 flex-1 flex flex-col justify-between mb-6"
        >
          <div>
            {/* Top Meta Details (Party + Ref/Date/State) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start pb-6 border-b border-slate-100">
              {/* Left Column: Customer Selection */}
              <div
                className="lg:col-span-6 xl:col-span-5"
                ref={partyDropdownRef}
              >
                <div {...fieldAttr("customerId")}>
                  <CustomerSearchableSelect
                    label="Customer"
                    required
                    labelClassName="text-xs font-semibold text-slate-700"
                    value={activeTab.formData.customerId}
                    allowNone
                    size="lg"
                    onChange={(val, cust) => {
                      fe.clearError("customerId");
                      updateActiveTabFormData((prev) => ({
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
                      activeTab.formData.customerId
                        ? {
                            id: activeTab.formData.customerId,
                            name: activeTab.formData.partyName,
                            company: activeTab.formData.customerCompany,
                            phone: activeTab.formData.customerPhone,
                          }
                        : null
                    }
                    onAddNewCustomer={() => setIsAddCustomerModalOpen(true)}
                    placeholder="Select or search customer..."
                  />
                </div>
                <FormError message={fe.errors.customerId} />

                {/* Selected Customer Details Preview Pill */}
                {activeTab.formData.partyName && (
                  <div className="mt-2.5 p-3 rounded-xl bg-purple-50/50 border border-purple-100 flex items-center justify-between text-xs text-slate-600">
                    <div className="space-y-0.5">
                      <div className="font-bold text-slate-900 flex items-center gap-2">
                        <span>{activeTab.formData.partyName}</span>
                        {activeTab.formData.customerCompany && (
                          <span className="text-[11px] font-medium text-slate-500">
                            • {activeTab.formData.customerCompany}
                          </span>
                        )}
                      </div>
                      {activeTab.formData.customerPhone && (
                        <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
                          <Phone className="w-3 h-3 text-[#33077C]" />
                          <span>{activeTab.formData.customerPhone}</span>
                        </div>
                      )}
                      {activeTab.formData.billingAddress && (
                        <div className="text-[11px] text-slate-500 truncate max-w-sm">
                          {activeTab.formData.billingAddress}
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        updateActiveTabFormData((prev) => ({
                          ...prev,
                          customerId: "",
                          partyName: "",
                          customerPhone: "",
                          customerEmail: "",
                          customerCompany: "",
                          billingAddress: "",
                          shippingAddress: "",
                        }));
                        setPartySearchQuery("");
                      }}
                      className="p-1 hover:bg-purple-100/60 rounded-lg text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
                      title="Clear customer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                {multiFirmEnabled && (
                  <div className="mt-3">
                    <FirmSelectField
                      label="Firm"
                      labelClassName="text-xs font-semibold text-slate-700"
                      size="lg"
                      value={activeTab.formData.firmId}
                      firmName={activeTab.formData.firmName}
                      onChange={(firmId, firm) =>
                        updateActiveTabFormData((prev) => ({
                          ...prev,
                          firmId,
                          firmName: firm?.name || "",
                        }))
                      }
                    />
                  </div>
                )}
              </div>

              {/* Right Column: Challan No, Challan Date & State of supply */}
              <div className="lg:col-span-6 xl:col-span-7 flex flex-col items-end gap-3 text-xs">
                {/* Challan No. (Bold Display) */}
                <div className="flex items-center gap-4 w-full sm:w-auto justify-end">
                  <span className="font-bold text-slate-700 w-24 sm:w-auto text-right">
                    Challan S.No.
                  </span>
                  <div className="w-40 sm:w-48 h-9 px-3 bg-purple-50/70 border border-purple-200/90 rounded-lg flex items-center justify-between text-xs sm:text-[13px] font-extrabold text-[#33077C] font-mono shadow-2xs">
                    <span>
                      {activeTab.editingChallan
                        ? activeTab.editingChallan.challanNo ||
                          activeTab.formData.challanNo
                        : computedPreviewNo}
                    </span>
                  </div>
                </div>

                {/* Challan No (manual entry) */}
                <div className="flex items-center gap-4 w-full sm:w-auto justify-end">
                  <label className="font-medium text-slate-600 w-24 sm:w-auto text-right">
                    Challan No
                  </label>
                  <ManualDocNumberInput
                    moduleKey="delivery_challan"
                    firmId={multiFirmEnabled ? activeTab.formData.firmId : undefined}
                    value={activeTab.formData.deliveryChallanManualNo || ""}
                    onChange={(val) =>
                      updateActiveTabFormData((prev) => ({
                        ...prev,
                        deliveryChallanManualNo: val,
                      }))
                    }
                    placeholder="Challan No"
                    size="sm"
                    className="w-40 sm:w-48"
                  />
                </div>

                {/* Challan Date */}
                <div className="flex items-center gap-4 w-full sm:w-auto justify-end">
                  <label className="font-medium text-slate-600 w-24 sm:w-auto text-right">
                    Challan Date
                  </label>
                  <div className="relative w-40 sm:w-48">
                    <DateInput
                      value={activeTab.formData.invoiceDate}
                      onChange={(v) => ((e) => {
                        fe.clearError("invoiceDate");
                        fe.clearError("dueDate");
                        updateActiveTabFormData((prev) => ({
                          ...prev,
                          invoiceDate: e.target.value,
                        }));
                      })({ target: { value: v } } as any)}
                      {...fieldAttr("invoiceDate")}
                      heightClass="h-9"
                    />
                  </div>
                </div>
                {(fe.errors.invoiceDate || fe.errors.dueDate) && (
                  <FormError
                    message={fe.errors.invoiceDate || fe.errors.dueDate}
                  />
                )}

                {/* State of supply */}
                {enablePlaceOfSupply && (
                  <div className="flex items-center gap-4 w-full sm:w-auto justify-end">
                    <label className="font-medium text-slate-600 w-24 sm:w-auto text-right">
                      State of supply
                    </label>
                    <select
                      value={activeTab.formData.stateOfSupply}
                      onChange={(e) =>
                        updateActiveTabFormData((prev) => ({
                          ...prev,
                          stateOfSupply: e.target.value,
                          gstType: determineGstType(e.target.value),
                        }))
                      }
                      className="w-40 sm:w-48 h-9 px-3 bg-white border border-slate-200 hover:border-slate-300 focus:border-[#33077C] rounded-lg text-xs font-semibold text-slate-800 outline-none cursor-pointer transition-colors"
                    >
                      {STATE_OPTIONS.map((st) => (
                        <option key={st} value={st}>
                          {st.replace(/^[0-9]+-/, "")}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            </div>

            {/* 4. TAXATION & GST CONFIGURATION BAR + ITEMS TABLE */}
            <div className="mt-6 space-y-4">
              <GstConfigurationBar
                withGst={activeTab.formData.withGst}
                gstType={activeTab.formData.gstType}
                onToggleWithGst={handleToggleWithGst}
                onSetGstType={handleSetGstType}
                documentLabel="delivery challan"
              />

              <SalesDocumentItemsTable
                items={activeTab.formData.items as SalesDocumentLineItem[]}
                withGst={activeTab.formData.withGst}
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
                  handleItemChange(rowIdx, "productName", val)
                }
                getBatchesForRow={(item) => getStockBatches(item.productId)}
                getBatchAvailable={(productId, batchNo) =>
                  getBatchAvailable(productId, batchNo)
                }
                onBatchChange={(rowIdx, batchNo) =>
                  handleItemChange(rowIdx, "batch", batchNo)
                }
                onUnitChange={(rowIdx, unit) =>
                  handleItemChange(rowIdx, "unit", unit)
                }
                onFieldChange={(rowIdx, field, val) =>
                  handleItemChange(rowIdx, field, val)
                }
                onAddRow={handleAddRow}
                onRemoveRow={handleRemoveRow}
                clearError={fe.clearError}
              />
            </div>

            {/* 5. BOTTOM SECTION: ACTION TILES (LEFT) & ROUND OFF / TOTAL (RIGHT) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mt-8 items-start">
              {/* Left Column: Action Buttons & Expandable Cards */}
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
                    onClick={() =>
                      setShowTransportSection(!showTransportSection)
                    }
                    className={`px-3 py-2 rounded-xl border text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${
                      showTransportSection
                        ? "bg-purple-50 text-[#33077C] border-purple-300 ring-2 ring-purple-100"
                        : "bg-white text-slate-600 hover:text-[#33077C] hover:bg-purple-50/50 border-slate-200"
                    }`}
                  >
                    <Truck className="w-3.5 h-3.5" />
                    <span>ADD TRANSPORT INFO</span>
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
                    <label className="block text-xs font-bold text-slate-700">
                      Terms & Conditions
                    </label>
                    <textarea
                      rows={3}
                      value={activeTab.formData.terms || ""}
                      onChange={(e) =>
                        updateActiveTabFormData((prev) => ({
                          ...prev,
                          terms: e.target.value,
                        }))
                      }
                      placeholder="Enter delivery challan terms and conditions..."
                      className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-xs text-slate-800 outline-none focus:border-[#33077C]"
                    />
                  </div>
                )}

                {showDescriptionSection && (
                  <div className="p-3.5 bg-slate-50/70 border border-purple-100 rounded-xl space-y-1.5 animate-in fade-in duration-100">
                    <label className="block text-xs font-bold text-slate-700">
                      Challan Description / Gate Pass Notes
                    </label>
                    <textarea
                      rows={2}
                      value={activeTab.formData.notes || ""}
                      onChange={(e) =>
                        updateActiveTabFormData((prev) => ({
                          ...prev,
                          notes: e.target.value,
                        }))
                      }
                      placeholder="Add dispatch instructions, site contact, or unloading remarks..."
                      className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-xs text-slate-800 outline-none focus:border-[#33077C]"
                    />
                  </div>
                )}

                {showTransportSection && (
                  <div className="p-3.5 bg-slate-50/70 border border-purple-100 rounded-xl space-y-3 animate-in fade-in duration-100">
                    <label className="block text-xs font-bold text-slate-700">
                      Transport & Vehicle Information
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Vehicle No.
                        </label>
                        <input
                          type="text"
                          placeholder="e.g. TN-09-AB-1234"
                          value={activeTab.formData.vehicleNo || ""}
                          onChange={(e) =>
                            updateActiveTabFormData((prev) => ({
                              ...prev,
                              vehicleNo: e.target.value,
                            }))
                          }
                          className="w-full h-8 px-2.5 bg-white border border-slate-200 rounded-lg text-xs font-semibold text-slate-800 outline-none focus:border-[#33077C]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Driver Name
                        </label>
                        <input
                          type="text"
                          placeholder="e.g. Muthu Vel"
                          value={activeTab.formData.driverName || ""}
                          onChange={(e) =>
                            updateActiveTabFormData((prev) => ({
                              ...prev,
                              driverName: e.target.value,
                            }))
                          }
                          className="w-full h-8 px-2.5 bg-white border border-slate-200 rounded-lg text-xs font-semibold text-slate-800 outline-none focus:border-[#33077C]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Driver Phone
                        </label>
                        <input
                          type="text"
                          placeholder="Enter driver phone"
                          value={activeTab.formData.driverPhone || ""}
                          onChange={(e) =>
                            updateActiveTabFormData((prev) => ({
                              ...prev,
                              driverPhone: e.target.value,
                            }))
                          }
                          className="w-full h-8 px-2.5 bg-white border border-slate-200 rounded-lg text-xs font-semibold text-slate-800 outline-none focus:border-[#33077C]"
                        />
                      </div>
                    </div>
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
                    <label className="block text-xs font-bold text-slate-700">
                      Attach Document / PDF
                    </label>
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
                  withGst={activeTab.formData.withGst}
                  gstType={activeTab.formData.gstType}
                  subtotal={currentCalculations.subtotalGross}
                  totalDiscount={currentCalculations.totalDiscount}
                  taxableAmount={currentCalculations.netTaxable}
                  cgst={currentCalculations.cgst}
                  sgst={currentCalculations.sgst}
                  igst={currentCalculations.igst}
                  totalTax={currentCalculations.totalTax}
                  roundOff={currentCalculations.roundOff}
                  grandTotal={currentCalculations.finalAmount}
                  enableRoundOff={enableRoundOff}
                  onToggleRoundOff={(checked) => {
                    setEnableRoundOff(checked);
                    if (!checked) setManualRoundOff(null);
                  }}
                  onManualRoundOffChange={(val) => setManualRoundOff(val)}
                />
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

                {/* Save Button (CRM Primary Theme #33077C) */}
                <Button
                  variant="primary"
                  size="md"
                  type="submit"
                  form="challan-form"
                  disabled={isActionLoading}
                  icon={
                    isActionLoading ? (
                      <Loader2 className="w-4 h-4 animate-spin text-white" />
                    ) : (
                      <Check className="w-4 h-4 text-white stroke-[3]" />
                    )
                  }
                >
                  {isActionLoading
                    ? "Saving..."
                    : activeTab.editingChallan
                      ? "Update Challan"
                      : "Save"}
                </Button>
              </div>
            </div>
          </div>
        </form>

        {/* Add Customer Modal */}
        <AddCustomerModal
          isOpen={isAddCustomerModalOpen}
          onClose={() => setIsAddCustomerModalOpen(false)}
          onCustomerCreated={(newCust) => {
            dispatch(baseApi.util.invalidateTags(["Customer"]));
            handleSelectCustomer(newCust);
            loadMasterData();
          }}
        />

        {/* Add Item Modal */}
        <AddItemModal
          isOpen={isAddItemModalOpen}
          onClose={() => setIsAddItemModalOpen(false)}
          onProductCreated={(newProd) => {
            dispatch(
              baseApi.util.invalidateTags(["Product", "Stock", "Batch"]),
            );
            const mappedNew = mapStockApiItemToSalesPickerProduct(newProd);
            setLiveProducts((prev) => [mappedNew, ...prev]);
            loadMasterData();
            if (activeItemRowIndex !== null) {
              handleSelectProduct(activeItemRowIndex, mappedNew);
            }
          }}
        />
      </div>
    );
  }

  // =========================================================================
  // VIEW MODE: LIST
  // =========================================================================
  return (
    <div className="space-y-5 pb-16 font-sans">
      {/* 1. Top Header Card */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-[220px] flex-1">
          <div className="w-8 h-8 rounded-lg bg-[#33077C]/10 text-[#33077C] flex items-center justify-center font-bold shrink-0">
            <Truck className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight">
                Delivery Challan
              </h1>
              <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-purple-50 text-[#33077C] border border-purple-200">
                {totalApiRecords || challans.length} total
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-500 font-medium mt-1">
              Manage delivery challans, goods dispatched, vehicle info, and
              convert directly to sales invoices.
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
            Add Delivery Challan
          </Button>
        </div>
      </div>

      {/* 2. SUMMARY KPI CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Total Challans */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4.5 sm:p-5 shadow-xs flex items-center justify-between">
          <div>
            <div className="text-[11px] sm:text-xs font-bold text-slate-500 uppercase tracking-wider">
              Total Challans
            </div>
            <div className="text-xl sm:text-2xl font-black text-slate-900 mt-1">
              ₹
              {cardMetrics.totalAmount.toLocaleString("en-IN", {
                minimumFractionDigits: 2,
              })}
            </div>
            <div className="text-[11px] text-slate-400 font-medium mt-0.5">
              {cardMetrics.totalCount} challans recorded
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-purple-50 text-[#33077C] flex items-center justify-center font-bold shrink-0">
            <Truck className="w-5 h-5" />
          </div>
        </div>

        {/* Card 2: Open / Ready for Delivery */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4.5 sm:p-5 shadow-xs flex items-center justify-between">
          <div>
            <div className="text-[11px] sm:text-xs font-bold text-amber-600 uppercase tracking-wider">
              Ready for Delivery
            </div>
            <div className="text-xl sm:text-2xl font-black text-amber-600 mt-1">
              {cardMetrics.openCount}
            </div>
            <div className="text-[11px] text-slate-400 font-medium mt-0.5">
              ₹{cardMetrics.openAmount.toLocaleString("en-IN")} in transit
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center font-bold shrink-0">
            <Clock className="w-5 h-5" />
          </div>
        </div>

        {/* Card 3: Delivered / Converted */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4.5 sm:p-5 shadow-xs flex items-center justify-between">
          <div>
            <div className="text-[11px] sm:text-xs font-bold text-emerald-600 uppercase tracking-wider">
              Delivered / Converted
            </div>
            <div className="text-xl sm:text-2xl font-black text-emerald-600 mt-1">
              {cardMetrics.deliveredCount}
            </div>
            <div className="text-[11px] text-slate-400 font-medium mt-0.5">
              Successfully fulfilled
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>

        {/* Card 4: Cancelled */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4.5 sm:p-5 shadow-xs flex items-center justify-between">
          <div>
            <div className="text-[11px] sm:text-xs font-bold text-slate-500 uppercase tracking-wider">
              Cancelled Challans
            </div>
            <div className="text-xl sm:text-2xl font-black text-slate-900 mt-1">
              {cardMetrics.cancelledCount}
            </div>
            <div className="text-[11px] text-slate-400 font-medium mt-0.5">
              Voided dispatches
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center font-bold shrink-0">
            <XCircle className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* 3. SEARCH BAR & FILTER ROW */}
      <SearchBar
        value={pendingSearch}
        onChange={(val) => {
          setPendingSearch(val);
        }}
        placeholder="Search by customer name, challan no, vehicle..."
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
            isFetchingChallansRef.current = false;
            fetchDeliveryChallans();
          }
        }}
        onReset={() => {
          setPendingSearch("");
          setAppliedSearch("");
          setPendingPeriod("This Month");
          setAppliedPeriod("This Month");
          setPendingStatus("ALL");
          setAppliedStatus("ALL");
          setPage(1);
          isFetchingChallansRef.current = false;
          fetchDeliveryChallans({
            page: 1,
            search: "",
            status: "ALL",
            period: "This Month",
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
              value={pendingStatus}
              options={STATUS_FILTER_OPTIONS}
              onChange={(val) => {
                setPendingStatus(val);
              }}
            />
          </div>
        }
        rightSlot={
          <div className="flex items-center gap-3 pr-1 flex-wrap sm:flex-nowrap">
            <Button
              variant="secondary"
              size="md"
              onClick={() => {
                setIsBulkConvertModalOpen(true);
              }}
              className="text-rose-600 border-rose-200 hover:bg-rose-50 hover:border-rose-300"
              icon={<ShoppingCart className="w-4 h-4 text-rose-500" />}
            >
              Bulk Convert
            </Button>
            <span className="text-xs font-semibold text-slate-500 shrink-0">
              Total Challans :{" "}
              <span className="text-[#33077C] font-bold">
                {totalApiRecords || filteredChallans.length}
              </span>
            </span>
          </div>
        }
      />

      {/* 5. TRANSACTIONS TABLE */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        {isApiLoading ? (
          <div className="py-20 flex flex-col items-center justify-center space-y-3">
            <Loader2 className="w-8 h-8 text-[#33077C] animate-spin" />
            <p className="text-xs font-semibold text-slate-500">
              Loading delivery challans from Commerce server...
            </p>
          </div>
        ) : filteredChallans.length === 0 ? (
          <div className="py-20 px-4 flex flex-col items-center justify-center text-center space-y-4">
            <div className="w-20 h-20 rounded-3xl bg-purple-50/80 border border-purple-100 flex items-center justify-center text-[#33077C] shadow-xs">
              <Truck className="w-10 h-10 stroke-[1.5]" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-800">
                No Delivery Challans found
              </h3>
              <p className="text-xs sm:text-sm text-slate-400 font-medium mt-0.5">
                You haven't recorded any customer delivery challans yet.
              </p>
            </div>
            <button
              type="button"
              onClick={handleOpenCreateForm}
              className="h-10 px-6 rounded-xl bg-[#33077C] hover:bg-[#4309A2] text-white text-xs sm:text-sm font-bold shadow-md shadow-[#33077C]/20 hover:shadow-lg transition-all active:scale-[0.98] cursor-pointer flex items-center gap-2"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>Add Delivery Challan</span>
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-[13px] border-collapse min-w-[850px]">
              {/* Royal Purple Header with Standard Icons */}
              <CommonTableHead
                columns={[
                  {
                    label: "DELIVERY CHALLAN ID",
                    align: "center",
                    minWidth: "140px",
                  },
                  {
                    label: "DELIVERY CHALLAN NO.",
                    align: "center",
                    minWidth: "130px",
                  },
                  { label: "CUSTOMER NAME", align: "left", minWidth: "180px" },
                  {
                    label: "CREATED DATE & TIME",
                    align: "left",
                    minWidth: "150px",
                  },
                  {
                    label: "CONVERTED DATE & TIME",
                    align: "left",
                    minWidth: "150px",
                  },
                  { label: "TOTAL AMOUNT", align: "right", minWidth: "120px" },
                  { label: "STATUS", align: "center", minWidth: "110px" },
                  { label: "ACTION", align: "center", minWidth: "190px" },
                ]}
              />

              {/* Table Rows */}
              <tbody className="divide-y divide-slate-200 text-slate-800 font-sans">
                {paginatedChallans.map((item) => {
                  const challanStages = getChallanStages(item);
                  const isActionOpen = activeDropdownId === item.id;
                  const createdDt = formatDateTime(item.createdAt);
                  const convertedAt = resolveDocumentConvertedAt(
                    "Challan",
                    item as any,
                  );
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
                    "";

                  return (
                    <tr
                      key={item.id}
                      className="hover:bg-purple-50/30 transition-colors border-b border-slate-200 group"
                    >
                      {/* 1. CHALLAN NO. */}
                      <td className="py-3.5 px-3 font-bold text-slate-800 text-center border-r border-slate-200 whitespace-nowrap align-middle">
                        <div className="flex flex-col items-center justify-center gap-1">
                          <span>{item.challanNo || item.referenceNo}</span>
                          <DocumentLineageBadges
                            docRef={item.challanNo}
                            currentType="Challan"
                            sourceDocNo={item.referenceNo}
                            targetDocNo={resolveConvertedTarget(item)?.no}
                            targetDocType={resolveConvertedTarget(item)?.type}
                            className="justify-center"
                          />
                        </div>
                      </td>

                      {/* 1b. Delivery Challan No. (manual number) */}
                      <td className="py-3.5 px-3 font-semibold text-slate-700 text-center border-r border-slate-200 whitespace-nowrap align-middle">
                        {item.deliveryChallanManualNo || "—"}
                      </td>

                      {/* 2. PARTY */}
                      <td className="py-3.5 px-4 font-bold text-slate-900 border-r border-slate-200 whitespace-nowrap align-middle">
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
                            <span className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded-md bg-slate-100 text-slate-800 text-[11px] font-semibold font-mono tracking-tight">
                              <Phone className="w-3 h-3 text-[#33077C] shrink-0" />
                              {item.customerPhone}
                            </span>
                          </div>
                        )}
                      </td>

                      {/* CREATED DATE & TIME */}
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

                      {/* CONVERTED DATE & TIME */}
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

                      {/* 5. TOTAL AMOUNT */}
                      <td className="py-3.5 px-3 text-right font-black text-slate-900 border-r border-slate-200 whitespace-nowrap align-middle">
                        ₹{" "}
                        {Number(item.amount || 0).toLocaleString("en-IN", {
                          minimumFractionDigits: 2,
                        })}
                      </td>

                      {/* 6. STATUS */}
                      <td className="py-3.5 px-3 border-r border-slate-200 whitespace-nowrap text-center align-middle">
                        <div className="flex items-center justify-center">
                          {challanStages.isFullyConverted ||
                          item.status === "Converted" ? (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                              Converted
                            </span>
                          ) : item.status === "Delivered" ? (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold bg-teal-50 text-teal-700 border border-teal-200">
                              <span className="w-1.5 h-1.5 rounded-full bg-teal-500" />
                              Delivered
                            </span>
                          ) : item.status === "Cancelled" ? (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200">
                              <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                              Cancelled
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold bg-sky-50 text-sky-700 border border-sky-200">
                              <span className="w-1.5 h-1.5 rounded-full bg-sky-500" />
                              Open
                            </span>
                          )}
                        </div>
                      </td>

                      {/* 7. ACTION */}
                      <td className="py-3.5 px-4 text-center whitespace-nowrap min-w-[190px] w-48 align-middle">
                        <div className="flex items-center justify-center gap-1.5">
                          {/* CONVERT TO SALE Button slot with fixed width */}
                          <div className="w-[104px] shrink-0 flex items-center justify-center">
                            {challanStages.isFullyConverted ? (
                              <button
                                type="button"
                                disabled
                                aria-disabled="true"
                                onClick={(e) => {
                                  e.preventDefault();
                                  e.stopPropagation();
                                }}
                                title={`Delivery Challan has been converted (${item.convertedToInvoiceNo || "Converted"})`}
                                className="text-xs sm:text-[13px] font-semibold text-emerald-700 bg-emerald-50/90 border border-emerald-200/90 px-2 py-1 rounded cursor-not-allowed select-none flex items-center justify-center gap-1 opacity-80"
                              >
                                <Check className="w-3 h-3 text-emerald-600 stroke-[2.5]" />
                                <span>Converted</span>
                              </button>
                            ) : (
                              <div className="relative inline-block text-left challan-convert-dropdown-container">
                                <button
                                  type="button"
                                  disabled={
                                    item.status === "Cancelled" ||
                                    isActionLoading
                                  }
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    if (activeConvertDropdownId === item.id) {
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
                                  className="text-xs sm:text-[13px] font-semibold text-[#2563EB] hover:text-[#1D4ED8] bg-transparent hover:bg-blue-50/60 flex items-center justify-center gap-1 px-1.5 py-1 rounded transition-colors cursor-pointer select-none disabled:opacity-40"
                                  title="Convert to next sales stage"
                                >
                                  <span>Convert</span>
                                  <ChevronDown className="w-3.5 h-3.5 stroke-[2.5]" />
                                </button>

                                {activeConvertDropdownId === item.id &&
                                  convertDropdownPos && (
                                    <div
                                      style={{
                                        position: "fixed",
                                        top: `${convertDropdownPos.top}px`,
                                        right: `${convertDropdownPos.right}px`,
                                        zIndex: 9999,
                                      }}
                                      className="challan-convert-dropdown-menu min-w-[260px] w-max bg-white rounded-xl shadow-2xl border border-slate-200/90 py-1.5 animate-in fade-in zoom-in-95 duration-100 text-left font-sans"
                                      onClick={(e) => e.stopPropagation()}
                                    >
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
                                    </div>
                                  )}
                              </div>
                            )}
                          </div>

                          {/* Send / Share Popover Button */}
                          <DocumentSharePopover
                            id={item.id}
                            getShareData={() =>
                              formatDeliveryChallanShare(item)
                            }
                            title="Share Delivery Challan"
                          />

                          {/* 3-Dots Actions Menu */}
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
                                onClick: () => handleDuplicateChallan(item),
                              },
                              {
                                label: "Print Challan",
                                variant: "print",
                                onClick: () => handlePrintChallan(item),
                              },
                              {
                                label: "Download Challan",
                                variant: "download",
                                onClick: () => handleDownloadChallan(item),
                              },
                              {
                                label: "Mark as Cancelled",
                                variant: "cancel",
                                hidden: item.status !== "Open",
                                onClick: () => handleCancelChallan(item),
                              },
                              {
                                label: "Delete ",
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
        )}
      </div>

      {/* 6. Pagination */}
      {filteredChallans.length > 0 && (
        <Pagination
          total={totalApiRecords || filteredChallans.length}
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

      {/* 7. Bulk Convert To Sale Modal (Select challans to attach) */}
      <BulkAttachToSaleModal
        isOpen={isBulkConvertModalOpen}
        onClose={() => setIsBulkConvertModalOpen(false)}
        docKind="Challan"
        initialDocs={challans}
        fetchDocuments={fetchBulkAttachChallans}
        onAttach={handleAttachChallansToSale}
      />

      {/* 8. Preview / Print Modal */}
      {previewChallan && (
        <Modal
          isOpen={!!previewChallan}
          onClose={() => setPreviewChallan(null)}
          title={`Delivery Challan - ${previewChallan.challanNo}`}
          subtitle={`Goods dispatch for ${previewChallan.partyName} on ${isoToDdmmyyyy(previewChallan.invoiceDate)}`}
          maxWidth="3xl"
          headerGradient={true}
          showBackIcon={true}
          hideCloseButton={true}
        >
          <div className="p-6 sm:p-8 space-y-6 bg-white text-slate-800 font-sans">
            <div className="flex justify-between items-start border-b border-slate-200 pb-6">
              {(() => {
                const previewProfile = resolveRecordFirmDocument(
                  previewChallan,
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
                  DELIVERY CHALLAN
                </span>
                <p className="text-sm font-bold text-slate-900">
                  {previewChallan.challanNo}
                </p>
                {previewChallan.deliveryChallanManualNo && (
                  <p className="text-xs font-semibold text-slate-600">
                    Challan No: {previewChallan.deliveryChallanManualNo}
                  </p>
                )}
                <p className="text-xs text-slate-500">
                  Date: {isoToDdmmyyyy(previewChallan.invoiceDate)}
                </p>
                {previewChallan.vehicleNo && (
                  <p className="text-xs font-semibold text-slate-700">
                    Vehicle No: {previewChallan.vehicleNo}
                  </p>
                )}
                {previewChallan.driverName && (
                  <p className="text-xs font-medium text-slate-500">
                    Driver: {previewChallan.driverName}
                  </p>
                )}
              </div>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <p className="text-[11px] font-bold text-slate-400 uppercase">
                  Consignee / Customer:
                </p>
                <p className="text-sm font-bold text-slate-900 mt-0.5">
                  {previewChallan.partyName}
                </p>
                {previewChallan.customerCompany && (
                  <p>{previewChallan.customerCompany}</p>
                )}
                {previewChallan.customerPhone && (
                  <p>Phone: {previewChallan.customerPhone}</p>
                )}
                {previewChallan.billingAddress && (
                  <p>{previewChallan.billingAddress}</p>
                )}
              </div>
              <div>
                <p className="text-[11px] font-bold text-slate-400 uppercase">
                  Dispatch Details:
                </p>
                <p className="mt-0.5">
                  <strong className="text-slate-700">Ref No:</strong>{" "}
                  {previewChallan.referenceNo || "-"}
                </p>
                <p>
                  <strong className="text-slate-700">State of Supply:</strong>{" "}
                  {previewChallan.stateOfSupply || "Tamil Nadu"}
                </p>
                <p>
                  <strong className="text-slate-700">Status:</strong>{" "}
                  {previewChallan.status}
                </p>
              </div>
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full min-w-[560px] text-xs text-left">
                <thead className="bg-[#33077C] text-white font-bold uppercase text-[11px] tracking-wider">
                  <tr>
                    <th className="p-2.5 text-white">#</th>
                    <th className="p-2.5 text-white">Item &amp; Description</th>
                    <th className="p-2.5 text-center text-white">Batch No</th>
                    <th className="p-2.5 text-center text-white">
                      Dispatched Qty
                    </th>
                    <th className="p-2.5 text-right text-white">Unit Price</th>
                    <th className="p-2.5 text-right text-white">Discount (₹)</th>
                    <th className="p-2.5 text-right text-white">GST (₹)</th>
                    <th className="p-2.5 text-right text-white">Total (₹)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {previewChallan.items.map((it, i) => (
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
                      <td className="p-2.5 text-center font-bold text-[#33077C]">
                        {it.quantity} {it.unit || ""}
                      </td>
                      <td className="p-2.5 text-right">
                        ₹{Number(it.unitPrice || 0).toLocaleString("en-IN")}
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
                              previewChallan.withGst !== false
                                ? it.taxPercent || 0
                                : 0,
                            taxAmount:
                              previewChallan.withGst !== false
                                ? (it as any).apiTaxAmount
                                : 0,
                          },
                          previewChallan.withGst !== false &&
                            Number(previewChallan.taxAmount || 0) > 0,
                          "₹",
                        )}
                      </td>
                      <td className="p-2.5 text-right font-bold">
                        ₹
                        {Number(it.total || 0).toLocaleString("en-IN", {
                          minimumFractionDigits: 2,
                        })}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex justify-end pt-2">
              <div className="w-full sm:w-64 space-y-1.5 text-xs text-slate-600">
                <div className="flex justify-between">
                  <span>Subtotal:</span>
                  <span className="font-semibold text-slate-800">
                    ₹
                    {Number(previewChallan.subtotal || 0).toLocaleString(
                      "en-IN",
                      { minimumFractionDigits: 2 },
                    )}
                  </span>
                </div>
                {Number(previewChallan.discount) > 0 && (
                  <div className="flex justify-between">
                    <span>Discount:</span>
                    <span className="font-semibold text-emerald-600">
                      -₹
                      {Number(previewChallan.discount).toLocaleString("en-IN", {
                        minimumFractionDigits: 2,
                      })}
                    </span>
                  </div>
                )}
                {previewChallan.taxAmount !== undefined &&
                  previewChallan.taxAmount > 0 && (
                    <div className="flex justify-between">
                      <span>GST Tax:</span>
                      <span className="font-semibold text-slate-800">
                        ₹
                        {Number(previewChallan.taxAmount || 0).toLocaleString(
                          "en-IN",
                          { minimumFractionDigits: 2 },
                        )}
                      </span>
                    </div>
                  )}
                <div className="flex justify-between text-sm font-black text-[#33077C] pt-2 border-t border-slate-200">
                  <span>Total Value:</span>
                  <span>
                    ₹
                    {Number(previewChallan.amount || 0).toLocaleString(
                      "en-IN",
                      { minimumFractionDigits: 2 },
                    )}
                  </span>
                </div>
              </div>
            </div>

            {/* Receiver's Acknowledgement Signature box */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-6 border-t border-slate-200 text-xs">
              <div className="space-y-8">
                <p className="text-slate-500">
                  Receiver's Signature &amp; Stamp:
                </p>
                <div className="border-b border-slate-300 w-full max-w-[12rem]"></div>
              </div>
              <div className="sm:text-right space-y-8">
                <p className="text-slate-500">
                  For Yaa Creations (Authorized Signatory):
                </p>
                <div className="border-b border-slate-300 w-full max-w-[12rem] sm:ml-auto"></div>
              </div>
            </div>

            <div className="pt-4 flex flex-col-reverse sm:flex-row sm:flex-wrap justify-end items-stretch sm:items-center gap-2.5 sm:gap-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setPreviewChallan(null)}
                className="h-10 px-4 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap justify-center"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => handlePrintChallan(previewChallan)}
                className="h-10 px-4 rounded-xl border border-slate-200 hover:border-slate-300 text-slate-700 bg-white hover:bg-slate-50 text-xs font-bold flex items-center gap-2 shadow-2xs cursor-pointer whitespace-nowrap justify-center"
              >
                <Printer className="w-4 h-4 text-slate-600" />
                <span>Print Challan</span>
              </button>
              <button
                type="button"
                disabled={isDownloadingPdf}
                onClick={() => handleDownloadChallan(previewChallan)}
                className="h-10 px-5 rounded-xl bg-[#33077C] hover:bg-[#4309A2] text-white text-xs font-bold flex items-center gap-2 shadow-md cursor-pointer whitespace-nowrap justify-center"
              >
                <Download className="w-4 h-4" />
                <span>Download Challan</span>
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
          if (!isDeletingChallan) {
            setIsDeleteModalOpen(false);
            setDeleteTargetChallan(null);
            setDeleteChallanError(null);
          }
        }}
        onConfirm={handleConfirmDeleteChallan}
        entityName="Delivery Challan"
        recordName={deleteTargetChallan?.challanNo}
        isLoading={isDeletingChallan}
        error={deleteChallanError}
      />
    </div>
  );
};
