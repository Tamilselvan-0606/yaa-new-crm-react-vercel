import { AddTransactionModal } from "../utils/AddTransactionModal";
import { fetchAllReportRows, runReport } from "../../../utils/reportData";
import { alphabetsOnly, lettersOnly } from "../../../utils/fieldValidators";
import { nameFromGstin, streetAddressFromGstin } from "../../../api/commerce/gstinApi";
import { PhoneField } from "../../../components/common/PhoneField";
import {
  LocationFields,
  LocationMeta,
} from "../../../components/common/LocationFields";
import { CommonTableHead } from "../../../components/common/CommonTableHead";
import React, {
  useState,
  useMemo,
  useEffect,
  useRef,
  useCallback,
} from "react";
import { useNavigate } from "react-router-dom";
import { Controller, useForm } from "react-hook-form";
import {
  UsersRound,
  Plus,
  Search,
  Filter,
  Pencil,
  Trash2,
  Phone,
  Mail,
  Building2,
  IndianRupee,
  MapPin,
  CheckCircle2,
  XCircle,
  User,
  MoreVertical,
  Ban,
  Check,
  X,
  Clock,
  Sparkles,
  AlertCircle,
  ShoppingCart,
  RotateCcw,
  CreditCard,
  FileText,
  History,
  ShieldAlert,
  ArrowLeft,
  ArrowRight,
  ExternalLink,
  ChevronRight,
  UserCheck,
  FileSpreadsheet,
  ShoppingBag,
  Truck,
  RefreshCw,
  Loader2,
  Printer,
  Upload,
  Download,
  FileUp,
  Calendar,
} from "lucide-react";
import {
  SalesCustomer,
  CustomerStatus,
  CustomerType,
  SaleQuotation,
  SaleTransaction,
  SalesReturn,
} from "../../../store/useSalesManagementStore";
import {
  quotationApi,
  mapApiQuotationToSaleQuotation,
} from "../../../api/commerce/quotationApi";
import {
  commerceProformaApi,
  mapApiProformaToSaleProforma,
} from "../../../api/commerce/proformaApi";
import {
  commerceSaleOrderApi,
  mapApiSaleOrderToSaleOrderRecord,
} from "../../../api/commerce/saleOrderApi";
import {
  commerceDeliveryChallanApi,
  mapApiDeliveryChallanToRecord,
} from "../../../api/commerce/deliveryChallanApi";
import {
  commerceInvoiceApi,
  mapApiInvoiceToSaleTransaction,
  UUID_REGEX,
} from "../../../api/commerce/invoiceApi";
import {
  commerceSalesReturnApi,
  mapApiSalesReturnToSalesReturn,
} from "../../../api/commerce/salesReturnApi";
import { Badge } from "../../../components/common/Badge";
import { Button } from "../../../components/common/Button";
import { Modal } from "../../../components/common/Modal";
import { DeleteConfirmationModal } from "../../../components/common/DeleteConfirmationModal";
import { Pagination } from "../../../components/common/Pagination";
import { SearchBar } from "../../../components/common/SearchBar";
import { FilterDropdown } from "../../../components/common/FilterDropdown";
import { exportTableToExcel } from "../../../utils/excelExport";
import { printTableReport } from "../../../utils/printUtils";
import { toast } from "../../../utils/toast";
import { SaleActionDropdown } from "../utils/SaleActionDropdown";
import { useStatusConfirm } from "../utils/useStatusConfirm";
import {
  customerApi,
  CustomerLedgerData,
  CreateCustomerPayload,
  CustomerBulkUploadResult,
  CustomerListSummary,
  mapApiCustomerToSalesCustomer,
  mapSalesCustomerToPayload,
} from "../../../api/commerce/customerApi";
import {
  salesRepresentativeApi,
  ApiSalesRepresentative,
} from "../../../api/commerce/salesRepresentativeApi";
import { SalesRepSearchableSelect } from "./SalesRepSearchableSelect";
import { CustomerSearchableSelect } from "../../../components/common/paginated-select/CustomerSearchableSelect";
import {
  collectionApi,
  CustomerTimelineEvent,
} from "../../../api/commerce/collectionApi";
import {
  normalizeIndianPhoneTo10Digits,
  isValidIndianPhone,
  normalizePhoneForSave,
  isValidIntlPhone,
} from "../../../utils/validation";
import {
  checkRequiredText,
  checkPhone,
  checkEmail,
  checkPincode,
  checkGstin,
  checkPan,
  checkMoney,
  checkRecordId,
  checkRequiredDate,
  isValidEmail,
  useSubmitGuard,
  useFieldErrors,
  useRevalidateAfterSubmit,
  extractApiFieldErrors,
  getApiErrorMessage,
} from "../../../utils/formValidation";
import { FormError } from "../../../components/common/FormError";
import { store } from "../../../store/store";
import { baseApi } from "../../../api/baseApi";
import {
  FormLabel,
  FORM_INPUT_CLS,
  FORM_INPUT_ERROR_CLS,
  FORM_SELECT_CLS,
  FORM_TEXTAREA_CLS,
  GstinField,
  useGstinCheck,
} from "../utils/formUtils";

import { formatDate } from "../utils/dateUtils";
import { evictApiCache } from "../../../api/queryCache";
import { DateInput } from "../../../components/common/DateInput";

