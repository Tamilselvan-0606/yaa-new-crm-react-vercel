import { fetchAllReportRows, runReport } from '../../../utils/reportData';
import { CommonTableHead } from '../../../components/common/CommonTableHead';
import React, { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Users,
  UserCheck,
  Plus,
  Search,
  Phone,
  Mail,
  IndianRupee,
  AlertCircle,
  Eye,
  Pencil,
  Trash2,
  CheckCircle2,
  Clock,
  Receipt,
  ShoppingCart,
  ArrowLeft,
  ArrowRight,
  Check,
  Loader2,
  FileSpreadsheet,
  MoreVertical,
  X,
  Printer,
  TrendingUp,
} from "lucide-react";
import { Button } from "../../../components/common/Button";
import { FilterDropdown } from "../../../components/common/FilterDropdown";
import { exportTableToExcel } from "../../../utils/excelExport";
import { printTableReport } from "../../../utils/printUtils";
import { SaleActionDropdown } from "../utils/SaleActionDropdown";
import { useStatusConfirm } from "../utils/useStatusConfirm";
import {
  salesRepresentativeApi,
  ApiSalesRepresentative,
  ApiRepPortfolio,
  ApiRepPortfolioCustomer,
  SalesRepListSummary,
  UpdateSalesRepPayload,
} from "../../../api/commerce/salesRepresentativeApi";
import {
  collectionApi,
  CollectionHistoryItem,
  CustomerAssignmentItem,
} from "../../../api/commerce/collectionApi";
import { customerApi, mapApiCustomerToSalesCustomer } from "../../../api/commerce/customerApi";
import { commerceInvoiceApi, mapApiInvoiceToSaleTransaction } from "../../../api/commerce/invoiceApi";
import type { SalesCustomer, SaleTransaction } from "../../../store/useSalesManagementStore";
import { SalesRepresentativeSchema, SalesRepFormData } from "../../../schemas";
import { Modal } from "../../../components/common/Modal";
import { DeleteConfirmationModal } from "../../../components/common/DeleteConfirmationModal";
import { Pagination } from "../../../components/common/Pagination";
import { SearchBar } from "../../../components/common/SearchBar";
import { FormError } from "../../../components/common/FormError";
import { PhoneField } from "../../../components/common/PhoneField";
import { toast } from "../../../utils/toast";

import {
  isValidIntlPhone,
  normalizeMobileForSave,
  mobileKey,
} from "../../../utils/validation";
import {
  checkRequiredText,
  checkPhone,
  checkEmail,
  useSubmitGuard,
  extractApiFieldErrors,
  getApiErrorMessage,
} from "../../../utils/formValidation";
import { store } from "../../../store/store";
import { baseApi } from "../../../api/baseApi";
import { FormLabel, FORM_INPUT_CLS, FORM_INPUT_ERROR_CLS, getFormInputCls } from "../utils/formUtils";

import { formatDate } from '../utils/dateUtils';
// Auto-generate a secure random password (user doesn't need to set this)
const generatePassword = () => {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789@#$!";
  return Array.from(
    { length: 12 },
    () => chars[Math.floor(Math.random() * chars.length)],
  ).join("");
};

const isUuidLike = (val?: string | null) =>
  !!val && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(val.trim());

const formatReceiptLabel = (receiptNo?: string | null, id?: string | null) => {
  const raw = (receiptNo || id || "").trim();
  if (!raw) return "—";
  if (isUuidLike(raw)) {
    return `PAY-${raw.slice(0, 6).toUpperCase()}`;
  }
  return raw;
};

// ─── helper ──────────────────────────────────────────────────────────────────
const fmt = (n: number) =>
  n.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

