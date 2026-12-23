import React, { useState, useMemo, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, type Variants } from 'motion/react';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Calculator,
  Calendar,
  FilePlus2,
  Layers,
  Loader2,
  Package,
  PieChart as PieIcon,
  Plus,
  ShoppingCart,
  TrendingUp,
  Wallet,
  Zap,
} from 'lucide-react';
import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Area,
  PieChart,
  Pie,
  Sector,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  type PieSectorShapeProps,
} from 'recharts';
import { useAuth } from '../../../context/AuthContext';
import {
  useGetSalesDashboardQuery,
  getStoredOrganizationId,
} from '../../../api';
import { evictApiCache } from '../../../api/queryCache';
import { AddTransactionModal } from '../utils/AddTransactionModal';
import { CalculatorModal } from '../utils/CalculatorModal';
import { AddItemModal } from '../inventory/AddItemModal';
import { PipelineLines, Pill, Segmented, formatCurrency } from '../../../ui/ui';
import {
  type ChartRange,
  type MonthlyTrendPoint,
  chartRangeToMonths,
  mapCollectionStatusCounts,
  mapSalesVsPurchaseTrend,
  nonNeg,
} from './salesDashboardHelpers';

const CHART_RANGE_LABELS: Record<ChartRange, string> = {
  '6M': '6 Months',
  '1Y': '1 Year',
  All: 'All Time',
};

const getTimeGreeting = (): string => {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
};

const formatCompactRupees = (val: number): string => {
  const safeVal = nonNeg(val);
  if (safeVal >= 100000) {
    const l = safeVal / 100000;
    return `₹${Number.isInteger(l) ? l : l.toFixed(1)}L`;
  }
  if (safeVal >= 1000) {
    const k = safeVal / 1000;
    return `₹${Number.isInteger(k) ? k : k.toFixed(0)}k`;
  }
  return `₹${Math.round(safeVal)}`;
};

const dashboardEase = [0.22, 1, 0.36, 1] as const;

// Dashboards stay still (WEB_DESIGN_SYSTEM.md §13): no entrance animations, no counting numbers.
const STILL: Variants = { hidden: {}, visible: {} };
const dashboardContainerVariants = STILL;
const cardStaggerRowVariants = STILL;
const fadeUpCardVariants = STILL;
const listItemVariants = STILL;

/** Shows the value as is. Dashboards do not count numbers up. */
const useAnimatedNumber = (target: number, _durationMs = 0): number => nonNeg(target);

