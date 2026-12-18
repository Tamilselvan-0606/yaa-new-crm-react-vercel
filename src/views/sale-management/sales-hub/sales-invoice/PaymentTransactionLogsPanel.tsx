import React, { useState, useEffect } from "react";
import { History, Receipt, CheckCircle2 } from "lucide-react";
import { CommonTableHead } from "../../../../components/common/CommonTableHead";
import type { SaleTransaction } from "../../../../store/useSalesManagementStore";
import { Pagination } from "../../../../components/common/Pagination";
import { SearchBar } from "../../../../components/common/SearchBar";
import { FilterDropdown } from "../../../../components/common/FilterDropdown";
import { SaleActionDropdown } from "../../utils/SaleActionDropdown";
import { formatDate } from "../../utils/dateUtils";
import type { PaymentTransactionLogsState } from "./usePaymentTransactionLogs";

interface PaymentTransactionLogsPanelProps {
  sales: SaleTransaction[];
  logs: PaymentTransactionLogsState;
  setSelectedSale: (sale: SaleTransaction) => void;
  setIsInvoiceModalOpen: (open: boolean) => void;
  setIsPaymentHistoryModalOpen: (open: boolean) => void;
}

/** "Payment History & Transaction Logs" panel shown under the Sales Invoice table. */
export const PaymentTransactionLogsPanel: React.FC<
  PaymentTransactionLogsPanelProps
