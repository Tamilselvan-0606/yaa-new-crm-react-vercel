import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  Banknote,
  ExternalLink,
  Loader2,
  Plus,
  Printer,
  RotateCcw,
} from "lucide-react";
import {
  buildCashAdjustmentPayload,
  cashInHandApi,
  isCashReversalEndpointUnsupported,
  type ApiCashAdjustment,
  type CashAdjustmentType,
  type CashLedgerSummary,
} from "../../../api/commerce/cashInHandApi";
import {
  type CashLedgerRow,
  getOppositeAdjustmentType,
  hasDuplicateReversal,
  mapApiCashLedgerItemToRow,
} from "../../../utils/cashInHand";
import {
  getOrganizationBankDisplayName,
  useOrganizationBanks,
} from "../../../hooks/useOrganizationBanks";
import { Button } from "../../../components/common/Button";
import { Modal } from "../../../components/common/Modal";
import { DateInput, formatDMY } from "../../../components/common/DateInput";
import { SearchBar } from "../../../components/common/SearchBar";
import { CommonTableHead } from "../../../components/common/CommonTableHead";
import { Pagination } from "../../../components/common/Pagination";
import {
  printBusinessDocument,
  printTableReport,
} from "../../../utils/printUtils";
import { useCompanyDocumentProfile } from "../../../hooks/useCompanyDocumentProfile";
import { getApiErrorMessage } from "../../../utils/formValidation";
import { toast } from "../../../utils/toast";
import { SaleActionDropdown } from "../utils/SaleActionDropdown";
import type { CashAdjustmentEntry } from "../utils/vyaparFlowStore";

const todayIso = () => new Date().toISOString().split("T")[0];

/**
 * Vyapar Cash In-Hand (§8 Cash & Bank -> Cash In-Hand):
 * Live cash drawer ledger powered directly by `GET /commerce/cash-in-hand/ledger` and
 * adjustment/reversal endpoints (`POST/PUT/POST :id/reverse`).
 */
