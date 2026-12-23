import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Calendar,
  ChevronDown,
  Clock,
  FileText,
  IndianRupee,
  Loader2,
  Search,
  ShoppingCart,
} from "lucide-react";
import { Modal } from "../../../components/common/Modal";
import { Button } from "../../../components/common/Button";
import { DateInput, formatDMY } from "../../../components/common/DateInput";
import { CustomerSearchableSelect } from "../../../components/common/paginated-select";
import { ApiCustomer } from "../../../api/commerce/customerTypes";
import { getConversionState } from "../../../utils/salesDocumentWorkflow";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type BulkAttachDocKind = "Order" | "Challan";

export interface BulkConvertibleItem {
  id?: string;
  productId?: string;
  productName?: string;
  name?: string;
  sku?: string;
  batch?: string;
  batchNo?: string;
  unit?: string;
  quantity?: number;
  purchasePrice?: number;
  cost?: number;
  unitPrice?: number;
  price?: number;
  discountPercent?: number;
  taxPercent?: number;
}

export interface BulkConvertibleDoc {
  id: string;
  customerId?: string;
  partyName: string;
  customerCompany?: string;
  customerPhone?: string;
  customerEmail?: string;
  billingAddress?: string;
  shippingAddress?: string;
  dueDate?: string;
  status?: string;
  convertedToInvoiceNo?: string;
  convertedToType?: string;
  convertedToId?: string;
  withGst?: boolean;
  gstType?: "intra_state" | "inter_state";
  cgst?: number;
  sgst?: number;
  igst?: number;
  subtotal?: number;
  discount?: number;
  taxAmount?: number;
  amount: number;
  advanceAmount?: number;
  paymentType?: string;
  items?: BulkConvertibleItem[];
  orderNo?: string;
  challanNo?: string;
  orderDate?: string;
  invoiceDate?: string;
}

export interface BulkAttachMappedRow {
  id: string;
  docNo: string;
  docDate: string;
  dueDate?: string;
  amount: number;
  customerId?: string;
  partyName: string;
  customerPhone?: string;
  customerCompany?: string;
  outstandingBalance?: number;
}

const PERIOD_OPTIONS = [
  "This Month",
  "Today",
  "This Week",
  "Last 30 Days",
  "This Quarter",
  "This Financial Year",
  "All Time",
  "Custom",
] as const;

const toLocalIso = (d: Date): string => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
};

const computePeriodDateRange = (
  period: string,
): { from: string; to: string } => {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth();

  switch (period) {
    case "Today": {
      const iso = toLocalIso(now);
      return { from: iso, to: iso };
    }
    case "This Week": {
      const start = new Date(now);
      const dayOfWeek = start.getDay();
      const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
      start.setDate(start.getDate() + diffToMonday);
      const end = new Date(start);
      end.setDate(start.getDate() + 6);
      return { from: toLocalIso(start), to: toLocalIso(end) };
    }
    case "This Month": {
      const start = new Date(y, m, 1);
      const end = new Date(y, m + 1, 0);
      return { from: toLocalIso(start), to: toLocalIso(end) };
    }
    case "Last 30 Days": {
      const start = new Date(now);
      start.setDate(start.getDate() - 29);
      return { from: toLocalIso(start), to: toLocalIso(now) };
    }
    case "This Quarter": {
      const qStartMonth = Math.floor(m / 3) * 3;
      const start = new Date(y, qStartMonth, 1);
      const end = new Date(y, qStartMonth + 3, 0);
      return { from: toLocalIso(start), to: toLocalIso(end) };
    }
    case "This Financial Year": {
      const fyStartYear = m >= 3 ? y : y - 1;
      const start = new Date(fyStartYear, 3, 1);
      const end = new Date(fyStartYear + 1, 2, 31);
      return { from: toLocalIso(start), to: toLocalIso(end) };
    }
    case "All Time":
    default:
      return { from: "", to: "" };
  }
};

const normalizeIsoDay = (raw?: string): string => {
  if (!raw) return "";
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(raw.trim());
  return match ? match[1] : "";
};

const isDocEligibleForAttach = (
  docKind: BulkAttachDocKind,
  doc: BulkConvertibleDoc,
): boolean => {
  if (!doc?.id) return false;
  if (doc.status === "Cancelled" || doc.status === "Converted") return false;
  if (getConversionState(doc as any).isFullyConverted) return false;

  if (docKind === "Order") {
    return doc.status === "Open";
  }
  return doc.status === "Open" || doc.status === "Delivered";
};