> = ({
  sales,
  logs,
  setSelectedSale,
  setIsInvoiceModalOpen,
  setIsPaymentHistoryModalOpen,
}) => {
  const {
    allPaymentLogs,
    filteredPaymentLogs,
    paginatedPaymentLogs,
    paymentLogSearch,
    setPaymentLogSearch,
    paymentLogMethodFilter,
    setPaymentLogMethodFilter,
    paymentLogPage,
    setPaymentLogPage,
    paymentLogPageSize,
    setPaymentLogPageSize,
  } = logs;

  const [pendingSearch, setPendingSearch] = useState(paymentLogSearch);
  const [pendingMethod, setPendingMethod] = useState(paymentLogMethodFilter);

  useEffect(() => {
    setPendingSearch(paymentLogSearch);
  }, [paymentLogSearch]);

  useEffect(() => {
    setPendingMethod(paymentLogMethodFilter);
  }, [paymentLogMethodFilter]);

  const handleApplyFilters = () => {
    setPaymentLogSearch(pendingSearch.trim());
    setPaymentLogMethodFilter(pendingMethod);
    setPaymentLogPage(1);
  };

  const handleResetFilters = () => {
    setPendingSearch("");
    setPendingMethod("All");
    setPaymentLogSearch("");
    setPaymentLogMethodFilter("All");
    setPaymentLogPage(1);
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden p-5 sm:p-6 space-y-5 font-sans">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-purple-50 text-[#33077C] border border-purple-200 flex items-center justify-center font-bold shrink-0 shadow-2xs">
            <History className="w-5 h-5 stroke-[2.2]" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight">
                Payment History &amp; Transaction Logs
              </h3>
              <span className="px-2.5 py-0.5 rounded-full bg-purple-50 text-[#33077C] text-xs font-bold border border-purple-200">
                {allPaymentLogs.length} Total Logs
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-500 font-medium mt-0.5">
              Comprehensive settlement records, split payment traces, and
              transaction audit trails across all sales.
            </p>
          </div>
        </div>
      </div>

      {/* Quick Summary Badges */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="p-4 bg-purple-50/60 border border-purple-100 rounded-2xl">
          <span className="text-xs font-bold uppercase tracking-wider text-purple-700">
            Total Collected Logged
          </span>
          <div className="text-lg sm:text-xl font-extrabold text-[#33077C] mt-1">
            ₹
            {allPaymentLogs
              .reduce((acc, l) => acc + (Number(l.amount) || 0), 0)
              .toLocaleString("en-IN", { minimumFractionDigits: 2 })}
          </div>
        </div>
        <div className="p-4 bg-emerald-50/60 border border-emerald-100 rounded-2xl">
          <span className="text-xs font-bold uppercase tracking-wider text-emerald-700">
            Total Payment Entries
          </span>
          <div className="text-lg sm:text-xl font-extrabold text-emerald-700 mt-1">
            {allPaymentLogs.length} Receipts
          </div>
        </div>
        <div className="p-4 bg-indigo-50/60 border border-indigo-100 rounded-2xl">
          <span className="text-xs font-bold uppercase tracking-wider text-indigo-700">
            Active Sales Orders
          </span>
          <div className="text-lg sm:text-xl font-extrabold text-indigo-700 mt-1">
            {sales.length} Invoices
          </div>
        </div>
        <div className="p-4 bg-amber-50/60 border border-amber-100 rounded-2xl">
          <span className="text-xs font-bold uppercase tracking-wider text-amber-700">
            Pending Payments Total
          </span>
          <div className="text-lg sm:text-xl font-extrabold text-amber-600 mt-1">
            ₹
            {sales
              .reduce((acc, s) => acc + (s.balance || 0), 0)
              .toLocaleString("en-IN", { minimumFractionDigits: 2 })}
          </div>
        </div>
      </div>

      {/* Standard Search Bar & Method Filter */}
      <SearchBar
        placeholder="Search by Txn ID, Invoice #, or Customer name..."
        value={pendingSearch}
        onChange={setPendingSearch}
        onSubmit={handleApplyFilters}
        onReset={handleResetFilters}
        filterSlot={
          <div className="flex items-center gap-2.5 flex-wrap">
            <FilterDropdown
              placeholder="All Methods"
              value={pendingMethod}
              options={[
                { label: "Methods : All", value: "All" },
                { label: "Bank Transfer", value: "Bank Transfer", dotColor: "#3b82f6" },
                { label: "Cash", value: "Cash", dotColor: "#10b981" },
                { label: "UPI", value: "UPI", dotColor: "#7c3aed" },
                { label: "Card", value: "Card", dotColor: "#6366f1" },
                { label: "Cheque", value: "Cheque", dotColor: "#f59e0b" },
                { label: "Credit", value: "Credit", dotColor: "#ec4899" },
                { label: "Other", value: "Other", dotColor: "#64748b" },
              ]}
              onChange={setPendingMethod}
            />
          </div>
        }
        rightSlot={
          <div className="flex items-center gap-2 pr-1">
            <span className="text-xs font-semibold text-slate-500">
              Showing Logs :{" "}
              <span className="text-[#33077C] font-bold">
                {filteredPaymentLogs.length}
              </span>
            </span>
          </div>
        }
      />

      {/* Table of Payment Logs */}
      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
        <table className="w-full text-left border-collapse border border-slate-200 text-sm">
          <CommonTableHead
            columns={[
              { label: "#", align: "center", width: "55px", hideIcon: true },
              { label: "INVOICE #", align: "left", minWidth: "130px" },
              {
                label: "CUSTOMER NAME",
                align: "left",
                minWidth: "160px",
              },
              { label: "DATE", align: "left", minWidth: "115px" },
              {
                label: "PAYMENT METHOD",
                align: "center",
                minWidth: "145px",
              },
              {
                label: "REFERENCE / TXN ID",
                align: "left",
                minWidth: "155px",
              },
              { label: "AMOUNT PAID", align: "right", minWidth: "130px" },
              { label: "STATUS", align: "center", minWidth: "110px" },
              { label: "ACTIONS", align: "center", minWidth: "85px" },
            ]}
          />
          <tbody className="divide-y divide-slate-100 text-slate-700">
            {paginatedPaymentLogs.length === 0 ? (
              <tr>
                <td
                  colSpan={9}
                  className="py-12 text-center text-slate-400 border border-slate-200"
                >
                  <Receipt className="w-8 h-8 mx-auto text-slate-300 mb-2" />
                  <p className="font-semibold text-slate-600 text-sm">
                    No payment transaction logs found
                  </p>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Try adjusting your search query or method filter.
                  </p>
                </td>
              </tr>
            ) : (
              paginatedPaymentLogs.map((log, idx) => {
                const globalIdx =
                  (paymentLogPage - 1) * paymentLogPageSize + idx + 1;
                return (
                  <tr
                    key={log.id}
                    className="hover:bg-purple-50/30 transition-colors"
                  >
                    <td className="py-3.5 px-3 text-center text-slate-500 font-semibold border border-slate-200 align-middle">
                      {globalIdx}
                    </td>
                    <td className="py-3.5 px-4 font-bold text-[#33077C] border border-slate-200 whitespace-nowrap align-middle">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedSale(log.sale);
                          setIsInvoiceModalOpen(true);
                        }}
                        className="hover:underline cursor-pointer"
                      >
                        {log.invoiceNo}
                      </button>
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-slate-900 border border-slate-200 align-middle">
                      {log.customerName}
                    </td>
                    <td className="py-3.5 px-4 text-slate-600 font-medium border border-slate-200 whitespace-nowrap align-middle">
                      {formatDate(log.date)}
                    </td>
                    <td className="py-3.5 px-4 text-center border border-slate-200 whitespace-nowrap align-middle">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-lg text-xs font-bold border ${
                          log.method === "UPI"
                            ? "bg-purple-50 text-purple-700 border-purple-200"
                            : log.method === "Bank Transfer"
                              ? "bg-blue-50 text-blue-700 border-blue-200"
                              : log.method === "Cash"
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                : log.method === "Card"
                                  ? "bg-indigo-50 text-indigo-700 border-indigo-200"
                                  : log.method === "Cheque"
                                    ? "bg-amber-50 text-amber-700 border-amber-200"
                                    : "bg-slate-100 text-slate-700 border-slate-200"
                        }`}
                      >
                        {log.method}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-slate-600 border border-slate-200 align-middle">
                      {log.referenceNo || (
                        <span className="text-slate-300">—</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right font-bold text-emerald-600 border border-slate-200 whitespace-nowrap align-middle">
                      ₹
                      {Number(log.amount).toLocaleString("en-IN", {
                        minimumFractionDigits: 2,
                      })}
                    </td>
                    <td className="py-3.5 px-4 text-center border border-slate-200 whitespace-nowrap align-middle">
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold">
                        <CheckCircle2 className="w-3 h-3" />
                        <span>Settled</span>
                      </span>
                    </td>
                    <td className="py-3.5 px-3 text-center border border-slate-200 whitespace-nowrap align-middle">
                      <div className="inline-flex items-center justify-center">
                        <SaleActionDropdown
                          items={[
                            {
                              label: "View Invoice",
                              variant: "view",
                              onClick: () => {
                                setSelectedSale(log.sale);
                                setIsInvoiceModalOpen(true);
                              },
                            },
                            {
                              label: "View Payment History",
                              icon: (
                                <History
                                  style={{ width: "13px", height: "13px" }}
                                  className="text-white stroke-[2.2]"
                                />
                              ),
                              badgeBg: "bg-purple-600",
                              onClick: () => {
                                setSelectedSale(log.sale);
                                setIsPaymentHistoryModalOpen(true);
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

      {/* Bottom Pagination for Logs */}
      {filteredPaymentLogs.length > 0 && (
        <Pagination
          total={filteredPaymentLogs.length}
          currentPage={paymentLogPage}
          pageSize={paymentLogPageSize}
          pageSizeOptions={[5, 10, 20, 50]}
          onPageChange={(p) => setPaymentLogPage(p)}
          onPageSizeChange={(newSize) => {
            setPaymentLogPageSize(newSize);
            setPaymentLogPage(1);
          }}
        />
      )}
    </div>
  );
};