export const CustomerView: React.FC = () => {
  const navigate = useNavigate();

  // Live Commerce API State
  const [liveCustomers, setLiveCustomers] = useState<SalesCustomer[]>([]);
  const [isApiLoading, setIsApiLoading] = useState(false);
  const [isApiConnected, setIsApiConnected] = useState<boolean | null>(null);
  const [apiErrorMessage, setApiErrorMessage] = useState<string | null>(null);
  const [totalApiRecords, setTotalApiRecords] = useState<number | null>(null);
  const [apiSummary, setApiSummary] = useState<CustomerListSummary | null>(
    null,
  );
  const [totalApiPages, setTotalApiPages] = useState<number | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Bulk Upload State (Commerce POST /customers/bulk-upload)
  const [isBulkUploadModalOpen, setIsBulkUploadModalOpen] = useState(false);
  const [bulkFile, setBulkFile] = useState<File | null>(null);
  // Bulk-upload validation is submit-first: row errors are revealed only after the user clicks Upload.
  const [bulkSubmitAttempted, setBulkSubmitAttempted] = useState(false);
  const [bulkFileError, setBulkFileError] = useState<string | null>(null);
  const [bulkParsedCustomers, setBulkParsedCustomers] = useState<
    Array<{
      rowNumber: number;
      customerCode: string;
      fullName: string;
      mobileNumber: string;
      alternateMobile: string;
      email: string;
      dateOfBirth: string;
      gender: string;
      occupation: string;
      status: string;
      isValid: boolean;
      errors: string[];
    }>
  >([]);
  const [isProcessingBulkUpload, setIsProcessingBulkUpload] = useState(false);
  const [bulkUploadResult, setBulkUploadResult] =
    useState<CustomerBulkUploadResult | null>(null);
  const bulkFileInputRef = useRef<HTMLInputElement | null>(null);

  // Live Sales Representatives API State
  const [liveSalesReps, setLiveSalesReps] = useState<ApiSalesRepresentative[]>(
    [],
  );
  const [isSalesRepsLoading, setIsSalesRepsLoading] = useState(false);

  // Available sales representatives (API list only)
  const availableSalesReps = liveSalesReps;

  // Customer Ledger & Financials Cache by customerId (prevents repeated calls on tab switching)
  const ledgerCacheRef = useRef<Record<string, CustomerLedgerData>>({});
  const [customerLedgerMap, setCustomerLedgerMap] = useState<
    Record<string, CustomerLedgerData>
  >({});
  const [isLoadingLedger, setIsLoadingLedger] = useState(false);

  // Customer documents for the detail dialog (Commerce API only, loaded on open)
  const [detailDocs, setDetailDocs] = useState<{
    customerId: string;
    quotations: SaleQuotation[];
    proformas: any[];
    orders: any[];
    challans: any[];
    sales: SaleTransaction[];
    returns: SalesReturn[];
    timeline: CustomerTimelineEvent[];
  } | null>(null);
  const [isLoadingDetailDocs, setIsLoadingDetailDocs] = useState(false);
  const detailDocsReqRef = useRef(0);

  // Fetch lock refs to guarantee single execution (no double-fetches)
  const isFetchingRef = useRef(false);
  const lastFetchKeyRef = useRef<string | null>(null);
  const isFetchingRepsRef = useRef(false);
  const hasLoadedRepsRef = useRef(false);
  const customerAssignmentsCacheRef = useRef<Map<string, any> | null>(null);

  // Load sales representatives from Commerce API with deduplication guards
  const loadSalesReps = useCallback(async (forceRefresh = false) => {
    if (isFetchingRepsRef.current) return;
    if (!forceRefresh && hasLoadedRepsRef.current) return;

    isFetchingRepsRef.current = true;
    setIsSalesRepsLoading(true);
    try {
      const res = await salesRepresentativeApi.getList({
        limit: 200,
      });
      if (res && res.success && Array.isArray(res.data)) {
        hasLoadedRepsRef.current = true;
        setLiveSalesReps(res.data);
      }
    } catch (err: any) {
      console.warn(
        "Failed to fetch sales representatives for customer view:",
        err?.message || err,
      );
    } finally {
      isFetchingRepsRef.current = false;
      setIsSalesRepsLoading(false);
    }
  }, []);

  // Sales representatives loaded on demand when opening Change Rep modal

  // Search & Filter State
  const [pendingSearch, setPendingSearch] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [pendingStatus, setPendingStatus] = useState("All");
  const [appliedStatus, setAppliedStatus] = useState("All");
  const [pendingType, setPendingType] = useState("All");
  const [appliedType, setAppliedType] = useState("All");
  const [pendingOutstanding, setPendingOutstanding] = useState("All");
  const [appliedOutstanding, setAppliedOutstanding] = useState("All");

  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);

  // 3-Dots Action dropdown
  const [activeDropdownId, setActiveDropdownId] = useState<string | null>(null);
  const [dropdownPos, setDropdownPos] = useState<{
    top?: number;
    bottom?: number;
    right: number;
  } | null>(null);

  // Modals
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [isPartyAddTxnOpen, setIsPartyAddTxnOpen] = useState(false);
  const [reopenDetailAfterEdit, setReopenDetailAfterEdit] = useState(false);
  const [isDuplicateModalOpen, setIsDuplicateModalOpen] = useState(false);
  const [duplicateMatches, setDuplicateMatches] = useState<SalesCustomer[]>([]);
  const [pendingSavePayload, setPendingSavePayload] =
    useState<SalesCustomer | null>(null);
  const [deleteTargetCustomer, setDeleteTargetCustomer] =
    useState<SalesCustomer | null>(null);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isDeletingCustomer, setIsDeletingCustomer] = useState(false);
  const [deleteCustomerError, setDeleteCustomerError] = useState<string | null>(
    null,
  );

  const [selectedCustomer, setSelectedCustomer] =
    useState<SalesCustomer | null>(null);
  const [editingCustomer, setEditingCustomer] = useState<SalesCustomer | null>(
    null,
  );
  const [activeDetailTab, setActiveDetailTab] = useState<
    | "overview"
    | "quotations"
    | "proformas"
    | "orders"
    | "challans"
    | "sales"
    | "payments"
    | "returns"
    | "outstanding"
    | "collections"
    | "activity"
  >("overview");

  // Customer Sales Rep Assignment Modal State
  const [isChangeRepModalOpen, setIsChangeRepModalOpen] = useState(false);
  const [changeRepTargetCustomer, setChangeRepTargetCustomer] =
    useState<SalesCustomer | null>(null);
  const [selectedRepIdForCustomer, setSelectedRepIdForCustomer] = useState("");
  const [selectedRepNameForCustomer, setSelectedRepNameForCustomer] = useState("");
  const [isAssignSubmitting, setIsAssignSubmitting] = useState(false);
  const [repAssignmentType, setRepAssignmentType] = useState<
    "Primary" | "Temporary"
  >("Primary");
  const [repEffectiveFrom, setRepEffectiveFrom] = useState(
    new Date().toISOString().split("T")[0],
  );
  const [repAssignmentNotes, setRepAssignmentNotes] = useState("");

  const handleOpenChangeRepModal = (customer: SalesCustomer) => {
    if (!hasLoadedRepsRef.current) {
      loadSalesReps();
    }
    setChangeRepTargetCustomer(customer);
    setSelectedRepIdForCustomer(customer.salesRepresentativeId || "");
    setSelectedRepNameForCustomer(customer.salesRepresentativeName || "");
    setRepAssignmentType(customer.salesRepresentativeType || "Primary");
    setRepEffectiveFrom(
      customer.assignedDate || new Date().toISOString().split("T")[0],
    );
    setRepAssignmentNotes(customer.assignmentNotes || "");
    repAssignFE.reset();
    setIsChangeRepModalOpen(true);
  };

  const repAssignFE = useFieldErrors();
  const repAssignGuard = useSubmitGuard();
  const customerSaveGuard = useSubmitGuard();
  const customerStatusGuard = useSubmitGuard();
  const { requestStatusChange, statusConfirmModal } = useStatusConfirm();
  const customerDeleteGuard = useSubmitGuard();
  const bulkUploadGuard = useSubmitGuard();

  const validateRepAssignment = (): Record<string, string> => {
    const out: Record<string, string> = {};
    if (!changeRepTargetCustomer?.id) {
      out.customer = "Please select a customer before assigning.";
    }
    const repErr = !selectedRepIdForCustomer
      ? "Please select a sales representative before assigning."
      : checkRecordId(selectedRepIdForCustomer, "sales representative");
    if (repErr) out.rep = repErr;
    const dateErr = checkRequiredDate(repEffectiveFrom, "effective date");
    if (dateErr) out.effectiveFrom = dateErr;
    if (repAssignmentType !== "Primary" && repAssignmentType !== "Temporary") {
      out.type = "Please choose the assignment type.";
    }
    return out;
  };

  useRevalidateAfterSubmit(repAssignFE, validateRepAssignment, [
    changeRepTargetCustomer,
    selectedRepIdForCustomer,
    repEffectiveFrom,
    repAssignmentType,
  ]);
  useEffect(() => {
    repAssignFE.reset();
  }, [isChangeRepModalOpen, repAssignFE.reset]);

  const handleSaveCustomerRepAssignment = () =>
    repAssignGuard.runOnce(async () => {
      if (!repAssignFE.validateAll(validateRepAssignment())) {
        return;
      }
      if (!changeRepTargetCustomer) return;

      // 1. Send assignment to Commerce POST /commerce/collections/assign-customer
      setIsAssignSubmitting(true);
      let assignRes: Awaited<ReturnType<typeof collectionApi.assignCustomer>> | null = null;
      try {
        assignRes = await collectionApi.assignCustomer({
          customerId: changeRepTargetCustomer.id,
          salesRepresentativeId: selectedRepIdForCustomer,
          assignmentType: repAssignmentType,
          effectiveFrom: repEffectiveFrom,
          notes: repAssignmentNotes,
        });
        customerAssignmentsCacheRef.current = null;
      } catch (apiErr: any) {
        toast.error(
          getApiErrorMessage(
            apiErr,
            "We could not assign the sales representative. Please try again.",
          ),
        );
        return;
      } finally {
        setIsAssignSubmitting(false);
      }

      const rep = availableSalesReps.find(
        (r) => r.id === selectedRepIdForCustomer,
      );
      const repName =
        assignRes?.data?.salesRepresentativeName ||
        selectedRepNameForCustomer ||
        rep?.name ||
        "Unassigned";
      const cascadedCount =
        assignRes?.data?.cascadedInvoiceCount ?? assignRes?.data?.invoicesUpdated;

      // 2. Update liveCustomers state in CustomerView
      setLiveCustomers((prev) =>
        prev.map((c) =>
          c.id === changeRepTargetCustomer.id
            ? {
                ...c,
                salesRepresentativeId: selectedRepIdForCustomer,
                salesRepresentativeName: repName,
                salesRepresentativeType: repAssignmentType,
                assignedDate: repEffectiveFrom,
                assignmentNotes: repAssignmentNotes,
              }
            : c,
        ),
      );

      // 4. Update selectedCustomer if open
      if (
        selectedCustomer &&
        selectedCustomer.id === changeRepTargetCustomer.id
      ) {
        setSelectedCustomer({
          ...selectedCustomer,
          salesRepresentativeId: selectedRepIdForCustomer,
          salesRepresentativeName: repName,
          salesRepresentativeType: repAssignmentType,
          assignedDate: repEffectiveFrom,
          assignmentNotes: repAssignmentNotes,
        });
      }

      toast.success(`Assigned ${repName} to ${changeRepTargetCustomer.name}!`, {
        description:
          cascadedCount !== undefined
            ? `${repAssignmentType} Rep assignment cascaded to ${cascadedCount} open invoice(s).`
            : `${repAssignmentType} Rep assignment active from ${repEffectiveFrom}.`,
      });
      store.dispatch(
        baseApi.util.invalidateTags([
          { type: "Customer", id: "LIST" },
          { type: "Customer", id: changeRepTargetCustomer.id },
          { type: "Collection", id: "ASSIGNMENTS_LIST" },
          { type: "Collection", id: "INVOICES_LIST" },
          "Collection",
          "CustomerLedger",
          "SalesRepresentative",
          "SalesInvoice",
          "Dashboard",
        ]),
      );
      setIsChangeRepModalOpen(false);
      setChangeRepTargetCustomer(null);
    });

  // React Hook Form Types & Defaults
  interface CustomerFormValues {
    customerCode: string;
    name: string;
    company: string;
    customerType: CustomerType;
    salesRepresentativeId: string;
    phone: string;
    alternatePhone: string;
    email: string;
    gender: string;
    dateOfBirth: string;
    address: string;
    city: string;
    state: string;
    country: string;
    pincode: string;
    gstNumber: string;
    panNumber: string;
    billingAddress: string;
    shippingAddress: string;
    sameAsBilling: boolean;
    creditLimit: number | string;
    paymentTerms: string;
    openingBalance: number | string;
    preferredPaymentMethod: string;
    status: CustomerStatus;
    tags: string;
    notes: string;
  }

  const defaultCustomerFormValues: CustomerFormValues = {
    customerCode: "",
    name: "",
    company: "",
    customerType: "Business",
    salesRepresentativeId: "",
    phone: "",
    alternatePhone: "",
    email: "",
    gender: "",
    dateOfBirth: "",
    address: "",
    city: "",
    state: "",
    country: "",
    pincode: "",
    gstNumber: "",
    panNumber: "",
    billingAddress: "",
    shippingAddress: "",
    sameAsBilling: true,
    creditLimit: "",
    paymentTerms: "",
    openingBalance: "",
    preferredPaymentMethod: "",
    status: "Active",
    tags: "",
    notes: "",
  };

  // React Hook Form instance for Customer Form Modal
  const {
    register,
    control,
    handleSubmit,
    reset,
    watch,
    setValue,
    setError,
    clearErrors,
    formState: { errors, isSubmitted },
  } = useForm<CustomerFormValues>({
    mode: "onSubmit",
    reValidateMode: "onChange",
    defaultValues: defaultCustomerFormValues,
  });

  const watchSameAsBilling = watch("sameAsBilling");
  const [locationDistrict, setLocationDistrict] = useState("");
  const [locationIds, setLocationIds] = useState<{ countryId?: string; stateId?: string; districtId?: string; cityId?: string }>({});
  const [districtError, setDistrictError] = useState<string | undefined>();
  const [locationMeta, setLocationMeta] = useState<LocationMeta>({
    stateRequired: true,
    districtRequired: true,
    cityRequired: true,
  });
  const locationMetaRef = useRef(locationMeta);
  locationMetaRef.current = locationMeta;

  useEffect(() => {
    register("country", {
      validate: (val) => (val?.trim() ? true : "Please select a country"),
    });
    register("state", {
      validate: (val) =>
        !locationMetaRef.current.stateRequired || val?.trim()
          ? true
          : "Please select a state",
    });
    register("city", {
      validate: (val) =>
        !locationMetaRef.current.cityRequired || val?.trim()
          ? true
          : "Please select a city",
    });
  }, [register, isFormModalOpen, editingCustomer]);

  useEffect(() => {
    if (!locationMeta.stateRequired) clearErrors("state");
    if (!locationMeta.districtRequired) setDistrictError(undefined);
    if (!locationMeta.cityRequired) clearErrors("city");
  }, [
    locationMeta.stateRequired,
    locationMeta.districtRequired,
    locationMeta.cityRequired,
    clearErrors,
  ]);

  // GSTIN verification: fills the form from the GST records, as the Firm form does.
  const gst = useGstinCheck(`${isFormModalOpen}:${editingCustomer?.id ?? "new"}`, (details, location) => {
    const fill = (field: keyof CustomerFormValues, value?: string | null) => {
      if (value) setValue(field, value, { shouldDirty: true, shouldValidate: true });
    };
    fill("gstNumber", details.gstin);
    fill("panNumber", details.pan);
    if (!watch("company")?.trim()) fill("company", nameFromGstin(details));
    const street = streetAddressFromGstin(details);
    fill("address", street);
    fill("billingAddress", street);
    if (watch("sameAsBilling")) fill("shippingAddress", street);
    fill("pincode", details.pincode);

    // Same place as before: keep it, together with the city already chosen.
    if (
      location &&
      (location.state !== watch("state") ||
        location.district !== locationDistrict)
    ) {
      setLocationIds({
        countryId: location.countryId,
        stateId: location.stateId,
        districtId: location.districtId,
        cityId: "",
      });
      fill("country", location.country);
      // Set even when empty: a state that is not in the list must not leave the old one behind.
      setValue("state", location.state, { shouldDirty: true, shouldValidate: !!location.state });
      setLocationDistrict(location.district);
      setDistrictError(undefined);
      setValue("city", "", { shouldDirty: true });
    }
  });

  // The customer form always opens and closes without leftover errors.
  useEffect(() => {
    if (!isFormModalOpen) {
      clearErrors();
      setDistrictError(undefined);
      setLocationDistrict("");
      setLocationIds({});
    }
  }, [isFormModalOpen, clearErrors]);

  // Keystroke sanitizer: disallow typing numeric characters in text-only fields
  const handleTextOnlyKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key >= "0" && e.key <= "9") {
      e.preventDefault();
    }
  };

  // Keystroke sanitizer: disallow typing non-numeric characters in number-only fields
  const handleNumberOnlyKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement>,
  ) => {
    if (
      e.key === "Backspace" ||
      e.key === "Delete" ||
      e.key === "ArrowLeft" ||
      e.key === "ArrowRight" ||
      e.key === "Tab" ||
      e.key === "Enter" ||
      e.ctrlKey ||
      e.metaKey
    ) {
      return;
    }
    if (!/^[0-9]$/.test(e.key)) {
      e.preventDefault();
    }
  };

  // Close action & share dropdown on click outside or scroll
  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (
        !target.closest(".action-dropdown-container") &&
        !target.closest(".action-dropdown-menu")
      ) {
        setActiveDropdownId(null);
        setDropdownPos(null);
      }
      if (
        !target.closest(".share-popover-container") &&
        !target.closest(".share-popover-menu")
      ) {
      }
    };
    const handleScroll = () => {
      if (activeDropdownId) {
        setActiveDropdownId(null);
        setDropdownPos(null);
      }
    };
    window.addEventListener("click", handleOutside);
    window.addEventListener("scroll", handleScroll, true);
    return () => {
      window.removeEventListener("click", handleOutside);
      window.removeEventListener("scroll", handleScroll, true);
    };
  }, [activeDropdownId]);

  // Master API Loader with strict deduplication guards to ensure zero redundant calls
  const loadCustomers = useCallback(
    async (
      forceRefresh = false,
      overrides?: {
        search?: string;
        status?: string;
        type?: string;
        page?: number;
      },
    ) => {
      const targetPage = overrides?.page ?? currentPage;
      const targetSearch =
        overrides?.search !== undefined ? overrides.search : appliedSearch;
      const targetStatus =
        overrides?.status !== undefined ? overrides.status : appliedStatus;
      const targetType =
        overrides?.type !== undefined ? overrides.type : appliedType;
      const fetchKey = `${targetPage}_${pageSize}_${targetSearch.trim()}_${targetStatus}_${targetType}`;

      // Prevent concurrent calls or redundant re-fetching of identical parameters
      if (isFetchingRef.current) return;
      if (!forceRefresh && lastFetchKeyRef.current === fetchKey) return;

      isFetchingRef.current = true;
      lastFetchKeyRef.current = fetchKey;
      setIsApiLoading(true);

      try {
        const [res, assignRes] = await Promise.all([
          customerApi.getCustomers({
            page_no: targetPage,
            page_size: pageSize,
            pagination_required: true,
            search: targetSearch.trim() || undefined,
            sortOrder: "desc",
            status:
              targetStatus.toUpperCase() !== "ALL" ? targetStatus : undefined,
            customerType:
              targetType.toUpperCase() !== "ALL" ? targetType : undefined,
          }),
          forceRefresh || !customerAssignmentsCacheRef.current
            ? collectionApi
                .getCustomerAssignments({ limit: 200 })
                .catch(() => null)
            : Promise.resolve(null),
        ]);

        if (assignRes && assignRes.success && Array.isArray(assignRes.data)) {
          const nextCache = new Map<string, any>();
          assignRes.data.forEach((ca: any) => {
            if (ca?.id) nextCache.set(ca.id, ca);
            if (ca?.customerId) nextCache.set(ca.customerId, ca);
          });
          customerAssignmentsCacheRef.current = nextCache;
        }

        if (res && res.success && Array.isArray(res.data)) {
          const apiData = res.data;
          const assignmentMap =
            customerAssignmentsCacheRef.current || new Map<string, any>();

          const mapped = apiData.map((c) => {
            const base = mapApiCustomerToSalesCustomer(c);
            const assignment = assignmentMap.get(base.id);

            const salesRepresentativeId =
              base.salesRepresentativeId ||
              assignment?.salesRepresentative?.id ||
              assignment?.salesRepresentativeId;

            const salesRepresentativeName =
              base.salesRepresentativeName ||
              assignment?.salesRepresentative?.name ||
              assignment?.salesRepresentativeName;

            const salesRepresentativeType =
              base.salesRepresentativeType ||
              assignment?.salesRepresentative?.type ||
              "Primary";

            const assignedDate = base.assignedDate || assignment?.assignedDate;

            const assignmentNotes = base.assignmentNotes;

            return {
              ...base,
              salesRepresentativeId,
              salesRepresentativeName,
              salesRepresentativeType,
              assignedDate,
              assignmentNotes,
            };
          });

          setLiveCustomers(mapped);
          setIsApiConnected(true);
          setApiErrorMessage(null);

          if (res.summary) setApiSummary(res.summary);

          if (res.pagination) {
            setTotalApiRecords(res.pagination.totalRecords);
            setTotalApiPages(res.pagination.totalPages);
          }
        }
      } catch (err: any) {
        console.warn("Commerce Customer API call failed:", err?.message || err);
        setIsApiConnected(false);
        setApiErrorMessage(err?.message || "Unable to load customers");
      } finally {
        isFetchingRef.current = false;
        setIsApiLoading(false);
      }
    },
    [
      currentPage,
      pageSize,
      appliedSearch,
      appliedStatus,
      appliedType,
    ],
  );

  // Single effect to load customers on query/page changes
  useEffect(() => {
    loadCustomers();
  }, [loadCustomers]);

  // Listen for sidebar click event to trigger immediate fresh API fetch
  useEffect(() => {
    const handleSidebarNav = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (
        detail?.path === "/sale-management/sales/customer" ||
        detail?.id === "sales-hub-customer" ||
        detail?.id === "billing-customers"
      ) {
        lastFetchKeyRef.current = null;
        loadCustomers(true);
        // Reps are only needed once a rep UI has opened; refresh only if already loaded
        if (hasLoadedRepsRef.current) loadSalesReps(true);
      }
    };
    window.addEventListener("crm:sidebar-navigate", handleSidebarNav);
    return () =>
      window.removeEventListener("crm:sidebar-navigate", handleSidebarNav);
  }, [loadCustomers, loadSalesReps]);

  const handleManualRefresh = () => {
    evictApiCache(["Customer", "SalesRepresentative"]); // explicit refresh bypasses the cache
    lastFetchKeyRef.current = null;
    loadCustomers(true);
    if (hasLoadedRepsRef.current) loadSalesReps(true);
    toast.info("Refreshing customers from Commerce API...");
  };

  // Paid Amount Date Resolver (API customer object fields only)
  const getCustomerPaidDate = useCallback((cust: SalesCustomer): string | null => {
    if (cust.paidAmountDate) return cust.paidAmountDate;
    if (cust.lastPaymentDate) return cust.lastPaymentDate;
    if ((cust as any).paidDate) return (cust as any).paidDate;
    if ((cust as any).lastPayment?.date) return (cust as any).lastPayment.date;
    if ((cust as any).paymentDate) return (cust as any).paymentDate;
    return null;
  }, []);

  // Download CSV sample template for Bulk Upload (matching POST /commerce/customers/bulk-upload)
  const handleDownloadSampleCsv = () => {
    const headers = [
      "customer_code",
      "full_name",
      "mobile_number",
      "alternate_mobile",
      "email",
      "date_of_birth",
      "gender",
      "occupation",
      "status",
    ];

    const sampleRows = [
      [
        "CUS001",
        "Arun Kumar",
        "9876543210",
        "9123456780",
        "arun@example.com",
        "1998-05-12",
        "Male",
        "Engineer",
        "ACTIVE",
      ],
      [
        "CUS002",
        "Priya Devi",
        "9876543211",
        "",
        "priya@example.com",
        "2000-08-21",
        "Female",
        "Teacher",
        "ACTIVE",
      ],
      [
        "CUS003",
        "Ravi Kumar",
        "9876543212",
        "",
        "ravi@example.com",
        "1995-02-15",
        "Male",
        "Business",
        "ACTIVE",
      ],
    ];

    const csvContent = [
      headers.join(","),
      ...sampleRows.map((r) =>
        r
          .map((c) =>
            c.includes(",") || c.includes('"')
              ? `"${c.replace(/"/g, '""')}"`
              : c,
          )
          .join(","),
      ),
    ].join("\n");

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", "customer_bulk_upload_template.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success("Customer CSV template downloaded!");
  };

  // Parse CSV line handling quotes and commas
  const parseCsvLine = (line: string): string[] => {
    const result: string[] = [];
    let current = "";
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const char = line[i];
      if (char === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (char === "," && !inQuotes) {
        result.push(current.trim());
        current = "";
      } else {
        current += char;
      }
    }
    result.push(current.trim());
    return result;
  };

  // Dialog opens/closes (or the file is cleared) with no leftover errors.
  useEffect(() => {
    if (!isBulkUploadModalOpen || !bulkFile) {
      setBulkSubmitAttempted(false);
      setBulkFileError(null);
    }
  }, [isBulkUploadModalOpen, bulkFile]);

  // Handle file selection and parsing
  const handleBulkFileSelected = (file: File) => {
    if (!file) return;
    setBulkFileError(null);
    setBulkSubmitAttempted(false);

    if (!file.name.toLowerCase().endsWith(".csv") && file.type !== "text/csv") {
      setBulkFileError(
        "Invalid file type. Please select a valid CSV file (.csv).",
      );
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setBulkFileError("CSV file size exceeds allowed limit (5 MB).");
      return;
    }

    setBulkFile(file);
    setBulkUploadResult(null);

    const reader = new FileReader();
    reader.onload = (e) => {
      const text = (e.target?.result as string) || "";
      const rawLines = text
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter((l) => l.length > 0);

      if (rawLines.length <= 1) {
        setBulkFileError("File is empty or contains only header row.");
        setBulkParsedCustomers([]);
        return;
      }

      const headerLine = rawLines[0];
      const headers = parseCsvLine(headerLine).map((h) =>
        h.toLowerCase().replace(/[^a-z0-9_]/g, ""),
      );

      const colIdx = {
        code: headers.findIndex(
          (h) =>
            h.includes("customer_code") ||
            h === "code" ||
            h.includes("customercode") ||
            h.includes("customer_id"),
        ),
        name: headers.findIndex(
          (h) =>
            h.includes("full_name") ||
            h === "name" ||
            h.includes("customer_name") ||
            h.includes("fullname"),
        ),
        mobile: headers.findIndex(
          (h) =>
            h.includes("mobile_number") ||
            h === "mobile" ||
            h.includes("mobilenumber") ||
            h === "phone" ||
            h.includes("contact"),
        ),
        altMobile: headers.findIndex(
          (h) =>
            h.includes("alternate_mobile") ||
            h.includes("alt_mobile") ||
            h.includes("alternate_phone") ||
            h.includes("alternatemobile"),
        ),
        email: headers.findIndex((h) => h.includes("email") || h === "mail"),
        dob: headers.findIndex(
          (h) =>
            h.includes("date_of_birth") ||
            h.includes("dob") ||
            h.includes("birth"),
        ),
        gender: headers.findIndex((h) => h.includes("gender")),
        occupation: headers.findIndex(
          (h) =>
            h.includes("occupation") ||
            h.includes("profession") ||
            h.includes("designation"),
        ),
        status: headers.findIndex((h) => h.includes("status")),
      };

      if (colIdx.name === -1 && colIdx.mobile === -1) {
        setBulkFileError(
          "Expected CSV headers not found (full_name, mobile_number, etc.).",
        );
      }

      const seenMobiles = new Set<string>();
      const parsed: Array<{
        rowNumber: number;
        customerCode: string;
        fullName: string;
        mobileNumber: string;
        alternateMobile: string;
        email: string;
        dateOfBirth: string;
        gender: string;
        occupation: string;
        status: string;
        isValid: boolean;
        errors: string[];
      }> = [];

      for (let i = 1; i < rawLines.length; i++) {
        const line = rawLines[i];
        const cols = parseCsvLine(line);
        if (cols.length === 0 || cols.every((c) => !c)) continue;

        const getCol = (idx: number) =>
          idx >= 0 && idx < cols.length ? cols[idx].trim() : "";

        const customerCode = getCol(colIdx.code);
        const fullName = getCol(colIdx.name);
        const rawMobile = getCol(colIdx.mobile);
        const cleanMobile = normalizeIndianPhoneTo10Digits(rawMobile);
        const alternateMobile = getCol(colIdx.altMobile);
        const email = getCol(colIdx.email);
        const dateOfBirth = getCol(colIdx.dob);
        const gender = getCol(colIdx.gender);
        const occupation = getCol(colIdx.occupation);
        const status = getCol(colIdx.status) || "ACTIVE";

        const errors: string[] = [];
        if (!fullName) errors.push("Full Name is required");
        else if (fullName.length < 2)
          errors.push("Full Name must be at least 2 characters");
        else if (alphabetsOnly("Full Name")(fullName))
          errors.push("Full Name should contain alphabets only");
        if (
          !cleanMobile ||
          cleanMobile.length !== 10 ||
          !isValidIndianPhone(cleanMobile)
        ) {
          errors.push("Valid 10-digit mobile number is required");
        } else if (seenMobiles.has(cleanMobile)) {
          errors.push(`Duplicate mobile "${cleanMobile}" in CSV`);
        } else {
          seenMobiles.add(cleanMobile);
        }
        if (alternateMobile && !isValidIndianPhone(alternateMobile)) {
          errors.push("Alternate mobile must be a valid 10-digit number");
        }
        if (email && !isValidEmail(email)) {
          errors.push("Email address is not valid");
        }
        if (dateOfBirth) {
          const dobTime = new Date(dateOfBirth).getTime();
          if (isNaN(dobTime)) errors.push("Date of birth is not a valid date");
          else if (dobTime > Date.now())
            errors.push("Date of birth cannot be in the future");
        }

        parsed.push({
          rowNumber: i + 1, // CSV Row number (Header = 1)
          customerCode,
          fullName,
          mobileNumber: cleanMobile || rawMobile,
          alternateMobile,
          email,
          dateOfBirth,
          gender,
          occupation,
          status,
          isValid: errors.length === 0,
          errors,
        });
      }

      setBulkParsedCustomers(parsed);
      if (parsed.length === 0) {
        setBulkFileError("No data rows found in the CSV file.");
      }
    };
    reader.readAsText(file);
  };

  // Execute Bulk Upload via Commerce API (POST /commerce/customers/bulk-upload)
  const handleExecuteBulkUpload = () =>
    bulkUploadGuard.runOnce(async () => {
      // Validate on confirm: every problem is shown together inside the dialog (no toasts).
      setBulkSubmitAttempted(true);
      if (!bulkFile) {
        setBulkFileError("Please select a CSV file to upload.");
        return;
      }
      if (bulkParsedCustomers.length === 0) {
        setBulkFileError(
          (prev) =>
            prev ||
            "The selected file has no customer rows to import. Please choose a valid CSV file.",
        );
        return;
      }
      if (bulkParsedCustomers.some((r) => !r.isValid)) return;
      setBulkFileError(null);

      setIsProcessingBulkUpload(true);
      setBulkUploadResult(null);

      try {
        const res = await customerApi.bulkUploadCustomers(bulkFile);

        if (res && res.success) {
          const result = res.data;
          setBulkUploadResult(result);

          // Invalidate RTK cache tags
          store.dispatch(
            baseApi.util.invalidateTags([
              { type: "Customer", id: "LIST" },
              "Dashboard",
            ]),
          );

          // Reload live customers list from backend
          await loadCustomers(true);

          if (result.failed === 0) {
            toast.success(
              `Customer bulk upload completed! All ${result.created} customer record${result.created > 1 ? "s" : ""} imported successfully.`,
            );
          } else if (result.created > 0) {
            toast.warning(
              `Bulk upload completed: ${result.created} created, ${result.failed} failed. See error details below.`,
            );
          } else {
            toast.error(
              `All ${result.failed} customer records failed. Please review errors below.`,
            );
          }
        } else {
          toast.error(res?.message || "Customer bulk upload failed.");
        }
      } catch (err: any) {
        console.error("Bulk upload error:", err);
        const apiErrors =
          err?.data?.data?.errors || err?.response?.data?.data?.errors;
        if (Array.isArray(apiErrors) && apiErrors.length > 0) {
          setBulkUploadResult({
            total: bulkParsedCustomers.length,
            created: 0,
            failed: apiErrors.length,
            errors: apiErrors,
          });
        }
        toast.error(
          getApiErrorMessage(
            err,
            "We could not upload the customers CSV file. Please try again.",
          ),
        );
      } finally {
        setIsProcessingBulkUpload(false);
      }
    });

  // Overall Summary Metrics (5 Cards)
  const summary = useMemo(() => {
    const listToAnalyze = liveCustomers;
    const totalCount =
      isApiConnected && totalApiRecords !== null
        ? totalApiRecords
        : listToAnalyze.length;
    const activeCount = listToAnalyze.filter(
      (c) => c.status === "Active",
    ).length;
    const newCount = listToAnalyze.filter((c) => {
      const thirtyDaysAgo = new Date(Date.now() - 30 * 86400000);
      return new Date(c.createdAt) >= thirtyDaysAgo;
    }).length;

    let withOutstandingCount = 0;
    let totalReceivable = 0;

    listToAnalyze.forEach((c) => {
      const out = c.outstandingAmount || 0;
      if (out > 0) {
        withOutstandingCount++;
        totalReceivable += out;
      }
    });

    if (apiSummary) {
      return {
        totalCount: apiSummary.totalCount ?? totalCount,
        activeCount: apiSummary.activeCount ?? activeCount,
        newCount: apiSummary.newCount ?? newCount,
        withOutstandingCount:
          apiSummary.withOutstandingCount ?? withOutstandingCount,
        totalReceivable: apiSummary.totalReceivable ?? totalReceivable,
      };
    }

    return {
      totalCount,
      activeCount,
      newCount,
      withOutstandingCount,
      totalReceivable,
    };
  }, [liveCustomers, isApiConnected, totalApiRecords, apiSummary]);

  const handleCloseFormModal = () => {
    setIsFormModalOpen(false);
    if (reopenDetailAfterEdit && selectedCustomer) {
      setIsDetailModalOpen(true);
    }
    setReopenDetailAfterEdit(false);
  };

  // Open Create Customer Modal
  const handleOpenCreateModal = () => {
    if (!hasLoadedRepsRef.current) {
      loadSalesReps();
    }
    setReopenDetailAfterEdit(false);
    reset({
      ...defaultCustomerFormValues,
      customerCode: "",
    });
    setEditingCustomer(null);
    setIsFormModalOpen(true);
  };

  // Open Edit Customer Modal
  const handleOpenEditModal = (customer: SalesCustomer, fromDetail = false) => {
    setReopenDetailAfterEdit(fromDetail);
    if (fromDetail) {
      setIsDetailModalOpen(false);
    }
    if (!hasLoadedRepsRef.current) {
      loadSalesReps();
    }
    reset({
      customerCode: customer.customerCode,
      name: customer.name,
      company: customer.company || "",
      customerType: customer.customerType || "Business",
      phone: customer.phone,
      alternatePhone: customer.alternatePhone || "",
      email: customer.email,
      gender: customer.gender || "",
      dateOfBirth: customer.dateOfBirth || "",
      address: customer.address || "",
      city: customer.city || "",
      state: customer.state || "",
      country: customer.country || "",
      pincode: customer.pincode || "",
      gstNumber: customer.gstNumber || "",
      panNumber: customer.panNumber || "",
      billingAddress: customer.billingAddress || customer.address || "",
      shippingAddress: customer.shippingAddress || customer.address || "",
      sameAsBilling: customer.sameAsBilling !== false,
      creditLimit:
        customer.creditLimit !== undefined && customer.creditLimit !== null
          ? customer.creditLimit
          : "",
      paymentTerms: (() => {
        const raw = customer.paymentDuePeriod || customer.paymentTerms || "";
        if (!raw) return "";
        const match = ["15", "30", "45", "60", "75", "90", "105", "120"].find(
          (d) => raw.includes(d),
        );
        return match ? `${match} Days` : raw;
      })(),
      openingBalance:
        customer.openingBalance !== undefined &&
        customer.openingBalance !== null
          ? customer.openingBalance
          : "",
      preferredPaymentMethod: customer.preferredPaymentMethod || "",
      status: customer.status || "Active",
      salesRepresentativeId: customer.salesRepresentativeId || "",
      tags: customer.tags ? customer.tags.join(", ") : "",
      notes: customer.notes || "",
    });
    setEditingCustomer(customer);
    setIsFormModalOpen(true);
  };

  // Duplicate check before saving (email & customer code)
  const checkDuplicates = (
    _phone: string,
    email: string,
    customerCode: string,
    excludeId?: string,
  ): SalesCustomer[] => {
    const cleanEmail = email.trim().toLowerCase();
    const cleanCode = customerCode.trim().toLowerCase();

    return liveCustomers.filter((c) => {
      if (excludeId && c.id === excludeId) return false;
      const cEmail = (c.email || "").trim().toLowerCase();
      const cCode = (c.customerCode || "").trim().toLowerCase();

      const emailMatch = Boolean(cleanEmail && cEmail && cleanEmail === cEmail);
      const codeMatch = Boolean(cleanCode && cCode && cleanCode === cCode);

      return emailMatch || codeMatch;
    });
  };

  // Handle form validation errors: inline only (no toast); focus the first offending field.
  const onFormInvalid = (formErrors: any) => {
    // Surface the out-of-rule sales-rep and district errors in the same pass as every other error.
    setDistrictError(
      locationMetaRef.current.districtRequired && !locationDistrict.trim()
        ? "Please select a district"
        : undefined,
    );
    const repId = watch("salesRepresentativeId");
    if (
      repId &&
      availableSalesReps.length > 0 &&
      !availableSalesReps.some((r) => r.id === repId)
    ) {
      setError("salesRepresentativeId", {
        type: "manual",
        message: "Please choose the sales representative from the list.",
      });
    }
    const errorKeys = Object.keys(formErrors);
    if (errorKeys.length > 0) {
      const firstKey = errorKeys[0];

      const el = document.querySelector(
        `[name="${firstKey}"], [data-field="${firstKey}"]`,
      ) as HTMLElement;
      if (el) {
        el.focus();
        el.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    }
  };

  // Handle form submission via react-hook-form
  const onFormSubmit = (data: CustomerFormValues) => {
    if (gst.blocksSave(data.gstNumber)) return;
    // Re-check every rule here (not only through field rules / disabled buttons).
    const submitChecks: Array<[keyof CustomerFormValues, string | null]> = [
      [
        "name",
        checkRequiredText(data.name, "customer name", 2) ||
          alphabetsOnly("Full Name / Contact Person")(data.name),
      ],
      ["phone", checkPhone(data.phone, isValidIntlPhone, true)],
      [
        "alternatePhone",
        checkPhone(data.alternatePhone, isValidIntlPhone, true),
      ],
      ["email", checkEmail(data.email, true)],
      ["pincode", checkPincode(data.pincode, true)],
      ["gstNumber", checkGstin(data.gstNumber)],
      ["panNumber", checkPan(data.panNumber)],
      [
        "creditLimit",
        checkMoney(data.creditLimit, "credit limit", {
          allowZero: true,
          optional: true,
        }),
      ],
      [
        "openingBalance",
        checkMoney(data.openingBalance, "existing outstanding amount", {
          allowZero: true,
          optional: true,
        }),
      ],
    ];
    if (
      data.salesRepresentativeId &&
      availableSalesReps.length > 0 &&
      !availableSalesReps.some((r) => r.id === data.salesRepresentativeId)
    ) {
      submitChecks.push([
        "salesRepresentativeId",
        "Please choose the sales representative from the list.",
      ]);
    }
    submitChecks.push(
      ["country", data.country?.trim() ? null : "Please select a country"],
      [
        "state",
        locationMeta.stateRequired && !data.state?.trim()
          ? "Please select a state"
          : null,
      ],
      [
        "city",
        locationMeta.cityRequired && !data.city?.trim()
          ? "Please select a city"
          : null,
      ],
    );
    const districtMissing =
      locationMeta.districtRequired && !locationDistrict.trim();
    setDistrictError(districtMissing ? "Please select a district" : undefined);
    const failedChecks = submitChecks.filter(([, m]) => !!m);
    if (failedChecks.length > 0 || districtMissing) {
      failedChecks.forEach(([f, m]) =>
        setError(f, { type: "manual", message: m as string }),
      );
      return;
    }

    const selectedRep = availableSalesReps.find(
      (r) => r.id === data.salesRepresentativeId,
    );
    const cleanStr = (s?: string | null) =>
      s && s.trim() ? s.trim() : undefined;

    const payload: SalesCustomer = {
      id: editingCustomer ? editingCustomer.id : `cust_${Date.now()}`,
      customerCode: (editingCustomer
        ? editingCustomer.customerCode
        : data.customerCode || ""
      ).trim(),
      name: data.name.trim(),
      company: cleanStr(data.company),
      customerType: data.customerType,
      salesRepresentativeId: data.salesRepresentativeId || undefined,
      salesRepresentativeName: selectedRep ? selectedRep.name : undefined,
      phone: normalizePhoneForSave(data.phone),
      alternatePhone: cleanStr(data.alternatePhone)
        ? normalizePhoneForSave(data.alternatePhone)
        : undefined,
      email: cleanStr(data.email) || "",
      gender: cleanStr(data.gender),
      dateOfBirth: cleanStr(data.dateOfBirth),
      address: cleanStr(data.address) || "",
      city: cleanStr(data.city) || "",
      state: cleanStr(data.state) || "",
      country: cleanStr(data.country) || "",
      countryId: locationIds.countryId || undefined,
      stateId: locationIds.stateId || undefined,
      districtId: locationIds.districtId || undefined,
      cityId: locationIds.cityId || undefined,
      pincode: cleanStr(data.pincode) || "",
      gstNumber: cleanStr(data.gstNumber)?.toUpperCase(),
      panNumber: cleanStr(data.panNumber)?.toUpperCase(),
      billingAddress:
        cleanStr(data.billingAddress) || cleanStr(data.address) || "",
      shippingAddress: data.sameAsBilling
        ? cleanStr(data.billingAddress) || cleanStr(data.address) || ""
        : cleanStr(data.shippingAddress) || cleanStr(data.address) || "",
      sameAsBilling: data.sameAsBilling,
      creditLimit:
        data.creditLimit !== "" &&
        !isNaN(Number(data.creditLimit)) &&
        Number(data.creditLimit) > 0
          ? Number(data.creditLimit)
          : undefined,
      paymentTerms: cleanStr(data.paymentTerms) || "",
      openingBalance:
        data.openingBalance !== "" &&
        !isNaN(Number(data.openingBalance)) &&
        Number(data.openingBalance) > 0
          ? Number(data.openingBalance)
          : undefined,
      preferredPaymentMethod: cleanStr(data.preferredPaymentMethod),
      status: data.status,
      notes: cleanStr(data.notes),
      tags: data.tags
        ? data.tags
            .split(",")
            .map((t) => t.trim())
            .filter(Boolean)
        : [],
      activities: editingCustomer?.activities || [],
      createdAt: editingCustomer?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    // Duplicate prevention check
    const matches = checkDuplicates(
      payload.phone,
      payload.email,
      payload.customerCode,
      editingCustomer?.id,
    );

    if (matches.length > 0) {
      setDuplicateMatches(matches);
      setPendingSavePayload(payload);
      setIsDuplicateModalOpen(true);
      return;
    }

    commitSaveCustomer(payload);
  };

  // Load the customer's documents (quotations, proformas, orders, challans, invoices,
  // returns, collection timeline) from the Commerce APIs, filtered by customerId.
  const loadCustomerDetailDocs = (customerId: string) => {
    const reqId = ++detailDocsReqRef.current;
    if (!UUID_REGEX.test(customerId)) {
      setDetailDocs(null);
      setIsLoadingDetailDocs(false);
      return;
    }
    setDetailDocs(null);
    setIsLoadingDetailDocs(true);
    const params = {
      customerId,
      page_no: 1,
      page_size: 100,
      pagination_required: true,
      sortOrder: "desc" as const,
    };
    Promise.allSettled([
      quotationApi.getQuotations(params),
      commerceProformaApi.getProformas(params),
      commerceSaleOrderApi.getOrders(params),
      commerceDeliveryChallanApi.getChallans(params),
      commerceInvoiceApi.getInvoices(params),
      commerceSalesReturnApi.getSalesReturns(params),
      collectionApi.getCustomerTimeline(customerId),
    ])
      .then(([q, p, o, c, i, r, tl]) => {
        if (reqId !== detailDocsReqRef.current) return;
        const toList = (
          res: PromiseSettledResult<any>,
          map: (x: any) => any,
        ): any[] =>
          res.status === "fulfilled" && Array.isArray(res.value?.data)
            ? res.value.data
                .map(map)
                .filter((d: any) => !d.customerId || d.customerId === customerId)
            : [];
        setDetailDocs({
          customerId,
          quotations: toList(q, mapApiQuotationToSaleQuotation),
          proformas: toList(p, mapApiProformaToSaleProforma),
          orders: toList(o, mapApiSaleOrderToSaleOrderRecord),
          challans: toList(c, mapApiDeliveryChallanToRecord),
          sales: toList(i, mapApiInvoiceToSaleTransaction),
          returns: toList(r, mapApiSalesReturnToSalesReturn),
          timeline:
            tl.status === "fulfilled" && Array.isArray(tl.value?.data?.events)
              ? tl.value.data.events
              : [],
        });
      })
      .finally(() => {
        if (reqId === detailDocsReqRef.current) setIsLoadingDetailDocs(false);
      });
  };

  // Open Customer Detail Modal with on-demand cached ledger fetch
  const handleOpenDetailModal = (customer: SalesCustomer) => {
    setSelectedCustomer(customer);
    setActiveDetailTab("overview");
    setIsDetailModalOpen(true);
    loadCustomerDetailDocs(customer.id);
    window.scrollTo({ top: 0, behavior: "smooth" });
    document.querySelector("main")?.scrollTo({ top: 0, behavior: "smooth" });

    // Always fetch fresh details (GET /customers/:id); the ledger is fetched once and cached
    const needsLedger = !ledgerCacheRef.current[customer.id];
    setIsLoadingLedger(true);
    {
      Promise.allSettled([
        needsLedger
          ? customerApi.getCustomerLedger(customer.id)
          : Promise.reject(new Error("ledger cached")),
        customerApi.getCustomerById(customer.id),
      ])
        .then(([ledgerRes, detailRes]) => {
          if (ledgerRes.status === "fulfilled" && ledgerRes.value?.success) {
            const ledgerData = ledgerRes.value.data;
            ledgerCacheRef.current[customer.id] = ledgerData;
            setCustomerLedgerMap((prev) => ({
              ...prev,
              [customer.id]: ledgerData,
            }));
          }
          if (
            detailRes.status === "fulfilled" &&
            detailRes.value?.success &&
            detailRes.value.data
          ) {
            const enriched = mapApiCustomerToSalesCustomer(
              detailRes.value.data,
            );
            setSelectedCustomer((prev) =>
              prev?.id === customer.id ? { ...prev, ...enriched } : prev,
            );
          }
        })
        .catch((err) => {
          console.warn("Customer detail or ledger API failed:", err);
        })
        .finally(() => {
          setIsLoadingLedger(false);
        });
    }
  };

  const mapCustomerApiFieldErrors = (apiErr: any): boolean => {
    const fe = extractApiFieldErrors(apiErr);
    const keys = [
      "name",
      "phone",
      "alternatePhone",
      "email",
      "pincode",
      "gstNumber",
      "panNumber",
      "creditLimit",
      "openingBalance",
      "city",
      "state",
      "country",
    ] as const;
    let mapped = false;
    for (const k of keys) {
      if (fe[k]) {
        setError(k, { type: "server", message: fe[k] });
        mapped = true;
      }
    }
    return mapped;
  };

  const commitSaveCustomer = (payload: SalesCustomer) =>
    customerSaveGuard.runOnce(async () => {
      setIsSubmitting(true);
      try {
        const apiPayload = mapSalesCustomerToPayload(payload);

        if (editingCustomer) {
          try {
            const res = await customerApi.updateCustomer(
              editingCustomer.id,
              apiPayload,
            );
            const rawData = res?.data || (res as any)?.customer || res;
            if (rawData && (rawData.id || res?.success)) {
              const updated = mapApiCustomerToSalesCustomer(
                rawData.id ? rawData : res.data || rawData,
              );
              if (payload.salesRepresentativeId) {
                updated.salesRepresentativeId = payload.salesRepresentativeId;
                updated.salesRepresentativeName =
                  payload.salesRepresentativeName;
                updated.salesRepresentativeType =
                  payload.salesRepresentativeType;
                try {
                  await collectionApi.assignCustomer({
                    customerId: updated.id,
                    salesRepresentativeId: payload.salesRepresentativeId,
                    assignmentType:
                      payload.salesRepresentativeType || "Primary",
                  });
                } catch (assignErr) {
                  console.warn("Assign sales rep on update failed:", assignErr);
                }
              }
              setLiveCustomers((prev) =>
                prev.map((c) => (c.id === updated.id ? updated : c)),
              );
              toast.success(`Customer ${updated.name} updated successfully.`);
              store.dispatch(
                baseApi.util.invalidateTags([
                  { type: "Customer", id: "LIST" },
                  { type: "Customer", id: updated.id },
                  "SalesRepresentative",
                  "Dashboard",
                ]),
              );
              setIsFormModalOpen(false);
              setIsDuplicateModalOpen(false);
              setPendingSavePayload(null);
              if (selectedCustomer && selectedCustomer.id === updated.id) {
                setSelectedCustomer(updated);
              }
              if (reopenDetailAfterEdit) {
                setIsDetailModalOpen(true);
                setReopenDetailAfterEdit(false);
              }
              // Refetch the list so the server's view of the edited customer is shown
              evictApiCache(["Customer", "SalesRepresentative"]);
              lastFetchKeyRef.current = null;
              loadCustomers(true);
              return;
            }
          } catch (apiErr: any) {
            const errorCode =
              apiErr?.response?.data?.error?.code ||
              apiErr?.response?.data?.code;
            const errorMsg =
              apiErr?.response?.data?.error?.message ||
              apiErr?.response?.data?.message ||
              apiErr?.message ||
              "";

            const isDuplicateCode =
              errorCode === "DUPLICATE_CUSTOMER_CODE" ||
              errorMsg.toLowerCase().includes("customer code already exists");

            if (isDuplicateCode) {
              setError("customerCode", {
                type: "manual",
                message:
                  "Could not generate a unique customer code. Please try again.",
              });
              toast.error(
                "Could not generate a unique customer code. Please try again.",
              );
              return;
            }

            if (mapCustomerApiFieldErrors(apiErr)) {
              setIsDuplicateModalOpen(false);
              return;
            }
            toast.error(
              getApiErrorMessage(
                apiErr,
                "We could not update the customer. Please try again.",
              ),
            );
            return;
          }
        } else {
          try {
            const res = await customerApi.createCustomer(apiPayload);
            const rawData = res?.data || (res as any)?.customer || res;
            if (rawData && (rawData.id || res?.success)) {
              const created = mapApiCustomerToSalesCustomer(
                rawData.id ? rawData : res.data || rawData,
              );
              if (payload.salesRepresentativeId) {
                created.salesRepresentativeId = payload.salesRepresentativeId;
                created.salesRepresentativeName =
                  payload.salesRepresentativeName;
                created.salesRepresentativeType =
                  payload.salesRepresentativeType;
                try {
                  await collectionApi.assignCustomer({
                    customerId: created.id,
                    salesRepresentativeId: payload.salesRepresentativeId,
                    assignmentType:
                      payload.salesRepresentativeType || "Primary",
                  });
                } catch (assignErr) {
                  console.warn("Assign sales rep on create failed:", assignErr);
                }
              }
              setLiveCustomers((prev) => [created, ...prev]);
              customerAssignmentsCacheRef.current = null;
              toast.success(
                `Customer ${created.name} registered successfully via Commerce API.`,
              );
              store.dispatch(
                baseApi.util.invalidateTags([
                  { type: "Customer", id: "LIST" },
                  { type: "Customer", id: created.id },
                  "SalesRepresentative",
                  "Dashboard",
                ]),
              );
              setIsFormModalOpen(false);
              setIsDuplicateModalOpen(false);
              setPendingSavePayload(null);
              // Refetch the list so the server's view (code, totals, paging) is shown
              evictApiCache(["Customer", "SalesRepresentative"]);
              lastFetchKeyRef.current = null;
              loadCustomers(true);
              return;
            }
          } catch (apiErr: any) {
            const errorCode =
              apiErr?.response?.data?.error?.code ||
              apiErr?.response?.data?.code;
            const errorMsg =
              apiErr?.response?.data?.error?.message ||
              apiErr?.response?.data?.message ||
              apiErr?.message ||
              "";

            const isDuplicateCode =
              errorCode === "DUPLICATE_CUSTOMER_CODE" ||
              errorMsg.toLowerCase().includes("customer code already exists");

            if (isDuplicateCode) {
              setError("customerCode", {
                type: "manual",
                message:
                  "Could not generate a unique customer code. Please try again.",
              });
              toast.error(
                "Could not generate a unique customer code. Please try again.",
              );
              return;
            }

            if (mapCustomerApiFieldErrors(apiErr)) {
              setIsDuplicateModalOpen(false);
              return;
            }
            toast.error(
              getApiErrorMessage(
                apiErr,
                "We could not register the customer. Please try again.",
              ),
            );
            return;
          }
        }
      } finally {
        setIsSubmitting(false);
      }
    });

  const handleUpdateCustomerStatus = (
    target: SalesCustomer,
    newStatus: CustomerStatus,
  ) =>
    customerStatusGuard.runOnce(async () => {
      if (
        !target?.id ||
        !["Active", "Inactive", "Blocked"].includes(newStatus)
      ) {
        toast.error("Please choose a valid customer status.");
        return;
      }
      try {
        await customerApi.patchCustomer(target.id, { status: newStatus });
        toast.success(`Customer ${target.name} set to ${newStatus}.`);
        setLiveCustomers((prev) =>
          prev.map((c) =>
            c.id === target.id ? { ...c, status: newStatus } : c,
          ),
        );
        store.dispatch(
          baseApi.util.invalidateTags([
            { type: "Customer", id: "LIST" },
            { type: "Customer", id: target.id },
            "SalesRepresentative",
            "Dashboard",
          ]),
        );
        if (selectedCustomer && selectedCustomer.id === target.id) {
          setSelectedCustomer((prev) =>
            prev ? { ...prev, status: newStatus } : null,
          );
        }
        evictApiCache(["Customer", "SalesRepresentative"]);
        lastFetchKeyRef.current = null;
        loadCustomers(true);
      } catch (apiErr: any) {
        toast.error(
          getApiErrorMessage(
            apiErr,
            "We could not update the customer status. Please try again.",
          ),
        );
      }
    });

  const handleOpenDeleteModal = (target: SalesCustomer) => {
    setDeleteTargetCustomer(target);
    setDeleteCustomerError(null);
    setIsDeleteModalOpen(true);
  };

  const handleConfirmDeleteCustomer = () =>
    customerDeleteGuard.runOnce(async () => {
      if (!deleteTargetCustomer?.id) return;
      setIsDeletingCustomer(true);
      setDeleteCustomerError(null);
      try {
        await customerApi.deleteCustomer(deleteTargetCustomer.id);
        toast.success(
          `Customer "${deleteTargetCustomer.name}" deleted successfully.`,
        );
        customerAssignmentsCacheRef.current = null;
        setLiveCustomers((prev) =>
          prev.filter((c) => c.id !== deleteTargetCustomer.id),
        );
        store.dispatch(
          baseApi.util.invalidateTags([
            { type: "Customer", id: "LIST" },
            { type: "Customer", id: deleteTargetCustomer.id },
            "SalesRepresentative",
            "Dashboard",
          ]),
        );
        if (
          selectedCustomer &&
          selectedCustomer.id === deleteTargetCustomer.id
        ) {
          setIsDetailModalOpen(false);
          setSelectedCustomer(null);
        }
        setIsDeleteModalOpen(false);
        setDeleteTargetCustomer(null);
      } catch (apiErr: any) {
        const errMsg = getApiErrorMessage(
          apiErr,
          "We could not delete the customer. Please try again.",
        );
        setDeleteCustomerError(errMsg);
        toast.error(errMsg);
      } finally {
        setIsDeletingCustomer(false);
      }
    });

  // Filtered customers: API page data only (outstanding filter applied on API fields)
  const filteredCustomers = useMemo(() => {
    if (appliedOutstanding === "With Outstanding") {
      return liveCustomers.filter((c) => (c.outstandingAmount || 0) > 0);
    }
    if (appliedOutstanding === "Zero Balance") {
      return liveCustomers.filter((c) => (c.outstandingAmount || 0) === 0);
    }
    return liveCustomers;
  }, [liveCustomers, appliedOutstanding]);

  // Display Customers: live Commerce API dataset only
  const displayCustomers = useMemo(() => {
    const list = filteredCustomers;
    if (list.length > pageSize) {
      const start = (currentPage - 1) * pageSize;
      return list.slice(start, start + pageSize);
    }
    return list;
  }, [filteredCustomers, currentPage, pageSize]);

  const displayedTotalRecords = useMemo(() => {
    if (isApiConnected && totalApiRecords !== null) {
      return totalApiRecords;
    }
    return filteredCustomers.length;
  }, [isApiConnected, totalApiRecords, filteredCustomers.length]);

  // Selected Customer Linked Entities (all loaded from Commerce APIs on open)
  const selectedDocs =
    selectedCustomer && detailDocs && detailDocs.customerId === selectedCustomer.id
      ? detailDocs
      : null;
  const selectedCustomerQuotations: SaleQuotation[] = selectedDocs?.quotations || [];
  const selectedCustomerProformas: any[] = selectedDocs?.proformas || [];
  const selectedCustomerOrders: any[] = selectedDocs?.orders || [];
  const selectedCustomerChallans: any[] = selectedDocs?.challans || [];
  const selectedCustomerSales: SaleTransaction[] = selectedDocs?.sales || [];
  const selectedCustomerReturns: SalesReturn[] = selectedDocs?.returns || [];

  // Customer financial metrics: API ledger first, then the API customer object
  const selectedCustomerMetrics = useMemo(() => {
    if (!selectedCustomer) return null;
    const ledger = customerLedgerMap[selectedCustomer.id];
    const creditLimit = Number(
      ledger?.creditLimit ?? selectedCustomer.creditLimit ?? 0,
    );
    const outstandingAmount = Number(
      ledger?.outstandingAmount ?? selectedCustomer.outstandingAmount ?? 0,
    );
    return {
      totalSalesAmount: Number(
        ledger?.totalSales ?? selectedCustomer.totalSales ?? 0,
      ),
      totalSalesCount: Number(ledger?.totalInvoices ?? 0),
      totalPaidAmount: Number(
        ledger?.paidAmount ?? selectedCustomer.paidAmount ?? 0,
      ),
      totalReturnAmount: Number(ledger?.creditNotes ?? 0),
      outstandingAmount,
      availableCredit: Number(
        ledger?.availableCredit ??
          selectedCustomer.availableCredit ??
          Math.max(0, creditLimit - outstandingAmount),
      ),
    };
  }, [selectedCustomer, customerLedgerMap]);

  const selectedCustomerCollectionData = useMemo(() => {
    if (!selectedCustomer) return null;
    const todayStr = "2026-10-08";
    const rep =
      availableSalesReps.find(
        (r) => r.id === selectedCustomer.salesRepresentativeId,
      ) ||
      (selectedCustomer.salesRepresentativeName
        ? {
            id: selectedCustomer.salesRepresentativeId || "",
            name: selectedCustomer.salesRepresentativeName,
            mobile: "",
            status: "Active" as const,
          }
        : null);

    const ledger = customerLedgerMap[selectedCustomer.id];
    const custSales = selectedCustomerSales;

    const totalOutstanding = Number(
      ledger?.outstandingAmount ?? selectedCustomer.outstandingAmount ?? 0,
    );

    const overdueSales = custSales.filter((s) => {
      const bal =
        s.balance ?? Math.max(0, (s.grandTotal || 0) - (s.paidAmount || 0));
      return bal > 0 && s.dueDate && s.dueDate < todayStr;
    });

    const overdueAmount = overdueSales.reduce(
      (acc, s) =>
        acc +
        (s.balance ?? Math.max(0, (s.grandTotal || 0) - (s.paidAmount || 0))),
      0,
    );

    // Last payment: most recent PAYMENT entry of the API customer ledger
    const lastPaymentEntry =
      (ledger?.activities || [])
        .filter((a) => String(a.type).toUpperCase() === "PAYMENT")
        .sort((a, b) => (b.date || "").localeCompare(a.date || ""))[0] || null;
    const lastPayment = lastPaymentEntry
      ? {
          amount: Number(lastPaymentEntry.credit || 0),
          paymentDate: String(lastPaymentEntry.date || "").split("T")[0],
        }
      : null;

    // Follow-ups and promises come from the API collection timeline
    const timeline = selectedDocs?.timeline || [];
    const custFollowUps = timeline.filter((e) => /follow/i.test(e.type || ""));
    const custPromises = timeline.filter((e) => /promise/i.test(e.type || ""));

    return {
      rep,
      totalOutstanding,
      overdueAmount,
      overdueCount: overdueSales.length,
      lastPayment,
      nextFollowUpDate: null as string | null,
      followUps: custFollowUps,
      promises: custPromises,
      invoicesWithBalance: custSales.filter(
        (s) =>
          (s.balance ??
            Math.max(0, (s.grandTotal || 0) - (s.paidAmount || 0))) > 0,
      ),
    };
  }, [
    selectedCustomer,
    availableSalesReps,
    customerLedgerMap,
    selectedCustomerSales,
    selectedDocs,
  ]);

  const getCustomerInitials = (name?: string): string => {
    if (!name) return "CU";
    const parts = name.trim().split(" ");
    if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    return name.slice(0, 2).toUpperCase();
  };

  const getStatusBadge = (status: CustomerStatus) => {
    switch (status) {
      case "Active":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/60 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/60">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            Active
          </span>
        );
      case "Inactive":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700">
            <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
            Inactive
          </span>
        );
      case "Blocked":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800">
            <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
            Blocked
          </span>
        );
      default:
        return <Badge variant="neutral">{status}</Badge>;
    }
  };

  // Report: one page of the same customer list API with the applied filters
  const fetchCustomerReportPage = async (page: number, size: number) => {
    const res = await customerApi.getCustomers({
      page_no: page,
      page_size: size,
      pagination_required: true,
      search: appliedSearch.trim() || undefined,
      sortOrder: "desc",
      status: appliedStatus.toUpperCase() !== "ALL" ? appliedStatus : undefined,
      customerType:
        appliedType.toUpperCase() !== "ALL" ? appliedType : undefined,
    });
    return {
      items:
        res && res.success && Array.isArray(res.data)
          ? res.data.map((c) => mapApiCustomerToSalesCustomer(c))
          : [],
      totalRecords: res?.pagination?.totalRecords,
      totalPages: res?.pagination?.totalPages,
      hasNextPage: res?.pagination?.hasNextPage,
    };
  };

  // Same outstanding filter as the on-screen list
  const applyOutstandingFilter = (list: SalesCustomer[]) => {
    if (appliedOutstanding === "With Outstanding") {
      return list.filter((c) => (c.outstandingAmount || 0) > 0);
    }
    if (appliedOutstanding === "Zero Balance") {
      return list.filter((c) => (c.outstandingAmount || 0) === 0);
    }
    return list;
  };

  // Export to Excel
  const handleExportExcel = () =>
    runReport({
      label: "customers",
      load: async () =>
        applyOutstandingFilter(await fetchAllReportRows(fetchCustomerReportPage)),
      onRows: (reportCustomers) => {

    const excelRows = reportCustomers.map((c, idx) => {
      return {
        sNo: idx + 1,
        customerCode: c.customerCode,
        name: c.name,
        company: c.company || "-",
        phone: c.phone,
        email: c.email || "-",
        customerType: c.customerType,
        paymentDuePeriod: c.paymentDuePeriod || c.paymentTerms || "Net 30 Days",
        totalSales: c.totalSales || 0,
        paidAmount: c.paidAmount || 0,
        paidAmountDate: getCustomerPaidDate(c) || "-",
        creditLimit: Number(c.creditLimit || 0),
        outstanding: Number(c.outstandingAmount || 0),
        status: c.status,
      };
    });

    exportTableToExcel({
      filename: `Customers_Report_${new Date().toISOString().split("T")[0]}`,
      sheetName: "Customers ",
      title: "YAA CREATIONS ERP - CUSTOMER  DIRECTORY",
      subtitle: `Total Customers: ${reportCustomers.length} | Generated: ${new Date().toLocaleDateString('en-GB')}`,
      columns: [
        { header: "#", key: "sNo", align: "center", width: 8 },
        {
          header: "Customer ID",
          key: "customerCode",
          align: "center",
          width: 14,
        },
        { header: "Customer Name", key: "name", align: "left", width: 26 },
        { header: "Company", key: "company", align: "left", width: 22 },
        { header: "Phone", key: "phone", align: "left", width: 18 },
        { header: "Email", key: "email", align: "left", width: 24 },
        { header: "Type", key: "customerType", align: "center", width: 14 },
        {
          header: "Payment Due Period",
          key: "paymentDuePeriod",
          align: "center",
          width: 18,
        },
        {
          header: "Total Sales (₹)",
          key: "totalSales",
          align: "right",
          type: "currency",
          width: 18,
        },
        {
          header: "Paid Amount (₹)",
          key: "paidAmount",
          align: "right",
          type: "currency",
          width: 18,
        },
        {
          header: "Paid Date",
          key: "paidAmountDate",
          align: "center",
          width: 16,
        },
        {
          header: "Credit Limit (₹)",
          key: "creditLimit",
          align: "right",
          type: "currency",
          width: 18,
        },
        {
          header: "Outstanding (₹)",
          key: "outstanding",
          align: "right",
          type: "currency",
          width: 18,
        },
        { header: "Status", key: "status", align: "center", width: 14 },
      ],
      data: excelRows,
      summaryRow: {
        sNo: "TOTAL",
        name: `${reportCustomers.length} Customers`,
        outstanding: summary.totalReceivable,
      },
    });

    toast.success(
      `Customers Excel report downloaded (${reportCustomers.length} records)!`,
    );
      },
    });

  // Print Customers Table Report via universal printUtils
  const handlePrintTableReport = () =>
    runReport({
      label: "customers",
      load: async () =>
        applyOutstandingFilter(await fetchAllReportRows(fetchCustomerReportPage)),
      onRows: (reportCustomers) => {

    const printRows = reportCustomers.map((c, idx) => {
      return {
        sNo: idx + 1,
        customerCode: c.customerCode,
        name: c.name,
        company: c.company || "-",
        phone: c.phone,
        email: c.email || "-",
        customerType: c.customerType,
        paymentDuePeriod: c.paymentDuePeriod || c.paymentTerms || "Net 30 Days",
        paidAmount: c.paidAmount || 0,
        paidAmountDate: getCustomerPaidDate(c) || "-",
        creditLimit: Number(c.creditLimit || 0),
        outstanding: Number(c.outstandingAmount || 0),
        status: c.status,
      };
    });

    printTableReport({
      title: "CUSTOMER DIRECTORY & BALANCE REPORT",
      subtitle: `Total Customers: ${reportCustomers.length}`,
      columns: [
        { header: "#", key: "sNo", align: "center", width: "4%" },
        {
          header: "Customer ID",
          key: "customerCode",
          align: "center",
          width: "11%",
        },
        { header: "Customer Name", key: "name", align: "left", width: "18%" },
        { header: "Company", key: "company", align: "left", width: "14%" },
        { header: "Phone", key: "phone", align: "left", width: "11%" },
        {
          header: "Due Period",
          key: "paymentDuePeriod",
          align: "center",
          width: "12%",
        },
        {
          header: "Paid Amount (₹)",
          key: "paidAmount",
          align: "right",
          type: "currency",
          width: "11%",
        },
        {
          header: "Paid Date",
          key: "paidAmountDate",
          align: "center",
          width: "10%",
        },
        {
          header: "Outstanding (₹)",
          key: "outstanding",
          align: "right",
          type: "currency",
          width: "11%",
        },
        { header: "Status", key: "status", align: "center", width: "8%" },
      ],
      data: printRows,
      summaryRow: {
        sNo: "TOTAL",
        name: `${reportCustomers.length} Customers`,
        outstanding: summary.totalReceivable,
      },
      metrics: [
        { label: "Total Receivable", value: summary.totalReceivable },
        { label: "Total Customers", value: reportCustomers.length },
      ],
    });
      },
    });

  return (
    <div className="space-y-5 pb-16 font-sans">
      {(!isDetailModalOpen || !selectedCustomer || !selectedCustomerMetrics) && (
        <>
      {/* 1. TOP HEADER CARD */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-[220px] flex-1">
          <div className="flex items-center gap-2.5 flex-wrap">
            <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary-text flex items-center justify-center font-bold shrink-0">
              <UsersRound className="w-4.5 h-4.5" />
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight">
                Customer
              </h1>
            </div>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 font-medium mt-1">
            Manage customer accounts, sales relationships, credit terms, and
            360-degree document histories.
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 w-full sm:w-auto">
          <Button
            variant="secondary"
            size="md"
            onClick={handleExportExcel}
            className="flex-1 sm:flex-initial justify-center"
            icon={<FileSpreadsheet className="w-4 h-4 text-emerald-600" />}
          >
            Excel Report
          </Button>

          <Button
            variant="secondary"
            size="md"
            onClick={handlePrintTableReport}
            className="flex-1 sm:flex-initial justify-center hover:border-purple-300"
            icon={<Printer className="w-4 h-4 text-slate-600" />}
          >
            Print Report
          </Button>

          <Button
            variant="secondary"
            size="md"
            onClick={() => setIsBulkUploadModalOpen(true)}
            className="flex-1 sm:flex-initial justify-center hover:border-purple-300"
            icon={<Upload className="w-4 h-4 text-primary-text" />}
          >
            Bulk Upload
          </Button>

          <Button
            variant="primary"
            size="md"
            onClick={handleOpenCreateModal}
            className="flex-1 sm:flex-initial justify-center"
            icon={<Plus className="w-4 h-4 text-white stroke-[2.5]" />}
          >
            Add Customer
          </Button>
        </div>
      </div>

      {/* 2. SUMMARY KPI CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Total Customers */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4.5 sm:p-5 shadow-xs flex items-center justify-between">
          <div>
            <div className="text-[11px] sm:text-xs font-bold text-slate-500 uppercase tracking-wider">
              Total Customers
            </div>
            <div className="text-xl sm:text-2xl font-black text-slate-900 mt-1">
              {summary.totalCount}
            </div>
            <div className="text-[11px] text-slate-400 font-medium mt-0.5">
              All registered client accounts
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-purple-50 text-primary-text flex items-center justify-center font-bold shrink-0">
            <UsersRound className="w-5 h-5" />
          </div>
        </div>

        {/* Card 2: Active Accounts */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4.5 sm:p-5 shadow-xs flex items-center justify-between">
          <div>
            <div className="text-[11px] sm:text-xs font-bold text-emerald-600 uppercase tracking-wider">
              Active Accounts
            </div>
            <div className="text-xl sm:text-2xl font-black text-emerald-600 mt-1">
              {summary.activeCount}
            </div>
            <div className="text-[11px] text-slate-400 font-medium mt-0.5">
              Ready for invoicing & orders
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>

        {/* Card 3: With Outstanding */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4.5 sm:p-5 shadow-xs flex items-center justify-between">
          <div>
            <div className="text-[11px] sm:text-xs font-bold text-amber-600 uppercase tracking-wider">
              With Outstanding
            </div>
            <div className="text-xl sm:text-2xl font-black text-amber-600 mt-1">
              {summary.withOutstandingCount}
            </div>
            <div className="text-[11px] text-slate-400 font-medium mt-0.5">
              Unsettled accounts
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center font-bold shrink-0">
            <Clock className="w-5 h-5" />
          </div>
        </div>

        {/* Card 4: Total Receivable */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4.5 sm:p-5 shadow-xs flex items-center justify-between">
          <div>
            <div className="text-[11px] sm:text-xs font-bold text-rose-600 uppercase tracking-wider">
              Total Outstanding
            </div>
            <div className="text-xl sm:text-2xl font-black text-rose-600 mt-1">
              ₹
              {summary.totalReceivable.toLocaleString("en-IN", {
                maximumFractionDigits: 0,
              })}
            </div>
            <div className="text-[11px] text-slate-400 font-medium mt-0.5">
              Receivable ledger balance
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center font-bold shrink-0">
            <IndianRupee className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* 3. SEARCH BAR & FILTER ROW */}
      <SearchBar
        value={pendingSearch}
        onChange={(val) => {
          setPendingSearch(val);
        }}
        placeholder="Search by customer name, code, phone, email, company..."
        onSubmit={() => {
          const trimmed = pendingSearch.trim();
          const isSame =
            appliedSearch === trimmed &&
            appliedStatus === pendingStatus &&
            appliedType === pendingType &&
            appliedOutstanding === pendingOutstanding &&
            currentPage === 1;

          setAppliedSearch(trimmed);
          setAppliedStatus(pendingStatus);
          setAppliedType(pendingType);
          setAppliedOutstanding(pendingOutstanding);
          setCurrentPage(1);

          if (isSame) {
            loadCustomers(true);
          }
        }}
        onReset={() => {
          isFetchingRef.current = false;
          lastFetchKeyRef.current = null;
          setPendingSearch("");
          setAppliedSearch("");
          setPendingStatus("All");
          setAppliedStatus("All");
          setPendingType("All");
          setAppliedType("All");
          setPendingOutstanding("All");
          setAppliedOutstanding("All");
          setCurrentPage(1);
          loadCustomers(true, {
            search: "",
            status: "All",
            type: "All",
            page: 1,
          });
        }}
        filterSlot={
          <div className="flex items-center gap-2.5 flex-wrap">
            <FilterDropdown
              placeholder="Status : All"
              value={pendingStatus}
              options={[
                { label: "Status : All", value: "All" },
                { label: "Active", value: "Active", dotColor: "#10b981" },
                { label: "Inactive", value: "Inactive", dotColor: "#64748b" },
              ]}
              onChange={(val) => {
                setPendingStatus(val);
              }}
            />
            <FilterDropdown
              placeholder="Type : All"
              value={pendingType}
              options={[
                { label: "Type : All", value: "All" },
                { label: "Business", value: "Business" },
                { label: "Individual", value: "Individual" },
              ]}
              onChange={(val) => {
                setPendingType(val);
              }}
            />
            <FilterDropdown
              placeholder="Outstanding : All"
              value={pendingOutstanding}
              options={[
                { label: "Outstanding : All", value: "All" },
                { label: "With Outstanding", value: "With Outstanding" },
                { label: "Zero Balance", value: "Zero Balance" },
              ]}
              onChange={(val) => {
                setPendingOutstanding(val);
              }}
            />
          </div>
        }
        rightSlot={
          <div className="flex items-center gap-3 pr-1">
            <span className="text-xs font-semibold text-slate-500">
              Total Customers :{" "}
              <span className="text-primary-text font-bold">
                {displayedTotalRecords}
              </span>
            </span>
          </div>
        }
      />

      {/* 4. MAIN DATA TABLE */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="overflow-x-auto min-h-[360px]">
          <table className="w-full text-left border-collapse border border-slate-200 dark:border-slate-700 text-sm">
            <CommonTableHead
              columns={[
                { label: "CUSTOMER ID", align: "center", minWidth: "110px" },
                { label: "CUSTOMER NAME", align: "left", minWidth: "200px" },
                { label: "CONTACT INFO", align: "left", minWidth: "160px" },
                { label: "TOTAL SALES", align: "right", minWidth: "120px" },
                { label: "AMOUNT PAID", align: "right", minWidth: "130px" },
                {
                  label: "AMOUNT PAID DATE",
                  align: "center",
                  minWidth: "120px",
                },
                { label: "OUTSTANDING", align: "right", minWidth: "120px" },
                { label: "CREDIT LIMIT", align: "left", minWidth: "120px" },
                { label: "STATUS", align: "center", minWidth: "110px" },
                { label: "ACTION", align: "center", minWidth: "120px" },
              ]}
            />
            <tbody className="divide-y divide-slate-200 dark:divide-slate-700 text-slate-700 dark:text-slate-200">
              {isApiLoading ? (
                <tr>
                  <td colSpan={10} className="py-16 text-center text-slate-400">
                    <div className="flex flex-col items-center justify-center gap-3">
                      <Loader2 className="w-8 h-8 text-primary-text animate-spin" />
                      <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                        Loading customers from Commerce API...
                      </p>
                      <p className="text-xs text-slate-400">
                        Fetching customer & financial ledger records
                      </p>
                    </div>
                  </td>
                </tr>
              ) : displayCustomers.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-slate-400">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <UsersRound className="w-10 h-10 text-slate-300 dark:text-slate-600" />
                      <p className="text-sm font-medium">No customers found</p>
                      <p className="text-xs text-slate-400">
                        Try adjusting your search terms or filters
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                displayCustomers.map((cust) => {
                  const custOutstanding = cust.outstandingAmount || 0;
                  const fin = {
                    totalSalesAmount: cust.totalSales || 0,
                    totalPaidAmount: cust.paidAmount || 0,
                    outstandingAmount: custOutstanding,
                    creditLimit: cust.creditLimit || 0,
                    availableCredit:
                      cust.availableCredit ??
                      Math.max(0, (cust.creditLimit || 0) - custOutstanding),
                    creditUtilizationPercent:
                      cust.creditUtilizationPercent !== undefined
                        ? Math.min(100, Math.round(cust.creditUtilizationPercent))
                        : (cust.creditLimit || 0) > 0
                          ? Math.min(
                              100,
                              Math.round(
                                (custOutstanding / cust.creditLimit) * 100,
                              ),
                            )
                          : 0,
                  };

                  return (
                    <tr
                      key={cust.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-750/50 transition-colors group cursor-pointer"
                      onClick={() => handleOpenDetailModal(cust)}
                    >
                      {/* 1. Customer ID */}
                      <td className="py-3.5 px-3 text-center align-middle border border-slate-200 dark:border-slate-700">
                        <span className="text-xs font-semibold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded border border-slate-200/60 dark:border-slate-700">
                          {cust.customerCode}
                        </span>
                      </td>

                      {/* 2. Customer Name */}
                      <td className="py-3.5 px-4 align-middle border border-slate-200 dark:border-slate-700">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="font-semibold text-slate-900 dark:text-white truncate">
                              {cust.name}
                            </span>
                            <span
                              className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${
                                cust.customerType === "Business"
                                  ? "bg-purple-100 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300"
                                  : "bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300"
                              }`}
                            >
                              {cust.customerType}
                            </span>
                          </div>
                          {cust.company && (
                            <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1 truncate mt-0.5">
                              <Building2 className="w-3 h-3 text-slate-400 flex-shrink-0" />
                              {cust.company}
                            </p>
                          )}
                          {cust.salesRepresentativeName &&
                          cust.salesRepresentativeName !== "Unassigned" ? (
                            <div className="mt-1 flex items-center gap-1">
                              <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-primary-text bg-purple-50 px-1.5 py-0.5 rounded border border-purple-200">
                                <UserCheck className="w-3 h-3 text-primary-text" />
                                <span>{cust.salesRepresentativeName}</span>
                              </span>
                              {cust.salesRepresentativeType ===
                                "Temporary" && (
                                <span className="text-[9px] px-1 py-0.2 rounded bg-amber-100 text-amber-800 font-bold">
                                  Temp
                                </span>
                              )}
                            </div>
                          ) : null}
                        </div>
                      </td>

                      {/* 3. Contact Info */}
                      <td className="py-3.5 px-3 align-middle border border-slate-200 dark:border-slate-700">
                        <div className="space-y-0.5 text-xs">
                          {cust.phone && (
                            <div>
                              <span className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded-md bg-slate-100 text-slate-800 text-[11px] font-semibold tracking-tight"><Phone className="w-3 h-3 text-primary-text shrink-0" />{cust.phone}</span>
                            </div>
                          )}
                          <p className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400 truncate max-w-[170px]">
                            <Mail className="w-3 h-3 text-slate-400 flex-shrink-0" />
                            {cust.email}
                          </p>
                        </div>
                      </td>

                      {/* 4. Total Sales */}
                      <td className="py-3.5 px-3 text-right align-middle border border-slate-200 dark:border-slate-700">
                        <span className="font-semibold text-slate-900 dark:text-white">
                          ₹
                          {fin.totalSalesAmount.toLocaleString("en-IN", {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                        </span>
                      </td>

                      {/* 5. Paid Amount */}
                      <td className="py-3.5 px-3 text-right align-middle border border-slate-200 dark:border-slate-700">
                        <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                          ₹
                          {fin.totalPaidAmount.toLocaleString("en-IN", {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                        </span>
                      </td>

                      {/* 6. Paid Date (New Column) */}
                      <td className="py-3.5 px-3 text-center align-middle border border-slate-200 dark:border-slate-700">
                        {(() => {
                          const pDate = getCustomerPaidDate(cust);
                          if (!pDate) {
                            return (
                              <span className="text-xs text-slate-400 font-normal">
                                -
                              </span>
                            );
                          }
                          const d = new Date(pDate);
                          const formatted = !isNaN(d.getTime())
                            ? formatDate(d)
                            : pDate;
                          return (
                            <span
                              className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-xs font-medium text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-slate-800 border border-slate-200/60 dark:border-slate-700"
                              title={`Paid Amount Date: ${pDate}`}
                            >
                              <Calendar className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
                              <span>{formatted}</span>
                            </span>
                          );
                        })()}
                      </td>

                      {/* 7. Outstanding */}
                      <td className="py-3.5 px-3 text-right align-middle border border-slate-200 dark:border-slate-700">
                        {fin.outstandingAmount > 0 ? (
                          <span className="font-bold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 px-2 py-0.5 rounded border border-rose-200/60 dark:border-rose-800">
                            ₹
                            {fin.outstandingAmount.toLocaleString("en-IN", {
                              minimumFractionDigits: 2,
                              maximumFractionDigits: 2,
                            })}
                          </span>
                        ) : (
                          <span className="text-xs text-slate-400 font-medium">
                            ₹0.00
                          </span>
                        )}
                      </td>

                      {/* Credit Limit & Progress */}
                      <td className="py-3.5 px-3 align-middle border border-slate-200 dark:border-slate-700">
                        <div className="w-28 space-y-1">
                          <div className="flex justify-between text-[11px] text-slate-500 dark:text-slate-400">
                            <span>Limit:</span>
                            <span className="font-medium text-slate-700 dark:text-slate-200">
                              ₹{(cust.creditLimit || 0).toLocaleString("en-IN")}
                            </span>
                          </div>
                          {cust.creditLimit > 0 && (
                            <div className="w-full bg-slate-200 dark:bg-slate-700 h-1.5 rounded-full overflow-hidden">
                              <div
                                className={`h-full rounded-full ${
                                  fin.creditUtilizationPercent > 80
                                    ? "bg-rose-500"
                                    : fin.creditUtilizationPercent > 50
                                      ? "bg-amber-500"
                                      : "bg-purple-600"
                                }`}
                                style={{
                                  width: `${fin.creditUtilizationPercent}%`,
                                }}
                              />
                            </div>
                          )}
                        </div>
                      </td>

                      {/* Status */}
                      <td className="py-3.5 px-3 text-center align-middle border border-slate-200 dark:border-slate-700">
                        {getStatusBadge(cust.status)}
                      </td>

                      {/* Actions */}
                      <td
                        className="py-3.5 px-4 text-center whitespace-nowrap align-middle border border-slate-200 dark:border-slate-700"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center justify-center gap-1">
                          {/* 3. 3-Dots Floating Menu Button */}
                          <SaleActionDropdown
                            items={[
                              {
                                label: "View",
                                variant: "view",
                                onClick: () => handleOpenDetailModal(cust),
                              },
                              {
                                label: "Edit",
                                variant: "edit",
                                onClick: () => handleOpenEditModal(cust),
                              },
                              {
                                label: "Assign Sales Representative",
                                variant: "assign",
                                onClick: () => handleOpenChangeRepModal(cust),
                              },
                              {
                                label: "Create Sale",
                                variant: "sale",
                                onClick: () =>
                                  navigate(
                                    `/sale-management/sales/sale?customerId=${cust.id}&createSale=true`,
                                    { state: { preselectedCustomer: cust } },
                                  ),
                              },
                              {
                                label:
                                  cust.status === "Active"
                                    ? "Set as Inactive"
                                    : "Set as Active",
                                variant:
                                  cust.status === "Active"
                                    ? "deactivate"
                                    : "activate",
                                onClick: () =>
                                  requestStatusChange({
                                    itemTypeLabel: "Customer",
                                    itemName: cust.name,
                                    nextStatus: cust.status === "Active" ? "Inactive" : "Active",
                                    run: () =>
                                      handleUpdateCustomerStatus(
                                        cust,
                                        cust.status === "Active" ? "Inactive" : "Active",
                                      ),
                                  }),
                              },
                              {
                                label: "Delete Customer",
                                variant: "delete",
                                onClick: () => handleOpenDeleteModal(cust),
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
      </div>

      {/* Pagination Footer */}
      {displayedTotalRecords > 0 && (
        <Pagination
          currentPage={currentPage}
          total={displayedTotalRecords}
          pageSize={pageSize}
          pageSizeOptions={[5, 10, 20, 50]}
          onPageChange={setCurrentPage}
          onPageSizeChange={(size) => {
            setPageSize(size);
            setCurrentPage(1);
          }}
        />
      )}
        </>
      )}

      {/* ========================================== */}
      {/* 1. ADD / EDIT CUSTOMER MODAL               */}
      {/* ========================================== */}
      <Modal
        isOpen={isFormModalOpen}
        onClose={handleCloseFormModal}
        title={
          editingCustomer
            ? `Edit Customer: ${editingCustomer.name}`
            : "Add New Customer"
        }
        subtitle={
          editingCustomer
            ? `Update ${editingCustomer.name} (${editingCustomer.customerCode}) profile & terms`
            : "Register client profile, address, tax identification, and credit terms"
        }
        maxWidth="4xl"
        headerGradient={true}
        showBackIcon={true}
        hideCloseButton={true}
        onBack={handleCloseFormModal}
      >
        <form onSubmit={handleSubmit(onFormSubmit, onFormInvalid)} noValidate autoComplete="off">
          <div className="space-y-6 p-1 sm:p-2 pb-5 sm:pb-6 text-xs animate-in fade-in duration-150 [&_input]:scroll-mb-36 [&_select]:scroll-mb-36 [&_textarea]:scroll-mb-36">
            {/* Section 1: Basic Details */}
            <div>
              <div className="flex items-center gap-2 mb-3 pb-2 border-b border-purple-100">
                <span className="px-2.5 py-1 rounded-lg bg-purple-50 text-primary-text font-bold text-xs flex items-center gap-1.5 border border-purple-200">
                  <User className="w-3.5 h-3.5 text-primary-text" />
                  1. Basic Information
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-1">
                <div>
                  <FormLabel required>Full Name / Contact Person</FormLabel>
                  <input
                    type="text"
                    {...register("name", {
                      validate: (val) =>
                        checkRequiredText(val, "customer name", 2) ||
                        alphabetsOnly("Full Name / Contact Person")(val) ||
                        true,
                      onChange: (e) => {
                        e.target.value = lettersOnly(e.target.value);
                      },
                    })}
                    placeholder="e.g. Marcus Vance or Acme Corp"
                    className={
                      errors.name ? FORM_INPUT_ERROR_CLS : FORM_INPUT_CLS
                    }
                  />
                  {errors.name && (
                    <p className="flex items-center gap-1 text-[11px] font-medium text-rose-500 mt-1">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>{errors.name.message}</span>
                    </p>
                  )}
                </div>

                <div>
                  <FormLabel>Company Name (Optional)</FormLabel>
                  <input
                    type="text"
                    {...register("company")}
                    placeholder="e.g. Apex Global Logistics"
                    className={FORM_INPUT_CLS}
                  />
                </div>

                <div>
                  <FormLabel>Gender</FormLabel>
                  <select {...register("gender")} className={FORM_SELECT_CLS}>
                    <option value="">Select Gender</option>
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </div>

                <div>
                  <FormLabel>Customer Type</FormLabel>
                  <select
                    {...register("customerType")}
                    className={FORM_SELECT_CLS}
                  >
                    <option value="Business">Business (B2B)</option>
                    <option value="Individual">Individual (B2C)</option>
                  </select>
                </div>

                <div>
                  <FormLabel>Account Status</FormLabel>
                  <select {...register("status")} className={FORM_SELECT_CLS}>
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                  </select>
                </div>

                <div>
                  <FormLabel>Sales Representative</FormLabel>
                  <SalesRepSearchableSelect
                    value={watch("salesRepresentativeId")}
                    onChange={(repId) => {
                      setValue("salesRepresentativeId", repId, {
                        shouldValidate: isSubmitted,
                        shouldDirty: true,
                      });
                    }}
                    availableReps={availableSalesReps}
                    isLoading={isSalesRepsLoading}
                    onRefreshReps={() => loadSalesReps(true)}
                    placeholder="Select Sales Representative"
                  />
                  <FormError message={errors.salesRepresentativeId?.message} />
                </div>

                <Controller
                  name="phone"
                  control={control}
                  rules={{
                    validate: (val) =>
                      checkPhone(val, isValidIntlPhone, true) || true,
                  }}
                  render={({ field }) => (
                    <PhoneField
                      label="Primary Phone"
                      required
                      dataField="phone"
                      value={field.value || ""}
                      error={errors.phone?.message as string | undefined}
                      placeholder="Enter phone number"
                      onChange={(v) => field.onChange(v)}
                    />
                  )}
                />

                <Controller
                  name="alternatePhone"
                  control={control}
                  rules={{
                    validate: (val) =>
                      checkPhone(val, isValidIntlPhone, true) || true,
                  }}
                  render={({ field }) => (
                    <PhoneField
                      label="WhatsApp Number"
                      required
                      dataField="alternatePhone"
                      value={field.value || ""}
                      error={errors.alternatePhone?.message as string | undefined}
                      placeholder="Enter WhatsApp number"
                      onChange={(v) => field.onChange(v)}
                    />
                  )}
                />

                <div>
                  <FormLabel required>Email Address</FormLabel>
                  <input
                    type="email"
                    {...register("email", {
                      validate: (val) => checkEmail(val) || true,
                    })}
                    placeholder="e.g. client@company.com"
                    className={
                      errors.email ? FORM_INPUT_ERROR_CLS : FORM_INPUT_CLS
                    }
                  />
                  {errors.email && (
                    <p className="flex items-center gap-1 text-[11px] font-medium text-rose-500 mt-1">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>{errors.email.message}</span>
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Section 2: Billing & Tax Info */}
            <div>
              <div className="flex items-center gap-2 mb-3 pb-2 border-b border-purple-100">
                <span className="px-2.5 py-1 rounded-lg bg-purple-50 text-primary-text font-bold text-xs flex items-center gap-1.5 border border-purple-200">
                  <FileText className="w-3.5 h-3.5 text-primary-text" />
                  2. Tax & Invoicing Addresses
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-1">
                <Controller
                  name="gstNumber"
                  control={control}
                  rules={{ validate: (val) => checkGstin(val) || true }}
                  render={({ field }) => (
                    <GstinField
                      label="GSTIN (GST Number)"
                      name="gstNumber"
                      value={field.value || ""}
                      error={errors.gstNumber?.message as string | undefined}
                      onChange={field.onChange}
                      gst={gst}
                    />
                  )}
                />

                <div>
                  <FormLabel>PAN Number</FormLabel>
                  <input
                    type="text"
                    maxLength={10}
                    {...register("panNumber", {
                      validate: (val) => checkPan(val) || true,
                    })}
                    onInput={(e) => {
                      e.currentTarget.value =
                        e.currentTarget.value.toUpperCase();
                    }}
                    placeholder="e.g. ABCDE1234F"
                    className={`${errors.panNumber ? FORM_INPUT_ERROR_CLS : FORM_INPUT_CLS} font-mono uppercase`}
                  />
                  {errors.panNumber && (
                    <p className="flex items-center gap-1 text-[11px] font-medium text-rose-500 mt-1">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>{errors.panNumber.message}</span>
                    </p>
                  )}
                </div>

                <div className="sm:col-span-2 lg:col-span-1">
                  <FormLabel>Billing Address</FormLabel>
                  <textarea
                    rows={1}
                    {...register("billingAddress")}
                    onChange={(e) => {
                      const val = e.target.value;
                      setValue("billingAddress", val);
                      if (watchSameAsBilling) {
                        setValue("shippingAddress", val);
                      }
                    }}
                    autoComplete="off"
                    placeholder="Complete billing address for GST invoices..."
                    className={`${FORM_TEXTAREA_CLS} h-11 !py-2.5`}
                  />
                </div>

                <div className="sm:col-span-2 lg:col-span-3 flex items-center gap-2 py-1">
                  <input
                    type="checkbox"
                    id="sameAsBilling"
                    {...register("sameAsBilling")}
                    onChange={(e) => {
                      const isChecked = e.target.checked;
                      setValue("sameAsBilling", isChecked);
                      if (isChecked) {
                        setValue(
                          "shippingAddress",
                          watch("billingAddress") || watch("address") || "",
                        );
                      }
                    }}
                    className="w-4 h-4 rounded text-primary-text focus:ring-primary border-slate-300 cursor-pointer"
                  />
                  <label
                    htmlFor="sameAsBilling"
                    className="text-xs sm:text-[13px] font-semibold text-slate-700 cursor-pointer"
                  >
                    Shipping address is identical to Billing address
                  </label>
                </div>

                {!watchSameAsBilling && (
                  <div className="sm:col-span-2 lg:col-span-3">
                    <FormLabel>Shipping / Delivery Address</FormLabel>
                    <textarea
                      rows={2}
                      {...register("shippingAddress")}
                      autoComplete="off"
                      placeholder="Delivery warehouse or location address..."
                      className={FORM_TEXTAREA_CLS}
                    />
                  </div>
                )}
              </div>
            </div>

            {/* Section 3: Address & Location */}
            <div>
              <div className="flex items-center gap-2 mb-3 pb-2 border-b border-purple-100">
                <span className="px-2.5 py-1 rounded-lg bg-purple-50 text-primary-text font-bold text-xs flex items-center gap-1.5 border border-purple-200">
                  <MapPin className="w-3.5 h-3.5 text-primary-text" />
                  3. Address & Location
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-1">
                <div className="sm:col-span-2 lg:col-span-3">
                  <FormLabel>Address</FormLabel>
                  <textarea
                    rows={3}
                    {...register("address")}
                    onChange={(e) => {
                      const val = e.target.value;
                      // Billing comes first in the form: keep one the user typed there.
                      const billing = watch("billingAddress") || "";
                      const followsAddress = !billing || billing === (watch("address") || "");
                      setValue("address", val);
                      if (watchSameAsBilling && followsAddress) {
                        setValue("billingAddress", val);
                        setValue("shippingAddress", val);
                      }
                    }}
                    placeholder="e.g. 452 Ocean Avenue, Suite 400"
                    autoComplete="off"
                    className={FORM_TEXTAREA_CLS}
                  />
                </div>

                <LocationFields
                  country={watch("country") || ""}
                  state={watch("state") || ""}
                  district={locationDistrict}
                  city={watch("city") || ""}
                  onMeta={setLocationMeta}
                  errors={{
                    country: errors.country?.message as string | undefined,
                    state: errors.state?.message as string | undefined,
                    district: districtError,
                    city: errors.city?.message as string | undefined,
                  }}
                  onChange={(patch) => {
                    setLocationIds((prev) => ({
                      countryId: patch.countryId !== undefined ? patch.countryId : prev.countryId,
                      stateId: patch.stateId !== undefined ? patch.stateId : prev.stateId,
                      districtId: patch.districtId !== undefined ? patch.districtId : prev.districtId,
                      cityId: patch.cityId !== undefined ? patch.cityId : prev.cityId,
                    }));
                    if (patch.country !== undefined)
                      setValue("country", patch.country, {
                        shouldDirty: true,
                        shouldValidate: isSubmitted,
                      });
                    if (patch.state !== undefined)
                      setValue("state", patch.state, {
                        shouldDirty: true,
                        shouldValidate: isSubmitted,
                      });
                    if (patch.district !== undefined) {
                      setLocationDistrict(patch.district);
                      setDistrictError(
                        isSubmitted &&
                          locationMetaRef.current.districtRequired &&
                          !patch.district.trim()
                          ? "Please select a district"
                          : undefined,
                      );
                    }
                    if (patch.city !== undefined)
                      setValue("city", patch.city, {
                        shouldDirty: true,
                        shouldValidate: isSubmitted,
                      });
                  }}
                />

                <div>
                  <FormLabel required>Pincode / ZIP</FormLabel>
                  <input
                    type="text"
                    maxLength={6}
                    {...register("pincode", {
                      validate: (val) => checkPincode(val, true) || true,
                    })}
                    onKeyDown={handleNumberOnlyKeyDown}
                    onInput={(e) => {
                      e.currentTarget.value = e.currentTarget.value
                        .replace(/[^0-9]/g, "")
                        .slice(0, 6);
                    }}
                    placeholder="e.g. 600001"
                    className={
                      errors.pincode ? FORM_INPUT_ERROR_CLS : FORM_INPUT_CLS
                    }
                  />
                  {errors.pincode && (
                    <p className="flex items-center gap-1 text-[11px] font-medium text-rose-500 mt-1">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>{errors.pincode.message}</span>
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Section 4: Credit & Payment Due Period */}
            <div>
              <div className="flex items-center gap-2 mb-3 pb-2 border-b border-purple-100">
                <span className="px-2.5 py-1 rounded-lg bg-purple-50 text-primary-text font-bold text-xs flex items-center gap-1.5 border border-purple-200">
                  <CreditCard className="w-3.5 h-3.5 text-primary-text" />
                  4. Credit Limit & Payment Due Period
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-1">
                <div>
                  <FormLabel>Credit Limit (₹)</FormLabel>
                  <input
                    type="text"
                    {...register("creditLimit", {
                      validate: (val) =>
                        checkMoney(val, "credit limit", {
                          allowZero: true,
                          optional: true,
                        }) || true,
                    })}
                    onKeyDown={handleNumberOnlyKeyDown}
                    onInput={(e) => {
                      e.currentTarget.value = e.currentTarget.value.replace(
                        /[^0-9]/g,
                        "",
                      );
                    }}
                    placeholder="e.g. 50000"
                    className={
                      errors.creditLimit ? FORM_INPUT_ERROR_CLS : FORM_INPUT_CLS
                    }
                  />
                  {errors.creditLimit && (
                    <p className="flex items-center gap-1 text-[11px] font-medium text-rose-500 mt-1">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>{errors.creditLimit.message}</span>
                    </p>
                  )}
                </div>

                <div>
                  <FormLabel>Payment Due Period</FormLabel>
                  <select
                    {...register("paymentTerms")}
                    className={FORM_SELECT_CLS}
                  >
                    <option value="">Select Payment Due Period</option>
                    <option value="15 Days">15 Days</option>
                    <option value="30 Days">30 Days</option>
                    <option value="45 Days">45 Days</option>
                    <option value="60 Days">60 Days</option>
                    <option value="75 Days">75 Days</option>
                    <option value="90 Days">90 Days</option>
                    <option value="105 Days">105 Days</option>
                    <option value="120 Days">120 Days</option>
                  </select>
                </div>

                <div>
                  <FormLabel>Existing Outstanding (₹)</FormLabel>
                  <input
                    type="text"
                    {...register("openingBalance", {
                      validate: (val) =>
                        checkMoney(val, "existing outstanding amount", {
                          allowZero: true,
                          optional: true,
                        }) || true,
                    })}
                    onKeyDown={handleNumberOnlyKeyDown}
                    onInput={(e) => {
                      e.currentTarget.value = e.currentTarget.value.replace(
                        /[^0-9]/g,
                        "",
                      );
                    }}
                    placeholder="e.g. 0"
                    className={
                      errors.openingBalance
                        ? FORM_INPUT_ERROR_CLS
                        : FORM_INPUT_CLS
                    }
                  />
                  {errors.openingBalance && (
                    <p className="flex items-center gap-1 text-[11px] font-medium text-rose-500 mt-1">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>{errors.openingBalance.message}</span>
                    </p>
                  )}
                </div>

                <div>
                  <FormLabel>Preferred Payment</FormLabel>
                  <select
                    {...register("preferredPaymentMethod")}
                    className={FORM_SELECT_CLS}
                  >
                    <option value="">Select Preferred Payment</option>
                    <option value="Bank Transfer">Bank Transfer</option>
                    <option value="UPI">UPI</option>
                    <option value="Card">Card</option>
                    <option value="Cash">Cash</option>
                    <option value="Cheque">Cheque</option>
                    <option value="Credit">Store Credit</option>
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <FormLabel>Notes / Internal Comments</FormLabel>
                  <input
                    type="text"
                    {...register("notes")}
                    placeholder="Special instructions or account manager notes..."
                    className={FORM_INPUT_CLS}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Modal Footer */}
          <div className="sticky -bottom-3.5 sm:-bottom-6 z-10 bg-white pt-3.5 pb-4 sm:pb-5 -mb-3.5 sm:-mb-6 flex flex-col-reverse sm:flex-row justify-end items-stretch sm:items-center gap-2.5 sm:gap-3 border-t border-slate-200/80">
            <button
              type="button"
              onClick={handleCloseFormModal}
              className="h-10 px-4 rounded-xl border border-slate-200 hover:border-slate-300 text-xs sm:text-[13px] font-bold text-slate-600 hover:bg-slate-50 hover:text-slate-800 transition-all cursor-pointer shadow-2xs flex items-center justify-center gap-2"
            >
              <X className="w-4 h-4 text-slate-500" />
              <span>Cancel</span>
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="h-10 px-5 rounded-xl bg-primary hover:bg-primary disabled:opacity-60 text-white text-xs sm:text-[13px] font-bold shadow-md hover:shadow-lg transition-all active:scale-[0.98] cursor-pointer flex items-center justify-center gap-2"
            >
              {isSubmitting ? (
                <Loader2 className="w-4 h-4 animate-spin text-white" />
              ) : (
                <Check className="w-4 h-4 stroke-[2.5]" />
              )}
              <span>
                {isSubmitting
                  ? "Saving..."
                  : editingCustomer
                    ? "Save Changes"
                    : "Save Customer"}
              </span>
            </button>
          </div>
        </form>
      </Modal>

      {/* ========================================== */}
      {/* 2. DUPLICATE CUSTOMER PREVENTION MODAL     */}
      {/* ========================================== */}
      <Modal
        isOpen={isDuplicateModalOpen}
        onClose={() => setIsDuplicateModalOpen(false)}
        title="Duplicate Customer Warning"
        subtitle="Review existing customer profiles before registering a new account"
        maxWidth="lg"
        headerGradient={true}
        showBackIcon={true}
        hideCloseButton={true}
        onBack={() => setIsDuplicateModalOpen(false)}
      >
        <div className="space-y-4 p-2 sm:p-4 text-xs animate-in fade-in duration-150">
          <div className="flex items-start gap-3 p-3 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-xl">
            <ShieldAlert className="w-6 h-6 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
            <div>
              <h4 className="text-sm font-bold text-amber-900 dark:text-amber-200">
                Possible Duplicate Customer Found
              </h4>
              <p className="text-xs text-amber-700 dark:text-amber-300 mt-1">
                A customer with a matching phone number, email address, or
                customer ID already exists in your database:
              </p>
            </div>
          </div>

          <div className="space-y-2 max-h-48 overflow-y-auto">
            {duplicateMatches.map((dup) => (
              <div
                key={dup.id}
                className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 flex items-center justify-between"
              >
                <div>
                  <p className="text-xs font-bold text-slate-900 dark:text-white">
                    {dup.name}
                  </p>
                  <p className="text-[11px] text-slate-500 font-mono">
                    {dup.customerCode} • {dup.phone}
                    {dup.email ? ` • ${dup.email}` : ""}
                  </p>
                  {dup.company && (
                    <p className="text-[11px] text-slate-400">{dup.company}</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setIsDuplicateModalOpen(false);
                    setIsFormModalOpen(false);
                    setReopenDetailAfterEdit(false);
                    setSelectedCustomer(dup);
                    setActiveDetailTab("overview");
                    setIsDetailModalOpen(true);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-purple-50 text-primary-text font-semibold text-xs border border-purple-200 hover:bg-purple-100 transition-colors"
                >
                  View Existing
                </button>
              </div>
            ))}
          </div>

          <p className="text-xs text-slate-500">
            Would you like to proceed anyway and register this as a new profile,
            or return to edit the form?
          </p>

          <div className="pt-4 flex flex-col-reverse sm:flex-row justify-end items-stretch sm:items-center gap-2.5 sm:gap-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setIsDuplicateModalOpen(false)}
              className="h-10 px-4 rounded-xl border border-slate-200 hover:border-slate-300 text-xs sm:text-[13px] font-bold text-slate-600 hover:bg-slate-50 hover:text-slate-800 transition-all cursor-pointer shadow-2xs flex items-center justify-center gap-2"
            >
              <X className="w-4 h-4 text-slate-500" />
              <span>Back to Form</span>
            </button>
            <button
              type="button"
              disabled={isSubmitting}
              onClick={() => {
                if (pendingSavePayload) {
                  commitSaveCustomer(pendingSavePayload);
                }
              }}
              className="h-10 px-5 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-60 text-white text-xs sm:text-[13px] font-bold shadow-md hover:shadow-lg transition-all active:scale-[0.98] cursor-pointer flex items-center justify-center gap-2"
            >
              {isSubmitting ? (
                <Loader2 className="w-4 h-4 animate-spin text-white" />
              ) : (
                <Check className="w-4 h-4 stroke-[2.5]" />
              )}
              <span>{isSubmitting ? "Saving..." : "Save Anyway"}</span>
            </button>
          </div>
        </div>
      </Modal>

      {/* ========================================== */}
      {/* 2b. DELETE CUSTOMER CONFIRMATION MODAL     */}
      {/* ========================================== */}
      <DeleteConfirmationModal
        variant="centered"
        isOpen={isDeleteModalOpen}
        onClose={() => {
          if (!isDeletingCustomer) {
            setIsDeleteModalOpen(false);
            setDeleteTargetCustomer(null);
            setDeleteCustomerError(null);
          }
        }}
        onConfirm={handleConfirmDeleteCustomer}
        entityName="Customer"
        recordName={
          deleteTargetCustomer
            ? `${deleteTargetCustomer.name}${deleteTargetCustomer.customerCode ? ` (${deleteTargetCustomer.customerCode})` : ""}`
            : undefined
        }
        isLoading={isDeletingCustomer}
        error={deleteCustomerError}
      />

      {/* ========================================== */}
      {/* 3. COMPREHENSIVE 360-DEGREE DETAIL PAGE     */}
      {/* ========================================== */}
      {isDetailModalOpen && selectedCustomer && selectedCustomerMetrics && (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden animate-in fade-in duration-150">
          {/* Detail Top Gradient Bar (keeps Sidebar & Top Header visible) */}
          <div
            className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 px-4 sm:px-6 py-4 text-white"
            style={{ background: "var(--primary)" }}
          >
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <button
                type="button"
                onClick={() => setIsDetailModalOpen(false)}
                className="p-1.5 -ml-1 rounded-xl text-white hover:bg-white/20 active:scale-95 transition-all cursor-pointer flex items-center justify-center shrink-0"
                title="Back to Customers"
              >
                <ArrowLeft className="w-5 h-5 stroke-[2.5]" />
              </button>
              <div className="min-w-0 flex-1">
                <h2 className="text-lg sm:text-xl font-bold tracking-tight truncate text-white">
                  {`Customer: ${selectedCustomer.name}`}
                </h2>
                <p className="text-xs sm:text-sm mt-0.5 text-white/90 font-medium truncate">
                  {`ID: ${selectedCustomer.customerCode} • ${selectedCustomer.customerType} Profile • Credit & Ledger`}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsDetailModalOpen(false)}
              className="h-9 px-3.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Customers</span>
            </button>
          </div>

          <div className="p-5 sm:p-6">
          <div className="space-y-6 text-sm animate-in fade-in duration-150">
            {/* Modal Header Profile Banner */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 sm:p-5 bg-slate-50 dark:bg-slate-800/80 rounded-2xl border border-slate-200/80 dark:border-slate-700">
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-primary to-[#7B2CBF] text-white font-bold flex items-center justify-center text-base shadow-md shadow-primary/20 shrink-0">
                  {getCustomerInitials(selectedCustomer.name)}
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
                      {selectedCustomer.name}
                    </h2>
                    {getStatusBadge(selectedCustomer.status)}
                    <span className="text-xs px-2.5 py-0.5 rounded-md bg-purple-50 text-purple-700 font-semibold border border-purple-200">
                      {selectedCustomer.customerType}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
                    <span>ID: {selectedCustomer.customerCode}</span>
                    {selectedCustomer.company && (
                      <span className="font-medium text-slate-700 dark:text-slate-300">
                        • {selectedCustomer.company}
                      </span>
                    )}
                    {selectedCustomer.phone && (
                      <span>• {selectedCustomer.phone}</span>
                    )}
                    {selectedCustomer.email && (
                      <span>• {selectedCustomer.email}</span>
                    )}
                    {selectedCustomerCollectionData?.rep && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-purple-100 dark:bg-purple-900/40 text-primary-text dark:text-purple-300 text-xs font-semibold border border-purple-200 dark:border-purple-800">
                        <UserCheck className="w-3.5 h-3.5 text-primary-text" />
                        Rep: {selectedCustomerCollectionData.rep.name}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Action Buttons in Header */}
              <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
                <button
                  type="button"
                  onClick={() => {
                    const bal = Number(
                      selectedCustomerMetrics?.outstandingAmount ||
                        selectedCustomer.outstandingBalance ||
                        0,
                    );
                    const msg = `Dear ${selectedCustomer.name}, friendly payment reminder from our Accounts team. Current outstanding balance: ₹${bal.toLocaleString("en-IN", { minimumFractionDigits: 2 })}. Kindly clear at your earliest convenience.`;
                    if (selectedCustomer.phone) {
                      const digits = selectedCustomer.phone.replace(/\D/g, "");
                      const wa = digits.length === 10 ? `91${digits}` : digits;
                      window.open(
                        `https://wa.me/${wa}?text=${encodeURIComponent(msg)}`,
                        "_blank",
                      );
                    } else {
                      navigator.clipboard?.writeText(msg);
                    }
                    toast.success(`Payment reminder prepared for ${selectedCustomer.name}`);
                  }}
                  className="h-9 sm:h-10 px-3.5 rounded-xl border border-amber-200 bg-amber-50/70 hover:bg-amber-100 text-xs sm:text-[13px] font-bold text-amber-800 flex items-center gap-1.5 transition-all cursor-pointer"
                >
                  <Phone className="w-3.5 h-3.5" />
                  <span>Send Reminder</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const askMsg = `Hello ${selectedCustomer.name}, please share your latest GSTIN, Billing Address, and Email to keep your business profile updated for GST invoicing.`;
                    if (selectedCustomer.phone) {
                      const digits = selectedCustomer.phone.replace(/\D/g, "");
                      const wa = digits.length === 10 ? `91${digits}` : digits;
                      window.open(
                        `https://wa.me/${wa}?text=${encodeURIComponent(askMsg)}`,
                        "_blank",
                      );
                    } else {
                      navigator.clipboard?.writeText(askMsg);
                    }
                    toast.success("Ask Party Details prompt ready.");
                  }}
                  className="h-9 sm:h-10 px-3.5 rounded-xl border border-purple-200 bg-purple-50/70 hover:bg-purple-100 text-xs sm:text-[13px] font-bold text-primary-text flex items-center gap-1.5 transition-all cursor-pointer"
                >
                  <Mail className="w-3.5 h-3.5" />
                  <span>Ask Details</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsDetailModalOpen(false);
                    navigate(
                      `/sale-management/sales/payment-in?customerId=${selectedCustomer.id}`,
                      { state: { preselectedCustomer: selectedCustomer } },
                    );
                  }}
                  className="h-9 sm:h-10 px-3.5 rounded-xl border border-emerald-200 bg-emerald-50/70 hover:bg-emerald-100 text-xs sm:text-[13px] font-bold text-emerald-800 flex items-center gap-1.5 transition-all cursor-pointer"
                >
                  <CreditCard className="w-3.5 h-3.5" />
                  <span>Take Payment</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    handleOpenEditModal(selectedCustomer, true);
                  }}
                  className="h-9 sm:h-10 px-3.5 rounded-xl border border-slate-200 hover:border-slate-300 bg-white dark:bg-slate-700 text-xs sm:text-[13px] font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 flex items-center gap-1.5 transition-all shadow-2xs cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5 text-slate-500" />
                  <span>Edit Profile</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsPartyAddTxnOpen(true)}
                  className="h-9 sm:h-10 px-3.5 rounded-xl border border-purple-300 bg-white hover:bg-purple-50 text-xs sm:text-[13px] font-bold text-primary-text flex items-center gap-1.5 transition-all cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>New Txn</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsDetailModalOpen(false);
                    navigate(
                      `/sale-management/sales/sale?customerId=${selectedCustomer.id}&createSale=true`,
                      { state: { preselectedCustomer: selectedCustomer } },
                    );
                  }}
                  className="h-9 sm:h-10 px-4 rounded-xl bg-primary hover:bg-primary text-white text-xs sm:text-[13px] font-bold flex items-center gap-1.5 transition-all shadow-md shadow-primary/20 cursor-pointer"
                >
                  <ShoppingCart className="w-3.5 h-3.5" />
                  <span>+ Create Sale</span>
                </button>
              </div>
            </div>

            {/* Tab Navigation */}
            <div className="flex border-b border-slate-200 dark:border-slate-700 overflow-x-auto gap-2">
              {[
                { id: "overview", label: "Overview", icon: User },
                {
                  id: "collections",
                  label: `Collections (${selectedCustomerCollectionData?.invoicesWithBalance.length || 0})`,
                  icon: IndianRupee,
                },
                {
                  id: "quotations",
                  label: `Quotations (${selectedCustomerQuotations.length})`,
                  icon: FileText,
                },
                {
                  id: "proformas",
                  label: `Proformas (${selectedCustomerProformas.length})`,
                  icon: FileSpreadsheet,
                },
                {
                  id: "orders",
                  label: `Sale Orders (${selectedCustomerOrders.length})`,
                  icon: ShoppingBag,
                },
                {
                  id: "challans",
                  label: `Challans (${selectedCustomerChallans.length})`,
                  icon: Truck,
                },
                {
                  id: "sales",
                  label: `Invoices (${selectedCustomerSales.length})`,
                  icon: ShoppingCart,
                },
                { id: "payments", label: "Payments", icon: CreditCard },
                {
                  id: "returns",
                  label: `Returns (${selectedCustomerReturns.length})`,
                  icon: RotateCcw,
                },
                {
                  id: "outstanding",
                  label: "Outstanding & Ledger",
                  icon: IndianRupee,
                },
                {
                  id: "activity",
                  label: `Activity (${selectedCustomer.activities?.length || 0})`,
                  icon: History,
                },
              ].map((tab) => {
                const Icon = tab.icon;
                const isActive = activeDetailTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setActiveDetailTab(tab.id as any)}
                    className={`flex items-center gap-2 py-3 px-3.5 text-xs sm:text-sm font-semibold border-b-2 whitespace-nowrap transition-colors cursor-pointer ${
                      isActive
                        ? "border-primary text-primary-text font-bold"
                        : "border-transparent text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {isLoadingDetailDocs && (
              <div className="p-3 rounded-xl bg-purple-50 text-purple-700 border border-purple-200 flex items-center gap-2 text-xs font-medium">
                <Loader2 className="w-4 h-4 animate-spin text-primary-text" />
                <span>Loading customer documents from Commerce service...</span>
              </div>
            )}

            {/* Tab 1: Overview */}
            {activeDetailTab === "overview" && (
              <div className="space-y-5">
                {/* 3 Overview Metric Highlights */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="p-4 sm:p-5 rounded-xl bg-purple-50/70 dark:bg-purple-950/30 border border-purple-100 dark:border-purple-800/50">
                    <p className="text-xs font-semibold text-purple-700 dark:text-purple-300 uppercase tracking-wider">
                      Total Invoiced
                    </p>
                    <p className="text-2xl font-bold text-purple-900 dark:text-purple-100 mt-1">
                      ₹
                      {selectedCustomerMetrics.totalSalesAmount.toLocaleString(
                        "en-IN",
                        { minimumFractionDigits: 2 },
                      )}
                    </p>
                    <p className="text-xs sm:text-[13px] text-purple-600 dark:text-purple-400 mt-1">
                      {selectedCustomerMetrics.totalSalesCount} invoices created
                    </p>
                  </div>

                  <div className="p-4 sm:p-5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-100 dark:border-emerald-800/50">
                    <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 uppercase tracking-wider">
                      Total Paid
                    </p>
                    <p className="text-2xl font-bold text-emerald-900 dark:text-emerald-100 mt-1">
                      ₹
                      {selectedCustomerMetrics.totalPaidAmount.toLocaleString(
                        "en-IN",
                        { minimumFractionDigits: 2 },
                      )}
                    </p>
                    <p className="text-xs sm:text-[13px] text-emerald-600 dark:text-emerald-400 mt-1">
                      Settled via{" "}
                      {selectedCustomer.preferredPaymentMethod || "Bank"}
                    </p>
                  </div>

                  <div className="p-4 sm:p-5 rounded-xl bg-rose-50/70 dark:bg-rose-950/30 border border-rose-100 dark:border-rose-800/50">
                    <p className="text-xs font-semibold text-rose-700 dark:text-rose-300 uppercase tracking-wider">
                      Current Outstanding
                    </p>
                    <p className="text-2xl font-bold text-rose-900 dark:text-rose-100 mt-1">
                      ₹
                      {selectedCustomerMetrics.outstandingAmount.toLocaleString(
                        "en-IN",
                        { minimumFractionDigits: 2 },
                      )}
                    </p>
                    <p className="text-xs sm:text-[13px] text-rose-600 dark:text-rose-400 mt-1">
                      Credit Limit: ₹
                      {(selectedCustomer.creditLimit || 0).toLocaleString("en-IN")}
                    </p>
                  </div>
                </div>

                {/* Sales & Collection Section as explicitly requested */}
                <div className="p-5 sm:p-6 rounded-2xl border border-purple-200 dark:border-purple-800 bg-gradient-to-r from-purple-50/70 via-indigo-50/40 to-white dark:from-purple-950/20 dark:to-slate-800 space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3.5 border-b border-purple-100 dark:border-purple-800/60">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-primary text-white flex items-center justify-center font-bold text-sm shadow-xs">
                        <UserCheck className="w-5 h-5" />
                      </div>
                      <div>
                        <h4 className="text-base font-bold text-slate-900 dark:text-white">
                          Sales &amp; Collection
                        </h4>
                        <p className="text-xs sm:text-sm text-slate-500">
                          Primary sales rep assignment, credit limits &amp;
                          Payment Due Period
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          handleOpenChangeRepModal(selectedCustomer)
                        }
                        className="h-9 px-3.5 rounded-xl border border-purple-300 dark:border-purple-700 bg-white dark:bg-purple-950/40 text-primary-text dark:text-purple-300 hover:bg-purple-50 text-xs sm:text-[13px] font-bold transition-all shadow-2xs flex items-center gap-1.5 cursor-pointer"
                      >
                        <UserCheck className="w-4 h-4" />
                        <span>
                          {selectedCustomerCollectionData?.rep
                            ? "Change Sales Rep"
                            : "Assign Sales Rep"}
                        </span>
                      </button>
                      {selectedCustomerCollectionData?.invoicesWithBalance &&
                        selectedCustomerCollectionData.invoicesWithBalance
                          .length > 0 && (
                          <button
                            type="button"
                            onClick={() => setActiveDetailTab("collections")}
                            className="h-9 px-3.5 rounded-xl bg-primary hover:bg-primary text-white text-xs sm:text-[13px] font-bold flex items-center gap-1.5 transition-all shadow-xs cursor-pointer"
                          >
                            <IndianRupee className="w-4 h-4" />
                            <span>
                              Collections (
                              {
                                selectedCustomerCollectionData
                                  .invoicesWithBalance.length
                              }
                              )
                            </span>
                          </button>
                        )}
                    </div>
                  </div>

                  {/* 4 Cards: Sales Rep, Outstanding, Credit Limit, Payment Due Period */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 text-sm">
                    {/* 1. Sales Representative */}
                    <div className="p-4 rounded-xl bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 shadow-2xs">
                      <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block">
                        Sales Representative
                      </span>
                      <div className="flex items-center gap-2.5 mt-2.5">
                        <div className="w-9 h-9 rounded-full bg-purple-100 text-primary-text flex items-center justify-center font-bold text-sm shrink-0">
                          {selectedCustomerCollectionData?.rep?.name?.charAt(
                            0,
                          ) || "U"}
                        </div>
                        <div>
                          <p className="font-bold text-slate-900 dark:text-white text-sm">
                            {selectedCustomerCollectionData?.rep?.name ||
                              "Unassigned"}
                          </p>
                          <p className="text-xs text-slate-500 font-medium">
                            {selectedCustomerCollectionData?.rep?.status ===
                            "Active"
                              ? "Sales Executive"
                              : "Inactive Rep"}
                            {selectedCustomer.salesRepresentativeType
                              ? ` • ${selectedCustomer.salesRepresentativeType}`
                              : ""}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* 2. Outstanding */}
                    <div className="p-4 rounded-xl bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 shadow-2xs">
                      <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block">
                        Outstanding
                      </span>
                      <p className="text-xl font-bold text-rose-600 mt-1.5">
                        ₹
                        {(
                          selectedCustomerCollectionData?.totalOutstanding || 0
                        ).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                      </p>
                      <p className="text-xs text-slate-500 font-medium mt-1">
                        Overdue: ₹
                        {(
                          selectedCustomerCollectionData?.overdueAmount || 0
                        ).toLocaleString("en-IN")}
                      </p>
                    </div>

                    {/* 3. Credit Limit */}
                    <div className="p-4 rounded-xl bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 shadow-2xs">
                      <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block">
                        Credit Limit
                      </span>
                      <p className="text-xl font-bold text-slate-900 dark:text-white mt-1.5">
                        ₹{(selectedCustomer.creditLimit || 0).toLocaleString("en-IN")}
                      </p>
                      <p className="text-xs text-emerald-600 font-semibold mt-1">
                        Available: ₹
                        {selectedCustomerMetrics.availableCredit.toLocaleString("en-IN")}
                      </p>
                    </div>

                    {/* 4. Payment Due Period */}
                    <div className="p-4 rounded-xl bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 shadow-2xs">
                      <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block">
                        Payment Due Period
                      </span>
                      <p className="text-xl font-bold text-slate-900 dark:text-white mt-1.5">
                        {selectedCustomer.paymentTerms || "30 Days"}
                      </p>
                      <p className="text-xs text-slate-500 font-medium mt-1">
                        Mode:{" "}
                        {selectedCustomer.preferredPaymentMethod ||
                          "Bank Transfer"}
                      </p>
                    </div>
                  </div>

                  {/* Customer's Invoices Table */}
                  <div className="pt-2">
                    <div className="flex items-center justify-between mb-2.5">
                      <span className="text-xs sm:text-[13px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                        Customer Invoices &amp; Assignments (
                        {selectedCustomerSales.length})
                      </span>
                      <button
                        type="button"
                        onClick={() => setActiveDetailTab("sales")}
                        className="text-xs sm:text-[13px] font-bold text-primary-text dark:text-purple-300 hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        <span>View All Invoices</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="rounded-xl border border-slate-200 dark:border-slate-700 overflow-x-auto bg-white dark:bg-slate-800">
                      <table className="w-full min-w-[540px] text-left border-collapse text-sm">
                        <thead>
                          <tr className="bg-slate-50 dark:bg-slate-700/60 border-b border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-bold uppercase text-xs tracking-wider">
                            <th className="py-3 px-4">Invoice</th>
                            <th className="py-3 px-4">Date</th>
                            <th className="py-3 px-4 text-right">Amount</th>
                            <th className="py-3 px-4 text-right">Paid</th>
                            <th className="py-3 px-4 text-right">Due</th>
                            <th className="py-3 px-4 text-center">Status</th>
                            <th className="py-3 px-4">Sales Rep</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                          {selectedCustomerSales.length === 0 ? (
                            <tr>
                              <td
                                colSpan={7}
                                className="py-8 text-center text-slate-400"
                              >
                                No sales invoices recorded for this customer
                                yet.
                              </td>
                            </tr>
                          ) : (
                            selectedCustomerSales.slice(0, 5).map((inv) => (
                              <tr
                                key={inv.id}
                                className="hover:bg-slate-50 dark:hover:bg-slate-700/40"
                              >
                                <td className="py-3 px-4 font-bold text-primary-text dark:text-purple-300">
                                  {inv.invoiceNo}
                                </td>
                                <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                                  {formatDate(inv.saleDate)}
                                </td>
                                <td className="py-3 px-4 text-right font-medium text-slate-800 dark:text-slate-200">
                                  ₹
                                  {inv.grandTotal.toLocaleString("en-IN", {
                                    minimumFractionDigits: 2,
                                  })}
                                </td>
                                <td className="py-3 px-4 text-right font-semibold text-emerald-600">
                                  ₹
                                  {inv.paidAmount.toLocaleString("en-IN", {
                                    minimumFractionDigits: 2,
                                  })}
                                </td>
                                <td className="py-3 px-4 text-right font-bold text-rose-600">
                                  ₹
                                  {inv.balance.toLocaleString("en-IN", {
                                    minimumFractionDigits: 2,
                                  })}
                                </td>
                                <td className="py-3 px-4 text-center">
                                  <span
                                    className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-bold ${
                                      inv.paymentStatus === "Paid"
                                        ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                        : inv.dueDate &&
                                            inv.dueDate < "2026-10-08"
                                          ? "bg-rose-50 text-rose-700 border border-rose-200"
                                          : "bg-amber-50 text-amber-700 border border-amber-200"
                                    }`}
                                  >
                                    {inv.dueDate &&
                                    inv.dueDate < "2026-10-08" &&
                                    inv.paymentStatus !== "Paid"
                                      ? "Overdue"
                                      : inv.paymentStatus === "Paid"
                                        ? "Paid"
                                        : "Due"}
                                  </span>
                                </td>
                                <td className="py-3 px-4">
                                  <div className="flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-300">
                                    <span>
                                      {inv.salesRepresentativeName ||
                                        selectedCustomerCollectionData?.rep
                                          ?.name ||
                                        "Unassigned"}
                                    </span>
                                  </div>
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>

                {/* Details Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Card: Profile & Contact */}
                  <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 space-y-3">
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
                      <Building2 className="w-4 h-4 text-primary-text" />
                      Company & Contact Information
                    </h4>
                    <div className="space-y-1 text-sm divide-y divide-slate-100 dark:divide-slate-700">
                      <div className="flex justify-between py-2">
                        <span className="text-slate-500">Full Name:</span>
                        <span className="font-semibold text-slate-800 dark:text-slate-200">
                          {selectedCustomer.name}
                        </span>
                      </div>
                      <div className="flex justify-between py-2">
                        <span className="text-slate-500">Company Name:</span>
                        <span className="font-semibold text-slate-800 dark:text-slate-200">
                          {selectedCustomer.company || "N/A"}
                        </span>
                      </div>
                      <div className="flex justify-between py-2">
                        <span className="text-slate-500">Phone:</span>
                        <span className="font-semibold text-slate-800 dark:text-slate-200">
                          {selectedCustomer.phone}
                        </span>
                      </div>
                      {selectedCustomer.alternatePhone && (
                        <div className="flex justify-between py-2">
                          <span className="text-slate-500">
                            WhatsApp Number:
                          </span>
                          <span className="font-semibold text-slate-800 dark:text-slate-200">
                            {selectedCustomer.alternatePhone}
                          </span>
                        </div>
                      )}
                      <div className="flex justify-between py-2">
                        <span className="text-slate-500">Email:</span>
                        <span className="font-semibold text-slate-800 dark:text-slate-200">
                          {selectedCustomer.email}
                        </span>
                      </div>
                      {selectedCustomer.gstNumber && (
                        <div className="flex justify-between py-2">
                          <span className="text-slate-500">GSTIN:</span>
                          <span className="font-semibold text-slate-800 dark:text-slate-200">
                            {selectedCustomer.gstNumber}
                          </span>
                        </div>
                      )}
                      {selectedCustomer.panNumber && (
                        <div className="flex justify-between py-2">
                          <span className="text-slate-500">PAN:</span>
                          <span className="font-semibold text-slate-800 dark:text-slate-200">
                            {selectedCustomer.panNumber}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Card: Credit & Addresses */}
                  <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 space-y-3">
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
                      <CreditCard className="w-4 h-4 text-primary-text" />
                      Credit Policy & Addresses
                    </h4>
                    <div className="space-y-1 text-sm divide-y divide-slate-100 dark:divide-slate-700">
                      <div className="flex justify-between py-2">
                        <span className="text-slate-500">
                          Payment Due Period:
                        </span>
                        <span className="font-semibold text-slate-800 dark:text-slate-200">
                          {selectedCustomer.paymentTerms}
                        </span>
                      </div>
                      <div className="flex justify-between py-2">
                        <span className="text-slate-500">Credit Limit:</span>
                        <span className="font-semibold text-slate-800 dark:text-slate-200">
                          ₹
                          {(selectedCustomer.creditLimit || 0).toLocaleString("en-IN")}
                        </span>
                      </div>
                      <div className="flex justify-between py-2">
                        <span className="text-slate-500">
                          Available Credit:
                        </span>
                        <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                          ₹
                          {selectedCustomerMetrics.availableCredit.toLocaleString("en-IN")}
                        </span>
                      </div>
                      <div className="py-2">
                        <span className="text-slate-500 block mb-1">
                          Billing Address:
                        </span>
                        <p className="font-medium text-slate-700 dark:text-slate-300 bg-slate-50 dark:bg-overlay p-2 rounded border border-slate-100 dark:border-slate-800">
                          {selectedCustomer.billingAddress ||
                            selectedCustomer.address}
                        </p>
                      </div>
                      {selectedCustomer.notes && (
                        <div className="py-2">
                          <span className="text-slate-500 block mb-1">
                            Internal Notes:
                          </span>
                          <p className="text-slate-600 dark:text-slate-400 italic">
                            "{selectedCustomer.notes}"
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Tab: Collections & Dues */}
            {activeDetailTab === "collections" && (
              <div className="space-y-4">
                {/* 4 Summary Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                  <div className="p-4 rounded-xl bg-purple-50/70 dark:bg-purple-950/30 border border-purple-100 dark:border-purple-800/50">
                    <p className="text-xs font-semibold text-purple-700 dark:text-purple-300 uppercase tracking-wider">
                      Total Outstanding
                    </p>
                    <p className="text-2xl font-bold text-purple-900 dark:text-purple-100 mt-1">
                      ₹
                      {(
                        selectedCustomerCollectionData?.totalOutstanding || 0
                      ).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                    </p>
                    <p className="text-xs text-purple-600 dark:text-purple-400 mt-1">
                      {selectedCustomerCollectionData?.invoicesWithBalance
                        .length || 0}{" "}
                      open balance invoices
                    </p>
                  </div>

                  <div className="p-4 rounded-xl bg-rose-50/70 dark:bg-rose-950/30 border border-rose-100 dark:border-rose-800/50">
                    <p className="text-xs font-semibold text-rose-700 dark:text-rose-300 uppercase tracking-wider">
                      Overdue Amount
                    </p>
                    <p className="text-2xl font-bold text-rose-900 dark:text-rose-100 mt-1">
                      ₹
                      {(
                        selectedCustomerCollectionData?.overdueAmount || 0
                      ).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                    </p>
                    <p className="text-xs text-rose-600 dark:text-rose-400 mt-1">
                      {selectedCustomerCollectionData?.overdueCount || 0}{" "}
                      overdue invoices
                    </p>
                  </div>

                  <div className="p-4 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-100 dark:border-emerald-800/50">
                    <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 uppercase tracking-wider">
                      Last Payment
                    </p>
                    <p className="text-lg font-bold text-emerald-900 dark:text-emerald-100 mt-1">
                      {selectedCustomerCollectionData?.lastPayment
                        ? `₹${(selectedCustomerCollectionData.lastPayment.amount || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}`
                        : "No payments yet"}
                    </p>
                    <p className="text-xs text-emerald-600 dark:text-emerald-400 mt-1">
                      {selectedCustomerCollectionData?.lastPayment
                        ? selectedCustomerCollectionData.lastPayment.paymentDate
                        : "None"}
                    </p>
                  </div>

                  <div className="p-4 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-100 dark:border-indigo-800/50">
                    <p className="text-xs font-semibold text-indigo-700 dark:text-indigo-300 uppercase tracking-wider">
                      Next Follow-up
                    </p>
                    <p className="text-lg font-bold text-indigo-900 dark:text-indigo-100 mt-1">
                      {selectedCustomerCollectionData?.nextFollowUpDate ||
                        "None Scheduled"}
                    </p>
                    <p className="text-xs text-indigo-600 dark:text-indigo-400 mt-1">
                      Rep:{" "}
                      {selectedCustomerCollectionData?.rep?.name ||
                        "Unassigned"}
                    </p>
                  </div>
                </div>

                {/* Outstanding Invoices List */}
                <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 overflow-hidden">
                  <div className="p-4 bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h4 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                        Receivable Invoices ({selectedCustomerSales.length})
                      </h4>
                      <p className="text-xs text-slate-500">
                        Invoices with due dates and calculated balance
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setIsDetailModalOpen(false);
                        navigate(
                          `/sale-management/sales/collections?search=${encodeURIComponent(selectedCustomer.name)}`,
                        );
                      }}
                      className="h-9 px-3.5 rounded-lg bg-primary hover:bg-primary text-white text-xs sm:text-[13px] font-bold flex items-center gap-1.5 transition-all shadow-xs cursor-pointer"
                    >
                      <IndianRupee className="w-3.5 h-3.5" />
                      <span>Open Collections Hub</span>
                    </button>
                  </div>

                  {selectedCustomerSales.length === 0 ? (
                    <div className="py-8 text-center text-slate-400 text-sm">
                      No invoices found for this customer.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[620px] text-left text-sm">
                        <thead className="bg-primary text-white font-bold uppercase text-xs tracking-wider">
                          <tr>
                            <th className="py-3 px-4">Invoice No</th>
                            <th className="py-3 px-4">Date</th>
                            <th className="py-3 px-4">Due Date</th>
                            <th className="py-3 px-4 text-right">
                              Invoice Total
                            </th>
                            <th className="py-3 px-4 text-right">
                              Paid Amount
                            </th>
                            <th className="py-3 px-4 text-right">
                              Outstanding
                            </th>
                            <th className="py-3 px-4 text-center">Status</th>
                            <th className="py-3 px-4 text-center">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                          {selectedCustomerSales.map((s) => {
                            const todayStr = "2026-10-08";
                            const paidAmt = s.paidAmount || 0;
                            const outstanding =
                              s.balance ??
                              Math.max(0, (s.grandTotal || 0) - paidAmt);
                            let statusLabel = "Paid";
                            let statusClass =
                              "bg-emerald-100 text-emerald-700 border-emerald-200";

                            if (outstanding > 0) {
                              if (s.dueDate && s.dueDate < todayStr) {
                                statusLabel = "Overdue";
                                statusClass =
                                  "bg-rose-100 text-rose-700 border-rose-200";
                              } else if (s.dueDate && s.dueDate === todayStr) {
                                statusLabel = "Due Today";
                                statusClass =
                                  "bg-amber-100 text-amber-700 border-amber-200";
                              } else {
                                statusLabel = "Upcoming";
                                statusClass =
                                  "bg-blue-100 text-blue-700 border-blue-200";
                              }
                            }

                            return (
                              <tr
                                key={s.id}
                                className="hover:bg-slate-50 dark:hover:bg-slate-800/60"
                              >
                                <td className="py-2.5 px-3 font-mono font-bold text-primary-text dark:text-purple-300">
                                  {s.invoiceNo}
                                </td>
                                <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">
                                  {formatDate(s.saleDate)}
                                </td>
                                <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">
                                  {s.dueDate || "N/A"}
                                </td>
                                <td className="py-2.5 px-3 text-right font-medium text-slate-800 dark:text-slate-200">
                                  ₹
                                  {(s.grandTotal || 0).toLocaleString("en-IN", {
                                    minimumFractionDigits: 2,
                                  })}
                                </td>
                                <td className="py-2.5 px-3 text-right text-emerald-600 font-medium">
                                  ₹
                                  {paidAmt.toLocaleString("en-IN", {
                                    minimumFractionDigits: 2,
                                  })}
                                </td>
                                <td className="py-2.5 px-3 text-right font-bold text-rose-600">
                                  ₹
                                  {outstanding.toLocaleString("en-IN", {
                                    minimumFractionDigits: 2,
                                  })}
                                </td>
                                <td className="py-2.5 px-3 text-center">
                                  <span
                                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${statusClass}`}
                                  >
                                    {statusLabel}
                                  </span>
                                </td>
                                <td className="py-2.5 px-3 text-center">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setIsDetailModalOpen(false);
                                      navigate(
                                        `/sale-management/sales/collections?search=${encodeURIComponent(s.invoiceNo)}`,
                                      );
                                    }}
                                    className="px-2 py-1 rounded bg-purple-50 hover:bg-purple-100 text-primary-text font-semibold text-[11px] border border-purple-200 transition-colors cursor-pointer"
                                  >
                                    {outstanding > 0 ? "Collect" : "View"}
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                {/* Follow-up & Promises History */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Follow-up History */}
                  <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 space-y-3">
                    <h4 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
                      <Clock className="w-4 h-4 text-primary-text" />
                      Collection Follow-ups (
                      {selectedCustomerCollectionData?.followUps.length || 0})
                    </h4>
                    {selectedCustomerCollectionData?.followUps.length === 0 ? (
                      <p className="text-xs text-slate-400 py-3 text-center">
                        No follow-ups recorded yet
                      </p>
                    ) : (
                      <div className="space-y-2.5 max-h-48 overflow-y-auto">
                        {selectedCustomerCollectionData?.followUps.map((f) => (
                          <div
                            key={f.id}
                            className="p-2.5 rounded-lg bg-slate-50 dark:bg-overlay border border-slate-100 dark:border-slate-700 text-xs"
                          >
                            <div className="flex items-center justify-between gap-1 flex-wrap">
                              <span className="font-semibold text-slate-800 dark:text-slate-200">
                                {f.date ? String(f.date).split("T")[0] : "-"}
                              </span>
                              <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-purple-100 text-primary-text">
                                {f.title}
                              </span>
                            </div>
                            {(f.details || f.subtitle) && (
                              <p className="text-slate-600 dark:text-slate-400 mt-1 italic">
                                "{f.details || f.subtitle}"
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Promises to Pay */}
                  <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 space-y-3">
                    <h4 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
                      <IndianRupee className="w-4 h-4 text-primary-text" />
                      Promises to Pay (
                      {selectedCustomerCollectionData?.promises.length || 0})
                    </h4>
                    {selectedCustomerCollectionData?.promises.length === 0 ? (
                      <p className="text-xs text-slate-400 py-3 text-center">
                        No promises recorded yet
                      </p>
                    ) : (
                      <div className="space-y-2.5 max-h-48 overflow-y-auto">
                        {selectedCustomerCollectionData?.promises.map((p) => (
                          <div
                            key={p.id}
                            className="p-2.5 rounded-lg bg-slate-50 dark:bg-overlay border border-slate-100 dark:border-slate-700 text-xs"
                          >
                            <div className="flex items-center justify-between gap-1 flex-wrap">
                              <span className="font-bold text-slate-800 dark:text-slate-200">
                                {p.title}
                              </span>
                              {p.subtitle && (
                                <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-purple-100 text-primary-text">
                                  {p.subtitle}
                                </span>
                              )}
                            </div>
                            <p className="text-slate-600 dark:text-slate-400 mt-1">
                              Date:{" "}
                              <span className="font-semibold">
                                {p.date ? String(p.date).split("T")[0] : "-"}
                              </span>
                            </p>
                            {p.details && (
                              <p className="text-slate-500 italic mt-0.5">
                                "{p.details}"
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Tab: Quotations */}
            {activeDetailTab === "quotations" && (
              <div className="space-y-3 overflow-x-auto">
                {selectedCustomerQuotations.length === 0 ? (
                  <div className="py-12 text-center text-slate-400">
                    <FileText className="w-10 h-10 mx-auto text-slate-300 mb-2" />
                    <p className="text-sm font-medium">
                      No quotations recorded for this customer yet
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setIsDetailModalOpen(false);
                        navigate("/sale-management/sales/quotation");
                      }}
                      className="mt-3 px-4 py-2 rounded-xl bg-primary hover:bg-primary text-white text-xs sm:text-[13px] font-bold shadow-sm"
                    >
                      + Create Quotation
                    </button>
                  </div>
                ) : (
                  <table className="w-full text-left text-sm">
                    <thead className="bg-primary text-white font-bold uppercase text-xs tracking-wider">
                      <tr>
                        <th className="py-3 px-4 text-white">Quotation No</th>
                        <th className="py-3 px-4 text-white">Date</th>
                        <th className="py-3 px-4 text-white">Valid Until</th>
                        <th className="py-3 px-4 text-right text-white">
                          Amount
                        </th>
                        <th className="py-3 px-4 text-center text-white">
                          Status
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {selectedCustomerQuotations.map((q) => (
                        <tr key={q.id} className="hover:bg-slate-50">
                          <td className="py-2.5 px-3 font-mono font-bold text-primary-text">
                            {q.quotationNo}
                          </td>
                          <td className="py-2.5 px-3 text-slate-600">
                            {formatDate(q.date)}
                          </td>
                          <td className="py-2.5 px-3 text-slate-600">
                            {q.validUntil}
                          </td>
                          <td className="py-2.5 px-3 text-right font-bold text-slate-900">
                            ₹
                            {Number(q.amount || 0).toLocaleString("en-IN", {
                              minimumFractionDigits: 2,
                            })}
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-50 text-primary-text border border-purple-200">
                              {q.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            )}

            {/* Tab: Proformas */}
            {activeDetailTab === "proformas" && (
              <div className="space-y-3 overflow-x-auto">
                {selectedCustomerProformas.length === 0 ? (
                  <div className="py-12 text-center text-slate-400">
                    <FileSpreadsheet className="w-10 h-10 mx-auto text-slate-300 mb-2" />
                    <p className="text-sm font-medium">
                      No proforma invoices found for this customer
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setIsDetailModalOpen(false);
                        navigate("/sale-management/sales/proforma");
                      }}
                      className="mt-3 px-4 py-2 rounded-xl bg-primary hover:bg-primary text-white text-xs sm:text-[13px] font-bold shadow-sm"
                    >
                      + Create Proforma Invoice
                    </button>
                  </div>
                ) : (
                  <table className="w-full text-left text-sm">
                    <thead className="bg-primary text-white font-bold uppercase text-xs tracking-wider">
                      <tr>
                        <th className="py-3 px-4 text-white">Proforma No</th>
                        <th className="py-3 px-4 text-white">Date</th>
                        <th className="py-3 px-4 text-white">Valid Until</th>
                        <th className="py-3 px-4 text-right text-white">
                          Amount
                        </th>
                        <th className="py-3 px-4 text-center text-white">
                          Status
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {selectedCustomerProformas.map((p: any) => (
                        <tr key={p.id} className="hover:bg-slate-50">
                          <td className="py-2.5 px-3 font-mono font-bold text-primary-text">
                            {p.proformaNo}
                          </td>
                          <td className="py-2.5 px-3 text-slate-600">
                            {formatDate(p.date)}
                          </td>
                          <td className="py-2.5 px-3 text-slate-600">
                            {p.validUntil}
                          </td>
                          <td className="py-2.5 px-3 text-right font-bold text-slate-900">
                            ₹
                            {Number(p.amount || 0).toLocaleString("en-IN", {
                              minimumFractionDigits: 2,
                            })}
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                              {p.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            )}

            {/* Tab: Sale Orders */}
            {activeDetailTab === "orders" && (
              <div className="space-y-3 overflow-x-auto">
                {selectedCustomerOrders.length === 0 ? (
                  <div className="py-12 text-center text-slate-400">
                    <ShoppingBag className="w-10 h-10 mx-auto text-slate-300 mb-2" />
                    <p className="text-sm font-medium">
                      No sales orders found for this customer
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setIsDetailModalOpen(false);
                        navigate("/sale-management/sales/sale-order");
                      }}
                      className="mt-3 px-4 py-2 rounded-xl bg-primary hover:bg-primary text-white text-xs sm:text-[13px] font-bold shadow-sm"
                    >
                      + Create Sales Order
                    </button>
                  </div>
                ) : (
                  <table className="w-full text-left text-sm">
                    <thead className="bg-primary text-white font-bold uppercase text-xs tracking-wider">
                      <tr>
                        <th className="py-3 px-4 text-white">Order No</th>
                        <th className="py-3 px-4 text-white">Order Date</th>
                        <th className="py-3 px-4 text-white">Due Date</th>
                        <th className="py-3 px-4 text-right text-white">
                          Total Amount
                        </th>
                        <th className="py-3 px-4 text-right text-white">
                          Balance
                        </th>
                        <th className="py-3 px-4 text-center text-white">
                          Status
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {selectedCustomerOrders.map((o: any) => (
                        <tr key={o.id} className="hover:bg-slate-50">
                          <td className="py-2.5 px-3 font-mono font-bold text-primary-text">
                            {o.orderNo}
                          </td>
                          <td className="py-2.5 px-3 text-slate-600">
                            {formatDate(o.orderDate)}
                          </td>
                          <td className="py-2.5 px-3 text-slate-600">
                            {formatDate(o.dueDate)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-bold text-slate-900">
                            ₹
                            {Number(o.amount || 0).toLocaleString("en-IN", {
                              minimumFractionDigits: 2,
                            })}
                          </td>
                          <td className="py-2.5 px-3 text-right text-rose-600 font-semibold">
                            ₹
                            {Number(o.balance || 0).toLocaleString("en-IN", {
                              minimumFractionDigits: 2,
                            })}
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                              {o.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            )}

            {/* Tab: Delivery Challans */}
            {activeDetailTab === "challans" && (
              <div className="space-y-3 overflow-x-auto">
                {selectedCustomerChallans.length === 0 ? (
                  <div className="py-12 text-center text-slate-400">
                    <Truck className="w-10 h-10 mx-auto text-slate-300 mb-2" />
                    <p className="text-sm font-medium">
                      No delivery challans recorded for this customer
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setIsDetailModalOpen(false);
                        navigate("/sale-management/sales/delivery-challan");
                      }}
                      className="mt-3 px-4 py-2 rounded-xl bg-primary hover:bg-primary text-white text-xs sm:text-[13px] font-bold shadow-sm"
                    >
                      + Create Delivery Challan
                    </button>
                  </div>
                ) : (
                  <table className="w-full text-left text-sm">
                    <thead className="bg-primary text-white font-bold uppercase text-xs tracking-wider">
                      <tr>
                        <th className="py-3 px-4 text-white">Challan No</th>
                        <th className="py-3 px-4 text-white">Date</th>
                        <th className="py-3 px-4 text-white">Vehicle</th>
                        <th className="py-3 px-4 text-right text-white">
                          Amount
                        </th>
                        <th className="py-3 px-4 text-center text-white">
                          Status
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {selectedCustomerChallans.map((c: any) => (
                        <tr key={c.id} className="hover:bg-slate-50">
                          <td className="py-2.5 px-3 font-mono font-bold text-primary-text">
                            {c.challanNo}
                          </td>
                          <td className="py-2.5 px-3 text-slate-600">
                            {formatDate(c.invoiceDate)}
                          </td>
                          <td className="py-2.5 px-3 text-slate-600">
                            {c.vehicleNo || "-"}
                          </td>
                          <td className="py-2.5 px-3 text-right font-bold text-slate-900">
                            ₹
                            {Number(c.amount || 0).toLocaleString("en-IN", {
                              minimumFractionDigits: 2,
                            })}
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                              {c.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            )}

            {/* Tab 2: Sales Invoices */}
            {activeDetailTab === "sales" && (
              <div className="space-y-3 overflow-x-auto">
                {selectedCustomerSales.length === 0 ? (
                  <div className="py-12 text-center text-slate-400">
                    <ShoppingCart className="w-10 h-10 mx-auto text-slate-300 mb-2" />
                    <p className="text-sm font-medium">
                      No sales recorded for this customer yet
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setIsDetailModalOpen(false);
                        navigate(
                          `/sale-management/sales/sale?customerId=${selectedCustomer.id}&createSale=true`,
                          { state: { preselectedCustomer: selectedCustomer } },
                        );
                      }}
                      className="mt-3 px-4 py-2 rounded-xl bg-primary hover:bg-primary text-white text-xs sm:text-[13px] font-bold shadow-sm"
                    >
                      + Create First Sale
                    </button>
                  </div>
                ) : (
                  <table className="w-full text-left text-sm">
                    <thead className="bg-primary text-white font-bold uppercase text-xs tracking-wider">
                      <tr>
                        <th className="py-3 px-4 text-white">Invoice No</th>
                        <th className="py-3 px-4 text-white">Date</th>
                        <th className="py-3 px-4 text-white">Items</th>
                        <th className="py-3 px-4 text-right text-white">
                          Grand Total
                        </th>
                        <th className="py-3 px-4 text-right text-white">
                          Paid
                        </th>
                        <th className="py-3 px-4 text-right text-white">
                          Balance
                        </th>
                        <th className="py-3 px-4 text-center text-white">
                          Payment Status
                        </th>
                        <th className="py-3 px-4 text-center text-white">
                          Status
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                      {selectedCustomerSales.map((sale) => (
                        <tr
                          key={sale.id}
                          className="hover:bg-slate-50 dark:hover:bg-slate-800/60"
                        >
                          <td className="py-2.5 px-3 font-mono font-bold text-primary-text dark:text-purple-300">
                            {sale.invoiceNo}
                          </td>
                          <td className="py-2.5 px-3 text-slate-600">
                            {formatDate(sale.saleDate)}
                          </td>
                          <td className="py-2.5 px-3 text-slate-600">
                            {sale.items.length} items
                          </td>
                          <td className="py-2.5 px-3 text-right font-semibold text-slate-900 dark:text-white">
                            ₹
                            {sale.grandTotal.toLocaleString("en-IN", {
                              minimumFractionDigits: 2,
                            })}
                          </td>
                          <td className="py-2.5 px-3 text-right text-emerald-600 font-medium">
                            ₹
                            {(sale.paidAmount || 0).toLocaleString("en-IN", {
                              minimumFractionDigits: 2,
                            })}
                          </td>
                          <td className="py-2.5 px-3 text-right text-rose-600 font-bold">
                            ₹
                            {(sale.balance || 0).toLocaleString("en-IN", {
                              minimumFractionDigits: 2,
                            })}
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                sale.paymentStatus === "Paid"
                                  ? "bg-emerald-100 text-emerald-700"
                                  : sale.paymentStatus === "Partial"
                                    ? "bg-amber-100 text-amber-700"
                                    : "bg-rose-100 text-rose-700"
                              }`}
                            >
                              {sale.paymentStatus}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            <span className="text-[11px] text-slate-500">
                              {sale.saleStatus}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            )}

            {/* Tab 3: Payments */}
            {activeDetailTab === "payments" && (
              <div className="space-y-3 overflow-x-auto">
                {selectedCustomerSales.filter((s) => (s.paidAmount || 0) > 0)
                  .length === 0 ? (
                  <div className="py-12 text-center text-slate-400">
                    <CreditCard className="w-10 h-10 mx-auto text-slate-300 mb-2" />
                    <p className="text-sm font-medium">
                      No payments received yet
                    </p>
                  </div>
                ) : (
                  <table className="w-full text-left text-sm">
                    <thead className="bg-primary text-white font-bold uppercase text-xs tracking-wider">
                      <tr>
                        <th className="py-3 px-4 text-white">Invoice No</th>
                        <th className="py-3 px-4 text-white">Payment Date</th>
                        <th className="py-3 px-4 text-white">
                          Payment Method
                        </th>
                        <th className="py-3 px-4 text-right text-white">
                          Total Invoice
                        </th>
                        <th className="py-3 px-4 text-right text-white">
                          Amount Settled
                        </th>
                        <th className="py-3 px-4 text-center text-white">
                          Status
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                      {selectedCustomerSales
                        .filter((s) => (s.paidAmount || 0) > 0)
                        .map((sale) => (
                          <tr
                            key={sale.id}
                            className="hover:bg-slate-50 dark:hover:bg-slate-800/60"
                          >
                            <td className="py-2.5 px-3 font-mono font-bold text-primary-text dark:text-purple-300">
                              {sale.invoiceNo}
                            </td>
                            <td className="py-2.5 px-3 text-slate-600">
                              {formatDate(sale.saleDate)}
                            </td>
                            <td className="py-2.5 px-3 font-medium text-slate-700 dark:text-slate-200">
                              {sale.paymentMethod || "Bank Transfer"}
                            </td>
                            <td className="py-2.5 px-3 text-right text-slate-500">
                              ₹
                              {sale.grandTotal.toLocaleString("en-IN", {
                                minimumFractionDigits: 2,
                              })}
                            </td>
                            <td className="py-2.5 px-3 text-right font-bold text-emerald-600">
                              ₹
                              {(sale.paidAmount || 0).toLocaleString("en-IN", {
                                minimumFractionDigits: 2,
                              })}
                            </td>
                            <td className="py-2.5 px-3 text-center">
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700">
                                {sale.paymentStatus}
                              </span>
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                )}
              </div>
            )}

            {/* Tab 4: Sales Returns */}
            {activeDetailTab === "returns" && (
              <div className="space-y-3 overflow-x-auto">
                {selectedCustomerReturns.length === 0 ? (
                  <div className="py-12 text-center text-slate-400">
                    <RotateCcw className="w-10 h-10 mx-auto text-slate-300 mb-2" />
                    <p className="text-sm font-medium">
                      No sales return requests for this customer
                    </p>
                  </div>
                ) : (
                  <table className="w-full text-left text-sm">
                    <thead className="bg-primary text-white font-bold uppercase text-xs tracking-wider">
                      <tr>
                        <th className="py-3 px-4 text-white">Return No</th>
                        <th className="py-3 px-4 text-white">Invoice No</th>
                        <th className="py-3 px-4 text-white">Date</th>
                        <th className="py-3 px-4 text-white">Items</th>
                        <th className="py-3 px-4 text-right text-white">
                          Return Amount
                        </th>
                        <th className="py-3 px-4 text-center text-white">
                          Refund Status
                        </th>
                        <th className="py-3 px-4 text-center text-white">
                          Return Status
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-700">
                      {selectedCustomerReturns.map((ret) => (
                        <tr
                          key={ret.id}
                          className="hover:bg-slate-50 dark:hover:bg-slate-800/60"
                        >
                          <td className="py-2.5 px-3 font-mono font-bold text-rose-600">
                            {ret.returnNo}
                          </td>
                          <td className="py-2.5 px-3 font-mono text-slate-700 dark:text-slate-300">
                            {ret.invoiceNo}
                          </td>
                          <td className="py-2.5 px-3 text-slate-600">
                            {formatDate(ret.returnDate)}
                          </td>
                          <td className="py-2.5 px-3 text-slate-600">
                            {ret.items.length} items
                          </td>
                          <td className="py-2.5 px-3 text-right font-bold text-rose-600">
                            ₹
                            {ret.returnAmount.toLocaleString("en-IN", {
                              minimumFractionDigits: 2,
                            })}
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                              {ret.refundStatus}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-center">
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700">
                              {ret.returnStatus}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            )}

            {/* Tab 5: Outstanding & Ledger */}
            {activeDetailTab === "outstanding" &&
              (() => {
                const liveLedger = customerLedgerMap[selectedCustomer.id];
                const openingBal = liveLedger
                  ? liveLedger.openingBalance
                  : selectedCustomer.openingBalance || 0;
                const totalSalesVal = liveLedger
                  ? liveLedger.totalSales
                  : selectedCustomerMetrics.totalSalesAmount;
                const totalPaidVal = liveLedger
                  ? liveLedger.paidAmount
                  : selectedCustomerMetrics.totalPaidAmount;
                const creditNotesVal = liveLedger
                  ? liveLedger.creditNotes
                  : selectedCustomerMetrics.totalReturnAmount;
                const netDueVal = liveLedger
                  ? liveLedger.outstandingAmount
                  : selectedCustomerMetrics.outstandingAmount;
                const creditLimitVal = liveLedger
                  ? liveLedger.creditLimit
                  : selectedCustomer.creditLimit || 0;
                const availableCreditVal =
                  (liveLedger as any)?.availableCredit ??
                  Math.max(0, creditLimitVal - netDueVal);
                const utilPercentVal =
                  creditLimitVal > 0
                    ? Math.min(100, (netDueVal / creditLimitVal) * 100)
                    : 0;

                return (
                  <div className="space-y-4">
                    {isLoadingLedger && !liveLedger && (
                      <div className="p-3 rounded-xl bg-purple-50 text-purple-700 border border-purple-200 flex items-center gap-2 text-xs sm:text-sm font-medium">
                        <Loader2 className="w-4 h-4 animate-spin text-primary-text" />
                        <span>
                          Loading live ledger from Commerce service...
                        </span>
                      </div>
                    )}

                    {/* Outstanding Breakdown Card */}
                    <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 space-y-3">
                      <h4 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span>Outstanding Account Ledger</span>
                          {liveLedger && (
                            <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                              Synced Live
                            </span>
                          )}
                        </div>
                        <span className="text-rose-600 font-bold text-base">
                          Net Due: ₹
                          {netDueVal.toLocaleString("en-IN", {
                            minimumFractionDigits: 2,
                          })}
                        </span>
                      </h4>

                      <div className="space-y-2 text-sm divide-y divide-slate-100 dark:divide-slate-700">
                        <div className="flex justify-between py-1.5">
                          <span className="text-slate-500">
                            Opening Balance:
                          </span>
                          <span className="font-semibold text-slate-800 dark:text-slate-200">
                            ₹
                            {openingBal.toLocaleString("en-IN", {
                              minimumFractionDigits: 2,
                            })}
                          </span>
                        </div>
                        <div className="flex justify-between py-1.5">
                          <span className="text-slate-500">
                            (+) Total Invoiced Sales:
                          </span>
                          <span className="font-semibold text-purple-700 dark:text-purple-300">
                            ₹
                            {totalSalesVal.toLocaleString("en-IN", {
                              minimumFractionDigits: 2,
                            })}
                          </span>
                        </div>
                        <div className="flex justify-between py-1.5">
                          <span className="text-slate-500">
                            (-) Total Payments Received:
                          </span>
                          <span className="font-semibold text-emerald-600">
                            ₹
                            {totalPaidVal.toLocaleString("en-IN", {
                              minimumFractionDigits: 2,
                            })}
                          </span>
                        </div>
                        {creditNotesVal > 0 && (
                          <div className="flex justify-between py-1.5">
                            <span className="text-slate-500">
                              (-) Sales Returns / Credit Notes:
                            </span>
                            <span className="font-semibold text-blue-600">
                              ₹
                              {creditNotesVal.toLocaleString("en-IN", {
                                minimumFractionDigits: 2,
                              })}
                            </span>
                          </div>
                        )}
                        <div className="flex justify-between py-2 font-bold text-sm bg-slate-50 dark:bg-overlay px-2 rounded">
                          <span className="text-slate-900 dark:text-white">
                            Current Balance Receivable:
                          </span>
                          <span className="text-rose-600">
                            ₹
                            {netDueVal.toLocaleString("en-IN", {
                              minimumFractionDigits: 2,
                            })}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Credit Risk Meter */}
                    <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 space-y-2">
                      <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
                        <span>Credit Limit Utilization</span>
                        <span>
                          {utilPercentVal.toFixed(1)}% of ₹
                          {creditLimitVal.toLocaleString("en-IN")}
                        </span>
                      </div>
                      <div className="w-full bg-slate-200 dark:bg-slate-700 h-2.5 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            utilPercentVal > 90
                              ? "bg-rose-500"
                              : utilPercentVal > 60
                                ? "bg-amber-500"
                                : "bg-emerald-500"
                          }`}
                          style={{ width: `${utilPercentVal}%` }}
                        />
                      </div>
                      <div className="flex justify-between text-[11px] text-slate-500">
                        <span>
                          Available Credit: ₹
                          {availableCreditVal.toLocaleString("en-IN")}
                        </span>
                        <span>
                          Risk Level:{" "}
                          <strong
                            className={
                              utilPercentVal > 90
                                ? "text-rose-600"
                                : utilPercentVal > 60
                                  ? "text-amber-600"
                                  : "text-emerald-600"
                            }
                          >
                            {utilPercentVal > 90
                              ? "High"
                              : utilPercentVal > 60
                                ? "Moderate"
                                : "Low / Healthy"}
                          </strong>
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })()}

            {/* Tab 6: Activity Timeline */}
            {activeDetailTab === "activity" &&
              (() => {
                const liveActivities =
                  customerLedgerMap[selectedCustomer.id]?.activities;
                const activitiesToDisplay =
                  liveActivities && liveActivities.length > 0
                    ? liveActivities.map((a) => ({
                        id: a.id,
                        action: a.action,
                        details: a.details,
                        date: a.date,
                        user: a.user,
                        referenceNo: a.referenceNo,
                        type: a.type,
                        debit: a.debit,
                        credit: a.credit,
                      }))
                    : selectedCustomer.activities || [];

                return (
                  <div className="space-y-4">
                    {isLoadingLedger && !liveActivities && (
                      <div className="p-3 rounded-xl bg-purple-50 text-purple-700 border border-purple-200 flex items-center gap-2 text-xs sm:text-sm font-medium">
                        <Loader2 className="w-4 h-4 animate-spin text-primary-text" />
                        <span>
                          Loading activity timeline from Commerce service...
                        </span>
                      </div>
                    )}

                    {activitiesToDisplay.length === 0 ? (
                      <div className="py-12 text-center text-slate-400">
                        <History className="w-10 h-10 mx-auto text-slate-300 mb-2" />
                        <p className="text-sm font-medium">
                          No activity logged yet
                        </p>
                      </div>
                    ) : (
                      <div className="relative pl-6 space-y-4 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200 dark:before:bg-slate-700">
                        {activitiesToDisplay.map((act: any) => (
                          <div
                            key={act.id}
                            className="relative flex items-start gap-3 text-sm"
                          >
                            <div className="absolute -left-6 top-1 w-3.5 h-3.5 rounded-full bg-primary border-2 border-white dark:border-slate-800" />
                            <div className="flex-1 bg-slate-50 dark:bg-slate-800/80 p-3 rounded-xl border border-slate-200/70 dark:border-slate-700">
                              <div className="flex items-center justify-between gap-2 flex-wrap">
                                <div className="flex items-center gap-2">
                                  <span className="font-bold text-slate-900 dark:text-white">
                                    {act.action}
                                  </span>
                                  {act.referenceNo && (
                                    <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300">
                                      {act.referenceNo}
                                    </span>
                                  )}
                                </div>
                                <span className="text-[10px] text-slate-400 font-mono">
                                  {new Date(act.date).toLocaleString()}
                                </span>
                              </div>
                              <p className="text-slate-600 dark:text-slate-300 mt-1">
                                {act.details}
                              </p>
                              <div className="flex items-center justify-between gap-2 mt-2 pt-1.5 border-t border-slate-100 dark:border-slate-700/60 flex-wrap">
                                {act.user ? (
                                  <p className="text-[10px] text-slate-400 font-medium">
                                    By: {act.user}
                                  </p>
                                ) : (
                                  <span />
                                )}
                                <div className="flex items-center gap-1.5">
                                  {Number(act.debit) > 0 && (
                                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200">
                                      Debit: ₹
                                      {Number(act.debit).toLocaleString(
                                        "en-IN",
                                        { minimumFractionDigits: 2 },
                                      )}
                                    </span>
                                  )}
                                  {Number(act.credit) > 0 && (
                                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                                      Credit: ₹
                                      {Number(act.credit).toLocaleString(
                                        "en-IN",
                                        { minimumFractionDigits: 2 },
                                      )}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })()}

            {/* Detail Footer */}
            <div className="pt-4 flex flex-col-reverse sm:flex-row justify-end items-stretch sm:items-center gap-2.5 sm:gap-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setIsDetailModalOpen(false)}
                className="h-10 px-5 rounded-xl border border-slate-200 hover:border-slate-300 text-xs sm:text-[13px] font-bold text-slate-600 hover:bg-slate-50 hover:text-slate-800 transition-all cursor-pointer shadow-2xs flex items-center justify-center gap-2"
              >
                <ArrowLeft className="w-4 h-4 text-slate-500" />
                <span>Back to Customers</span>
              </button>
            </div>
          </div>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* CHANGE SALES REPRESENTATIVE MODAL                            */}
      {/* ============================================================ */}
      {changeRepTargetCustomer && (
        <Modal
          isOpen={isChangeRepModalOpen}
          onClose={() => {
            setIsChangeRepModalOpen(false);
            setChangeRepTargetCustomer(null);
          }}
          title="Assign Sales Representative to Customer"
          subtitle="Representative is assigned to the customer account and automatically cascades to all open invoices"
          maxWidth="md"
          headerGradient={true}
          showBackIcon={true}
          hideCloseButton={true}
          onBack={() => {
            setIsChangeRepModalOpen(false);
            setChangeRepTargetCustomer(null);
          }}
        >
          <form
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              handleSaveCustomerRepAssignment();
            }}
            className="space-y-4 p-2 text-xs pt-1"
          >
            <div>
              <div data-field="customer">
                <CustomerSearchableSelect
                  label="Customer"
                  required
                  value={changeRepTargetCustomer.id}
                  selectedCustomer={{
                    id: changeRepTargetCustomer.id,
                    name: changeRepTargetCustomer.name,
                    company: changeRepTargetCustomer.company,
                    customerCode: changeRepTargetCustomer.customerCode,
                    phone: changeRepTargetCustomer.phone,
                    outstandingBalance:
                      customerLedgerMap[changeRepTargetCustomer.id]?.outstandingAmount ??
                      changeRepTargetCustomer.outstandingAmount,
                  }}
                  onChange={(custId, apiCust) => {
                    repAssignFE.clearError("customer");
                    if (!custId) {
                      return;
                    }
                    const nextCustomer =
                      liveCustomers.find((c) => c.id === custId) ||
                      (apiCust ? mapApiCustomerToSalesCustomer(apiCust) : null);
                    if (nextCustomer) {
                      setChangeRepTargetCustomer(nextCustomer);
                      setSelectedRepIdForCustomer(nextCustomer.salesRepresentativeId || "");
                      setSelectedRepNameForCustomer(nextCustomer.salesRepresentativeName || "");
                      setRepAssignmentType(nextCustomer.salesRepresentativeType || "Primary");
                      setRepEffectiveFrom(
                        nextCustomer.assignedDate || new Date().toISOString().split("T")[0],
                      );
                      setRepAssignmentNotes(nextCustomer.assignmentNotes || "");
                    }
                  }}
                  allowClear={false}
                  placeholder="Select or search customer..."
                />
              </div>
              <FormError message={repAssignFE.errors.customer} />
            </div>

            <div>
              <FormLabel required>Sales Representative</FormLabel>
              <div data-field="rep">
                <SalesRepSearchableSelect
                  value={selectedRepIdForCustomer}
                  availableReps={availableSalesReps}
                  isLoading={isSalesRepsLoading}
                  onChange={(val, repObj) => {
                    setSelectedRepIdForCustomer(val);
                    setSelectedRepNameForCustomer(repObj?.name || "");
                    repAssignFE.clearError("rep");
                  }}
                  placeholder="Select sales representative..."
                />
              </div>
              <FormError message={repAssignFE.errors.rep} />
            </div>

            <div>
              <FormLabel>Assignment Type</FormLabel>
              <div className="flex flex-wrap items-center gap-4 sm:gap-6 min-h-11 py-2 px-4 bg-white rounded-xl border border-slate-200">
                <label className="flex items-center gap-2 cursor-pointer font-medium text-slate-700 text-xs sm:text-[13px]">
                  <input
                    type="radio"
                    name="customerAssignType"
                    checked={repAssignmentType === "Primary"}
                    onChange={() => setRepAssignmentType("Primary")}
                    className="accent-primary focus:ring-primary"
                  />
                  <span>Primary Rep</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer font-medium text-slate-700 text-xs sm:text-[13px]">
                  <input
                    type="radio"
                    name="customerAssignType"
                    checked={repAssignmentType === "Temporary"}
                    onChange={() => setRepAssignmentType("Temporary")}
                    className="accent-primary focus:ring-primary"
                  />
                  <span>Temporary Rep</span>
                </label>
              </div>
            </div>

            <div>
              <FormLabel>Effective From</FormLabel>
              <DateInput
                value={repEffectiveFrom}
                onChange={(v) =>
                  ((e) => {
                    setRepEffectiveFrom(e.target.value);
                    repAssignFE.clearError("effectiveFrom");
                  })({ target: { value: v } } as any)
                }
                data-field="effectiveFrom"
              />
              <FormError message={repAssignFE.errors.effectiveFrom} />
            </div>

            <div>
              <FormLabel>Notes</FormLabel>
              <textarea
                rows={2}
                value={repAssignmentNotes}
                onChange={(e) => setRepAssignmentNotes(e.target.value)}
                placeholder="Enter assignment notes or transition instructions..."
                className={FORM_TEXTAREA_CLS}
              />
            </div>

            <div className="pt-3 flex justify-end gap-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => {
                  setIsChangeRepModalOpen(false);
                  setChangeRepTargetCustomer(null);
                }}
                className="h-9 px-4 rounded-xl border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isAssignSubmitting}
                className="h-9 px-5 rounded-xl bg-primary hover:bg-primary disabled:opacity-50 text-white text-xs font-bold shadow-md shadow-primary/20 cursor-pointer flex items-center gap-1.5"
              >
                {isAssignSubmitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
                <span>{isAssignSubmitting ? "Assigning..." : "Assign"}</span>
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* ============================================================ */}
      {/* BULK UPLOAD CUSTOMERS MODAL                                 */}
      {/* ============================================================ */}
      <Modal
        isOpen={isBulkUploadModalOpen}
        onClose={() => {
          if (!isProcessingBulkUpload) {
            setIsBulkUploadModalOpen(false);
            setBulkFile(null);
            setBulkParsedCustomers([]);
            setBulkUploadResult(null);
          }
        }}
        headerGradient
        showBackIcon
        onBack={() => {
          if (!isProcessingBulkUpload) {
            setIsBulkUploadModalOpen(false);
            setBulkFile(null);
            setBulkParsedCustomers([]);
            setBulkUploadResult(null);
          }
        }}
        title="Bulk Upload Customers"
        subtitle="Import multiple customers at once via CSV with automatic organization isolation & duplicate checks"
        maxWidth="3xl"
      >
        <div className="space-y-4 p-1 text-xs">
          {/* Top Actions: Template Download & Instructions */}
          <div className="p-4 bg-purple-50/70 dark:bg-purple-950/40 rounded-2xl border border-purple-200/80 dark:border-purple-800/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h4 className="font-bold text-primary-text dark:text-purple-300 text-sm flex items-center gap-1.5">
                <FileSpreadsheet className="w-4 h-4 text-primary-text dark:text-purple-300" />
                <span>CSV Template & Format Instructions</span>
              </h4>
              <p className="text-slate-600 dark:text-slate-300 text-xs mt-1">
                Expected CSV headers:{" "}
                <code className="px-1.5 py-0.5 rounded bg-purple-100 dark:bg-purple-900/50 text-primary-text dark:text-purple-300 font-mono text-[11px] break-all sm:break-normal">
                  customer_code, full_name*, mobile_number*, alternate_mobile,
                  email, date_of_birth, gender, occupation, status
                </code>
              </p>
              <p className="text-slate-500 dark:text-slate-400 text-[11px] mt-1">
                Required fields:{" "}
                <strong className="text-slate-700 dark:text-slate-200">
                  full_name
                </strong>{" "}
                and{" "}
                <strong className="text-slate-700 dark:text-slate-200">
                  mobile_number
                </strong>
                . Max file size: 5 MB.
              </p>
            </div>
            <button
              type="button"
              onClick={handleDownloadSampleCsv}
              className="px-3.5 py-2 rounded-xl bg-white dark:bg-slate-800 border border-purple-300 dark:border-purple-700 hover:border-primary text-primary-text dark:text-purple-300 font-bold text-xs flex items-center justify-center gap-2 shadow-2xs hover:shadow-xs transition-all shrink-0 cursor-pointer"
            >
              <Download className="w-4 h-4 text-primary-text dark:text-purple-300" />
              <span>Download Sample CSV</span>
            </button>
          </div>

          {/* Results Summary (When upload finished) */}
          {bulkUploadResult ? (
            <div className="space-y-4">
              <div
                className={`p-4 rounded-2xl border flex items-start gap-3 ${
                  bulkUploadResult.failed === 0
                    ? "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-100"
                    : bulkUploadResult.created > 0
                      ? "bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-100"
                      : "bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-900 dark:text-rose-100"
                }`}
              >
                {bulkUploadResult.failed === 0 ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                )}
                <div>
                  <h4 className="font-bold text-sm">
                    {bulkUploadResult.failed === 0
                      ? "Bulk Upload Completed Successfully!"
                      : bulkUploadResult.created > 0
                        ? "Bulk Upload Completed with Warnings"
                        : "Bulk Upload Failed"}
                  </h4>
                  <p className="text-xs mt-0.5 opacity-90">
                    {bulkUploadResult.failed === 0
                      ? `All ${bulkUploadResult.created} customer records were successfully created under your organization.`
                      : `${bulkUploadResult.created} records created, ${bulkUploadResult.failed} failed. Please review the errors below.`}
                  </p>
                </div>
              </div>

              {/* Stat Counters */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-center">
                  <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                    Total In File
                  </div>
                  <div className="text-xl font-black text-slate-800 dark:text-white mt-0.5">
                    {bulkUploadResult.total}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 text-center">
                  <div className="text-[11px] font-bold text-emerald-600 uppercase tracking-wider">
                    Created
                  </div>
                  <div className="text-xl font-black text-emerald-600 mt-0.5">
                    {bulkUploadResult.created}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 text-center">
                  <div className="text-[11px] font-bold text-rose-600 uppercase tracking-wider">
                    Failed
                  </div>
                  <div className="text-xl font-black text-rose-600 mt-0.5">
                    {bulkUploadResult.failed}
                  </div>
                </div>
              </div>

              {/* Errors Breakdown Table if any */}
              {bulkUploadResult.errors &&
                bulkUploadResult.errors.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-rose-700 dark:text-rose-400 flex items-center gap-1.5">
                        <AlertCircle className="w-3.5 h-3.5 text-rose-600" />
                        <span>
                          Row-Level Errors ({bulkUploadResult.errors.length})
                        </span>
                      </span>
                      <span className="text-[11px] text-slate-400">
                        Fix these rows in your CSV and re-upload
                      </span>
                    </div>
                    <div className="max-h-56 overflow-auto rounded-xl border border-rose-200 dark:border-rose-900/60">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead className="bg-rose-100/60 dark:bg-rose-950/60 text-rose-800 dark:text-rose-200 sticky top-0 z-10 font-bold uppercase text-[10px]">
                          <tr>
                            <th className="py-2 px-3 text-center w-16">
                              CSV Row
                            </th>
                            <th className="py-2 px-3">Validation Message</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-rose-100 dark:divide-rose-900/40 bg-white dark:bg-slate-900">
                          {bulkUploadResult.errors.map((err, i) => (
                            <tr
                              key={i}
                              className="hover:bg-rose-50/50 dark:hover:bg-rose-950/20"
                            >
                              <td className="py-2 px-3 text-center font-mono font-bold text-rose-600 text-xs">
                                #{err.row}
                              </td>
                              <td className="py-2 px-3 text-rose-700 dark:text-rose-300 font-medium">
                                {err.message}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

              {/* Action Buttons for Results */}
              <div className="pt-3 flex flex-wrap justify-end items-center gap-2.5 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    setBulkUploadResult(null);
                    setBulkFile(null);
                    setBulkParsedCustomers([]);
                  }}
                  className="h-10 px-4 rounded-xl border border-purple-200 hover:border-purple-300 text-xs font-bold text-primary-text hover:bg-purple-50 transition-all cursor-pointer flex items-center gap-1.5"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Upload Another CSV</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsBulkUploadModalOpen(false);
                    setBulkFile(null);
                    setBulkParsedCustomers([]);
                    setBulkUploadResult(null);
                  }}
                  className="h-10 px-5 rounded-xl bg-primary hover:bg-primary text-white text-xs font-bold shadow-md hover:shadow-lg transition-all cursor-pointer flex items-center gap-1.5"
                >
                  <Check className="w-4 h-4 stroke-[2.5]" />
                  <span>Done & View Customers</span>
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* File Upload Dropzone */}
              <div
                onClick={() => {
                  if (!isProcessingBulkUpload && bulkFileInputRef.current) {
                    bulkFileInputRef.current.click();
                  }
                }}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  if (isProcessingBulkUpload) return;
                  if (e.dataTransfer.files && e.dataTransfer.files[0]) {
                    handleBulkFileSelected(e.dataTransfer.files[0]);
                  }
                }}
                className={`border-2 border-dashed rounded-2xl p-6 text-center transition-all cursor-pointer ${
                  bulkFile
                    ? "border-purple-300 bg-purple-50/30 dark:bg-purple-950/20"
                    : "border-slate-300 dark:border-slate-700 hover:border-primary hover:bg-slate-50 dark:hover:bg-slate-800/40"
                }`}
              >
                <input
                  type="file"
                  ref={bulkFileInputRef}
                  accept=".csv,text/csv"
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files && e.target.files[0]) {
                      handleBulkFileSelected(e.target.files[0]);
                    }
                  }}
                />
                <div className="flex flex-col items-center justify-center gap-2">
                  <div className="w-12 h-12 rounded-2xl bg-purple-100 dark:bg-purple-900/40 text-primary-text dark:text-purple-300 flex items-center justify-center">
                    <FileUp className="w-6 h-6 stroke-[2]" />
                  </div>
                  {bulkFile ? (
                    <div>
                      <p className="text-sm font-bold text-slate-800 dark:text-white">
                        {bulkFile.name}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {(bulkFile.size / 1024).toFixed(1)} KB • Click or drop
                        another file to replace
                      </p>
                    </div>
                  ) : (
                    <div>
                      <p className="text-sm font-bold text-slate-800 dark:text-white">
                        Click to browse or drag & drop CSV file
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Supports .CSV files up to 5 MB with header row
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {bulkFileError && <FormError message={bulkFileError} />}

              {/* All row errors together, shown only after the user attempts the upload */}
              {bulkSubmitAttempted &&
                bulkParsedCustomers.some((r) => !r.isValid) && (
                  <div
                    className="rounded-xl border border-rose-200 bg-rose-50 dark:bg-rose-950/30 p-3 space-y-1.5"
                    role="alert"
                  >
                    <p className="flex items-center gap-1.5 text-[11px] font-bold text-rose-600">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {bulkParsedCustomers.filter((r) => !r.isValid).length}{" "}
                        row
                        {bulkParsedCustomers.filter((r) => !r.isValid).length >
                        1
                          ? "s have"
                          : " has"}{" "}
                        errors. Please correct the CSV and select it again.
                      </span>
                    </p>
                    <ul className="max-h-32 overflow-auto space-y-0.5 text-[11px] text-rose-600 font-medium">
                      {bulkParsedCustomers
                        .filter((r) => !r.isValid)
                        .map((r) => (
                          <li key={r.rowNumber}>
                            Row {r.rowNumber}: {r.errors.join(", ")}
                          </li>
                        ))}
                    </ul>
                  </div>
                )}

              {/* Parsed Summary Counters */}
              {bulkParsedCustomers.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-center">
                    <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                      Total Parsed
                    </div>
                    <div className="text-xl font-black text-slate-800 dark:text-white mt-0.5">
                      {bulkParsedCustomers.length}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 text-center">
                    <div className="text-[11px] font-bold text-emerald-600 uppercase tracking-wider">
                      Ready to Upload
                    </div>
                    <div className="text-xl font-black text-emerald-600 mt-0.5">
                      {bulkSubmitAttempted
                        ? bulkParsedCustomers.filter((c) => c.isValid).length
                        : "-"}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 text-center">
                    <div className="text-[11px] font-bold text-rose-600 uppercase tracking-wider">
                      Needs Attention
                    </div>
                    <div className="text-xl font-black text-rose-600 mt-0.5">
                      {bulkSubmitAttempted
                        ? bulkParsedCustomers.filter((c) => !c.isValid).length
                        : "-"}
                    </div>
                  </div>
                </div>
              )}

              {/* Validation & Data Preview Table */}
              {bulkParsedCustomers.length > 0 && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                      Data Preview ({bulkParsedCustomers.length} Records)
                    </span>
                    <span className="text-[11px] text-slate-400">
                      Scroll horizontally to inspect all CSV columns
                    </span>
                  </div>
                  <div className="max-h-60 overflow-auto rounded-xl border border-slate-200 dark:border-slate-700">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 sticky top-0 z-10 font-bold uppercase text-[10px]">
                        <tr>
                          <th className="py-2 px-2.5 text-center w-10">#</th>
                          <th className="py-2 px-2.5 text-center w-16">
                            Status
                          </th>
                          <th className="py-2 px-3">Customer Code</th>
                          <th className="py-2 px-3">Full Name</th>
                          <th className="py-2 px-3">Mobile</th>
                          <th className="py-2 px-3">Alt Mobile</th>
                          <th className="py-2 px-3">Email</th>
                          <th className="py-2 px-3">DOB</th>
                          <th className="py-2 px-3">Gender</th>
                          <th className="py-2 px-3">Occupation</th>
                          <th className="py-2 px-3 text-center">Status</th>
                          <th className="py-2 px-3">Issues / Notes</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                        {bulkParsedCustomers.map((row) => (
                          <tr
                            key={row.rowNumber}
                            className={
                              row.isValid || !bulkSubmitAttempted
                                ? "hover:bg-slate-50 dark:hover:bg-slate-800/40"
                                : "bg-rose-50/40 hover:bg-rose-50/70 dark:bg-rose-950/20"
                            }
                          >
                            <td className="py-2 px-2.5 text-center font-mono text-[11px] text-slate-500">
                              {row.rowNumber}
                            </td>
                            <td className="py-2 px-2.5 text-center">
                              {!bulkSubmitAttempted ? (
                                <span className="text-[10px] font-bold text-slate-400">
                                  -
                                </span>
                              ) : row.isValid ? (
                                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-600 bg-emerald-50 dark:bg-emerald-950/60 px-1.5 py-0.5 rounded border border-emerald-200">
                                  <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                  Valid
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-rose-600 bg-rose-50 dark:bg-rose-950/60 px-1.5 py-0.5 rounded border border-rose-200">
                                  <AlertCircle className="w-3 h-3 text-rose-600" />
                                  Error
                                </span>
                              )}
                            </td>
                            <td className="py-2 px-3 font-mono text-[11px] text-slate-600 dark:text-slate-400">
                              {row.customerCode || (
                                <span className="text-slate-400 italic">
                                  Auto
                                </span>
                              )}
                            </td>
                            <td className="py-2 px-3 font-medium text-slate-900 dark:text-white">
                              {row.fullName || (
                                <span className="italic text-rose-400">
                                  Missing
                                </span>
                              )}
                            </td>
                            <td className="py-2 px-3 font-mono text-[11px] text-slate-700 dark:text-slate-300">
                              {row.mobileNumber || (
                                <span className="italic text-rose-400">
                                  Missing
                                </span>
                              )}
                            </td>
                            <td className="py-2 px-3 font-mono text-[11px] text-slate-600 dark:text-slate-400">
                              {row.alternateMobile || "-"}
                            </td>
                            <td className="py-2 px-3 text-slate-600 dark:text-slate-400">
                              {row.email || "-"}
                            </td>
                            <td className="py-2 px-3 text-slate-600 dark:text-slate-400">
                              {row.dateOfBirth || "-"}
                            </td>
                            <td className="py-2 px-3 text-slate-600 dark:text-slate-400">
                              {row.gender || "-"}
                            </td>
                            <td className="py-2 px-3 text-slate-600 dark:text-slate-400">
                              {row.occupation || "-"}
                            </td>
                            <td className="py-2 px-3 text-center">
                              <span className="text-[10px] px-1.5 py-0.5 rounded font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                                {row.status}
                              </span>
                            </td>
                            <td className="py-2 px-3 text-rose-600 font-medium text-[11px]">
                              {!bulkSubmitAttempted ? (
                                <span className="text-slate-400">-</span>
                              ) : row.errors.length > 0 ? (
                                row.errors.join(", ")
                              ) : (
                                <span className="text-emerald-600">Ready</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Upload in Progress Banner */}
              {isProcessingBulkUpload && (
                <div className="p-4 bg-purple-50 dark:bg-purple-950/40 rounded-xl border border-purple-200 dark:border-purple-800 space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold text-primary-text dark:text-purple-300">
                    <div className="flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin text-primary-text dark:text-purple-300" />
                      <span>
                        Uploading & Processing CSV via Commerce API...
                      </span>
                    </div>
                  </div>
                  <div className="w-full bg-purple-200 dark:bg-purple-900/60 h-2 rounded-full overflow-hidden">
                    <div className="bg-primary dark:bg-purple-400 h-full w-2/3 animate-pulse" />
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Validating headers, organization isolation, and phone
                    uniqueness...
                  </div>
                </div>
              )}

              {/* Modal Actions */}
              <div className="pt-3 flex justify-end items-center gap-2.5 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  disabled={isProcessingBulkUpload}
                  onClick={() => {
                    setIsBulkUploadModalOpen(false);
                    setBulkFile(null);
                    setBulkParsedCustomers([]);
                    setBulkUploadResult(null);
                  }}
                  className="h-10 px-4 rounded-xl border border-slate-200 hover:border-slate-300 text-xs font-bold text-slate-600 hover:bg-slate-50 transition-all cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isProcessingBulkUpload || !bulkFile}
                  onClick={handleExecuteBulkUpload}
                  className="h-10 px-5 rounded-xl bg-primary hover:bg-primary text-white text-xs font-bold shadow-md hover:shadow-lg transition-all cursor-pointer flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isProcessingBulkUpload ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Uploading...</span>
                    </>
                  ) : (
                    <>
                      <Upload className="w-4 h-4 stroke-[2.5]" />
                      <span>Upload Customers to Commerce API</span>
                    </>
                  )}
                </button>
              </div>
            </>
          )}
        </div>
      </Modal>
      <AddTransactionModal
        isOpen={isPartyAddTxnOpen}
        onClose={() => setIsPartyAddTxnOpen(false)}
        customerContext={
          selectedCustomer
            ? {
                id: selectedCustomer.id,
                name: selectedCustomer.name,
                company: selectedCustomer.company,
                phone: selectedCustomer.phone,
                email: selectedCustomer.email,
                billingAddress: selectedCustomer.billingAddress,
              }
            : null
        }
      />
      {statusConfirmModal}
    </div>
  );
};
