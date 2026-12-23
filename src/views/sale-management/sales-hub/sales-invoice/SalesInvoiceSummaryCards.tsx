import React from "react";
import {
  IndianRupee,
  TrendingUp,
  Clock,
  CheckCircle2,
  XCircle,
} from "lucide-react";

export interface SalesInvoiceCardSummary {
  totalCount: number;
  totalSalesAmount: number;
  todayAmount: number;
  todayCount: number;
  pendingPaymentsAmount: number;
  completedCount: number;
  cancelledCount: number;
}

interface SalesInvoiceSummaryCardsProps {
  cardSummary: SalesInvoiceCardSummary;
}

/** KPI cards on top of the Sales Invoice list (totals come from the API summary). */
export const SalesInvoiceSummaryCards: React.FC<
  SalesInvoiceSummaryCardsProps
> = ({ cardSummary }) => {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 xl:gap-4">
      {/* Total Sales */}
      <div className="bg-white rounded-xl border border-slate-200 p-3.5 xl:p-4.5 shadow-xs hover:border-slate-300 transition-all flex flex-col justify-between min-w-0">
        <div className="flex items-start justify-between gap-2">
          <span className="text-[11px] xl:text-xs font-semibold uppercase tracking-wider text-slate-500 leading-snug">
            Total Sales
          </span>
          <div className="w-7 h-7 xl:w-8 xl:h-8 rounded-lg bg-purple-50 text-primary-text flex items-center justify-center shrink-0">
            <IndianRupee className="w-4 h-4" />
          </div>
        </div>
        <div className="mt-2.5 xl:mt-3 min-w-0">
          <div className="text-base lg:text-[15px] xl:text-lg 2xl:text-xl font-bold text-slate-900 tabular-nums truncate">
            ₹
            {cardSummary.totalSalesAmount.toLocaleString("en-IN", {
              minimumFractionDigits: 2,
            })}
          </div>
          <div className="text-[11px] xl:text-xs text-slate-500 mt-0.5 truncate">
            {cardSummary.totalCount} total orders
          </div>
        </div>
      </div>

      {/* Today's Sales */}
      <div className="bg-white rounded-xl border border-slate-200 p-3.5 xl:p-4.5 shadow-xs hover:border-slate-300 transition-all flex flex-col justify-between min-w-0">
        <div className="flex items-start justify-between gap-2">
          <span className="text-[11px] xl:text-xs font-semibold uppercase tracking-wider text-slate-500 leading-snug">
            Today's Sales
          </span>
          <div className="w-7 h-7 xl:w-8 xl:h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <TrendingUp className="w-4 h-4" />
          </div>
        </div>
        <div className="mt-2.5 xl:mt-3 min-w-0">
          <div className="text-base lg:text-[15px] xl:text-lg 2xl:text-xl font-bold text-slate-900 tabular-nums truncate">
            ₹
            {cardSummary.todayAmount.toLocaleString("en-IN", {
              minimumFractionDigits: 2,
            })}
          </div>
          <div className="text-[11px] xl:text-xs text-emerald-600 font-medium mt-0.5 truncate">
            {cardSummary.todayCount} generated today
          </div>
        </div>
      </div>

      {/* Pending Payments */}
      <div className="bg-white rounded-xl border border-slate-200 p-3.5 xl:p-4.5 shadow-xs hover:border-slate-300 transition-all flex flex-col justify-between min-w-0">
        <div className="flex items-start justify-between gap-2">
          <span className="text-[11px] xl:text-xs font-semibold uppercase tracking-wider text-slate-500 leading-snug">
            Pending Payments
          </span>
          <div className="w-7 h-7 xl:w-8 xl:h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
            <Clock className="w-4 h-4" />
          </div>
        </div>
        <div className="mt-2.5 xl:mt-3 min-w-0">
          <div className="text-base lg:text-[15px] xl:text-lg 2xl:text-xl font-bold text-amber-600 tabular-nums truncate">
            ₹
            {cardSummary.pendingPaymentsAmount.toLocaleString("en-IN", {
              minimumFractionDigits: 2,
            })}
          </div>
          <div className="text-[11px] xl:text-xs text-slate-500 mt-0.5 truncate">
            Outstanding balance
          </div>
        </div>
      </div>

      {/* Completed Sales */}
      <div className="bg-white rounded-xl border border-slate-200 p-3.5 xl:p-4.5 shadow-xs hover:border-slate-300 transition-all flex flex-col justify-between min-w-0">
        <div className="flex items-start justify-between gap-2">
          <span className="text-[11px] xl:text-xs font-semibold uppercase tracking-wider text-slate-500 leading-snug">
            Completed
          </span>
          <div className="w-7 h-7 xl:w-8 xl:h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-4 h-4" />
          </div>
        </div>
        <div className="mt-2.5 xl:mt-3 min-w-0">
          <div className="text-base lg:text-[15px] xl:text-lg 2xl:text-xl font-bold text-slate-900 tabular-nums truncate">
            {cardSummary.completedCount}
          </div>
          <div className="text-[11px] xl:text-xs text-slate-500 mt-0.5 truncate">
            Delivered & finalized
          </div>
        </div>
      </div>

      {/* Cancelled Sales */}
      <div className="bg-white rounded-xl border border-slate-200 p-3.5 xl:p-4.5 shadow-xs hover:border-slate-300 transition-all flex flex-col justify-between min-w-0">
        <div className="flex items-start justify-between gap-2">
          <span className="text-[11px] xl:text-xs font-semibold uppercase tracking-wider text-slate-500 leading-snug">
            Cancelled
          </span>
          <div className="w-7 h-7 xl:w-8 xl:h-8 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
            <XCircle className="w-4 h-4" />
          </div>
        </div>
        <div className="mt-2.5 xl:mt-3 min-w-0">
          <div className="text-base lg:text-[15px] xl:text-lg 2xl:text-xl font-bold text-slate-900 tabular-nums truncate">
            {cardSummary.cancelledCount}
          </div>
          <div className="text-[11px] xl:text-xs text-slate-500 mt-0.5 truncate">
            Voided transactions
          </div>
        </div>
      </div>
    </div>
  );
};
