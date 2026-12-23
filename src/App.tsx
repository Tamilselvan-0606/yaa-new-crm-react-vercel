import React, { useState, useRef, useEffect, useLayoutEffect, Suspense } from 'react';
import { Lock } from 'lucide-react';
import { BrowserRouter, Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Provider, useDispatch, useSelector } from 'react-redux';
import { store, type RootState } from './store/store';
import { toggleSidebar } from './store/uiSlice';
import { SnackbarHost } from './utils/toast';
import { DialogHost } from './ui/dialog';
import { CustomThemeProvider } from './theme/ThemeContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { useMultiFirmEnabled } from './hooks/useMultiFirmEnabled';
import { firstPageInPlan, useActiveOrgType, usePlanModules } from './hooks/useActiveOrgType';
import { Sidebar } from './components/layout/Sidebar';
import { Header } from './components/layout/Header';
import { AppLoader } from './components/common/AppLoader';
import { AppSplash } from './components/common/AppSplash';
import { LandingPage } from './landing/LandingPage';
import { useMediaQuery } from './hooks/useMediaQuery';

// Views
import { DashboardView } from './views/dashboard/DashboardView';
import { PlatformAdminDashboardView } from './views/dashboard/PlatformAdminDashboardView';
import { BranchesView } from './views/branches/BranchesView';
import { ProductsView } from './views/products/ProductsView';
import { LeadsView } from './views/leads/LeadsView';
import { NewInvoiceView } from './views/invoices/NewInvoiceView';
import { InvoicesView } from './views/invoices/InvoicesView';
import { NewProformaInvoiceView } from './views/proforma/NewProformaInvoiceView';
import { ProformaInvoicesView } from './views/proforma/ProformaInvoicesView';
import { ContentPlannerView } from './views/work-management/ContentPlannerView';
import { TasksView } from './views/work-management/TasksView';
import { PaymentsView } from './views/payments/PaymentsView';
import { SubscriptionsView } from './views/subscriptions/SubscriptionsView';
import { SubscriptionPlansView } from './views/subscriptions/SubscriptionPlansView';
import { OrganizationSubscriptionsView } from './views/subscriptions/OrganizationSubscriptionsView';
import { RemindersView } from './views/reminders/RemindersView';
import { AnnouncementsView } from './views/announcements/AnnouncementsView';
import { CreateAnnouncementView } from './views/announcements/CreateAnnouncementView';
import { InboxAnnouncementsView } from './views/announcements/InboxAnnouncementsView';
import { AnnouncementTemplatesView } from './views/announcements/AnnouncementTemplatesView';
import { EmployeesView } from './views/employees/EmployeesView';
import { ReportsView } from './views/reports/ReportsView';
import { AiCopilotView } from './views/ai-copilot/AiCopilotView';
import { SettingsView } from './views/settings/SettingsView';
import { QuotesView } from './views/quotes/QuotesView';
import { isPlanChoicePending, LoginView, PlanSelection } from './views/login/LoginView';
import { OrganizationView } from './views/organizations/OrganizationView';
import { FirmsView } from './views/sale-management/firms/FirmsView';

// Sale Management Views
import { CategoryView } from './views/sale-management/inventory/CategoryView';
import { SubcategoryView } from './views/sale-management/inventory/SubcategoryView';
import { InventoryProductsView } from './views/sale-management/inventory/InventoryProductsView';
import { StocksView } from './views/sale-management/inventory/StocksView';
import { InventoryReportView } from './views/sale-management/inventory/InventoryReportView';
import { CustomerView } from './views/sale-management/sales-hub/CustomerView';
import { SalesView } from './views/sale-management/sales-hub/SalesView';
import { EstimateQuotationView } from './views/sale-management/sales-hub/EstimateQuotationView';
import { ProformaInvoiceView } from './views/sale-management/sales-hub/ProformaInvoiceView';
import { SaleOrderView } from './views/sale-management/sales-hub/SaleOrderView';
import { DeliveryChallanView } from './views/sale-management/sales-hub/DeliveryChallanView';
import { PaymentInView } from './views/sale-management/sales-hub/PaymentInView';
import { SalesReturnView } from './views/sale-management/sales-hub/SalesReturnView';
import { SalesReportView } from './views/sale-management/sales-hub/SalesReportView';
import { SupplierView } from './views/sale-management/purchase/SupplierView';
import { PurchaseRequestView } from './views/sale-management/purchase/PurchaseRequestView';
import { PurchaseOrderView } from './views/sale-management/purchase/PurchaseOrderView';
import { PurchaseReturnView } from './views/sale-management/purchase/PurchaseReturnView';
import { PaymentOutView } from './views/sale-management/purchase/PaymentOutView';
import { ExpenseView } from './views/sale-management/purchase/ExpenseView';
import { SaleManagementReportsView } from './views/sale-management/reports/SaleManagementReportsView';
import { SalesRepresentativeView } from './views/sale-management/sales-hub/SalesRepresentativeView';
import { CollectionsView } from './views/sale-management/sales-hub/CollectionsView';
import { BankAccountsView } from './views/sale-management/cash-bank/BankAccountsView';
import { CashInHandView } from './views/sale-management/cash-bank/CashInHandView';
import { PendingDuesView } from './views/pending-dues/PendingDuesView';
import { SaleManagementAutoCapitalize } from './views/sale-management/utils/textUtils';