export const SalesRepresentativeView: React.FC = () => {
  const navigate = useNavigate();
  // ── list state ──────────────────────────────────────────────────────────
  const [reps, setReps] = useState<ApiSalesRepresentative[]>([]);
  const [totalRecords, setTotalRecords] = useState(0);
  const [apiSummary, setApiSummary] = useState<SalesRepListSummary | null>(null);
  const [totalPages, setTotalPages] = useState(1);
  const [isListLoading, setIsListLoading] = useState(false);
  const [listError, setListError] = useState<string | null>(null);

  // ── filters / pagination ─────────────────────────────────────────────────
  const [pendingSearch, setPendingSearch] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [pendingStatus, setPendingStatus] = useState<
    "ALL" | "Active" | "Inactive"
  >("ALL");
  const [appliedStatus, setAppliedStatus] = useState<
    "ALL" | "Active" | "Inactive"
  >("ALL");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);

  // ── portfolio (detail) state ─────────────────────────────────────────────
  const [selectedRep, setSelectedRep] = useState<ApiSalesRepresentative | null>(
    null,
  );
  const [portfolio, setPortfolio] = useState<ApiRepPortfolio | null>(null);
  const [isPortfolioLoading, setIsPortfolioLoading] = useState(false);
  const [activeRepTab, setActiveRepTab] = useState<
    "customers" | "history"
  >("customers");

  // collection history (from collection API)
  const [repHistory, setRepHistory] = useState<CollectionHistoryItem[]>([]);

  // live customer + assignment + invoice data for automatic deduplicated rep performance
  const [liveCustomers, setLiveCustomers] = useState<SalesCustomer[]>([]);
  const [liveAssignments, setLiveAssignments] = useState<CustomerAssignmentItem[]>([]);
  const [liveInvoices, setLiveInvoices] = useState<SaleTransaction[]>([]);
  const [hasLivePerfData, setHasLivePerfData] = useState(false);

  // ── form / modal state ───────────────────────────────────────────────────
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [selectedCustomerDetail, setSelectedCustomerDetail] = useState<ApiRepPortfolioCustomer | null>(null);
  const [editingRep, setEditingRep] = useState<ApiSalesRepresentative | null>(
    null,
  );
  const [isSubmitting, setIsSubmitting] = useState(false);

  // ── action dropdown & share states ───────────────────────────────────────
  const [activeDropdownId, setActiveDropdownId] = useState<string | null>(null);
  const [dropdownPos, setDropdownPos] = useState<{
    top?: number;
    bottom?: number;
    right?: number;
  } | null>(null);

  // ── delete modal state ───────────────────────────────────────────────────
  const [deleteTargetRep, setDeleteTargetRep] =
    useState<ApiSalesRepresentative | null>(null);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isDeletingRep, setIsDeletingRep] = useState(false);
  const [deleteRepError, setDeleteRepError] = useState<string | null>(null);

  // ── react-hook-form ──────────────────────────────────────────────────────
  // Duplicate lookups are assigned below (they depend on later state); the resolver reads them at
  // validation time so duplicate errors are re-evaluated (and cleared) with every revalidation.
  const dupCheckRef = useRef<{
    mobile: (m: string) => string | null;
    email: (e: string) => string | null;
  }>({ mobile: () => null, email: () => null });
  const repFormResolver: Resolver<SalesRepFormData> = async (values, context, options) => {
    const base = await zodResolver(SalesRepresentativeSchema)(values, context, options);
    const errs: Record<string, { type: string; message: string }> = {
      ...((base.errors as any) || {}),
    };
    const add = (f: string, m: string | null) => {
      if (m && !errs[f]) errs[f] = { type: "validate", message: m };
    };
    add("name", checkRequiredText(values.name, "representative's full name", 2));
    const mobileErr = checkPhone(values.mobile, isValidIntlPhone, true);
    add("mobile", mobileErr);
    if (!mobileErr) add("mobile", dupCheckRef.current.mobile(values.mobile || ""));
    const emailErr = checkEmail(values.email, true);
    add("email", emailErr);
    if (!emailErr && values.email) add("email", dupCheckRef.current.email(values.email));
    if (Object.keys(errs).length > 0) return { values: {}, errors: errs as any };
    return base;
  };
  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    setError,
    clearErrors,
    formState: { errors, isSubmitted },
  } = useForm<SalesRepFormData>({
    resolver: repFormResolver,
    mode: "onSubmit",
    reValidateMode: "onChange",
    defaultValues: {
      name: "",
      mobile: "",
      email: "",
      designation: "",
      status: "Active",
    },
  });

  const watchStatus = watch("status");

  // ── track inactive representatives across session so they never vanish when status=ALL ──
  const inactiveRepsRef = useRef<Map<string, ApiSalesRepresentative>>(new Map());
  const requestIdRef = useRef(0);

  // ── cache of all known representatives for duplicate validation without hitting API ──
  const allRepsCacheRef = useRef<ApiSalesRepresentative[]>([]);

  // The cache is populated by loadReps (status=ALL, no search), which runs on mount
  // with exactly this data - no separate preload request is needed.

  const findDuplicateRepByMobile = useCallback(
    (mobileInput: string, excludeRepId?: string) => {
      const clean = mobileKey(mobileInput);
      if (!clean || clean.length < 10) return null;

      const fromCache = allRepsCacheRef.current.find(
        (r) =>
          r.id !== excludeRepId &&
          mobileKey(r.mobile) === clean,
      );
      if (fromCache) return fromCache;

      const fromCurrent = reps.find(
        (r) =>
          r.id !== excludeRepId &&
          mobileKey(r.mobile) === clean,
      );
      if (fromCurrent) return fromCurrent;

      return null;
    },
    [reps],
  );

  const findDuplicateRepByEmail = useCallback(
    (emailInput: string, excludeRepId?: string) => {
      const clean = emailInput.trim().toLowerCase();
      if (!clean) return null;

      const fromCache = allRepsCacheRef.current.find(
        (r) => r.id !== excludeRepId && r.email?.trim().toLowerCase() === clean,
      );
      if (fromCache) return fromCache;

      const fromCurrent = reps.find(
        (r) => r.id !== excludeRepId && r.email?.trim().toLowerCase() === clean,
      );
      if (fromCurrent) return fromCurrent;

      return null;
    },
    [reps],
  );


  const normalizeApiRep = useCallback((r: any): ApiSalesRepresentative => {
    const rawStatus = String(r?.status ?? "").trim().toLowerCase();
    const normalizedStatus: "Active" | "Inactive" =
      rawStatus === "inactive" ||
      r?.active === false ||
      r?.isActive === false ||
      r?.user?.active === false
        ? "Inactive"
        : "Active";

    return {
      ...r,
      status: normalizedStatus,
      assignedCustomersCount:
        r.metrics?.assignedCustomersCount ?? r.assignedCustomersCount ?? 0,
      assignedInvoicesCount:
        r.metrics?.assignedInvoicesCount ??
        r.metrics?.invoicesCount ??
        r.assignedInvoicesCount ??
        0,
      totalOutstandingAmount:
        r.metrics?.totalOutstandingAmount ??
        r.metrics?.totalOutstanding ??
        r.totalOutstandingAmount ??
        0,
      totalCollectedAmount:
        r.metrics?.totalCollectedAmount ??
        r.metrics?.collectedThisMonth ??
        r.totalCollectedAmount ??
        0,
      collectionRatePercent:
        r.metrics?.collectionRatePercent ??
        r.metrics?.collectionRate ??
        r.collectionRatePercent ??
        0,
    };
  }, []);

  // ── load list (fetches Active + Inactive when ALL so inactive reps always appear) ──
  const loadReps = useCallback(async (overrides?: { search?: string; status?: string; skipInactiveFetch?: boolean }) => {
    const currentReqId = ++requestIdRef.current;
    setIsListLoading(true);
    setListError(null);
    try {
      const targetSearch = overrides?.search !== undefined ? overrides.search : appliedSearch;
      const targetStatus = overrides?.status !== undefined ? overrides.status : appliedStatus;
      let repList: ApiSalesRepresentative[] = [];
      let fetchedSummary: SalesRepListSummary | undefined;

      if (targetStatus === "ALL") {
        const [defaultRes, inactiveRes] = await Promise.allSettled([
          salesRepresentativeApi.getList({
            limit: 200,
            search: targetSearch || undefined,
          }),
          // After a create / edit the inactive reps are already remembered (inactiveRepsRef), so that
          // second request is skipped and only one list request is made.
          overrides?.skipInactiveFetch
            ? Promise.resolve({ success: true, data: [] } as any)
            : salesRepresentativeApi.getList({
                limit: 200,
                search: targetSearch || undefined,
                status: "Inactive",
              }),
        ]);

        if (currentReqId !== requestIdRef.current) return;

        if (
          defaultRes.status === "rejected" &&
          inactiveRes.status === "rejected"
        ) {
          throw defaultRes.reason;
        }

        const repMap = new Map<string, ApiSalesRepresentative>();

        if (defaultRes.status === "fulfilled") {
          fetchedSummary = defaultRes.value?.summary;
        }

        if (
          defaultRes.status === "fulfilled" &&
          defaultRes.value?.success &&
          Array.isArray(defaultRes.value.data)
        ) {
          defaultRes.value.data.forEach((raw: any) => {
            const norm = normalizeApiRep(raw);
            repMap.set(norm.id, norm);
          });
        }

        if (
          inactiveRes.status === "fulfilled" &&
          inactiveRes.value?.success &&
          Array.isArray(inactiveRes.value.data)
        ) {
          inactiveRes.value.data.forEach((raw: any) => {
            const norm = normalizeApiRep(raw);
            if (norm.status === "Inactive") {
              repMap.set(norm.id, norm);
            } else if (!repMap.has(norm.id)) {
              repMap.set(norm.id, norm);
            }
          });
        }

        // Update session inactive cache from authoritative API results
        repMap.forEach((r) => {
          if (r.status === "Inactive") {
            inactiveRepsRef.current.set(r.id, r);
          } else {
            inactiveRepsRef.current.delete(r.id);
          }
        });

        // Merge any session-cached (API-sourced) inactive reps omitted by backend soft-filtering
        inactiveRepsRef.current.forEach((inactiveRep, id) => {
          if (!repMap.has(id)) {
            repMap.set(id, inactiveRep);
          } else {
            const current = repMap.get(id)!;
            repMap.set(id, { ...current, status: "Inactive" });
          }
        });

        repList = Array.from(repMap.values());
      } else {
        const res = await salesRepresentativeApi.getList({
          limit: 200,
          search: targetSearch || undefined,
          status: targetStatus,
        });

        if (currentReqId !== requestIdRef.current) return;

        fetchedSummary = res.summary;

        if (res.success && Array.isArray(res.data)) {
          repList = res.data.map(normalizeApiRep);
        }

        if (appliedStatus === "Inactive") {
          const repMap = new Map<string, ApiSalesRepresentative>();
          repList
            .filter((r) => r.status === "Inactive")
            .forEach((r) => {
              inactiveRepsRef.current.set(r.id, r);
              repMap.set(r.id, r);
            });

          inactiveRepsRef.current.forEach((inactiveRep, id) => {
            if (!repMap.has(id)) {
              repMap.set(id, { ...inactiveRep, status: "Inactive" });
            }
          });

          repList = Array.from(repMap.values());
        } else if (appliedStatus === "Active") {
          repList = repList.filter(
            (r) => r.status === "Active" && !inactiveRepsRef.current.has(r.id),
          );
        }
      }

      if (appliedSearch) {
        const q = appliedSearch.toLowerCase().trim();
        repList = repList.filter(
          (r) =>
            r.name.toLowerCase().includes(q) ||
            (r.mobile && r.mobile.includes(q)) ||
            (r.email && r.email.toLowerCase().includes(q)) ||
            (r.designation && r.designation.toLowerCase().includes(q)),
        );
      }

      // Newest-added first (name only breaks ties)
      repList.sort(
        (a, b) =>
          new Date((b as any).createdAt || 0).getTime() - new Date((a as any).createdAt || 0).getTime() ||
          (a.name || "").localeCompare(b.name || "", undefined, { sensitivity: "base" }),
      );

      const totalRecs = repList.length;
      const totalPgs = Math.ceil(totalRecs / pageSize) || 1;

      setReps(repList);
      setTotalRecords(totalRecs);
      setTotalPages(totalPgs);
      if (fetchedSummary) setApiSummary(fetchedSummary);

      if (appliedStatus === "ALL" && !appliedSearch) {
        allRepsCacheRef.current = repList;
      }

      // Fetch Customer-to-Rep links and Invoices in parallel so representative performance
      // (Assigned Customers, Total Invoices, Total Outstanding, Total Collected, Collection Rate)
      // stays synchronized with Customer assignments and Collections payments without double counting.
      Promise.allSettled([
        fetchAllReportRows(async (page, size) => {
          const r = await customerApi.getCustomers({
            pagination_required: true,
            page_no: page,
            page_size: size,
          });
          return {
            items: r?.success && Array.isArray(r.data) ? r.data.map(mapApiCustomerToSalesCustomer) : [],
            totalRecords: r?.pagination?.totalRecords,
            totalPages: r?.pagination?.totalPages,
            hasNextPage: r?.pagination?.hasNextPage,
          };
        }, 200),
        collectionApi.getCustomerAssignments({ limit: 200 }),
        fetchAllReportRows(async (page, size) => {
          const r = await commerceInvoiceApi.getInvoices({
            pagination_required: true,
            page_no: page,
            page_size: size,
          });
          return {
            items: r?.success && Array.isArray(r.data) ? r.data.map(mapApiInvoiceToSaleTransaction) : [],
            totalRecords: r?.pagination?.totalRecords,
            totalPages: r?.pagination?.totalPages,
            hasNextPage: r?.pagination?.hasNextPage,
          };
        }, 200),
      ]).then(([custRes, assignRes, invRes]) => {
        if (currentReqId !== requestIdRef.current) return;
        let loaded = false;
        if (custRes.status === "fulfilled") {
          setLiveCustomers(custRes.value);
          loaded = true;
        }
        if (assignRes.status === "fulfilled" && assignRes.value?.success && Array.isArray(assignRes.value.data)) {
          setLiveAssignments(assignRes.value.data);
        }
        if (invRes.status === "fulfilled") {
          setLiveInvoices(invRes.value);
          loaded = loaded && true;
        } else {
          loaded = false;
        }
        if (loaded) setHasLivePerfData(true);
      }).catch(() => {});
    } catch (err: any) {
      const msg =
        err?.response?.data?.error?.message ||
        "Failed to load sales representatives.";
      setListError(msg);
    } finally {
      if (currentReqId === requestIdRef.current) {
        setIsListLoading(false);
      }
    }
  }, [appliedSearch, appliedStatus, normalizeApiRep]);

  useEffect(() => {
    loadReps();
  }, [loadReps]);

  // Listen for sidebar click event to trigger immediate fresh API fetch
  useEffect(() => {
    const handleSidebarNav = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (
        detail?.path === '/sale-management/sales/sales-representatives' ||
        detail?.path === '/sale-management/sales/sales-representative' ||
        detail?.id === 'sales-hub-sales-representative' ||
        detail?.id === 'billing-sales-representatives'
      ) {
        loadReps();
      }
    };
    window.addEventListener('crm:sidebar-navigate', handleSidebarNav);
    return () => window.removeEventListener('crm:sidebar-navigate', handleSidebarNav);
  }, [loadReps]);

  // ── load portfolio when detail modal opens ────────────────────────────────
  const loadPortfolio = useCallback(async (rep: ApiSalesRepresentative) => {
    setIsPortfolioLoading(true);
    setPortfolio(null);
    setRepHistory([]);
    try {
      // Primary: portfolio endpoint
      const res = await salesRepresentativeApi.getPortfolio(rep.id);
      if (res.success) setPortfolio(res.data);

      // Secondary: collection history
      const histRes = await collectionApi.getCollectionHistory({
        salesRepresentativeId: rep.id,
        limit: 100,
      });
      if (histRes.success) setRepHistory(histRes.data ?? []);
    } catch {
      // If portfolio endpoint 404, show empty state gracefully using live computed metrics
    } finally {
      setIsPortfolioLoading(false);
    }
  }, []);

  const openDetailModal = (rep: ApiSalesRepresentative) => {
    setSelectedRep(rep);
    setSelectedCustomerDetail(null);
    setActiveRepTab("customers");
    setIsDetailModalOpen(true);
    loadPortfolio(rep);
    window.scrollTo({ top: 0, behavior: "smooth" });
    document.querySelector("main")?.scrollTo({ top: 0, behavior: "smooth" });
    salesRepresentativeApi
      .getById(rep.id)
      .then((res) => {
        if (res?.success && res.data) {
          setSelectedRep((prev) => (prev && prev.id === rep.id ? { ...prev, ...res.data } : prev));
        }
      })
      .catch((err) => console.warn("Could not fetch sales representative details:", err));
  };

  dupCheckRef.current = {
    mobile: (m) => {
      const clean = mobileKey(m) || m.trim();
      const dup = findDuplicateRepByMobile(clean, editingRep?.id);
      return dup
        ? `Phone number is already used by ${dup.name || "another sales representative"}. Each representative must have a unique mobile number.`
        : null;
    },
    email: (e) => {
      const dup = findDuplicateRepByEmail(e, editingRep?.id);
      return dup
        ? `This email is already registered to ${dup.name || "another representative"}. Please use a different email.`
        : null;
    },
  };

  useEffect(() => {
    if (!isFormModalOpen) clearErrors();
  }, [isFormModalOpen, clearErrors]);

  // ── form helpers ─────────────────────────────────────────────────────────
  const openCreateModal = () => {
    setEditingRep(null);
    clearErrors();
    reset({
      name: "",
      mobile: "",
      email: "",
      designation: "",
      status: "Active",
    });
    setIsFormModalOpen(true);
  };

  const openEditModal = async (listRep: ApiSalesRepresentative) => {
    let rep = listRep;
    try {
      const res = await salesRepresentativeApi.getById(listRep.id);
      if (res?.success && res.data) rep = { ...listRep, ...res.data };
    } catch (err) {
      console.warn("Could not fetch sales representative details:", err);
    }
    setEditingRep(rep);
    clearErrors();
    reset({
      name: rep.name,
      mobile: normalizeMobileForSave(rep.mobile) || rep.mobile,
      email: rep.email || "",
      designation: rep.designation || "",
      status: rep.status,
    });
    setIsFormModalOpen(true);
  };

  const submitGuard = useSubmitGuard();
  const statusGuard = useSubmitGuard();
  const { requestStatusChange, statusConfirmModal } = useStatusConfirm();
  const deleteGuard = useSubmitGuard();

  const onSubmit = (data: SalesRepFormData) => submitGuard.runOnce(async () => {
    const cleanMobile = normalizeMobileForSave(data.mobile) || data.mobile.trim();

    // Field rules, duplicate-mobile and duplicate-email checks all live in repFormResolver, so by
    // the time we get here every one of them has already passed.

    setIsSubmitting(true);
    try {
      if (editingRep) {
        const newDesignation = data.designation?.trim() || "";
        const updatePayload: UpdateSalesRepPayload = {
          name: data.name.trim(),
          email: data.email?.trim() || editingRep.email,
          mobile: cleanMobile,
          designation: newDesignation,
          status: data.status,
        };

        const res = await salesRepresentativeApi.update(
          editingRep.id,
          updatePayload,
          editingRep.organizationId || undefined,
        );
        if (res.success || (res as any).statusCode === 200 || res.data) {
          toast.success(`"${data.name}" updated successfully`);
          setIsFormModalOpen(false);

          const updatedRepData: ApiSalesRepresentative = {
            ...editingRep,
            ...(res.data || {}),
            name: data.name.trim(),
            mobile: cleanMobile,
            email: data.email?.trim() || editingRep.email,
            designation: newDesignation,
            status: data.status,
          };

          // Optimistically update list in table
          setReps((prev) =>
            prev.map((r) => (r.id === editingRep.id ? updatedRepData : r)),
          );
          if (selectedRep?.id === editingRep.id) {
            setSelectedRep(updatedRepData);
          }

          // Sync with known inactive reps ref
          if (data.status === "Inactive") {
            inactiveRepsRef.current.set(editingRep.id, updatedRepData);
          } else {
            inactiveRepsRef.current.delete(editingRep.id);
          }

          // Reload fresh list & metrics from API (one request: inactive reps are already remembered)
          loadReps({ skipInactiveFetch: true });
        }
      } else {
        const autoPassword = generatePassword();
        const res = await salesRepresentativeApi.create({
          name: data.name.trim(),
          mobile: cleanMobile,
          email: data.email?.trim() || "",
          designation: data.designation?.trim() || undefined,
          password: autoPassword,
          confirmPassword: autoPassword,
          status: data.status,
        });
        if (res.success || (res as any).statusCode === 200 || res.data) {
          toast.success(`"${data.name}" created successfully`);
          setIsFormModalOpen(false);
          store.dispatch(
            baseApi.util.invalidateTags([
              { type: 'Customer', id: 'LIST' },
              'SalesRepresentative',
              'Dashboard',
            ])
          );
          // A rep created as Inactive is not in the default list: remember it so it still shows.
          const created = res.data ? normalizeApiRep(res.data as any) : null;
          if (created?.id && data.status === "Inactive") {
            inactiveRepsRef.current.set(created.id, { ...created, status: "Inactive" });
          }
          loadReps({ skipInactiveFetch: true });
        }
      }
    } catch (err: any) {
      const code = err?.response?.data?.error?.code;
      const msg =
        err?.response?.data?.error?.message ||
        err?.response?.data?.message ||
        err?.message ||
        "";
      const lowerMsg = String(msg).toLowerCase();
      const apiFields = extractApiFieldErrors(err);
      const mappedKeys = (["name", "mobile", "email", "designation"] as const).filter((k) => apiFields[k]);
      if (mappedKeys.length > 0) {
        mappedKeys.forEach((k) => setError(k as any, { type: "server", message: apiFields[k] }));
        return;
      }

      if (code === "DUPLICATE_EMAIL" || lowerMsg.includes("email")) {
        setError("email", {
          message: "This email is already registered. Use a different email.",
        });
      } else if (
        code === "DUPLICATE_PHONE" ||
        code === "DUPLICATE_MOBILE" ||
        lowerMsg.includes("phone number is already used") ||
        lowerMsg.includes("already used by another login account") ||
        lowerMsg.includes("phone") ||
        lowerMsg.includes("mobile")
      ) {
        setError("mobile", {
          message:
            "Phone number is already used by another login account. Each representative must have a unique mobile number.",
        });
      } else {
        toast.error(getApiErrorMessage(err, "We could not save the representative. Please try again."));
      }
    } finally {
      setIsSubmitting(false);
    }
  });

  // Close action dropdown and share popover on outside click or scroll
  useEffect(() => {
    const handleGlobalClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (
        !target.closest(".rep-action-dropdown-container") &&
        !target.closest(".rep-action-dropdown-menu")
      ) {
        setActiveDropdownId(null);
      }
      if (
        !target.closest(".share-popover-container") &&
        !target.closest(".share-popover-menu")
      ) {
      }
    };

    const handleScroll = () => {
      setActiveDropdownId(null);
    };

    document.addEventListener("click", handleGlobalClick);
    window.addEventListener("scroll", handleScroll, true);
    return () => {
      document.removeEventListener("click", handleGlobalClick);
      window.removeEventListener("scroll", handleScroll, true);
    };
  }, []);

  const handleToggleStatus = (
    rep: ApiSalesRepresentative,
    newStatus: "Active" | "Inactive",
  ) =>
    requestStatusChange({
      itemTypeLabel: "Sales Representative",
      itemName: rep.name,
      nextStatus: newStatus,
      run: () => performToggleStatus(rep, newStatus),
    });

  const performToggleStatus = (
    rep: ApiSalesRepresentative,
    newStatus: "Active" | "Inactive",
  ) => statusGuard.runOnce(async () => {
    if (!rep?.id || (newStatus !== "Active" && newStatus !== "Inactive")) {
      toast.error("Please select a valid sales representative.");
      return;
    }
    try {
      const res = await salesRepresentativeApi.patch(
        rep.id,
        { status: newStatus },
        rep.organizationId || undefined,
      );
      if (res.success || (res as any).statusCode === 200 || res.data) {
        toast.success(`"${rep.name}" set as ${newStatus}`);
        const updatedRep: ApiSalesRepresentative = {
          ...rep,
          ...(res.data || {}),
          status: newStatus,
        };
        setReps((prev) =>
          prev.map((r) => (r.id === rep.id ? updatedRep : r)),
        );
        if (selectedRep?.id === rep.id) {
          setSelectedRep((prev) =>
            prev ? { ...prev, status: newStatus } : null,
          );
        }
        if (newStatus === "Inactive") {
          inactiveRepsRef.current.set(rep.id, updatedRep);
        } else {
          inactiveRepsRef.current.delete(rep.id);
        }
        store.dispatch(
          baseApi.util.invalidateTags([
            { type: 'Customer', id: 'LIST' },
            'SalesRepresentative',
            'Dashboard',
          ])
        );
        loadReps();
      }
    } catch (err: any) {
      toast.error(getApiErrorMessage(err, "We could not update the status. Please try again."));
    }
  });

  const handleConfirmDelete = () => deleteGuard.runOnce(async () => {
    if (!deleteTargetRep?.id) return;
    setIsDeletingRep(true);
    setDeleteRepError(null);
    try {
      await salesRepresentativeApi.remove(deleteTargetRep.id);
      toast.success(`"${deleteTargetRep.name}" deleted.`);
      inactiveRepsRef.current.delete(deleteTargetRep.id);
      if (selectedRep?.id === deleteTargetRep.id) {
        setIsDetailModalOpen(false);
        setSelectedRep(null);
      }
      setIsDeleteModalOpen(false);
      setDeleteTargetRep(null);
      store.dispatch(
        baseApi.util.invalidateTags([
          { type: 'Customer', id: 'LIST' },
          'SalesRepresentative',
          'Dashboard',
        ])
      );
      loadReps();
    } catch (err: any) {
      const errMsg = getApiErrorMessage(err, "We could not delete the representative. Please try again.");
      setDeleteRepError(errMsg);
      toast.error(errMsg);
    } finally {
      setIsDeletingRep(false);
    }
  });

  // ── computed map of assigned customers and performance metrics per rep ──────
  // Automatically aggregates the existing Customer -> Sales Representative relationship and
  // actual non-cancelled invoices/payments without double counting. Falls back to backend rep
  // summary metrics if live customers/invoices are still loading.
  const repMetricsMap = useMemo(() => {
    const map = new Map<
      string,
      {
        assignedCustomers: Array<SalesCustomer & { invoiceCount: number; totalAmount: number; outstandingBalance: number }>;
        assignedInvoices: SaleTransaction[];
        customersCount: number;
        invoicesCount: number;
        totalInvoiceAmount: number;
        totalOutstanding: number;
        totalCollected: number;
        collectionRatePercent: number;
      }
    >();

    // Seed an entry for each rep
    reps.forEach((rep) => {
      const apiOutstanding = Number(rep.totalOutstandingAmount || 0);
      const apiCollected = Number(rep.totalCollectedAmount || 0);
      const apiTotal = apiOutstanding + apiCollected;
      map.set(rep.id, {
        assignedCustomers: [],
        assignedInvoices: [],
        customersCount: Number(rep.assignedCustomersCount || 0),
        invoicesCount: Number(rep.assignedInvoicesCount || 0),
        totalInvoiceAmount: apiTotal,
        totalOutstanding: apiOutstanding,
        totalCollected: apiCollected,
        collectionRatePercent: Number(rep.collectionRatePercent || 0),
      });
    });

    if (!hasLivePerfData) {
      return map;
    }

    // 1. Build deduplicated customer -> rep map (from customerAssignments & customers)
    const assignmentByCustId = new Map<string, CustomerAssignmentItem>();
    liveAssignments.forEach((ca) => {
      if (ca?.id) assignmentByCustId.set(ca.id, ca);
    });

    const uniqueCustomersById = new Map<string, SalesCustomer & { resolvedRepId?: string }>();
    liveCustomers.forEach((c) => {
      if (!c?.id) return;
      const ca = assignmentByCustId.get(c.id);
      const resolvedRepId =
        c.salesRepresentativeId ||
        ca?.salesRepresentative?.id ||
        undefined;
      uniqueCustomersById.set(c.id, { ...c, resolvedRepId });
    });

    // Also include any assigned customers returned only via assignments API
    liveAssignments.forEach((ca) => {
      if (!ca?.id || uniqueCustomersById.has(ca.id)) return;
      uniqueCustomersById.set(ca.id, {
        id: ca.id,
        customerCode: ca.customerCode || "",
        name: ca.customerName || "Customer",
        company: ca.company || "",
        customerType: "Business",
        phone: ca.phone || "",
        email: "",
        status: (ca.status as any) || "Active",
        totalSales: 0,
        paidAmount: 0,
        outstandingAmount: Number(ca.totalOutstanding || 0),
        salesRepresentativeId: ca.salesRepresentative?.id,
        salesRepresentativeName: ca.salesRepresentative?.name,
        resolvedRepId: ca.salesRepresentative?.id,
        activities: [],
        createdAt: "",
        updatedAt: "",
      } as SalesCustomer & { resolvedRepId?: string });
    });

    // 2. Deduplicate non-cancelled invoices and attribute each to at most one rep
    const uniqueInvoicesByKey = new Map<string, SaleTransaction>();
    liveInvoices.forEach((inv) => {
      const isCancelled =
        inv.saleStatus === "Cancelled" || (inv as any).status === "Cancelled";
      if (isCancelled) return;
      const key = (inv.id || inv.invoiceNo || "").trim();
      if (!key || uniqueInvoicesByKey.has(key)) return;
      uniqueInvoicesByKey.set(key, inv);
    });

    const repByName = new Map<string, string>();
    reps.forEach((r) => {
      if (r.name?.trim()) repByName.set(r.name.trim().toLowerCase(), r.id);
    });

    // Reset live accumulators for all reps
    const accMap = new Map<
      string,
      {
        customerMap: Map<string, SalesCustomer>;
        invoices: SaleTransaction[];
        invStatsByCust: Map<string, { count: number; total: number; outstanding: number }>;
        totalInvoiceAmount: number;
        totalCollected: number;
        totalOutstanding: number;
      }
    >();
    reps.forEach((r) => {
      accMap.set(r.id, {
        customerMap: new Map(),
        invoices: [],
        invStatsByCust: new Map(),
        totalInvoiceAmount: 0,
        totalCollected: 0,
        totalOutstanding: 0,
      });
    });

    uniqueCustomersById.forEach((cust) => {
      if (cust.resolvedRepId && accMap.has(cust.resolvedRepId)) {
        accMap.get(cust.resolvedRepId)!.customerMap.set(cust.id, cust);
      }
    });

    uniqueInvoicesByKey.forEach((inv) => {
      // Priority 1: Historical / invoice-level representative association
      let attributedRepId = inv.salesRepresentativeId || "";
      // Priority 2: Customer-to-representative relationship
      if (!attributedRepId && inv.customerId && uniqueCustomersById.has(inv.customerId)) {
        attributedRepId = uniqueCustomersById.get(inv.customerId)!.resolvedRepId || "";
      }
      // Priority 3: Name fallback if ID missing
      if (!attributedRepId) {
        const rawName = (inv.salesRepresentativeName || inv.salesperson || "").trim().toLowerCase();
        if (rawName && repByName.has(rawName)) {
          attributedRepId = repByName.get(rawName)!;
        }
      }

      if (!attributedRepId || !accMap.has(attributedRepId)) return;
      const bucket = accMap.get(attributedRepId)!;

      const grandTotal = Math.max(0, Number(inv.grandTotal || 0));
      const balance =
        inv.balance !== undefined && inv.balance !== null
          ? Math.max(0, Number(inv.balance))
          : Math.max(0, grandTotal - Number(inv.paidAmount || 0));
      const paid = Math.max(
        0,
        inv.paidAmount !== undefined && inv.paidAmount !== null
          ? Number(inv.paidAmount)
          : Math.max(0, grandTotal - balance),
      );

      bucket.invoices.push(inv);
      bucket.totalInvoiceAmount += grandTotal;
      bucket.totalCollected += paid;
      bucket.totalOutstanding += balance;

      if (inv.customerId) {
        const prev = bucket.invStatsByCust.get(inv.customerId) || { count: 0, total: 0, outstanding: 0 };
        bucket.invStatsByCust.set(inv.customerId, {
          count: prev.count + 1,
          total: prev.total + grandTotal,
          outstanding: prev.outstanding + balance,
        });
      }
    });

    accMap.forEach((bucket, repId) => {
      const assignedCustomers = Array.from(bucket.customerMap.values()).map((c) => {
        const st = bucket.invStatsByCust.get(c.id);
        return {
          ...c,
          invoiceCount: st?.count ?? 0,
          totalAmount: st?.total ?? 0,
          outstandingBalance: st ? st.outstanding : Number(c.outstandingAmount || 0),
        };
      });

      const rate =
        bucket.totalInvoiceAmount > 0
          ? Math.min(100, (bucket.totalCollected / bucket.totalInvoiceAmount) * 100)
          : 0;

      map.set(repId, {
        assignedCustomers,
        assignedInvoices: bucket.invoices,
        customersCount: assignedCustomers.length,
        invoicesCount: bucket.invoices.length,
        totalInvoiceAmount: bucket.totalInvoiceAmount,
        totalOutstanding: bucket.totalOutstanding,
        totalCollected: bucket.totalCollected,
        collectionRatePercent: rate,
      });
    });

    return map;
  }, [reps, hasLivePerfData, liveCustomers, liveAssignments, liveInvoices]);

  const pagedReps = useMemo(() => {
    if (reps.length > pageSize) {
      const start = (currentPage - 1) * pageSize;
      return reps.slice(start, start + pageSize);
    }
    return reps;
  }, [reps, currentPage, pageSize]);

  // ── derived portfolio values ──────────────────────────────────────────────
  const selectedRepMetrics = selectedRep ? repMetricsMap.get(selectedRep.id) : null;
  const summary = portfolio?.summary ?? null;

  const portfolioCustomers = useMemo(() => {
    const liveList = selectedRepMetrics?.assignedCustomers ?? [];
    const apiList = portfolio?.customers ?? [];
    if (liveList.length === 0) return apiList;
    const apiById = new Map<string, ApiRepPortfolioCustomer>(apiList.map((c) => [c.id, c]));
    return liveList.map((c) => {
      const apiMatch = apiById.get(c.id);
      return {
        id: c.id,
        customerCode: c.customerCode,
        name: c.name,
        company: c.company,
        phone: c.phone,
        email: c.email,
        totalInvoicesCount: c.invoiceCount || apiMatch?.totalInvoicesCount || 0,
        totalAmount: c.totalAmount,
        outstandingBalance: c.invoiceCount > 0 ? c.outstandingBalance : (apiMatch?.outstandingBalance ?? c.outstandingBalance),
      };
    });
  }, [selectedRepMetrics, portfolio?.customers]);

  const portfolioInvoices = useMemo(() => {
    const liveList = selectedRepMetrics?.assignedInvoices ?? [];
    const apiList = portfolio?.invoices ?? [];
    const mergedMap = new Map<string, any>();

    apiList.forEach((inv) => {
      const key = inv.invoiceNo || inv.id;
      mergedMap.set(key, inv);
    });
    liveList.forEach((s) => {
      const key = s.invoiceNo || s.id;
      const grandTotal = Number(s.grandTotal || 0);
      const balance = s.balance !== undefined ? Number(s.balance) : Math.max(0, grandTotal - Number(s.paidAmount || 0));
      const paidAmount = Number(s.paidAmount ?? Math.max(0, grandTotal - balance));
      const pStatus: 'Paid' | 'Partial' | 'Unpaid' =
        balance <= 0 ? 'Paid' : paidAmount > 0 ? 'Partial' : 'Unpaid';
      mergedMap.set(key, {
        id: s.id,
        invoiceNo: s.invoiceNo,
        invoiceDate: s.saleDate,
        dueDate: s.dueDate,
        grandTotal,
        paidAmount,
        balance,
        paymentStatus: pStatus,
        customerId: s.customerId,
        customerName: s.customerName,
      });
    });

    return Array.from(mergedMap.values());
  }, [selectedRepMetrics, portfolio?.invoices]);

  const selectedCustomerSummary = useMemo(() => {
    if (!selectedCustomerDetail) {
      return {
        invoices: [] as any[],
        totalInvoices: 0,
        totalAmount: 0,
        paidAmount: 0,
        outstandingAmount: 0,
      };
    }

    const custId = selectedCustomerDetail.id;
    const custNameKey = (selectedCustomerDetail.name || "").trim().toLowerCase();
    const matchedMap = new Map<string, any>();

    const matchesCustomer = (cId?: string, cName?: string) => {
      if (custId && cId && cId === custId) return true;
      if (custNameKey && cName && cName.trim().toLowerCase() === custNameKey) return true;
      return false;
    };

    portfolioInvoices.forEach((inv) => {
      const invCustId = inv.customerId || inv.customer?.id;
      const invCustName = inv.customerName || inv.customer?.name;
      if (matchesCustomer(invCustId, invCustName)) {
        const key = inv.invoiceNo || inv.id;
        matchedMap.set(key, inv);
      }
    });

    liveInvoices.forEach((s) => {
      if (matchesCustomer(s.customerId, s.customerName)) {
        const key = s.invoiceNo || s.id;
        if (!matchedMap.has(key)) {
          const grandTotal = Number(s.grandTotal || 0);
          const balance = s.balance !== undefined ? Number(s.balance) : Math.max(0, grandTotal - Number(s.paidAmount || 0));
          const paidAmount = Number(s.paidAmount ?? Math.max(0, grandTotal - balance));
          const pStatus: "Paid" | "Partial" | "Unpaid" =
            balance <= 0 ? "Paid" : paidAmount > 0 ? "Partial" : "Unpaid";
          matchedMap.set(key, {
            id: s.id,
            invoiceNo: s.invoiceNo,
            invoiceDate: s.saleDate,
            dueDate: s.dueDate,
            grandTotal,
            paidAmount,
            balance,
            paymentStatus: pStatus,
            customerId: s.customerId,
            customerName: s.customerName,
          });
        }
      }
    });

    const invoices = Array.from(matchedMap.values());
    if (invoices.length === 0) {
      return {
        invoices: [],
        totalInvoices: selectedCustomerDetail.totalInvoicesCount ?? 0,
        totalAmount: Number(selectedCustomerDetail.totalAmount ?? 0),
        paidAmount: Math.max(
          0,
          Number(selectedCustomerDetail.totalAmount ?? 0) - Number(selectedCustomerDetail.outstandingBalance ?? 0),
        ),
        outstandingAmount: Number(selectedCustomerDetail.outstandingBalance ?? 0),
      };
    }

    let totalAmount = 0;
    let paidAmount = 0;
    let outstandingAmount = 0;
    invoices.forEach((inv) => {
      const total = Number(inv.grandTotal || 0);
      const balance = Number(inv.balance ?? Math.max(0, total - Number(inv.paidAmount || 0)));
      const paid = Number(inv.paidAmount ?? Math.max(0, total - balance));
      totalAmount += total;
      paidAmount += paid;
      outstandingAmount += balance;
    });

    return {
      invoices,
      totalInvoices: invoices.length,
      totalAmount,
      paidAmount,
      outstandingAmount,
    };
  }, [selectedCustomerDetail, portfolioInvoices, liveInvoices]);

  const history = useMemo(() => {
    if (repHistory.length > 0) return repHistory;
    if (portfolio?.collectionHistory && portfolio.collectionHistory.length > 0) {
      return portfolio.collectionHistory;
    }
    // Fallback: extract recorded payment transactions directly from this rep's invoices
    const derived: CollectionHistoryItem[] = [];
    (selectedRepMetrics?.assignedInvoices ?? []).forEach((inv) => {
      (inv.paymentRecords ?? []).forEach((pr) => {
        derived.push({
          id: pr.id,
          receiptNo: pr.id ? `PAY-${pr.id.slice(0, 6).toUpperCase()}` : undefined,
          invoiceNo: inv.invoiceNo,
          customer: { id: inv.customerId, name: inv.customerName },
          partyName: inv.customerName,
          paymentDate: pr.paymentDate,
          paymentMethod: pr.method || 'Cash',
          referenceNo: pr.referenceNo,
          receivedAmount: Number(pr.amount || 0),
          status: pr.status || 'Completed',
          notes: pr.notes,
        });
      });
    });
    return derived;
  }, [repHistory, portfolio?.collectionHistory, selectedRepMetrics]);

  // ── Overall KPI Summary Metrics ──
  const kpis = useMemo(() => {
    const totalCount = totalRecords || reps.length;
    const activeCount = reps.filter((r) => r.status === "Active").length;
    let totalOutstanding = 0;
    let totalCollected = 0;

    reps.forEach((r) => {
      const metrics = repMetricsMap.get(r.id);
      totalOutstanding += metrics ? metrics.totalOutstanding : (Number(r.totalOutstandingAmount) || 0);
      totalCollected += metrics ? metrics.totalCollected : (Number(r.totalCollectedAmount) || 0);
    });

    if (!hasLivePerfData && apiSummary) {
      return {
        totalCount: apiSummary.totalCount ?? totalCount,
        activeCount: apiSummary.activeCount ?? activeCount,
        totalOutstanding: apiSummary.totalOutstanding ?? totalOutstanding,
        totalCollected: apiSummary.totalCollected ?? totalCollected,
      };
    }

    return {
      totalCount,
      activeCount,
      totalOutstanding,
      totalCollected,
    };
  }, [reps, totalRecords, repMetricsMap, apiSummary, hasLivePerfData]);

  // ── Report: every page of the same sales-representative list API, same filters / merge / sort ──
  const fetchRepReportPages = (status?: "Active" | "Inactive") =>
    fetchAllReportRows<ApiSalesRepresentative>(async (page, size) => {
      const res = await salesRepresentativeApi.getList({
        page,
        limit: size,
        search: appliedSearch || undefined,
        status,
      });
      return {
        items:
          res?.success && Array.isArray(res.data)
            ? res.data.map(normalizeApiRep)
            : [],
        totalRecords: res?.pagination?.totalRecords,
        totalPages: res?.pagination?.totalPages,
        hasNextPage: res?.pagination?.hasNextPage,
      };
    });

  const loadRepReportRows = async (): Promise<ApiSalesRepresentative[]> => {
    let repList: ApiSalesRepresentative[] = [];

    if (appliedStatus === "ALL") {
      const [defaultReps, inactiveReps] = await Promise.all([
        fetchRepReportPages(),
        fetchRepReportPages("Inactive"),
      ]);
      const repMap = new Map<string, ApiSalesRepresentative>();
      defaultReps.forEach((r) => repMap.set(r.id, r));
      inactiveReps.forEach((r) => {
        if (r.status === "Inactive" || !repMap.has(r.id)) repMap.set(r.id, r);
      });
      inactiveRepsRef.current.forEach((inactiveRep, id) => {
        const current = repMap.get(id);
        repMap.set(id, current ? { ...current, status: "Inactive" } : inactiveRep);
      });
      repList = Array.from(repMap.values());
    } else {
      repList = await fetchRepReportPages(appliedStatus as "Active" | "Inactive");
      if (appliedStatus === "Inactive") {
        const repMap = new Map<string, ApiSalesRepresentative>();
        repList
          .filter((r) => r.status === "Inactive")
          .forEach((r) => repMap.set(r.id, r));
        inactiveRepsRef.current.forEach((inactiveRep, id) => {
          if (!repMap.has(id)) repMap.set(id, { ...inactiveRep, status: "Inactive" });
        });
        repList = Array.from(repMap.values());
      } else if (appliedStatus === "Active") {
        repList = repList.filter(
          (r) => r.status === "Active" && !inactiveRepsRef.current.has(r.id),
        );
      }
    }

    if (appliedSearch) {
      const q = appliedSearch.toLowerCase().trim();
      repList = repList.filter(
        (r) =>
          r.name.toLowerCase().includes(q) ||
          (r.mobile && r.mobile.includes(q)) ||
          (r.email && r.email.toLowerCase().includes(q)) ||
          (r.designation && r.designation.toLowerCase().includes(q)),
      );
    }

    return repList.sort((x, y) =>
      (x.name || "").localeCompare(y.name || "", undefined, { sensitivity: "base" }),
    );
  };

  // Same per-rep metrics and KPI totals as the on-screen list, computed for the report rows
  const getReportRepMetrics = (r: ApiSalesRepresentative) => {
    const live = repMetricsMap.get(r.id);
    if (live && hasLivePerfData) return live;
    return {
      customersCount: Number(r.assignedCustomersCount || 0),
      invoicesCount: Number(r.assignedInvoicesCount || 0),
      totalOutstanding: Number(r.totalOutstandingAmount || 0),
      totalCollected: Number(r.totalCollectedAmount || 0),
      collectionRatePercent: Number(r.collectionRatePercent || 0),
    };
  };
  const getReportKpis = (list: ApiSalesRepresentative[]) => {
    const totalOutstanding = list.reduce((acc, r) => acc + getReportRepMetrics(r).totalOutstanding, 0);
    const totalCollected = list.reduce((acc, r) => acc + getReportRepMetrics(r).totalCollected, 0);
    const activeCount = list.filter((r) => r.status === "Active").length;
    return {
      totalCount: list.length,
      activeCount,
      totalOutstanding,
      totalCollected,
    };
  };

  // ── Export to Excel ──
  const handleExportExcel = () =>
    runReport({
      label: "sales representatives",
      load: loadRepReportRows,
      onRows: (reportReps) => {
    const kpis = getReportKpis(reportReps);

    const excelRows = reportReps.map((r, idx) => {
      const m = getReportRepMetrics(r);
      return {
        sNo: idx + 1,
        name: r.name,
        mobile: r.mobile || "-",
        email: r.email || "-",
        designation: r.designation || "-",
        customersCount: m ? m.customersCount : Number(r.assignedCustomersCount || 0),
        invoicesCount: m ? m.invoicesCount : Number(r.assignedInvoicesCount || 0),
        outstanding: m ? m.totalOutstanding : Number(r.totalOutstandingAmount || 0),
        collected: m ? m.totalCollected : Number(r.totalCollectedAmount || 0),
        collectionRate: `${(m ? m.collectionRatePercent : (r.collectionRatePercent || 0)).toFixed(1)}%`,
        status: r.status,
      };
    });

    exportTableToExcel({
      filename: `Sales_Reps_Report_${new Date().toISOString().split("T")[0]}`,
      sheetName: "Sales Representatives",
      title: "YAA CREATIONS CRM - SALES REPRESENTATIVES DIRECTORY",
      subtitle: `Total Reps: ${reportReps.length} | Generated: ${new Date().toLocaleDateString('en-GB')}`,
      columns: [
        { header: "#", key: "sNo", align: "center", width: 8 },
        {
          header: "Representative Name",
          key: "name",
          align: "left",
          width: 26,
        },
        { header: "Mobile", key: "mobile", align: "left", width: 18 },
        { header: "Email", key: "email", align: "left", width: 24 },
        { header: "Designation", key: "designation", align: "left", width: 20 },
        {
          header: "Customers",
          key: "customersCount",
          align: "center",
          width: 12,
        },
        {
          header: "Invoices",
          key: "invoicesCount",
          align: "center",
          width: 12,
        },
        {
          header: "Outstanding (₹)",
          key: "outstanding",
          align: "right",
          type: "currency",
          width: 18,
        },
        {
          header: "Collected (₹)",
          key: "collected",
          align: "right",
          type: "currency",
          width: 18,
        },
        {
          header: "Collection Rate",
          key: "collectionRate",
          align: "center",
          width: 16,
        },
        { header: "Status", key: "status", align: "center", width: 14 },
      ],
      data: excelRows,
      summaryRow: {
        sNo: "TOTAL",
        name: `${reportReps.length} Representatives`,
        outstanding: kpis.totalOutstanding,
        collected: kpis.totalCollected,
      },
    });

    toast.success(
      `Sales Representatives Excel report downloaded (${reportReps.length} records)!`,
    );
      },
    });

  // Print Sales Representatives Table Report via universal printUtils
  const handlePrintTableReport = () =>
    runReport({
      label: "sales representatives",
      load: loadRepReportRows,
      onRows: (reportReps) => {
    const kpis = getReportKpis(reportReps);

    const printRows = reportReps.map((r, idx) => {
      const m = getReportRepMetrics(r);
      const outstanding = m ? m.totalOutstanding : Number(r.totalOutstandingAmount || 0);
      const collected = m ? m.totalCollected : Number(r.totalCollectedAmount || 0);
      const collectionRate = `${(m ? m.collectionRatePercent : (r.collectionRatePercent || 0)).toFixed(1)}%`;

      return {
        sNo: idx + 1,
        name: r.name,
        phone: r.mobile || "-",
        email: r.email || "-",
        assignedCustomers: m ? m.customersCount : Number(r.assignedCustomersCount || 0),
        outstanding: outstanding,
        collected: collected,
        collectionRate: collectionRate,
        status: r.status,
      };
    });

    printTableReport({
      title: "SALES REPRESENTATIVES PERFORMANCE REPORT",
      subtitle: `Total Sales Representatives: ${reportReps.length}`,
      columns: [
        { header: "#", key: "sNo", align: "center", width: "5%" },
        { header: "Representative", key: "name", align: "left", width: "20%" },
        { header: "Phone", key: "phone", align: "left", width: "14%" },
        { header: "Email", key: "email", align: "left", width: "18%" },
        { header: "Customers", key: "assignedCustomers", align: "center", width: "10%" },
        { header: "Outstanding (₹)", key: "outstanding", align: "right", type: "currency", width: "12%" },
        { header: "Collected (₹)", key: "collected", align: "right", type: "currency", width: "12%" },
        { header: "Status", key: "status", align: "center", width: "9%" },
      ],
      data: printRows,
      summaryRow: {
        sNo: "TOTAL",
        name: `${reportReps.length} Reps`,
        outstanding: kpis.totalOutstanding,
        collected: kpis.totalCollected,
      },
      metrics: [
        { label: "Total Outstanding", value: kpis.totalOutstanding },
        { label: "Total Collected", value: kpis.totalCollected },
        { label: "Active Representatives", value: kpis.activeCount },
      ],
    });
      },
    });

  // ─────────────────────────────────────────────────────────────────────────
  // RENDER
  // ─────────────────────────────────────────────────────────────────────────
  return (
    <div className="space-y-5 pb-16 font-sans">
      {(!isDetailModalOpen || !selectedRep) && (
        <>
      {/* ── 1. Top Header Card ── */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-[220px] flex-1">
          <div className="flex items-center gap-2.5 flex-wrap">
            <div className="w-8 h-8 rounded-lg bg-[#33077C]/10 text-[#33077C] flex items-center justify-center font-bold shrink-0">
              <UserCheck className="w-4.5 h-4.5" />
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight">
                Sales Representatives
              </h1>
              <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-purple-50 text-[#33077C] border border-purple-200">
                {totalRecords} total
              </span>
            </div>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 font-medium mt-1">
            Manage sales reps, portfolio metrics, and collection performance.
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
            variant="primary"
            size="md"
            onClick={openCreateModal}
            className="flex-1 sm:flex-initial justify-center"
            icon={<Plus className="w-4 h-4 text-white stroke-[2.5]" />}
          >
            Add Sales Representative
          </Button>
        </div>
      </div>

      {/* ── 2. Summary KPI Cards ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Total Reps */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4.5 sm:p-5 shadow-xs flex items-center justify-between">
          <div>
            <div className="text-[11px] sm:text-xs font-bold text-slate-500 uppercase tracking-wider">
              Total Representatives
            </div>
            <div className="text-xl sm:text-2xl font-black text-slate-900 mt-1">
              {kpis.totalCount}
            </div>
            <div className="text-[11px] text-slate-400 font-medium mt-0.5">
              Field &amp; portfolio managers
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-purple-50 text-[#33077C] flex items-center justify-center font-bold shrink-0">
            <UserCheck className="w-5 h-5" />
          </div>
        </div>

        {/* Card 2: Active Reps */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4.5 sm:p-5 shadow-xs flex items-center justify-between">
          <div>
            <div className="text-[11px] sm:text-xs font-bold text-emerald-600 uppercase tracking-wider">
              Active Representatives
            </div>
            <div className="text-xl sm:text-2xl font-black text-emerald-600 mt-1">
              {kpis.activeCount}
            </div>
            <div className="text-[11px] text-slate-400 font-medium mt-0.5">
              Assigned to active portfolios
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>

        {/* Card 3: Total Outstanding */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4.5 sm:p-5 shadow-xs flex items-center justify-between">
          <div>
            <div className="text-[11px] sm:text-xs font-bold text-rose-600 uppercase tracking-wider">
              Total Outstanding
            </div>
            <div className="text-xl sm:text-2xl font-black text-rose-600 mt-1">
              ₹
              {kpis.totalOutstanding.toLocaleString("en-IN", {
                maximumFractionDigits: 0,
              })}
            </div>
            <div className="text-[11px] text-slate-400 font-medium mt-0.5">
              Unsettled representative receivables
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center font-bold shrink-0">
            <Clock className="w-5 h-5" />
          </div>
        </div>

        {/* Card 4: Total Collected */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4.5 sm:p-5 shadow-xs flex items-center justify-between">
          <div>
            <div className="text-[11px] sm:text-xs font-bold text-emerald-600 uppercase tracking-wider">
              Total Collected
            </div>
            <div className="text-xl sm:text-2xl font-black text-emerald-600 mt-1">
              ₹
              {kpis.totalCollected.toLocaleString("en-IN", {
                maximumFractionDigits: 0,
              })}
            </div>
            <div className="text-[11px] text-slate-400 font-medium mt-0.5">
              Realized portfolio collections
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold shrink-0">
            <IndianRupee className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* ── 3. Search & Filter Bar ── */}
      <SearchBar
        value={pendingSearch}
        onChange={setPendingSearch}
        placeholder="Search by name, mobile, email, designation..."
        onSubmit={() => {
          const trimmed = pendingSearch.trim();
          const isSame =
            appliedSearch === trimmed &&
            appliedStatus === pendingStatus &&
            currentPage === 1;

          setAppliedSearch(trimmed);
          setAppliedStatus(pendingStatus);
          setCurrentPage(1);

          if (isSame) {
            loadReps();
          }
        }}
        onReset={() => {
          setPendingSearch("");
          setAppliedSearch("");
          setPendingStatus("ALL");
          setAppliedStatus("ALL");
          setCurrentPage(1);
          loadReps({ search: "", status: "ALL" });
        }}
        filterSlot={
          <div className="flex items-center gap-2.5 flex-wrap">
            <FilterDropdown
              placeholder="Status : All"
              value={pendingStatus}
              options={[
                { label: "Status : All", value: "ALL" },
                { label: "Active", value: "Active", dotColor: "#10b981" },
                { label: "Inactive", value: "Inactive", dotColor: "#64748b" },
              ]}
              onChange={(val) => {
                setPendingStatus(val as any);
              }}
            />
          </div>
        }
        rightSlot={
          <div className="flex items-center gap-3 pr-1">
            <span className="text-xs font-semibold text-slate-500">
              Total Reps :{" "}
              <span className="text-[#33077C] font-bold">
                {totalRecords || reps.length}
              </span>
            </span>
          </div>
        }
      />

      {/* ── 4. Main Data Table ── */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="overflow-x-auto min-h-[360px]">
          <table className="w-full text-left border-collapse border border-slate-200 text-sm">
            <CommonTableHead
              columns={[
                { label: "REPRESENTATIVE", align: "left", minWidth: "145px" },
                { label: "CONTACT INFO", align: "left", minWidth: "175px" },
                { label: "ASSIGNED\nCUSTOMERS", align: "center", minWidth: "95px", wrap: true },
                { label: "TOTAL\nINVOICES", align: "center", minWidth: "85px", wrap: true },
                { label: "OUTSTANDING", align: "right", minWidth: "120px" },
                { label: "COLLECTION", align: "right", minWidth: "115px" },
                { label: "STATUS", align: "center", minWidth: "95px" },
                { label: "ACTIONS", align: "center", minWidth: "75px" },
              ]}
            />
            <tbody className="divide-y divide-slate-100 font-sans">
              {isListLoading ? (
                <tr>
                  <td colSpan={8} className="text-center py-16">
                    <Loader2 className="w-8 h-8 mx-auto text-[#33077C] animate-spin mb-2" />
                    <p className="text-slate-500 text-sm font-medium">
                      Loading representatives…
                    </p>
                  </td>
                </tr>
              ) : listError ? (
                <tr>
                  <td colSpan={8} className="text-center py-12">
                    <AlertCircle className="w-8 h-8 mx-auto text-rose-400 mb-2" />
                    <p className="text-slate-700 font-semibold text-sm">
                      {listError}
                    </p>
                    <button
                      onClick={() => loadReps()}
                      className="mt-3 text-xs text-[#33077C] underline font-semibold cursor-pointer"
                    >
                      Retry
                    </button>
                  </td>
                </tr>
              ) : reps.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-center py-12 text-slate-400">
                    <UserCheck className="w-10 h-10 mx-auto text-slate-300 mb-2 stroke-[1.5]" />
                    <p className="font-semibold text-slate-600 text-sm">
                      No Sales Representatives Found
                    </p>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {appliedSearch
                        ? "Try adjusting your search."
                        : 'Click "Add Sales Representative" to register one.'}
                    </p>
                  </td>
                </tr>
              ) : (
                pagedReps.map((rep) => {
                  const metrics = repMetricsMap.get(rep.id);
                  const custCount = metrics ? metrics.customersCount : (rep.assignedCustomersCount ?? 0);
                  const invCount = metrics ? metrics.invoicesCount : (rep.assignedInvoicesCount ?? 0);
                  const outstanding = metrics ? metrics.totalOutstanding : (rep.totalOutstandingAmount ?? 0);
                  const collected = metrics ? metrics.totalCollected : (rep.totalCollectedAmount ?? 0);

                  return (
                    <tr
                      key={rep.id}
                      onClick={() => openDetailModal(rep)}
                      className="hover:bg-purple-50/30 transition-colors cursor-pointer group border-b border-slate-100"
                    >
                      {/* 1. Representative Name */}
                      <td className="py-3.5 px-3 font-semibold text-slate-900 group-hover:text-[#33077C] transition-colors align-middle border border-slate-200">
                        <span className="font-semibold text-slate-900 text-sm">
                          {rep.name}
                        </span>
                      </td>

                      {/* 2. Contact Info */}
                      <td className="py-3.5 px-3 align-middle border border-slate-200">
                        <div className="space-y-1 text-xs">
                          {rep.mobile && (
                            <div className="flex items-center gap-1.5 text-slate-700 font-semibold whitespace-nowrap">
                              <Phone className="w-3 h-3 text-[#33077C] shrink-0" />
                              <span>{rep.mobile}</span>
                            </div>
                          )}
                          {rep.email && (
                            <div className="flex items-center gap-1.5 text-slate-500 font-medium">
                              <Mail className="w-3 h-3 text-slate-400 shrink-0" />
                              <span className="truncate max-w-[175px]">{rep.email}</span>
                            </div>
                          )}
                          {!rep.mobile && !rep.email && (
                            <span className="text-slate-400 text-xs">—</span>
                          )}
                        </div>
                      </td>

                      {/* 4. Assigned Customers */}
                      <td className="py-3.5 px-3 text-center align-middle border border-slate-200">
                        <span className={`inline-flex items-center justify-center min-w-[28px] h-6 px-2.5 rounded-full text-xs sm:text-[13px] font-bold ${
                          custCount > 0 ? "bg-purple-100 text-[#33077C] border border-purple-200" : "bg-slate-100 text-slate-700"
                        }`}>
                          {custCount}
                        </span>
                      </td>

                      {/* 6. Total Invoices */}
                      <td className="py-3.5 px-3 text-center align-middle border border-slate-200">
                        <span className={`inline-flex items-center justify-center min-w-[28px] h-6 px-2.5 rounded-full text-xs sm:text-[13px] font-bold ${
                          invCount > 0 ? "bg-purple-50 text-[#33077C] border border-purple-200" : "bg-slate-100 text-slate-700"
                        }`}>
                          {invCount}
                        </span>
                      </td>

                      {/* 7. Total Outstanding */}
                      <td className="py-3.5 px-3.5 text-right align-middle whitespace-nowrap border border-slate-200">
                        {outstanding > 0 ? (
                          <span className="font-bold text-rose-600 bg-rose-50 px-2.5 py-0.5 rounded border border-rose-200 text-xs sm:text-[13px]">
                            ₹{fmt(outstanding)}
                          </span>
                        ) : (
                          <span className="text-xs sm:text-[13px] font-medium text-emerald-600 bg-emerald-50 px-2.5 py-0.5 rounded border border-emerald-200">
                            ₹0.00
                          </span>
                        )}
                      </td>

                      {/* 8. Total Collected */}
                      <td className="py-3.5 px-3.5 text-right align-middle whitespace-nowrap border border-slate-200">
                        <span className="font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded border border-emerald-200 text-xs sm:text-[13px]">
                          ₹{fmt(collected)}
                        </span>
                      </td>

                      {/* 9. Status */}
                      <td className="py-3.5 px-3 text-center align-middle border border-slate-200">
                        {rep.status === "Active" ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />{" "}
                            Active
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-600 border border-slate-200">
                            <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />{" "}
                            Inactive
                          </span>
                        )}
                      </td>

                      {/* 10. Actions */}
                      <td
                        className="py-3.5 px-3 text-center whitespace-nowrap align-middle border border-slate-200"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center justify-center gap-1">
                          <SaleActionDropdown
                            items={[
                              {
                                label: 'View Details',
                                variant: 'view',
                                onClick: () => openDetailModal(rep),
                              },
                              {
                                label: 'Edit',
                                variant: 'edit',
                                onClick: () => openEditModal(rep),
                              },
                              {
                                label: rep.status === 'Active' ? 'Set as Inactive' : 'Set as Active',
                                variant: rep.status === 'Active' ? 'deactivate' : 'activate',
                                onClick: () => handleToggleStatus(rep, rep.status === 'Active' ? 'Inactive' : 'Active'),
                              },
                              {
                                label: 'Delete Representative',
                                variant: 'delete',
                                onClick: () => {
                                  setDeleteTargetRep(rep);
                                  setDeleteRepError(null);
                                  setIsDeleteModalOpen(true);
                                },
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

      {/* Pagination */}
      {!isListLoading && reps.length > 0 && (
        <Pagination
          totalItems={totalRecords}
          currentPage={currentPage}
          pageSize={pageSize}
          pageSizeOptions={[5, 10, 20, 50]}
          onPageChange={setCurrentPage}
          onPageSizeChange={(newSize) => {
            setPageSize(newSize);
            setCurrentPage(1);
          }}
        />
      )}
        </>
      )}

      {/* Delete Confirmation Modal */}
      <DeleteConfirmationModal
        variant="centered"
        isOpen={isDeleteModalOpen}
        onClose={() => {
          if (!isDeletingRep) {
            setIsDeleteModalOpen(false);
            setDeleteTargetRep(null);
            setDeleteRepError(null);
          }
        }}
        onConfirm={handleConfirmDelete}
        entityName="Sales Representative"
        recordName={
          deleteTargetRep
            ? `${deleteTargetRep.name}${deleteTargetRep.designation ? ` (${deleteTargetRep.designation})` : ""}`
            : undefined
        }
        isLoading={isDeletingRep}
        error={deleteRepError}
      />

      {/* ================================================================ */}
      {/* ADD / EDIT MODAL                                                  */}
      {/* ================================================================ */}
      <Modal
        isOpen={isFormModalOpen}
        onClose={() => setIsFormModalOpen(false)}
        title={
          editingRep ? `Edit: ${editingRep.name}` : "Add Sales Representative"
        }
        subtitle={
          editingRep
            ? "Update representative information and status"
            : "Fill in the details to register a new sales representative"
        }
        maxWidth="lg"
        headerGradient={true}
        showBackIcon={true}
        hideCloseButton={true}
        onBack={() => setIsFormModalOpen(false)}
      >
        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          <div className="space-y-4 p-2 sm:p-4 text-xs">
            {/* Name */}
            <div>
              <FormLabel required>Full Name</FormLabel>
              <input
                type="text"
                {...register("name")}
                placeholder="e.g. Rajesh Kumar"
                className={getFormInputCls(Boolean(errors.name))}
              />
              <FormError error={errors.name} />
            </div>

            {/* Mobile */}
            <div data-field="mobile">
              <PhoneField
                label="Mobile Number"
                required
                value={watch("mobile") || ""}
                error={errors.mobile?.message as string | undefined}
                placeholder="Enter mobile number"
                onChange={(v) => setValue("mobile", v, { shouldValidate: isSubmitted })}
              />
            </div>

            {/* Email */}
            <div>
              <FormLabel required>Email Address</FormLabel>
              <input
                type="email"
                {...register("email")}
                placeholder="e.g. rajesh.kumar@example.com"
                className={getFormInputCls(Boolean(errors.email))}
              />
              <FormError error={errors.email} />
            </div>

            {/* Designation */}
            <div>
              <FormLabel>Designation (Optional)</FormLabel>
              <input
                type="text"
                {...register("designation")}
                placeholder="e.g. Senior Sales Executive"
                className={FORM_INPUT_CLS}
              />
            </div>

            {/* Status */}
            <div>
              <FormLabel required>Status</FormLabel>
              <div className="grid grid-cols-2 gap-3">
                {(["Active", "Inactive"] as const).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() =>
                      setValue("status", s, { shouldValidate: isSubmitted })
                    }
                    className={`h-11 rounded-xl border flex items-center justify-center gap-2 font-bold text-xs sm:text-[13px] cursor-pointer transition-all ${
                      watchStatus === s
                        ? s === "Active"
                          ? "bg-emerald-50 border-emerald-400 text-emerald-800 shadow-2xs ring-2 ring-emerald-500/20"
                          : "bg-slate-100 border-slate-400 text-slate-800 shadow-2xs ring-2 ring-slate-400/20"
                        : "border-slate-200 text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    <span
                      className={`w-2 h-2 rounded-full ${s === "Active" ? "bg-emerald-600" : "bg-slate-400"}`}
                    />
                    <span>{s}</span>
                  </button>
                ))}
              </div>
              <FormError error={errors.status} />
            </div>
          </div>

          <div className="pt-4 mt-2 flex justify-end items-center gap-3 border-t border-slate-100 px-2 sm:px-4 pb-2">
            <button
              type="button"
              onClick={() => setIsFormModalOpen(false)}
              className="h-10 px-4 rounded-xl border border-slate-200 hover:border-slate-300 text-xs sm:text-[13px] font-bold text-slate-600 hover:bg-slate-50 transition-all cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="h-10 px-5 rounded-xl bg-[#33077C] hover:bg-[#4309A2] text-white text-xs sm:text-[13px] font-bold shadow-md hover:shadow-lg transition-all active:scale-[0.98] cursor-pointer flex items-center gap-2 disabled:opacity-60"
            >
              {isSubmitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Check className="w-4 h-4 stroke-[2.5]" />
              )}
              <span>
                {editingRep ? "Save Changes" : "Create Representative"}
              </span>
            </button>
          </div>
        </form>
      </Modal>

      {/* ================================================================ */}
      {/* DETAIL / PORTFOLIO PAGE (keeps Sidebar & Top Header visible)         */}
      {/* ================================================================ */}
      {isDetailModalOpen && selectedRep && (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden animate-in fade-in duration-150">
          {/* Header Banner */}
          <div
            className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 px-4 sm:px-6 py-4 text-white"
            style={{ background: "#33077C" }}
          >
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <button
                type="button"
                onClick={() => setIsDetailModalOpen(false)}
                className="p-1.5 -ml-1 rounded-xl text-white hover:bg-white/20 active:scale-95 transition-all cursor-pointer flex items-center justify-center shrink-0"
                title="Back to Representatives"
              >
                <ArrowLeft className="w-5 h-5 stroke-[2.5]" />
              </button>
              <div className="min-w-0 flex-1">
                <h2 className="text-lg sm:text-xl font-bold tracking-tight truncate text-white">
                  {`Sales Representative: ${selectedRep.name}`}
                </h2>
                <p className="text-xs sm:text-sm mt-0.5 text-white/90 font-medium truncate">
                  {`${selectedRep.mobile}${selectedRep.email ? ` • ${selectedRep.email}` : ""}${selectedRep.designation ? ` • ${selectedRep.designation}` : ""}`}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsDetailModalOpen(false)}
              className="h-9 px-3.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs sm:text-[13px] font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Representatives</span>
            </button>
          </div>

          <div className="p-5 sm:p-6">
          <div className="space-y-6 text-sm">
            {/* Top Bar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 sm:p-5 rounded-xl bg-slate-50 border border-slate-200">
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-xl bg-[#33077C] text-white font-bold text-base flex items-center justify-center shrink-0">
                  {selectedRep.name.charAt(0).toUpperCase()}
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-lg sm:text-xl font-bold text-slate-900">
                      {selectedRep.name}
                    </h3>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                        selectedRep.status === "Active"
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-slate-200 text-slate-700"
                      }`}
                    >
                      {selectedRep.status}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-xs sm:text-sm text-slate-500 mt-1">
                    <span className="flex items-center gap-1.5">
                      <Phone className="w-3.5 h-3.5 text-slate-400" />
                      {selectedRep.mobile}
                    </span>
                    {selectedRep.email && (
                      <span className="flex items-center gap-1.5">
                        <Mail className="w-3.5 h-3.5 text-slate-400" />
                        {selectedRep.email}
                      </span>
                    )}
                    {selectedRep.designation && (
                      <span className="text-slate-500 italic">
                        {selectedRep.designation}
                      </span>
                    )}
                    {selectedRep.hasLogin && (
                      <span className="px-2.5 py-0.5 rounded bg-purple-50 text-[#33077C] text-xs font-bold border border-purple-200">
                        Has Login
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* ── Portfolio loading ── */}
            {isPortfolioLoading ? (
              <div className="py-12 text-center">
                <Loader2 className="w-8 h-8 animate-spin mx-auto text-[#33077C] mb-2" />
                <p className="text-slate-500 text-sm">Loading portfolio…</p>
              </div>
            ) : (
              <>
                {/* ── 6 Performance KPI Cards (Sales & Collection Performance) ── */}
                <div>
                  <h4 className="text-xs sm:text-sm font-bold uppercase tracking-wider text-slate-500 mb-3">
                    Sales &amp; Collection Performance
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    <div className="p-4 sm:p-5 rounded-2xl bg-purple-50/60 border border-purple-200/80 flex items-center justify-between gap-3 shadow-2xs">
                      <div>
                        <span className="text-xs font-bold text-[#33077C] uppercase tracking-wider block">
                          Assigned Customers
                        </span>
                        <p className="text-2xl font-extrabold text-slate-900 mt-1">
                          {portfolioCustomers.length || (summary?.totalAssignedCustomers ?? selectedRepMetrics?.customersCount ?? selectedRep.assignedCustomersCount ?? 0)}
                        </p>
                      </div>
                      <div className="w-10 h-10 rounded-xl bg-white text-[#33077C] border border-purple-200/70 flex items-center justify-center shrink-0 shadow-2xs">
                        <Users className="w-5 h-5" />
                      </div>
                    </div>

                    <div className="p-4 sm:p-5 rounded-2xl bg-indigo-50/60 border border-indigo-200/80 flex items-center justify-between gap-3 shadow-2xs">
                      <div>
                        <span className="text-xs font-bold text-indigo-800 uppercase tracking-wider block">
                          Total Invoices
                        </span>
                        <p className="text-2xl font-extrabold text-slate-900 mt-1">
                          {portfolioInvoices.length || (summary?.totalAssignedInvoices ?? selectedRepMetrics?.invoicesCount ?? selectedRep.assignedInvoicesCount ?? 0)}
                        </p>
                      </div>
                      <div className="w-10 h-10 rounded-xl bg-white text-indigo-700 border border-indigo-200/70 flex items-center justify-center shrink-0 shadow-2xs">
                        <ShoppingCart className="w-5 h-5" />
                      </div>
                    </div>

                    <div className="p-4 sm:p-5 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3 shadow-2xs">
                      <div>
                        <span className="text-xs font-bold text-slate-600 uppercase tracking-wider block">
                          Total Invoiced
                        </span>
                        <p className="text-2xl font-extrabold text-slate-900 mt-1">
                          ₹{fmt(
                            selectedRepMetrics?.totalInvoiceAmount ??
                            ((selectedRepMetrics?.totalCollected ?? 0) + (selectedRepMetrics?.totalOutstanding ?? 0))
                          )}
                        </p>
                      </div>
                      <div className="w-10 h-10 rounded-xl bg-white text-slate-700 border border-slate-200 flex items-center justify-center shrink-0 shadow-2xs">
                        <Receipt className="w-5 h-5" />
                      </div>
                    </div>

                    <div className="p-4 sm:p-5 rounded-2xl bg-emerald-50/60 border border-emerald-200/80 flex items-center justify-between gap-3 shadow-2xs">
                      <div>
                        <span className="text-xs font-bold text-emerald-800 uppercase tracking-wider block">
                          Total Collected
                        </span>
                        <p className="text-2xl font-extrabold text-emerald-700 mt-1">
                          ₹{fmt(
                            selectedRepMetrics?.totalCollected ??
                            summary?.totalCollectedAmount ??
                            selectedRep.totalCollectedAmount ??
                            0
                          )}
                        </p>
                      </div>
                      <div className="w-10 h-10 rounded-xl bg-white text-emerald-600 border border-emerald-200/70 flex items-center justify-center shrink-0 shadow-2xs">
                        <CheckCircle2 className="w-5 h-5" />
                      </div>
                    </div>

                    <div className="p-4 sm:p-5 rounded-2xl bg-rose-50/60 border border-rose-200/80 flex items-center justify-between gap-3 shadow-2xs">
                      <div>
                        <span className="text-xs font-bold text-rose-800 uppercase tracking-wider block">
                          Total Outstanding
                        </span>
                        <p className="text-2xl font-extrabold text-rose-600 mt-1">
                          ₹{fmt(
                            selectedRepMetrics?.totalOutstanding ??
                            summary?.totalOutstandingAmount ??
                            selectedRep.totalOutstandingAmount ??
                            0
                          )}
                        </p>
                      </div>
                      <div className="w-10 h-10 rounded-xl bg-white text-rose-600 border border-rose-200/70 flex items-center justify-center shrink-0 shadow-2xs">
                        <IndianRupee className="w-5 h-5" />
                      </div>
                    </div>

                    <div className="p-4 sm:p-5 rounded-2xl bg-purple-50/60 border border-purple-200/80 flex items-center justify-between gap-3 shadow-2xs">
                      <div className="flex-1 min-w-0">
                        <span className="text-xs font-bold text-[#33077C] uppercase tracking-wider block">
                          Collection Rate
                        </span>
                        <p className="text-2xl font-extrabold text-[#33077C] mt-1">
                          {(
                            selectedRepMetrics?.collectionRatePercent ??
                            summary?.collectionRatePercent ??
                            selectedRep.collectionRatePercent ??
                            0
                          ).toFixed(1)}%
                        </p>
                        <div className="mt-2 h-1.5 w-full rounded-full bg-purple-200/70 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[#33077C] transition-all duration-300"
                            style={{
                              width: `${Math.min(
                                100,
                                Math.max(
                                  0,
                                  selectedRepMetrics?.collectionRatePercent ??
                                    summary?.collectionRatePercent ??
                                    selectedRep.collectionRatePercent ??
                                    0
                                )
                              )}%`,
                            }}
                          />
                        </div>
                      </div>
                      <div className="w-10 h-10 rounded-xl bg-white text-[#33077C] border border-purple-200/70 flex items-center justify-center shrink-0 shadow-2xs">
                        <TrendingUp className="w-5 h-5" />
                      </div>
                    </div>
                  </div>
                </div>

                {/* ── Tab Navigation ── */}
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center gap-2.5">
                    {(
                      [
                        {
                          key: "customers",
                          icon: Users,
                          label: `Assigned Customers (${portfolioCustomers.length})`,
                        },
                        {
                          key: "history",
                          icon: Receipt,
                          label: `Collection Performance (${history.length})`,
                        },
                      ] as const
                    ).map(({ key, icon: Icon, label }) => {
                      const isActive = activeRepTab === key;
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => setActiveRepTab(key)}
                          className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer flex items-center gap-2 whitespace-nowrap ${
                            isActive
                              ? "bg-[#33077C] text-white shadow-sm"
                              : "bg-white text-slate-700 border border-slate-200 hover:border-slate-300 shadow-2xs"
                          }`}
                        >
                          {isActive ? (
                            <Check className="w-3.5 h-3.5 stroke-[3] text-white shrink-0" />
                          ) : (
                            <Icon className="w-4 h-4 text-slate-500 shrink-0" />
                          )}
                          <span>{label}</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* TAB 1: ASSIGNED CUSTOMERS */}
                  {activeRepTab === "customers" && (
                    <div>
                      <div className="flex items-center justify-between mb-2.5">
                        <h4 className="text-xs sm:text-sm font-bold uppercase tracking-wider text-slate-700">
                          Assigned Customers ({portfolioCustomers.length})
                        </h4>
                        <button
                          type="button"
                          onClick={() => {
                            setIsDetailModalOpen(false);
                            navigate("/sale-management/sales/customer");
                          }}
                          className="text-xs sm:text-sm font-semibold text-[#33077C] hover:underline flex items-center gap-1 cursor-pointer"
                        >
                          <span>View Customer Directory</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="rounded-2xl border border-slate-200/90 overflow-x-auto bg-white shadow-xs">
                        <table className="w-full min-w-[680px] text-left border-collapse border border-slate-200 text-sm">
                          <CommonTableHead
                            columns={[
                              { label: "CUSTOMER", align: "left", minWidth: "180px" },
                              { label: "PHONE", align: "left", minWidth: "135px" },
                              { label: "EMAIL", align: "left", minWidth: "190px" },
                              { label: "INVOICES", align: "center", minWidth: "100px" },
                              { label: "OUTSTANDING", align: "right", minWidth: "135px" },
                            ]}
                          />
                          <tbody className="divide-y divide-slate-100">
                            {portfolioCustomers.length === 0 ? (
                              <tr>
                                <td
                                  colSpan={5}
                                  className="text-center py-12 text-slate-400"
                                >
                                  <Users className="w-7 h-7 mx-auto mb-1.5 text-slate-300" />
                                  <p className="font-semibold text-slate-500">
                                    No Customers Assigned Yet
                                  </p>
                                </td>
                              </tr>
                            ) : (
                              portfolioCustomers.map((cust) => (
                                <tr
                                  key={cust.id}
                                  className="hover:bg-purple-50/35 transition-colors"
                                >
                                  <td className="py-3.5 px-4 border border-slate-200 font-semibold text-slate-900">
                                    <button
                                      type="button"
                                      onClick={() => setSelectedCustomerDetail(cust)}
                                      className="inline-block font-bold text-[#33077C] hover:text-[#4309A2] underline decoration-[#33077C]/45 underline-offset-2 hover:decoration-[#33077C] transition-colors cursor-pointer text-left"
                                      title="View customer invoices summary"
                                    >
                                      {cust.name}
                                    </button>
                                    {cust.company && (
                                      <div className="text-xs text-slate-500 font-normal mt-0.5">
                                        {cust.company}
                                      </div>
                                    )}
                                  </td>
                                  <td className="py-3.5 px-4 border border-slate-200 text-slate-600 font-medium whitespace-nowrap">
                                    {cust.phone || "—"}
                                  </td>
                                  <td className="py-3.5 px-4 border border-slate-200 text-slate-600 font-medium">
                                    {cust.email || "—"}
                                  </td>
                                  <td className="py-3.5 px-4 border border-slate-200 text-center">
                                    <span className="inline-flex items-center justify-center min-w-[28px] h-6 px-2.5 rounded-full text-xs sm:text-[13px] font-bold bg-purple-50 text-[#33077C] border border-purple-200">
                                      {cust.totalInvoicesCount ?? 0}
                                    </span>
                                  </td>
                                  <td className="py-3.5 px-4 border border-slate-200 text-right whitespace-nowrap">
                                    {(cust.outstandingBalance ?? 0) > 0 ? (
                                      <span className="font-bold text-rose-600">
                                        ₹{fmt(cust.outstandingBalance!)}
                                      </span>
                                    ) : (
                                      <span className="text-emerald-600 font-semibold">
                                        ₹0.00
                                      </span>
                                    )}
                                  </td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {/* TAB 2: COLLECTION PERFORMANCE (HISTORY) */}
                  {activeRepTab === "history" && (
                    <div>
                      <div className="flex items-center justify-between mb-2.5">
                        <h4 className="text-xs sm:text-sm font-bold uppercase tracking-wider text-slate-700">
                          Payments Collected ({history.length})
                        </h4>
                        <button
                          type="button"
                          onClick={() => {
                            setIsDetailModalOpen(false);
                            navigate("/sale-management/sales/collections");
                          }}
                          className="text-xs sm:text-sm font-semibold text-[#33077C] hover:underline flex items-center gap-1 cursor-pointer"
                        >
                          <span>Open Collections</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="rounded-2xl border border-slate-200/90 overflow-x-auto bg-white shadow-xs">
                        <table className="w-full min-w-[780px] text-left border-collapse border border-slate-200 text-sm">
                          <CommonTableHead
                            columns={[
                              { label: "RECEIPT ID", align: "left", minWidth: "145px" },
                              { label: "DATE", align: "left", minWidth: "110px" },
                              { label: "CUSTOMER", align: "left", minWidth: "150px" },
                              { label: "INVOICE", align: "left", minWidth: "130px" },
                              { label: "MODE", align: "left", minWidth: "120px" },
                              { label: "REF / TXN NO", align: "left", minWidth: "160px" },
                              { label: "AMOUNT COLLECTED", align: "right", minWidth: "145px" },
                            ]}
                          />
                          <tbody className="divide-y divide-slate-100">
                            {history.length === 0 ? (
                              <tr>
                                <td
                                  colSpan={7}
                                  className="text-center py-12 text-slate-400"
                                >
                                  <Receipt className="w-7 h-7 mx-auto mb-1.5 text-slate-300" />
                                  <p className="font-semibold text-slate-500">
                                    No Payments Recorded Yet
                                  </p>
                                </td>
                              </tr>
                            ) : (
                              history.map((p) => {
                                const receiptLabel = formatReceiptLabel(p.receiptNo, p.id);
                                const rawReceipt = (p.receiptNo || p.id || "").trim();
                                const refText =
                                  p.referenceNo && p.referenceNo.trim() !== rawReceipt
                                    ? p.referenceNo.trim()
                                    : "";
                                return (
                                  <tr
                                    key={p.id}
                                    className="hover:bg-purple-50/35 transition-colors"
                                  >
                                    <td
                                      className="py-3.5 px-4 border border-slate-200 font-bold text-[#33077C]"
                                      title={rawReceipt || undefined}
                                    >
                                      <span className="inline-block max-w-[170px] truncate align-middle">
                                        {receiptLabel}
                                      </span>
                                    </td>
                                    <td className="py-3.5 px-4 border border-slate-200 text-slate-600 whitespace-nowrap">
                                      {formatDate(p.paymentDate)}
                                    </td>
                                    <td className="py-3.5 px-4 border border-slate-200 font-semibold text-slate-900 whitespace-nowrap">
                                      {p.customerName || p.partyName || p.customer?.name || "—"}
                                    </td>
                                    <td className="py-3.5 px-4 border border-slate-200 text-slate-700 font-medium whitespace-nowrap">
                                      {p.invoiceNo || p.invoiceNumber || "—"}
                                    </td>
                                    <td className="py-3.5 px-4 border border-slate-200 whitespace-nowrap">
                                      <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-slate-100 text-xs sm:text-[13px] font-semibold text-slate-700 border border-slate-200/80">
                                        {p.paymentMethod || p.paymentType || "—"}
                                      </span>
                                    </td>
                                    <td
                                      className="py-3.5 px-4 border border-slate-200 text-slate-500"
                                      title={refText || undefined}
                                    >
                                      {refText ? (
                                        <span className="inline-block max-w-[180px] truncate align-middle">
                                          {refText}
                                        </span>
                                      ) : (
                                        "—"
                                      )}
                                    </td>
                                    <td className="py-3.5 px-4 border border-slate-200 text-right font-bold text-emerald-600 whitespace-nowrap">
                                      ₹{fmt(Number(p.receivedAmount || p.amount || 0))}
                                    </td>
                                  </tr>
                                );
                              })
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              </>
            )}

            {/* Footer */}
            <div className="pt-4 flex justify-end border-t border-slate-100">
              <button
                type="button"
                onClick={() => setIsDetailModalOpen(false)}
                className="h-10 px-5 rounded-xl border border-slate-200 hover:border-slate-300 text-xs sm:text-[13px] font-bold text-slate-600 hover:bg-slate-50 hover:text-slate-800 transition-all cursor-pointer shadow-2xs flex items-center gap-2"
              >
                <ArrowLeft className="w-4 h-4 text-slate-500" />
                <span>Back to Representatives</span>
              </button>
            </div>
          </div>
          </div>
        </div>
      )}
      {selectedCustomerDetail && (
        <Modal
          isOpen={Boolean(selectedCustomerDetail)}
          onClose={() => setSelectedCustomerDetail(null)}
          title={`Customer Invoices: ${selectedCustomerDetail.name}`}
          subtitle={[selectedCustomerDetail.phone, selectedCustomerDetail.email, selectedCustomerDetail.company]
            .filter(Boolean)
            .join(" - ") || "Assigned customer invoice summary"}
          maxWidth="4xl"
          headerGradient={true}
          showBackIcon={true}
          hideCloseButton={true}
          onBack={() => setSelectedCustomerDetail(null)}
        >
          <div className="space-y-6 p-1 sm:p-2 pb-4 text-[13px]">
            {/* Customer Summary KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              <div className="p-4 rounded-2xl bg-purple-50/60 border border-purple-200/80 flex items-center justify-between gap-3 shadow-2xs">
                <div>
                  <span className="text-[11px] font-bold text-[#33077C] uppercase tracking-wider block">
                    Invoices Generated
                  </span>
                  <p className="text-2xl font-extrabold text-slate-900 mt-1">
                    {selectedCustomerSummary.totalInvoices}
                  </p>
                </div>
                <div className="w-10 h-10 rounded-xl bg-white text-[#33077C] border border-purple-200/70 flex items-center justify-center shrink-0 shadow-2xs">
                  <ShoppingCart className="w-5 h-5" />
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3 shadow-2xs">
                <div>
                  <span className="text-[11px] font-bold text-slate-600 uppercase tracking-wider block">
                    Total Amount
                  </span>
                  <p className="text-xl font-extrabold text-slate-900 mt-1">
                    ₹{fmt(selectedCustomerSummary.totalAmount)}
                  </p>
                </div>
                <div className="w-10 h-10 rounded-xl bg-white text-slate-700 border border-slate-200 flex items-center justify-center shrink-0 shadow-2xs">
                  <Receipt className="w-5 h-5" />
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-emerald-50/60 border border-emerald-200/80 flex items-center justify-between gap-3 shadow-2xs">
                <div>
                  <span className="text-[11px] font-bold text-emerald-800 uppercase tracking-wider block">
                    Paid Amount
                  </span>
                  <p className="text-xl font-extrabold text-emerald-700 mt-1">
                    ₹{fmt(selectedCustomerSummary.paidAmount)}
                  </p>
                </div>
                <div className="w-10 h-10 rounded-xl bg-white text-emerald-600 border border-emerald-200/70 flex items-center justify-center shrink-0 shadow-2xs">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-rose-50/60 border border-rose-200/80 flex items-center justify-between gap-3 shadow-2xs">
                <div>
                  <span className="text-[11px] font-bold text-rose-800 uppercase tracking-wider block">
                    Outstanding
                  </span>
                  <p className="text-xl font-extrabold text-rose-600 mt-1">
                    ₹{fmt(selectedCustomerSummary.outstandingAmount)}
                  </p>
                </div>
                <div className="w-10 h-10 rounded-xl bg-white text-rose-600 border border-rose-200/70 flex items-center justify-center shrink-0 shadow-2xs">
                  <IndianRupee className="w-5 h-5" />
                </div>
              </div>
            </div>

            {/* Customer Invoices List */}
            <div>
              <div className="flex items-center justify-between mb-2.5">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                  Generated Invoices ({selectedCustomerSummary.invoices.length})
                </h4>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCustomerDetail(null);
                    setIsDetailModalOpen(false);
                    navigate("/sale-management/sales/collections");
                  }}
                  className="text-xs font-semibold text-[#33077C] hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <span>Open Collections</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="rounded-2xl border border-slate-200/90 overflow-x-auto bg-white shadow-xs">
                <table className="w-full min-w-[740px] text-left border-collapse border border-slate-200 text-sm">
                  <CommonTableHead
                    columns={[
                      { label: "INVOICE NO", align: "left", minWidth: "135px" },
                      { label: "INVOICE DATE", align: "left", minWidth: "115px" },
                      { label: "DUE DATE", align: "left", minWidth: "115px" },
                      { label: "TOTAL AMOUNT", align: "right", minWidth: "130px" },
                      { label: "PAID AMOUNT", align: "right", minWidth: "125px" },
                      { label: "OUTSTANDING", align: "right", minWidth: "125px" },
                      { label: "STATUS", align: "center", minWidth: "130px" },
                    ]}
                  />
                  <tbody className="divide-y divide-slate-100">
                    {selectedCustomerSummary.invoices.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="text-center py-12 text-slate-400">
                          <Receipt className="w-7 h-7 mx-auto mb-1.5 text-slate-300" />
                          <p className="font-semibold text-slate-500">
                            No Invoices Generated Yet
                          </p>
                        </td>
                      </tr>
                    ) : (
                      selectedCustomerSummary.invoices.map((inv) => {
                        const totalAmt = Number(inv.grandTotal || 0);
                        const balanceAmt = Number(
                          inv.balance ?? Math.max(0, totalAmt - Number(inv.paidAmount || 0)),
                        );
                        const paidAmt = Number(
                          inv.paidAmount ?? Math.max(0, totalAmt - balanceAmt),
                        );
                        const payStatus =
                          inv.paymentStatus ||
                          (balanceAmt <= 0 ? "Paid" : paidAmt > 0 ? "Partial" : "Unpaid");
                        return (
                          <tr
                            key={inv.id || inv.invoiceNo}
                            className="hover:bg-purple-50/35 transition-colors"
                          >
                            <td className="py-3.5 px-4 border border-slate-200 font-bold text-[#33077C] whitespace-nowrap">
                              {inv.invoiceNo}
                            </td>
                            <td className="py-3.5 px-4 border border-slate-200 text-slate-600 whitespace-nowrap">
                              {formatDate(inv.invoiceDate)}
                            </td>
                            <td className="py-3.5 px-4 border border-slate-200 text-slate-600 whitespace-nowrap">
                              {formatDate(inv.dueDate, "—")}
                            </td>
                            <td className="py-3.5 px-4 border border-slate-200 text-right font-semibold text-slate-900 whitespace-nowrap">
                              ₹{fmt(totalAmt)}
                            </td>
                            <td className="py-3.5 px-4 border border-slate-200 text-right font-semibold text-emerald-700 whitespace-nowrap">
                              ₹{fmt(paidAmt)}
                            </td>
                            <td className="py-3.5 px-4 border border-slate-200 text-right whitespace-nowrap">
                              <span
                                className={`font-bold ${
                                  balanceAmt > 0 ? "text-rose-600" : "text-emerald-600"
                                }`}
                              >
                                ₹{fmt(balanceAmt)}
                              </span>
                            </td>
                            <td className="py-3.5 px-4 border border-slate-200 text-center whitespace-nowrap">
                              <span
                                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold ${
                                  payStatus === "Paid"
                                    ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                    : payStatus === "Partial"
                                      ? "bg-amber-50 text-amber-700 border border-amber-200"
                                      : "bg-rose-50 text-rose-700 border border-rose-200"
                                }`}
                              >
                                <span
                                  className={`w-1.5 h-1.5 rounded-full ${
                                    payStatus === "Paid"
                                      ? "bg-emerald-500"
                                      : payStatus === "Partial"
                                        ? "bg-amber-500"
                                        : "bg-rose-500"
                                  }`}
                                />
                                {payStatus === "Partial" ? "Partially Paid" : payStatus}
                              </span>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="pt-2 flex justify-end items-center gap-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setSelectedCustomerDetail(null)}
                className="h-10 px-5 rounded-xl bg-[#33077C] hover:bg-[#4309A2] text-white text-xs sm:text-[13px] font-bold shadow-sm transition-all cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </Modal>
      )}
      {statusConfirmModal}
    </div>
  );
};
