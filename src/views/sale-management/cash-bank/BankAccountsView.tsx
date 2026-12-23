import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpDown,
  ArrowUpRight,
  Building2,
  CheckCircle2,
  ChevronDown,
  Info,
  Landmark,
  Loader2,
  Pencil,
  Plus,
  ReceiptText,
  Search,
  SlidersHorizontal,
  Star,
  Trash2,
  Wallet,
} from "lucide-react";
import {
  buildBankAccountPayload,
  organizationBankApi,
  type BankAccountFormValues,
  type BankSummaryCards,
  type BankTransactionItem,
  type CreateOrganizationBankRequest,
  type OrganizationBankItem,
} from "../../../api/platform/organizationBankApi";
import {
  getOrganizationBankDisplayName,
  notifyOrganizationBanksUpdated,
} from "../../../hooks/useOrganizationBanks";
import { Button } from "../../../components/common/Button";
import { Modal } from "../../../components/common/Modal";
import { DateInput, formatDMY } from "../../../components/common/DateInput";
import { DeleteConfirmationModal } from "../../../components/common/DeleteConfirmationModal";
import { StatusBadge } from "../../../components/common/StatusBadge";
import { toast } from "../../../utils/toast";
import { getApiErrorMessage } from "../../../utils/formValidation";

type DepositActionMode = "deposit" | "withdraw" | "transfer" | "adjust";