/**
 * Combines 1 or more selected Sale Orders / Delivery Challans into a single `convertFrom`
 * navigation payload for `SalesView`, merging all line items into one Sales Invoice form.
 */
export const buildBulkConvertState = <T extends BulkConvertibleDoc>(
  docKind: BulkAttachDocKind,
  docs: T[],
  customerOverride?: {
    id?: string;
    name?: string;
    company?: string;
    phone?: string;
    email?: string;
    billingAddress?: string;
  },
) => {
  const first = docs[0];
  const docLabel = docKind === "Order" ? "Sale Order" : "Delivery Challan";
  const docPluralLabel =
    docKind === "Order" ? "Sale Orders" : "Delivery Challans";

  const sources = docs.map((d) => ({
    id: d.id,
    no: (docKind === "Order" ? d.orderNo : d.challanNo) || "",
  }));
  const joinedNos = sources
    .map((s) => s.no)
    .filter(Boolean)
    .join(", ");

  const combinedItems = docs.flatMap((d) =>
    (d.items || []).map(({ id: _discard, ...rest }) => ({ ...rest })),
  );

  const totalDiscount = docs.reduce(
    (sum, d) => sum + (Number(d.discount) || 0),
    0,
  );
  const totalAdvance =
    docKind === "Order"
      ? docs.reduce((sum, d) => sum + (Number(d.advanceAmount) || 0), 0)
      : 0;
  const totalSubtotal = docs.reduce(
    (sum, d) => sum + (Number(d.subtotal) || 0),
    0,
  );
  const totalTax = docs.reduce(
    (sum, d) => sum + (Number(d.taxAmount) || 0),
    0,
  );
  const totalCgst = docs.reduce((sum, d) => sum + (Number(d.cgst) || 0), 0);
  const totalSgst = docs.reduce((sum, d) => sum + (Number(d.sgst) || 0), 0);
  const totalIgst = docs.reduce((sum, d) => sum + (Number(d.igst) || 0), 0);
  const totalAmount = docs.reduce(
    (sum, d) => sum + (Number(d.amount) || 0),
    0,
  );

  const dueDates = docs
    .map((d) => normalizeIsoDay(d.dueDate))
    .filter(Boolean)
    .sort();
  const latestDueDate = dueDates[dueDates.length - 1] || first?.dueDate || "";

  return {
    sourceType: docKind,
    sourceId: first?.id || "",
    sourceNo: joinedNos,
    sources,
    conversionMode: "bulk" as const,
    customerId: customerOverride?.id || first?.customerId || "",
    customerName: customerOverride?.name || first?.partyName || "",
    customerCompany:
      customerOverride?.company || first?.customerCompany || "",
    customerPhone: customerOverride?.phone || first?.customerPhone || "",
    customerEmail: customerOverride?.email || first?.customerEmail || "",
    billingAddress:
      customerOverride?.billingAddress || first?.billingAddress || "",
    shippingAddress:
      first?.shippingAddress ||
      customerOverride?.billingAddress ||
      first?.billingAddress ||
      "",
    items: combinedItems,
    subtotal: totalSubtotal,
    withGst: docs.some((d) => Boolean(d.withGst)),
    gstType: first?.gstType || "intra_state",
    cgst: totalCgst,
    sgst: totalSgst,
    igst: totalIgst,
    discount: totalDiscount,
    totalDiscount,
    taxAmount: totalTax,
    grandTotal: totalAmount,
    paidAmount: totalAdvance,
    paymentMethod:
      docKind === "Order"
        ? (first?.paymentType as any) || "Bank Transfer"
        : "Bank Transfer",
    paymentTerms: "15 Days",
    dueDate: latestDueDate,
    notes:
      docs.length === 1
        ? `Converted from ${docLabel} ${joinedNos}`
        : `Converted from ${docPluralLabel} ${joinedNos}`,
  };
};

interface BulkAttachToSaleModalProps<T extends BulkConvertibleDoc> {
  isOpen: boolean;
  onClose: () => void;
  docKind: BulkAttachDocKind;
  initialDocs: T[];
  fetchDocuments: (params: {
    customerId?: string;
    from?: string;
    to?: string;
  }) => Promise<T[]>;
  onAttach: (
    selectedDocs: T[],
    selectedCustomer: ApiCustomer | null,
  ) => Promise<boolean | void> | boolean | void;
}

