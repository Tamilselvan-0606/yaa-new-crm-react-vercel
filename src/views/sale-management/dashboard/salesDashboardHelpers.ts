import type {
  SalesDashboardCollectionBucket,
  SalesDashboardCollectionStatusData,
  SalesDashboardSalesVsPurchaseData,
  SalesDashboardSalesVsPurchaseRow,
} from '../../../api';

export type ChartRange = '6M' | '1Y' | 'All';

export interface MonthlyTrendPoint {
  month: string;
  Sales: number;
  Purchases: number;
  Profit: number;
}

export interface CollectionStatusSummary {
  paid: number;
  partial: number;
  unpaid: number;
  collectedPercent: number | null;
  outstandingAmount: number | null;
}

export const nonNeg = (val: unknown): number => {
  const num = Number(val ?? 0);
  return Number.isFinite(num) && num > 0 ? num : 0;
};

export const chartRangeToMonths = (range: ChartRange): string => {
  if (range === '6M') return '6';
  if (range === '1Y') return '12';
  return 'all';
};

const formatTrendMonthLabel = (row: SalesDashboardSalesVsPurchaseRow): string => {
  const explicit = row.label || row.monthLabel || row.name;
  if (explicit && String(explicit).trim()) return String(explicit).trim();

  const raw = String(row.month || row.period || row.date || '').trim();
  const ymMatch = raw.match(/^(\d{4})-(\d{2})$/);
  if (ymMatch) {
    const year = Number(ymMatch[1]);
    const monthIndex = Number(ymMatch[2]) - 1;
    if (monthIndex >= 0 && monthIndex <= 11) {
      return new Date(year, monthIndex, 1).toLocaleString('en-US', { month: 'short' });
    }
  }
  return raw;
};

export const mapSalesVsPurchaseTrend = (
  raw?: SalesDashboardSalesVsPurchaseData | null,
): MonthlyTrendPoint[] => {
  if (!raw) return [];
  const candidates: unknown[] = Array.isArray(raw)
    ? [raw]
    : [
        raw.trend,
        raw.monthlyTrend,
        raw.series,
        raw.points,
        raw.items,
        raw.rows,
        raw.data,
        raw.months,
      ];
  const rows = candidates.find((c): c is SalesDashboardSalesVsPurchaseRow[] => Array.isArray(c)) ?? [];

  return rows.map((row) => ({
    month: formatTrendMonthLabel(row),
    Sales: nonNeg(row.sales ?? row.Sales ?? row.totalSales ?? row.salesAmount),
    Purchases: nonNeg(
      row.purchases ??
        row.Purchases ??
        row.totalPurchases ??
        row.purchaseAmount ??
        row.purchasesAndExpenses,
    ),
    Profit: nonNeg(row.profit ?? row.Profit ?? row.grossProfit ?? row.netProfit),
  }));
};

const readBucketCount = (val?: number | SalesDashboardCollectionBucket | null): number | undefined => {
  if (typeof val === 'number' && Number.isFinite(val)) return Math.max(0, val);
  if (val && typeof val === 'object') {
    const raw = val.count ?? val.invoices;
    if (typeof raw === 'number' && Number.isFinite(raw)) return Math.max(0, raw);
  }
  return undefined;
};

export const mapCollectionStatusCounts = (
  raw?: SalesDashboardCollectionStatusData | null,
): CollectionStatusSummary => {
  if (!raw) {
    return { paid: 0, partial: 0, unpaid: 0, collectedPercent: null, outstandingAmount: null };
  }

  let paid =
    readBucketCount(raw.paid) ??
    raw.paidCount ??
    readBucketCount(raw.fullyPaid) ??
    raw.fullyPaidCount ??
    raw.counts?.paid ??
    raw.counts?.fullyPaid;

  let partial =
    readBucketCount(raw.partial) ??
    raw.partialCount ??
    readBucketCount(raw.partiallyPaid) ??
    raw.partiallyPaidCount ??
    raw.counts?.partial ??
    raw.counts?.partiallyPaid;

  let unpaid =
    readBucketCount(raw.unpaid) ??
    raw.unpaidCount ??
    raw.unpaidDueCount ??
    readBucketCount(raw.due) ??
    raw.dueCount ??
    raw.counts?.unpaid ??
    raw.counts?.due;

  const pendingExtra =
    readBucketCount(raw.pending) ?? raw.pendingCount ?? raw.counts?.pending ?? 0;

  if (Array.isArray(raw.segments)) {
    for (const seg of raw.segments) {
      const key = String(seg.key || seg.label || '').toLowerCase();
      const count = nonNeg(seg.invoices ?? seg.count ?? seg.value);
      if (key === 'paid' || key.includes('fully paid')) {
        if (paid === undefined) paid = count;
      } else if (key === 'partial' || key.includes('partial')) {
        if (partial === undefined) partial = count;
      } else if (
        key === 'unpaid' ||
        key.includes('unpaid') ||
        key.includes('due') ||
        key.includes('pending')
      ) {
        unpaid = (unpaid ?? 0) + count;
      }
    }
  }

  if (Array.isArray(raw.breakdown)) {
    for (const entry of raw.breakdown) {
      const key = String(entry.status || entry.name || entry.label || '').toLowerCase();
      const count = nonNeg(entry.count ?? entry.value);
      if (key.includes('partial')) {
        if (partial === undefined) partial = count;
      } else if (key.includes('unpaid') || key.includes('due') || key.includes('pending') || key.includes('overdue')) {
        unpaid = (unpaid ?? 0) + count;
      } else if (key.includes('paid')) {
        if (paid === undefined) paid = count;
      }
    }
  }

  const resolvedPaid = nonNeg(paid);
  const resolvedPartial = nonNeg(partial);
  const resolvedUnpaid = nonNeg((unpaid ?? 0) + (unpaid === undefined ? pendingExtra : 0));

  const rawPercent = raw.collectedPercent ?? raw.collectionRate;
  const collectedPercent =
    typeof rawPercent === 'number' && Number.isFinite(rawPercent) ? nonNeg(Math.round(rawPercent)) : null;

  const outstandingAmount =
    typeof raw.outstandingAmount === 'number' && Number.isFinite(raw.outstandingAmount)
      ? nonNeg(raw.outstandingAmount)
      : null;

  return {
    paid: resolvedPaid,
    partial: resolvedPartial,
    unpaid: resolvedUnpaid,
    collectedPercent,
    outstandingAmount,
  };
};
