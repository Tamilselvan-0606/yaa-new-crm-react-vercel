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
import { RupeeBlastOverlay } from './RupeeBlastOverlay';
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
  if (hour < 12) return 'Good Morning';
  if (hour < 17) return 'Good Afternoon';
  return 'Good Evening';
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

const dashboardContainerVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.08, delayChildren: 0.02 },
  },
};

const heroBannerVariants: Variants = {
  hidden: { opacity: 0, y: -14, scale: 0.99 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { duration: 0.45, ease: dashboardEase },
  },
};

const cardStaggerRowVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.065 },
  },
};

const fadeUpCardVariants: Variants = {
  hidden: { opacity: 0, y: 18, scale: 0.985 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { duration: 0.42, ease: dashboardEase },
  },
};

const listItemVariants: Variants = {
  hidden: { opacity: 0, x: -10 },
  visible: {
    opacity: 1,
    x: 0,
    transition: { duration: 0.32, ease: dashboardEase },
  },
};

/** Smoothly interpolates displayed integer count on mount or target change. */
const useAnimatedNumber = (target: number, durationMs = 800): number => {
  const [displayValue, setDisplayValue] = useState(0);

  useEffect(() => {
    const safeTarget = nonNeg(target);
    let rafId = 0;
    let startTs: number | null = null;
    const fromVal = displayValue;

    if (fromVal === safeTarget) return;

    const tick = (ts: number) => {
      if (startTs === null) startTs = ts;
      const elapsed = ts - startTs;
      const progress = Math.min(1, elapsed / durationMs);
      // Ease out cubic
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayValue(Math.round(fromVal + (safeTarget - fromVal) * eased));
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [target, durationMs]);

  return displayValue;
};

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
  const [blastKey, setBlastKey] = useState(0);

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
        setBlastKey((prev) => prev + 1);
        evictApiCache(['Dashboard']);
        void refetchDashboard();
      }
    };

    const handlePageShow = (event: PageTransitionEvent) => {
      if (event.persisted) {
        setBlastKey((prev) => prev + 1);
      }
    };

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
  const hasGrowthComparison =
    (kpis?.salesGrowth?.percent !== null && kpis?.salesGrowth?.percent !== undefined) ||
    nonNeg(kpis?.salesGrowth?.previous) > 0;
  const salesGrowthPercent = useMemo(() => {
    if (kpis?.salesGrowth?.percent !== null && kpis?.salesGrowth?.percent !== undefined) {
      return nonNeg(Math.round(kpis.salesGrowth.percent));
    }
    const prevSales = nonNeg(kpis?.salesGrowth?.previous);
    const currSales = nonNeg(
      kpis?.salesGrowth?.current ??
        kpis?.salesRevenue?.amount ??
        modulesData?.saleReport?.netSales ??
        reportSummary?.totalSales,
    );
    if (prevSales > 0) {
      return Math.max(0, Math.round(((currSales - prevSales) / prevSales) * 100));
    }
    return Math.round(grossMarginPercent);
  }, [grossMarginPercent, kpis, modulesData, reportSummary]);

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
      return [{ name: 'No Data', value: 1, color: '#E2E8F0' }];
    }
    return [
      { name: 'Fully Paid', value: paymentStatusCounts.paid, color: '#10B981' },
      { name: 'Partial', value: paymentStatusCounts.partial, color: '#F59E0B' },
      { name: 'Unpaid / Due', value: paymentStatusCounts.unpaid, color: '#EF4444' },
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
      <RupeeBlastOverlay key={blastKey} />
      <motion.div
        variants={dashboardContainerVariants}
        initial="hidden"
        animate="visible"
        className="w-full max-w-full overflow-x-hidden space-y-4 sm:space-y-5 pb-6"
      >
      {/* 1. HERO GREETING BANNER */}
      <motion.div
        variants={heroBannerVariants}
        className="relative rounded-2xl p-4 sm:p-6 lg:p-7 text-white shadow-lg overflow-hidden flex flex-col sm:flex-row sm:items-center justify-between gap-4 sm:gap-6"
        style={{
          background:
            'linear-gradient(135deg, #2D056E 0%, #4A11AF 55%, #6D28D9 100%)',
        }}
      >
        {/* Subtle decorative background blobs */}
        <div className="absolute -left-12 -top-12 w-48 h-48 rounded-full bg-white/5 blur-2xl pointer-events-none" />
        <div className="absolute right-24 -bottom-16 w-64 h-64 rounded-full bg-fuchsia-400/10 blur-3xl pointer-events-none" />

        <div className="relative z-10 max-w-xl min-w-0">
          <p className="text-xs sm:text-sm font-semibold text-purple-100/95">
            {getTimeGreeting()}, {userName}!{' '}
            <motion.span
              aria-hidden="true"
              className="inline-block origin-bottom-right"
              initial={{ rotate: 0 }}
              animate={{ rotate: [0, 16, -8, 14, 0] }}
              transition={{ delay: 0.35, duration: 0.85, ease: 'easeInOut' }}
            >
              👋
            </motion.span>
          </p>
          <h1 className="text-lg sm:text-2xl lg:text-[26px] font-extrabold tracking-tight text-white mt-1 leading-snug">
            Grow Your Business with YAA CRM
          </h1>
          <p className="text-xs sm:text-[13px] text-purple-100/85 mt-1 font-medium leading-relaxed">
            Track sales, manage inventory and stay ahead with smart insights.
          </p>
          <motion.button
            type="button"
            whileHover={{ scale: 1.03, x: 1 }}
            whileTap={{ scale: 0.96 }}
            onClick={() => navigate('/sale-management/reports')}
            className="mt-3.5 sm:mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white text-[#33077C] hover:bg-purple-50 text-xs font-extrabold shadow-sm cursor-pointer transition-colors"
          >
            <span>View Reports</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </motion.button>
        </div>

        {/* Right Storefront & Growth Illustration matching reference */}
        <div className="relative z-10 hidden md:flex items-end shrink-0 pr-1 lg:pr-2 select-none pointer-events-none">
          <svg
            className="w-52 lg:w-[260px] xl:w-[280px] h-auto"
            viewBox="0 0 280 112"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
          >
            {/* Ascending growth bars */}
            {[
              { x: 8, y: 88, height: 20, fill: 'rgba(255,255,255,0.45)' },
              { x: 27, y: 76, height: 32, fill: 'rgba(255,255,255,0.58)' },
              { x: 46, y: 62, height: 46, fill: 'rgba(255,255,255,0.72)' },
              { x: 65, y: 46, height: 62, fill: 'rgba(255,255,255,0.85)' },
              { x: 84, y: 30, height: 78, fill: 'rgba(255,255,255,0.95)' },
            ].map((bar, idx) => (
              <motion.rect
                key={bar.x}
                x={bar.x}
                y={bar.y}
                width="14"
                height={bar.height}
                rx="3"
                fill={bar.fill}
                style={{ transformBox: 'fill-box', transformOrigin: 'bottom' }}
                initial={{ scaleY: 0, opacity: 0 }}
                animate={{ scaleY: 1, opacity: 1 }}
                transition={{
                  delay: 0.16 + idx * 0.06,
                  duration: 0.45,
                  ease: dashboardEase,
                }}
              />
            ))}
            {/* Growth arrow */}
            <motion.path
              d="M6 74C40 62 72 38 100 10"
              stroke="white"
              strokeWidth="4"
              strokeLinecap="round"
              initial={{ pathLength: 0, opacity: 0 }}
              animate={{ pathLength: 1, opacity: 1 }}
              transition={{ delay: 0.32, duration: 0.65, ease: 'easeOut' }}
            />
            <motion.path
              d="M88 10H101V23"
              stroke="white"
              strokeWidth="4"
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={{ pathLength: 0, opacity: 0 }}
              animate={{ pathLength: 1, opacity: 1 }}
              transition={{ delay: 0.72, duration: 0.25, ease: 'easeOut' }}
            />
            {/* Storefront */}
            <rect x="148" y="46" width="84" height="62" rx="6" fill="rgba(255,255,255,0.9)" />
            <path d="M138 46L150 22H230L242 46H138Z" fill="#EDE9FE" />
            <path d="M155 22H172L166 46H147L155 22Z" fill="#7C3AED" opacity="0.7" />
            <path d="M188 22H205L203 46H184L188 22Z" fill="#7C3AED" opacity="0.7" />
            <path d="M220 22H230L240 46H223L220 22Z" fill="#7C3AED" opacity="0.7" />
            {/* Window & Door */}
            <rect x="160" y="64" width="20" height="18" rx="3" fill="#C4B5FD" />
            <rect x="192" y="64" width="24" height="44" rx="3" fill="#5B21B6" opacity="0.85" />
            {/* Potted Plant */}
            <rect x="242" y="88" width="18" height="20" rx="3" fill="#DDD6FE" />
            <path
              d="M251 88C242 78 242 64 251 56C260 64 260 78 251 88Z"
              fill="#34D399"
            />
            <path
              d="M251 86C240 82 235 72 238 64C246 66 250 76 251 86Z"
              fill="#10B981"
            />
          </svg>
        </div>
      </motion.div>

      {/* 2. ROW 2: 4 PASTEL KPI CARDS WITH SPARKLINES */}
      <motion.div
        variants={cardStaggerRowVariants}
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5 sm:gap-4"
      >
        {/* KPI 1: Total Receivable */}
        <motion.div
          variants={fadeUpCardVariants}
          whileHover={{ y: -3 }}
          whileTap={{ scale: 0.985 }}
          onClick={() => navigate('/sale-management/sales/collections')}
          className="min-w-0 relative overflow-hidden rounded-2xl border border-purple-200/70 bg-gradient-to-br from-purple-50/90 via-[#faf5ff] to-white p-4 sm:p-5 shadow-2xs hover:shadow-md transition-shadow cursor-pointer group"
        >
          <div className="flex items-start gap-3 sm:gap-3.5 relative z-10">
            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-purple-600/15 text-[#4309A2] flex items-center justify-center shrink-0 transition-transform duration-300 group-hover:scale-105">
              <ShoppingCart className="w-5 h-5" />
            </div>
            <div className="min-w-0 flex-1 pr-10 sm:pr-12">
              <p className="text-xs font-semibold text-slate-600">Total Receivable</p>
              <h3 className="text-lg sm:text-xl lg:text-2xl font-black text-slate-900 tracking-tight mt-0.5 tabular-nums truncate">
                ₹{animatedYoullGet.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
              </h3>
              <p className="text-[11px] font-bold text-emerald-600 flex items-center gap-1 mt-1">
                <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">
                  {modulesData?.salesHub?.activeCustomers ?? kpis?.pendingCollections?.customers ?? 0} active accounts
                </span>
              </p>
            </div>
          </div>
          <svg
            className="absolute right-0 bottom-0 w-24 sm:w-28 h-11 sm:h-12 opacity-60 pointer-events-none"
            viewBox="0 0 112 48"
            fill="none"
          >
            <motion.path
              d="M4 40C18 38 22 24 36 28C50 32 58 14 74 20C88 25 96 10 110 8"
              stroke="#7C3AED"
              strokeWidth="2"
              strokeLinecap="round"
              initial={{ pathLength: 0, opacity: 0 }}
              animate={{ pathLength: 1, opacity: 1 }}
              transition={{ delay: 0.25, duration: 0.75, ease: 'easeOut' }}
            />
          </svg>
        </motion.div>

        {/* KPI 2: Total Payable */}
        <motion.div
          variants={fadeUpCardVariants}
          whileHover={{ y: -3 }}
          whileTap={{ scale: 0.985 }}
          onClick={() => navigate('/sale-management/purchase/payment-out')}
          className="min-w-0 relative overflow-hidden rounded-2xl border border-sky-200/70 bg-gradient-to-br from-sky-50/90 via-blue-50/50 to-white p-4 sm:p-5 shadow-2xs hover:shadow-md transition-shadow cursor-pointer group"
        >
          <div className="flex items-start gap-3 sm:gap-3.5 relative z-10">
            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-sky-500/15 text-sky-600 flex items-center justify-center shrink-0 transition-transform duration-300 group-hover:scale-105">
              <Wallet className="w-5 h-5" />
            </div>
            <div className="min-w-0 flex-1 pr-10 sm:pr-12">
              <p className="text-xs font-semibold text-slate-600">Total Payable</p>
              <h3 className="text-lg sm:text-xl lg:text-2xl font-black text-slate-900 tracking-tight mt-0.5 tabular-nums truncate">
                ₹{animatedYoullGive.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
              </h3>
              <p className="text-[11px] font-bold text-emerald-600 flex items-center gap-1 mt-1">
                <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">
                  {modulesData?.purchase?.suppliers ?? kpis?.purchaseAndExpenses?.vendors ?? 0} suppliers
                </span>
              </p>
            </div>
          </div>
          <svg
            className="absolute right-0 bottom-0 w-24 sm:w-28 h-11 sm:h-12 opacity-60 pointer-events-none"
            viewBox="0 0 112 48"
            fill="none"
          >
            <motion.path
              d="M4 38C18 28 28 36 42 22C56 10 66 28 80 18C94 10 102 18 110 12"
              stroke="#0284C7"
              strokeWidth="2"
              strokeLinecap="round"
              initial={{ pathLength: 0, opacity: 0 }}
              animate={{ pathLength: 1, opacity: 1 }}
              transition={{ delay: 0.32, duration: 0.75, ease: 'easeOut' }}
            />
          </svg>
        </motion.div>

        {/* KPI 3: Expenses */}
        <motion.div
          variants={fadeUpCardVariants}
          whileHover={{ y: -3 }}
          whileTap={{ scale: 0.985 }}
          onClick={() => navigate('/sale-management/purchase/expense')}
          className="min-w-0 relative overflow-hidden rounded-2xl border border-emerald-200/70 bg-gradient-to-br from-emerald-50/90 via-teal-50/50 to-white p-4 sm:p-5 shadow-2xs hover:shadow-md transition-shadow cursor-pointer group"
        >
          <div className="flex items-start gap-3 sm:gap-3.5 relative z-10">
            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-emerald-500/15 text-emerald-700 flex items-center justify-center shrink-0 transition-transform duration-300 group-hover:scale-105">
              <BarChart3 className="w-5 h-5" />
            </div>
            <div className="min-w-0 flex-1 pr-10 sm:pr-12">
              <p className="text-xs font-semibold text-slate-600">Expenses</p>
              <h3 className="text-lg sm:text-xl lg:text-2xl font-black text-slate-900 tracking-tight mt-0.5 tabular-nums truncate">
                ₹{animatedExpenses.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
              </h3>
              <p className="text-[11px] font-bold text-slate-600 flex items-center gap-1 mt-1">
                {expensesAmount > 0 ? (
                  <ArrowDownRight className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                ) : (
                  <ArrowUpRight className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                )}
                <span className="truncate">
                  {kpis?.purchaseAndExpenses?.settledBills ?? modulesData?.purchase?.paymentsOut ?? 0} bills settled
                </span>
              </p>
            </div>
          </div>
          <svg
            className="absolute right-0 bottom-0 w-24 sm:w-28 h-11 sm:h-12 opacity-60 pointer-events-none"
            viewBox="0 0 112 48"
            fill="none"
          >
            <motion.path
              d="M4 42C20 40 28 28 42 32C56 36 66 20 82 22C94 24 102 14 110 10"
              stroke="#059669"
              strokeWidth="2"
              strokeLinecap="round"
              initial={{ pathLength: 0, opacity: 0 }}
              animate={{ pathLength: 1, opacity: 1 }}
              transition={{ delay: 0.38, duration: 0.75, ease: 'easeOut' }}
            />
          </svg>
        </motion.div>

        {/* KPI 4: Sales Growth */}
        <motion.div
          variants={fadeUpCardVariants}
          whileHover={{ y: -3 }}
          whileTap={{ scale: 0.985 }}
          onClick={() => navigate('/sale-management/reports')}
          className="min-w-0 relative overflow-hidden rounded-2xl border border-orange-200/70 bg-gradient-to-br from-orange-50/90 via-amber-50/50 to-white p-4 sm:p-5 shadow-2xs hover:shadow-md transition-shadow cursor-pointer group"
        >
          <div className="flex items-start gap-3 sm:gap-3.5 relative z-10">
            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-orange-500/15 text-orange-600 flex items-center justify-center shrink-0 transition-transform duration-300 group-hover:scale-105">
              <TrendingUp className="w-5 h-5" />
            </div>
            <div className="min-w-0 flex-1 pr-12 sm:pr-14">
              <p className="text-xs font-semibold text-slate-600">Sales Growth</p>
              <h3 className="text-lg sm:text-xl lg:text-2xl font-black text-slate-900 tracking-tight mt-0.5 tabular-nums">
                {animatedSalesGrowth}%
              </h3>
              <p className="text-[11px] font-bold text-emerald-600 flex items-center gap-1 mt-1">
                <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">
                  {hasGrowthComparison ? 'vs last month' : 'gross margin'}
                </span>
              </p>
            </div>
          </div>
          {/* Ascending orange mini bars matching reference */}
          <div className="absolute right-3.5 sm:right-4 bottom-3 flex items-end gap-1 pointer-events-none">
            {[12, 18, 24, 30, 38].map((h, i) => (
              <motion.span
                key={i}
                style={{ height: `${h}px` }}
                initial={{ scaleY: 0, opacity: 0 }}
                animate={{ scaleY: 1, opacity: 1 }}
                transition={{
                  delay: 0.32 + i * 0.06,
                  duration: 0.4,
                  ease: dashboardEase,
                }}
                className="w-1.5 sm:w-2 rounded-t bg-gradient-to-t from-orange-400/80 to-amber-300/70 origin-bottom transition-transform duration-300 group-hover:scale-y-115"
              />
            ))}
          </div>
        </motion.div>
      </motion.div>

      {/* 3. ROW 3: QUICK ACTIONS, INVENTORY STOCK HEALTH, TOP REVENUE DRIVERS */}
      <motion.div
        variants={cardStaggerRowVariants}
        className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-5"
      >
        {/* Card 1: Quick Actions */}
        <motion.div
          variants={fadeUpCardVariants}
          className="md:col-span-2 xl:col-span-1 min-w-0 bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4 sm:p-5 flex flex-col justify-between"
        >
          <div className="flex flex-wrap items-start justify-between gap-2 mb-4">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-amber-100/80 text-amber-600 flex items-center justify-center shrink-0">
                <Zap className="w-4.5 h-4.5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-extrabold text-slate-900">Quick Actions</h3>
                <p className="text-[11px] text-slate-500">
                  Access key features quickly
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => navigate('/sale-management/sales/sale')}
              className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-purple-50 hover:bg-purple-100 text-[#33077C] text-[11px] font-bold cursor-pointer"
            >
              <span>View All</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-2 2xl:grid-cols-4 gap-2.5">
            <motion.button
              type="button"
              whileHover={{ y: -2, scale: 1.02 }}
              whileTap={{ scale: 0.96 }}
              onClick={() => setIsAddItemOpen(true)}
              className="flex flex-col items-center justify-center gap-2 p-3 rounded-xl bg-purple-50/90 hover:bg-purple-100/80 border border-purple-100 cursor-pointer transition-colors"
            >
              <div className="w-9 h-9 rounded-lg bg-purple-600/15 text-[#33077C] flex items-center justify-center">
                <Package className="w-4.5 h-4.5" />
              </div>
              <span className="text-[11px] font-bold text-slate-800 leading-tight text-center">
                Add Item
              </span>
            </motion.button>

            <motion.button
              type="button"
              whileHover={{ y: -2, scale: 1.02 }}
              whileTap={{ scale: 0.96 }}
              onClick={() => setIsAddTxnOpen(true)}
              className="flex flex-col items-center justify-center gap-2 p-3 rounded-xl bg-sky-50/90 hover:bg-sky-100/80 border border-sky-100 cursor-pointer transition-colors"
            >
              <div className="w-9 h-9 rounded-lg bg-sky-500/15 text-sky-600 flex items-center justify-center">
                <FilePlus2 className="w-4.5 h-4.5" />
              </div>
              <span className="text-[11px] font-bold text-slate-800 leading-tight text-center">
                Add Transaction
              </span>
            </motion.button>

            <motion.button
              type="button"
              whileHover={{ y: -2, scale: 1.02 }}
              whileTap={{ scale: 0.96 }}
              onClick={() => setIsCalcOpen(true)}
              className="flex flex-col items-center justify-center gap-2 p-3 rounded-xl bg-emerald-50/90 hover:bg-emerald-100/80 border border-emerald-100 cursor-pointer transition-colors"
            >
              <div className="w-9 h-9 rounded-lg bg-emerald-500/15 text-emerald-700 flex items-center justify-center">
                <Calculator className="w-4.5 h-4.5" />
              </div>
              <span className="text-[11px] font-bold text-slate-800 leading-tight text-center">
                Calculator
              </span>
            </motion.button>

            <motion.button
              type="button"
              whileHover={{ y: -2, scale: 1.02 }}
              whileTap={{ scale: 0.96 }}
              onClick={() => navigate('/sale-management/sales/sale?createSale=true')}
              className="flex flex-col items-center justify-center gap-2 p-3 rounded-xl bg-amber-50/90 hover:bg-amber-100/80 border border-amber-100 cursor-pointer transition-colors"
            >
              <div className="w-9 h-9 rounded-lg bg-amber-500/15 text-amber-600 flex items-center justify-center">
                <Plus className="w-4.5 h-4.5" />
              </div>
              <span className="text-[11px] font-bold text-slate-800 leading-tight text-center">
                New Sale
              </span>
            </motion.button>
          </div>
        </motion.div>

        {/* Card 2: Inventory Stock Health & Critical Reorder */}
        <motion.div
          variants={fadeUpCardVariants}
          className="min-w-0 bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4 sm:p-5 flex flex-col justify-between"
        >
          <div>
            <div className="flex flex-wrap sm:flex-nowrap items-start justify-between gap-2 mb-3">
              <div className="flex items-start gap-2.5 min-w-0 flex-1">
                <div className="w-9 h-9 rounded-xl bg-amber-100/80 text-amber-600 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-4.5 h-4.5" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center flex-wrap gap-1.5">
                    <h3 className="text-sm font-extrabold text-slate-900 leading-snug">
                      Inventory Stock Health &amp; Critical Reorder
                    </h3>
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-amber-100/90 text-amber-800 text-[10px] font-bold shrink-0">
                      {totalLowStock} Low
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Items currently near or below minimum safety stock levels, largest shortage first.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => navigate('/sale-management/inventory/stocks')}
                className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-purple-50 hover:bg-purple-100 text-[#33077C] text-[11px] font-bold cursor-pointer transition-colors"
              >
                <span>View Stocks</span>
              </button>
            </div>

            <div className="space-y-2.5 mt-3">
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
                      className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 py-2 px-2.5 rounded-xl bg-slate-50/70 hover:bg-slate-50 border border-slate-100 transition-colors"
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
                          <span className="inline-block px-2 py-0.5 rounded-full bg-rose-100/80 text-rose-600 text-[10px] font-extrabold whitespace-nowrap">
                            {inStockQty} {item.unit || 'Box'} left
                          </span>
                          <p className="text-[10px] text-slate-400 font-medium mt-0.5">
                            Min: {reorderLvl}
                          </p>
                        </div>
                        <motion.button
                          type="button"
                          whileHover={{ scale: 1.04 }}
                          whileTap={{ scale: 0.95 }}
                          onClick={() => navigate('/sale-management/purchase/purchase')}
                          className="px-2.5 py-1.5 rounded-lg bg-[#33077C] hover:bg-[#4309A2] text-white text-[11px] font-bold shadow-2xs cursor-pointer transition-colors"
                        >
                          Order
                        </motion.button>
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
          className="min-w-0 bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4 sm:p-5 flex flex-col justify-between"
        >
          <div>
            <div className="flex flex-wrap sm:flex-nowrap items-start justify-between gap-2 mb-3">
              <div className="flex items-start gap-2.5 min-w-0 flex-1">
                <div className="w-9 h-9 rounded-xl bg-purple-100/80 text-[#33077C] flex items-center justify-center shrink-0">
                  <Layers className="w-4.5 h-4.5" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center flex-wrap gap-1.5">
                    <h3 className="text-sm font-extrabold text-slate-900 leading-snug">
                      Top Revenue Drivers (Products)
                    </h3>
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-purple-50 text-[#33077C] text-[10px] font-bold shrink-0">
                      Total: ₹{topProductsTotalRevenue.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Best performing items ranked by invoiced total in the selected period.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => navigate('/sale-management/inventory/products')}
                className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-purple-50 hover:bg-purple-100 text-[#33077C] text-[11px] font-bold cursor-pointer transition-colors"
              >
                <span>Catalog</span>
              </button>
            </div>

            <div className="space-y-2.5 mt-3">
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
                      className="p-2.5 rounded-xl bg-slate-50/70 hover:bg-slate-50 border border-slate-100 transition-colors cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="w-5 h-5 rounded-md bg-purple-100 text-[#33077C] text-[10px] font-black flex items-center justify-center shrink-0">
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
                          <p className="text-[10px] font-bold text-[#33077C]">
                            {sharePct}% share
                          </p>
                        </div>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full rounded-full bg-purple-100/70 overflow-hidden">
                        <motion.div
                          className="h-full rounded-full bg-gradient-to-r from-[#4309A2] to-[#8B5CF6]"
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
        className="grid grid-cols-1 xl:grid-cols-12 gap-4 sm:gap-5"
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
              className="xl:col-span-7 2xl:col-span-8 min-w-0 bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4 sm:p-6 flex flex-col justify-between"
            >
              <div className="flex flex-wrap items-start justify-between gap-3 sm:gap-4 mb-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#33077C] to-[#6D28D9] text-white shadow-xs flex items-center justify-center shrink-0">
                    <BarChart3 className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-sm sm:text-base font-extrabold text-slate-900">
                      Sales Overview
                    </h2>
                    <p className="text-xs text-slate-500">
                      Monthly sales &amp; purchases vs. profit margin trend
                    </p>
                  </div>
                </div>

                <div className="w-full sm:w-auto flex flex-col items-start sm:items-end gap-2">
                  <div className="inline-flex flex-wrap items-center bg-slate-100 p-1 rounded-full">
                    {(['6M', '1Y', 'All'] as ChartRange[]).map((range) => (
                      <button
                        key={range}
                        type="button"
                        onClick={() => setChartRange(range)}
                        className={`px-2.5 sm:px-3.5 py-1 rounded-full text-[11px] sm:text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                          chartRange === range
                            ? 'bg-[#33077C] text-white shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {CHART_RANGE_LABELS[range]}
                      </button>
                    ))}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 text-[11px] font-bold">
                    <button
                      type="button"
                      onClick={() => toggleSeries('Sales')}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border transition-all cursor-pointer ${
                        visibleSeries.Sales
                          ? 'bg-purple-50 border-purple-200 text-[#4309A2]'
                          : 'bg-slate-50 border-slate-200 text-slate-400 opacity-60'
                      }`}
                    >
                      <span className="w-2 h-2 rounded-full bg-[#5B21B6]" />
                      Sales
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleSeries('Purchases')}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border transition-all cursor-pointer ${
                        visibleSeries.Purchases
                          ? 'bg-sky-50 border-sky-200 text-sky-700'
                          : 'bg-slate-50 border-slate-200 text-slate-400 opacity-60'
                      }`}
                    >
                      <span className="w-2 h-2 rounded-full bg-sky-500" />
                      Purchases
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleSeries('Profit')}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border transition-all cursor-pointer ${
                        visibleSeries.Profit
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                          : 'bg-slate-50 border-slate-200 text-slate-400 opacity-60'
                      }`}
                    >
                      <span className="w-2 h-2 rounded-full bg-emerald-500" />
                      Profit
                    </button>
                  </div>
                </div>
              </div>

              {/* Period Mini Summary Strip */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 mb-3">
                <div className="rounded-xl bg-purple-50/70 border border-purple-100/80 px-3 py-2 flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-slate-500 truncate">
                    {CHART_RANGE_LABELS[chartRange]} Sales
                  </span>
                  <span className="text-xs sm:text-sm font-extrabold text-[#4309A2] whitespace-nowrap">
                    ₹{periodSalesTotal.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                  </span>
                </div>
                <div className="rounded-xl bg-sky-50/70 border border-sky-100/80 px-3 py-2 flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-slate-500 truncate">
                    {CHART_RANGE_LABELS[chartRange]} Purchases
                  </span>
                  <span className="text-xs sm:text-sm font-extrabold text-sky-700 whitespace-nowrap">
                    ₹{periodPurchasesTotal.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                  </span>
                </div>
                <div className="rounded-xl bg-emerald-50/70 border border-emerald-100/80 px-3 py-2 flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-slate-500 truncate">
                    {CHART_RANGE_LABELS[chartRange]} Profit
                  </span>
                  <span className="text-xs sm:text-sm font-extrabold text-emerald-700 whitespace-nowrap">
                    ₹{periodProfitTotal.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                  </span>
                </div>
              </div>

              <div className="relative h-[210px] sm:h-[240px] w-full min-w-0 [&_.recharts-wrapper]:outline-none [&_.recharts-surface]:outline-none">
                {isLoadingChart && (
                  <div className="absolute right-2 top-2 z-10 inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-400">
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#33077C]" />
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
                      <linearGradient id="salesBarGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#4309A2" stopOpacity={1} />
                        <stop offset="100%" stopColor="#8B5CF6" stopOpacity={0.85} />
                      </linearGradient>
                      <linearGradient id="purchaseBarGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#0284C7" stopOpacity={0.95} />
                        <stop offset="100%" stopColor="#38BDF8" stopOpacity={0.75} />
                      </linearGradient>
                      <linearGradient id="profitAreaGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#10B981" stopOpacity={0.28} />
                        <stop offset="95%" stopColor="#10B981" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="4 4" stroke="#E2E8F0" vertical={false} />
                    <XAxis
                      dataKey="month"
                      minTickGap={10}
                      tick={{ fontSize: 11, fill: '#64748B', fontWeight: 600 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      domain={[0, 'auto']}
                      tick={{ fontSize: 11, fill: '#64748B', fontWeight: 600 }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={formatCompactRupees}
                    />
                    <RechartsTooltip
                      cursor={{ fill: 'rgba(109, 40, 217, 0.06)', radius: 8 }}
                      content={({ active, payload, label }) => {
                        if (!active || !payload?.length) return null;
                        const row = payload[0]?.payload as MonthlyTrendPoint | undefined;
                        const margin =
                          row && row.Sales > 0 ? nonNeg(Math.round((row.Profit / row.Sales) * 100)) : 0;
                        return (
                          <div className="bg-slate-900/95 text-white rounded-xl shadow-xl px-4 py-3 text-xs border border-white/10 min-w-[175px]">
                            <div className="flex items-center justify-between gap-3 pb-1.5 mb-1.5 border-b border-white/10">
                              <span className="font-extrabold text-white">{label} Summary</span>
                              {row && row.Sales > 0 && (
                                <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[10px] font-bold">
                                  {margin}% Margin
                                </span>
                              )}
                            </div>
                            {payload.map((entry: any) => (
                              <div
                                key={entry.name}
                                className="flex items-center justify-between gap-4 py-0.5"
                              >
                                <span className="inline-flex items-center gap-1.5 font-medium text-slate-300">
                                  <span
                                    className="w-2 h-2 rounded-full"
                                    style={{
                                      backgroundColor:
                                        entry.name === 'Sales'
                                          ? '#8B5CF6'
                                          : entry.name === 'Purchases'
                                            ? '#38BDF8'
                                            : '#10B981',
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
                        fill="url(#salesBarGrad)"
                        radius={[7, 7, 2, 2]}
                        maxBarSize={22}
                        isAnimationActive={true}
                        animationBegin={0}
                        animationDuration={850}
                        animationEasing="ease-out"
                      />
                    )}
                    {visibleSeries.Purchases && (
                      <Bar
                        dataKey="Purchases"
                        fill="url(#purchaseBarGrad)"
                        radius={[7, 7, 2, 2]}
                        maxBarSize={22}
                        isAnimationActive={true}
                        animationBegin={140}
                        animationDuration={850}
                        animationEasing="ease-out"
                      />
                    )}
                    {visibleSeries.Profit && (
                      <Area
                        type="monotone"
                        dataKey="Profit"
                        stroke="#10B981"
                        strokeWidth={2.5}
                        fill="url(#profitAreaGrad)"
                        dot={{ r: 4, fill: '#10B981', stroke: '#fff', strokeWidth: 2 }}
                        activeDot={{ r: 6, fill: '#10B981', stroke: '#fff', strokeWidth: 2 }}
                        isAnimationActive={true}
                        animationBegin={260}
                        animationDuration={1000}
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
          className="xl:col-span-5 2xl:col-span-4 min-w-0 bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4 sm:p-6 flex flex-col justify-between"
        >
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-emerald-100/80 text-emerald-700 flex items-center justify-center shrink-0">
                <PieIcon className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h2 className="text-sm sm:text-base font-extrabold text-slate-900">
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
              className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-purple-50 hover:bg-purple-100 text-[#33077C] text-xs font-bold cursor-pointer transition-colors"
            >
              <span>View Details</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2 items-center gap-3 my-4">
            <div className="relative h-44 flex items-center justify-center">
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
                    cornerRadius={totalInvoicesCount > 0 ? 5 : 0}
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
                            filter: isHighlighted
                              ? 'drop-shadow(0 6px 12px rgba(15, 23, 42, 0.16))'
                              : 'none',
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
                  className="text-xl font-black leading-none transition-colors duration-200"
                  style={{ color: activeCollectionSlice?.color ?? '#0F172A' }}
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
                  dotClass: 'bg-emerald-500',
                  count: paymentStatusCounts.paid,
                },
                {
                  index: 1,
                  label: 'Partial',
                  dotClass: 'bg-amber-500',
                  count: paymentStatusCounts.partial,
                },
                {
                  index: 2,
                  label: 'Unpaid / Due',
                  dotClass: 'bg-rose-500',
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
                      isRowActive ? 'bg-slate-100/90 translate-x-0.5' : 'hover:bg-slate-50'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2 font-semibold text-slate-700">
                      <span
                        className={`w-2.5 h-2.5 rounded-full transition-transform duration-200 ${item.dotClass} ${
                          isRowActive ? 'scale-125' : ''
                        }`}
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

          <div className="rounded-xl bg-purple-50/90 border border-purple-100 p-3 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-purple-100 text-[#33077C] flex items-center justify-center shrink-0">
                <Calendar className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-slate-500 truncate">
                  Outstanding Amount
                </p>
                <p className="text-sm font-black text-slate-900 tabular-nums">
                  ₹ {animatedYoullGet.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                </p>
              </div>
            </div>
            <motion.button
              type="button"
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.96 }}
              onClick={() => navigate('/sale-management/sales/payment-in')}
              className="w-full sm:w-auto justify-center shrink-0 inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-[#33077C] hover:bg-[#4309A2] text-white text-xs font-bold shadow-xs cursor-pointer transition-colors"
            >
              <span>Take Payment</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </motion.button>
          </div>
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
      </motion.div>
    </>
  );
};