/**
 * Shared Vyapar-style "Select orders to attach" / "Select challans to attach" modal
 * allowing the user to pick one customer, filter by date range & document number,
 * select multiple open documents, and merge them into a single Sales Invoice.
 */
export function BulkAttachToSaleModal<T extends BulkConvertibleDoc>({
  isOpen,
  onClose,
  docKind,
  initialDocs,
  fetchDocuments,
  onAttach,
}: BulkAttachToSaleModalProps<T>) {
  const isOrder = docKind === "Order";
  const nounLower = isOrder ? "order" : "challan";
  const nounCapitalPlural = isOrder ? "Orders" : "Challans";
  const modalTitle = isOrder
    ? "Select orders to attach"
    : "Select challans to attach";

  const [selectedCustomerId, setSelectedCustomerId] = useState("");
  const [selectedCustomerObj, setSelectedCustomerObj] =
    useState<ApiCustomer | null>(null);
  const [fallbackCustomerInfo, setFallbackCustomerInfo] = useState<{
    id: string;
    name: string;
    company?: string;
    phone?: string;
  } | null>(null);

  const [period, setPeriod] = useState<string>("This Month");
  const [fromDate, setFromDate] = useState<string>(
    () => computePeriodDateRange("This Month").from,
  );
  const [toDate, setToDate] = useState<string>(
    () => computePeriodDateRange("This Month").to,
  );
  const [searchNo, setSearchNo] = useState<string>("");

  const [fetchedDocs, setFetchedDocs] = useState<T[]>([]);
  const [isLoadingDocs, setIsLoadingDocs] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isAttaching, setIsAttaching] = useState(false);

  const selectAllRef = useRef<HTMLInputElement>(null);
  const fetchSeqRef = useRef(0);

  // Initialize sensible defaults whenever the modal opens
  useEffect(() => {
    if (!isOpen) return;

    const defaultRange = computePeriodDateRange("This Month");
    setPeriod("This Month");
    setFromDate(defaultRange.from);
    setToDate(defaultRange.to);
    setSearchNo("");
    setSelectedIds([]);
    setFetchedDocs([]);

    const firstEligible = initialDocs.find(
      (d) => isDocEligibleForAttach(docKind, d) && d.customerId,
    );
    if (firstEligible?.customerId) {
      setSelectedCustomerId(firstEligible.customerId);
      setFallbackCustomerInfo({
        id: firstEligible.customerId,
        name: firstEligible.partyName,
        company: firstEligible.customerCompany,
        phone: firstEligible.customerPhone,
      });
    } else {
      setSelectedCustomerId("");
      setFallbackCustomerInfo(null);
    }
    setSelectedCustomerObj(null);
  }, [isOpen, docKind]); // eslint-disable-line react-hooks/exhaustive-deps

  // Fetch matching customer documents from API whenever customer or date filter changes
  const loadCustomerDocs = useCallback(async () => {
    if (!isOpen || !selectedCustomerId) {
      setFetchedDocs([]);
      return;
    }

    const seq = ++fetchSeqRef.current;
    setIsLoadingDocs(true);
    try {
      const rows = await fetchDocuments({
        customerId: UUID_REGEX.test(selectedCustomerId)
          ? selectedCustomerId
          : undefined,
        from: fromDate || undefined,
        to: toDate || undefined,
      });
      if (fetchSeqRef.current === seq) {
        setFetchedDocs(rows);
      }
    } catch (err) {
      console.warn(`Failed to load ${nounLower}s for attach modal:`, err);
    } finally {
      if (fetchSeqRef.current === seq) {
        setIsLoadingDocs(false);
      }
    }
  }, [isOpen, selectedCustomerId, fromDate, toDate, fetchDocuments, nounLower]);

  useEffect(() => {
    void loadCustomerDocs();
  }, [loadCustomerDocs]);

  // Merge API-fetched docs with in-page docs for resilience & de-duplicate by ID
  const mergedEligibleDocs = useMemo(() => {
    if (!selectedCustomerId) return [] as T[];

    const byId = new Map<string, T>();
    for (const d of initialDocs) {
      if (d?.id) byId.set(d.id, d);
    }
    for (const d of fetchedDocs) {
      if (d?.id) byId.set(d.id, d);
    }

    const targetPartyName = (
      selectedCustomerObj?.name ||
      fallbackCustomerInfo?.name ||
      ""
    )
      .trim()
      .toLowerCase();

    return Array.from(byId.values()).filter((doc) => {
      if (!isDocEligibleForAttach(docKind, doc)) return false;

      if (doc.customerId && selectedCustomerId) {
        if (doc.customerId !== selectedCustomerId) return false;
      } else if (targetPartyName) {
        if (doc.partyName.trim().toLowerCase() !== targetPartyName) return false;
      } else {
        return false;
      }

      const rawDate = normalizeIsoDay(isOrder ? doc.orderDate : doc.invoiceDate);
      if (fromDate && rawDate && rawDate < fromDate) return false;
      if (toDate && rawDate && rawDate > toDate) return false;

      return true;
    });
  }, [
    selectedCustomerId,
    selectedCustomerObj,
    fallbackCustomerInfo,
    initialDocs,
    fetchedDocs,
    docKind,
    isOrder,
    fromDate,
    toDate,
  ]);

  const visibleDocs = useMemo(() => {
    const q = searchNo.trim().toLowerCase();
    const list = q
      ? mergedEligibleDocs.filter((doc) => {
          const docNo = (
            (isOrder ? doc.orderNo : doc.challanNo) || ""
          ).toLowerCase();
          return docNo.includes(q);
        })
      : mergedEligibleDocs;

    return [...list].sort((a, b) => {
      const dA = normalizeIsoDay(isOrder ? a.orderDate : a.invoiceDate);
      const dB = normalizeIsoDay(isOrder ? b.orderDate : b.invoiceDate);
      return dB.localeCompare(dA);
    });
  }, [mergedEligibleDocs, searchNo, isOrder]);

  // Prune any checked IDs that disappear when filters change
  const visibleIdSet = useMemo(
    () => new Set(visibleDocs.map((d) => d.id)),
    [visibleDocs],
  );
  const effectiveSelectedIds = useMemo(
    () => selectedIds.filter((id) => visibleIdSet.has(id)),
    [selectedIds, visibleIdSet],
  );

  const allSelected =
    visibleDocs.length > 0 &&
    effectiveSelectedIds.length === visibleDocs.length;
  const someSelected =
    effectiveSelectedIds.length > 0 &&
    effectiveSelectedIds.length < visibleDocs.length;

  useEffect(() => {
    if (selectAllRef.current) {
      selectAllRef.current.indeterminate = someSelected;
    }
  }, [someSelected]);

  const selectedDocs = useMemo(() => {
    const set = new Set(effectiveSelectedIds);
    return visibleDocs.filter((d) => set.has(d.id));
  }, [visibleDocs, effectiveSelectedIds]);

  const selectedTotal = useMemo(
    () =>
      selectedDocs.reduce((sum, d) => sum + (Number(d.amount) || 0), 0),
    [selectedDocs],
  );

  const handleToggleAll = () => {
    if (allSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(visibleDocs.map((d) => d.id));
    }
  };

  const handleToggleRow = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const handlePeriodChange = (nextPeriod: string) => {
    setPeriod(nextPeriod);
    if (nextPeriod !== "Custom") {
      const range = computePeriodDateRange(nextPeriod);
      setFromDate(range.from);
      setToDate(range.to);
    }
  };

  const handleAttachSubmit = async () => {
    if (selectedDocs.length === 0 || isAttaching) return;
    setIsAttaching(true);
    try {
      const result = await onAttach(selectedDocs, selectedCustomerObj);
      if (result !== false) {
        onClose();
      }
    } finally {
      setIsAttaching(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={modalTitle}
      subtitle={
        isOrder
          ? "Filter and attach open sale orders into one Sales Invoice"
          : "Filter and attach open delivery challans into one Sales Invoice"
      }
      headerGradient={true}
      maxWidth="3xl"
      closeOnOutsideClick={false}
      closeOnEscape={!isAttaching}
    >
      <div className="-m-3.5 sm:-m-6 text-xs font-sans">
        {/* Top Customer Selector + Balance */}
        <div className="px-5 sm:px-6 pt-4 pb-4 bg-purple-50/40 border-b border-purple-100">
          <div className="w-full sm:max-w-sm">
            <CustomerSearchableSelect
              label="Customer"
              required
              showPartyBalance
              labelClassName="text-xs font-semibold text-slate-700"
              size="md"
              value={selectedCustomerId}
              onChange={(custId, cust) => {
                setSelectedCustomerId(custId);
                setSelectedCustomerObj(cust || null);
                setFallbackCustomerInfo(
                  cust
                    ? {
                        id: cust.id,
                        name: cust.name,
                        company: cust.company,
                        phone: cust.phone,
                      }
                    : null,
                );
                setSelectedIds([]);
              }}
              selectedCustomer={
                selectedCustomerObj
                  ? {
                      id: selectedCustomerObj.id,
                      name: selectedCustomerObj.name,
                      company: selectedCustomerObj.company,
                      phone: selectedCustomerObj.phone,
                      outstandingBalance: selectedCustomerObj.outstandingBalance,
                    }
                  : fallbackCustomerInfo
              }
              placeholder="Select customer..."
            />
          </div>
        </div>

        {/* Filter By Period + Between [From] To [To] */}
        <div className="px-5 sm:px-6 py-3.5 border-b border-slate-200/80 bg-white flex flex-wrap items-center gap-3 sm:gap-5">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-600 whitespace-nowrap">
              Filter By:
            </span>
            <div className="relative">
              <select
                value={period}
                onChange={(e) => handlePeriodChange(e.target.value)}
                className="appearance-none border border-purple-200 bg-purple-50/60 hover:bg-purple-50 pr-8 pl-3 py-1.5 text-xs sm:text-[13px] font-bold text-primary-text rounded-xl focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 cursor-pointer transition-colors"
              >
                {PERIOD_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 text-primary-text pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" />
            </div>
          </div>

          <div className="flex items-center flex-wrap border border-purple-200 bg-white rounded-xl overflow-hidden shadow-2xs">
            <span className="px-3 py-2 bg-primary text-white text-xs font-bold select-none">
              Between
            </span>
            <div className="w-[145px]">
              <DateInput
                value={fromDate}
                heightClass="h-9 border-0 rounded-none focus-within:ring-0"
                onChange={(v) => {
                  setPeriod("Custom");
                  setFromDate(v);
                }}
              />
            </div>
            <span className="px-2.5 text-xs font-bold text-primary-text/70 bg-purple-50/50 self-stretch flex items-center border-x border-purple-100 select-none">
              To
            </span>
            <div className="w-[145px]">
              <DateInput
                value={toDate}
                heightClass="h-9 border-0 rounded-none focus-within:ring-0"
                onChange={(v) => {
                  setPeriod("Custom");
                  setToDate(v);
                }}
              />
            </div>
          </div>
        </div>

        {/* Search + Result Count */}
        <div className="px-5 sm:px-6 pt-4 pb-3 flex flex-wrap items-center justify-between gap-3">
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchNo}
              onChange={(e) => setSearchNo(e.target.value)}
              placeholder={
                isOrder ? "Search By order No." : "Search by challan No."
              }
              className="w-full h-9 pl-9 pr-3.5 rounded-xl border border-slate-200 hover:border-purple-200 bg-white text-xs text-slate-700 placeholder:text-slate-400 focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 transition-all"
            />
          </div>

          <span className="px-3 py-1 rounded-full bg-purple-50 border border-purple-200/80 text-[11px] font-bold text-primary-text ml-auto">
            {isLoadingDocs
              ? `Loading ${nounLower}s...`
              : `${visibleDocs.length} ${isOrder ? "Orders" : "challans"} found`}
          </span>
        </div>

        {/* Selectable Table */}
        <div className="px-5 sm:px-6 pb-5">
          <div className="border border-slate-200/90 rounded-xl overflow-hidden bg-white shadow-2xs">
            <div className="max-h-64 overflow-y-auto">
              <table className="w-full text-left border-collapse">
                <thead className="sticky top-0 z-10 bg-primary text-white text-[11px] font-bold uppercase tracking-wider select-none">
                  <tr>
                    <th className="w-24 px-3 py-3 text-center border-r border-primary/70">
                      <label className="inline-flex flex-col items-center gap-1 cursor-pointer select-none">
                        <input
                          ref={selectAllRef}
                          type="checkbox"
                          checked={allSelected}
                          disabled={visibleDocs.length === 0}
                          onChange={handleToggleAll}
                          className="w-4 h-4 rounded accent-white focus:ring-white/40 cursor-pointer disabled:opacity-40"
                        />
                        <span className="text-[10px] font-bold normal-case text-purple-100">
                          Select All
                        </span>
                      </label>
                    </th>
                    <th className="px-3.5 py-3 border-r border-primary/70">
                      <div className="flex items-center gap-1.5">
                        <span>DATE</span>
                        <Calendar className="w-3.5 h-3.5 text-purple-200 opacity-85 shrink-0" />
                      </div>
                    </th>
                    <th className="px-3.5 py-3 border-r border-primary/70">
                      <div className="flex items-center gap-1.5">
                        <span>{isOrder ? "ORDER NO." : "CHALLAN NO."}</span>
                        <FileText className="w-3.5 h-3.5 text-purple-200 opacity-85 shrink-0" />
                      </div>
                    </th>
                    <th className="px-3.5 py-3 border-r border-primary/70">
                      <div className="flex items-center gap-1.5">
                        <span>DUE DATE</span>
                        <Clock className="w-3.5 h-3.5 text-purple-200 opacity-85 shrink-0" />
                      </div>
                    </th>
                    <th className="px-3.5 py-3 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <span>TOTAL AMOUNT (₹)</span>
                        <IndianRupee className="w-3.5 h-3.5 text-purple-200 opacity-85 shrink-0" />
                      </div>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs text-slate-800">
                  {!selectedCustomerId ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-4 py-12 text-center text-slate-400 font-medium"
                      >
                        Select a customer above to view open{" "}
                        {isOrder ? "sale orders" : "delivery challans"}.
                      </td>
                    </tr>
                  ) : isLoadingDocs && visibleDocs.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-4 py-12 text-center text-primary-text font-semibold"
                      >
                        <span className="inline-flex items-center gap-2">
                          <Loader2 className="w-4 h-4 animate-spin text-primary-text" />
                          Loading customer {nounLower}s...
                        </span>
                      </td>
                    </tr>
                  ) : visibleDocs.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-4 py-12 text-center text-slate-400 font-medium"
                      >
                        No open{" "}
                        {isOrder ? "sale orders" : "delivery challans"} found
                        for this customer and date range.
                      </td>
                    </tr>
                  ) : (
                    visibleDocs.map((doc) => {
                      const isChecked = effectiveSelectedIds.includes(doc.id);
                      const docNo = isOrder
                        ? doc.orderNo || ""
                        : doc.challanNo || "";
                      const docDateIso = normalizeIsoDay(
                        isOrder ? doc.orderDate : doc.invoiceDate,
                      );
                      const dueDateIso = normalizeIsoDay(doc.dueDate);

                      return (
                        <tr
                          key={doc.id}
                          onClick={() => handleToggleRow(doc.id)}
                          className={`cursor-pointer transition-colors ${
                            isChecked
                              ? "bg-purple-50/80 hover:bg-purple-100/50"
                              : "bg-white hover:bg-purple-50/35"
                          }`}
                        >
                          <td
                            className="px-3 py-2.5 text-center border-r border-slate-100"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => handleToggleRow(doc.id)}
                              className="w-4 h-4 rounded accent-primary focus:ring-primary cursor-pointer"
                            />
                          </td>
                          <td className="px-3.5 py-2.5 border-r border-slate-100 font-medium text-slate-700 whitespace-nowrap">
                            {docDateIso ? formatDMY(docDateIso) : "—"}
                          </td>
                          <td className="px-3.5 py-2.5 border-r border-slate-100 font-bold text-primary-text font-mono whitespace-nowrap">
                            {docNo || "—"}
                          </td>
                          <td className="px-3.5 py-2.5 border-r border-slate-100 font-medium text-slate-600 whitespace-nowrap">
                            {dueDateIso ? formatDMY(dueDateIso) : "—"}
                          </td>
                          <td
                            className={`px-3.5 py-2.5 text-right font-extrabold whitespace-nowrap ${
                              isChecked ? "text-primary-text" : "text-slate-900"
                            }`}
                          >
                            ₹{" "}
                            {Number(doc.amount || 0).toLocaleString("en-IN", {
                              maximumFractionDigits: 2,
                            })}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 sm:px-6 py-4 border-t border-slate-200/80 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs font-semibold text-slate-500">
            {effectiveSelectedIds.length > 0 ? (
              <span>
                Selected Total:{" "}
                <span className="text-primary-text font-extrabold">
                  ₹{" "}
                  {selectedTotal.toLocaleString("en-IN", {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </span>
              </span>
            ) : (
              <span>
                Select one or more {nounLower}s to attach into a Sales Invoice
              </span>
            )}
          </div>

          <div className="flex items-center gap-2.5 ml-auto">
            <Button
              type="button"
              variant="secondary"
              size="md"
              disabled={isAttaching}
              onClick={onClose}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="primary"
              size="md"
              disabled={effectiveSelectedIds.length === 0 || isAttaching}
              onClick={handleAttachSubmit}
              icon={
                isAttaching ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <ShoppingCart className="w-4 h-4" />
                )
              }
            >
              Attach {effectiveSelectedIds.length} {nounCapitalPlural}
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