const formatInr = (val: number) =>
  `₹ ${Math.abs(val).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

/**
 * Vyapar Bank Accounts (§8 Cash & Bank -> Bank Accounts):
 * Master-detail bank workspace backed by `organizationBankApi` (/platform/organization-banks),
 * server-persisted opening balances & invoice print options, Deposit/Withdraw & Bank Transfers
 * synced with Cash In-Hand on the backend, and live bank-wise Transaction Ledger.
 */
export const BankAccountsView: React.FC = () => {
  const [banks, setBanks] = useState<OrganizationBankItem[]>([]);
  const [bankSummary, setBankSummary] = useState<BankSummaryCards | null>(null);
  const [bankTxns, setBankTxns] = useState<BankTransactionItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingTxns, setIsLoadingTxns] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isSubmittingAction, setIsSubmittingAction] = useState(false);
  const [isLookingUpIfsc, setIsLookingUpIfsc] = useState(false);

  // Split view selection, search, filter & sort
  const [selectedBankId, setSelectedBankId] = useState<string | null>(null);
  const [accountSearch, setAccountSearch] = useState("");
  const [accountSort, setAccountSort] = useState<{
    by: "name" | "amount";
    dir: "asc" | "desc";
  }>({ by: "name", dir: "asc" });

  const [txnSearch, setTxnSearch] = useState("");
  const [isTxnSearchOpen, setIsTxnSearchOpen] = useState(false);
  const [txnTypeFilter, setTxnTypeFilter] = useState<string>("All");
  const [txnDateSort, setTxnDateSort] = useState<"desc" | "asc">("desc");

  // Deposit / Withdraw menu & modal
  const [isDepositMenuOpen, setIsDepositMenuOpen] = useState(false);
  const depositMenuRef = useRef<HTMLDivElement>(null);
  const [depositModalMode, setDepositModalMode] =
    useState<DepositActionMode | null>(null);
  const [depositForm, setDepositForm] = useState({
    fromBankId: "",
    toBankId: "",
    adjustDirection: "" as "" | "in" | "out",
    date: "",
    amount: "",
    note: "",
  });

  // Add / Edit Bank modal
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingBank, setEditingBank] = useState<OrganizationBankItem | null>(
    null,
  );
  const [deleteTarget, setDeleteTarget] = useState<OrganizationBankItem | null>(
    null,
  );

  const [form, setForm] = useState<BankAccountFormValues>({
    accountDisplayName: "",
    openingBalance: "",
    asOfDate: "",
    accountNumber: "",
    ifscCode: "",
    bankName: "",
    accountHolderName: "",
    branchName: "",
    accountType: "",
    printBankDetailsOnInvoices: false,
    isDefault: false,
  });

  // Close Deposit/Withdraw dropdown on outside click
  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (
        depositMenuRef.current &&
        !depositMenuRef.current.contains(e.target as Node)
      ) {
        setIsDepositMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    try {
      const bankRes = await organizationBankApi.list({ page: 1, limit: 100 });
      const bankList = Array.isArray(bankRes?.data) ? bankRes.data : [];
      setBanks(bankList);
      setBankSummary(bankRes?.extra?.summary ?? null);
      setSelectedBankId((prev) => {
        if (prev && bankList.some((b) => b.id === prev)) return prev;
        const defaultBank = bankList.find((b) => b.isDefault) || bankList[0];
        return defaultBank ? defaultBank.id : null;
      });
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Failed to load bank accounts"));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const selectedBank = useMemo(
    () => banks.find((b) => b.id === selectedBankId) || banks[0] || null,
    [banks, selectedBankId],
  );

  const loadSelectedBankTxns = useCallback(async () => {
    const targetId = selectedBank?.id;
    if (!targetId) {
      setBankTxns([]);
      return;
    }
    setIsLoadingTxns(true);
    try {
      const res = await organizationBankApi.listTransactions(targetId, {
        type: txnTypeFilter === "All" ? undefined : txnTypeFilter,
        search: txnSearch.trim() || undefined,
        sortOrder: txnDateSort,
      });
      setBankTxns(Array.isArray(res?.data) ? res.data : []);
    } catch (err) {
      setBankTxns([]);
      toast.error(
        getApiErrorMessage(err, "Failed to load bank account transactions"),
      );
    } finally {
      setIsLoadingTxns(false);
    }
  }, [selectedBank?.id, txnTypeFilter, txnSearch, txnDateSort]);

  useEffect(() => {
    void loadSelectedBankTxns();
  }, [loadSelectedBankTxns]);

  const getBankDisplayName = useCallback(
    (b: OrganizationBankItem) => getOrganizationBankDisplayName(b),
    [],
  );

  const activeBankCount =
    bankSummary?.activeBankAccounts ??
    banks.filter((b) => b.status !== "Inactive").length;

  const bankInflow = useMemo(
    () =>
      bankSummary?.totalReceiptsIn !== undefined
        ? Number(bankSummary.totalReceiptsIn || 0)
        : banks.reduce((s, b) => s + Number(b.totalInflow || 0), 0),
    [bankSummary, banks],
  );

  const netBankPosition = useMemo(
    () =>
      bankSummary?.totalBankBalance !== undefined
        ? Number(bankSummary.totalBankBalance || 0)
        : banks.reduce((sum, b) => sum + Number(b.currentBalance ?? 0), 0),
    [bankSummary, banks],
  );

  // Filtered & sorted left bank list
  const filteredBanks = useMemo(() => {
    const q = accountSearch.trim().toLowerCase();
    const list = banks.filter((b) => {
      if (!q) return true;
      const display = getBankDisplayName(b).toLowerCase();
      const bal = Number(b.currentBalance ?? 0).toFixed(2);
      return (
        display.includes(q) ||
        (b.bankName || "").toLowerCase().includes(q) ||
        (b.accountNumber || "").toLowerCase().includes(q) ||
        bal.includes(q)
      );
    });

    list.sort((a, b) => {
      const mul = accountSort.dir === "asc" ? 1 : -1;
      if (accountSort.by === "amount") {
        return (
          (Number(a.currentBalance ?? 0) - Number(b.currentBalance ?? 0)) * mul
        );
      }
      return getBankDisplayName(a).localeCompare(getBankDisplayName(b)) * mul;
    });
    return list;
  }, [banks, accountSearch, accountSort, getBankDisplayName]);

  const openCreate = () => {
    setEditingBank(null);
    setForm({
      accountDisplayName: "",
      openingBalance: "",
      asOfDate: "",
      accountNumber: "",
      ifscCode: "",
      bankName: "",
      accountHolderName: "",
      branchName: "",
      accountType: "",
      printBankDetailsOnInvoices: false,
      isDefault: false,
    });
    setIsFormOpen(true);
  };

  const openEdit = (b: OrganizationBankItem) => {
    const cleanAccNo =
      b.accountNumber && b.accountNumber !== "N/A" ? b.accountNumber : "";
    const hasDetails =
      b.printBankDetailsOnInvoices !== undefined
        ? Boolean(b.printBankDetailsOnInvoices)
        : Boolean(cleanAccNo || b.ifscCode || b.ifsc);
    setEditingBank(b);
    setForm({
      accountDisplayName:
        b.accountDisplayName || b.accountName || b.bankName || "",
      openingBalance:
        b.openingBalance !== undefined &&
        b.openingBalance !== null &&
        b.openingBalance !== 0
          ? String(b.openingBalance)
          : "",
      asOfDate: b.asOfDate ? b.asOfDate.slice(0, 10) : "",
      accountNumber: cleanAccNo,
      ifscCode: b.ifscCode || b.ifsc || "",
      bankName: b.bankName || "",
      accountHolderName: b.accountHolderName || b.accountHolder || "",
      branchName: b.branchName || "",
      accountType: b.accountType || "",
      printBankDetailsOnInvoices: hasDetails,
      isDefault: Boolean(b.isDefault),
    });
    setIsFormOpen(true);
  };

  const handleIfscLookup = async () => {
    const code = form.ifscCode.trim().toUpperCase();
    if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(code)) {
      toast.error("Enter a valid 11-character IFSC code (e.g. SBIN0001234).");
      return;
    }
    setIsLookingUpIfsc(true);
    try {
      const res = await fetch(`https://ifsc.razorpay.com/${code}`);
      if (!res.ok) {
        toast.error("IFSC code not found. Please enter Bank Name manually.");
        return;
      }
      const data = await res.json();
      setForm((prev) => ({
        ...prev,
        ifscCode: code,
        bankName: data.BANK || prev.bankName,
        branchName: data.BRANCH || prev.branchName,
        accountDisplayName: prev.accountDisplayName || data.BANK || "",
      }));
      toast.success(
        `Fetched ${data.BANK || code}${data.BRANCH ? ` (${data.BRANCH})` : ""}.`,
      );
    } catch {
      toast.error(
        "Unable to verify IFSC online. You can enter Bank Name manually.",
      );
    } finally {
      setIsLookingUpIfsc(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const displayName = form.accountDisplayName.trim();
    if (!displayName) {
      toast.error("Account Display Name is required.");
      return;
    }
    if (form.printBankDetailsOnInvoices) {
      if (!form.accountNumber.trim()) {
        toast.error("Account Number is required.");
        return;
      }
      if (!form.bankName.trim()) {
        toast.error("Bank Name is required.");
        return;
      }
    }
    if (
      form.openingBalance.trim() !== "" &&
      !Number.isFinite(Number(form.openingBalance))
    ) {
      toast.error("Please enter a valid Opening Balance.");
      return;
    }

    setIsSaving(true);
    try {
      const previousPrintBankDetails = editingBank
        ? editingBank.printBankDetailsOnInvoices !== undefined
          ? Boolean(editingBank.printBankDetailsOnInvoices)
          : Boolean(
              (editingBank.accountNumber &&
                editingBank.accountNumber !== "N/A") ||
                editingBank.ifscCode ||
                editingBank.ifsc,
            )
        : false;
      const payload = buildBankAccountPayload(form, {
        editingBank,
        previousPrintBankDetails,
      });

      let savedBank: OrganizationBankItem | undefined;
      if (editingBank) {
        const res = await organizationBankApi.update(editingBank.id, payload);
        savedBank = res?.data;
        toast.success("Bank account details updated.");
      } else {
        const res = await organizationBankApi.create(
          payload as CreateOrganizationBankRequest,
        );
        savedBank = res?.data;
        toast.success("Bank account details saved.");
      }

      if (savedBank?.id) {
        setSelectedBankId(savedBank.id);
      }
      notifyOrganizationBanksUpdated(savedBank);
      setIsFormOpen(false);
      await loadData();
      await loadSelectedBankTxns();
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Failed to save bank account"));
    } finally {
      setIsSaving(false);
    }
  };

  const handleSetDefault = async (b: OrganizationBankItem) => {
    try {
      const res = await organizationBankApi.setDefault(b.id);
      toast.success(`${getBankDisplayName(b)} set as default bank.`);
      notifyOrganizationBanksUpdated(res?.data);
      await loadData();
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Failed to set default bank"));
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setIsSaving(true);
    try {
      await organizationBankApi.remove(deleteTarget.id);
      toast.success("Bank account removed.");
      if (selectedBankId === deleteTarget.id) {
        setSelectedBankId(null);
      }
      setDeleteTarget(null);
      notifyOrganizationBanksUpdated();
      await loadData();
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Failed to remove bank account"));
    } finally {
      setIsSaving(false);
    }
  };

  const openDepositModal = (mode: DepositActionMode) => {
    if (!selectedBank) return;
    setIsDepositMenuOpen(false);
    setDepositForm({
      fromBankId: selectedBank.id,
      toBankId: "",
      adjustDirection: "",
      date: "",
      amount: "",
      note: "",
    });
    setDepositModalMode(mode);
  };

  const handleSubmitDepositAction = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(depositForm.amount);
    if (!Number.isFinite(amt) || amt <= 0) {
      toast.error("Please enter a valid amount greater than 0.");
      return;
    }

    const fromBank = banks.find((b) => b.id === depositForm.fromBankId);
    if (!fromBank) {
      toast.error("Please select a bank account.");
      return;
    }

    if (depositModalMode === "transfer") {
      if (!depositForm.toBankId || depositForm.toBankId === fromBank.id) {
        toast.error("Please select a different destination bank account.");
        return;
      }
    }

    if (
      depositModalMode === "adjust" &&
      depositForm.adjustDirection !== "in" &&
      depositForm.adjustDirection !== "out"
    ) {
      toast.error("Please select whether to increase or reduce the balance.");
      return;
    }

    setIsSubmittingAction(true);
    try {
      const dateStr = depositForm.date.trim();
      const note = depositForm.note.trim();
      const commonFields = {
        amount: amt,
        ...(dateStr ? { date: dateStr } : {}),
        ...(note ? { note } : {}),
      };

      if (depositModalMode === "deposit") {
        await organizationBankApi.deposit(fromBank.id, commonFields);
        toast.success(
          `Deposit to Bank of ₹${amt.toLocaleString("en-IN")} recorded.`,
        );
      } else if (depositModalMode === "withdraw") {
        await organizationBankApi.withdraw(fromBank.id, commonFields);
        toast.success(
          `Withdraw from Bank of ₹${amt.toLocaleString("en-IN")} recorded.`,
        );
      } else if (depositModalMode === "transfer") {
        await organizationBankApi.transfer({
          fromBankId: fromBank.id,
          toBankId: depositForm.toBankId,
          ...commonFields,
        });
        toast.success(
          `Bank transfer of ₹${amt.toLocaleString("en-IN")} recorded.`,
        );
      } else if (depositModalMode === "adjust") {
        await organizationBankApi.adjust(fromBank.id, {
          direction: depositForm.adjustDirection as "in" | "out",
          ...commonFields,
        });
        toast.success(
          `Bank balance adjustment of ₹${amt.toLocaleString("en-IN")} recorded.`,
        );
      }

      setDepositModalMode(null);
      await Promise.all([loadData(), loadSelectedBankTxns()]);
    } catch (err) {
      toast.error(
        getApiErrorMessage(err, "Failed to record bank transaction"),
      );
    } finally {
      setIsSubmittingAction(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Banner (Preserved existing design) */}
      <div className="bg-gradient-to-r from-primary to-primary rounded-2xl p-5 text-white flex flex-wrap items-center justify-between gap-4 shadow-md">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-white/15 flex items-center justify-center border border-white/20">
            <Landmark className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-black tracking-tight">
              Bank Accounts
            </h1>
            <p className="text-xs text-purple-100">
              Manage company bank accounts, opening balances, and
              deposit/withdrawals
            </p>
          </div>
        </div>
        <Button
          variant="secondary"
          size="md"
          onClick={openCreate}
          icon={<Plus className="w-4 h-4" />}
        >
          Add Bank
        </Button>
      </div>

      {/* Metrics (Preserved existing design) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4">
          <div className="text-xs font-semibold text-slate-500">
            Active Bank Accounts
          </div>
          <div className="text-2xl font-black text-primary-text mt-1">
            {activeBankCount}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4">
          <div className="text-xs font-semibold text-slate-500">
            Bank / UPI Receipts In
          </div>
          <div className="text-2xl font-black text-emerald-600 mt-1">
            {formatInr(bankInflow)}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200/80 p-4">
          <div className="text-xs font-semibold text-slate-500">
            Total Bank Balance
          </div>
          <div
            className={`text-2xl font-black mt-1 ${
              netBankPosition >= 0 ? "text-slate-900" : "text-rose-600"
            }`}
          >
            {netBankPosition < 0 ? "-" : ""}
            {formatInr(netBankPosition)}
          </div>
        </div>
      </div>

      {/* Master-Detail Split Workspace (Based on reference Image 1, keeping YAA ERP design) */}
      {isLoading ? (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs py-16 flex flex-col items-center justify-center gap-2 text-xs text-slate-500">
          <Loader2 className="w-6 h-6 animate-spin text-primary-text" />
          <span>Loading bank accounts...</span>
        </div>
      ) : banks.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs py-14 px-4 text-center space-y-3">
          <div className="w-14 h-14 rounded-2xl bg-purple-50 text-primary-text flex items-center justify-center mx-auto border border-purple-200">
            <Landmark className="w-7 h-7" />
          </div>
          <h3 className="text-sm font-bold text-slate-900">
            Add your first bank account
          </h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Add your business bank account and opening balance to track
            deposits, withdrawals, and bank transactions.
          </p>
          <Button
            variant="primary"
            size="md"
            onClick={openCreate}
            icon={<Plus className="w-4 h-4" />}
          >
            Add Bank
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left Panel: Account Search + Account List */}
          <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden flex flex-col">
            <div className="p-3.5 border-b border-slate-100">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={accountSearch}
                  onChange={(e) => setAccountSearch(e.target.value)}
                  placeholder="Search by Account/Amount"
                  className="w-full h-9 pl-9 pr-3 rounded-xl border border-slate-200 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-primary"
                />
              </div>
            </div>

            {/* List Header */}
            <div className="grid grid-cols-12 px-4 py-2.5 bg-slate-50/80 border-b border-slate-100 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              <button
                type="button"
                onClick={() =>
                  setAccountSort((prev) => ({
                    by: "name",
                    dir:
                      prev.by === "name" && prev.dir === "asc" ? "desc" : "asc",
                  }))
                }
                className="col-span-7 flex items-center gap-1 text-left hover:text-primary-text cursor-pointer"
              >
                <span>Account Name</span>
                <ArrowUpDown className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() =>
                  setAccountSort((prev) => ({
                    by: "amount",
                    dir:
                      prev.by === "amount" && prev.dir === "desc"
                        ? "asc"
                        : "desc",
                  }))
                }
                className="col-span-5 flex items-center justify-end gap-1 hover:text-primary-text cursor-pointer"
              >
                <span>Amount</span>
                <ArrowUpDown className="w-3 h-3" />
              </button>
            </div>

            {/* Accounts Rows */}
            <div className="divide-y divide-slate-100 max-h-[520px] overflow-y-auto">
              {filteredBanks.length === 0 ? (
                <div className="py-10 px-4 text-center text-xs text-slate-400">
                  No bank accounts match your search.
                </div>
              ) : (
                filteredBanks.map((b) => {
                  const isSelected = selectedBank?.id === b.id;
                  const bal = Number(b.currentBalance ?? 0);
                  return (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => setSelectedBankId(b.id)}
                      className={`w-full grid grid-cols-12 items-center px-4 py-3 text-left transition-colors cursor-pointer ${
                        isSelected
                          ? "bg-purple-50/90 border-l-4 border-l-primary"
                          : "hover:bg-slate-50 border-l-4 border-l-transparent"
                      }`}
                    >
                      <div className="col-span-7 min-w-0 pr-2">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs sm:text-[13px] font-bold text-slate-900 truncate">
                            {getBankDisplayName(b)}
                          </span>
                          {b.isDefault && (
                            <span className="px-1.5 py-0.5 rounded-full bg-purple-100 text-primary-text text-[9px] font-extrabold shrink-0">
                              Default
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-400 truncate mt-0.5">
                          {b.bankName}
                          {b.accountNumber && b.accountNumber !== "N/A"
                            ? ` • ••${b.accountNumber.slice(-4)}`
                            : ""}
                        </div>
                      </div>
                      <div
                        className={`col-span-5 text-right tabular-nums text-xs sm:text-[13px] font-bold ${
                          bal < 0 ? "text-rose-600" : "text-emerald-600"
                        }`}
                      >
                        {bal < 0 ? "-" : ""}
                        {bal.toLocaleString("en-IN", {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Right Panel: Selected Account Details + Deposit/Withdraw + Transactions */}
          {selectedBank && (
            <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden flex flex-col">
              {/* Selected Account Header Bar */}
              <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="w-8 h-8 rounded-lg bg-purple-100/80 text-primary-text flex items-center justify-center shrink-0">
                      <Building2 className="w-4 h-4" />
                    </div>
                    <h2 className="text-sm sm:text-base font-extrabold text-slate-900 truncate">
                      {getBankDisplayName(selectedBank)}
                    </h2>
                    {selectedBank.isDefault && (
                      <span className="px-2 py-0.5 rounded-full bg-purple-100 text-primary-text text-[10px] font-extrabold">
                        Default
                      </span>
                    )}
                    <StatusBadge
                      status={(selectedBank.status as any) || "Active"}
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 mt-1.5">
                    <span>
                      Bank:{" "}
                      <strong className="text-slate-700">
                        {selectedBank.bankName}
                      </strong>
                    </span>
                    {selectedBank.accountNumber &&
                      selectedBank.accountNumber !== "N/A" && (
                        <span className="tabular-nums">
                          A/C:{" "}
                          <strong className="text-slate-700">
                            {selectedBank.accountNumber}
                          </strong>
                        </span>
                      )}
                    {(selectedBank.ifscCode || selectedBank.ifsc) && (
                      <span>
                        IFSC:{" "}
                        <strong className="text-slate-700">
                          {selectedBank.ifscCode || selectedBank.ifsc}
                        </strong>
                      </span>
                    )}
                  </div>
                  {selectedBank.printBankDetailsOnInvoices && (
                    <div className="flex flex-wrap items-center gap-1.5 mt-2">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[10px] font-semibold">
                        <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                        Print Bank Details on Invoices
                      </span>
                    </div>
                  )}
                </div>

                {/* Action Controls: Deposit / Withdraw Dropdown + Quick Actions */}
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <div className="relative" ref={depositMenuRef}>
                    <button
                      type="button"
                      onClick={() => setIsDepositMenuOpen((prev) => !prev)}
                      className="h-9 px-3.5 rounded-xl border border-primary/30 bg-purple-50/70 hover:bg-purple-100/80 text-primary-text text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <ArrowLeftRight className="w-3.5 h-3.5" />
                      <span>Deposit / Withdraw</span>
                      <ChevronDown className="w-3.5 h-3.5" />
                    </button>

                    {isDepositMenuOpen && (
                      <div className="absolute right-0 mt-1.5 w-56 rounded-xl bg-white border border-slate-200 shadow-xl py-1.5 z-30 text-xs">
                        <button
                          type="button"
                          onClick={() => openDepositModal("deposit")}
                          className="w-full px-3.5 py-2 text-left hover:bg-purple-50 flex items-center gap-2.5 text-slate-700 font-semibold cursor-pointer"
                        >
                          <ArrowDownLeft className="w-4 h-4 text-emerald-600" />
                          <span>Deposit Cash to Bank</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openDepositModal("withdraw")}
                          className="w-full px-3.5 py-2 text-left hover:bg-purple-50 flex items-center gap-2.5 text-slate-700 font-semibold cursor-pointer"
                        >
                          <ArrowUpRight className="w-4 h-4 text-rose-600" />
                          <span>Withdraw Cash from Bank</span>
                        </button>
                        <button
                          type="button"
                          disabled={banks.length < 2}
                          onClick={() => openDepositModal("transfer")}
                          className="w-full px-3.5 py-2 text-left hover:bg-purple-50 disabled:opacity-45 disabled:cursor-not-allowed flex items-center gap-2.5 text-slate-700 font-semibold cursor-pointer"
                        >
                          <ArrowLeftRight className="w-4 h-4 text-primary-text" />
                          <span>Bank to Bank Transfer</span>
                        </button>
                        <div className="my-1 border-t border-slate-100" />
                        <button
                          type="button"
                          onClick={() => openDepositModal("adjust")}
                          className="w-full px-3.5 py-2 text-left hover:bg-purple-50 flex items-center gap-2.5 text-slate-700 font-semibold cursor-pointer"
                        >
                          <SlidersHorizontal className="w-4 h-4 text-sky-600" />
                          <span>Adjust Bank Balance</span>
                        </button>
                      </div>
                    )}
                  </div>

                  {!selectedBank.isDefault && (
                    <button
                      type="button"
                      onClick={() => handleSetDefault(selectedBank)}
                      className="p-2 rounded-xl border border-slate-200 text-amber-600 hover:bg-amber-50 cursor-pointer"
                      title="Set Default Settlement Bank"
                    >
                      <Star className="w-4 h-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => openEdit(selectedBank)}
                    className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:text-primary-text hover:bg-purple-50 cursor-pointer"
                    title="Edit Bank Account"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(selectedBank)}
                    className="p-2 rounded-xl border border-slate-200 text-slate-500 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                    title="Delete Bank Account"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Transactions Section Header */}
              <div className="px-4 sm:px-5 py-3 bg-slate-50/50 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex items-center gap-2">
                  <h3 className="text-xs sm:text-sm font-extrabold text-slate-900">
                    Transactions
                  </h3>
                  <span className="px-2 py-0.5 rounded-full bg-purple-100/80 text-primary-text text-[10px] font-bold">
                    {bankTxns.length}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={txnTypeFilter}
                    onChange={(e) => setTxnTypeFilter(e.target.value)}
                    aria-label="Filter transactions by type"
                    className="h-8 px-2.5 rounded-lg border border-slate-200 bg-white text-[11px] font-semibold text-slate-600 focus:outline-none focus:border-primary"
                  >
                    <option value="All">All Types</option>
                    <option value="Opening Balance">Opening Balance</option>
                    <option value="Payment-In">Payment-In</option>
                    <option value="Customer Invoice">Customer Invoice</option>
                    <option value="Payment-Out">Payment-Out</option>
                    <option value="Purchase Bill">Purchase Bill</option>
                    <option value="Expense">Expense</option>
                    <option value="Deposit to Bank">Deposit to Bank</option>
                    <option value="Withdraw from Bank">
                      Withdraw from Bank
                    </option>
                    <option value="Bank Transfer">Bank Transfer</option>
                    <option value="Balance Adjustment">
                      Balance Adjustment
                    </option>
                  </select>

                  {isTxnSearchOpen ? (
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        autoFocus
                        value={txnSearch}
                        onChange={(e) => setTxnSearch(e.target.value)}
                        onBlur={() => {
                          if (!txnSearch) setIsTxnSearchOpen(false);
                        }}
                        placeholder="Search transactions..."
                        className="h-8 w-44 pl-8 pr-2.5 rounded-lg border border-slate-200 text-[11px] focus:outline-none focus:border-primary"
                      />
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setIsTxnSearchOpen(true)}
                      className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-500 hover:text-primary-text hover:border-purple-200 cursor-pointer"
                      title="Search Transactions"
                    >
                      <Search className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* Transactions Table / Empty State */}
              {isLoadingTxns ? (
                <div className="py-16 flex flex-col items-center justify-center gap-2 text-xs text-slate-500">
                  <Loader2 className="w-5 h-5 animate-spin text-primary-text" />
                  <span>Loading transactions...</span>
                </div>
              ) : bankTxns.length === 0 ? (
                <div className="py-16 px-4 text-center space-y-2.5">
                  <div className="w-14 h-14 rounded-full bg-purple-50 text-primary-text border border-purple-100 flex items-center justify-center mx-auto">
                    <ReceiptText className="w-6 h-6" />
                  </div>
                  <h4 className="text-sm font-bold text-slate-900">
                    No Transactions to show
                  </h4>
                  <p className="text-xs text-slate-400 max-w-sm mx-auto">
                    You haven&apos;t added any transactions for this bank
                    account yet.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                        <th className="px-4 py-2.5">Type</th>
                        <th className="px-4 py-2.5">Name / Document</th>
                        <th className="px-4 py-2.5">Mode</th>
                        <th className="px-4 py-2.5">
                          <button
                            type="button"
                            onClick={() =>
                              setTxnDateSort((d) =>
                                d === "desc" ? "asc" : "desc",
                              )
                            }
                            className="inline-flex items-center gap-1 hover:text-primary-text cursor-pointer"
                          >
                            <span>Date</span>
                            <ArrowUpDown className="w-3 h-3" />
                          </button>
                        </th>
                        <th className="px-4 py-2.5 text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {bankTxns.map((row) => (
                        <tr key={row.id} className="hover:bg-purple-50/35">
                          <td className="px-4 py-3 font-semibold text-slate-800 whitespace-nowrap">
                            {row.type}
                          </td>
                          <td className="px-4 py-3 text-slate-600 max-w-[260px]">
                            <div className="font-medium text-slate-800 truncate">
                              {row.name}
                            </div>
                            {(row.documentNo || row.note) && (
                              <div className="text-[10px] text-slate-400 truncate mt-0.5">
                                {[row.documentNo, row.note]
                                  .filter(Boolean)
                                  .join(" • ")}
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3 text-slate-500 whitespace-nowrap">
                            {row.paymentMode || "—"}
                          </td>
                          <td className="px-4 py-3 text-slate-500 whitespace-nowrap">
                            {formatDMY(row.date) || row.date}
                          </td>
                          <td
                            className={`px-4 py-3 text-right tabular-nums font-bold whitespace-nowrap ${
                              row.flow === "Inflow"
                                ? "text-emerald-600"
                                : "text-rose-600"
                            }`}
                          >
                            {row.flow === "Inflow" ? "+" : "-"}
                            {formatInr(Number(row.amount || 0))}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Add / Edit Bank Account Modal */}
      <Modal
        isOpen={isFormOpen}
        onClose={() => setIsFormOpen(false)}
        title={editingBank ? "Edit Bank Account" : "Add Bank Account"}
        subtitle="Configure bank display name, opening balance, and optional invoice bank details"
        headerGradient
        maxWidth="3xl"
      >
        <form onSubmit={handleSave} className="space-y-5 text-xs">
          {/* Row 1: Always available */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="font-semibold text-slate-600 block mb-1">
                Account Display Name <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={form.accountDisplayName}
                onChange={(e) =>
                  setForm({ ...form, accountDisplayName: e.target.value })
                }
                placeholder="Enter Account Display Name"
                className="w-full h-10 px-3 rounded-xl border border-slate-200 focus:outline-none focus:border-primary"
              />
            </div>

            <div>
              <label className="font-semibold text-slate-600 block mb-1">
                Opening Balance
              </label>
              <input
                type="number"
                step="0.01"
                value={form.openingBalance}
                onChange={(e) =>
                  setForm({ ...form, openingBalance: e.target.value })
                }
                placeholder="Enter Opening Balance"
                className="w-full h-10 px-3 rounded-xl border border-slate-200 tabular-nums focus:outline-none focus:border-primary"
              />
            </div>

            <div>
              <label className="font-semibold text-slate-600 block mb-1">
                As of Date
              </label>
              <DateInput
                value={form.asOfDate}
                onChange={(val) => setForm({ ...form, asOfDate: val })}
                heightClass="h-10"
              />
            </div>
          </div>

          {/* Toggle to enable Bank Details fields */}
          <div className="space-y-2.5 pt-2 border-t border-slate-100">
            <label className="flex items-center gap-2.5 font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={form.printBankDetailsOnInvoices}
                onChange={(e) =>
                  setForm({
                    ...form,
                    printBankDetailsOnInvoices: e.target.checked,
                  })
                }
                className="w-4 h-4 accent-primary rounded"
              />
              <span>Print Bank Details on Invoices</span>
              <span
                title="Enable to enter Account Number, IFSC, Bank Name, and Account Holder Name and include them on invoices."
                className="text-slate-400 hover:text-slate-600"
              >
                <Info className="w-3.5 h-3.5" />
              </span>
            </label>
          </div>

          {/* Bank Detail fields: available when Print Bank Details on Invoices is enabled */}
          {form.printBankDetailsOnInvoices && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-2 border-t border-slate-100">
              <div>
                <label className="font-semibold text-slate-600 block mb-1">
                  Account Number <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={form.accountNumber}
                  onChange={(e) =>
                    setForm({ ...form, accountNumber: e.target.value })
                  }
                  placeholder="Enter Account Number"
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 tabular-nums focus:outline-none focus:border-primary"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-600 block mb-1">
                  IFSC Code
                </label>
                <div className="relative">
                  <input
                    type="text"
                    value={form.ifscCode}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        ifscCode: e.target.value.toUpperCase(),
                      })
                    }
                    placeholder="Enter IFSC"
                    className="w-full h-10 pl-3 pr-9 rounded-xl border border-slate-200 uppercase focus:outline-none focus:border-primary"
                  />
                  <button
                    type="button"
                    onClick={handleIfscLookup}
                    disabled={isLookingUpIfsc}
                    title="Lookup Bank & Branch by IFSC Code"
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-lg text-primary-text hover:bg-purple-50 cursor-pointer disabled:opacity-50"
                  >
                    {isLookingUpIfsc ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Search className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              <div>
                <label className="font-semibold text-slate-600 block mb-1">
                  Bank Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={form.bankName}
                  onChange={(e) =>
                    setForm({ ...form, bankName: e.target.value })
                  }
                  placeholder="Enter Bank Name"
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 focus:outline-none focus:border-primary"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-600 block mb-1">
                  Account Holder Name
                </label>
                <input
                  type="text"
                  value={form.accountHolderName}
                  onChange={(e) =>
                    setForm({ ...form, accountHolderName: e.target.value })
                  }
                  placeholder="Enter Account Holder Name"
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 focus:outline-none focus:border-primary"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-600 block mb-1">
                  Branch Name
                </label>
                <input
                  type="text"
                  value={form.branchName}
                  onChange={(e) =>
                    setForm({ ...form, branchName: e.target.value })
                  }
                  placeholder="Branch"
                  className="w-full h-10 px-3 rounded-xl border border-slate-200 focus:outline-none focus:border-primary"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-600 block mb-1">
                  Account Type
                </label>
                <select
                  value={form.accountType}
                  onChange={(e) =>
                    setForm({ ...form, accountType: e.target.value })
                  }
                  className="w-full h-10 px-2.5 rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-primary"
                >
                  <option value="">Select Account Type</option>
                  <option value="Current">Current</option>
                  <option value="Savings">Savings</option>
                  <option value="Overdraft">Overdraft (OD)</option>
                </select>
              </div>
            </div>
          )}

          {/* Default Settlement Bank Checkbox */}
          <div className="pt-2 border-t border-slate-100">
            <label className="flex items-center gap-2.5 font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={form.isDefault}
                onChange={(e) =>
                  setForm({ ...form, isDefault: e.target.checked })
                }
                className="w-4 h-4 accent-primary rounded"
              />
              <span>Set as Default Settlement Bank Account</span>
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setIsFormOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              loading={isSaving}
              icon={<CheckCircle2 className="w-4 h-4" />}
            >
              {editingBank ? "Update Details" : "Save Details"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Deposit / Withdraw / Bank Transfer / Balance Adjustment Modal */}
      <Modal
        isOpen={Boolean(depositModalMode)}
        onClose={() => setDepositModalMode(null)}
        title={
          depositModalMode === "deposit"
            ? "Deposit Cash to Bank"
            : depositModalMode === "withdraw"
              ? "Withdraw Cash from Bank"
              : depositModalMode === "transfer"
                ? "Bank to Bank Transfer"
                : "Adjust Bank Balance"
        }
        subtitle={
          depositModalMode === "deposit" || depositModalMode === "withdraw"
            ? "Synced automatically with Cash In-Hand register"
            : undefined
        }
        headerGradient
        maxWidth="md"
      >
        <form
          onSubmit={handleSubmitDepositAction}
          className="space-y-4 text-xs"
        >
          <div>
            <label className="font-semibold text-slate-600 block mb-1">
              {depositModalMode === "transfer"
                ? "From Bank Account"
                : "Bank Account"}
            </label>
            <select
              value={depositForm.fromBankId}
              onChange={(e) =>
                setDepositForm({ ...depositForm, fromBankId: e.target.value })
              }
              className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-primary"
            >
              {banks.map((b) => (
                <option key={b.id} value={b.id}>
                  {getBankDisplayName(b)} ({b.bankName})
                </option>
              ))}
            </select>
          </div>

          {depositModalMode === "transfer" && (
            <div>
              <label className="font-semibold text-slate-600 block mb-1">
                To Bank Account
              </label>
              <select
                value={depositForm.toBankId}
                onChange={(e) =>
                  setDepositForm({ ...depositForm, toBankId: e.target.value })
                }
                className="w-full h-10 px-3 rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-primary"
              >
                <option value="">Select Bank Account</option>
                {banks
                  .filter((b) => b.id !== depositForm.fromBankId)
                  .map((b) => (
                    <option key={b.id} value={b.id}>
                      {getBankDisplayName(b)} ({b.bankName})
                    </option>
                  ))}
              </select>
            </div>
          )}

          {depositModalMode === "adjust" && (
            <div>
              <label className="font-semibold text-slate-600 block mb-1">
                Adjustment Type
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setDepositForm({ ...depositForm, adjustDirection: "in" })
                  }
                  className={`h-10 rounded-xl border font-bold cursor-pointer transition-colors ${
                    depositForm.adjustDirection === "in"
                      ? "bg-emerald-50 border-emerald-300 text-emerald-700"
                      : "border-slate-200 text-slate-600"
                  }`}
                >
                  Increase Balance (+)
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setDepositForm({ ...depositForm, adjustDirection: "out" })
                  }
                  className={`h-10 rounded-xl border font-bold cursor-pointer transition-colors ${
                    depositForm.adjustDirection === "out"
                      ? "bg-rose-50 border-rose-300 text-rose-700"
                      : "border-slate-200 text-slate-600"
                  }`}
                >
                  Reduce Balance (-)
                </button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="font-semibold text-slate-600 block mb-1">
                Date
              </label>
              <DateInput
                value={depositForm.date}
                onChange={(val) =>
                  setDepositForm({ ...depositForm, date: val })
                }
                heightClass="h-10"
              />
            </div>
            <div>
              <label className="font-semibold text-slate-600 block mb-1">
                Amount (₹) <span className="text-rose-500">*</span>
              </label>
              <input
                type="number"
                min="0.01"
                step="0.01"
                required
                value={depositForm.amount}
                onChange={(e) =>
                  setDepositForm({ ...depositForm, amount: e.target.value })
                }
                placeholder="0.00"
                className="w-full h-10 px-3 rounded-xl border border-slate-200 tabular-nums font-bold focus:outline-none focus:border-primary"
              />
            </div>
          </div>

          <div>
            <label className="font-semibold text-slate-600 block mb-1">
              Description / Note
            </label>
            <input
              type="text"
              value={depositForm.note}
              onChange={(e) =>
                setDepositForm({ ...depositForm, note: e.target.value })
              }
              placeholder="Optional reference or remarks"
              className="w-full h-10 px-3 rounded-xl border border-slate-200 focus:outline-none focus:border-primary"
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
            <Button
              type="button"
              variant="secondary"
              disabled={isSubmittingAction}
              onClick={() => setDepositModalMode(null)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              loading={isSubmittingAction}
              icon={<Wallet className="w-4 h-4" />}
            >
              Save Transaction
            </Button>
          </div>
        </form>
      </Modal>

      <DeleteConfirmationModal
        variant="centered"
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        entityName="Bank Account"
        recordName={deleteTarget ? getBankDisplayName(deleteTarget) : undefined}
        isLoading={isSaving}
      />
    </div>
  );
};