/** Shown in place of a page that the organization's subscription plan does not include. */
const ModuleNotInPlan: React.FC<{ planName?: string; homePath?: string }> = ({ planName, homePath }) => {
  const navigate = useNavigate();
  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center text-center px-4">
      <div className="w-14 h-14 rounded-2xl bg-tint text-primary-text flex items-center justify-center">
        <Lock className="w-6 h-6" aria-hidden />
      </div>
      <h1 className="mt-4 text-lg font-bold text-slate-900">This module is not included in your plan</h1>
      <p className="mt-1 text-sm text-slate-500 max-w-md">
        {planName ? `Your current plan is ${planName}. ` : ''}To use this module, your organization needs a plan that includes it.
      </p>
      {homePath && (
        <button
          type="button"
          onClick={() => navigate(homePath)}
          className="mt-5 h-10 px-5 rounded-xl bg-primary hover:bg-ink text-white text-sm font-bold cursor-pointer"
        >
          Go back to my modules
        </button>
      )}
    </div>
  );
};

const MainLayout: React.FC = () => {
  const { currentUser, isAdmin, isSuperAdmin, isOrgSuperAdmin, isAuthenticated, isLoading } = useAuth();
  const userRole = (currentUser?.role || '').toString().toUpperCase();
  const isBranchAdmin =
    (userRole === 'BRANCH_ADMIN' ||
      userRole === 'BRANCHADMIN' ||
      currentUser?.email?.toLowerCase() === 'branchadmin@gmail.com') &&
    userRole !== 'ORG_ADMIN' &&
    userRole !== 'ORGADMIN' &&
    userRole !== 'ADMIN' &&
    userRole !== 'SUPER_ADMIN' &&
    userRole !== 'SUPERADMIN';
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const dispatch = useDispatch();
  const storedSidebarCollapsed = useSelector((state: RootState) => state.ui.sidebarCollapsed);
  // Small laptops (1024–1279px): the full 264px sidebar leaves too little room for the pages,
  // so it starts as the icon rail there. The toggle still expands it for this session.
  const isCompactDesktop = useMediaQuery('(min-width: 1024px) and (max-width: 1279.98px)');
  const [compactExpanded, setCompactExpanded] = useState(false);
  const isSidebarCollapsed = isCompactDesktop ? !compactExpanded : storedSidebarCollapsed;
  const toggleSidebarCollapse = () => {
    if (isCompactDesktop) setCompactExpanded((v) => !v);
    else dispatch(toggleSidebar());
  };
  const { pathname } = useLocation();
  const mainRef = useRef<HTMLElement>(null);

  const scrollViewportToTop = () => {
    if (mainRef.current) {
      mainRef.current.scrollTop = 0;
      mainRef.current.scrollLeft = 0;
    }
    window.scrollTo(0, 0);
  };

  useLayoutEffect(() => {
    // No page animation on module switch: any fade or shift of the whole content area read as a blink.
    // The switch is shown by the sidebar's slow cross-fade instead.
    scrollViewportToTop();
  }, [pathname]);

  useEffect(() => {
    window.addEventListener('crm:sidebar-navigate', scrollViewportToTop);
    return () => {
      window.removeEventListener('crm:sidebar-navigate', scrollViewportToTop);
    };
  }, []);

  // Quick Action Modal States
  const [quickLeadOpen, setQuickLeadOpen] = useState(false);
  const [quickClientOpen, setQuickClientOpen] = useState(false);
  const [quickTaskOpen, setQuickTaskOpen] = useState(false);
  const [quickContentOpen, setQuickContentOpen] = useState(false);
  const multiFirmEnabled = useMultiFirmEnabled();
  const [, setPlanChosen] = useState(false);
  const { isSaleManagement } = useActiveOrgType();
  const { access: planAccess, isInPlan } = usePlanModules();
  const planHomePath = firstPageInPlan(isSaleManagement, planAccess);
  const isDashboardPath = pathname === '/' || pathname === '/sale-management' || pathname === '/sale-management/dashboard';

  if (isLoading) {
    return <AppLoader />;
  }

  if (!isAuthenticated) {
    // Visitors to the home page see the landing page; any other address goes to sign in.
    return pathname === '/' ? <LandingPage /> : <Navigate to="/login" replace />;
  }

  // A new business must choose a plan before it can use the app.
  if (isPlanChoicePending(currentUser, isAdmin)) {
    return <PlanSelection onChosen={() => setPlanChosen(true)} />;
  }

  return (
    <div className="flex h-screen w-full bg-page overflow-hidden font-sans print:block print:h-auto print:overflow-visible print:bg-white">
      {/* Auto-capitalize first letter of text inputs while typing in Sale Management */}
      <SaleManagementAutoCapitalize />

      {/* Primary Left Navigation */}
      <Sidebar
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
        collapsed={isSidebarCollapsed}
        onToggleCollapse={toggleSidebarCollapse}
      />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden print:block print:h-auto print:overflow-visible">
        {/* Top Header */}
        <Header
          onToggleSidebar={() => setIsSidebarOpen((prev) => !prev)}
          onOpenAddLead={() => setQuickLeadOpen(true)}
          onOpenCreateTask={() => setQuickTaskOpen(true)}
          onOpenCreateContent={() => setQuickContentOpen(true)}
        />

        {/* Scrollable Viewport */}
        <main
          ref={mainRef}
          className={`flex-1 overflow-y-auto p-3.5 sm:p-5 lg:p-6 w-full min-w-0 transition-all duration-200 ${
            'max-w-none'
          } print:block print:h-auto print:overflow-visible print:p-0 print:m-0 print:max-w-none`}
        >
          {isSuperAdmin && !isOrgSuperAdmin ? (
            // ==========================================
            // SUPER ADMIN ROUTES:
            // Only Dashboard, Organization, Subscription Plans, Organization Subscriptions
            // ==========================================
            <Routes>
              <Route
                path="/"
                element={<PlatformAdminDashboardView />}
              />
              <Route path="/organization" element={<OrganizationView />} />
              <Route path="/subscription-plans" element={<SubscriptionPlansView />} />
              <Route path="/organization-subscriptions" element={<OrganizationSubscriptionsView />} />
              <Route path="/quotes" element={<QuotesView />} />
              <Route path="/quotes/new" element={<QuotesView initialCreateOpen={true} />} />
<Route path="/quotes/:quoteId/edit" element={<QuotesView initialCreateOpen={true} />} />
<Route path="/quotes/:quoteId/duplicate" element={<QuotesView initialCreateOpen={true} />} />
              <Route path="/proforma" element={<Navigate to="/proforma/invoices" replace />} />
              <Route path="/proforma/new" element={<NewProformaInvoiceView />} />
              <Route path="/proforma/invoices" element={<ProformaInvoicesView />} />
              <Route path="/customers" element={<InvoicesView />} />
              <Route path="/sales" element={<Navigate to="/sales/new" replace />} />
              <Route path="/sales/new" element={<NewInvoiceView />} />
              <Route path="/sales/invoices" element={<InvoicesView />} />
              <Route path="/reminders" element={<RemindersView />} />
              <Route path="/announcements" element={<AnnouncementsView />} />
              <Route path="/announcements/new" element={<CreateAnnouncementView />} />
              <Route path="/announcements/templates" element={<AnnouncementTemplatesView />} />
              <Route path="/settings" element={<SettingsView />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          ) : !isInPlan(pathname) ? (
            // Everyone lands on the dashboard after signing in: without it, start on the first allowed page
            isDashboardPath && planHomePath ? (
              <Navigate to={planHomePath} replace />
            ) : (
              <ModuleNotInPlan planName={planAccess?.planName} homePath={planHomePath} />
            )
          ) : (
            // ==========================================
            // ADMIN & STAFF ROUTES (UNCHANGED)
            // Plus Organization for Org Super Admin
            // ==========================================
            <Routes>
              <Route
                path="/"
                element={
                  <DashboardView
                    onOpenAddLead={() => setQuickLeadOpen(true)}
                    onOpenAddClient={() => setQuickClientOpen(true)}
                    onOpenCreateTask={() => setQuickTaskOpen(true)}
                    onOpenCreateContent={() => setQuickContentOpen(true)}
                  />
                }
              />
              <Route path="/organization" element={<OrganizationView />} />
              <Route
                path="/branches"
                element={isBranchAdmin ? <Navigate to="/" replace /> : <BranchesView />}
              />
              <Route
                path="/sale-management/firms"
                element={multiFirmEnabled ? <FirmsView /> : <Navigate to="/sale-management" replace />}
              />
              <Route path="/products" element={<ProductsView />} />
              <Route path="/products/:productId" element={<ProductsView />} />
              <Route
                path="/leads"
                element={
                  <LeadsView
                    initialCreateOpen={quickLeadOpen}
                    initialCreateClientOpen={quickClientOpen}
                    onCloseInitialCreate={() => {
                      setQuickLeadOpen(false);
                      setQuickClientOpen(false);
                    }}
                  />
                }
              />
              <Route path="/quotes" element={<QuotesView />} />
              <Route path="/quotes/new" element={<QuotesView initialCreateOpen={true} />} />
<Route path="/quotes/:quoteId/edit" element={<QuotesView initialCreateOpen={true} />} />
<Route path="/quotes/:quoteId/duplicate" element={<QuotesView initialCreateOpen={true} />} />
              <Route path="/proforma" element={<Navigate to="/proforma/invoices" replace />} />
              <Route path="/proforma/new" element={<NewProformaInvoiceView />} />
              <Route path="/proforma/invoices" element={<ProformaInvoicesView />} />
              <Route path="/customers" element={<InvoicesView />} />
              <Route path="/sales" element={<Navigate to="/sales/new" replace />} />
              <Route path="/sales/new" element={<NewInvoiceView />} />
              <Route path="/sales/invoices" element={<InvoicesView />} />
              <Route
                path="/content"
                element={
                  <ContentPlannerView
                    initialCreateOpen={quickContentOpen}
                    onCloseInitialCreate={() => setQuickContentOpen(false)}
                  />
                }
              />
              <Route
                path="/tasks"
                element={
                  <TasksView
                    initialCreateOpen={quickTaskOpen}
                    onCloseInitialCreate={() => setQuickTaskOpen(false)}
                  />
                }
              />
              <Route path="/payments" element={<PaymentsView />} />
              <Route path="/subscriptions" element={<SubscriptionsView />} />
              <Route path="/reminders" element={<RemindersView />} />
              <Route path="/announcements" element={<InboxAnnouncementsView />} />
              <Route path="/ai-copilot" element={<AiCopilotView />} />

              {/* Admin Protected Views */}
              <Route
                path="/employees"
                element={isAdmin ? <EmployeesView /> : <Navigate to="/" replace />}
              />
              <Route
                path="/reports"
                element={isAdmin ? <ReportsView /> : <Navigate to="/" replace />}
              />

              {/* Sale Management - Dashboard */}
              <Route
                path="/sale-management/dashboard"
                element={<DashboardView />}
              />
              <Route
                path="/sale-management"
                element={<DashboardView />}
              />

              {/* Sale Management - Inventory */}
              <Route
                path="/sale-management/inventory/category"
                element={<CategoryView />}
              />
              <Route
                path="/sale-management/inventory/subcategory"
                element={<SubcategoryView />}
              />
              <Route
                path="/sale-management/inventory/products"
                element={<InventoryProductsView />}
              />
              <Route
                path="/sale-management/inventory/stocks"
                element={<StocksView />}
              />
              <Route
                path="/sale-management/inventory/report"
                element={<Navigate to="/sale-management/reports" replace />}
              />

              {/* Sale Management - Sales Hub */}
              <Route
                path="/sale-management/sales/customer"
                element={<CustomerView />}
              />
              <Route
                path="/sale-management/sales/sales-representative"
                element={<SalesRepresentativeView />}
              />
              <Route
                path="/sale-management/sales/sales-representatives"
                element={<SalesRepresentativeView />}
              />
              <Route
                path="/sale-management/sales/sale"
                element={<SalesView />}
              />
              <Route
                path="/sale-management/sales/quotation"
                element={<EstimateQuotationView />}
              />
              <Route
                path="/sale-management/sales/estimate"
                element={<EstimateQuotationView />}
              />
              <Route
                path="/sale-management/sales/proforma"
                element={<ProformaInvoiceView />}
              />
              <Route
                path="/sale-management/sales/proforma/new"
                element={<ProformaInvoiceView initialMode="form" />}
              />
              <Route
                path="/sale-management/sales/sale-order"
                element={<SaleOrderView />}
              />
              <Route
                path="/sale-management/sales/order"
                element={<SaleOrderView />}
              />
              <Route
                path="/sale-management/sales/order/new"
                element={<SaleOrderView initialMode="form" />}
              />
              <Route
                path="/sale-management/sales/delivery-challan"
                element={<DeliveryChallanView />}
              />
              <Route
                path="/sale-management/sales/challan"
                element={<DeliveryChallanView />}
              />
              <Route
                path="/sale-management/sales/challan/new"
                element={<DeliveryChallanView initialMode="form" />}
              />
              <Route
                path="/sale-management/sales/payment-in"
                element={<PaymentInView />}
              />
              <Route
                path="/sale-management/sales/payment"
                element={<PaymentInView />}
              />
              <Route
                path="/sale-management/sales/return"
                element={<SalesReturnView />}
              />
              <Route
                path="/sale-management/sales/collections"
                element={<CollectionsView />}
              />
              <Route
                path="/sale-management/sales/collection"
                element={<CollectionsView />}
              />
              <Route
                path="/sale-management/sales/customer-assignments"
                element={<Navigate to="/sale-management/sales/collections" replace />}
              />
              <Route
                path="/sale-management/sales/invoice-assignments"
                element={<Navigate to="/sale-management/sales/collections" replace />}
              />
              <Route
                path="/sale-management/sales/follow-ups"
                element={<Navigate to="/sale-management/sales/collections" replace />}
              />
              <Route
                path="/sale-management/sales/report"
                element={<Navigate to="/sale-management/reports" replace />}
              />

              {/* Sale Management - Purchase */}
              <Route
                path="/sale-management/purchase/supplier"
                element={<SupplierView />}
              />
              <Route
                path="/sale-management/purchase/request"
                element={<PurchaseRequestView />}
              />
              <Route
                path="/sale-management/purchase/purchase"
                element={<PurchaseOrderView />}
              />
              <Route
                path="/sale-management/purchase/return"
                element={<PurchaseReturnView />}
              />
              <Route
                path="/sale-management/purchase/payment-out"
                element={<PaymentOutView />}
              />
              <Route
                path="/sale-management/purchase/expense"
                element={<ExpenseView />}
              />

              {/* Sale Management - Common Reports Hub */}
              <Route
                path="/sale-management/reports"
                element={<SaleManagementReportsView />}
              />

              {/* Sale Management - Cash & Bank Suite */}
              <Route
                path="/sale-management/cash-bank/accounts"
                element={<BankAccountsView />}
              />
              <Route
                path="/sale-management/cash-bank/cash"
                element={<CashInHandView />}
              />

              {/* Legacy Pending Dues -> Redirect to Native Collections Module */}
              <Route
                path="/pending-dues"
                element={<Navigate to="/sale-management/sales/collections" replace />}
              />

              <Route
                path="/settings"
                element={isAdmin ? <SettingsView /> : <Navigate to="/" replace />}
              />

              {/* Fallback */}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          )}
        </main>
      </div>
    </div>
  );
};

const AppRoutes: React.FC = () => {
  const { isAuthenticated, isLoading } = useAuth();
  const [booted, setBooted] = useState(!isLoading);
  if (!booted && !isLoading) setBooted(true);

  // The opening splash (public/app-splash.js) is already covering the first login check.
  if (!booted && isLoading) return null;

  if (isLoading) {
    return <AppLoader />;
  }

  return (
    <Suspense fallback={<AppLoader />}>
      <Routes>
        <Route
          path="/login"
          element={isAuthenticated ? <Navigate to="/" replace /> : <LoginView />}
        />
        <Route path="/*" element={<MainLayout />} />
      </Routes>
    </Suspense>
  );
};

export default function App() {
  return (
    <Provider store={store}>
      <CustomThemeProvider>
        <AuthProvider>
          <BrowserRouter>
            <AppRoutes />
            <SnackbarHost />
            <DialogHost />
          </BrowserRouter>
          <AppSplash />
        </AuthProvider>
      </CustomThemeProvider>
    </Provider>
  );
}