export const CashInHandView: React.FC = () => {
  const navigate = useNavigate();
  const companyProfile = useCompanyDocumentProfile();
  const { banks } = useOrganizationBanks();

  const [ledgerSummary, setLedgerSummary] = useState<CashLedgerSummary>({
    currentCashBalance: 0,
    totalInflow: 0,
    totalOutflow: 0,
  });
  const [ledgerRows, setLedgerRows] = useState<CashLedgerRow[]>([]);
  const [backendAdjustments, setBackendAdjustments] = useState<
    ApiCashAdjustment[]
  >([]);

  const [isLoading, setIsLoading] = useState(true);
  const [isSubmittingAdjustment, setIsSubmittingAdjustment] = useState(false);
  const [search, setSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);

  const [isAdjustModalOpen, setIsAdjustModalOpen] = useState(false);
  const [editingAdjustmentId, setEditingAdjustmentId] = useState<string | null>(
    null,
  );
  const [form, setForm] = useState({
    date: todayIso(),
    type: "Add Cash" as CashAdjustmentType,
    amount: "",
    bankAccountId: "",
    note: "",
  });

  const [detailRow, setDetailRow] = useState<CashLedgerRow | null>(null);
  const [reverseTarget, setReverseTarget] = useState<{
    row: CashLedgerRow;
    entry: CashAdjustmentEntry;
  } | null>(null);
  const [reverseReason, setReverseReason] = useState("");
  const [reverseError, setReverseError] = useState<string | null>(null);
  const [isReversing, setIsReversing] = useState(false);

  const loadCashTransactions = useCallback(async (searchOverride?: string) => {
    setIsLoading(true);
    try {
      const [ledgerRes, adjRes] = await Promise.all([
        cashInHandApi.getLedger({
          search:
            searchOverride !== undefined
              ? searchOverride.trim() || undefined
              : undefined,
          sortOrder: "desc",
        }),
        cashInHandApi.listAdjustments().catch(() => null),
      ]);

      const data = ledgerRes?.data;
      if (data?.summary) {
        setLedgerSummary({
          currentCashBalance: Number(data.summary.currentCashBalance ?? 0),
          totalInflow: Number(data.summary.totalInflow ?? 0),
          totalOutflow: Number(data.summary.totalOutflow ?? 0),
        });
      }
      const txns = Array.isArray(data?.transactions) ? data.transactions : [];
      setLedgerRows(txns.map(mapApiCashLedgerItemToRow));

      if (Array.isArray(adjRes?.data)) {
        setBackendAdjustments(adjRes.data);
      }
    } catch (err) {
      toast.error(
        getApiErrorMessage(err, "Failed to load Cash In-Hand ledger"),
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCashTransactions();
  }, [loadCashTransactions]);

  const allAdjustmentEntries = useMemo<CashAdjustmentEntry[]>(
    () =>
      backendAdjustments.map((b) => ({
        id: b.id,
        date: (b.date || todayIso()).slice(0, 10),
        type: b.type,
        amount: Number(b.amount || 0),
        bankAccountId: b.bankAccountId || undefined,
        bankName: b.bankName || undefined,
        note: b.note || undefined,
        reversalOfId: b.reversalOfId || undefined,
        reversedById: b.reversedById || undefined,
        createdAt: b.createdAt,
        updatedAt: b.updatedAt,
      })),
    [backendAdjustments],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return ledgerRows;
    return ledgerRows.filter(
      (r) =>
        r.title.toLowerCase().includes(q) ||
        r.source.toLowerCase().includes(q) ||
        (r.documentNo || "").toLowerCase().includes(q) ||
        (r.description || "").toLowerCase().includes(q),
    );
  }, [ledgerRows, search]);

  const paginatedRows = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, currentPage, pageSize]);

  const metrics = useMemo(
    () => ({
      inflow: ledgerSummary.totalInflow,
      outflow: ledgerSummary.totalOutflow,
      currentCash: ledgerSummary.currentCashBalance,
    }),
    [ledgerSummary],
  );

  const openAdjustModal = () => {
    setEditingAdjustmentId(null);
    setIsAdjustModalOpen(true);
    setForm({
      date: todayIso(),
      type: "Add Cash",
      amount: "",
      bankAccountId: "",
      note: "",
    });
  };

  const openEditAdjustmentModal = (entry: CashAdjustmentEntry) => {
    if (
      entry.reversalOfId ||
      entry.reversedById ||
      hasDuplicateReversal(allAdjustmentEntries, entry.id)
    ) {
      toast.info("Reversed or reversal entries cannot be edited.");
      return;
    }
    setEditingAdjustmentId(entry.id);
    setForm({
      date: entry.date.slice(0, 10),
      type: entry.type,
      amount: String(entry.amount || ""),
      bankAccountId: entry.bankAccountId || "",
      note: entry.note || "",
    });
    setIsAdjustModalOpen(true);
  };

  const requiresBankForAdjustment = (type: CashAdjustmentType) =>
    type === "Deposit to Bank" || type === "Withdraw from Bank";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(form.amount);
    if (!Number.isFinite(amt) || amt <= 0) {
      toast.error("Please enter a valid amount greater than 0.");
      return;
    }

    const needsBank = requiresBankForAdjustment(form.type);
    if (needsBank && !form.bankAccountId) {
      toast.error(`Please select a bank account for ${form.type}.`);
      return;
    }

    if (editingAdjustmentId) {
      const target = allAdjustmentEntries.find(
        (a) => a.id === editingAdjustmentId,
      );
      if (
        target &&
        (target.reversalOfId ||
          target.reversedById ||
          hasDuplicateReversal(allAdjustmentEntries, target.id))
      ) {
        toast.error("Reversed entries cannot be modified.");
        return;
      }

      setIsSubmittingAdjustment(true);
      try {
        await cashInHandApi.updateAdjustment(
          editingAdjustmentId,
          buildCashAdjustmentPayload(form, {
            isEdit: true,
            previousBankAccountId: target?.bankAccountId,
          }),
        );
        toast.success("Cash adjustment updated.");
        setEditingAdjustmentId(null);
        setIsAdjustModalOpen(false);
        await loadCashTransactions();
      } catch (err) {
        toast.error(
          getApiErrorMessage(err, "Failed to update cash adjustment."),
        );
      } finally {
        setIsSubmittingAdjustment(false);
      }
      return;
    }

    setIsSubmittingAdjustment(true);
    try {
      await cashInHandApi.createAdjustment(
        buildCashAdjustmentPayload(form) as any,
      );
      toast.success(`${form.type} of ₹${amt.toLocaleString("en-IN")} recorded.`);
      setIsAdjustModalOpen(false);
      await loadCashTransactions();
    } catch (err) {
      toast.error(
        getApiErrorMessage(err, "Failed to save cash adjustment."),
      );
    } finally {
      setIsSubmittingAdjustment(false);
    }
  };

  const handleViewSource = (row: CashLedgerRow) => {
    const navState = {
      sourceRecordId: row.sourceRecordId,
      documentNo: row.documentNo,
      fromCashInHand: true,
    };
    switch (row.sourceModule) {
      case "customer-invoice":
        navigate("/sale-management/sales/sale", { state: navState });
        return;
      case "payment-in":
        navigate("/sale-management/sales/payment-in", { state: navState });
        return;
      case "payment-out":
        navigate("/sale-management/purchase/payment-out", { state: navState });
        return;
      case "purchase-order":
        navigate("/sale-management/purchase/purchase-order", {
          state: navState,
        });
        return;
      case "expense":
        navigate("/sale-management/purchase/expense", { state: navState });
        return;
      default:
        toast.info("This entry was created directly in Cash In-Hand.");
    }
  };

  const handlePrintTransaction = (row: CashLedgerRow) => {
    void printBusinessDocument({
      docTypeTitle: "CASH TRANSACTION VOUCHER",
      docNo: row.documentNo || row.id,
      docDate: row.date,
      status: row.type === "Inflow" ? "Cash Inflow (+)" : "Cash Outflow (-)",
      statusColor: row.type === "Inflow" ? "emerald" : "rose",
      companyName: companyProfile.companyName,
      companySubtitle: companyProfile.companySubtitle,
      companyAddress: companyProfile.companyAddress,
      companyGstin: companyProfile.companyGstin,
      companyPhone: companyProfile.companyPhone,
      companyEmail: companyProfile.companyEmail,
      companyLogo: companyProfile.logo || undefined,
      partyTitle: row.isAdjustment ? "Adjustment Particulars" : "Party / Particulars",
      partyName: row.partyName || row.title,
      extraMeta: [
        { label: "Type / Source", value: row.source },
        { label: "Flow", value: row.type },
        { label: "Payment Mode", value: row.paymentMode || "Cash" },
        ...(row.reversalOfId
          ? [{ label: "Reversal Of", value: row.reversalOfId }]
          : []),
        ...(row.reversedById
          ? [{ label: "Reversed By", value: row.reversedById }]
          : []),
      ],
      columns: [
        { header: "Description", align: "left", width: "65%" },
        { header: "Source", align: "center", width: "15%" },
        { header: "Amount (₹)", align: "right", width: "20%" },
      ],
      items: [
        {
          name: row.title,
          remarks:
            row.description && row.description !== row.title
              ? row.description
              : undefined,
          extraCols: {
            Source: row.source,
          },
          total: row.amount,
        },
      ],
      grandTotal: row.amount,
      paidAmount: row.amount,
      paidAmountLabel:
        row.type === "Inflow" ? "Cash Received" : "Cash Disbursed",
      notes: row.description || row.title,
    });
  };

  const openReverseModal = (row: CashLedgerRow) => {
    const targetId = row.adjustmentId || row.id;
    const found = allAdjustmentEntries.find((a) => a.id === targetId);
    const entry: CashAdjustmentEntry = found || {
      id: targetId,
      date: row.date,
      type: (row.adjustmentType as CashAdjustmentType) || "Add Cash",
      amount: row.amount,
      bankAccountId: row.bankAccountId,
      bankName: row.bankName,
      note: row.description,
      reversalOfId: row.reversalOfId,
      reversedById: row.reversedById,
      createdAt: row.date,
    };
    if (
      row.isReversed ||
      entry.reversalOfId ||
      entry.reversedById ||
      hasDuplicateReversal(allAdjustmentEntries, entry.id)
    ) {
      toast.info("This cash entry has already been reversed.");
      return;
    }
    setReverseTarget({ row, entry });
    setReverseReason("");
    setReverseError(null);
  };

  const handleConfirmReverse = async () => {
    if (!reverseTarget) return;
    const { entry } = reverseTarget;
    if (
      entry.reversalOfId ||
      entry.reversedById ||
      hasDuplicateReversal(allAdjustmentEntries, entry.id)
    ) {
      setReverseError(
        "Duplicate reversal blocked: this transaction has already been reversed.",
      );
      return;
    }

    setIsReversing(true);
    setReverseError(null);
    try {
      const trimmedReason = reverseReason.trim();
      const res = await cashInHandApi.reverseAdjustment(
        entry.id,
        trimmedReason ? { reason: trimmedReason } : {},
      );
      if (!res?.success || !res?.data?.reversalEntry) {
        setReverseError(
          "Backend did not return a created reversal record. Cash balance was not modified.",
        );
        return;
      }
      if (res.data.summary) {
        setLedgerSummary({
          currentCashBalance: Number(res.data.summary.currentCashBalance ?? 0),
          totalInflow: Number(res.data.summary.totalInflow ?? 0),
          totalOutflow: Number(res.data.summary.totalOutflow ?? 0),
        });
      }
      await loadCashTransactions();
      toast.success("Cash entry reversed and ledger refreshed.");
      setReverseTarget(null);
    } catch (err) {
      const unsupported = isCashReversalEndpointUnsupported(err);
      const message = unsupported
        ? "Reversal is not yet supported by the backend API (POST /commerce/cash-in-hand/adjustments/{id}/reverse returned unavailable). No reversal record was created and your cash balance was not modified."
        : getApiErrorMessage(
            err,
            "Failed to reverse cash entry on the server. Cash balance was not modified.",
          );
      setReverseError(message);
      toast.error(
        unsupported
          ? "Backend cash reversal API is not available yet."
          : message,
      );
    } finally {
      setIsReversing(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="bg-gradient-to-r from-primary to-primary rounded-2xl p-5 text-white flex flex-wrap items-center justify-between gap-4 shadow-md">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-white/15 flex items-center justify-center border border-white/20">
            <Banknote className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-black tracking-tight">
              Cash In-Hand
            </h1>
            <p className="text-xs text-purple-100">
              Current cash balance, cash register, and cash adjustments
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={openAdjustModal}
            icon={<Plus className="w-4 h-4" />}
          >
            Adjust Cash
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() =>
              printTableReport({
                title: "Cash In-Hand Ledger",
                companyName: companyProfile.companyName,
                columns: [
                  { header: "Date", key: "date" },
                  { header: "Source", key: "source" },
                  { header: "Particulars", key: "title" },
                  { header: "Flow", key: "type" },
                  { header: "Amount (₹)", key: "amount", align: "right" },
                ],
                data: filtered.map((r) => ({
                  date: formatDMY(r.date),
                  source: r.source,
                  title: r.title,
                  type: r.type,
                  amount: r.amount.toFixed(2),
                })),
              })
            }
            icon={<Printer className="w-4 h-4" />}
          >
            Print
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4">
          <div className="text-xs font-semibold text-slate-500">
            Current Cash Balance
          </div>
          <div
            className={`text-2xl font-black mt-1 ${
              metrics.currentCash >= 0 ? "text-primary-text" : "text-rose-600"
            }`}
          >
            ₹{" "}
            {metrics.currentCash.toLocaleString("en-IN", {
              minimumFractionDigits: 2,
            })}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4">
          <div className="text-xs font-semibold text-slate-500">
            Total Cash Inflow
          </div>
          <div className="text-2xl font-black text-emerald-600 mt-1">
            ₹{" "}
            {metrics.inflow.toLocaleString("en-IN", {
              minimumFractionDigits: 2,
            })}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4">
          <div className="text-xs font-semibold text-slate-500">
            Total Cash Outflow
          </div>
          <div className="text-2xl font-black text-rose-600 mt-1">
            ₹{" "}
            {metrics.outflow.toLocaleString("en-IN", {
              minimumFractionDigits: 2,
            })}
          </div>
        </div>
      </div>

      <SearchBar
        value={search}
        onChange={(val) => {
          setSearch(val);
          setCurrentPage(1);
        }}
        placeholder="Search cash transactions..."
        onSubmit={() => {
          setCurrentPage(1);
          void loadCashTransactions(search);
        }}
        onReset={() => {
          setSearch("");
          setCurrentPage(1);
          void loadCashTransactions("");
        }}
      />

      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        {isLoading ? (
          <div className="py-16 flex flex-col items-center justify-center gap-2 text-xs text-slate-500">
            <Loader2 className="w-6 h-6 animate-spin text-primary-text" />
            <span>Calculating live Cash In-Hand ledger...</span>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <CommonTableHead
                columns={["Date", "Type / Source", "Particulars", "Amount (₹)", "Action"]}
              />
              <tbody className="divide-y divide-slate-100">
                {filtered.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-4 py-14 text-center text-slate-400 font-medium"
                    >
                      No cash transactions found.
                    </td>
                  </tr>
                ) : (
                  paginatedRows.map((r) => (
                    <tr key={r.id} className="hover:bg-purple-50/40">
                      <td className="px-4 py-3 font-medium whitespace-nowrap">
                        {formatDMY(r.date)}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                            r.type === "Inflow"
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-rose-50 text-rose-700"
                          }`}
                        >
                          {r.source}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-semibold text-slate-800">
                        {r.title}
                      </td>
                      <td
                        className={`px-4 py-3 text-right font-extrabold ${
                          r.type === "Inflow"
                            ? "text-emerald-700"
                            : "text-rose-600"
                        }`}
                      >
                        {r.type === "Inflow" ? "+" : "-"} ₹{" "}
                        {r.amount.toLocaleString("en-IN", {
                          minimumFractionDigits: 2,
                        })}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <div className="flex items-center justify-center">
                          <SaleActionDropdown
                            items={[
                              {
                                label: "View Details",
                                variant: "view",
                                onClick: () => setDetailRow(r),
                              },
                              {
                                label: "View Source",
                                variant: "invoice",
                                hidden:
                                  !r.sourceModule ||
                                  r.sourceModule === "manual",
                                onClick: () => handleViewSource(r),
                              },
                              {
                                label: "Edit",
                                variant: "edit",
                                hidden: !r.isAdjustment,
                                disabled: Boolean(
                                  r.isReversed ||
                                    r.reversedById ||
                                    r.reversalOfId ||
                                    hasDuplicateReversal(
                                      allAdjustmentEntries,
                                      r.adjustmentId || r.id,
                                    ),
                                ),
                                onClick: () => {
                                  const targetId = r.adjustmentId || r.id;
                                  const found = allAdjustmentEntries.find(
                                    (a) => a.id === targetId,
                                  );
                                  openEditAdjustmentModal(
                                    found || {
                                      id: targetId,
                                      date: r.date,
                                      type:
                                        (r.adjustmentType as CashAdjustmentType) ||
                                        "Add Cash",
                                      amount: r.amount,
                                      bankAccountId: r.bankAccountId,
                                      bankName: r.bankName,
                                      note: r.description,
                                      reversalOfId: r.reversalOfId,
                                      reversedById: r.reversedById,
                                      createdAt: r.date,
                                    },
                                  );
                                },
                              },
                              {
                                label: "Reverse Entry",
                                variant: "return",
                                hidden: !r.isAdjustment,
                                disabled: Boolean(
                                  r.isReversed ||
                                    r.reversedById ||
                                    r.reversalOfId ||
                                    hasDuplicateReversal(
                                      allAdjustmentEntries,
                                      r.adjustmentId || r.id,
                                    ),
                                ),
                                onClick: () => openReverseModal(r),
                              },
                              {
                                label: "Print",
                                variant: "print",
                                dividerBefore: true,
                                onClick: () => handlePrintTransaction(r),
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
        )}
      </div>

      {/* Pagination */}
      {!isLoading && filtered.length > 0 && (
        <Pagination
          total={filtered.length}
          currentPage={currentPage}
          pageSize={pageSize}
          pageSizeOptions={[5, 10, 20, 50]}
          onPageChange={(newPage) => setCurrentPage(newPage)}
          onPageSizeChange={(newSize) => {
            setPageSize(newSize);
            setCurrentPage(1);
          }}
        />
      )}

      <Modal
        isOpen={isAdjustModalOpen}
        onClose={() => {
          setIsAdjustModalOpen(false);
          setEditingAdjustmentId(null);
        }}
        title={editingAdjustmentId ? "Edit Cash Adjustment" : "Adjust Cash In-Hand"}
        headerGradient
        maxWidth="md"
      >
        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="font-semibold text-slate-600 block mb-1">
                Transaction Type
              </label>
              <select
                value={form.type}
                onChange={(e) =>
                  setForm({
                    ...form,
                    type: e.target.value as CashAdjustmentType,
                  })
                }
                className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white font-bold"
              >
                <option value="Add Cash">Add Cash (+)</option>
                <option value="Reduce Cash">Reduce Cash (-)</option>
                <option value="Deposit to Bank">Deposit to Bank (-)</option>
                <option value="Withdraw from Bank">
                  Withdraw from Bank (+)
                </option>
              </select>
            </div>
            <div>
              <label className="font-semibold text-slate-600 block mb-1">
                Date
              </label>
              <DateInput
                value={form.date}
                onChange={(v) => setForm({ ...form, date: v })}
                heightClass="h-10"
              />
            </div>
            {requiresBankForAdjustment(form.type) && (
              <div className="sm:col-span-2">
                <label className="font-semibold text-slate-600 block mb-1">
                  Bank Account *
                </label>
                <select
                  required
                  value={form.bankAccountId}
                  onChange={(e) =>
                    setForm({ ...form, bankAccountId: e.target.value })
                  }
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white font-semibold"
                >
                  <option value="">Select Bank Account</option>
                  {banks.map((b) => (
                    <option key={b.id} value={b.id}>
                      {getOrganizationBankDisplayName(b)} ({b.bankName})
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div className="sm:col-span-2">
              <label className="font-semibold text-slate-600 block mb-1">
                Amount (₹) *
              </label>
              <input
                type="number"
                min={0.01}
                step="any"
                required
                value={form.amount}
                onChange={(e) => setForm({ ...form, amount: e.target.value })}
                className="w-full h-10 px-3 rounded-xl border border-slate-200"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="font-semibold text-slate-600 block mb-1">
                Description / Note
              </label>
              <input
                type="text"
                value={form.note}
                onChange={(e) => setForm({ ...form, note: e.target.value })}
                placeholder="Opening balance or petty cash refill..."
                className="w-full h-10 px-3 rounded-xl border border-slate-200"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <Button
              type="button"
              variant="secondary"
              disabled={isSubmittingAdjustment}
              onClick={() => {
                setIsAdjustModalOpen(false);
                setEditingAdjustmentId(null);
              }}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              loading={isSubmittingAdjustment}
            >
              {editingAdjustmentId ? "Update Entry" : "Save Entry"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* View Cash Transaction Details Modal */}
      <Modal
        isOpen={Boolean(detailRow)}
        onClose={() => setDetailRow(null)}
        title="Cash Transaction Details"
        subtitle="Complete ledger transaction information"
        headerGradient
        maxWidth="lg"
      >
        {detailRow && (
          <div className="space-y-4 text-xs">
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-4">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">
                  {detailRow.source}
                </span>
                <span className="text-sm font-bold text-slate-900 mt-0.5 block">
                  {detailRow.title}
                </span>
              </div>
              <div className="text-right shrink-0">
                <span
                  className={`text-lg font-black tabular-nums ${
                    detailRow.type === "Inflow"
                      ? "text-emerald-600"
                      : "text-rose-600"
                  }`}
                >
                  {detailRow.type === "Inflow" ? "+" : "-"} ₹{" "}
                  {detailRow.amount.toLocaleString("en-IN", {
                    minimumFractionDigits: 2,
                  })}
                </span>
                <span
                  className={`block text-[11px] font-bold mt-0.5 ${
                    detailRow.type === "Inflow"
                      ? "text-emerald-700"
                      : "text-rose-700"
                  }`}
                >
                  {detailRow.type}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3 rounded-xl border border-slate-200 bg-white">
                <span className="text-[11px] font-semibold text-slate-400 block">
                  Date
                </span>
                <span className="font-bold text-slate-800 mt-0.5 block">
                  {formatDMY(detailRow.date)}
                </span>
              </div>
              <div className="p-3 rounded-xl border border-slate-200 bg-white">
                <span className="text-[11px] font-semibold text-slate-400 block">
                  Reference / Document No
                </span>
                <span className="font-bold text-slate-800 mt-0.5 block">
                  {detailRow.documentNo || detailRow.id}
                </span>
              </div>
              <div className="p-3 rounded-xl border border-slate-200 bg-white">
                <span className="text-[11px] font-semibold text-slate-400 block">
                  Party / Account
                </span>
                <span className="font-bold text-slate-800 mt-0.5 block">
                  {detailRow.partyName || detailRow.title}
                </span>
              </div>
              <div className="p-3 rounded-xl border border-slate-200 bg-white">
                <span className="text-[11px] font-semibold text-slate-400 block">
                  Payment Mode
                </span>
                <span className="font-bold text-slate-800 mt-0.5 block">
                  {detailRow.paymentMode || "Cash"}
                </span>
              </div>
            </div>

            <div className="p-3.5 rounded-xl border border-slate-200 bg-white">
              <span className="text-[11px] font-semibold text-slate-400 block mb-1">
                Description / Notes
              </span>
              <p className="text-slate-700 font-medium leading-relaxed">
                {detailRow.description || detailRow.title || "—"}
              </p>
            </div>

            {(detailRow.reversedById || detailRow.reversalOfId) && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold">
                {detailRow.reversedById
                  ? `Reversed by entry ID: ${detailRow.reversedById}`
                  : `Reversal linked to original entry ID: ${detailRow.reversalOfId}`}
              </div>
            )}

            <div className="flex flex-wrap justify-end gap-2 pt-3 border-t border-slate-100">
              {detailRow.sourceModule && detailRow.sourceModule !== "manual" && (
                <Button
                  type="button"
                  variant="secondary"
                  icon={<ExternalLink className="w-3.5 h-3.5" />}
                  onClick={() => {
                    const target = detailRow;
                    setDetailRow(null);
                    handleViewSource(target);
                  }}
                >
                  View Source
                </Button>
              )}
              <Button
                type="button"
                variant="secondary"
                icon={<Printer className="w-3.5 h-3.5" />}
                onClick={() => handlePrintTransaction(detailRow)}
              >
                Print
              </Button>
              <Button
                type="button"
                variant="primary"
                onClick={() => setDetailRow(null)}
              >
                Close
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Reverse Cash Entry Confirmation Modal */}
      <Modal
        isOpen={Boolean(reverseTarget)}
        onClose={() => {
          if (!isReversing) {
            setReverseTarget(null);
            setReverseError(null);
          }
        }}
        title="Reverse Cash Entry"
        subtitle="Create a linked opposite transaction while preserving original history"
        headerGradient
        maxWidth="md"
      >
        {reverseTarget && (
          <div className="space-y-4 text-xs">
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-bold">
                  Opposite Reversal Transaction:{" "}
                  {getOppositeAdjustmentType(reverseTarget.entry.type)} (
                  {reverseTarget.row.type === "Inflow" ? "-" : "+"} ₹
                  {Number(reverseTarget.entry.amount || 0).toLocaleString(
                    "en-IN",
                    { minimumFractionDigits: 2 },
                  )}
                  )
                </p>
                <p className="text-[11px] text-amber-800 leading-relaxed">
                  Reversing this entry will create a new opposite transaction
                  linked to the original transaction and update the cash balance.
                  The original transaction will remain intact in history.
                </p>
              </div>
            </div>

            <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <span className="text-[11px] text-slate-400 font-semibold block">
                    Original Date
                  </span>
                  <span className="font-bold text-slate-800">
                    {formatDMY(reverseTarget.row.date)}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 font-semibold block">
                    Original Type
                  </span>
                  <span className="font-bold text-slate-800">
                    {reverseTarget.entry.type} ({reverseTarget.row.type})
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 font-semibold block">
                    Original Amount
                  </span>
                  <span className="font-black text-slate-900 tabular-nums">
                    ₹{" "}
                    {Number(reverseTarget.entry.amount || 0).toLocaleString(
                      "en-IN",
                      { minimumFractionDigits: 2 },
                    )}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 font-semibold block">
                    Description
                  </span>
                  <span className="font-semibold text-slate-700 break-words">
                    {reverseTarget.entry.note ||
                      reverseTarget.row.description ||
                      "—"}
                  </span>
                </div>
              </div>
            </div>

            <div>
              <label className="font-semibold text-slate-600 block mb-1">
                Reversal Reason (optional)
              </label>
              <input
                type="text"
                value={reverseReason}
                disabled={isReversing}
                onChange={(e) => setReverseReason(e.target.value)}
                placeholder="e.g. Entered wrong cash adjustment amount"
                className="w-full h-10 px-3 rounded-xl border border-slate-200 focus:outline-none focus:border-primary"
              />
            </div>

            {reverseError && (
              <div
                role="alert"
                className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-semibold leading-relaxed"
              >
                {reverseError}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
              <Button
                type="button"
                variant="secondary"
                disabled={isReversing}
                onClick={() => {
                  setReverseTarget(null);
                  setReverseError(null);
                }}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="primary"
                loading={isReversing}
                onClick={handleConfirmReverse}
                icon={<RotateCcw className="w-3.5 h-3.5" />}
              >
                Confirm Reverse Entry
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
