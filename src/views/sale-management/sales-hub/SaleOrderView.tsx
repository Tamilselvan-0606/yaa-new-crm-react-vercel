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
import { HistoryTimelineView } from "../../../components/common/HistoryTimelineView";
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
  FileText,
  Plus,
  Search,
  Filter,
  Printer,
  Trash2,
  CheckCircle2,
  Clock,
  XCircle,
  MoreVertical,
  X,
  Check,
  Share2,
  ChevronDown,
  ShoppingBag,
  ShoppingCart,
  Image as ImageIcon,
  FileEdit,
  AlignLeft,
  Paperclip,
  ArrowLeft,
  Loader2,
  Ban,
  Phone,
  PlusCircle,
  FileUp,
  Calendar,
  Truck,
  Settings,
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
  printTableReport,
  printBusinessDocument,
  downloadBusinessDocument,
  downloadTableReport,
  DocumentPrintOptions,
  formatDocumentDiscountCell,
  formatDocumentTaxCell,
} from "../../../utils/printUtils";
import { FileSpreadsheet, Download } from "lucide-react";
import { SaleActionDropdown, ActionIconBadge } from "../utils/SaleActionDropdown";
import {
  DocumentSharePopover,
  formatSaleOrderShare,
} from "../../../utils/shareUtils";
import { useAppDispatch } from "../../../hooks/redux";
import { baseApi } from "../../../api/baseApi";
import {
  commerceSaleOrderApi,
  mapApiSaleOrderToSaleOrderRecord,
  mapSaleOrderRecordToPayload,
  SaleOrderRecord,
  ExtendedSaleOrderItem,
  UUID_REGEX,
} from "../../../api/commerce/saleOrderApi";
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
  DeliveryChallanRecord,
  commerceDeliveryChallanApi,
  mapDeliveryChallanRecordToPayload,
} from "../../../api/commerce/deliveryChallanApi";
import {
  syncConvertedChallanToStorage,
  syncOrderStatusInStorage,
  recordDocumentConversion,
  initializeWorkflowIntegrity,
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
import { DateInput } from "../../../components/common/DateInput";
import { GstConfigurationBar } from "./sales-invoice/GstConfigurationBar";
import {
  SalesDocumentItemsTable,
  type SalesDocumentLineItem,
} from "./SalesDocumentItemsTable";
import { SalesDocumentSummaryPanel } from "./SalesDocumentSummaryPanel";

const PRODUCT_PICK_MSG = "Please choose the product from the list.";
const STOCK_REJECTED_MSG =
  "Not enough stock is available in this batch. Please reduce the quantity.";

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
  const out: FieldErrors = {};
  Object.entries(apiErrors).forEach(([path, message]) => {
    const m = path.match(/^items\.(\d+)\.(\w+)$/);
    if (m) {
      const row = rowIndexes[Number(m[1])] ?? Number(m[1]);
      const f = lineField[m[2]];
      if (f) out[`items.${row}.${f}`] = message || (f === "quantity" ? STOCK_REJECTED_MSG : message);
      else out.items = message;
    } else if (path === "customerId") out.customerId = message;
    else if (path === "orderDate") out.orderDate = message;
    else if (path === "dueDate") out.dueDate = message;
    else if (path === "items") out.items = message;
  });
  return out;
};

/**
 * Batch-stock errors (`items.{i}.quantity`) for the rows of a sale order. Used by both the live
 * display and the save validator so they always agree. No credit is given: a sale order does not
 * hold stock at this stage and the frontend has no reservation data.
 */
const computeSaleOrderStockErrors = (
  items: ExtendedSaleOrderItem[],
  ctx: {
    enforceStopSale?: boolean;
    resolveProductId: (it: ExtendedSaleOrderItem) => string | undefined;
    getItemType?: (productId: string, it: ExtendedSaleOrderItem) => string | undefined;
    getAvailable?: (productId: string, batch: string) => number | null;
    getProductStockQty?: (productId: string) => number | null | undefined;
  },
): FieldErrors => {
  return computeNegativeStockLineErrors(items, {
    enforceStopSale: ctx.enforceStopSale !== false,
    resolveProductId: (it) => ctx.resolveProductId(it as ExtendedSaleOrderItem),
    getItemType: ctx.getItemType
      ? (pid, it) => ctx.getItemType!(pid, it as ExtendedSaleOrderItem)
      : undefined,
    getBatchAvailable: ctx.getAvailable,
    getProductStockQty: ctx.getProductStockQty,
  });
};

/**
 * Pure validation for the sale order form. Returns an error map (empty = valid).
 * Line keys are `items.{index}.{field}`; row indexes match the on-screen rows.
 * `ctx.resolveProductId` maps a row to a real product id (UUID) or undefined.
 */
const validateSaleOrderForm = (
  form: {
    partyName: string;
    customerId?: string | null;
    orderDate: string;
    dueDate?: string;
    withGst?: boolean;
    gstType?: "intra_state" | "inter_state";
    items: ExtendedSaleOrderItem[];
  },
  ctx: {
    enforceStopSale?: boolean;
    resolveProductId: (it: ExtendedSaleOrderItem) => string | undefined;
    getItemType?: (productId: string, it: ExtendedSaleOrderItem) => string | undefined;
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
  }
  const dateErr = checkRequiredDate(form.orderDate, "order date");
  if (dateErr) errors.orderDate = dateErr;
  else {
    const dueErr = checkDateNotBefore(
      form.dueDate,
      form.orderDate,
      "delivery due date",
      "order date",
    );
    if (dueErr) errors.dueDate = dueErr;
  }

  // Same "real line" rule the save handler has always used.
  const isReal = (i: ExtendedSaleOrderItem) =>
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
  // Strict batch-stock check (combined across rows of the same product + batch).
  const stockErrors = computeSaleOrderStockErrors(form.items, ctx);
  Object.entries(stockErrors).forEach(([k, msg]) => {
    if (!errors[k]) errors[k] = msg;
  });

  if (Object.keys(errors).length === 0) {
    const expected = round2(
      realRows.reduce(
        (s, it) => {
          const useAmt =
            it.discountType === "amount" ||
            (Number(it.discountAmount) > 0 && Number(it.discountPercent) === 0);
          return (
            s +
            calculateLineItem(
              {
                quantity: it.quantity,
                unitPrice: it.unitPrice,
                discountPercent: useAmt ? 0 : it.discountPercent,
                discountAmount: useAmt ? it.discountAmount : 0,
                taxPercent: it.taxPercent,
              },
              { withGst: form.withGst !== false, gstType: form.gstType },
            ).lineTotal
          );
        },
        0,
      ),
    );
    const submitted = round2(ctx.finalAmount - ctx.roundOff);
    const totalErr = checkTotalConsistency(
      expected,
      submitted,
      "order total",
      0.01 * realRows.length + 0.05,
    );
    if (totalErr) errors.total = totalErr;
  }
  return errors;
};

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

const PAYMENT_TYPES = [
  "Cash",
  "UPI / GPay / PhonePe",
  "Card",
  "Bank Transfer / NEFT",
  "Cheque",
  "Credit / Postdated",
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
  { label: "Completed", value: "Completed", dotColor: "#3b82f6" },
  { label: "Cancelled", value: "Cancelled", dotColor: "#ef4444" },
];

export interface TableColumnSettings {
  showItemCategory: boolean;
  showItemCode: boolean;
  showHsnSac: boolean;
  showDescription: boolean;
  showDiscount: boolean;
}

export interface SaleOrderTabItem {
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
    orderNo: string;
    salesOrderManualNo: string;
    referenceNo: string;
    orderDate: string;
    dueDate: string;
    stateOfSupply: string;
    withGst: boolean;
    gstType: "intra_state" | "inter_state";
    paymentType: string;
    items: ExtendedSaleOrderItem[];
    notes: string;
    terms: string;
  };
  editingOrder?: SaleOrderRecord | null;
  enableRoundOff?: boolean;
  manualRoundOff?: number | null;
  columnSettings?: TableColumnSettings;
}

interface SaleOrderViewProps {
  initialMode?: "list" | "form";
}