export const SaleManagementDashboardView: React.FC = () => {
  const navigate = useNavigate();
  const { currentUser } = useAuth();

  const [chartRange, setChartRange] = useState<ChartRange>('6M');
  const [activeCollectionIndex, setActiveCollectionIndex] = useState<number | null>(null);
  const [visibleSeries, setVisibleSeries] = useState({
    Sales: true,
    Purchases: true,
    Profit: true,
  });
  const [isAddItemOpen, setIsAddItemOpen] = useState(false);
  const [isAddTxnOpen, setIsAddTxnOpen] = useState(false);
  const [isCalcOpen, setIsCalcOpen] = useState(false);

  // Branch filter state synced with Header
  const [activeSubOrgId, setActiveSubOrgId] = useState<string | undefined>(() => {
    return (
      localStorage.getItem('active_sub_organization_id_sales') ||
      localStorage.getItem('active_sub_organization_id') ||
      undefined
    );
  });
  const [activeBranchId, setActiveBranchId] = useState<string | undefined>(() => {
    return (
      localStorage.getItem('active_branch_id_sales') ||
      localStorage.getItem('active_branch_id') ||
      undefined
    );
  });

  useEffect(() => {
    const syncOrgFilters = () => {
      setActiveSubOrgId(
        localStorage.getItem('active_sub_organization_id_sales') ||
          localStorage.getItem('active_sub_organization_id') ||
          undefined,
      );
      setActiveBranchId(
        localStorage.getItem('active_branch_id_sales') ||
          localStorage.getItem('active_branch_id') ||
          undefined,
      );
    };
    window.addEventListener('crm:org-filter-changed', syncOrgFilters);
    window.addEventListener('storage', syncOrgFilters);
    return () => {
      window.removeEventListener('crm:org-filter-changed', syncOrgFilters);
      window.removeEventListener('storage', syncOrgFilters);
    };
  }, []);

  const activeOrgId = currentUser?.organizationId || getStoredOrganizationId();
  const dashboardQueryParams = useMemo(
    () => ({
      period: 'this_month',
      months: chartRangeToMonths(chartRange),
      limit: 5,
      recentLimit: 10,
      organization_id: activeOrgId || undefined,
      sub_organization_id: activeSubOrgId,
      branch_id: activeBranchId,
    }),
    [activeBranchId, activeOrgId, activeSubOrgId, chartRange],
  );

  // Cached via RTK Query Dashboard tags and automatically refreshed when mutations invalidate Dashboard
  const {
    data: dashboardResponse,
    isFetching: isLoadingChart,
    refetch: refetchDashboard,
  } = useGetSalesDashboardQuery(dashboardQueryParams);

  const dashboardData = dashboardResponse?.data ?? null;
  const monthlyTrend = useMemo(
    () => mapSalesVsPurchaseTrend(dashboardData?.salesVsPurchase),
    [dashboardData?.salesVsPurchase],
  );
  const collectionSummary = useMemo(
    () => mapCollectionStatusCounts(dashboardData?.collectionStatus),
    [dashboardData?.collectionStatus],
  );
  const paymentStatusCounts = useMemo(
    () => ({
      paid: collectionSummary.paid,
      partial: collectionSummary.partial,
      unpaid: collectionSummary.unpaid,
    }),
    [collectionSummary.paid, collectionSummary.partial, collectionSummary.unpaid],
  );
  const collectionRateOverride = collectionSummary.collectedPercent;
  const collectionOutstanding = collectionSummary.outstandingAmount;

  // Replay coin blast + refresh dashboard data when refreshing via sidebar or browser page restore
  useEffect(() => {
    const handleSidebarRefresh = (event: Event) => {
      const detail = (event as CustomEvent<{ path?: string; id?: string }>).detail;
      const path = detail?.path || '';
      if (
        path === '/' ||
        path === '/sale-management' ||
        path === '/sale-management/dashboard' ||
        detail?.id === 'dashboard'
      ) {
        evictApiCache(['Dashboard']);
        void refetchDashboard();
      }
    };

    const handlePageShow = (_event: PageTransitionEvent) => {};

    window.addEventListener('crm:sidebar-navigate', handleSidebarRefresh);
    window.addEventListener('pageshow', handlePageShow);
    return () => {
      window.removeEventListener('crm:sidebar-navigate', handleSidebarRefresh);
      window.removeEventListener('pageshow', handlePageShow);
    };
  }, [refetchDashboard]);

  // KPI derived values from unified dashboard response
  const kpis = dashboardData?.kpis;
  const modulesData = dashboardData?.modules ?? null;
  const reportSummary = dashboardData?.reportSummary ?? null;
  const lowStockData = dashboardData?.lowStock ?? null;
  const topProductsData = dashboardData?.topProducts ?? null;

  const youllGet = nonNeg(
    kpis?.pendingCollections?.amount ?? reportSummary?.outstandingAmount ?? collectionOutstanding,
  );
  const youllGive = nonNeg(kpis?.purchaseAndExpenses?.dueAmount ?? reportSummary?.purchaseDue);
  const expensesAmount = nonNeg(
    kpis?.purchaseAndExpenses?.amount ??
      modulesData?.purchase?.totalSpend ??
      modulesData?.purchase?.paymentOutSettled,
  );
  const grossMarginPercent = nonNeg(
    kpis?.pendingCollections?.grossMarginPercent ??
      modulesData?.saleReport?.grossMarginPercent ??
      reportSummary?.grossMarginPercent,
  );
  const currentMonthSales = nonNeg(
    kpis?.salesRevenue?.amount ??
      kpis?.salesGrowth?.current ??
      modulesData?.saleReport?.netSales ??
      reportSummary?.totalSales,
  );
  const hasGrowthComparison =
    (kpis?.salesGrowth?.percent !== null && kpis?.salesGrowth?.percent !== undefined) ||
    nonNeg(kpis?.salesGrowth?.previous) > 0;
  const salesGrowthPercent = useMemo(() => {
    if (kpis?.salesGrowth?.percent !== null && kpis?.salesGrowth?.percent !== undefined) {
      return nonNeg(Math.round(kpis.salesGrowth.percent));
    }
    const prevSales = nonNeg(kpis?.salesGrowth?.previous);
    if (prevSales > 0) {
      return Math.max(0, Math.round(((currentMonthSales - prevSales) / prevSales) * 100));
    }
    return Math.round(grossMarginPercent);
  }, [currentMonthSales, grossMarginPercent, kpis]);

  // Collection status calculations
  const totalInvoicesCount =
    paymentStatusCounts.paid + paymentStatusCounts.partial + paymentStatusCounts.unpaid;
  const collectedPercent =
    collectionRateOverride !== null
      ? collectionRateOverride
      : totalInvoicesCount > 0
        ? nonNeg(
            Math.round(
              ((paymentStatusCounts.paid + paymentStatusCounts.partial * 0.5) / totalInvoicesCount) *
                100,
            ),
          )
        : 0;

  const collectionDonutData = useMemo(() => {
    if (totalInvoicesCount === 0) {
      return [{ name: 'No Data', value: 1, color: 'var(--surface-muted)' }];
    }
    return [
      { name: 'Fully Paid', value: paymentStatusCounts.paid, color: 'var(--success)' },
      { name: 'Partial', value: paymentStatusCounts.partial, color: 'var(--orange)' },
      { name: 'Unpaid / Due', value: paymentStatusCounts.unpaid, color: 'var(--danger)' },
    ];
  }, [paymentStatusCounts, totalInvoicesCount]);

  const animatedYoullGet = useAnimatedNumber(youllGet, 750);
  const animatedYoullGive = useAnimatedNumber(youllGive, 750);
  const animatedExpenses = useAnimatedNumber(expensesAmount, 750);
  const animatedSalesGrowth = useAnimatedNumber(salesGrowthPercent, 750);
  const animatedCollectedPercent = useAnimatedNumber(collectedPercent, 850);
  const activeCollectionSlice =
    totalInvoicesCount > 0 && activeCollectionIndex !== null
      ? collectionDonutData[activeCollectionIndex] ?? null
      : null;
  const centerCollectionPercent = activeCollectionSlice
    ? nonNeg(Math.round((activeCollectionSlice.value / totalInvoicesCount) * 100))
    : animatedCollectedPercent;
  const centerCollectionLabel = activeCollectionSlice ? activeCollectionSlice.name : 'Collected';

  const lowStockItems = Array.isArray(lowStockData?.items) ? lowStockData!.items : [];
  const totalLowStock = nonNeg(lowStockData?.totalLowStock ?? lowStockItems.length);
  const topProductItems = Array.isArray(topProductsData?.items) ? topProductsData!.items : [];
  const topProductsTotalRevenue = nonNeg(topProductsData?.totalRevenue);

  const userName =
    currentUser?.name ||
    (currentUser as any)?.firstName ||
    currentUser?.email?.split('@')[0] ||
    'User';

  return (
    <>
      <motion.div
        variants={dashboardContainerVariants}
        initial="hidden"
        animate="visible"
        className="w-full max-w-full overflow-x-hidden space-y-4 sm:space-y-5 pb-6 fit:grid fit:grid-cols-12 fit:grid-rows-[auto_minmax(0,1.15fr)_minmax(0,1fr)] fit:gap-4 fit:space-y-0 fit:pb-0 fit:h-[calc(100dvh-68px-48px)]"
      >
      {/* 1. INK HERO: greeting, the one big number, and the four money tiles */}
      <section className="on-ink relative overflow-hidden rounded-md bg-ink text-white fit:col-span-12" aria-label="Sales summary">
        <PipelineLines />
        <div className="relative p-5 sm:p-6 lg:p-7 fit:p-5 fit:flex fit:items-end fit:gap-6">
          <div className="flex flex-wrap items-start justify-between gap-4 fit:shrink-0 fit:flex-nowrap fit:gap-6 fit:self-stretch">
            <div className="min-w-0">
              <p className="text-[13px] leading-[18px] text-text-on-dark">
                {getTimeGreeting()}, <span className="font-bold text-white">{userName}</span>
              </p>
              <p className="mt-4 fit:mt-2 text-[13px] font-semibold text-text-on-dark">
                Net sales · {new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
              </p>
              <p className="mt-1 text-[34px] sm:text-[46px] fit:text-[40px] leading-[1.1] font-extrabold tracking-[-2.2px] tabular-nums break-all">
                {formatCurrency(currentMonthSales)}
              </p>
              <span className="mt-2 inline-flex items-center gap-1 rounded-sm bg-white/12 px-2 py-1 text-[12px] font-bold text-white">
                <ArrowUpRight className="w-3.5 h-3.5 text-highlight" aria-hidden />
                {salesGrowthPercent}% {hasGrowthComparison ? 'vs last month' : 'gross margin'}
              </span>
              <button
                type="button"
                onClick={() => navigate('/sale-management/reports')}
                className="hidden fit:inline-flex ml-3 items-center gap-1 text-[13px] font-bold text-highlight hover:underline cursor-pointer"
              >
                View reports
                <ArrowRight className="w-3.5 h-3.5" aria-hidden />
              </button>
            </div>
            <button
              type="button"
              onClick={() => navigate('/sale-management/reports')}
              className="btn btn--sm bg-highlight text-on-highlight fit:hidden"
            >
              View reports
              <ArrowRight className="w-4 h-4" aria-hidden />
            </button>
          </div>

          <div className="mt-6 grid grid-cols-2 xl:grid-cols-4 gap-2.5 fit:mt-0 fit:flex-1 fit:min-w-0 fit:grid-cols-4">
            {[
              {
                label: "You'll get",
                value: formatCurrency(youllGet),
                note: `${modulesData?.salesHub?.activeCustomers ?? kpis?.pendingCollections?.customers ?? 0} active accounts`,
                icon: ShoppingCart,
                to: '/sale-management/sales/collections',
              },
              {
                label: "You'll give",
                value: formatCurrency(youllGive),
                note: `${modulesData?.purchase?.suppliers ?? kpis?.purchaseAndExpenses?.vendors ?? 0} suppliers`,
                icon: Wallet,
                to: '/sale-management/purchase/payment-out',
              },
              {
                label: 'Expenses',
                value: formatCurrency(expensesAmount),
                note: `${kpis?.purchaseAndExpenses?.settledBills ?? modulesData?.purchase?.paymentsOut ?? 0} bills settled`,
                icon: BarChart3,
                to: '/sale-management/purchase/expense',
              },
              {
                label: 'Sales growth',
                value: `${salesGrowthPercent}%`,
                note: hasGrowthComparison ? 'vs last month' : 'gross margin',
                icon: TrendingUp,
                to: '/sale-management/reports',
              },
            ].map(({ label, value, note, icon: Icon, to }) => (
              <button
                key={label}
                type="button"
                onClick={() => navigate(to)}
                className="min-w-0 text-left rounded-sm bg-ink-raised hover:bg-white/10 p-3 sm:p-3.5 transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2 text-[12.5px] font-medium text-text-on-dark">
                  <Icon className="w-4 h-4 text-accent-on-dark shrink-0" aria-hidden />
                  <span className="truncate">{label}</span>
                </span>
                <span className="mt-1 block text-[17px] sm:text-[20px] leading-[26px] font-extrabold tracking-[-0.7px] tabular-nums truncate">
                  {value}
                </span>
                <span className="block text-[12px] text-text-on-dark truncate">{note}</span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* 3. ROW 3: QUICK ACTIONS, INVENTORY STOCK HEALTH, TOP REVENUE DRIVERS */}
      <motion.div
        variants={cardStaggerRowVariants}
        className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 fit:contents"
      >
        {/* Card 1: Quick access. The first tile is amber, the rest are ink. */}
        <motion.div
          variants={fadeUpCardVariants}
          className="md:col-span-2 xl:col-span-1 min-w-0 panel flex flex-col fit:col-span-3 fit:row-start-3 fit:min-h-0 fit:overflow-hidden"
        >
          <div className="panel__head">
            <h3 className="t-section">Quick access</h3>
            <button
              type="button"
              onClick={() => navigate('/sale-management/sales/sale')}
              className="link inline-flex items-center gap-1 cursor-pointer"
            >
              See all
              <ArrowRight className="w-3.5 h-3.5" aria-hidden />
            </button>
          </div>

          <div className="grid grid-cols-4 gap-x-1 gap-y-4 mt-1 fit:grid-cols-2 fit:gap-y-3 fit:flex-1 fit:content-center">
            {[
              { label: 'New sale', icon: Plus, onClick: () => navigate('/sale-management/sales/sale?createSale=true') },
              { label: 'Add item', icon: Package, onClick: () => setIsAddItemOpen(true) },
              { label: 'Add transaction', icon: FilePlus2, onClick: () => setIsAddTxnOpen(true) },
              { label: 'Calculator', icon: Calculator, onClick: () => setIsCalcOpen(true) },
            ].map(({ label, icon: Icon, onClick }, i) => (
              <button
                key={label}
                type="button"
                onClick={onClick}
                className="group grid justify-items-center gap-[7px] text-[12px] leading-4 font-semibold text-center cursor-pointer"
              >
                <span
                  className={`tile !w-[54px] !h-[54px] !rounded-md transition-transform duration-100 group-active:scale-[0.93] ${i === 0 ? 'tile--highlight' : 'tile--ink'}`}
                  aria-hidden
                >
                  <Icon className="w-[22px] h-[22px]" />
                </span>
                {label}
              </button>
            ))}
          </div>
        </motion.div>

        {/* Card 2: Inventory Stock Health & Critical Reorder */}
        <motion.div
          variants={fadeUpCardVariants}
          className="min-w-0 panel flex flex-col justify-between fit:row-start-3 fit:min-h-0 fit:col-span-5 fit:overflow-hidden"
        >
          <div className="fit:flex fit:flex-col fit:min-h-0 fit:flex-1">
            <div className="flex flex-wrap sm:flex-nowrap items-start justify-between gap-2 mb-3">
              <div className="flex items-start gap-2.5 min-w-0 flex-1">
                <div className="tile tile--tint">
                  <AlertTriangle className="w-4.5 h-4.5" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center flex-wrap gap-1.5">
                    <h3 className="t-section">
                      Inventory Stock Health &amp; Critical Reorder
                    </h3>
                    <Pill tone="warning">{totalLowStock} Low</Pill>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5 fit:line-clamp-1">
                    Items currently near or below minimum safety stock levels, largest shortage first.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => navigate('/sale-management/inventory/stocks')}
                className="btn btn--soft btn--sm shrink-0"
              >
                <span>View Stocks</span>
              </button>
            </div>

            <div className="space-y-2.5 mt-3 fit:flex-1 fit:min-h-0 fit:overflow-y-auto fit:pr-1">
              {lowStockItems.length === 0 ? (
                <div className="py-6 text-center text-xs text-slate-400">
                  All items are stocked above minimum safety levels.
                </div>
              ) : (
                lowStockItems.slice(0, 3).map((item, idx) => {
                  const inStockQty = nonNeg(item.inStock);
                  const reorderLvl = nonNeg(item.reorderLevel);
                  const shortageQty = nonNeg(
                    Math.abs(Number(item.shortage ?? reorderLvl - inStockQty)),
                  );
                  return (
                    <motion.div
                      key={item.productId || `${item.sku}-${idx}`}
                      variants={listItemVariants}
                      initial="hidden"
                      animate="visible"
                      transition={{ delay: 0.22 + idx * 0.05 }}
                      className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 py-2.5 px-3 rounded-sm bg-card-tint"
                    >
                      <div className="min-w-[140px] flex-1">
                        <p className="text-xs font-extrabold text-slate-900 truncate">
                          {item.productName}
                        </p>
                        <p className="text-[11px] text-slate-500 truncate mt-0.5">
                          SKU: {item.sku || 'N/A'}
                          {item.category ? ` • ${item.category}` : ''}{' '}
                          <span className="font-bold text-rose-600">
                            Shortage: {shortageQty}
                          </span>
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0 ml-auto">
                        <div className="text-right">
                          <Pill tone="danger">{inStockQty} {item.unit || 'Box'} left</Pill>
                          <p className="text-[10px] text-slate-400 font-medium mt-0.5">
                            Min: {reorderLvl}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => navigate('/sale-management/purchase/purchase')}
                          className="btn btn--primary btn--sm"
                        >
                          Order
                        </button>
                      </div>
                    </motion.div>
                  );
                })
              )}
            </div>
          </div>
        </motion.div>

        {/* Card 3: Top Revenue Drivers (Products) */}
        <motion.div
          variants={fadeUpCardVariants}
          className="min-w-0 panel flex flex-col justify-between fit:row-start-3 fit:min-h-0 fit:col-span-4 fit:overflow-hidden"
        >
          <div className="fit:flex fit:flex-col fit:min-h-0 fit:flex-1">
            <div className="flex flex-wrap sm:flex-nowrap items-start justify-between gap-2 mb-3">
              <div className="flex items-start gap-2.5 min-w-0 flex-1">
                <div className="tile tile--tint">
                  <Layers className="w-4.5 h-4.5" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center flex-wrap gap-1.5">
                    <h3 className="t-section">
                      Top Revenue Drivers (Products)
                    </h3>
                    <span className="pill">
                      Total: ₹{topProductsTotalRevenue.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5 fit:line-clamp-1">
                    Best performing items ranked by invoiced total in the selected period.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => navigate('/sale-management/inventory/products')}
                className="btn btn--soft btn--sm shrink-0"
              >
                <span>Catalog</span>
              </button>
            </div>

            <div className="space-y-2.5 mt-3 fit:flex-1 fit:min-h-0 fit:overflow-y-auto fit:pr-1">
              {topProductItems.length === 0 ? (
                <div className="py-6 text-center text-xs text-slate-400">
                  No product sales recorded for this period.
                </div>
              ) : (
                topProductItems.slice(0, 3).map((item, idx) => {
                  const sharePct = Math.min(100, nonNeg(item.sharePercent));
                  const revenueVal = nonNeg(item.revenue);
                  const qtySold = nonNeg(item.quantitySold);
                  return (
                    <motion.div
                      key={item.productId || `${item.sku}-${idx}`}
                      variants={listItemVariants}
                      initial="hidden"
                      animate="visible"
                      transition={{ delay: 0.25 + idx * 0.05 }}
                      onClick={() => navigate('/sale-management/inventory/products')}
                      className="p-3 rounded-sm bg-card-tint hover:bg-tint-strong transition-colors cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="w-[26px] h-[26px] rounded-sm bg-ink text-white font-mono text-[11px] font-bold flex items-center justify-center shrink-0">
                            {item.rank || idx + 1}
                          </span>
                          <div className="min-w-0">
                            <p className="text-xs font-extrabold text-slate-900 truncate">
                              {item.productName}
                            </p>
                            <p className="text-[10px] text-slate-500 truncate">
                              {qtySold} {item.unit || 'units'} sold
                              {item.category ? ` • ${item.category}` : ''}
                            </p>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="text-xs font-black text-slate-900">
                            ₹{revenueVal.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                          </p>
                          <p className="text-[10px] font-bold text-primary-text">
                            {sharePct}% share
                          </p>
                        </div>
                      </div>
                      <div className="mt-2 h-1.5 w-full rounded-[2px] bg-tint-strong overflow-hidden">
                        <motion.div
                          className="h-full rounded-[2px] bg-primary"
                          initial={{ width: 0 }}
                          animate={{ width: `${sharePct}%` }}
                          transition={{
                            delay: 0.35 + idx * 0.08,
                            duration: 0.65,
                            ease: dashboardEase,
                          }}
                        />
                      </div>
                    </motion.div>
                  );
                })
              )}
            </div>
          </div>
        </motion.div>
      </motion.div>

      {/* 4. ROW 4: SALES OVERVIEW CHART & COLLECTION STATUS */}
      <motion.div
        variants={cardStaggerRowVariants}
        className="grid grid-cols-1 xl:grid-cols-12 gap-4 sm:gap-5 fit:contents"
      >
        {/* Left: Sales Overview Chart (Gradient Bars + Smooth Profit Trend) */}
        {(() => {
          const periodSalesTotal = monthlyTrend.reduce((acc, m) => acc + (m.Sales || 0), 0);
          const periodPurchasesTotal = monthlyTrend.reduce((acc, m) => acc + (m.Purchases || 0), 0);
          const periodProfitTotal = monthlyTrend.reduce((acc, m) => acc + (m.Profit || 0), 0);
          const toggleSeries = (key: 'Sales' | 'Purchases' | 'Profit') =>
            setVisibleSeries((prev) => {
              const activeCount = Object.values(prev).filter(Boolean).length;
              if (prev[key] && activeCount === 1) return prev;
              return { ...prev, [key]: !prev[key] };
            });

          return (
            <motion.div
              variants={fadeUpCardVariants}
              className="xl:col-span-7 2xl:col-span-8 min-w-0 panel sm:p-5 flex flex-col justify-between fit:row-start-2 fit:min-h-0 fit:overflow-hidden"
            >
              <div className="flex flex-wrap items-start justify-between gap-3 sm:gap-4 mb-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="tile tile--ink">
                    <BarChart3 className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="t-section">
                      Sales Overview
                    </h2>
                    <p className="text-xs text-slate-500">
                      Monthly sales &amp; purchases vs. profit margin trend
                    </p>
                  </div>
                </div>

                <div className="w-full sm:w-[280px] [&>.segmented]:bg-tint">
                  <Segmented
                    label="Chart period"
                    value={chartRange}
                    onChange={setChartRange}
                    options={(['6M', '1Y', 'All'] as ChartRange[]).map((range) => ({ label: CHART_RANGE_LABELS[range], value: range }))}
                  />
                </div>
              </div>

              {/* Series toggles, each with its total for the selected period */}
              <div className="flex flex-wrap items-center gap-2 mb-3 fit:mb-2 text-[12px] font-semibold" role="group" aria-label={`${CHART_RANGE_LABELS[chartRange]} totals`}>
                <button
                  type="button"
                  onClick={() => toggleSeries('Sales')}
                  aria-pressed={visibleSeries.Sales}
                  className="chip !h-8 !px-3 inline-flex items-center gap-1.5 cursor-pointer aria-pressed:!bg-card aria-pressed:!text-fg aria-pressed:!border-primary-text aria-[pressed=false]:opacity-50"
                >
                  <span className="w-2 h-2 rounded-[2px] bg-primary" aria-hidden />
                  Sales
                  <span className="tabular-nums font-extrabold text-primary-text">₹{periodSalesTotal.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</span>
                </button>
                <button
                  type="button"
                  onClick={() => toggleSeries('Purchases')}
                  aria-pressed={visibleSeries.Purchases}
                  className="chip !h-8 !px-3 inline-flex items-center gap-1.5 cursor-pointer aria-pressed:!bg-card aria-pressed:!text-fg aria-pressed:!border-primary-text aria-[pressed=false]:opacity-50"
                >
                  <span className="w-2 h-2 rounded-[2px] bg-accent-on-dark" aria-hidden />
                  Purchases
                  <span className="tabular-nums font-extrabold text-fg">₹{periodPurchasesTotal.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</span>
                </button>
                <button
                  type="button"
                  onClick={() => toggleSeries('Profit')}
                  aria-pressed={visibleSeries.Profit}
                  className="chip !h-8 !px-3 inline-flex items-center gap-1.5 cursor-pointer aria-pressed:!bg-card aria-pressed:!text-fg aria-pressed:!border-primary-text aria-[pressed=false]:opacity-50"
                >
                  <span className="w-2 h-2 rounded-[2px] bg-success" aria-hidden />
                  Profit
                  <span className="tabular-nums font-extrabold text-success">₹{periodProfitTotal.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</span>
                </button>
              </div>

              <div className="relative h-[210px] sm:h-[240px] fit:h-auto fit:flex-1 fit:min-h-[120px] w-full min-w-0 [&_.recharts-wrapper]:outline-none [&_.recharts-surface]:outline-none">
                {isLoadingChart && (
                  <div className="absolute right-2 top-2 z-10 inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-400">
                    <span className="spinner !w-3.5 !h-3.5 text-primary-text" aria-hidden />
                    <span>Updating</span>
                  </div>
                )}
                <ResponsiveContainer key={`overview-${chartRange}`} width="100%" height="100%">
                  <ComposedChart
                    data={monthlyTrend}
                    margin={{ top: 10, right: 6, left: -16, bottom: 0 }}
                    barGap={4}
                    barCategoryGap="24%"
                  >
                    <defs>
                      <linearGradient id="profitAreaGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="var(--success)" stopOpacity={0.18} />
                        <stop offset="95%" stopColor="var(--success)" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="var(--border)" vertical={false} />
                    <XAxis
                      dataKey="month"
                      minTickGap={10}
                      tick={{ fontSize: 11, fill: 'var(--text-secondary)', fontWeight: 500 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      domain={[0, 'auto']}
                      tick={{ fontSize: 11, fill: 'var(--text-secondary)', fontWeight: 500 }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={formatCompactRupees}
                    />
                    <RechartsTooltip
                      cursor={{ fill: 'var(--tint)' }}
                      content={({ active, payload, label }) => {
                        if (!active || !payload?.length) return null;
                        const row = payload[0]?.payload as MonthlyTrendPoint | undefined;
                        const margin =
                          row && row.Sales > 0 ? nonNeg(Math.round((row.Profit / row.Sales) * 100)) : 0;
                        return (
                          <div className="on-ink bg-ink text-white rounded-sm px-4 py-3 text-xs min-w-[175px]">
                            <div className="flex items-center justify-between gap-3 pb-1.5 mb-1.5 border-b border-white/10">
                              <span className="font-extrabold text-white">{label} Summary</span>
                              {row && row.Sales > 0 && (
                                <span className="px-1.5 py-0.5 rounded-sm bg-white/12 text-[#4ADE80] text-[10px] font-bold">
                                  {margin}% Margin
                                </span>
                              )}
                            </div>
                            {payload.map((entry: any) => (
                              <div
                                key={entry.name}
                                className="flex items-center justify-between gap-4 py-0.5"
                              >
                                <span className="inline-flex items-center gap-1.5 font-medium text-text-on-dark">
                                  <span
                                    className="w-2 h-2 rounded-full"
                                    style={{
                                      backgroundColor:
                                        entry.name === 'Sales'
                                          ? 'var(--highlight)'
                                          : entry.name === 'Purchases'
                                            ? 'var(--accent-on-dark)'
                                            : '#4ADE80',
                                    }}
                                  />
                                  {entry.name}
                                </span>
                                <span className="font-bold text-white">
                                  ₹{nonNeg(entry.value).toLocaleString('en-IN')}
                                </span>
                              </div>
                            ))}
                          </div>
                        );
                      }}
                    />
                    {visibleSeries.Sales && (
                      <Bar
                        dataKey="Sales"
                        fill="var(--primary)"
                        radius={[2, 2, 0, 0]}
                        maxBarSize={22}
                        isAnimationActive={true}
                        animationBegin={0}
                        animationDuration={750}
                        animationEasing="ease-out"
                      />
                    )}
                    {visibleSeries.Purchases && (
                      <Bar
                        dataKey="Purchases"
                        fill="var(--accent-on-dark)"
                        radius={[2, 2, 0, 0]}
                        maxBarSize={22}
                        isAnimationActive={true}
                        animationBegin={140}
                        animationDuration={750}
                        animationEasing="ease-out"
                      />
                    )}
                    {visibleSeries.Profit && (
                      <Area
                        type="monotone"
                        dataKey="Profit"
                        stroke="var(--success)"
                        strokeWidth={2}
                        fill="url(#profitAreaGrad)"
                        dot={{ r: 3.5, fill: 'var(--success)', stroke: 'var(--card)', strokeWidth: 2 }}
                        activeDot={{ r: 5, fill: 'var(--success)', stroke: 'var(--card)', strokeWidth: 2 }}
                        isAnimationActive={true}
                        animationBegin={260}
                        animationDuration={750}
                        animationEasing="ease-out"
                      />
                    )}
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </motion.div>
          );
        })()}

        {/* Right: Collection Status Donut + Outstanding Footer */}
        <motion.div
          variants={fadeUpCardVariants}
          className="xl:col-span-5 2xl:col-span-4 min-w-0 panel sm:p-5 flex flex-col justify-between fit:row-start-2 fit:min-h-0 fit:overflow-hidden"
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="flex items-center gap-3 min-w-0">
              <div className="tile tile--tint">
                <PieIcon className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h2 className="t-section">
                  Collection Status
                </h2>
                <p className="text-xs text-slate-500">
                  Ratio of collected invoices vs due invoices
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => navigate('/sale-management/sales/collections')}
              className="btn btn--soft btn--sm shrink-0"
            >
              <span>View Details</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2 items-center gap-3 my-4 fit:grid-cols-2 fit:my-2 fit:flex-1 fit:min-h-0">
            <div className="relative h-44 fit:h-full fit:min-h-[120px] fit:max-h-44 flex items-center justify-center">
              <ResponsiveContainer
                key={`collection-${totalInvoicesCount}-${paymentStatusCounts.paid}-${paymentStatusCounts.partial}-${paymentStatusCounts.unpaid}`}
                width="100%"
                height="100%"
              >
                <PieChart>
                  <Pie
                    data={collectionDonutData}
                    dataKey="value"
                    nameKey="name"
                    startAngle={90}
                    endAngle={-270}
                    innerRadius={48}
                    outerRadius={68}
                    paddingAngle={totalInvoicesCount > 0 ? 3 : 0}
                    cornerRadius={0}
                    stroke="none"
                    isAnimationActive={true}
                    animationBegin={120}
                    animationDuration={1050}
                    animationEasing="ease-out"
                    onMouseEnter={(_, idx) => {
                      if (totalInvoicesCount > 0) setActiveCollectionIndex(idx);
                    }}
                    onMouseLeave={() => setActiveCollectionIndex(null)}
                    shape={(sectorProps: PieSectorShapeProps) => {
                      const isHighlighted =
                        totalInvoicesCount > 0 &&
                        (sectorProps.isActive || activeCollectionIndex === sectorProps.index);
                      const isDimmed =
                        totalInvoicesCount > 0 &&
                        activeCollectionIndex !== null &&
                        activeCollectionIndex !== sectorProps.index;
                      const baseInner = Number(sectorProps.innerRadius ?? 48);
                      const baseOuter = Number(sectorProps.outerRadius ?? 68);
                      return (
                        <Sector
                          cx={sectorProps.cx}
                          cy={sectorProps.cy}
                          innerRadius={isHighlighted ? Math.max(0, baseInner - 2) : baseInner}
                          outerRadius={isHighlighted ? baseOuter + 5 : baseOuter}
                          startAngle={sectorProps.startAngle}
                          endAngle={sectorProps.endAngle}
                          cornerRadius={sectorProps.cornerRadius}
                          fill={sectorProps.fill}
                          style={{
                            cursor: totalInvoicesCount > 0 ? 'pointer' : 'default',
                            opacity: isDimmed ? 0.45 : 1,
                            filter: 'none',
                            transition: 'all 220ms cubic-bezier(0.22, 1, 0.36, 1)',
                          }}
                        />
                      );
                    }}
                  >
                    {collectionDonutData.map((entry, idx) => (
                      <Cell key={idx} fill={entry.color} />
                    ))}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none px-4 text-center">
                <span
                  className="text-[24px] font-extrabold tracking-[-0.7px] leading-none tabular-nums"
                  style={{ color: activeCollectionSlice?.color ?? 'var(--text)' }}
                >
                  {centerCollectionPercent}%
                </span>
                <span className="text-[11px] font-semibold text-slate-500 mt-1 truncate max-w-[84px] transition-all duration-200">
                  {centerCollectionLabel}
                </span>
              </div>
            </div>

            <div className="space-y-1.5 text-xs">
              {[
                {
                  index: 0,
                  label: 'Fully Paid',
                  dotClass: 'bg-success',
                  count: paymentStatusCounts.paid,
                },
                {
                  index: 1,
                  label: 'Partial',
                  dotClass: 'bg-status-orange',
                  count: paymentStatusCounts.partial,
                },
                {
                  index: 2,
                  label: 'Unpaid / Due',
                  dotClass: 'bg-danger',
                  count: paymentStatusCounts.unpaid,
                },
              ].map((item) => {
                const isRowActive = activeCollectionIndex === item.index;
                return (
                  <div
                    key={item.label}
                    onMouseEnter={() => {
                      if (totalInvoicesCount > 0) setActiveCollectionIndex(item.index);
                    }}
                    onMouseLeave={() => setActiveCollectionIndex(null)}
                    className={`flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg transition-all duration-200 cursor-pointer ${
                      isRowActive ? 'bg-tint' : 'hover:bg-tint'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2 font-semibold text-slate-700">
                      <span
                        className={`w-2.5 h-2.5 rounded-[2px] ${item.dotClass}`}
                      />
                      {item.label}
                    </span>
                    <span className="font-bold text-slate-900">
                      {item.count} {item.count === 1 ? 'Invoice' : 'Invoices'}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="rounded-sm bg-card-tint p-3 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="tile tile--ink">
                <Calendar className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-slate-500 truncate">
                  Outstanding Amount
                </p>
                <p className="text-[15.5px] font-bold tracking-[-0.3px] text-primary-text tabular-nums">
                  {formatCurrency(youllGet)}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => navigate('/sale-management/sales/payment-in')}
              className="btn btn--primary btn--sm w-full sm:w-auto"
            >
              Take payment
              <ArrowRight className="w-4 h-4" aria-hidden />
            </button>
          </div>
        </motion.div>
      </motion.div>

      </motion.div>

      {/* Interactive Modals launched from Quick Actions */}
      <AddItemModal
        isOpen={isAddItemOpen}
        onClose={() => setIsAddItemOpen(false)}
        onProductCreated={() => {
          evictApiCache(['Dashboard', 'Product', 'Stock']);
          void refetchDashboard();
        }}
      />
      <AddTransactionModal
        isOpen={isAddTxnOpen}
        onClose={() => setIsAddTxnOpen(false)}
      />
      <CalculatorModal
        isOpen={isCalcOpen}
        onClose={() => setIsCalcOpen(false)}
      />
    </>
  );
};