export const SaleOrderView: React.FC<SaleOrderViewProps> = ({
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

  // Live API States
  const [saleOrders, setSaleOrders] = useState<SaleOrderRecord[]>([]);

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
  const [stockConvertIssue, setStockConvertIssue] = useState<{
    title: string;
    lines: string[];
  } | null>(null);
  const [totalApiRecords, setTotalApiRecords] = useState(0);
  const [apiSummary, setApiSummary] = useState<NonNullable<
    Awaited<ReturnType<typeof commerceSaleOrderApi.getOrders>>["summary"]
  > | null>(null);
  const [totalApiPages, setTotalApiPages] = useState(1);

  // Live Masters for Form Selection
  const [liveCustomers, setLiveCustomers] = useState<any[]>([]);
  const [liveProducts, setLiveProducts] = useState<any[]>([]);
  const [liveStocks, setLiveStocks] = useState<InventoryStockItem[]>([]);
  const [liveBatches, setLiveBatches] = useState<ApiStockBatch[]>([]);

  const persistSaleOrders = (updated: SaleOrderRecord[]) => {
    setSaleOrders(updated);
  };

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

  // Dropdown states & Menu Positioning
  const [isPartyDropdownOpen, setIsPartyDropdownOpen] = useState(false);
  const [partySearchQuery, setPartySearchQuery] = useState("");
  const partyDropdownRef = useRef<HTMLDivElement>(null);
  const [activeDropdownId, setActiveDropdownId] = useState<string | null>(null);
  const [dropdownPos, setDropdownPos] = useState<{
    top?: number;
    bottom?: number;
    right: number;
  } | null>(null);
  const [historyOrder, setHistoryOrder] = useState<SaleOrderRecord | null>(
    null,
  );
  const [isBulkConvertModalOpen, setIsBulkConvertModalOpen] = useState(false);
  const [activeConvertDropdownId, setActiveConvertDropdownId] = useState<
    string | null
  >(null);
  const [convertDropdownPos, setConvertDropdownPos] = useState<{
    top?: number;
    bottom?: number;
    right: number;
  } | null>(null);

  // Preview Modal
  const [previewOrder, setPreviewOrder] = useState<SaleOrderRecord | null>(
    null,
  );

  // Delete Modal State
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [deleteTargetOrder, setDeleteTargetOrder] =
    useState<SaleOrderRecord | null>(null);
  const [isDeletingOrder, setIsDeletingOrder] = useState(false);
  const [deleteOrderError, setDeleteOrderError] = useState<string | null>(null);

  // Close dropdown on outside click
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (
        !target.closest(".sale-order-action-dropdown-container") &&
        !target.closest(".sale-order-action-dropdown-menu") &&
        !target.closest(".order-convert-dropdown-container") &&
        !target.closest(".order-convert-dropdown-menu") &&
        !target.closest(".order-convert-btn")
      ) {
        setActiveDropdownId(null);
        setDropdownPos(null);
        setActiveConvertDropdownId(null);
        setConvertDropdownPos(null);
      }
    };
    const handleScroll = () => {
      setActiveDropdownId(null);
      setDropdownPos(null);
      setActiveConvertDropdownId(null);
      setConvertDropdownPos(null);
    };
    document.addEventListener("mousedown", handleOutsideClick);
    window.addEventListener("scroll", handleScroll, true);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      window.removeEventListener("scroll", handleScroll, true);
    };
  }, []);

  // Column Customization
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

  // Tax mode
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
      console.warn("Failed to search stocks in SaleOrderView:", err);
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
        !target.closest(".so-product-cell") &&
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

  // Load Customers, Stocks, and Batches master data on mount so list view and form view both have customer codes and stock items
  const hasLoadedMasterDataRef = useRef(false);
  const [isSearchingProducts, setIsSearchingProducts] = useState(false);

  const hasLoadedFormMasterDataRef = useRef(false);

  // Customers are needed by the list (customer code column, convert action) as well as the form
  const loadCustomers = useCallback(async () => {
    try {
      const custRes = await customerApi.getCustomers({
        pagination_required: false,
        page_size: 100,
      });
      const rawCust = unpackProducts(custRes);
      const mapped = rawCust.map(mapApiCustomerToSalesCustomer);
      setLiveCustomers(mapped);
      setCustomersList(mapped);
    } catch (e) {
      console.warn("Customer load error in SaleOrderView:", e);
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
      console.warn("Stock load error in SaleOrderView:", e);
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
      console.warn("Batch load error in SaleOrderView:", e);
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

  // Fetch Sales Orders from Live API merged with local converted orders
  const isFetchingOrdersRef = useRef(false);
  const fetchSaleOrders = useCallback(
    async (overrides?: {
      page?: number;
      search?: string;
      status?: string;
      period?: string;
    }) => {
      if (isFetchingOrdersRef.current) return;
      isFetchingOrdersRef.current = true;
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
        const res = await commerceSaleOrderApi.getOrders({
          page_no: targetPage,
          page_size: pageSize,
          pagination_required: true,
          search: targetSearch.trim() || undefined,
          status: apiStatus,
          period: apiPeriod,
          sortOrder: "desc",
        });

        if (res && Array.isArray(res.data)) {
          const records = res.data.map((item) =>
            mapApiSaleOrderToSaleOrderRecord(item),
          );

          const merged = records;

          persistSaleOrders(merged);
          setApiSummary(res.summary ?? null);
          setTotalApiRecords(res.pagination?.totalRecords ?? merged.length);
          setTotalApiPages(
            Math.max(
              1,
              Math.ceil(
                (res.pagination?.totalRecords ?? merged.length) / pageSize,
              ),
            ),
          );
          setIsApiConnected(true);
        }
      } catch (err: any) {
        console.warn("Could not reach Commerce Orders API:", err);
        persistSaleOrders([]);
        setApiSummary(null);
        setTotalApiRecords(0);
        setTotalApiPages(1);
        setIsApiConnected(false);
      } finally {
        setIsApiLoading(false);
        isFetchingOrdersRef.current = false;
      }
    },
    [page, pageSize, appliedSearch, appliedStatus, appliedPeriod],
  );

  useEffect(() => {
    fetchSaleOrders();
  }, [fetchSaleOrders]);

  // Listen for sidebar click navigation events to immediately re-fetch sale orders
  useEffect(() => {
    const handleSidebarNavigate = (e: Event) => {
      const customEvent = e as CustomEvent<{ path: string; id: string }>;
      if (
        customEvent.detail?.path === "/sale-management/sales/sale-order" ||
        customEvent.detail?.id === "sale-order"
      ) {
        isFetchingOrdersRef.current = false;
        fetchSaleOrders();
      }
    };
    window.addEventListener("crm:sidebar-navigate", handleSidebarNavigate);
    return () => {
      window.removeEventListener("crm:sidebar-navigate", handleSidebarNavigate);
    };
  }, [fetchSaleOrders]);

  // Combined Customer List (Live API + Local Store)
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

  // Combined Products / Stock Items (Live API + Live Stocks + Local Store)
  const allStockItems = useMemo(() => {
    const map = new Map<string, any>();

    // 1. Items from GET /commerce/stocks?activeOnly=true (full pricing + stock + batches)
    liveProducts.forEach((p) => {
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
      const qty = Number(existing.quantity) || 0;
      const computedLine = computeSaleLineFromStock(product, qty, {
        chosenBatch: activeBatch,
        itemWiseTaxEnabled: itemSettings.itemWiseTax,
        itemWiseDiscountEnabled: itemSettings.itemWiseDiscount,
        wholesaleEnabled: itemSettings.wholesalePrice,
      });

      const syncedDisc = syncMirroredLineDiscounts({
        quantity: qty,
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
      orderNo: defaultNo, // Preview only; server-assigned on save
      salesOrderManualNo: "",
      referenceNo: "",
      orderDate: new Date().toISOString().split("T")[0],
      dueDate: new Date(Date.now() + 14 * 86400000).toISOString().split("T")[0],
      stateOfSupply: "33-Tamil Nadu",
      withGst: enableGst,
      gstType: "intra_state" as "intra_state" | "inter_state",
      paymentType: "Credit",
      items: [
        {
          id: `so_item_${Date.now()}_1`,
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
      ] as ExtendedSaleOrderItem[],
      notes: "",
      terms:
        "1. Goods will be dispatched as per schedule.\n2. Any discrepancy must be reported within 24 hours of delivery.\n3. Applicable taxes extra.",
    };
  };

  // Multiple Tabs System
  const [tabs, setTabs] = useState<SaleOrderTabItem[]>([
    {
      id: "tab-1",
      title: "New Sale Order",
      num: 1,
      formData: createEmptyFormData(1),
      editingOrder: null,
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

  // Computed next preview number reflecting the new backend / firm numbering format (e.g. SO-0001)
  const computedPreviewNo = useMemo(() => {
    return resolveDocumentNumberPreview({
      numberingData: firmNumberingRes?.data,
      moduleKey: "sales_order",
      moduleAliases: ["sale_order"],
      defaultPrefix: "SO-",
      defaultPadWidth: 4,
      existingRecords: saleOrders,
      fieldKeys: ["orderNo"],
    });
  }, [firmNumberingRes, saleOrders]);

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
    const newTab: SaleOrderTabItem = {
      id: newTabId,
      title: tabs.length === 0 ? "New Sale Order" : `New Sale Order ${nextNum}`,
      num: nextNum,
      formData: createEmptyFormData(nextNum, ""),
      editingOrder: null,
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
        title: "New Sale Order",
        num: nextNum,
        formData: newForm,
        editingOrder: null,
        enableRoundOff: true,
      },
    ]);
    setActiveTabId(newTabId);
    setViewMode("form");
  };

  // Open Edit Form
  // Open the history dialog, then load the latest record (GET /orders/:id)
  const handleOpenHistory = async (order: SaleOrderRecord) => {
    setHistoryOrder(order);
    try {
      if (order.id) {
        const res = await commerceSaleOrderApi.getOrderById(order.id);
        if (res?.success && res.data) {
          const fresh = mapApiSaleOrderToSaleOrderRecord(res.data);
          setHistoryOrder((prev) =>
            prev && prev.id === order.id ? { ...prev, ...fresh } : prev,
          );
        }
      }
    } catch (err) {
      console.warn("Could not fetch sale order history:", err);
    }
  };

  const handleOpenEditForm = async (listOrder: SaleOrderRecord) => {
    let order = listOrder;
    try {
      const res = await commerceSaleOrderApi.getOrderById(listOrder.id);
      if (res?.success && res.data) {
        const mapped = mapApiSaleOrderToSaleOrderRecord(res.data);
        order = {
          ...mapped,
          salesOrderManualNo:
            mapped.salesOrderManualNo || listOrder.salesOrderManualNo || "",
        };
      }
    } catch (err) {
      console.warn("Could not fetch sale order details:", err);
    }
    loadMasterData();
    const editTabId = `tab-edit-${order.id}`;
    const newTab: SaleOrderTabItem = {
      id: editTabId,
      title: `Edit ${order.orderNo}`,
      num: 1,
      formData: {
        customerId: order.customerId,
        partyName: order.partyName,
        firmId: order.firmId || "",
        firmName: order.firmName || "",
        customerPhone: order.customerPhone || "",
        customerEmail: order.customerEmail || "",
        customerCompany: order.customerCompany || "",
        billingAddress: order.billingAddress || "",
        orderNo: order.orderNo,
        salesOrderManualNo: order.salesOrderManualNo || "",
        referenceNo: order.referenceNo || "1",
        orderDate: order.orderDate,
        dueDate: order.dueDate,
        stateOfSupply: order.stateOfSupply || "33-Tamil Nadu",
        withGst: order.withGst !== false,
        gstType: (order.gstType === "inter_state"
          ? "inter_state"
          : order.gstType === "intra_state"
            ? "intra_state"
            : determineGstType(order.stateOfSupply)) as "intra_state" | "inter_state",
        paymentType: order.paymentType || "Credit",
        items: (() => {
          const editWithGst = order.withGst !== false;
          const editGstType: "intra_state" | "inter_state" =
            order.gstType === "inter_state"
              ? "inter_state"
              : order.gstType === "intra_state"
                ? "intra_state"
                : determineGstType(order.stateOfSupply);
          if (order.items.length === 0) return createEmptyFormData().items;
          return order.items.map((it) => {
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
        notes: order.notes || "",
        terms: order.terms || "",
      },
      editingOrder: order,
      enableRoundOff: order.roundOff !== undefined,
      manualRoundOff: order.roundOff || null,
    };
    setTabs([newTab]);
    setActiveTabId(editTabId);
    setAttachedImageName(order.attachedImageName || null);
    setAttachedDocName(order.attachedDocName || null);
    setViewMode("form");
  };

  // Select Customer from dropdown list
  const handleSelectCustomer = (customer: any) => {
    updateActiveTabFormData((prev) => ({
      ...prev,
      customerId: customer.id,
      partyName: customer.name,
      customerPhone: customer.phone || "",
      customerEmail: customer.email || "",
      customerCompany: customer.company || "",
      billingAddress: customer.billingAddress || customer.address || "",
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
    field: keyof ExtendedSaleOrderItem,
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
          id: `so_item_${Date.now()}_${prev.items.length + 1}`,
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

  // Document draft: the products added to a NEW sale order are saved on the server as a draft while the user types
  // (one draft per tab), restored on refresh, and marked COMPLETE once the document itself is saved.
  const billDraft = useBillDraft({
    module: "saleOrder",
    enabled: viewMode === "form" && !activeTab.editingOrder,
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
      const gstType = customer?.state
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
          { withGst: activeTab.formData.withGst, gstType },
        );
        const lineDiscountAmount = lineRes.discountAmount;
        const lineTaxAmount = lineRes.taxAmount;
        const lineTotal = lineRes.lineTotal;
        return {
          id: `so_item_${Date.now()}_${i}`,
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
        } as ExtendedSaleOrderItem;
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

  // Save / Update Sales Order (Live Backend Integration)
  // Maps a form row to a real product id (UUID) or undefined. Never guesses a different product.
  const resolveProductIdForItem = (
    it: ExtendedSaleOrderItem,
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

  const getProductStockQty = (productId: string): number | undefined => {
    const matched = allStockItems.find(
      (s: any) => s.productId === productId || s.id === productId,
    );
    return matched?.stockQty;
  };

  const getLineItemType = (
    productId: string,
    it: ExtendedSaleOrderItem,
  ): string | undefined => {
    if (it.itemType) return it.itemType;
    const matched = allStockItems.find(
      (s: any) => s.productId === productId || s.id === productId,
    );
    return matched?.itemType;
  };

  const computeSaleOrderErrors = () =>
    validateSaleOrderForm(activeTab.formData, {
      enforceStopSale,
      resolveProductId: resolveProductIdForItem,
      getItemType: getLineItemType,
      getAvailable: getBatchAvailable,
      getProductStockQty,
      finalAmount: currentCalculations.finalAmount,
      roundOff: currentCalculations.roundOff,
    });
  // After the first submit attempt, keep errors in sync with the current values.
  useRevalidateAfterSubmit(fe, computeSaleOrderErrors, [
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
      computeSaleOrderStockErrors(activeTab.formData.items, {
        enforceStopSale,
        resolveProductId: resolveProductIdForItem,
        getItemType: getLineItemType,
        getAvailable: getBatchAvailable,
        getProductStockQty,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeTab.formData.items, getBatchAvailable, allStockItems, enforceStopSale],
  );

  // Load batch stock once per product already on the form (edit / duplicate / reopened rows).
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

  const handleSaveSaleOrder = (andConvert = false) =>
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
      const valid = fe.validateAll(computeSaleOrderErrors());
      if (!valid) return;
      const validItems = form.items.filter(
        (i) => i.productName.trim() || Number(i.unitPrice) > 0,
      );

      setIsActionLoading(true);
      try {
        // 1. Resolve customerId if valid UUID exists
        let resolvedCustomerId = form.customerId;
        if (!resolvedCustomerId || !UUID_REGEX.test(resolvedCustomerId)) {
          const matchedCust = liveCustomers.find(
            (c) => c.name.toLowerCase() === form.partyName.trim().toLowerCase(),
          );
          if (matchedCust && UUID_REGEX.test(matchedCust.id)) {
            resolvedCustomerId = matchedCust.id;
          } else {
            resolvedCustomerId = undefined;
          }
        }

        // 2. Every row was validated above to resolve to a real product id.
        const resolvedItems: ExtendedSaleOrderItem[] = validItems.map((it) => ({
          ...it,
          productId: resolveProductIdForItem(it) || "",
        }));

        const isEdit = !!(
          activeTab.editingOrder && UUID_REGEX.test(activeTab.editingOrder.id)
        );

        const orderPayloadRecord = {
          orderNo: form.orderNo,
          salesOrderManualNo: form.salesOrderManualNo,
          referenceNo: form.referenceNo,
          orderDate: form.orderDate,
          customerId: resolvedCustomerId,
          firmId: multiFirmEnabled && form.firmId ? form.firmId : undefined,
          firmName: multiFirmEnabled && form.firmName ? form.firmName : undefined,
          partyName: form.partyName,
          customerPhone: form.customerPhone,
          customerEmail: form.customerEmail,
          customerCompany: form.customerCompany,
          billingAddress: form.billingAddress,
          stateOfSupply: form.stateOfSupply,
          items: resolvedItems,
          withGst: form.withGst,
          gstType: form.gstType,
          roundOff: currentCalculations.roundOff,
          notes: form.notes,
          terms: form.terms,
          attachedImageName: attachedImageName || undefined,
          attachedDocName: attachedDocName || undefined,
        };

        const apiPayload = mapSaleOrderRecordToPayload(
          orderPayloadRecord,
          !isEdit,
        );

        let savedOrderId = activeTab.editingOrder?.id;
        let finalOrderNo = form.orderNo;

        if (isEdit && activeTab.editingOrder) {
          // Edit / Update existing order via PUT /commerce/orders/{id}
          const updateRes = await commerceSaleOrderApi.updateOrder(
            activeTab.editingOrder.id,
            apiPayload,
          );
          if (updateRes?.data) {
            finalOrderNo = updateRes.data.orderNo || finalOrderNo;
            savedOrderId = updateRes.data.id;
          }
          toast.success(`Sales Order ${finalOrderNo} updated successfully!`);
        } else {
          // Create new order via POST /commerce/orders
          const createRes = await commerceSaleOrderApi.createOrder(apiPayload);
          if (createRes?.data) {
            finalOrderNo = createRes.data.orderNo || finalOrderNo;
            savedOrderId = createRes.data.id;
          }
          toast.success(`Sales Order ${finalOrderNo} created successfully!`);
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
                sourceType: "Order",
                sourceId: savedOrderId,
                sourceNo: finalOrderNo,
                customerId: form.customerId,
                customerName: form.partyName,
                customerCompany: form.customerCompany,
                customerPhone: form.customerPhone,
                customerEmail: form.customerEmail,
                billingAddress: form.billingAddress,
                shippingAddress: form.billingAddress,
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
                grandTotal: currentCalculations.finalAmount,
                paidAmount: 0,
                paymentMethod: (form.paymentType as any) || "Bank Transfer",
                paymentTerms: "15 Days",
                dueDate: form.dueDate,
                notes: `Converted from Sale Order ${finalOrderNo}`,
              },
            },
          });
          return;
        }

        // Refresh list from live API
        await fetchSaleOrders();
        setViewMode("list");
      } catch (err: any) {
        console.error("Save sale order failed:", err);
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
            if (target !== undefined) {
              apiFieldErrors[`items.${target}.quantity`] =
                stockMessages[0] || STOCK_REJECTED_MSG;
            }
          }
        }
        if (Object.keys(apiFieldErrors).length > 0) {
          fe.merge(apiFieldErrors);
          if (stockMessages.length > 1) {
            toast.error(stockMessages.join(" • "));
          }
        } else {
          toast.error(
            stockMessages[0] || getApiErrorMessage(err, "Failed to save sales order"),
          );
        }
      } finally {
        setIsActionLoading(false);
      }
    });

  // Determine conversion status across all next stages
  const getOrderStages = (order: SaleOrderRecord) => {
    // Conversion state comes only from the sale order API record.
    const isInvoiceConverted = Boolean(
      order.status === "Converted" ||
      (order.convertedToInvoiceNo &&
        order.convertedToInvoiceNo.startsWith("INV-")),
    );

    const isChallanConverted = Boolean(
      /challan/i.test(String((order as any).convertedToType || "")) ||
      (order.convertedToInvoiceNo &&
        (order.convertedToInvoiceNo.startsWith("DC-") ||
          order.convertedToInvoiceNo.startsWith("CHAL-"))),
    );

    const availableStages = [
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
      getConversionState(order).isFullyConverted || isInvoiceConverted;
    const remainingStages = isFullyConverted ? [] : availableStages;

    return {
      isInvoiceConverted,
      isChallanConverted,
      availableStages: remainingStages,
      availableCount: remainingStages.length,
      isFullyConverted,
    };
  };

  // Convert to Sale Invoice from Table -> Opens New Sale Invoice page with calculations
  // Preconditions shared by every conversion action. Returns a friendly message or null.
  const getConvertBlocker = (order: SaleOrderRecord): string | null => {
    if (!order?.id)
      return "This sale order could not be found. Please refresh the list.";
    if (order.status === "Cancelled") {
      return `Sale order ${order.orderNo} is cancelled and cannot be converted.`;
    }
    const hasLines = (order.items || []).some(
      (it) => Number(it.quantity) > 0 && (it.productName || it.productId),
    );
    if (!hasLines) {
      return `Sale order ${order.orderNo} has no items to convert. Please add items first.`;
    }
    return null;
  };

  const handleConvertExistingToSale = async (order: SaleOrderRecord) => {
    const stages = getOrderStages(order);
    if (stages.isFullyConverted || stages.isInvoiceConverted) {
      toast.info(`Sale order ${order.orderNo} is already converted.`);
      return;
    }
    const blocker = getConvertBlocker(order);
    if (blocker) {
      toast.error(blocker);
      return;
    }
    setActiveConvertDropdownId(null);
    setConvertDropdownPos(null);

    navigate("/sale-management/sales/sale", {
      state: {
        convertFrom: {
          sourceType: "Order",
          sourceId: order.id,
          sourceNo: order.orderNo,
          customerId: order.customerId,
          firmId: multiFirmEnabled ? order.firmId || "" : "",
          firmName: multiFirmEnabled ? order.firmName || "" : "",
          customerName: order.partyName,
          customerCompany: order.customerCompany,
          customerPhone: order.customerPhone,
          customerEmail: order.customerEmail,
          billingAddress: order.billingAddress,
          shippingAddress: order.shippingAddress || order.billingAddress,
          items: order.items,
          subtotal: order.subtotal,
          withGst: order.withGst,
          gstType: order.gstType,
          cgst: order.cgst,
          sgst: order.sgst,
          igst: order.igst,
          discount: order.discount || 0,
          totalDiscount: order.discount || 0,
          taxAmount: order.taxAmount || 0,
          grandTotal: order.amount,
          paidAmount: order.advanceAmount || 0,
          paymentMethod: (order.paymentType as any) || "Bank Transfer",
          paymentTerms: "15 Days",
          dueDate: order.dueDate,
          notes: `Converted from Sale Order ${order.orderNo}`,
        },
      },
    });
  };

  // Batch-stock check for converting sale order(s) (refreshes stock first). Lines of all selected
  // orders are validated together because they draw on the same batches. Returns readable issues.
  const findConversionStockShortages = async (
    orders: SaleOrderRecord[],
  ): Promise<string[]> => {
    if (!enforceStopSale) return [];
    const lines = orders.flatMap((o) =>
      (o.items || []).map((it) => ({
        orderNo: o.orderNo,
        productId: it.productId || "",
        productName: it.productName,
        itemType: (it as any).itemType,
        batch: it.batch,
        quantity: it.quantity,
      })),
    );
    await refreshBatchStock(lines.map((l) => l.productId));
    const errs = computeNegativeStockLineErrors(lines, {
      enforceStopSale,
      getItemType: (pid, it) => getLineItemType(pid, it as ExtendedSaleOrderItem),
      getBatchAvailable: (pid, batchNo) =>
        pid && batchNo ? getBatchAvailable(pid, batchNo) : null,
      getProductStockQty,
    });
    return Object.entries(errs).map(([key, msg]) => {
      const l = lines[Number(key.split(".")[1])];
      return `${l.orderNo} - ${l.productName || "Item"}${l.batch ? ` (batch ${l.batch})` : ""}: ${msg}`;
    });
  };

  // Convert to Delivery Challan from Table
  const handleConvertExistingToChallan = (order: SaleOrderRecord) =>
    runOnce(async () => {
      const blocker = getConvertBlocker(order);
      if (blocker) {
        toast.error(blocker);
        return;
      }
      const orderStagesNow = getOrderStages(order);
      if (
        orderStagesNow.isFullyConverted ||
        orderStagesNow.isChallanConverted
      ) {
        toast.info(`Sale order ${order.orderNo} is already converted.`);
        return;
      }
      const shortages = await findConversionStockShortages([order]);
      if (shortages.length > 0) {
        setStockConvertIssue({
          title: `Cannot convert ${order.orderNo} to a Delivery Challan`,
          lines: shortages,
        });
        return;
      }
      try {
        setIsActionLoading(true);
        let challanNo = "";

        let didBackendConvertCreateChallan = false;
        let apiChallanId = "";
        if (UUID_REGEX.test(order.id)) {
          try {
            const res = await commerceSaleOrderApi.convertOrder(order.id, {
              targetType: "DeliveryChallan",
              dueDate: order.dueDate,
            });
            const apiChallanNo =
              res?.data?.convertedTo?.documentNo ||
              res?.data?.document?.challanNo;
            apiChallanId =
              res?.data?.convertedTo?.id || res?.data?.document?.id || "";
            if (apiChallanNo) challanNo = apiChallanNo;
            if (apiChallanNo || apiChallanId || res?.success) {
              didBackendConvertCreateChallan = true;
            }
          } catch (apiErr) {
            if (isStockRejectionApiError(apiErr)) {
              const msgs = extractApiStockErrorMessages(apiErr);
              setStockConvertIssue({
                title: `Cannot convert ${order.orderNo} to a Delivery Challan`,
                lines: msgs.length > 0 ? msgs : [getApiErrorMessage(apiErr, "Insufficient stock.")],
              });
              void refreshBatchStock((order.items || []).map((it) => it.productId));
              void fetchLiveProducts();
              return;
            }
            // Nothing was converted: stop here instead of creating a separate challan by hand.
            toast.error(
              getApiErrorMessage(
                apiErr,
                "Failed to convert to delivery challan. Nothing was converted.",
              ),
            );
            return;
          }
        }

        if (!didBackendConvertCreateChallan) {
          toast.error(
            "The server did not confirm the conversion, so the sale order was left as it was.",
          );
          return;
        }

        let resolvedCustomerId = order.customerId;
        if (!resolvedCustomerId || !UUID_REGEX.test(resolvedCustomerId)) {
          const found = liveCustomers.find(
            (c) =>
              c.id === order.customerId ||
              c.name.toLowerCase() === order.partyName.trim().toLowerCase(),
          );
          if (found && UUID_REGEX.test(found.id)) {
            resolvedCustomerId = found.id;
          }
        }
        // Never attach a different customer: block when the order's customer cannot be resolved.
        if (!resolvedCustomerId || !UUID_REGEX.test(resolvedCustomerId)) {
          toast.error(
            "Please choose the customer from the list. Edit the order and select a customer before converting.",
          );
          return;
        }

        const newChallan: DeliveryChallanRecord = {
          id: apiChallanId || `dc_${Date.now()}`,
          challanNo,
          referenceNo: order.orderNo,
          invoiceDate: new Date().toISOString().split("T")[0],
          dueDate: order.dueDate,
          customerId: resolvedCustomerId || order.customerId,
          partyName: order.partyName,
          customerPhone: order.customerPhone,
          customerEmail: order.customerEmail,
          customerCompany: order.customerCompany,
          billingAddress: order.billingAddress,
          shippingAddress: order.shippingAddress || order.billingAddress,
          items: order.items,
          subtotal: order.subtotal,
          withGst: order.withGst,
          gstType: order.gstType,
          cgst: order.cgst,
          sgst: order.sgst,
          igst: order.igst,
          discount: order.discount || 0,
          taxAmount: order.taxAmount || 0,
          roundOff: order.roundOff,
          amount: order.amount,
          balance: order.balance,
          status: "Open",
          notes: `Converted from Sale Order ${order.orderNo}`,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };

        // Only call createChallan if convertOrder did NOT already create the Delivery Challan on the backend
        if (
          !didBackendConvertCreateChallan &&
          resolvedCustomerId &&
          newChallan.items &&
          newChallan.items.length > 0
        ) {
          try {
            const payload = mapDeliveryChallanRecordToPayload(newChallan, true);
            payload.customerId = resolvedCustomerId;
            const createRes =
              await commerceDeliveryChallanApi.createChallan(payload);
            if (createRes?.data?.id) {
              newChallan.id = createRes.data.id;
            }
            if (createRes?.data?.challanNo) {
              newChallan.challanNo = createRes.data.challanNo;
              challanNo = createRes.data.challanNo;
            }
          } catch (createErr) {
            console.warn(
              "API createChallan notice, saving locally:",
              createErr,
            );
          }
        }

        syncConvertedChallanToStorage(newChallan);

        recordDocumentConversion({
          fromType: "Order",
          fromNo: order.orderNo,
          toType: "Challan",
          toNo: challanNo,
        });

        dispatch(
          baseApi.util.invalidateTags([
            { type: "SaleOrder", id: order.id },
            { type: "SaleOrder", id: "LIST" },
            { type: "DeliveryChallan", id: "LIST" },
            "NumberingSetting",
          ]),
        );

        void refreshBatchStock((order.items || []).map((it) => it.productId));
        toast.success(
          `Sale Order ${order.orderNo} converted to Delivery Challan${challanNo ? ` ${challanNo}` : ""}!`,
        );
        await fetchSaleOrders();
      } catch (err: any) {
        console.error("Convert to challan error:", err);
        toast.error(
          getApiErrorMessage(err, "Failed to convert to delivery challan"),
        );
      } finally {
        setIsActionLoading(false);
      }
    });

  // Duplicate Sale Order
  const handleDuplicateOrder = (item: SaleOrderRecord) => {
    const nextNum = saleOrders.length + 1;
    const duplicatedTab: SaleOrderTabItem = {
      id: `tab-dup-${Date.now()}`,
      title: `Copy ${item.orderNo}`,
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
        orderNo: "",
        salesOrderManualNo: "",
        referenceNo: "",
        orderDate: new Date().toISOString().split("T")[0],
        dueDate: new Date(Date.now() + 14 * 86400000)
          .toISOString()
          .split("T")[0],
        stateOfSupply: item.stateOfSupply || "33-Tamil Nadu",
        withGst: item.withGst !== false,
        gstType: (item.gstType === "inter_state"
          ? "inter_state"
          : item.gstType === "intra_state"
            ? "intra_state"
            : determineGstType(item.stateOfSupply)) as "intra_state" | "inter_state",
        paymentType: item.paymentType || "Credit",
        items: item.items.length > 0 ? item.items : createEmptyFormData().items,
        notes: item.notes || "",
        terms: item.terms || "",
      },
      editingOrder: null,
      enableRoundOff: item.roundOff !== undefined,
      manualRoundOff: item.roundOff || null,
    };
    setTabs([duplicatedTab]);
    setActiveTabId(duplicatedTab.id);
    setViewMode("form");
    toast.success(`Duplicated ${item.orderNo} into edit form.`);
  };

  const fetchBulkAttachOrders = useCallback(
    async ({
      customerId,
      from,
      to,
    }: {
      customerId?: string;
      from?: string;
      to?: string;
    }): Promise<SaleOrderRecord[]> => {
      const res = await commerceSaleOrderApi.getOrders({
        pagination_required: false,
        customerId,
        from,
        to,
        status: "Open",
      });
      return (res?.data || []).map(mapApiSaleOrderToSaleOrderRecord);
    },
    [],
  );

  // Bulk Attach -> Combine selected Open Sale Orders into Sales Invoice creation form
  const handleAttachOrdersToSale = async (
    selectedOrders: SaleOrderRecord[],
    selectedCustomer: ApiCustomer | null,
  ): Promise<boolean> => {
    const openOrdersToConvert = selectedOrders.filter(
      (o) => o.status === "Open" && !getOrderStages(o).isInvoiceConverted,
    );
    if (openOrdersToConvert.length === 0) {
      toast.error("Please select at least one open sale order to attach");
      return false;
    }

    setIsActionLoading(true);
    try {
      const hydratedOrders = await Promise.all(
        openOrdersToConvert.map(async (order) => {
          if ((order.items || []).length === 0 && UUID_REGEX.test(order.id)) {
            try {
              const detail = await commerceSaleOrderApi.getOrderById(order.id);
              if (detail?.data) {
                return mapApiSaleOrderToSaleOrderRecord(detail.data);
              }
            } catch {
              // Fall back to existing order record if detail fetch fails
            }
          }
          return order;
        }),
      );

      const blocked = hydratedOrders
        .map((o) => ({ o, msg: getConvertBlocker(o) }))
        .find((x) => x.msg);
      if (blocked) {
        toast.error(blocked.msg as string);
        return false;
      }

      const shortages = await findConversionStockShortages(hydratedOrders);
      if (shortages.length > 0) {
        setStockConvertIssue({
          title: "Cannot convert the selected sale orders",
          lines: shortages,
        });
        return false;
      }

      const convertFrom = buildBulkConvertState(
        "Order",
        hydratedOrders,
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

  const mapSaleOrderToDocumentPrintOptions = (
    order: SaleOrderRecord,
  ): DocumentPrintOptions => {
    const isGstActive =
      order.withGst !== false && Number(order.taxAmount || 0) > 0;
    const { profile: docProfile, firmDisplayName } = resolveRecordFirmDocument(
      order,
      activeFirms,
      companyProfile,
      multiFirmEnabled,
    );
    return {
      docTypeTitle: "SALE ORDER",
      docNo: order.orderNo,
      docDate: isoToDdmmyyyy(order.orderDate),
      dueDate: order.dueDate ? isoToDdmmyyyy(order.dueDate) : undefined,
      status: /^converted$/i.test(String(order.status || "").trim()) ? "" : order.status,
      statusColor:
        order.status === "Converted" || order.status === "Completed"
          ? "emerald"
          : order.status === "Open"
            ? "amber"
            : order.status === "Cancelled"
              ? "rose"
              : "purple",
      companyName: docProfile.companyName,
      companySubtitle: docProfile.companySubtitle,
      companyAddress: docProfile.companyAddress,
      companyGstin: docProfile.companyGstin,
      companyPhone: docProfile.companyPhone,
      companyEmail: docProfile.companyEmail,
      partyTitle: "Bill To (Customer Details)",
      partyName: order.partyName,
      partyCompany: order.customerCompany,
      partyPhone: order.customerPhone,
      partyEmail: order.customerEmail,
      partyAddress: order.billingAddress,
      extraMeta: [
        { label: "Order ID", value: order.orderNo },
        ...(firmDisplayName ? [{ label: "Firm", value: firmDisplayName }] : []),
        ...(order.salesOrderManualNo
          ? [{ label: "Order No", value: order.salesOrderManualNo }]
          : []),
        ...(order.paymentType
          ? [{ label: "Payment Type", value: order.paymentType }]
          : []),
        ...(order.stateOfSupply
          ? [{ label: "State of Supply", value: order.stateOfSupply }]
          : []),
        ...(!/^converted$/i.test(String(order.status || "").trim()) &&
        order.status
          ? [{ label: "Order Status", value: order.status }]
          : []),
      ],
      items: (order.items || []).map((it) => ({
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
      subtotal: order.subtotal,
      discount: order.discount,
      tax: {
        withGst: isGstActive,
        gstType: order.gstType,
        taxAmount: order.taxAmount,
        cgst: order.cgst || undefined,
        sgst: order.sgst || undefined,
        igst: order.igst || undefined,
      },
      roundOff: order.roundOff,
      grandTotal: order.amount,
      ...(Number(order.advanceAmount || 0) > 0
        ? {
            paidAmount: order.advanceAmount,
            paidAmountLabel: "Advance Paid",
          }
        : {}),
      balance: order.balance,
      notes: order.notes,
      terms: order.terms,
      primarySignatoryLabel: "Authorized Signatory",
    };
  };

  // Load the latest record (GET /commerce/orders/:id) so print / download use server data
  const fetchLatestOrder = async (
    order: SaleOrderRecord,
  ): Promise<SaleOrderRecord> => {
    if (!UUID_REGEX.test(order.id)) return order;
    try {
      const res = await commerceSaleOrderApi.getOrderById(order.id);
      if (res?.success && res.data) {
        const mapped = mapApiSaleOrderToSaleOrderRecord(res.data);
        return hydrateRecordFirmDetails(
          {
            ...mapped,
            salesOrderManualNo:
              mapped.salesOrderManualNo || order.salesOrderManualNo || "",
          },
          activeFirms,
          multiFirmEnabled,
        );
      }
    } catch (err) {
      console.warn("Could not fetch latest sale order for print/download:", err);
    }
    return hydrateRecordFirmDetails(order, activeFirms, multiFirmEnabled);
  };

  const handleDownloadSaleOrder = async (listOrder: SaleOrderRecord) => {
    if (isDownloadingPdf) return;
    setIsDownloadingPdf(true);
    const toastId = `dl-so-${listOrder.id}`;
    toast.loading(`Preparing PDF for Sale Order ${listOrder.orderNo}...`, {
      id: toastId,
    });
    try {
      const order = await fetchLatestOrder(listOrder);
      const options = mapSaleOrderToDocumentPrintOptions(order);
      await downloadBusinessDocument(
        options,
        `SaleOrder_${order.orderNo.replace(/[^a-zA-Z0-9_-]/g, "_")}.pdf`,
      );
      toast.success(`Sale Order ${order.orderNo} downloaded successfully!`, {
        id: toastId,
      });
    } catch (err: any) {
      console.error("Sale order download error:", err);
      toast.error("Failed to download sale order PDF.", { id: toastId });
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  // Print Sale Order Document (standardized via printBusinessDocument)
  const handlePrintOrder = async (listOrder: SaleOrderRecord) => {
    const order = await fetchLatestOrder(listOrder);
    await printBusinessDocument(mapSaleOrderToDocumentPrintOptions(order));
  };

  // Delete / Cancel Sale Order (DELETE /commerce/orders/{id}) with confirmation modal
  const handleOpenDeleteModal = (order: SaleOrderRecord) => {
    setActiveDropdownId(null);
    setDropdownPos(null);
    setDeleteTargetOrder(order);
    setDeleteOrderError(null);
    setIsDeleteModalOpen(true);
  };

  const handleConfirmDeleteOrder = () =>
    runOnce(async () => {
      if (!deleteTargetOrder || !deleteTargetOrder.id) {
        toast.error("Please select a sale order to delete.");
        return;
      }
      if (
        deleteTargetOrder.status === "Converted" ||
        deleteTargetOrder.status === "Completed"
      ) {
        const msg = `Sale order ${deleteTargetOrder.orderNo} is already ${deleteTargetOrder.status.toLowerCase()} and cannot be deleted.`;
        setDeleteOrderError(msg);
        toast.error(msg);
        return;
      }
      setIsDeletingOrder(true);
      setDeleteOrderError(null);
      try {
        if (UUID_REGEX.test(deleteTargetOrder.id)) {
          await commerceSaleOrderApi.deleteOrder(deleteTargetOrder.id);
        }
        const updated = saleOrders.filter((o) => o.id !== deleteTargetOrder.id);
        persistSaleOrders(updated);
        toast.success(
          `Sale order "${deleteTargetOrder.orderNo}" removed successfully.`,
        );
        setIsDeleteModalOpen(false);
        setDeleteTargetOrder(null);
        await fetchSaleOrders();
      } catch (err: any) {
        console.error("Delete order failed:", err);
        const errMsg = getApiErrorMessage(err, "Failed to delete sale order");
        setDeleteOrderError(errMsg);
        toast.error(errMsg);
      } finally {
        setIsDeletingOrder(false);
      }
    });

  // Cancel Sale Order Status (PATCH /commerce/orders/{id}/status)
  const handleCancelOrder = (order: SaleOrderRecord) =>
    runOnce(async () => {
      if (!order?.id) {
        toast.error(
          "This sale order could not be found. Please refresh the list.",
        );
        return;
      }
      if (order.status === "Cancelled") {
        toast.info(`Sale order ${order.orderNo} is already cancelled.`);
        return;
      }
      if (order.status === "Converted" || order.status === "Completed") {
        toast.error(
          `Sale order ${order.orderNo} is already ${order.status.toLowerCase()} and cannot be cancelled.`,
        );
        return;
      }
      try {
        setIsActionLoading(true);
        if (UUID_REGEX.test(order.id)) {
          await commerceSaleOrderApi.updateStatus(order.id, "Cancelled");
        } else {
          const updated = saleOrders.map((o) =>
            o.id === order.id ? { ...o, status: "Cancelled" as const } : o,
          );
          persistSaleOrders(updated);
        }
        toast.success(`Sale Order ${order.orderNo} marked as Cancelled.`);
        await fetchSaleOrders();
      } catch (err: any) {
        console.error("Cancel order failed:", err);
        toast.error(getApiErrorMessage(err, "Failed to cancel sale order"));
      } finally {
        setIsActionLoading(false);
      }
    });

  // Metrics calculation
  const metrics = useMemo(() => {
    let totalVal = 0;
    let convertedVal = 0;
    let openVal = 0;

    saleOrders.forEach((o) => {
      totalVal += o.amount;
      if (o.status === "Converted" || o.status === "Completed") {
        convertedVal += o.amount;
      } else if (o.status === "Open") {
        openVal += o.amount;
      }
    });

    return {
      totalVal,
      convertedVal,
      openVal,
      totalCount: totalApiRecords > 0 ? totalApiRecords : saleOrders.length,
    };
  }, [saleOrders, totalApiRecords]);

  // KPI card metrics: prefer API summary, fall back to in-browser computation
  const cardMetrics = useMemo(
    () =>
      apiSummary
        ? {
            totalVal: apiSummary.totalAmount,
            openVal: apiSummary.openAmount,
            convertedVal: apiSummary.convertedAmount,
            totalCount: apiSummary.totalCount,
            openCount: apiSummary.openCount,
            convertedCount: apiSummary.convertedCount,
            cancelledCount: apiSummary.cancelledCount,
          }
        : {
            ...metrics,
            openCount: saleOrders.filter((o) => o.status === "Open").length,
            convertedCount: saleOrders.filter((o) => o.status === "Converted")
              .length,
            cancelledCount: saleOrders.filter((o) => o.status === "Cancelled")
              .length,
          },
    [apiSummary, metrics, saleOrders],
  );

  // Client Filtered List (when running locally or with cached results)
  const applyOrderFilters = useCallback(
    (list: SaleOrderRecord[]) =>
      list.filter((o) => {
      const q = appliedSearch.toLowerCase().trim();
      const matchesSearch =
        !q ||
        o.orderNo.toLowerCase().includes(q) ||
        (o.salesOrderManualNo || "").toLowerCase().includes(q) ||
        o.partyName.toLowerCase().includes(q) ||
        (o.referenceNo && o.referenceNo.toLowerCase().includes(q)) ||
        (o.customerPhone && o.customerPhone.toLowerCase().includes(q));

      const matchesStatus =
        appliedStatus === "ALL" || o.status === appliedStatus;

      return matchesSearch && matchesStatus;
    }),
    [appliedSearch, appliedStatus],
  );
  const filteredOrders = useMemo(
    () => applyOrderFilters(saleOrders),
    [saleOrders, applyOrderFilters],
  );

  // Report pages: same list API + applied filters as fetchSaleOrders, any page.
  const fetchOrdersReportPage = async (pageNo: number, size: number) => {
    const res = await commerceSaleOrderApi.getOrders({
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
        ? res.data.map((item) => mapApiSaleOrderToSaleOrderRecord(item))
        : [],
      totalRecords: res?.pagination?.totalRecords,
      totalPages: res?.pagination?.totalPages,
      hasNextPage: res?.pagination?.hasNextPage,
    };
  };

  const totalPages =
    totalApiPages || Math.max(1, Math.ceil(filteredOrders.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedOrders = useMemo(() => {
    // If backend already paginated, use filteredOrders directly, else slice locally
    if (totalApiRecords > 0 && filteredOrders.length <= pageSize) {
      return filteredOrders;
    }
    const start = (safePage - 1) * pageSize;
    return filteredOrders.slice(start, start + pageSize);
  }, [filteredOrders, safePage, pageSize, totalApiRecords]);

  // Filtered Customers for Party Picker Popup
  const filteredCustomerOptions = useMemo(() => {
    const q = partySearchQuery.toLowerCase().trim();
    if (!q) return allCustomers.slice(0, 10);
    return allCustomers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        (c.phone && c.phone.toLowerCase().includes(q)) ||
        (c.company && c.company.toLowerCase().includes(q)),
    );
  }, [allCustomers, partySearchQuery]);

  // Close party dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        partyDropdownRef.current &&
        !partyDropdownRef.current.contains(e.target as Node)
      ) {
        setIsPartyDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // =========================================================================
  // VIEW MODE: FORM (The exact screen matching royal theme)
  // =========================================================================
  if (viewMode === "form") {
    return (
      <div className="min-h-screen bg-slate-50/70 pb-20 -m-3 sm:-m-6 p-3 sm:p-6 flex flex-col font-sans animate-in fade-in duration-150">
        {/* 1. TOP TAB BAR */}
        <div className="flex items-center justify-between border-b border-slate-200/90 pb-2 mb-4">
          <div className="flex items-center gap-1.5 overflow-x-auto">
            {tabs.map((tab) => {
              const isActive = tab.id === activeTabId;
              return (
                <div
                  key={tab.id}
                  onClick={() => setActiveTabId(tab.id)}
                  className={`group relative flex items-center gap-2.5 px-4 py-2 rounded-t-xl text-xs font-semibold cursor-pointer transition-all border ${
                    isActive
                      ? "bg-white text-[#33077C] border-slate-200 border-b-white shadow-xs font-bold ring-1 ring-[#33077C]/10"
                      : "bg-slate-100/80 text-slate-600 hover:bg-slate-200/70 border-transparent"
                  }`}
                >
                  <span className="truncate max-w-[150px]">{tab.title}</span>
                  <button
                    type="button"
                    onClick={(e) => handleCloseTab(tab.id, e)}
                    className="text-slate-400 hover:text-rose-600 rounded p-0.5 transition-colors cursor-pointer"
                    title="Close tab"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}

            {/* Plus Tab Button */}
            <button
              type="button"
              onClick={handleAddNewTab}
              className="w-7 h-7 rounded-full bg-[#33077C] hover:bg-[#4309A2] text-white flex items-center justify-center shadow-xs transition-transform active:scale-95 cursor-pointer ml-1"
              title="Add New Sale Order Tab"
            >
              <Plus className="w-4 h-4 stroke-[3]" />
            </button>
          </div>
        </div>

        {/* 2. FORM HEADER / TITLE */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#33077C]/10 text-[#33077C] flex items-center justify-center font-bold shrink-0">
              <ShoppingCart className="w-5 h-5 stroke-[2.2]" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
                Sale Order
              </h1>
              <p className="text-xs text-slate-500 flex items-center gap-1.5 flex-wrap mt-0.5">
                {activeTab.editingOrder ? (
                  <>
                    <span>Edit Sale Order</span>
                    <span className="font-extrabold text-[#33077C] font-mono text-xs sm:text-[13px] bg-purple-50 px-2 py-0.5 rounded-md border border-purple-200/80 shadow-2xs">
                      {activeTab.editingOrder.orderNo}
                    </span>
                  </>
                ) : (
                  "Create a new customer sale order"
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
        {!activeTab.editingOrder &&
          (billDraft.pendingDraft || billDraft.status !== "idle") && (
            <div className="mb-4 flex flex-col gap-3">
              {billDraft.pendingDraft && (
                <ResumeDraftBanner
                  draft={billDraft.pendingDraft}
                  documentLabel={DRAFT_MODULES.saleOrder.label}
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
          id="sale-order-form"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            handleSaveSaleOrder(false);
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

                {/* Party Details Preview Pill */}
                {activeTab.formData.partyName && (
                  <div className="mt-2.5 px-3 py-2 bg-purple-50/40 rounded-xl border border-purple-200/60 text-xs text-slate-600 flex flex-wrap items-center gap-x-4 gap-y-1">
                    {activeTab.formData.customerPhone && (
                      <div>
                        <span className="font-bold text-slate-700">Phone:</span>{" "}
                        {activeTab.formData.customerPhone}
                      </div>
                    )}
                    {activeTab.formData.billingAddress && (
                      <div>
                        <span className="font-bold text-slate-700">
                          Address:
                        </span>{" "}
                        {activeTab.formData.billingAddress}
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

              {/* Right Column: Order No, Order Date, State of supply */}
              <div className="lg:col-span-6 xl:col-span-7 flex flex-col items-end gap-3 text-xs">
                {/* Order No. (Bold Display) */}
                <div className="flex items-center gap-4 w-full sm:w-auto justify-end">
                  <span className="font-bold text-slate-700 w-24 sm:w-auto text-right">
                    Sale Order S.No.
                  </span>
                  <div className="w-40 sm:w-48 h-9 px-3 bg-purple-50/70 border border-purple-200/90 rounded-lg flex items-center justify-between text-xs sm:text-[13px] font-extrabold text-[#33077C] font-mono shadow-2xs">
                    <span>
                      {activeTab.editingOrder
                        ? activeTab.editingOrder.orderNo ||
                          activeTab.formData.orderNo
                        : computedPreviewNo}
                    </span>
                  </div>
                </div>

                {/* Sale Order No (manual entry) */}
                <div className="flex items-center gap-4 w-full sm:w-auto justify-end">
                  <span className="font-medium text-slate-600 w-24 sm:w-auto text-right">
                    Sale Order No
                  </span>
                  <ManualDocNumberInput
                    moduleKey="sales_order"
                    firmId={multiFirmEnabled ? activeTab.formData.firmId : undefined}
                    value={activeTab.formData.salesOrderManualNo || ""}
                    onChange={(val) =>
                      updateActiveTabFormData((prev) => ({
                        ...prev,
                        salesOrderManualNo: val,
                      }))
                    }
                    placeholder="Sale Order No"
                    size="sm"
                    className="w-40 sm:w-48"
                  />
                </div>

                {/* Order Date */}
                <div className="flex items-center gap-4 w-full sm:w-auto justify-end">
                  <span className="font-medium text-slate-600 w-24 sm:w-auto text-right">
                    Order Date
                  </span>
                  <div className="relative w-40 sm:w-48">
                    <DateInput
                      value={activeTab.formData.orderDate}
                      onChange={(v) => ((e) => {
                        fe.clearError("orderDate");
                        fe.clearError("dueDate");
                        updateActiveTabFormData((prev) => ({
                          ...prev,
                          orderDate: e.target.value,
                        }));
                      })({ target: { value: v } } as any)}
                      {...fieldAttr("orderDate")}
                      heightClass="h-9"
                    />
                  </div>
                </div>
                {(fe.errors.orderDate || fe.errors.dueDate) && (
                  <FormError
                    message={fe.errors.orderDate || fe.errors.dueDate}
                  />
                )}

                {/* State of Supply */}
                {enablePlaceOfSupply && (
                  <div className="flex items-center gap-4 w-full sm:w-auto justify-end">
                    <span className="font-medium text-slate-600 w-24 sm:w-auto text-right">
                      State of supply
                    </span>
                    <select
                      value={activeTab.formData.stateOfSupply}
                      onChange={(e) =>
                        updateActiveTabFormData((prev) => ({
                          ...prev,
                          stateOfSupply: e.target.value,
                          gstType: determineGstType(e.target.value),
                        }))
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
              </div>
            </div>

            {/* 4. TAXATION & GST CONFIGURATION BAR + ITEMS TABLE */}
            <div className="mt-6 space-y-4">
              <GstConfigurationBar
                withGst={activeTab.formData.withGst}
                gstType={activeTab.formData.gstType}
                onToggleWithGst={handleToggleWithGst}
                onSetGstType={handleSetGstType}
                documentLabel="sale order"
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
                      placeholder="Enter sale order terms and conditions..."
                      className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-xs text-slate-800 outline-none focus:border-[#33077C]"
                    />
                  </div>
                )}

                {showDescriptionSection && (
                  <div className="p-3.5 bg-slate-50/70 border border-purple-100 rounded-xl space-y-1.5 animate-in fade-in duration-100">
                    <label className="block text-xs font-bold text-slate-700">
                      Order Description / Notes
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
                      placeholder="Add custom notes or delivery remarks for this sale order..."
                      className="w-full p-2.5 bg-white border border-slate-200 rounded-lg text-xs text-slate-800 outline-none focus:border-[#33077C]"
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
                  form="sale-order-form"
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
                    : activeTab.editingOrder
                      ? "Update Order"
                      : "Save"}
                </Button>
              </div>
            </div>
          </div>
        </form>

        {/* Reusable Customer Creation Modal */}
        <AddCustomerModal
          isOpen={isAddCustomerModalOpen}
          onClose={() => setIsAddCustomerModalOpen(false)}
          onCustomerCreated={(newCust) => {
            dispatch(baseApi.util.invalidateTags(["Customer"]));
            setLiveCustomers((prev) => [newCust as any, ...prev]);
            updateActiveTabFormData((prev) => ({
              ...prev,
              customerId: newCust.id,
              partyName: newCust.name,
              customerPhone: newCust.phone || "",
              customerEmail: newCust.email || "",
              customerCompany: newCust.company || "",
              billingAddress: newCust.billingAddress || newCust.address || "",
              stateOfSupply: newCust.state
                ? `${newCust.state}`
                : prev.stateOfSupply,
              gstType: newCust.state
                ? determineGstType(`${newCust.state}`)
                : prev.gstType,
            }));
            setPartySearchQuery(newCust.name);
            setIsPartyDropdownOpen(false);
            setIsAddCustomerModalOpen(false);
          }}
        />

        {/* Reusable Item Creation Modal */}
        <AddItemModal
          isOpen={isAddItemModalOpen}
          onClose={() => {
            setIsAddItemModalOpen(false);
            setActiveItemRowIndex(null);
          }}
          onProductCreated={(newProduct) => {
            dispatch(
              baseApi.util.invalidateTags(["Product", "Stock", "Batch"]),
            );
            const mappedNew = mapStockApiItemToSalesPickerProduct(newProduct);
            setLiveProducts((prev) => [mappedNew, ...prev]);
            fetchLiveProducts();
            if (activeItemRowIndex !== null) {
              handleSelectProduct(activeItemRowIndex, mappedNew);
            }
            setIsAddItemModalOpen(false);
            setActiveItemRowIndex(null);
          }}
        />
      </div>
    );
  }

  // Export to Excel
  const reportTotals = (list: SaleOrderRecord[]) => ({
    totalVal: list.reduce((sum, o) => sum + o.amount, 0),
    openVal: list
      .filter((o) => o.status === "Open")
      .reduce((sum, o) => sum + o.amount, 0),
  });

  const handleExportExcel = () =>
    runReport<SaleOrderRecord>({
      label: "sale orders",
      load: async () =>
        applyOrderFilters(await fetchAllReportRows(fetchOrdersReportPage)),
      onRows: (rows) => {
    const excelRows = rows.map((o) => {
      const createdDt = formatDateTime(o.createdAt);
      const convertedAt = resolveDocumentConvertedAt("Order", o as any);
      const convertedDt = formatDateTime(convertedAt);
      return {
        date: isoToDdmmyyyy(o.orderDate),
        dueDate: isoToDdmmyyyy(o.dueDate),
        createdDateTime: createdDt?.full || "—",
        convertedDateTime: convertedDt?.full || "—",
        orderNo: o.orderNo,
        salesOrderManualNo: o.salesOrderManualNo || "—",
        partyName: o.partyName,
        customerPhone: o.customerPhone || "-",
        amount: Number(o.amount || 0),
        balance: Number(o.balance || 0),
        status: o.status,
      };
    });

    exportTableToExcel({
      filename: `Sale_Orders_Report_${new Date().toISOString().split("T")[0]}`,
      sheetName: "Sale Orders",
      title: "YAA CREATIONS CRM - SALES ORDER REPORT",
      subtitle: `Filter: ${appliedPeriod} | Total Orders: ${rows.length} | Generated: ${new Date().toLocaleDateString("en-GB")}`,
      columns: [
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
        { header: "Order ID", key: "orderNo", align: "center", width: 18 },
        { header: "Order No.", key: "salesOrderManualNo", align: "center", width: 18 },
        { header: "Customer Name", key: "partyName", align: "left", width: 28 },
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
        createdDateTime: "TOTAL",
        partyName: `${rows.length} Orders`,
        amount: reportTotals(rows).totalVal,
        balance: reportTotals(rows).openVal,
      },
    });

    toast.success(
      `Sale Orders Excel report downloaded (${rows.length} records)!`,
    );
      },
    });

  // Print Sale Orders Table Report via universal printUtils
  const handlePrintTableReport = () =>
    runReport<SaleOrderRecord>({
      label: "sale orders",
      load: async () =>
        applyOrderFilters(await fetchAllReportRows(fetchOrdersReportPage)),
      onRows: (rows) => {
    const printRows = rows.map((o) => {
      const createdDt = formatDateTime(o.createdAt);
      const convertedAt = resolveDocumentConvertedAt("Order", o as any);
      const convertedDt = formatDateTime(convertedAt);
      return {
        orderNo: o.orderNo,
        salesOrderManualNo: o.salesOrderManualNo || "—",
        createdDateTime: createdDt?.full || "—",
        convertedDateTime: convertedDt?.full || "—",
        partyName: o.partyName,
        customerPhone: o.customerPhone || "-",
        amount: Number(o.amount || 0),
        balance: Number(o.balance || 0),
        status: o.status,
      };
    });

    printTableReport({
      title: "SALES ORDER REGISTER",
      subtitle: `Filter: ${appliedPeriod} | Total Orders: ${rows.length}`,
      columns: [
        { header: "Order ID", key: "orderNo", align: "center", width: "12%" },
        { header: "Order No.", key: "salesOrderManualNo", align: "center", width: "12%" },
        {
          header: "Created Date & Time",
          key: "createdDateTime",
          align: "center",
          width: "18%",
        },
        {
          header: "Converted Date & Time",
          key: "convertedDateTime",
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
          header: "Total (₹)",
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
        orderNo: "TOTAL",
        partyName: `${rows.length} Orders`,
        amount: reportTotals(rows).totalVal,
        balance: reportTotals(rows).openVal,
      },
    });
      },
    });

  // =========================================================================
  // VIEW MODE: LIST (Transactions Table View - Royal Purple CRM Theme)
  // =========================================================================
  return (
    <div className="space-y-5 pb-16 font-sans">
      {/* 1. TOP HEADER CARD (CRM BRAND THEME) */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-[220px] flex-1">
          <div className="w-8 h-8 rounded-lg bg-[#33077C]/10 text-[#33077C] flex items-center justify-center font-bold shrink-0">
            <ShoppingBag className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight">
                Sales Order
              </h1>
              <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-purple-50 text-[#33077C] border border-purple-200">
                {totalApiRecords > 0 ? totalApiRecords : saleOrders.length}{" "}
                total
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-500 font-medium mt-1">
              Track confirmed customer sale orders, due dates, advance payments,
              and convert to sale invoices.
            </p>
          </div>
        </div>

        {/* Top Right Actions */}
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
            Add Sale Order
          </Button>
        </div>
      </div>

      {/* 2. SUMMARY KPI CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Total Sale Orders */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4.5 sm:p-5 shadow-xs flex items-center justify-between">
          <div>
            <div className="text-[11px] sm:text-xs font-bold text-slate-500 uppercase tracking-wider">
              Total Sale Orders
            </div>
            <div className="text-xl sm:text-2xl font-black text-slate-900 mt-1">
              ₹
              {cardMetrics.totalVal.toLocaleString("en-IN", {
                minimumFractionDigits: 2,
              })}
            </div>
            <div className="text-[11px] text-slate-400 font-medium mt-0.5">
              {cardMetrics.totalCount} orders recorded
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-purple-50 text-[#33077C] flex items-center justify-center font-bold shrink-0">
            <ShoppingBag className="w-5 h-5" />
          </div>
        </div>

        {/* Card 2: Open Orders */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4.5 sm:p-5 shadow-xs flex items-center justify-between">
          <div>
            <div className="text-[11px] sm:text-xs font-bold text-amber-600 uppercase tracking-wider">
              Open / Pending Orders
            </div>
            <div className="text-xl sm:text-2xl font-black text-amber-600 mt-1">
              ₹
              {cardMetrics.openVal.toLocaleString("en-IN", {
                minimumFractionDigits: 2,
              })}
            </div>
            <div className="text-[11px] text-slate-400 font-medium mt-0.5">
              {cardMetrics.openCount} orders in progress
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center font-bold shrink-0">
            <Clock className="w-5 h-5" />
          </div>
        </div>

        {/* Card 3: Converted to Invoice */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4.5 sm:p-5 shadow-xs flex items-center justify-between">
          <div>
            <div className="text-[11px] sm:text-xs font-bold text-emerald-600 uppercase tracking-wider">
              Converted / Invoiced
            </div>
            <div className="text-xl sm:text-2xl font-black text-emerald-600 mt-1">
              ₹
              {cardMetrics.convertedVal.toLocaleString("en-IN", {
                minimumFractionDigits: 2,
              })}
            </div>
            <div className="text-[11px] text-slate-400 font-medium mt-0.5">
              {cardMetrics.convertedCount} orders fulfilled
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>

        {/* Card 4: Cancelled Orders */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4.5 sm:p-5 shadow-xs flex items-center justify-between">
          <div>
            <div className="text-[11px] sm:text-xs font-bold text-slate-500 uppercase tracking-wider">
              Cancelled Orders
            </div>
            <div className="text-xl sm:text-2xl font-black text-slate-900 mt-1">
              {cardMetrics.cancelledCount}
            </div>
            <div className="text-[11px] text-slate-400 font-medium mt-0.5">
              Voided orders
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
        placeholder="Search by customer name, order no, phone..."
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
            isFetchingOrdersRef.current = false;
            fetchSaleOrders();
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
          isFetchingOrdersRef.current = false;
          fetchSaleOrders({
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
              Total Orders :{" "}
              <span className="text-[#33077C] font-bold">
                {totalApiRecords || filteredOrders.length}
              </span>
            </span>
          </div>
        }
      />

      {/* 4. TRANSACTIONS TABLE (PURPLE THEME WITH FILTER COLUMNS) */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        {isApiLoading ? (
          <div className="py-20 flex flex-col items-center justify-center gap-3 text-slate-500">
            <Loader2 className="w-8 h-8 animate-spin text-[#33077C]" />
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Loading live sales orders...
            </span>
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="py-20 px-4 flex flex-col items-center justify-center text-center space-y-4">
            <div className="w-20 h-20 rounded-3xl bg-purple-50/80 border border-purple-100 flex items-center justify-center text-[#33077C] shadow-xs">
              <ShoppingBag className="w-10 h-10 stroke-[1.5]" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-800">
                No Orders to show
              </h3>
              <p className="text-xs sm:text-sm text-slate-400 font-medium mt-0.5">
                You haven't recorded any customer sale orders matching current
                filters.
              </p>
            </div>
            <button
              type="button"
              onClick={handleOpenCreateForm}
              className="h-10 px-6 rounded-xl bg-[#33077C] hover:bg-[#4309A2] text-white text-xs sm:text-sm font-bold shadow-md shadow-[#33077C]/20 hover:shadow-lg transition-all active:scale-[0.98] cursor-pointer flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>Add Sale Order</span>
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-[13px] border-collapse min-w-[850px]">
              {/* Royal Purple Header with Standard Icons */}
              <CommonTableHead
                columns={[
                  {
                    label: "SALE ORDER ID",
                    align: "center",
                    minWidth: "140px",
                  },
                  {
                    label: "SALE ORDER NO.",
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
                  { label: "TOTAL AMOUNT", align: "right", minWidth: "120px" },
                  { label: "BALANCE", align: "right", minWidth: "120px" },
                  { label: "TYPE", align: "left", minWidth: "100px" },
                  { label: "STATUS", align: "center", minWidth: "110px" },
                  { label: "ACTION", align: "center", minWidth: "190px" },
                ]}
              />

              {/* Table Rows */}
              <tbody className="divide-y divide-slate-200 text-slate-800 font-sans">
                {paginatedOrders.length === 0 ? (
                  <tr>
                    <td
                      colSpan={10}
                      className="py-12 text-center text-slate-400"
                    >
                      <div className="flex flex-col items-center justify-center gap-2">
                        <ShoppingBag className="w-10 h-10 text-slate-300" />
                        <p className="text-sm font-medium">
                          No sale orders found.
                        </p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  paginatedOrders.map((item) => {
                    const orderStages = getOrderStages(item);
                    const isConvertOpen = activeConvertDropdownId === item.id;
                    const isActionOpen = activeDropdownId === item.id;
                    const createdDt = formatDateTime(item.createdAt);
                    const convertedAt = resolveDocumentConvertedAt("Order", item as any);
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
                        {/* 1. NO. */}
                        <td className="py-3.5 px-3 font-bold text-slate-800 text-center border-r border-slate-200 whitespace-nowrap align-middle">
                          <div className="flex flex-col items-center justify-center gap-1">
                            <span>
                              {item.orderNo || item.referenceNo || "—"}
                            </span>
                            <DocumentLineageBadges
                              docRef={item.orderNo}
                              currentType="Order"
                              sourceDocNo={item.referenceNo}
                              targetDocNo={resolveConvertedTarget(item)?.no}
                              targetDocType={resolveConvertedTarget(item)?.type}
                              className="justify-center"
                            />
                          </div>
                        </td>

                        {/* 1b. Sale Order No. (manual number) */}
                        <td className="py-3.5 px-3 font-semibold text-slate-700 text-center border-r border-slate-200 whitespace-nowrap align-middle">
                          {item.salesOrderManualNo || "—"}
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
                              <span className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded-md bg-slate-100 text-slate-800 text-[11px] font-semibold font-mono tracking-tight"><Phone className="w-3 h-3 text-[#33077C] shrink-0" />{item.customerPhone}</span>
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

                        {/* 6. CONVERTED DATE & TIME */}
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
                          {item.amount.toLocaleString("en-IN", {
                            minimumFractionDigits: 2,
                          })}
                        </td>

                        {/* 6. BALANCE */}
                        <td className="py-3.5 px-3 text-right font-semibold text-slate-700 border-r border-slate-200 whitespace-nowrap align-middle">
                          ₹{" "}
                          {item.balance.toLocaleString("en-IN", {
                            minimumFractionDigits: 2,
                          })}
                        </td>

                        {/* 7. TYPE */}
                        <td className="py-3.5 px-3 font-medium text-slate-700 border-r border-slate-200 whitespace-nowrap align-middle">
                          Sale Order
                        </td>

                        {/* 8. STATUS */}
                        <td className="py-3.5 px-3 border-r border-slate-200 whitespace-nowrap text-center align-middle">
                          <div className="flex items-center justify-center">
                            {orderStages.isFullyConverted ||
                            item.status === "Converted" ? (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                                Converted
                              </span>
                            ) : item.status === "Completed" ? (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold bg-teal-50 text-teal-700 border border-teal-200">
                                <span className="w-1.5 h-1.5 rounded-full bg-teal-500" />
                                Completed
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

                        {/* 9. ACTION */}
                        <td className="py-3.5 px-4 text-center whitespace-nowrap min-w-[190px] w-48 align-middle">
                          <div className="flex items-center justify-center gap-1.5">
                            {/* Convert ⌄ Dropdown Button slot with fixed width */}
                            <div className="w-[104px] shrink-0 flex items-center justify-center">
                              {orderStages.isFullyConverted ||
                              orderStages.availableCount === 0 ? (
                                <button
                                  type="button"
                                  disabled
                                  aria-disabled="true"
                                  onClick={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                  }}
                                  title={`Sale Order has been converted (${item.convertedToInvoiceNo || "Converted"})`}
                                  className="text-xs sm:text-[13px] font-semibold text-emerald-700 bg-emerald-50/90 border border-emerald-200/90 px-2 py-1 rounded cursor-not-allowed select-none flex items-center justify-center gap-1 opacity-80"
                                >
                                  <Check className="w-3 h-3 text-emerald-600 stroke-[2.5]" />
                                  <span>Converted</span>
                                </button>
                              ) : (
                                <div className="relative inline-block text-left order-convert-dropdown-container">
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
                                    className="order-convert-btn text-xs sm:text-[13px] font-semibold text-[#2563EB] hover:text-[#1D4ED8] bg-transparent hover:bg-blue-50/60 flex items-center justify-center gap-1 px-1.5 py-1 rounded transition-colors cursor-pointer select-none"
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
                                      className="order-convert-dropdown-menu min-w-[260px] w-max bg-white rounded-xl shadow-2xl border border-slate-200/90 py-1.5 animate-in fade-in zoom-in-95 duration-100 text-left font-sans"
                                      onClick={(e) => e.stopPropagation()}
                                    >
                                      {!orderStages.isChallanConverted && (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setActiveConvertDropdownId(null);
                                            setConvertDropdownPos(null);
                                            handleConvertExistingToChallan(
                                              item,
                                            );
                                          }}
                                          className="w-full text-left px-3 py-2 text-[13px] font-bold text-slate-700 hover:bg-purple-50 hover:text-[#33077C] transition-colors cursor-pointer flex items-center gap-3"
                                        >
                                          <ActionIconBadge variant="challan" />
                                          <span>
                                            Convert to Delivery Challan
                                          </span>
                                        </button>
                                      )}
                                      {!orderStages.isInvoiceConverted && (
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
                              getShareData={() => formatSaleOrderShare(item)}
                              title="Share Sale Order"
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
                                  onClick: () => handleDuplicateOrder(item),
                                },

                                {
                                  label: "Print Order",
                                  variant: "print",
                                  onClick: () => handlePrintOrder(item),
                                },
                                {
                                  label: "Download Order",
                                  variant: "download",
                                  onClick: () => handleDownloadSaleOrder(item),
                                },
                                {
                                  label: "Mark as Cancelled",
                                  variant: "cancel",
                                  hidden: item.status !== "Open",
                                  onClick: () => handleCancelOrder(item),
                                },
                                {
                                  label: "Delete",
                                  variant: "delete",
                                  onClick: () => handleOpenDeleteModal(item),
                                },
                              ]}
                            />
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* 5. Pagination */}
      {filteredOrders.length > 0 && (
        <Pagination
          total={totalApiRecords || filteredOrders.length}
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

      {/* 6. Preview / Print Modal */}
      {previewOrder && (
        <Modal
          isOpen={!!previewOrder}
          onClose={() => setPreviewOrder(null)}
          title={`Sale Order - ${previewOrder.orderNo}`}
          subtitle={`Order for ${previewOrder.partyName} placed on ${isoToDdmmyyyy(previewOrder.orderDate)}`}
          maxWidth="3xl"
          headerGradient={true}
          showBackIcon={true}
          hideCloseButton={true}
        >
          <div className="p-6 sm:p-8 space-y-6 bg-white text-slate-800 font-sans">
            <div className="flex justify-between items-start border-b border-slate-200 pb-6">
              {(() => {
                const previewProfile = resolveRecordFirmDocument(
                  previewOrder,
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
                  SALE ORDER
                </span>
                <p className="text-sm font-bold text-slate-900">
                  {previewOrder.orderNo}
                </p>
                {previewOrder.salesOrderManualNo && (
                  <p className="text-xs font-semibold text-slate-600">
                    Order No: {previewOrder.salesOrderManualNo}
                  </p>
                )}
                <p className="text-xs text-slate-500">
                  Order Date: {isoToDdmmyyyy(previewOrder.orderDate)}
                </p>
                <p className="text-xs text-slate-500">
                  Delivery Due: {isoToDdmmyyyy(previewOrder.dueDate)}
                </p>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <p className="text-[11px] font-bold text-slate-400 uppercase">
                  Customer Details:
                </p>
                <p className="text-sm font-bold text-slate-900 mt-0.5">
                  {previewOrder.partyName}
                </p>
                {previewOrder.customerCompany && (
                  <p>{previewOrder.customerCompany}</p>
                )}
                {previewOrder.customerPhone && (
                  <p>Phone: {previewOrder.customerPhone}</p>
                )}
                {previewOrder.billingAddress && (
                  <p>{previewOrder.billingAddress}</p>
                )}
              </div>
              <div>
                <p className="text-[11px] font-bold text-slate-400 uppercase">
                  Order Details:
                </p>
                <p className="mt-0.5">
                  <strong className="text-slate-700">Ref No:</strong>{" "}
                  {previewOrder.referenceNo || "-"}
                </p>
                <p>
                  <strong className="text-slate-700">Payment Type:</strong>{" "}
                  {previewOrder.paymentType || "Credit"}
                </p>
                <p>
                  <strong className="text-slate-700">State of Supply:</strong>{" "}
                  {previewOrder.stateOfSupply || "Tamil Nadu"}
                </p>
                <p>
                  <strong className="text-slate-700">Status:</strong>{" "}
                  {previewOrder.status}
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
                    <th className="p-2.5 text-center text-white">Qty</th>
                    <th className="p-2.5 text-right text-white">Unit Price</th>
                    <th className="p-2.5 text-right text-white">Discount (₹)</th>
                    <th className="p-2.5 text-right text-white">GST (₹)</th>
                    <th className="p-2.5 text-right text-white">Total (₹)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {previewOrder.items.map((it, i) => (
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
                              previewOrder.withGst !== false
                                ? it.taxPercent || 0
                                : 0,
                            taxAmount:
                              previewOrder.withGst !== false
                                ? (it as any).apiTaxAmount
                                : 0,
                          },
                          previewOrder.withGst !== false &&
                            Number(previewOrder.taxAmount || 0) > 0,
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

            <div className="flex justify-end pt-2">
              <div className="w-full sm:w-64 space-y-1.5 text-xs text-slate-600">
                <div className="flex justify-between">
                  <span>Subtotal:</span>
                  <span className="font-semibold text-slate-800">
                    ₹
                    {previewOrder.subtotal.toLocaleString("en-IN", {
                      minimumFractionDigits: 2,
                    })}
                  </span>
                </div>
                {Number(previewOrder.discount) > 0 && (
                  <div className="flex justify-between">
                    <span>Discount:</span>
                    <span className="font-semibold text-emerald-600">
                      -₹
                      {Number(previewOrder.discount).toLocaleString("en-IN", {
                        minimumFractionDigits: 2,
                      })}
                    </span>
                  </div>
                )}
                {previewOrder.taxAmount !== undefined &&
                  previewOrder.taxAmount > 0 && (
                    <div className="flex justify-between">
                      <span>GST Tax:</span>
                      <span className="font-semibold text-slate-800">
                        ₹
                        {previewOrder.taxAmount.toLocaleString("en-IN", {
                          minimumFractionDigits: 2,
                        })}
                      </span>
                    </div>
                  )}
                {previewOrder.roundOff !== undefined && (
                  <div className="flex justify-between">
                    <span>Round Off:</span>
                    <span className="font-semibold text-slate-800">
                      ₹{previewOrder.roundOff.toFixed(2)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between text-sm font-black text-[#33077C] pt-2 border-t border-slate-200">
                  <span>Grand Total:</span>
                  <span>
                    ₹
                    {previewOrder.amount.toLocaleString("en-IN", {
                      minimumFractionDigits: 2,
                    })}
                  </span>
                </div>
              </div>
            </div>

            {previewOrder.terms && (
              <div className="p-3 bg-slate-50 rounded-lg text-[11px] text-slate-500 whitespace-pre-line border border-slate-100">
                <span className="font-bold text-slate-700">
                  Terms &amp; Conditions:
                </span>
                <br />
                {previewOrder.terms}
              </div>
            )}

            <div className="pt-4 flex flex-col-reverse sm:flex-row sm:flex-wrap justify-end items-stretch sm:items-center gap-2.5 sm:gap-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setPreviewOrder(null)}
                className="h-10 px-4 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 whitespace-nowrap justify-center"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => handlePrintOrder(previewOrder)}
                className="h-10 px-4 rounded-xl border border-slate-200 hover:border-slate-300 text-slate-700 bg-white hover:bg-slate-50 text-xs font-bold flex items-center gap-2 shadow-2xs cursor-pointer whitespace-nowrap justify-center"
              >
                <Printer className="w-4 h-4 text-slate-600" />
                <span>Print Order</span>
              </button>
              <button
                type="button"
                disabled={isDownloadingPdf}
                onClick={() => handleDownloadSaleOrder(previewOrder)}
                className="h-10 px-5 rounded-xl bg-[#33077C] hover:bg-[#4309A2] text-white text-xs font-bold flex items-center gap-2 shadow-md cursor-pointer whitespace-nowrap justify-center"
              >
                <Download className="w-4 h-4" />
                <span>Download Order</span>
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* 7. Sale Order History / Audit Trail Modal */}
      {historyOrder && (
        <Modal
          isOpen={Boolean(historyOrder)}
          onClose={() => setHistoryOrder(null)}
          title={`Order History - ${historyOrder.orderNo}`}
          maxWidth="md"
          subtitle="Complete lifecycle progression and timeline audit log"
          headerGradient={true}
          showBackIcon={true}
          hideCloseButton={true}
          onBack={() => setHistoryOrder(null)}
        >
          <HistoryTimelineView
            eyebrow="Order No"
            title={historyOrder.orderNo}
            subtitle={historyOrder.partyName}
            amount={{
              label: "Total Amount",
              value: `₹${Number(historyOrder.amount || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}`,
            }}
            badges={[
              {
                label: historyOrder.status,
                tone:
                  historyOrder.status === "Converted"
                    ? "success"
                    : historyOrder.status === "Cancelled"
                      ? "danger"
                      : "warning",
              },
            ]}
            facts={[
              {
                label: "Order Date",
                value: isoToDdmmyyyy(historyOrder.orderDate),
              },
              { label: "Due Date", value: isoToDdmmyyyy(historyOrder.dueDate) },
              {
                label: "Items",
                value: String(historyOrder.items?.length || 0),
              },
              { label: "Payment Type", value: historyOrder.paymentType },
              {
                label: "Advance",
                value: `₹${Number((historyOrder as any).advanceAmount || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}`,
              },
              {
                label: "Linked Invoice",
                value: historyOrder.convertedToInvoiceNo,
              },
            ]}
            events={[
              {
                title: "Sale Order Booked",
                at: historyOrder.createdAt || historyOrder.orderDate,
                tone: "primary",
                description: `Order booked for ${historyOrder.partyName}.`,
                details: [
                  {
                    label: "Order Date",
                    value: isoToDdmmyyyy(historyOrder.orderDate),
                  },
                  {
                    label: "Due Date",
                    value: isoToDdmmyyyy(historyOrder.dueDate),
                  },
                ],
              },
              {
                title:
                  historyOrder.status === "Converted"
                    ? "Converted to Sale Invoice"
                    : `Order Status: ${historyOrder.status}`,
                at:
                  historyOrder.status === "Open"
                    ? undefined
                    : historyOrder.updatedAt,
                tone:
                  historyOrder.status === "Converted"
                    ? "success"
                    : historyOrder.status === "Cancelled"
                      ? "danger"
                      : "warning",
                description: historyOrder.convertedToInvoiceNo
                  ? `Linked Invoice: ${historyOrder.convertedToInvoiceNo}`
                  : "Awaiting fulfillment / shipment.",
              },
            ]}
            recordId={historyOrder.id}
            updatedAt={historyOrder.updatedAt}
            onClose={() => setHistoryOrder(null)}
          />
        </Modal>
      )}

      {/* Conversion blocked: not enough batch stock */}
      {stockConvertIssue && (
        <Modal
          isOpen={!!stockConvertIssue}
          onClose={() => setStockConvertIssue(null)}
          title={stockConvertIssue.title}
          maxWidth="lg"
        >
          <div className="p-6 space-y-3 text-xs font-sans">
            <p className="text-slate-600">
              There is not enough stock in the selected batch to convert. Please
              reduce the quantity on the sale order or choose another batch,
              then try again.
            </p>
            <ul className="space-y-1.5 max-h-64 overflow-y-auto">
              {stockConvertIssue.lines.map((l, i) => (
                <li key={i} className="text-rose-600 font-semibold">
                  {l}
                </li>
              ))}
            </ul>
            <div className="flex justify-end pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setStockConvertIssue(null)}
                className="px-4 py-2 rounded-xl bg-[#33077C] text-white font-bold hover:bg-[#4309A2]"
              >
                Close
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* 8. Bulk Convert To Sale Modal (Select orders to attach) */}
      <BulkAttachToSaleModal
        isOpen={isBulkConvertModalOpen}
        onClose={() => setIsBulkConvertModalOpen(false)}
        docKind="Order"
        initialDocs={saleOrders}
        fetchDocuments={fetchBulkAttachOrders}
        onAttach={handleAttachOrdersToSale}
      />

      {/* Delete Confirmation Modal */}
      <DeleteConfirmationModal
        variant="centered"
        isOpen={isDeleteModalOpen}
        onClose={() => {
          if (!isDeletingOrder) {
            setIsDeleteModalOpen(false);
            setDeleteTargetOrder(null);
            setDeleteOrderError(null);
          }
        }}
        onConfirm={handleConfirmDeleteOrder}
        entityName="Sale Order"
        recordName={deleteTargetOrder?.orderNo}
        isLoading={isDeletingOrder}
        error={deleteOrderError}
      />
    </div>
  );
};

export default SaleOrderView;
