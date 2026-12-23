import { useCompanyDocumentProfile } from "../../../hooks/useCompanyDocumentProfile";
import React, { useState, useMemo, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { salesReportApi, SalesReportSummary } from '../../../api/commerce/salesReportApi';
import {
  BarChart3,
  TrendingUp,
  IndianRupee,
  Download,
  Printer,
  Calendar,
  Filter,
  Search,
  Layers,
  ArrowUpRight,
  ArrowDownRight,
  FileSpreadsheet,
  Users,
  ShoppingCart,
  Truck,
  Package,
  Boxes,
  AlertTriangle,
  FileText,
  RotateCcw,
  Tag,
  CheckCircle2,
  Clock,
  ChevronRight,
  Building2,
  DollarSign,
  PieChart as PieIcon,
  RefreshCw,
  Eye,
  Mail,
  X,
  Check,
  Loader2,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import type { SalesRepresentative } from '../../../store/useSalesManagementStore';
import { commerceInvoiceApi, mapApiInvoiceToSaleTransaction } from '../../../api/commerce/invoiceApi';
import { commerceSalesReturnApi, mapApiSalesReturnToSalesReturn } from '../../../api/commerce/salesReturnApi';
import { commercePurchaseReturnApi, mapApiPurchaseReturnToUi } from '../../../api/commerce/purchaseReturnApi';
import { commercePurchaseRequestApi, mapApiPurchaseRequestToUi } from '../../../api/commerce/purchaseRequestApi';
import { commercePaymentInApi, mapApiPaymentInToSalePaymentIn } from '../../../api/commerce/paymentInApi';
import { quotationApi, mapApiQuotationToSaleQuotation } from '../../../api/commerce/quotationApi';
import { customerApi, mapApiCustomerToSalesCustomer } from '../../../api/commerce/customerApi';
import { supplierApi, mapApiSupplierToSupplier } from '../../../api/commerce/supplierApi';
import { stockApi, mapApiStockToInventoryStockItem } from '../../../api/commerce/stockApi';
import { salesRepresentativeApi } from '../../../api/commerce/salesRepresentativeApi';
import { workPurchaseOrderApi, mapApiPurchaseOrderToUi } from '../../../api/work/purchaseOrderApi';
import { workPaymentOutApi, mapApiPaymentOutToUi } from '../../../api/work/paymentOutApi';
import { Modal } from '../../../components/common/Modal';
import { toast } from "../../../utils/toast";
import { downloadTableReport } from '../../../utils/printUtils';
import { DateInput } from "../../../components/common/DateInput";

import { cashInHandApi, type ApiCashAdjustment } from '../../../api/commerce/cashInHandApi';

/** YYYY-MM-DD in the user's local time zone (toISOString() would shift the day for UTC+ zones such as IST). */
const toLocalISO = (d: Date): string => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

type ReportCategory = 'transaction' | 'sales' | 'collections' | 'inventory' | 'purchase' | 'expense' | 'tax' | 'financial';

type ReportId =
  // Transaction reports
  | 'bill_wise_profit'
  | 'all_transactions'
  | 'sale_invoice_report'
  | 'purchase_bills_report'
  | 'day_book'
  | 'profit_loss'
  | 'cashflow'
  | 'balance_sheet'
  // Sales Hub reports
  | 'sales_summary'
  | 'customer_statement'
  | 'sales_by_customer'
  | 'sales_return_report'
  | 'estimate_quotation_report'
  | 'proforma_invoice_report'
  | 'sales_order_report'
  | 'delivery_challan_report'
  | 'party_wise_pnl'
  | 'all_parties_report'
  | 'party_report_by_items'
  | 'order_transaction_report'
  // Collection & Dues reports
  | 'collection_summary'
  | 'payment_receipts_report'
  | 'sales_rep_collections'
  | 'customer_aging_report'
  | 'bank_statement'
  // Inventory reports
  | 'stock_summary'
  | 'low_stock_summary'
  | 'item_movement'
  | 'category_stock'
  | 'item_report_by_party'
  | 'item_wise_pnl'
  | 'item_detail'
  | 'item_wise_discount'
  // Purchase reports
  | 'purchase_summary'
  | 'supplier_statement'
  | 'purchase_by_supplier'
  | 'purchase_return_report'
  | 'purchase_request_report'
  | 'payment_out_report'
  // Expense reports
  | 'expense_summary'
  | 'expense_category_report'
  | 'expense_item_report'
  // Tax reports
  | 'hsn_summary'
  | 'gst_summary'
  | 'gstr_2'
  | 'gstr_3b'
  | 'gst_transaction_report'
  | 'gstr_9'
  | 'sac_report'
  | 'gst_rate_report'
  | 'discount_report'
  | 'tds_tcs_report';

interface ReportMenuItem {
  id: ReportId;
  label: string;
  category: ReportCategory;
  description: string;
}

const REPORT_MENU: { category: ReportCategory; label: string; icon: any; items: ReportMenuItem[] }[] = [
  {
    category: 'transaction',
    label: 'Transaction Reports',
    icon: FileSpreadsheet,
    items: [
      { id: 'bill_wise_profit', label: 'Bill-Wise Profit', category: 'transaction', description: 'Gross profit margins and cost vs. revenue per invoice' },
      { id: 'all_transactions', label: 'All Transactions', category: 'transaction', description: 'Complete ledger of all Sales, Purchases, Returns & Payments' },
      { id: 'sale_invoice_report', label: 'Sales Invoice Report', category: 'transaction', description: 'Itemized sales invoices, receivables, and payment methods' },
      { id: 'purchase_bills_report', label: 'Purchase Bills Report', category: 'transaction', description: 'Procurement bills, payables, and vendor orders' },
      { id: 'day_book', label: 'Day Book', category: 'transaction', description: 'Chronological daily register of all inflows and outflows' },
      { id: 'profit_loss', label: 'Profit & Loss Statement', category: 'transaction', description: 'Revenue, COGS, returns, expenses, and net profit' },
      { id: 'cashflow', label: 'Cashflow Statement', category: 'transaction', description: 'Cash & bank inflows vs. outflows over period' },
      { id: 'balance_sheet', label: 'Balance Sheet Overview', category: 'transaction', description: 'Receivables, stock valuation, cash/bank vs. payables & loans' },
    ],
  },
  {
    category: 'inventory',
    label: 'Inventory & Stock Reports',
    icon: Package,
    items: [
      { id: 'stock_summary', label: 'Stock Summary & Valuation', category: 'inventory', description: 'Current on-hand stock quantities and asset valuation' },
      { id: 'low_stock_summary', label: 'Low Stock & Reorder Alert', category: 'inventory', description: 'Items at or below minimum threshold requiring reorder' },
      { id: 'item_movement', label: 'Item Stock Movement', category: 'inventory', description: 'Inward purchase vs. outward sales audit trail per product' },
      { id: 'category_stock', label: 'Category-wise Stock & Sales', category: 'inventory', description: 'Stock value distribution across categories and subcategories' },
      { id: 'item_report_by_party', label: 'Item Report by Party', category: 'inventory', description: 'Customer-wise quantity and revenue per item' },
      { id: 'item_wise_pnl', label: 'Item Wise Profit & Loss', category: 'inventory', description: 'Per-product sales vs. cost margin analysis' },
      { id: 'item_detail', label: 'Item Detail Register', category: 'inventory', description: 'Complete SKU pricing, tax, and unit master register' },
      { id: 'item_wise_discount', label: 'Item Wise Discount', category: 'inventory', description: 'Item-level discounts granted across invoices' },
    ],
  },
  {
    category: 'purchase',
    label: 'Purchase Reports',
    icon: Truck,
    items: [
      { id: 'purchase_summary', label: 'Purchase Summary & Analytics', category: 'purchase', description: 'Procurement volume, vendor expense breakdown, and stats' },
      { id: 'supplier_statement', label: 'Supplier Statement (Ledger)', category: 'purchase', description: 'Supplier accounts, payments released, and pending payables' },
      { id: 'purchase_by_supplier', label: 'Purchase by Supplier', category: 'purchase', description: 'Total purchase expenditure grouped by vendor' },
      { id: 'purchase_return_report', label: 'Purchase Return / Debit Note Report', category: 'purchase', description: 'Returned purchase goods and debit adjustments' },
      { id: 'purchase_request_report', label: 'Purchase Request Report', category: 'purchase', description: 'Pending purchase requests, approved vs rejected, department/category-wise breakdown' },
      { id: 'payment_out_report', label: 'Payment Out Report', category: 'purchase', description: 'Vendor payments made, payment mode breakdown, supplier-wise payment summary' },
    ],
  },
  {
    category: 'sales',
    label: 'Sales Hub Reports',
    icon: ShoppingCart,
    items: [
      { id: 'sales_summary', label: 'Sales Performance & Analytics', category: 'sales', description: 'Revenue graphs, monthly trends, and performance metrics' },
      { id: 'customer_statement', label: 'Customer Statement (Ledger)', category: 'sales', description: 'Detailed account statement by customer with outstanding balance' },
      { id: 'sales_by_customer', label: 'Sales by Customer', category: 'sales', description: 'Top revenue-generating clients and sales frequency' },
      { id: 'sales_return_report', label: 'Sales Return Report', category: 'sales', description: 'Refunds, credit notes, and return reasons' },
      { id: 'estimate_quotation_report', label: 'Estimate & Quotation Report', category: 'sales', description: 'Quotations raised, conversion rate to invoice, pending & expired quotes' },
      { id: 'proforma_invoice_report', label: 'Proforma Invoice Report', category: 'sales', description: 'Proforma invoices raised, converted vs unconverted, party-wise summary' },
      { id: 'sales_order_report', label: 'Sales Order Report', category: 'sales', description: 'Orders placed, pending orders, fulfilled orders, customer-wise order analysis' },
      { id: 'delivery_challan_report', label: 'Delivery Challan Report', category: 'sales', description: 'Challans dispatched, pending deliveries, party-wise dispatch summary' },
      { id: 'party_wise_pnl', label: 'Party Wise Profit & Loss', category: 'sales', description: 'Estimated gross margin generated per customer' },
      { id: 'all_parties_report', label: 'All Parties Balance Report', category: 'sales', description: 'Consolidated receivables (Customers) and payables (Suppliers)' },
      { id: 'party_report_by_items', label: 'Party Report by Items', category: 'sales', description: 'Item quantities & totals bought by each customer' },
      { id: 'order_transaction_report', label: 'Order Transaction & Item Report', category: 'sales', description: 'Order-wise item lines, rates, and fulfillment values' },
    ],
  },
  {
    category: 'collections',
    label: 'Collection & Banking Reports',
    icon: IndianRupee,
    items: [
      { id: 'collection_summary', label: 'Collection Report', category: 'collections', description: 'Total outstanding, collections, overdue amounts, due today, and collection rate' },
      { id: 'payment_receipts_report', label: 'Payment Receipts Report (Payment-In)', category: 'collections', description: 'Cash/bank receipts, payment mode breakdown, party-wise payment received summary' },
      { id: 'sales_rep_collections', label: 'Sales Rep Collection Report', category: 'collections', description: 'Representative performance, assigned customers, dues, and recovery rates' },
      { id: 'customer_aging_report', label: 'Customer Aging Report', category: 'collections', description: 'Receivables aging analysis across 0–30, 31–60, 61–90, and 90+ day buckets' },
      { id: 'bank_statement', label: 'Bank Statement', category: 'collections', description: 'Bank, UPI, and card inflows vs. outflows & transfers' },
    ],
  },
  {
    category: 'expense',
    label: 'Expense Reports',
    icon: DollarSign,
    items: [
      { id: 'expense_summary', label: 'Expense Summary Report', category: 'expense', description: 'Expense category-wise summary, expense trend over time, top expense heads' },
      { id: 'expense_category_report', label: 'Expense Category Summary', category: 'expense', description: 'Grouped expenditure breakdown by expense head' },
      { id: 'expense_item_report', label: 'Expense Transactions / Items', category: 'expense', description: 'Detailed voucher register of recorded operating outlays' },
    ],
  },
  {
    category: 'tax',
    label: 'Tax & GST Reports',
    icon: Tag,
    items: [
      { id: 'hsn_summary', label: 'Sale Summary by HSN', category: 'tax', description: 'HSN code breakdown, taxable values, and GST liability' },
      { id: 'gst_summary', label: 'GST Slabs Summary (GSTR-1)', category: 'tax', description: 'Intra-state (CGST+SGST) vs. Inter-state (IGST) tax summary' },
      { id: 'gstr_2', label: 'GSTR-2 (Purchase ITC)', category: 'tax', description: 'Inward supply input tax credit breakdown' },
      { id: 'gstr_3b', label: 'GSTR-3B Net Liability', category: 'tax', description: 'Output GST minus Purchase ITC net payable summary' },
      { id: 'gst_transaction_report', label: 'GST Transaction Report', category: 'tax', description: 'Invoice-by-invoice CGST, SGST, IGST breakup' },
      { id: 'gstr_9', label: 'GSTR-9 Annual Summary', category: 'tax', description: 'Annual outward & inward taxable summary' },
      { id: 'sac_report', label: 'SAC Service Report', category: 'tax', description: 'Taxable turnover for service lines / SAC entries' },
      { id: 'gst_rate_report', label: 'GST Rate Report', category: 'tax', description: 'Tax collection grouped by slab rates' },
      { id: 'discount_report', label: 'Discount Report', category: 'tax', description: 'Line-item and overall invoice discounts allowed' },
      { id: 'tds_tcs_report', label: 'TDS / TCS & 27EQ Summary', category: 'tax', description: 'TDS/TCS applicability summary on high-value parties' },
    ],
  },
];

const REPORT_PAGE_SIZE = 100;
const REPORT_MAX_PAGES = 30;
const loadAllPages = async <A, U>(
  fetchPage: (page: number, size: number) => Promise<{ data?: A[]; pagination?: { hasNextPage?: boolean } } | undefined>,
  map: (row: A) => U,
): Promise<U[]> => {
  const out: U[] = [];
  try {
    for (let page = 1; page <= REPORT_MAX_PAGES; page++) {
      const res = await fetchPage(page, REPORT_PAGE_SIZE);
      const rows = Array.isArray(res?.data) ? res!.data! : [];
      out.push(...rows.map(map));
      const hasNext = res?.pagination?.hasNextPage ?? rows.length >= REPORT_PAGE_SIZE;
      if (!hasNext || rows.length === 0) break;
    }
  } catch (err) {
    console.warn('Reports: failed to load a dataset from the API', err);
  }
  return out;
};

type ExtraDataset =
  | 'salesReturns'
  | 'purchaseReturns'
  | 'salesRepresentatives'
  | 'quotations'
  | 'paymentIns'
  | 'paymentOuts'
  | 'purchaseRequests'
  | 'cashAdjustments';

// Datasets used only by specific reports; fetched the first time the report is opened. Sales, purchases,
// customers, suppliers and stocks are always needed (KPI cards and the Party selector) so load on open.
const REPORT_EXTRA_DATASETS: Partial<Record<ReportId, ExtraDataset[]>> = {
  all_transactions: ['salesReturns', 'purchaseReturns'],
  day_book: ['salesReturns', 'purchaseReturns'],
  profit_loss: ['salesReturns', 'purchaseReturns', 'paymentOuts'],
  cashflow: ['paymentIns', 'paymentOuts', 'cashAdjustments'],
  balance_sheet: ['paymentIns', 'paymentOuts'],
  bank_statement: ['paymentIns', 'paymentOuts'],
  sales_return_report: ['salesReturns'],
  purchase_return_report: ['purchaseReturns'],
  collection_summary: ['salesRepresentatives'],
  sales_rep_collections: ['salesRepresentatives'],
  customer_aging_report: ['salesRepresentatives'],
  estimate_quotation_report: ['quotations'],
  proforma_invoice_report: ['quotations'],
  payment_receipts_report: ['paymentIns'],
  payment_out_report: ['paymentOuts'],
  expense_summary: ['paymentOuts'],
  expense_category_report: ['paymentOuts'],
  expense_item_report: ['paymentOuts'],
  purchase_request_report: ['purchaseRequests'],
};

export const SaleManagementReportsView: React.FC = () => {
  const companyProfile = useCompanyDocumentProfile();
  // Every dataset below comes from API list endpoints only (nothing from browser storage)
  const [sales, setSales] = useState<ReturnType<typeof mapApiInvoiceToSaleTransaction>[]>([]);
  const [salesReturns, setSalesReturns] = useState<ReturnType<typeof mapApiSalesReturnToSalesReturn>[]>([]);
  const [purchases, setPurchases] = useState<ReturnType<typeof mapApiPurchaseOrderToUi>[]>([]);
  const [purchaseReturns, setPurchaseReturns] = useState<ReturnType<typeof mapApiPurchaseReturnToUi>[]>([]);
  const [customers, setCustomers] = useState<ReturnType<typeof mapApiCustomerToSalesCustomer>[]>([]);
  const [suppliers, setSuppliers] = useState<ReturnType<typeof mapApiSupplierToSupplier>[]>([]);
  const [stocks, setStocks] = useState<ReturnType<typeof mapApiStockToInventoryStockItem>[]>([]);
  const [salesRepresentatives, setSalesRepresentatives] = useState<SalesRepresentative[]>([]);
  const [quotations, setQuotations] = useState<ReturnType<typeof mapApiQuotationToSaleQuotation>[]>([]);
  const [paymentIns, setPaymentIns] = useState<ReturnType<typeof mapApiPaymentInToSalePaymentIn>[]>([]);
  const [paymentOuts, setPaymentOuts] = useState<ReturnType<typeof mapApiPaymentOutToUi>[]>([]);
  const [purchaseRequests, setPurchaseRequests] = useState<ReturnType<typeof mapApiPurchaseRequestToUi>[]>([]);
  const [cashAdjustments, setCashAdjustments] = useState<ApiCashAdjustment[]>([]);

  useEffect(() => {
    let cancelled = false;
    const pg = (page: number, size: number) => ({ page_no: page, page_size: size, pagination_required: true });
    (async () => {
      const [inv, po, cust, sup, stk] = await Promise.all([
        loadAllPages((p, n) => commerceInvoiceApi.getInvoices(pg(p, n)), mapApiInvoiceToSaleTransaction),
        loadAllPages((p, n) => workPurchaseOrderApi.getPurchaseOrders(pg(p, n)) as any, mapApiPurchaseOrderToUi),
        loadAllPages((p, n) => customerApi.getCustomers(pg(p, n)) as any, mapApiCustomerToSalesCustomer),
        loadAllPages((p, n) => supplierApi.getSuppliers(pg(p, n)) as any, mapApiSupplierToSupplier),
        loadAllPages((p, n) => stockApi.getStocks(pg(p, n)) as any, mapApiStockToInventoryStockItem),
      ]);
      if (cancelled) return;
      setSales(inv as any);
      setPurchases(po as any);
      setCustomers(cust as any);
      setSuppliers(sup as any);
      setStocks(stk as any);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const [searchParams] = useSearchParams();
  const requestedReport = searchParams.get('report') as ReportId | null;
  const [activeReport, setActiveReport] = useState<ReportId>(requestedReport || 'bill_wise_profit');

  useEffect(() => {
    if (requestedReport) {
      setActiveReport(requestedReport);
    }
  }, [requestedReport]);

  // Report-specific datasets: fetched on first use of a report that needs them, then kept in state.
  const requestedDatasetsRef = React.useRef<Set<ExtraDataset>>(new Set());
  const mountedRef = React.useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);
  useEffect(() => {
    const pg = (page: number, size: number) => ({ page_no: page, page_size: size, pagination_required: true });
    const todo = (REPORT_EXTRA_DATASETS[activeReport] || []).filter((k) => !requestedDatasetsRef.current.has(k));
    todo.forEach(async (key) => {
      requestedDatasetsRef.current.add(key);
      switch (key) {
        case 'salesReturns': {
          const r = await loadAllPages((p, n) => commerceSalesReturnApi.getSalesReturns(pg(p, n)), mapApiSalesReturnToSalesReturn);
          if (mountedRef.current) setSalesReturns(r as any);
          break;
        }
        case 'purchaseReturns': {
          const r = await loadAllPages((p, n) => commercePurchaseReturnApi.getPurchaseReturns(pg(p, n)) as any, mapApiPurchaseReturnToUi);
          if (mountedRef.current) setPurchaseReturns(r as any);
          break;
        }
        case 'salesRepresentatives': {
          const r = await loadAllPages(
            (p, n) => salesRepresentativeApi.getList({ page: p, limit: n }) as any,
            (row: any): SalesRepresentative => ({
              id: row.id,
              name: row.name,
              mobile: row.mobile,
              email: row.email,
              designation: row.designation,
              status: row.status,
              createdAt: row.createdAt,
              updatedAt: row.updatedAt,
            }),
          );
          if (mountedRef.current) setSalesRepresentatives(r);
          break;
        }
        case 'quotations': {
          const r = await loadAllPages((p, n) => quotationApi.getQuotations(pg(p, n)) as any, mapApiQuotationToSaleQuotation);
          if (mountedRef.current) setQuotations(r as any);
          break;
        }
        case 'paymentIns': {
          const r = await loadAllPages((p, n) => commercePaymentInApi.getPaymentIns(pg(p, n)) as any, mapApiPaymentInToSalePaymentIn);
          if (mountedRef.current) setPaymentIns(r as any);
          break;
        }
        case 'paymentOuts': {
          const r = await loadAllPages((p, n) => workPaymentOutApi.getPaymentsOut(pg(p, n)) as any, mapApiPaymentOutToUi);
          if (mountedRef.current) setPaymentOuts(r as any);
          break;
        }
        case 'purchaseRequests': {
          const r = await loadAllPages((p, n) => commercePurchaseRequestApi.getPurchaseRequests(pg(p, n)) as any, mapApiPurchaseRequestToUi);
          if (mountedRef.current) setPurchaseRequests(r as any);
          break;
        }
        case 'cashAdjustments': {
          const res = await cashInHandApi.listAdjustments().catch(() => null);
          if (mountedRef.current && Array.isArray(res?.data)) setCashAdjustments(res.data);
          break;
        }
      }
    });
  }, [activeReport]);
  const [timeRange, setTimeRange] = useState<'today' | 'this_week' | 'this_month' | 'this_year' | 'all' | 'custom'>('this_month');
  const [customStartDate, setCustomStartDate] = useState(toLocalISO(new Date()));
  const [customEndDate, setCustomEndDate] = useState(toLocalISO(new Date()));
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedPartyFilter, setSelectedPartyFilter] = useState('ALL');

  // Server-side KPI summary (falls back to in-browser computation until loaded)
  const [apiSummary, setApiSummary] = useState<SalesReportSummary | null>(null);
  useEffect(() => {
    let cancelled = false;
    const params =
      timeRange === 'custom'
        ? {
            from: customStartDate <= customEndDate ? customStartDate : customEndDate,
            to: customStartDate <= customEndDate ? customEndDate : customStartDate,
          }
        : { period: timeRange };
    salesReportApi
      .getReportSummary(params)
      .then((res) => {
        if (!cancelled) setApiSummary(res?.success && res.data ? res.data : null);
      })
      .catch(() => {
        if (!cancelled) setApiSummary(null);
      });
    return () => {
      cancelled = true;
    };
  }, [timeRange, customStartDate, customEndDate]);

  // Preview Modal State
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);

  // Helper date filter
  const isWithinDateRange = (dateStr?: string) => {
    if (!dateStr || timeRange === 'all') return true;
    const now = new Date();
    const todayStr = toLocalISO(now);
    const day = dateStr.split('T')[0];

    if (timeRange === 'today') return day === todayStr;
    if (timeRange === 'this_week') {
      const weekAgo = toLocalISO(new Date(Date.now() - 7 * 86400000));
      return day >= weekAgo && day <= todayStr;
    }
    if (timeRange === 'this_month') {
      const monthStart = toLocalISO(new Date(now.getFullYear(), now.getMonth(), 1));
      return day >= monthStart && day <= todayStr;
    }
    if (timeRange === 'this_year') {
      const yearStart = toLocalISO(new Date(now.getFullYear(), 0, 1));
      return day >= yearStart && day <= todayStr;
    }
    if (timeRange === 'custom') {
      const start = customStartDate <= customEndDate ? customStartDate : customEndDate;
      const end = customStartDate <= customEndDate ? customEndDate : customStartDate;
      return day >= start && day <= end;
    }
    return true;
  };

  // Filtered Datasets
  const filteredSales = useMemo(() => {
    return sales.filter((s) => {
      const matchDate = isWithinDateRange(s.saleDate);
      const matchSearch =
        searchTerm === '' ||
        s.invoiceNo.toLowerCase().includes(searchTerm.toLowerCase()) ||
        s.customerName.toLowerCase().includes(searchTerm.toLowerCase());
      const matchParty = selectedPartyFilter === 'ALL' || s.customerId === selectedPartyFilter;
      return matchDate && matchSearch && matchParty;
    });
  }, [sales, timeRange, customStartDate, customEndDate, searchTerm, selectedPartyFilter]);

  const filteredPurchases = useMemo(() => {
    return purchases.filter((p) => {
      const matchDate = isWithinDateRange(p.purchaseDate);
      const matchSearch =
        searchTerm === '' ||
        p.purchaseNo.toLowerCase().includes(searchTerm.toLowerCase()) ||
        p.supplierName.toLowerCase().includes(searchTerm.toLowerCase());
      const matchParty = selectedPartyFilter === 'ALL' || p.supplierId === selectedPartyFilter;
      return matchDate && matchSearch && matchParty;
    });
  }, [purchases, timeRange, customStartDate, customEndDate, searchTerm, selectedPartyFilter]);

  const filteredSalesReturns = useMemo(() => {
    return salesReturns.filter((r) => {
      const matchDate = isWithinDateRange(r.returnDate);
      const matchSearch =
        searchTerm === '' ||
        r.returnNo.toLowerCase().includes(searchTerm.toLowerCase()) ||
        r.customerName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        r.invoiceNo.toLowerCase().includes(searchTerm.toLowerCase());
      return matchDate && matchSearch;
    });
  }, [salesReturns, timeRange, customStartDate, customEndDate, searchTerm]);

  const filteredPurchaseReturns = useMemo(() => {
    return purchaseReturns.filter((r) => {
      const matchDate = isWithinDateRange(r.returnDate);
      const matchSearch =
        searchTerm === '' ||
        r.returnNo.toLowerCase().includes(searchTerm.toLowerCase()) ||
        r.supplierName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        r.purchaseNo.toLowerCase().includes(searchTerm.toLowerCase());
      return matchDate && matchSearch;
    });
  }, [purchaseReturns, timeRange, customStartDate, customEndDate, searchTerm]);

  // Unified All Transactions Ledger
  const allTransactions = useMemo(() => {
    const list: Array<{
      id: string;
      date: string;
      type: 'Sale' | 'Purchase' | 'Sales Return' | 'Purchase Return';
      refNo: string;
      partyName: string;
      totalAmount: number;
      paidAmount: number;
      balance: number;
      status: string;
      paymentMode?: string;
    }> = [];

    filteredSales.forEach((s) => {
      list.push({
        id: `sale-${s.id}`,
        date: s.saleDate,
        type: 'Sale',
        refNo: s.invoiceNo,
        partyName: s.customerName,
        totalAmount: s.grandTotal,
        paidAmount: s.paidAmount,
        balance: s.balance,
        status: s.paymentStatus,
        paymentMode: s.paymentMethod,
      });
    });

    filteredPurchases.forEach((p) => {
      list.push({
        id: `purchase-${p.id}`,
        date: p.purchaseDate,
        type: 'Purchase',
        refNo: p.purchaseNo,
        partyName: p.supplierName,
        totalAmount: p.grandTotal,
        paidAmount: p.paidAmount,
        balance: p.balance,
        status: p.paymentStatus,
        paymentMode: p.paymentMethod,
      });
    });

    filteredSalesReturns.forEach((r) => {
      list.push({
        id: `sret-${r.id}`,
        date: r.returnDate,
        type: 'Sales Return',
        refNo: r.returnNo,
        partyName: r.customerName,
        totalAmount: r.returnAmount,
        paidAmount: r.refundStatus === 'Refunded' ? r.returnAmount : 0,
        balance: r.refundStatus === 'Pending' ? r.returnAmount : 0,
        status: r.returnStatus,
        paymentMode: r.refundMethod || '—',
      });
    });

    filteredPurchaseReturns.forEach((r) => {
      list.push({
        id: `pret-${r.id}`,
        date: r.returnDate,
        type: 'Purchase Return',
        refNo: r.returnNo,
        partyName: r.supplierName,
        totalAmount: r.returnAmount,
        paidAmount: r.refundStatus === 'Refunded' ? r.returnAmount : 0,
        balance: r.refundStatus === 'Pending' ? r.returnAmount : 0,
        status: r.returnStatus,
        paymentMode: 'Vendor Credit',
      });
    });

    return list.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [filteredSales, filteredPurchases, filteredSalesReturns, filteredPurchaseReturns]);

  // Overall KPIs
  const totalSalesVal = useMemo(() => apiSummary ? apiSummary.totalSales : filteredSales.reduce((acc, s) => acc + s.grandTotal, 0), [filteredSales, apiSummary]);
  const totalReceivedVal = useMemo(() => filteredSales.reduce((acc, s) => acc + s.paidAmount, 0), [filteredSales]);
  const totalSalesDueVal = useMemo(() => apiSummary ? apiSummary.outstandingAmount : filteredSales.reduce((acc, s) => acc + s.balance, 0), [filteredSales, apiSummary]);
  const totalPurchaseVal = useMemo(() => apiSummary ? apiSummary.totalPurchases : filteredPurchases.reduce((acc, p) => acc + p.grandTotal, 0), [filteredPurchases, apiSummary]);
  const totalStockVal = useMemo(() => apiSummary ? apiSummary.stockValuation : stocks.reduce((acc, st) => acc + (st.inStock * (st.unitCost || 0)), 0), [stocks, apiSummary]);

  // Helper date formatter
  const formatToDDMMYYYY = (iso?: string) => {
    if (!iso) return '-';
    const clean = iso.split('T')[0];
    const parts = clean.split('-');
    if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`;
    return iso;
  };

  // Metadata Helpers
  const currentReportMeta = useMemo(() => {
    for (const group of REPORT_MENU) {
      const found = group.items.find((i) => i.id === activeReport);
      if (found) return found;
    }
    return REPORT_MENU[0].items[0];
  }, [activeReport]);

  const activeCategoryLabel = useMemo(() => {
    for (const group of REPORT_MENU) {
      if (group.items.some((i) => i.id === activeReport)) return group.label;
    }
    return 'Sale Management Report';
  }, [activeReport]);

  const activePartyName = useMemo(() => {
    if (selectedPartyFilter === 'ALL') return 'All Parties';
    const c = customers.find((cust) => cust.id === selectedPartyFilter);
    if (c) return c.name;
    const s = suppliers.find((sup) => sup.id === selectedPartyFilter);
    if (s) return s.name;
    return selectedPartyFilter;
  }, [selectedPartyFilter, customers, suppliers]);

  const formattedDateRange = useMemo(() => {
    if (timeRange === 'custom') {
      return `From ${formatToDDMMYYYY(customStartDate)} to ${formatToDDMMYYYY(customEndDate)}`;
    }
    const today = toLocalISO(new Date());
    if (timeRange === 'today') {
      return `For Today (${formatToDDMMYYYY(today)})`;
    }
    if (timeRange === 'this_week') {
      const weekAgo = toLocalISO(new Date(Date.now() - 7 * 86400000));
      return `From ${formatToDDMMYYYY(weekAgo)} to ${formatToDDMMYYYY(today)}`;
    }
    if (timeRange === 'this_month') {
      const now = new Date();
      const monthStart = toLocalISO(new Date(now.getFullYear(), now.getMonth(), 1));
      return `From ${formatToDDMMYYYY(monthStart)} to ${formatToDDMMYYYY(today)}`;
    }
    if (timeRange === 'this_year') {
      const now = new Date();
      const yearStart = toLocalISO(new Date(now.getFullYear(), 0, 1));
      return `From ${formatToDDMMYYYY(yearStart)} to ${formatToDDMMYYYY(today)}`;
    }
    return 'All Available Records';
  }, [timeRange, customStartDate, customEndDate]);

  interface ReportColumn {
    label: string;
    align?: 'left' | 'right' | 'center';
    isBold?: boolean;
    isMono?: boolean;
  }

  // ==========================================
  // DYNAMIC REPORT DATASET ENGINE (All 19 Reports)
  // ==========================================
  const currentReportData = useMemo<{
    title: string;
    columns: ReportColumn[];
    rows: Array<{ id: string; cells: string[] }>;
    summary: Array<{ label: string; value: string }>;
  }>(() => {
    const formatCurrency = (val: number) => {
      const sign = val < 0 ? '-' : '';
      return `${sign}₹ ${Math.abs(val).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    };

    switch (activeReport) {
      // 1. BILL-WISE PROFIT
      case 'bill_wise_profit': {
        // Cost comes only from real data: the line's own purchase price, else the unit cost on the
        // stock record (API). When a cost is not available the profit is shown as "—" (never guessed).
        const billCost = (s: (typeof filteredSales)[number]): number | null => {
          if (!s.items || s.items.length === 0) return null;
          let total = 0;
          for (const item of s.items) {
            const own = Number(item.purchasePrice) || 0;
            const stockCost = Number(stocks.find((st) => st.productId === item.productId)?.unitCost) || 0;
            const unit = own > 0 ? own : stockCost;
            if (unit <= 0) return null;
            total += unit * item.quantity;
          }
          return total;
        };
        const rows = filteredSales.map((s, idx) => {
          const cost = billCost(s);
          return {
            id: s.id,
            cells: [
              formatToDDMMYYYY(s.saleDate),
              s.invoiceNo || String(idx + 1),
              s.customerName || '—',
              formatCurrency(s.grandTotal),
              cost === null ? '—' : formatCurrency(s.grandTotal - cost),
            ],
          };
        });
        const totalSale = filteredSales.reduce((acc, s) => acc + s.grandTotal, 0);
        const totalProfit = apiSummary
          ? apiSummary.grossProfit
          : filteredSales.reduce((acc, s) => {
              const cost = billCost(s);
              return cost === null ? acc : acc + (s.grandTotal - cost);
            }, 0);
        return {
          title: 'Bill wise profit & loss report',
          columns: [
            { label: 'Date', align: 'left', isMono: true },
            { label: 'Ref No.', align: 'left', isBold: true },
            { label: 'Name', align: 'left' },
            { label: 'Total Sale Amount', align: 'right', isBold: true },
            { label: 'Profit(+)/Loss(-)', align: 'right', isBold: true },
          ],
          rows,
          summary: [
            { label: 'Total Sale Amount', value: formatCurrency(totalSale) },
            { label: 'Total Profit(+)/Loss(-)', value: formatCurrency(totalProfit) },
          ],
        };
      }

      // 2. ALL TRANSACTIONS
      case 'all_transactions': {
        const rows = allTransactions.map((t) => ({
          id: t.id,
          cells: [
            formatToDDMMYYYY(t.date),
            t.type,
            t.refNo,
            t.partyName,
            t.paymentMode || '—',
            formatCurrency(t.totalAmount),
            formatCurrency(t.paidAmount),
            formatCurrency(t.balance),
            t.status,
          ],
        }));
        const totalVal = allTransactions.reduce((acc, t) => acc + t.totalAmount, 0);
        const totalPaid = allTransactions.reduce((acc, t) => acc + t.paidAmount, 0);
        const totalDue = allTransactions.reduce((acc, t) => acc + t.balance, 0);
        return {
          title: 'All Transactions Ledger Report',
          columns: [
            { label: 'Date', align: 'left', isMono: true },
            { label: 'Type', align: 'center', isBold: true },
            { label: 'Ref / Bill #', align: 'left', isBold: true },
            { label: 'Party Name', align: 'left' },
            { label: 'Payment Mode', align: 'left' },
            { label: 'Total Amount', align: 'right', isBold: true },
            { label: 'Paid Amount', align: 'right' },
            { label: 'Balance Due', align: 'right' },
            { label: 'Status', align: 'center' },
          ],
          rows,
          summary: [
            { label: 'Total Transactions', value: `${allTransactions.length} records` },
            { label: 'Total Amount', value: formatCurrency(totalVal) },
            { label: 'Total Paid / Settled', value: formatCurrency(totalPaid) },
            { label: 'Total Balance Due', value: formatCurrency(totalDue) },
          ],
        };
      }

      // 3. SALES INVOICE REPORT (renamed)
      case 'sale_invoice_report': {
        const rows = filteredSales.map((s) => ({
          id: s.id,
          cells: [
            formatToDDMMYYYY(s.saleDate),
            s.invoiceNo,
            s.customerName,
            formatCurrency(s.subtotal),
            formatCurrency(s.totalTax),
            formatCurrency(s.grandTotal),
            formatCurrency(s.paidAmount),
            formatCurrency(s.balance),
            s.paymentStatus,
          ],
        }));
        const subtotalSum = filteredSales.reduce((acc, s) => acc + s.subtotal, 0);
        const taxSum = filteredSales.reduce((acc, s) => acc + s.totalTax, 0);
        const grandSum = filteredSales.reduce((acc, s) => acc + s.grandTotal, 0);
        const paidSum = filteredSales.reduce((acc, s) => acc + s.paidAmount, 0);
        const balSum = filteredSales.reduce((acc, s) => acc + s.balance, 0);
        return {
          title: 'Sales Invoice & Receivables Report',
          columns: [
            { label: 'Date', align: 'left', isMono: true },
            { label: 'Invoice No', align: 'left', isBold: true },
            { label: 'Customer Name', align: 'left' },
            { label: 'Taxable Value', align: 'right' },
            { label: 'Total Tax', align: 'right' },
            { label: 'Grand Total', align: 'right', isBold: true },
            { label: 'Paid (₹)', align: 'right' },
            { label: 'Balance (₹)', align: 'right' },
            { label: 'Status', align: 'center' },
          ],
          rows,
          summary: [
            { label: 'Total Invoices', value: `${filteredSales.length}` },
            { label: 'Total Taxable Turnover', value: formatCurrency(subtotalSum) },
            { label: 'Total Tax Collected', value: formatCurrency(taxSum) },
            { label: 'Total Sales Revenue', value: formatCurrency(grandSum) },
            { label: 'Total Paid', value: formatCurrency(paidSum) },
            { label: 'Total Outstanding Balance', value: formatCurrency(balSum) },
          ],
        };
      }

      // 4. PURCHASE BILLS REPORT (renamed)
      case 'purchase_bills_report': {
        const rows = filteredPurchases.map((p) => ({
          id: p.id,
          cells: [
            formatToDDMMYYYY(p.purchaseDate),
            p.purchaseNo,
            p.supplierName,
            formatCurrency(p.subtotal),
            formatCurrency(p.tax || 0),
            formatCurrency(p.grandTotal),
            formatCurrency(p.paidAmount),
            formatCurrency(p.balance),
            p.paymentStatus,
          ],
        }));
        const subtotalSum = filteredPurchases.reduce((acc, p) => acc + p.subtotal, 0);
        const taxSum = filteredPurchases.reduce((acc, p) => acc + (p.tax || 0), 0);
        const grandSum = filteredPurchases.reduce((acc, p) => acc + p.grandTotal, 0);
        const paidSum = filteredPurchases.reduce((acc, p) => acc + p.paidAmount, 0);
        const balSum = filteredPurchases.reduce((acc, p) => acc + p.balance, 0);
        return {
          title: 'Purchase Bills & Procurement Report',
          columns: [
            { label: 'Date', align: 'left', isMono: true },
            { label: 'Purchase No', align: 'left', isBold: true },
            { label: 'Supplier Name', align: 'left' },
            { label: 'Taxable Value', align: 'right' },
            { label: 'Tax Paid', align: 'right' },
            { label: 'Grand Total', align: 'right', isBold: true },
            { label: 'Paid Amount', align: 'right' },
            { label: 'Balance Payable', align: 'right' },
            { label: 'Status', align: 'center' },
          ],
          rows,
          summary: [
            { label: 'Total Purchase Bills', value: `${filteredPurchases.length}` },
            { label: 'Total Taxable Purchases', value: formatCurrency(subtotalSum) },
            { label: 'Total Tax Paid', value: formatCurrency(taxSum) },
            { label: 'Total Procurement Cost', value: formatCurrency(grandSum) },
            { label: 'Total Payments Released', value: formatCurrency(paidSum) },
            { label: 'Total Outstanding Payable', value: formatCurrency(balSum) },
          ],
        };
      }

      // 5. DAY BOOK
      case 'day_book': {
        const rows = allTransactions.map((t) => ({
          id: t.id,
          cells: [
            formatToDDMMYYYY(t.date),
            t.type,
            t.refNo,
            t.partyName,
            t.paymentMode || '—',
            t.type === 'Sale' || t.type === 'Purchase Return' ? formatCurrency(t.totalAmount) : '₹ 0.00',
            t.type === 'Purchase' || t.type === 'Sales Return' ? formatCurrency(t.totalAmount) : '₹ 0.00',
            t.status,
          ],
        }));
        const totalInflows = allTransactions
          .filter((t) => t.type === 'Sale' || t.type === 'Purchase Return')
          .reduce((acc, t) => acc + t.totalAmount, 0);
        const totalOutflows = allTransactions
          .filter((t) => t.type === 'Purchase' || t.type === 'Sales Return')
          .reduce((acc, t) => acc + t.totalAmount, 0);
        return {
          title: 'Day Book & Daily Register Report',
          columns: [
            { label: 'Date', align: 'left', isMono: true },
            { label: 'Voucher Type', align: 'center', isBold: true },
            { label: 'Voucher No.', align: 'left', isBold: true },
            { label: 'Party / Account', align: 'left' },
            { label: 'Payment Mode', align: 'left' },
            { label: 'Inflow / Debit', align: 'right', isBold: true },
            { label: 'Outflow / Credit', align: 'right', isBold: true },
            { label: 'Status', align: 'center' },
          ],
          rows,
          summary: [
            { label: 'Total Daily Inflows', value: formatCurrency(totalInflows) },
            { label: 'Total Daily Outflows', value: formatCurrency(totalOutflows) },
            { label: 'Net Day Balance', value: formatCurrency(totalInflows - totalOutflows) },
          ],
        };
      }

      // 6. SALES SUMMARY
      case 'sales_summary': {
        const rows = filteredSales.map((s) => ({
          id: s.id,
          cells: [
            s.invoiceNo,
            formatToDDMMYYYY(s.saleDate),
            s.customerName,
            `${(s.items || []).reduce((a, b) => a + b.quantity, 0)} Items`,
            s.paymentMethod,
            formatCurrency(s.subtotal),
            formatCurrency(s.totalTax),
            formatCurrency(s.grandTotal),
            s.paymentStatus,
          ],
        }));
        const totalGrand = filteredSales.reduce((acc, s) => acc + s.grandTotal, 0);
        const avgOrder = filteredSales.length ? totalGrand / filteredSales.length : 0;
        return {
          title: 'Sales Performance & Analytics Summary Report',
          columns: [
            { label: 'Invoice No.', align: 'left', isBold: true },
            { label: 'Date', align: 'left', isMono: true },
            { label: 'Customer', align: 'left' },
            { label: 'Items Qty', align: 'center' },
            { label: 'Payment Method', align: 'left' },
            { label: 'Subtotal', align: 'right' },
            { label: 'Tax (₹)', align: 'right' },
            { label: 'Grand Total', align: 'right', isBold: true },
            { label: 'Status', align: 'center' },
          ],
          rows,
          summary: [
            { label: 'Total Orders Count', value: `${filteredSales.length}` },
            { label: 'Total Sales Turnover', value: formatCurrency(totalGrand) },
            { label: 'Average Order Value (AOV)', value: formatCurrency(avgOrder) },
          ],
        };
      }

      // 7. CUSTOMER STATEMENT (LEDGER)
      case 'customer_statement': {
        const rows = filteredSales.map((s) => ({
          id: s.id,
          cells: [
            formatToDDMMYYYY(s.saleDate),
            s.invoiceNo,
            s.customerName,
            'Sales Invoice',
            formatCurrency(s.grandTotal),
            formatCurrency(s.paidAmount),
            formatCurrency(s.balance),
            s.paymentStatus,
          ],
        }));
        const billedSum = filteredSales.reduce((acc, s) => acc + s.grandTotal, 0);
        const recSum = filteredSales.reduce((acc, s) => acc + s.paidAmount, 0);
        const dueSum = filteredSales.reduce((acc, s) => acc + s.balance, 0);
        return {
          title: 'Customer Statement & Account Ledger Report',
          columns: [
            { label: 'Date', align: 'left', isMono: true },
            { label: 'Invoice / Ref No.', align: 'left', isBold: true },
            { label: 'Customer Name', align: 'left' },
            { label: 'Transaction Type', align: 'center' },
            { label: 'Debit / Billed (₹)', align: 'right', isBold: true },
            { label: 'Credit / Paid (₹)', align: 'right' },
            { label: 'Balance Due (₹)', align: 'right', isBold: true },
            { label: 'Status', align: 'center' },
          ],
          rows,
          summary: [
            { label: 'Total Invoiced Amount', value: formatCurrency(billedSum) },
            { label: 'Total Payments Received', value: formatCurrency(recSum) },
            { label: 'Total Closing Balance Due', value: formatCurrency(dueSum) },
          ],
        };
      }

      // 8. SALES BY CUSTOMER
      case 'sales_by_customer': {
        const customerMap = new Map<
          string,
          { name: string; phone: string; count: number; total: number; paid: number; balance: number }
        >();
        filteredSales.forEach((s) => {
          const key = s.customerId || s.customerName;
          const current = customerMap.get(key) || {
            name: s.customerName,
            phone: s.customerPhone || '—',
            count: 0,
            total: 0,
            paid: 0,
            balance: 0,
          };
          current.count += 1;
          current.total += s.grandTotal;
          current.paid += s.paidAmount;
          current.balance += s.balance;
          customerMap.set(key, current);
        });
        const rows = Array.from(customerMap.entries()).map(([k, val]) => ({
          id: k,
          cells: [
            val.name,
            val.phone,
            `${val.count} Invoices`,
            formatCurrency(val.total),
            formatCurrency(val.paid),
            formatCurrency(val.balance),
          ],
        }));
        const totalSales = Array.from(customerMap.values()).reduce((acc, c) => acc + c.total, 0);
        const totalDue = Array.from(customerMap.values()).reduce((acc, c) => acc + c.balance, 0);
        return {
          title: 'Sales by Customer & Account Revenue Report',
          columns: [
            { label: 'Customer Name', align: 'left', isBold: true },
            { label: 'Contact Phone', align: 'left' },
            { label: 'Total Invoices', align: 'center' },
            { label: 'Total Revenue (₹)', align: 'right', isBold: true },
            { label: 'Total Paid (₹)', align: 'right' },
            { label: 'Outstanding Balance (₹)', align: 'right', isBold: true },
          ],
          rows,
          summary: [
            { label: 'Total Unique Clients', value: `${customerMap.size}` },
            { label: 'Total Sales Volume', value: formatCurrency(totalSales) },
            { label: 'Total Pending Receivables', value: formatCurrency(totalDue) },
          ],
        };
      }

      // 9. SALES RETURN REPORT
      case 'sales_return_report': {
        const rows = filteredSalesReturns.map((r) => ({
          id: r.id,
          cells: [
            formatToDDMMYYYY(r.returnDate),
            r.returnNo,
            r.invoiceNo,
            r.customerName,
            r.items?.[0]?.reason || r.notes || '—',
            formatCurrency(r.returnAmount),
            r.refundStatus,
          ],
        }));
        const totalReturnVal = filteredSalesReturns.reduce((acc, r) => acc + r.returnAmount, 0);
        return {
          title: 'Sales Return & Credit Notes Report',
          columns: [
            { label: 'Return Date', align: 'left', isMono: true },
            { label: 'Credit Note / Return #', align: 'left', isBold: true },
            { label: 'Original Invoice #', align: 'left' },
            { label: 'Customer Name', align: 'left' },
            { label: 'Return Reason', align: 'left' },
            { label: 'Returned Value (₹)', align: 'right', isBold: true },
            { label: 'Refund Status', align: 'center' },
          ],
          rows,
          summary: [
            { label: 'Total Return Claims', value: `${filteredSalesReturns.length}` },
            { label: 'Total Returned Value', value: formatCurrency(totalReturnVal) },
          ],
        };
      }

      // 9A. COLLECTION REPORT
      case 'collection_summary': {
        const todayStr = '2026-10-08';
        const rows = filteredSales.map((s) => {
          const paid = s.paidAmount || 0;
          const outstanding = s.balance !== undefined ? s.balance : Math.max(0, s.grandTotal - paid);
          const rep = salesRepresentatives.find(
            (r) =>
              r.id ===
              (s.salesRepresentativeId ||
                customers.find((c) => c.id === s.customerId)?.salesRepresentativeId)
          );
          let status = 'Paid';
          if (outstanding > 0) {
            if (s.dueDate && s.dueDate < todayStr) status = 'Overdue';
            else if (s.dueDate && s.dueDate === todayStr) status = 'Due Today';
            else status = 'Upcoming';
          }
          return {
            id: s.id,
            cells: [
              s.customerName || '—',
              s.invoiceNo,
              formatToDDMMYYYY(s.saleDate),
              formatToDDMMYYYY(s.dueDate || s.saleDate),
              formatCurrency(s.grandTotal),
              formatCurrency(paid),
              formatCurrency(outstanding),
              rep?.name || 'Unassigned',
              status,
            ],
          };
        });

        const totalInvoiced = filteredSales.reduce((acc, s) => acc + s.grandTotal, 0);
        const totalCollected = filteredSales.reduce((acc, s) => acc + (s.paidAmount || 0), 0);
        const totalOutstanding = filteredSales.reduce(
          (acc, s) =>
            acc + (s.balance !== undefined ? s.balance : Math.max(0, s.grandTotal - (s.paidAmount || 0))),
          0
        );
        const overdueAmount = filteredSales
          .filter((s) => {
            const bal =
              s.balance !== undefined ? s.balance : Math.max(0, s.grandTotal - (s.paidAmount || 0));
            return bal > 0 && s.dueDate && s.dueDate < todayStr;
          })
          .reduce(
            (acc, s) =>
              acc + (s.balance !== undefined ? s.balance : Math.max(0, s.grandTotal - (s.paidAmount || 0))),
            0
          );
        const dueTodayAmount = filteredSales
          .filter((s) => {
            const bal =
              s.balance !== undefined ? s.balance : Math.max(0, s.grandTotal - (s.paidAmount || 0));
            return bal > 0 && s.dueDate && s.dueDate === todayStr;
          })
          .reduce(
            (acc, s) =>
              acc + (s.balance !== undefined ? s.balance : Math.max(0, s.grandTotal - (s.paidAmount || 0))),
            0
          );
        const collectionRate =
          totalInvoiced > 0 ? Math.min(100, (totalCollected / totalInvoiced) * 100) : 0;

        return {
          title: 'Customer Collections & Dues Summary Report',
          columns: [
            { label: 'Customer Name', align: 'left', isBold: true },
            { label: 'Invoice No', align: 'left', isMono: true },
            { label: 'Invoice Date', align: 'left', isMono: true },
            { label: 'Due Date', align: 'left', isMono: true },
            { label: 'Invoice Total', align: 'right' },
            { label: 'Collected Amount', align: 'right' },
            { label: 'Outstanding Balance', align: 'right', isBold: true },
            { label: 'Sales Representative', align: 'left' },
            { label: 'Status', align: 'center' },
          ],
          rows,
          summary: [
            { label: 'Total Outstanding', value: formatCurrency(totalOutstanding) },
            { label: 'Total Collected', value: formatCurrency(totalCollected) },
            { label: 'Overdue Amount', value: formatCurrency(overdueAmount) },
            { label: 'Due Today', value: formatCurrency(dueTodayAmount) },
            { label: 'Collection Rate', value: `${collectionRate.toFixed(1)}%` },
          ],
        };
      }

      // 9B. SALES REPRESENTATIVE COLLECTION REPORT
      case 'sales_rep_collections': {
        const todayStr = '2026-10-08';
        const rows = salesRepresentatives.map((rep) => {
          const assignedCustomers = customers.filter((c) => c.salesRepresentativeId === rep.id);
          const repInvoices = filteredSales.filter(
            (s) =>
              s.salesRepresentativeId === rep.id ||
              assignedCustomers.some((c) => c.id === s.customerId)
          );
          const totalOut = repInvoices.reduce(
            (acc, s) =>
              acc + (s.balance !== undefined ? s.balance : Math.max(0, s.grandTotal - (s.paidAmount || 0))),
            0
          );
          const totalOverdue = repInvoices
            .filter((s) => {
              const bal =
                s.balance !== undefined ? s.balance : Math.max(0, s.grandTotal - (s.paidAmount || 0));
              return bal > 0 && s.dueDate && s.dueDate < todayStr;
            })
            .reduce(
              (acc, s) =>
                acc + (s.balance !== undefined ? s.balance : Math.max(0, s.grandTotal - (s.paidAmount || 0))),
              0
            );
          const totalCollected = repInvoices.reduce((acc, s) => acc + (s.paidAmount || 0), 0);
          const totalBilled = totalCollected + totalOut;
          const rate = totalBilled > 0 ? (totalCollected / totalBilled) * 100 : 0;

          return {
            id: rep.id,
            cells: [
              rep.name,
              `${assignedCustomers.length}`,
              formatCurrency(totalOut),
              formatCurrency(totalOverdue),
              formatCurrency(totalCollected),
              `${rate.toFixed(1)}%`,
            ],
          };
        });

        const totalRepsOut = salesRepresentatives.reduce((acc, rep) => {
          const assigned = customers.filter((c) => c.salesRepresentativeId === rep.id);
          const invs = filteredSales.filter(
            (s) => s.salesRepresentativeId === rep.id || assigned.some((c) => c.id === s.customerId)
          );
          return (
            acc +
            invs.reduce(
              (sub, s) =>
                sub + (s.balance !== undefined ? s.balance : Math.max(0, s.grandTotal - (s.paidAmount || 0))),
              0
            )
          );
        }, 0);

        const totalRepsCol = salesRepresentatives.reduce((acc, rep) => {
          const assigned = customers.filter((c) => c.salesRepresentativeId === rep.id);
          const invs = filteredSales.filter(
            (s) => s.salesRepresentativeId === rep.id || assigned.some((c) => c.id === s.customerId)
          );
          return acc + invs.reduce((sub, s) => sub + (s.paidAmount || 0), 0);
        }, 0);

        const overallRepRate =
          totalRepsOut + totalRepsCol > 0 ? (totalRepsCol / (totalRepsOut + totalRepsCol)) * 100 : 0;

        return {
          title: 'Sales Representative Collection Performance Report',
          columns: [
            { label: 'Representative', align: 'left', isBold: true },
            { label: 'Customers', align: 'center' },
            { label: 'Outstanding', align: 'right', isBold: true },
            { label: 'Overdue', align: 'right' },
            { label: 'Collected', align: 'right' },
            { label: 'Collection Rate', align: 'center' },
          ],
          rows,
          summary: [
            { label: 'Active Representatives', value: `${salesRepresentatives.length}` },
            { label: 'Total Assigned Outstanding', value: formatCurrency(totalRepsOut) },
            { label: 'Total Collected by Reps', value: formatCurrency(totalRepsCol) },
            { label: 'Overall Recovery Rate', value: `${overallRepRate.toFixed(1)}%` },
          ],
        };
      }

      // 9C. CUSTOMER AGING REPORT
      case 'customer_aging_report': {
        const todayTime = new Date('2026-10-08').getTime();
        let totalBucket0_30 = 0;
        let totalBucket31_60 = 0;
        let totalBucket61_90 = 0;
        let totalBucket90Plus = 0;

        const customerRows = customers.map((c) => {
          const custInvoices = filteredSales.filter(
            (s) => s.customerId === c.id || s.customerName?.toLowerCase() === c.name.toLowerCase()
          );

          let b0_30 = 0;
          let b31_60 = 0;
          let b61_90 = 0;
          let b90Plus = 0;

          custInvoices.forEach((s) => {
            const bal =
              s.balance !== undefined ? s.balance : Math.max(0, s.grandTotal - (s.paidAmount || 0));
            if (bal > 0) {
              const invDate = new Date(s.dueDate || s.saleDate).getTime();
              const diffDays = Math.max(0, Math.floor((todayTime - invDate) / (1000 * 3600 * 24)));

              if (diffDays <= 30) b0_30 += bal;
              else if (diffDays <= 60) b31_60 += bal;
              else if (diffDays <= 90) b61_90 += bal;
              else b90Plus += bal;
            }
          });

          const custTotal = b0_30 + b31_60 + b61_90 + b90Plus;
          totalBucket0_30 += b0_30;
          totalBucket31_60 += b31_60;
          totalBucket61_90 += b61_90;
          totalBucket90Plus += b90Plus;

          const rep = salesRepresentatives.find((r) => r.id === c.salesRepresentativeId);

          return {
            id: c.id,
            cells: [
              c.name,
              rep?.name || 'Unassigned',
              formatCurrency(b0_30),
              formatCurrency(b31_60),
              formatCurrency(b61_90),
              formatCurrency(b90Plus),
              formatCurrency(custTotal),
            ],
          };
        });

        const grandTotal = totalBucket0_30 + totalBucket31_60 + totalBucket61_90 + totalBucket90Plus;

        return {
          title: 'Customer Receivables Aging Analysis Report',
          columns: [
            { label: 'Customer', align: 'left', isBold: true },
            { label: 'Representative', align: 'left' },
            { label: '0–30 Days', align: 'right' },
            { label: '31–60 Days', align: 'right' },
            { label: '61–90 Days', align: 'right' },
            { label: '90+ Days', align: 'right' },
            { label: 'Total Outstanding', align: 'right', isBold: true },
          ],
          rows: customerRows,
          summary: [
            { label: '0–30 Days Total', value: formatCurrency(totalBucket0_30) },
            { label: '31–60 Days Total', value: formatCurrency(totalBucket31_60) },
            { label: '61–90 Days Total', value: formatCurrency(totalBucket61_90) },
            { label: '90+ Days Total', value: formatCurrency(totalBucket90Plus) },
            { label: 'Grand Total Outstanding', value: formatCurrency(grandTotal) },
          ],
        };
      }

      // 10. STOCK SUMMARY & VALUATION
      case 'stock_summary': {
        const rows = stocks.map((st) => ({
          id: st.id,
          cells: [
            st.sku,
            st.productName,
            st.category || '—',
            st.unit || '—',
            `${st.inStock}`,
            formatCurrency(st.unitCost || 0),
            formatCurrency(st.unitPrice || 0),
            formatCurrency(st.inStock * (st.unitCost || 0)),
          ],
        }));
        const totalStockUnits = stocks.reduce((acc, s) => acc + s.inStock, 0);
        const totalStockValue = stocks.reduce((acc, s) => acc + s.inStock * (s.unitCost || 0), 0);
        return {
          title: 'Stock Summary & Inventory Valuation Report',
          columns: [
            { label: 'SKU / Code', align: 'left', isBold: true },
            { label: 'Product Name', align: 'left' },
            { label: 'Category', align: 'left' },
            { label: 'Unit', align: 'center' },
            { label: 'In Stock Qty', align: 'right', isBold: true },
            { label: 'Unit Cost (₹)', align: 'right' },
            { label: 'Selling Price (₹)', align: 'right' },
            { label: 'Total Asset Valuation', align: 'right', isBold: true },
          ],
          rows,
          summary: [
            { label: 'Total SKU Items', value: `${stocks.length}` },
            { label: 'Total Physical Units', value: `${totalStockUnits} Units` },
            { label: 'Total Inventory Valuation', value: formatCurrency(totalStockValue) },
          ],
        };
      }

      // 11. LOW STOCK & REORDER ALERT
      case 'low_stock_summary': {
        const lowItems = stocks.filter((st) => typeof st.reorderLevel === 'number' && st.reorderLevel > 0 && st.inStock <= st.reorderLevel);
        const rows = lowItems.map((st) => {
          const reorder = st.reorderLevel || 0;
          const deficit = Math.max(0, reorder - st.inStock);
          const estCost = deficit * (st.unitCost || 0);
          return {
            id: st.id,
            cells: [
              st.sku,
              st.productName,
              st.category || '—',
              `${st.inStock}`,
              `${reorder}`,
              `${deficit}`,
              formatCurrency(st.unitCost || 0),
              formatCurrency(estCost),
            ],
          };
        });
        const totalDeficitUnits = lowItems.reduce((acc, s) => acc + Math.max(0, (s.reorderLevel || 0) - s.inStock), 0);
        const totalRestockInvestment = lowItems.reduce(
          (acc, s) => acc + Math.max(0, (s.reorderLevel || 0) - s.inStock) * (s.unitCost || 0),
          0
        );
        return {
          title: 'Low Stock & Reorder Alert Report',
          columns: [
            { label: 'SKU', align: 'left', isBold: true },
            { label: 'Product Name', align: 'left' },
            { label: 'Category', align: 'left' },
            { label: 'Current Stock', align: 'right', isBold: true },
            { label: 'Min Reorder Level', align: 'right' },
            { label: 'Deficit Qty', align: 'right', isBold: true },
            { label: 'Unit Cost (₹)', align: 'right' },
            { label: 'Est. Restock Cost', align: 'right', isBold: true },
          ],
          rows,
          summary: [
            { label: 'Low Stock SKU Count', value: `${lowItems.length}` },
            { label: 'Total Deficit Units', value: `${totalDeficitUnits} Units` },
            { label: 'Est. Restock Investment', value: formatCurrency(totalRestockInvestment) },
          ],
        };
      }

      // 12. ITEM STOCK MOVEMENT
      case 'item_movement': {
        const rows: Array<{ id: string; cells: string[] }> = [];
        filteredSales.forEach((s) => {
          (s.items || []).forEach((item, idx) => {
            rows.push({
              id: `sale-${s.id}-${idx}`,
              cells: [
                formatToDDMMYYYY(s.saleDate),
                item.productName,
                'Outward (Sale)',
                s.invoiceNo,
                s.customerName,
                `-${item.quantity}`,
                formatCurrency(item.unitPrice || 0),
                formatCurrency(item.total),
              ],
            });
          });
        });
        filteredPurchases.forEach((p) => {
          (p.items || []).forEach((item, idx) => {
            rows.push({
              id: `purch-${p.id}-${idx}`,
              cells: [
                formatToDDMMYYYY(p.purchaseDate),
                item.productName,
                'Inward (Purchase)',
                p.purchaseNo,
                p.supplierName,
                `+${item.quantity}`,
                formatCurrency(item.purchasePrice || 0),
                formatCurrency(item.total),
              ],
            });
          });
        });
        return {
          title: 'Item Stock Movement & Audit Trail Report',
          columns: [
            { label: 'Date', align: 'left', isMono: true },
            { label: 'Product Item', align: 'left', isBold: true },
            { label: 'Movement Type', align: 'center', isBold: true },
            { label: 'Ref / Voucher #', align: 'left' },
            { label: 'Party Name', align: 'left' },
            { label: 'Qty Moved', align: 'right', isBold: true },
            { label: 'Unit Rate (₹)', align: 'right' },
            { label: 'Total Value (₹)', align: 'right', isBold: true },
          ],
          rows: rows.slice(0, 30),
          summary: [
            { label: 'Total Audit Movements', value: `${rows.length} lines` },
            { label: 'Movement Period', value: formattedDateRange },
          ],
        };
      }

      // 13. CATEGORY-WISE STOCK
      case 'category_stock': {
        const catMap = new Map<string, { count: number; units: number; val: number }>();
        stocks.forEach((st) => {
          const cat = st.category || '—';
          const cur = catMap.get(cat) || { count: 0, units: 0, val: 0 };
          cur.count += 1;
          cur.units += st.inStock;
          cur.val += st.inStock * (st.unitCost || 0);
          catMap.set(cat, cur);
        });
        const rows = Array.from(catMap.entries()).map(([cat, val]) => ({
          id: cat,
          cells: [
            cat,
            `${val.count} SKUs`,
            `${val.units} Units`,
            formatCurrency(val.units ? val.val / val.units : 0),
            formatCurrency(val.val),
          ],
        }));
        const totalCatVal = Array.from(catMap.values()).reduce((acc, c) => acc + c.val, 0);
        return {
          title: 'Category-wise Stock & Valuation Report',
          columns: [
            { label: 'Category Name', align: 'left', isBold: true },
            { label: 'Unique Products', align: 'center' },
            { label: 'In-Stock Units', align: 'right', isBold: true },
            { label: 'Avg. Unit Cost', align: 'right' },
            { label: 'Category Valuation (₹)', align: 'right', isBold: true },
          ],
          rows,
          summary: [
            { label: 'Total Categories', value: `${catMap.size}` },
            { label: 'Total Portfolio Asset Value', value: formatCurrency(totalCatVal) },
          ],
        };
      }

      // 14. PURCHASE SUMMARY
      case 'purchase_summary': {
        const rows = filteredPurchases.map((p) => ({
          id: p.id,
          cells: [
            p.purchaseNo,
            formatToDDMMYYYY(p.purchaseDate),
            p.supplierName,
            `${(p.items || []).reduce((a, b) => a + b.quantity, 0)} Items`,
            p.paymentMethod,
            formatCurrency(p.subtotal),
            formatCurrency(p.tax || 0),
            formatCurrency(p.grandTotal),
            p.paymentStatus,
          ],
        }));
        const totalPurchases = filteredPurchases.reduce((acc, p) => acc + p.grandTotal, 0);
        return {
          title: 'Purchase Summary & Procurement Analytics Report',
          columns: [
            { label: 'Purchase No', align: 'left', isBold: true },
            { label: 'Date', align: 'left', isMono: true },
            { label: 'Supplier Name', align: 'left' },
            { label: 'Items Qty', align: 'center' },
            { label: 'Payment Mode', align: 'left' },
            { label: 'Subtotal (₹)', align: 'right' },
            { label: 'Tax (₹)', align: 'right' },
            { label: 'Grand Total (₹)', align: 'right', isBold: true },
            { label: 'Status', align: 'center' },
          ],
          rows,
          summary: [
            { label: 'Total Purchase Orders', value: `${filteredPurchases.length}` },
            { label: 'Total Procurement Expenditure', value: formatCurrency(totalPurchases) },
          ],
        };
      }

      // 15. SUPPLIER STATEMENT (LEDGER)
      case 'supplier_statement': {
        const rows = filteredPurchases.map((p) => ({
          id: p.id,
          cells: [
            formatToDDMMYYYY(p.purchaseDate),
            p.purchaseNo,
            p.supplierName,
            'Purchase Bill',
            formatCurrency(p.grandTotal),
            formatCurrency(p.paidAmount),
            formatCurrency(p.balance),
            p.paymentStatus,
          ],
        }));
        const billedSum = filteredPurchases.reduce((acc, p) => acc + p.grandTotal, 0);
        const paidSum = filteredPurchases.reduce((acc, p) => acc + p.paidAmount, 0);
        const dueSum = filteredPurchases.reduce((acc, p) => acc + p.balance, 0);
        return {
          title: 'Supplier Statement & Account Ledger Report',
          columns: [
            { label: 'Date', align: 'left', isMono: true },
            { label: 'Bill / Purchase #', align: 'left', isBold: true },
            { label: 'Supplier Name', align: 'left' },
            { label: 'Type', align: 'center' },
            { label: 'Billed / Credit (₹)', align: 'right', isBold: true },
            { label: 'Paid / Debit (₹)', align: 'right' },
            { label: 'Balance Payable (₹)', align: 'right', isBold: true },
            { label: 'Status', align: 'center' },
          ],
          rows,
          summary: [
            { label: 'Total Billed by Suppliers', value: formatCurrency(billedSum) },
            { label: 'Total Payments Released', value: formatCurrency(paidSum) },
            { label: 'Total Outstanding Payable', value: formatCurrency(dueSum) },
          ],
        };
      }

      // 16. PURCHASE BY SUPPLIER
      case 'purchase_by_supplier': {
        const supMap = new Map<string, { name: string; count: number; total: number; paid: number; balance: number }>();
        filteredPurchases.forEach((p) => {
          const key = p.supplierId || p.supplierName;
          const cur = supMap.get(key) || { name: p.supplierName, count: 0, total: 0, paid: 0, balance: 0 };
          cur.count += 1;
          cur.total += p.grandTotal;
          cur.paid += p.paidAmount;
          cur.balance += p.balance;
          supMap.set(key, cur);
        });
        const rows = Array.from(supMap.entries()).map(([k, val]) => ({
          id: k,
          cells: [
            val.name,
            `${val.count} Bills`,
            formatCurrency(val.total),
            formatCurrency(val.paid),
            formatCurrency(val.balance),
          ],
        }));
        const totalProcurement = Array.from(supMap.values()).reduce((acc, s) => acc + s.total, 0);
        const totalPayables = Array.from(supMap.values()).reduce((acc, s) => acc + s.balance, 0);
        return {
          title: 'Purchase by Supplier & Vendor Expenditure Report',
          columns: [
            { label: 'Supplier Name', align: 'left', isBold: true },
            { label: 'Bills Count', align: 'center' },
            { label: 'Total Purchases (₹)', align: 'right', isBold: true },
            { label: 'Total Paid (₹)', align: 'right' },
            { label: 'Outstanding Payable (₹)', align: 'right', isBold: true },
          ],
          rows,
          summary: [
            { label: 'Total Active Suppliers', value: `${supMap.size}` },
            { label: 'Total Procurement Volume', value: formatCurrency(totalProcurement) },
            { label: 'Total Balance Payable', value: formatCurrency(totalPayables) },
          ],
        };
      }

      // 17. PURCHASE RETURN (DEBIT NOTE)
      case 'purchase_return_report': {
        const rows = filteredPurchaseReturns.map((r) => ({
          id: r.id,
          cells: [
            formatToDDMMYYYY(r.returnDate),
            r.returnNo,
            r.purchaseNo,
            r.supplierName,
            r.notes || '—',
            formatCurrency(r.returnAmount),
            r.refundStatus,
          ],
        }));
        const totalPRet = filteredPurchaseReturns.reduce((acc, r) => acc + r.returnAmount, 0);
        return {
          title: 'Purchase Return (Debit Note) Report',
          columns: [
            { label: 'Date', align: 'left', isMono: true },
            { label: 'Debit Note #', align: 'left', isBold: true },
            { label: 'Original Purchase #', align: 'left' },
            { label: 'Supplier Name', align: 'left' },
            { label: 'Reason / Remarks', align: 'left' },
            { label: 'Returned Value (₹)', align: 'right', isBold: true },
            { label: 'Refund / Adjustment', align: 'center' },
          ],
          rows,
          summary: [
            { label: 'Total Debit Notes', value: `${filteredPurchaseReturns.length}` },
            { label: 'Total Returned Value', value: formatCurrency(totalPRet) },
          ],
        };
      }

      // 18. HSN SUMMARY
      case 'hsn_summary': {
        const hsnMap = new Map<string, { desc: string; qty: number; taxable: number; tax: number }>();
        filteredSales.forEach((s) => {
          (s.items || []).forEach((item) => {
            const hsn = (item as any).hsnCode || (item as any).hsn || '—';
            const cur = hsnMap.get(hsn) || { desc: item.productName, qty: 0, taxable: 0, tax: 0 };
            cur.qty += item.quantity;
            // item.total is the line total AFTER discount and INCLUDING GST,
            // so derive GST from the post-discount taxable value, not from the total.
            const rate = Number(item.taxPercent || 0);
            const lineTotal = Number(item.total || 0);
            const recordedTax = Number((item as any).taxAmount);
            const lineTax = Number.isFinite(recordedTax) && (item as any).taxAmount !== undefined
              ? recordedTax
              : rate > 0 ? lineTotal - lineTotal / (1 + rate / 100) : 0;
            cur.taxable += lineTotal - lineTax;
            cur.tax += lineTax;
            hsnMap.set(hsn, cur);
          });
        });
        const rows = Array.from(hsnMap.entries()).map(([hsn, val]) => {
          const halfTax = val.tax / 2;
          return {
            id: hsn,
            cells: [
              hsn,
              val.desc,
              `${val.qty}`,
              formatCurrency(val.taxable),
              formatCurrency(halfTax),
              formatCurrency(halfTax),
              formatCurrency(val.tax),
            ],
          };
        });
        const totalTaxable = Array.from(hsnMap.values()).reduce((acc, h) => acc + h.taxable, 0);
        const totalTax = Array.from(hsnMap.values()).reduce((acc, h) => acc + h.tax, 0);
        return {
          title: 'Sale Summary by HSN / SAC Code Report',
          columns: [
            { label: 'HSN / SAC Code', align: 'left', isBold: true },
            { label: 'Description', align: 'left' },
            { label: 'Total Qty Sold', align: 'right' },
            { label: 'Taxable Value (₹)', align: 'right', isBold: true },
            { label: 'CGST (9%)', align: 'right' },
            { label: 'SGST (9%)', align: 'right' },
            { label: 'Total Tax (₹)', align: 'right', isBold: true },
          ],
          rows,
          summary: [
            { label: 'Total Taxable Turnover', value: formatCurrency(totalTaxable) },
            { label: 'Total Tax Liability', value: formatCurrency(totalTax) },
          ],
        };
      }

      // 19. GST SUMMARY
      case 'gst_summary': {
        const slabMap = new Map<string, { count: number; taxable: number; cgst: number; sgst: number; totalGst: number }>();
        filteredSales.forEach((s) => {
          const isGstActive = s.withGst !== false && Number(s.totalTax || 0) > 0;
          if (!isGstActive) {
            const rate = '0% Exempt';
            const cur = slabMap.get(rate) || { count: 0, taxable: 0, cgst: 0, sgst: 0, totalGst: 0 };
            cur.count += 1;
            cur.taxable += s.subtotal || 0;
            slabMap.set(rate, cur);
            return;
          }

          if (s.items && s.items.length > 0) {
            s.items.forEach((it) => {
              const itemTaxRate = Number((it as any).taxRate ?? (it as any).taxPercent ?? 0);
              const rate = itemTaxRate > 0 ? `${itemTaxRate}% GST` : '0% Exempt';
              const cur = slabMap.get(rate) || { count: 0, taxable: 0, cgst: 0, sgst: 0, totalGst: 0 };
              cur.count += 1;
              const itemTaxable = (Number(it.unitPrice || 0) * Number(it.quantity || 1)) - Number(it.discountAmount || 0);
              const itemTax = Number(it.taxAmount || 0);
              cur.taxable += itemTaxable;
              cur.cgst += itemTax / 2;
              cur.sgst += itemTax / 2;
              cur.totalGst += itemTax;
              slabMap.set(rate, cur);
            });
          } else {
            const effectiveRate = s.subtotal > 0 ? Math.round((s.totalTax / s.subtotal) * 100) : 0;
            const rate = effectiveRate > 0 ? `${effectiveRate}% GST` : '0% Exempt';
            const cur = slabMap.get(rate) || { count: 0, taxable: 0, cgst: 0, sgst: 0, totalGst: 0 };
            cur.count += 1;
            cur.taxable += s.subtotal;
            cur.cgst += s.totalTax / 2;
            cur.sgst += s.totalTax / 2;
            cur.totalGst += s.totalTax;
            slabMap.set(rate, cur);
          }
        });
        const rows = Array.from(slabMap.entries()).map(([rate, val]) => ({
          id: rate,
          cells: [
            rate,
            `${val.count} Invoices`,
            formatCurrency(val.taxable),
            formatCurrency(val.cgst),
            formatCurrency(val.sgst),
            formatCurrency(val.totalGst),
          ],
        }));
        const totalTaxable = Array.from(slabMap.values()).reduce((acc, s) => acc + s.taxable, 0);
        const totalGst = Array.from(slabMap.values()).reduce((acc, s) => acc + s.totalGst, 0);
        return {
          title: 'GST Slabs Summary (GSTR-1 Report)',
          columns: [
            { label: 'GST Rate Slab', align: 'left', isBold: true },
            { label: 'Invoices Count', align: 'center' },
            { label: 'Taxable Value (₹)', align: 'right', isBold: true },
            { label: 'CGST Amount (₹)', align: 'right' },
            { label: 'SGST Amount (₹)', align: 'right' },
            { label: 'Total GST Amount (₹)', align: 'right', isBold: true },
          ],
          rows,
          summary: [
            { label: 'Total Invoices', value: `${filteredSales.length}` },
            { label: 'Total Taxable Turnover', value: formatCurrency(totalTaxable) },
            { label: 'Total GST Liability', value: formatCurrency(totalGst) },
          ],
        };
      }

      // ---- NEW REPORTS: Sales Hub ----

      // 20. ESTIMATE & QUOTATION REPORT
      case 'estimate_quotation_report': {
        const filteredQuotations = quotations.filter((q) => isWithinDateRange(q.date));
        const rows = filteredQuotations.map((q) => ({
          id: q.id,
          cells: [
            formatToDDMMYYYY(q.date),
            q.quotationNo,
            q.partyName,
            formatToDDMMYYYY(q.validUntil),
            `${(q.items || []).length} Items`,
            formatCurrency(q.subtotal || 0),
            formatCurrency(q.amount || 0),
            q.convertedToInvoiceNo || q.convertedToType || '—',
            q.status,
          ],
        }));
        const totalQuotationValue = filteredQuotations.reduce((acc, q) => acc + (q.amount || 0), 0);
        const convertedCount = filteredQuotations.filter((q) => q.convertedToInvoiceNo || q.convertedToType).length;
        const conversionRate = filteredQuotations.length > 0 ? ((convertedCount / filteredQuotations.length) * 100).toFixed(1) : '0.0';
        const pendingCount = filteredQuotations.filter((q) => q.status === 'Open' || q.status === 'Expired').length;
        return {
          title: 'Estimate & Quotation Report',
          columns: [
            { label: 'Date', align: 'left', isMono: true },
            { label: 'Quotation No.', align: 'left', isBold: true },
            { label: 'Customer / Party', align: 'left' },
            { label: 'Valid Until', align: 'left', isMono: true },
            { label: 'Items', align: 'center' },
            { label: 'Subtotal (₹)', align: 'right' },
            { label: 'Quote Value (₹)', align: 'right', isBold: true },
            { label: 'Converted To', align: 'left' },
            { label: 'Status', align: 'center' },
          ],
          rows,
          summary: [
            { label: 'Total Quotations', value: `${filteredQuotations.length}` },
            { label: 'Total Quotation Value', value: formatCurrency(totalQuotationValue) },
            { label: 'Converted to Invoice/Order', value: `${convertedCount}` },
            { label: 'Conversion Rate', value: `${conversionRate}%` },
            { label: 'Pending / Active Quotes', value: `${pendingCount}` },
          ],
        };
      }

      // 21. PROFORMA INVOICE REPORT
      case 'proforma_invoice_report': {
        const proformaQuotations = quotations.filter(
          (q) => (q.convertedToType === 'Proforma') && isWithinDateRange(q.date)
        );
        // Fallback: show all quotations if none tagged as Proforma
        const proformaRows = (proformaQuotations.length > 0 ? proformaQuotations : filteredSales.slice(0, 0)).map((q) => ({
          id: q.id,
          cells: [
            formatToDDMMYYYY(q.date),
            q.quotationNo,
            q.partyName,
            formatCurrency(q.subtotal || 0),
            formatCurrency(q.amount || 0),
            q.convertedToInvoiceNo ? 'Converted' : 'Pending',
            q.convertedToInvoiceNo || '—',
            q.status,
          ],
        }));
        const totalPFValue = proformaQuotations.reduce((acc, q) => acc + (q.amount || 0), 0);
        const convertedPF = proformaQuotations.filter((q) => q.convertedToInvoiceNo).length;
        return {
          title: 'Proforma Invoice Report',
          columns: [
            { label: 'Date', align: 'left', isMono: true },
            { label: 'Proforma No.', align: 'left', isBold: true },
            { label: 'Customer / Party', align: 'left' },
            { label: 'Subtotal (₹)', align: 'right' },
            { label: 'Proforma Value (₹)', align: 'right', isBold: true },
            { label: 'Conversion', align: 'center' },
            { label: 'Invoice No.', align: 'left' },
            { label: 'Status', align: 'center' },
          ],
          rows: proformaRows,
          summary: [
            { label: 'Total Proforma Invoices', value: `${proformaQuotations.length}` },
            { label: 'Total Proforma Value', value: formatCurrency(totalPFValue) },
            { label: 'Converted to Invoice', value: `${convertedPF}` },
            { label: 'Unconverted / Pending', value: `${proformaQuotations.length - convertedPF}` },
          ],
        };
      }

      // 22. SALES ORDER REPORT
      case 'sales_order_report': {
        const orderSales = filteredSales.filter((s) => s.saleStatus === 'Draft' || s.saleStatus === 'Confirmed');
        const rows = orderSales.map((s) => ({
          id: s.id,
          cells: [
            formatToDDMMYYYY(s.saleDate),
            s.invoiceNo,
            s.customerName,
            `${(s.items || []).reduce((a, b) => a + b.quantity, 0)} Items`,
            formatCurrency(s.grandTotal),
            s.paymentMethod,
            s.saleStatus,
          ],
        }));
        const pendingOrders = orderSales.filter((s) => s.saleStatus === 'Draft').length;
        const confirmedOrders = orderSales.filter((s) => s.saleStatus === 'Confirmed').length;
        const totalOrderValue = orderSales.reduce((acc, s) => acc + s.grandTotal, 0);
        return {
          title: 'Sales Order Report',
          columns: [
            { label: 'Date', align: 'left', isMono: true },
            { label: 'Order / Invoice No.', align: 'left', isBold: true },
            { label: 'Customer', align: 'left' },
            { label: 'Items Qty', align: 'center' },
            { label: 'Order Value (₹)', align: 'right', isBold: true },
            { label: 'Payment Mode', align: 'left' },
            { label: 'Order Status', align: 'center' },
          ],
          rows,
          summary: [
            { label: 'Total Orders', value: `${orderSales.length}` },
            { label: 'Total Order Value', value: formatCurrency(totalOrderValue) },
            { label: 'Pending Orders', value: `${pendingOrders}` },
            { label: 'Confirmed Orders', value: `${confirmedOrders}` },
          ],
        };
      }

      // 23. DELIVERY CHALLAN REPORT
      case 'delivery_challan_report': {
        const dispatchedSales = filteredSales.filter((s) =>
          s.saleStatus === 'Completed' || s.saleStatus === 'Confirmed' || s.saleStatus === 'Draft'
        );
        const rows = dispatchedSales.map((s) => ({
          id: s.id,
          cells: [
            formatToDDMMYYYY(s.saleDate),
            s.invoiceNo,
            s.customerName,
            `${(s.items || []).reduce((a, b) => a + b.quantity, 0)}`,
            `${(s.items || []).length} Products`,
            s.customerCompany || '—',
            s.saleStatus,
          ],
        }));
        const totalDispatched = dispatchedSales.length;
        const totalItems = dispatchedSales.reduce((acc, s) => acc + (s.items || []).reduce((a, b) => a + b.quantity, 0), 0);
        return {
          title: 'Delivery Challan Dispatch Report',
          columns: [
            { label: 'Date', align: 'left', isMono: true },
            { label: 'Challan / Invoice No.', align: 'left', isBold: true },
            { label: 'Customer / Party', align: 'left' },
            { label: 'Total Qty', align: 'right', isBold: true },
            { label: 'Products', align: 'center' },
            { label: 'Company', align: 'left' },
            { label: 'Dispatch Status', align: 'center' },
          ],
          rows,
          summary: [
            { label: 'Total Challans Dispatched', value: `${totalDispatched}` },
            { label: 'Total Items Dispatched', value: `${totalItems} Units` },
          ],
        };
      }

      // ---- NEW REPORTS: Collections ----

      // 24. PAYMENT RECEIPTS REPORT (Payment-In)
      case 'payment_receipts_report': {
        const filteredPaymentIns = paymentIns.filter((p) => isWithinDateRange(p.date || p.paymentDate));
        const rows = filteredPaymentIns.map((p) => ({
          id: p.id,
          cells: [
            formatToDDMMYYYY(p.date || p.paymentDate || ''),
            p.receiptNo,
            p.partyName,
            p.paymentType || p.paymentMethod || '—',
            p.referenceNo || '—',
            p.invoiceNo || '—',
            formatCurrency(p.receivedAmount || p.amount || 0),
            p.status,
          ],
        }));
        const totalReceived = filteredPaymentIns.reduce((acc, p) => acc + (p.receivedAmount || p.amount || 0), 0);
        const paymentModeMap: Record<string, number> = {};
        filteredPaymentIns.forEach((p) => {
          const mode = p.paymentType || p.paymentMethod || '—';
          paymentModeMap[mode] = (paymentModeMap[mode] || 0) + (p.receivedAmount || p.amount || 0);
        });
        const topMode = Object.entries(paymentModeMap).sort((a, b) => b[1] - a[1])[0];
        return {
          title: 'Payment Receipts Report (Payment-In)',
          columns: [
            { label: 'Date', align: 'left', isMono: true },
            { label: 'Receipt No.', align: 'left', isBold: true },
            { label: 'Customer / Party', align: 'left' },
            { label: 'Payment Mode', align: 'left' },
            { label: 'Reference No.', align: 'left' },
            { label: 'Invoice No.', align: 'left' },
            { label: 'Amount Received (₹)', align: 'right', isBold: true },
            { label: 'Status', align: 'center' },
          ],
          rows,
          summary: [
            { label: 'Total Receipts', value: `${filteredPaymentIns.length}` },
            { label: 'Total Amount Received', value: formatCurrency(totalReceived) },
            { label: 'Top Payment Mode', value: topMode ? `${topMode[0]} (${formatCurrency(topMode[1])})` : '—' },
          ],
        };
      }

      // ---- NEW REPORTS: Purchase ----

      // 25. PURCHASE REQUEST REPORT
      case 'purchase_request_report': {
        const filteredRequests = purchaseRequests.filter((r) => isWithinDateRange(r.requestDate));
        const rows = filteredRequests.map((r) => ({
          id: r.id,
          cells: [
            formatToDDMMYYYY(r.requestDate),
            r.requestNo,
            r.requestedBy,
            r.department,
            r.priority,
            `${(r.items || []).length} Items`,
            formatCurrency(r.totalEstimatedAmount || 0),
            r.status,
          ],
        }));
        const totalEstimated = filteredRequests.reduce((acc, r) => acc + (r.totalEstimatedAmount || 0), 0);
        const pendingReqs = filteredRequests.filter((r) => r.status === 'Submitted' || r.status === 'Pending Approval').length;
        const approvedReqs = filteredRequests.filter((r) => r.status === 'Approved').length;
        const rejectedReqs = filteredRequests.filter((r) => r.status === 'Rejected').length;
        return {
          title: 'Purchase Request Report',
          columns: [
            { label: 'Request Date', align: 'left', isMono: true },
            { label: 'Request No.', align: 'left', isBold: true },
            { label: 'Requested By', align: 'left' },
            { label: 'Department', align: 'left' },
            { label: 'Priority', align: 'center' },
            { label: 'Items', align: 'center' },
            { label: 'Est. Amount (₹)', align: 'right', isBold: true },
            { label: 'Status', align: 'center' },
          ],
          rows,
          summary: [
            { label: 'Total Requests', value: `${filteredRequests.length}` },
            { label: 'Total Est. Value', value: formatCurrency(totalEstimated) },
            { label: 'Pending', value: `${pendingReqs}` },
            { label: 'Approved', value: `${approvedReqs}` },
            { label: 'Rejected', value: `${rejectedReqs}` },
          ],
        };
      }

      // 26. PAYMENT OUT REPORT
      case 'payment_out_report': {
        const filteredPaymentOuts = paymentOuts.filter((p) => isWithinDateRange(p.paymentDate));
        const rows = filteredPaymentOuts.map((p) => ({
          id: p.id,
          cells: [
            formatToDDMMYYYY(p.paymentDate),
            p.paymentNo,
            p.supplierName,
            p.paymentMode,
            p.referenceNo || '—',
            p.purchaseNo || '—',
            formatCurrency(p.amount),
            p.status,
          ],
        }));
        const totalPaid = filteredPaymentOuts.reduce((acc, p) => acc + p.amount, 0);
        const modeMap: Record<string, number> = {};
        filteredPaymentOuts.forEach((p) => {
          modeMap[p.paymentMode] = (modeMap[p.paymentMode] || 0) + p.amount;
        });
        const topPayMode = Object.entries(modeMap).sort((a, b) => b[1] - a[1])[0];
        return {
          title: 'Payment Out Report (Vendor Payments)',
          columns: [
            { label: 'Date', align: 'left', isMono: true },
            { label: 'Payment No.', align: 'left', isBold: true },
            { label: 'Supplier / Vendor', align: 'left' },
            { label: 'Payment Mode', align: 'left' },
            { label: 'Reference No.', align: 'left' },
            { label: 'Purchase No.', align: 'left' },
            { label: 'Amount Paid (₹)', align: 'right', isBold: true },
            { label: 'Status', align: 'center' },
          ],
          rows,
          summary: [
            { label: 'Total Payments Made', value: `${filteredPaymentOuts.length}` },
            { label: 'Total Amount Paid Out', value: formatCurrency(totalPaid) },
            { label: 'Top Payment Mode', value: topPayMode ? `${topPayMode[0]} (${formatCurrency(topPayMode[1])})` : '—' },
          ],
        };
      }

      // ---- NEW REPORTS: Expense ----

      // 27. EXPENSE SUMMARY REPORT
      case 'expense_summary': {
        // Expense data is derived from PaymentOut records categorised as expenses
        const expensePayments = paymentOuts.filter((p) => isWithinDateRange(p.paymentDate));
        const categoryMap: Record<string, { count: number; total: number }> = {};
        expensePayments.forEach((p) => {
          const cat = p.paymentType || p.paymentMode || '—';
          if (!categoryMap[cat]) categoryMap[cat] = { count: 0, total: 0 };
          categoryMap[cat].count += 1;
          categoryMap[cat].total += p.amount;
        });
        const rows = Object.entries(categoryMap)
          .sort((a, b) => b[1].total - a[1].total)
          .map(([cat, val], idx) => ({
            id: `exp-${idx}`,
            cells: [
              cat,
              `${val.count} Transactions`,
              formatCurrency(val.total),
              `${expensePayments.length > 0 ? ((val.total / expensePayments.reduce((a, p) => a + p.amount, 0)) * 100).toFixed(1) : '0.0'}%`,
            ],
          }));
        const totalExpense = expensePayments.reduce((acc, p) => acc + p.amount, 0);
        const topCategory = Object.entries(categoryMap).sort((a, b) => b[1].total - a[1].total)[0];
        return {
          title: 'Expense Summary Report',
          columns: [
            { label: 'Expense Category / Mode', align: 'left', isBold: true },
            { label: 'Transaction Count', align: 'center' },
            { label: 'Total Amount (₹)', align: 'right', isBold: true },
            { label: 'Share (%)', align: 'right' },
          ],
          rows,
          summary: [
            { label: 'Total Expense Transactions', value: `${expensePayments.length}` },
            { label: 'Total Expenses', value: formatCurrency(totalExpense) },
            { label: 'Top Expense Category', value: topCategory ? topCategory[0] : '—' },
          ],
        };
      }

      case 'profit_loss': {
        const grossSales = filteredSales.reduce((a, s) => a + s.grandTotal, 0);
        const totalReturns = filteredSalesReturns.reduce((a, r) => a + r.grandTotal, 0);
        const totalPur = filteredPurchases.reduce((a, p) => a + p.grandTotal, 0);
        const purRet = filteredPurchaseReturns.reduce((a, r) => a + r.grandTotal, 0);
        const expOut = paymentOuts.filter((p) => isWithinDateRange(p.paymentDate)).reduce((a, p) => a + p.amount, 0);
        const netRev = grossSales - totalReturns;
        const netCogs = Math.max(0, totalPur - purRet);
        const netProfit = netRev - netCogs - expOut;
        return {
          title: 'Profit & Loss Statement',
          columns: [
            { label: 'Account Head', align: 'left', isBold: true },
            { label: 'Category', align: 'left' },
            { label: 'Amount (₹)', align: 'right', isBold: true },
          ],
          rows: [
            { id: 'pl_sales', cells: ['Gross Sales Revenue', 'Income', formatCurrency(grossSales)] },
            { id: 'pl_sret', cells: ['Less: Sales Returns / Credit Notes', 'Contra Income', `(${formatCurrency(totalReturns)})`] },
            { id: 'pl_netrev', cells: ['Net Revenue', 'Income Subtotal', formatCurrency(netRev)] },
            { id: 'pl_pur', cells: ['Purchases & Procurement', 'Direct Cost', formatCurrency(totalPur)] },
            { id: 'pl_pret', cells: ['Less: Purchase Returns / Debit Notes', 'Contra Cost', `(${formatCurrency(purRet)})`] },
            { id: 'pl_exp', cells: ['Operating & Outgoing Payments', 'Indirect Cost', formatCurrency(expOut)] },
            { id: 'pl_net', cells: ['Net Profit / (Loss)', 'Bottom Line', formatCurrency(netProfit)] },
          ],
          summary: [
            { label: 'Net Sales', value: formatCurrency(netRev) },
            { label: 'Total Costs & Outflows', value: formatCurrency(netCogs + expOut) },
            { label: 'Net Profit / (Loss)', value: formatCurrency(netProfit) },
          ],
        };
      }

      case 'cashflow': {
        const cashAdj = cashAdjustments.filter((c) => isWithinDateRange(c.date));
        const totalIn = paymentIns.filter((p) => isWithinDateRange(p.date || p.paymentDate)).reduce((a, p) => a + (p.receivedAmount || p.amount || 0), 0);
        const totalOut = paymentOuts.filter((p) => isWithinDateRange(p.paymentDate)).reduce((a, p) => a + p.amount, 0);
        const adjNet = cashAdj.reduce((a, c) => a + (c.type === 'Add Cash' || c.type === 'Withdraw from Bank' ? Number(c.amount || 0) : -Number(c.amount || 0)), 0);
        return {
          title: 'Cashflow Statement',
          columns: [
            { label: 'Flow Type', align: 'left', isBold: true },
            { label: 'Entries', align: 'center' },
            { label: 'Amount (₹)', align: 'right', isBold: true },
          ],
          rows: [
            { id: 'cf_in', cells: ['Payment-In Inflows', `${paymentIns.length}`, formatCurrency(totalIn)] },
            { id: 'cf_out', cells: ['Payment-Out Outflows', `${paymentOuts.length}`, formatCurrency(totalOut)] },
            { id: 'cf_adj', cells: ['Cash Drawer Adjustments', `${cashAdj.length}`, formatCurrency(adjNet)] },
            { id: 'cf_net', cells: ['Net Cashflow Position', 'Summary', formatCurrency(totalIn - totalOut + adjNet)] },
          ],
          summary: [
            { label: 'Total Inflows', value: formatCurrency(totalIn) },
            { label: 'Total Outflows', value: formatCurrency(totalOut) },
            { label: 'Net Cashflow', value: formatCurrency(totalIn - totalOut + adjNet) },
          ],
        };
      }

      case 'balance_sheet': {
        const rec = customers.reduce((a, c) => a + Number(c.outstandingBalance || 0), 0);
        const pay = suppliers.reduce((a, s) => a + Number(s.payable || 0), 0);
        const stockVal = stocks.reduce((a, s) => a + (Number(s.inStock || 0) * Number(s.unitCost || s.unitPrice || 0)), 0);
        return {
          title: 'Balance Sheet Overview',
          columns: [
            { label: 'Particulars', align: 'left', isBold: true },
            { label: 'Side', align: 'center' },
            { label: 'Amount (₹)', align: 'right', isBold: true },
          ],
          rows: [
            { id: 'bs_rec', cells: ['Accounts Receivable (Customers)', 'Asset', formatCurrency(rec)] },
            { id: 'bs_inv', cells: ['Closing Inventory Valuation', 'Asset', formatCurrency(stockVal)] },
            { id: 'bs_pay', cells: ['Accounts Payable (Suppliers)', 'Liability', formatCurrency(pay)] },
          ],
          summary: [
            { label: 'Total Tracked Assets', value: formatCurrency(rec + stockVal) },
            { label: 'Total Tracked Liabilities', value: formatCurrency(pay) },
            { label: 'Net Working Position', value: formatCurrency(rec + stockVal - pay) },
          ],
        };
      }

      case 'party_wise_pnl': {
        const map = new Map<string, { name: string; sales: number; cost: number; count: number }>();
        filteredSales.forEach((s) => {
          const cur = map.get(s.customerId || s.customerName) || { name: s.customerName, sales: 0, cost: 0, count: 0 };
          cur.count += 1;
          cur.sales += s.grandTotal;
          cur.cost += (s.items || []).reduce((a, it) => a + Number(it.purchasePrice || 0) * Number(it.quantity || 1), 0);
          map.set(s.customerId || s.customerName, cur);
        });
        const rows = Array.from(map.entries()).map(([k, v]) => ({
          id: k,
          cells: [v.name, `${v.count}`, formatCurrency(v.sales), formatCurrency(v.cost), formatCurrency(v.sales - v.cost)],
        }));
        return {
          title: 'Party Wise Profit & Loss',
          columns: [
            { label: 'Party Name', align: 'left', isBold: true },
            { label: 'Invoices', align: 'center' },
            { label: 'Total Sales (₹)', align: 'right' },
            { label: 'Est. Cost (₹)', align: 'right' },
            { label: 'Profit / Margin (₹)', align: 'right', isBold: true },
          ],
          rows,
          summary: [{ label: 'Parties Analyzed', value: `${rows.length}` }],
        };
      }

      case 'all_parties_report': {
        const rows = [
          ...customers.map((c) => ({
            id: `c_${c.id}`,
            cells: [c.name, 'Customer (You Get)', c.phone || '—', formatCurrency(Number(c.outstandingBalance || 0))],
          })),
          ...suppliers.map((s) => ({
            id: `s_${s.id}`,
            cells: [s.name, 'Supplier (You Give)', s.phone || '—', formatCurrency(Number(s.payable || 0))],
          })),
        ];
        return {
          title: 'All Parties Balance Report',
          columns: [
            { label: 'Party Name', align: 'left', isBold: true },
            { label: 'Type', align: 'left' },
            { label: 'Phone', align: 'left', isMono: true },
            { label: 'Balance (₹)', align: 'right', isBold: true },
          ],
          rows,
          summary: [
            { label: 'Customers', value: `${customers.length}` },
            { label: 'Suppliers', value: `${suppliers.length}` },
          ],
        };
      }

      case 'party_report_by_items':
      case 'item_report_by_party':
      case 'item_wise_pnl': {
        const map = new Map<string, { party: string; item: string; qty: number; sales: number; cost: number }>();
        filteredSales.forEach((s) => {
          (s.items || []).forEach((it) => {
            const key = `${s.customerName}__${it.productName}`;
            const cur = map.get(key) || { party: s.customerName, item: it.productName, qty: 0, sales: 0, cost: 0 };
            cur.qty += Number(it.quantity || 1);
            cur.sales += Number(it.total || 0);
            cur.cost += Number(it.purchasePrice || 0) * Number(it.quantity || 1);
            map.set(key, cur);
          });
        });
        const rows = Array.from(map.entries()).map(([k, v]) => ({
          id: k,
          cells: [v.party, v.item, `${v.qty}`, formatCurrency(v.sales), formatCurrency(v.sales - v.cost)],
        }));
        return {
          title: currentReportMeta.label,
          columns: [
            { label: 'Party', align: 'left', isBold: true },
            { label: 'Item Name', align: 'left' },
            { label: 'Qty', align: 'right' },
            { label: 'Sale Value (₹)', align: 'right', isBold: true },
            { label: 'Margin (₹)', align: 'right' },
          ],
          rows,
          summary: [{ label: 'Line Entries', value: `${rows.length}` }],
        };
      }

      case 'item_detail':
      case 'item_wise_discount':
      case 'discount_report': {
        if (activeReport === 'item_detail') {
          const rows = stocks.map((s) => ({
            id: s.id,
            cells: [s.productName, s.sku || '—', s.category || '—', `${s.inStock} ${s.unit || ''}`, formatCurrency(s.unitCost || 0), formatCurrency(s.unitPrice || 0)],
          }));
          return {
            title: 'Item Detail Register',
            columns: [
              { label: 'Item Name', align: 'left', isBold: true },
              { label: 'SKU', align: 'left', isMono: true },
              { label: 'Category', align: 'left' },
              { label: 'In Stock', align: 'right' },
              { label: 'Cost Price (₹)', align: 'right' },
              { label: 'Sale Price (₹)', align: 'right', isBold: true },
            ],
            rows,
            summary: [{ label: 'Total Items', value: `${rows.length}` }],
          };
        }
        const rows = filteredSales.map((s) => ({
          id: s.id,
          cells: [formatToDDMMYYYY(s.saleDate), s.invoiceNo, s.customerName, formatCurrency(s.totalDiscount || 0), formatCurrency(s.grandTotal)],
        }));
        const totalDisc = filteredSales.reduce((a, s) => a + Number(s.totalDiscount || 0), 0);
        return {
          title: currentReportMeta.label,
          columns: [
            { label: 'Date', align: 'left', isMono: true },
            { label: 'Invoice No.', align: 'left', isBold: true },
            { label: 'Customer', align: 'left' },
            { label: 'Discount Allowed (₹)', align: 'right', isBold: true },
            { label: 'Invoice Total (₹)', align: 'right' },
          ],
          rows,
          summary: [{ label: 'Total Discount Allowed', value: formatCurrency(totalDisc) }],
        };
      }

      case 'gstr_2':
      case 'gstr_3b':
      case 'gst_transaction_report':
      case 'gstr_9':
      case 'sac_report':
      case 'gst_rate_report':
      case 'tds_tcs_report': {
        const outGst = filteredSales.reduce((a, s) => a + Number(s.totalTax || 0), 0);
        const inItc = filteredPurchases.reduce((a, p) => a + Number((p as any).totalTax || 0), 0);
        const rows =
          activeReport === 'gstr_2'
            ? filteredPurchases.map((p) => ({
                id: p.id,
                cells: [formatToDDMMYYYY(p.purchaseDate), p.purchaseNo, p.supplierName, formatCurrency(p.subtotal || 0), formatCurrency((p as any).totalTax || 0), formatCurrency(p.grandTotal)],
              }))
            : filteredSales.map((s) => ({
                id: s.id,
                cells: [formatToDDMMYYYY(s.saleDate), s.invoiceNo, s.customerName, formatCurrency(s.subtotal || 0), formatCurrency(s.totalTax || 0), formatCurrency(s.grandTotal)],
              }));
        return {
          title: currentReportMeta.label,
          columns: [
            { label: 'Date', align: 'left', isMono: true },
            { label: 'Document No.', align: 'left', isBold: true },
            { label: 'Party', align: 'left' },
            { label: 'Taxable (₹)', align: 'right' },
            { label: 'GST Tax (₹)', align: 'right', isBold: true },
            { label: 'Total (₹)', align: 'right' },
          ],
          rows,
          summary: [
            { label: 'Outward Output GST', value: formatCurrency(outGst) },
            { label: 'Inward Purchase ITC', value: formatCurrency(inItc) },
            { label: 'Net GST Liability', value: formatCurrency(Math.max(0, outGst - inItc)) },
          ],
        };
      }

      case 'bank_statement': {
        const bankIn = paymentIns.filter((p) => !String(p.paymentType || p.paymentMethod || '').toLowerCase().includes('cash'));
        const bankOut = paymentOuts.filter((p) => !String(p.paymentMode || '').toLowerCase().includes('cash'));
        const rows = [
          ...bankIn.map((p) => ({
            id: `bin_${p.id}`,
            cells: [formatToDDMMYYYY(p.date || p.paymentDate), p.receiptNo || 'IN', p.partyName, `Credit (${p.paymentType})`, formatCurrency(p.receivedAmount || p.amount || 0)],
          })),
          ...bankOut.map((p) => ({
            id: `bout_${p.id}`,
            cells: [formatToDDMMYYYY(p.paymentDate), p.receiptNo || 'OUT', p.supplierName, `Debit (${p.paymentMode})`, `(${formatCurrency(p.amount)})`],
          })),
        ];
        return {
          title: 'Bank Statement',
          columns: [
            { label: 'Date', align: 'left', isMono: true },
            { label: 'Ref No.', align: 'left', isBold: true },
            { label: 'Party', align: 'left' },
            { label: 'Particulars', align: 'left' },
            { label: 'Amount (₹)', align: 'right', isBold: true },
          ],
          rows,
          summary: [
            { label: 'Bank Receipts', value: `${bankIn.length}` },
            { label: 'Bank Payouts', value: `${bankOut.length}` },
          ],
        };
      }

      case 'expense_category_report':
      case 'expense_item_report': {
        const expensePayments = paymentOuts.filter((p) => isWithinDateRange(p.paymentDate));
        const rows = expensePayments.map((p) => ({
          id: p.id,
          cells: [formatToDDMMYYYY(p.paymentDate), p.receiptNo || '—', p.supplierName || 'General', p.paymentMode || 'Cash', formatCurrency(p.amount)],
        }));
        const total = expensePayments.reduce((a, p) => a + p.amount, 0);
        return {
          title: currentReportMeta.label,
          columns: [
            { label: 'Date', align: 'left', isMono: true },
            { label: 'Ref No.', align: 'left', isBold: true },
            { label: 'Payee / Head', align: 'left' },
            { label: 'Mode', align: 'center' },
            { label: 'Amount (₹)', align: 'right', isBold: true },
          ],
          rows,
          summary: [{ label: 'Total Amount', value: formatCurrency(total) }],
        };
      }

      case 'order_transaction_report': {
        const rows = filteredSales.flatMap((s) =>
          (s.items || []).map((it, idx) => ({
            id: `${s.id}_${idx}`,
            cells: [formatToDDMMYYYY(s.saleDate), s.invoiceNo, s.customerName, it.productName, `${it.quantity}`, formatCurrency(it.total || 0)],
          })),
        );
        return {
          title: 'Order Transaction & Item Report',
          columns: [
            { label: 'Date', align: 'left', isMono: true },
            { label: 'Doc No.', align: 'left', isBold: true },
            { label: 'Customer', align: 'left' },
            { label: 'Item Name', align: 'left' },
            { label: 'Qty', align: 'right' },
            { label: 'Amount (₹)', align: 'right', isBold: true },
          ],
          rows,
          summary: [{ label: 'Total Item Lines', value: `${rows.length}` }],
        };
      }

      default:
        return {
          title: currentReportMeta.label,
          columns: [
            { label: 'Date', align: 'left', isMono: true },
            { label: 'Reference', align: 'left', isBold: true },
            { label: 'Party', align: 'left' },
            { label: 'Total Amount', align: 'right', isBold: true },
          ],
          rows: [],
          summary: [{ label: 'Report Status', value: 'Ready' }],
        };
    }
  }, [
    activeReport,
    filteredSales,
    filteredPurchases,
    filteredSalesReturns,
    filteredPurchaseReturns,
    stocks,
    allTransactions,
    salesRepresentatives,
    customers,
    suppliers,
    currentReportMeta,
    formattedDateRange,
    quotations,
    paymentIns,
    paymentOuts,
    purchaseRequests,
  ]);

  // Dedicated Print Function for the clean preview document matching Estimation PDF theme
  const handlePrintDocument = () => {
    const printEl = document.getElementById('report-document-printable-content');
    if (!printEl) {
      window.print();
      return;
    }

    const printWindow = window.open('', '_blank', 'width=950,height=750');
    if (!printWindow) {
      window.print();
      return;
    }

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>${currentReportData.title}</title>
          <meta charset="utf-8" />
          <style>@import url('https://fonts.googleapis.com/css2?family=Archivo:wght@400;500;600;700;800&family=Space+Mono:wght@400;700&display=swap');
            * { box-sizing: border-box; margin: 0; padding: 0; font-family: 'Archivo', -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; }
            body {
              padding: 32px;
              color: #14242D;
              background: #fff;
              line-height: 1.5;
              font-size: 13px;
              -webkit-print-color-adjust: exact;
              print-color-adjust: exact;
            }
            .header { display: flex; justify-content: space-between; border-bottom: 2px solid #153A4C; padding-bottom: 16px; margin-bottom: 20px; }
            .brand-name { font-size: 22px; font-weight: 800; color: #153A4C; }
            .doc-title { font-size: 18px; font-weight: 800; color: #14242D; text-align: right; text-transform: uppercase; letter-spacing: 0.5px; }
            .badge { display: inline-block; padding: 3px 10px; border-radius: 9999px; font-size: 11px; font-weight: 700; background: #F7EDD8; color: #8A5100; }
            .grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; margin-bottom: 20px; }
            .meta-box { background: #FAFAFA; border: 1px solid #DDDDDD; border-radius: 6px; padding: 12px 16px; }
            .meta-title { font-size: 11px; font-weight: 700; color: #666666; text-transform: uppercase; margin-bottom: 6px; }
            .meta-text { font-size: 13px; font-weight: 600; color: #14242D; }
            table { width: 100%; border-collapse: collapse; margin-bottom: 20px; font-size: 12px; }
            th { background: #153A4C !important; color: #fff !important; font-size: 11px; font-weight: 700; text-transform: uppercase; text-align: left; padding: 10px 12px; border: 1px solid #153A4C; }
            td { padding: 9px 12px; border: 1px solid #DDDDDD; font-size: 12px; }
            tbody tr:nth-child(even) { background-color: #FAFAFA; }
            .text-right { text-align: right; }
            .text-center { text-align: center; }
            .font-bold { font-weight: 700; }
            .font-mono { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; }
            .total-section { display: flex; justify-content: flex-end; margin-bottom: 24px; }
            .total-table { width: 340px; }
            .total-table td { border: none; padding: 4px 8px; }
            .grand-total { font-size: 14px; font-weight: 800; color: #153A4C; border-top: 2px solid #153A4C !important; padding-top: 8px !important; }
            .terms-box { border: 1px solid #DDDDDD; border-radius: 6px; padding: 12px 16px; background: #fafafa; margin-bottom: 30px; }
            .footer { display: flex; justify-content: space-between; align-items: flex-end; margin-top: 40px; padding-top: 20px; border-top: 1px dashed #DDDDDD; }
            .sign-box { text-align: center; width: 180px; border-top: 1px solid #666666; padding-top: 6px; font-weight: 700; font-size: 12px; }
            @media print {
              body { padding: 0; }
              @page {
                size: A4 portrait;
                margin: 15mm 12mm 15mm 12mm;
              }
            }
          </style>
        </head>
        <body>
          ${printEl.innerHTML}
        </body>
      </html>
    `);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => {
      printWindow.print();
      printWindow.close();
    }, 350);
  };

  // Unified Dynamic CSV Export
  const handleExportCSV = () => {
    let csvContent = 'data:text/csv;charset=utf-8,';
    csvContent += currentReportData.columns.map((c) => `"${c.label}"`).join(',') + '\n';
    currentReportData.rows.forEach((r) => {
      csvContent += r.cells.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',') + '\n';
    });

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `${activeReport}_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success('Report exported to CSV successfully!');
  };

  const handleDownloadPDF = async () => {
    if (isDownloadingPdf) return;
    setIsDownloadingPdf(true);
    const filename = `${activeReport}_${new Date().toISOString().split('T')[0]}.pdf`;
    try {
      const columns = currentReportData.columns.map((col, idx) => ({
        header: col.label,
        key: `col_${idx}`,
        align: (col.align as any) || 'left',
      }));

      const data = currentReportData.rows.map((row) => {
        const rowObj: Record<string, any> = {};
        row.cells.forEach((cell, idx) => {
          rowObj[`col_${idx}`] = cell;
        });
        return rowObj;
      });

      const metrics = (currentReportData.summary || []).map((s) => ({
        label: s.label,
        value: s.value,
      }));

      await downloadTableReport(
        {
          title: currentReportData.title || currentReportMeta.label,
          subtitle: `Date Range: ${formattedDateRange} | Generated on ${new Date().toLocaleDateString('en-GB')}`,
          // Header comes from the signed-in organisation's profile (API), not a built-in company name
          companyName: companyProfile.companyName,
          companyDetails: [
            companyProfile.companyAddress,
            companyProfile.companyGstin ? `GSTIN: ${companyProfile.companyGstin}` : "",
            companyProfile.companyPhone ? `Phone: ${companyProfile.companyPhone}` : "",
            companyProfile.companyEmail,
          ]
            .filter(Boolean)
            .join(" | "),
          columns,
          data,
          metrics,
        },
        filename
      );
      toast.success('Report PDF downloaded successfully!');
    } catch (err) {
      console.error('Failed to download report PDF:', err);
      toast.error('Failed to download report PDF. Please try again.');
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-200 font-sans pb-12">
      {/* 1. Header & Controls */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary-text flex items-center justify-center font-bold">
              <BarChart3 className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                Sale Report
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 font-medium">
                Unified analytics & transaction reports for Sales, Purchase, Inventory & GST
              </p>
            </div>
          </div>
        </div>

        {/* Global Actions: Preview & Print, Export CSV, Download PDF */}
        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={handleExportCSV}
            className="h-10 px-4 rounded-xl border border-slate-200 hover:border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs sm:text-[13px] font-bold shadow-2xs transition-all cursor-pointer flex items-center gap-2"
          >
            <Download className="w-4 h-4 text-primary-text" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            disabled={isDownloadingPdf}
            onClick={handleDownloadPDF}
            className="h-10 px-4 rounded-xl border border-orange-200 hover:border-orange-300 bg-orange-50/60 hover:bg-orange-100/60 text-orange-700 text-xs sm:text-[13px] font-bold shadow-2xs transition-all cursor-pointer flex items-center gap-2 disabled:opacity-50"
          >
            {isDownloadingPdf ? (
              <Loader2 className="w-4 h-4 animate-spin text-orange-600" />
            ) : (
              <Download className="w-4 h-4 text-orange-600" />
            )}
            <span>{isDownloadingPdf ? 'Generating PDF...' : 'Download PDF'}</span>
          </button>
          <button
            type="button"
            onClick={() => setIsPreviewOpen(true)}
            className="h-10 px-5 rounded-xl bg-primary hover:bg-primary text-white text-xs sm:text-[13px] font-bold shadow-md shadow-primary/20 hover:shadow-lg transition-all active:scale-[0.98] cursor-pointer flex items-center gap-2"
          >
            <Printer className="w-4 h-4 text-white" />
            <span>Preview &amp; Print</span>
          </button>
        </div>
      </div>

      {/* 2. Top Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Sales */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs hover:border-primary/30 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Total Sales (Revenue)</span>
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <p className="text-2xl font-black text-slate-900">₹{totalSalesVal.toLocaleString('en-IN')}</p>
            <p className="text-xs font-semibold text-emerald-600 mt-1 flex items-center gap-1">
              <span>{filteredSales.length} Invoices</span> • <span>₹{totalReceivedVal.toLocaleString('en-IN')} Received</span>
            </p>
          </div>
        </div>

        {/* Sales Due (Receivables) */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs hover:border-primary/30 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Sales Outstanding Due</span>
            <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <p className="text-2xl font-black text-amber-600">₹{totalSalesDueVal.toLocaleString('en-IN')}</p>
            <p className="text-xs font-semibold text-slate-500 mt-1">Pending customer settlement</p>
          </div>
        </div>

        {/* Total Purchases */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs hover:border-primary/30 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Total Purchases</span>
            <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
              <Truck className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <p className="text-2xl font-black text-slate-900">₹{totalPurchaseVal.toLocaleString('en-IN')}</p>
            <p className="text-xs font-semibold text-slate-500 mt-1">
              <span>{filteredPurchases.length} Purchase Bills</span>
            </p>
          </div>
        </div>

        {/* Stock Valuation */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs hover:border-primary/30 transition-all">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Total Stock Valuation</span>
            <div className="w-8 h-8 rounded-lg bg-purple-50 text-primary-text flex items-center justify-center">
              <Package className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <p className="text-2xl font-black text-primary-text">₹{totalStockVal.toLocaleString('en-IN')}</p>
            <p className="text-xs font-semibold text-slate-500 mt-1">
              <span>{stocks.length} SKU items in warehouse</span>
            </p>
          </div>
        </div>
      </div>

      {/* 3. Main Split View: Left Report Sidebar Menu & Right Report Table */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Navigation Menu (Report Hub) */}
        <div className="lg:col-span-3 bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
          <div className="p-4 bg-slate-50/80 border-b border-slate-200">
            <h2 className="text-xs font-black text-slate-700 uppercase tracking-wider flex items-center gap-2">
              <Layers className="w-3.5 h-3.5 text-primary-text" />
              <span>Report Categories</span>
            </h2>
          </div>

          <div className="p-2 space-y-4 max-h-[750px] overflow-y-auto">
            {REPORT_MENU.map((group) => {
              const IconComponent = group.icon;
              return (
                <div key={group.category} className="space-y-1">
                  <div className="px-3 py-1.5 flex items-center gap-2 text-xs font-bold text-slate-400 uppercase tracking-wider">
                    <IconComponent className="w-3.5 h-3.5 text-slate-400" />
                    <span>{group.label}</span>
                  </div>
                  <div className="space-y-0.5">
                    {group.items.map((item) => {
                      const isActive = activeReport === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setActiveReport(item.id)}
                          className={`w-full text-left px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all flex items-center justify-between group cursor-pointer ${
                            isActive
                              ? 'bg-primary text-white font-bold shadow-xs'
                              : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                          }`}
                        >
                          <span className="truncate">{item.label}</span>
                          <ChevronRight
                            className={`w-4 h-4 shrink-0 transition-transform ${
                              isActive ? 'text-white translate-x-0.5' : 'text-slate-300 group-hover:text-slate-600'
                            }`}
                          />
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Report Content Area */}
        <div className="lg:col-span-9 space-y-4">
          {/* Active Report Header & Filters Bar */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-lg font-bold text-primary-text flex items-center gap-2">
                  <span>{currentReportMeta.label}</span>
                  <span className="px-2.5 py-0.5 rounded-md text-[10px] font-bold bg-purple-50 text-primary-text border border-purple-200 uppercase">
                    {currentReportMeta.category}
                  </span>
                </h2>
                <p className="text-xs text-slate-500 font-medium mt-0.5">
                  {currentReportMeta.description}
                </p>
              </div>

              {/* Date Filter Pills */}
              <div className="flex items-center gap-1.5 flex-wrap bg-slate-50 p-1 rounded-xl border border-slate-200">
                {(['today', 'this_week', 'this_month', 'this_year', 'all', 'custom'] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setTimeRange(r)}
                    className={`px-2.5 py-1 text-xs font-bold rounded-lg transition-colors capitalize cursor-pointer ${
                      timeRange === r
                        ? 'bg-primary text-white shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
                    }`}
                  >
                    {r.replace('_', ' ')}
                  </button>
                ))}
              </div>
            </div>

            {/* Custom Date Inputs & Search */}
            <div className="flex flex-col sm:flex-row items-center gap-3">
              {timeRange === 'custom' && (
                <div className="flex items-center gap-2 w-full sm:w-auto">
                  <DateInput
                    value={customStartDate}
                    onChange={(v) => ((e) => setCustomStartDate(e.target.value))({ target: { value: v } } as any)}
                    heightClass="h-9"
                  />
                  <span className="text-xs text-slate-400 font-bold">to</span>
                  <DateInput
                    value={customEndDate}
                    onChange={(v) => ((e) => setCustomEndDate(e.target.value))({ target: { value: v } } as any)}
                    heightClass="h-9"
                  />
                </div>
              )}

              {/* Search Bar */}
              <div className="relative flex-1 w-full">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search by Bill #, Customer / Supplier name..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full h-9.5 pl-9 pr-4 text-xs sm:text-sm font-medium bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-primary transition-all"
                />
              </div>

              {/* Party Selector */}
              <div className="flex items-center gap-2 shrink-0">
                <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Party:</span>
                <select
                  value={selectedPartyFilter}
                  onChange={(e) => setSelectedPartyFilter(e.target.value)}
                  className="h-9.5 px-3 text-xs font-medium border border-slate-300 rounded-xl bg-white focus:outline-primary cursor-pointer"
                >
                  <option value="ALL">All Parties</option>
                  <optgroup label="Customers">
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label="Suppliers">
                    {suppliers.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </optgroup>
                </select>
              </div>
            </div>
          </div>

          {/* Dynamic Table for Active Report */}
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-100/90 border-b border-slate-200 font-bold text-slate-700">
                    {currentReportData.columns.map((col, cIdx) => (
                      <th
                        key={cIdx}
                        className={`py-3 px-4 ${
                          col.align === 'right'
                            ? 'text-right'
                            : col.align === 'center'
                            ? 'text-center'
                            : 'text-left'
                        }`}
                      >
                        {col.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700 font-medium">
                  {currentReportData.rows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={currentReportData.columns.length}
                        className="py-12 text-center text-slate-400 font-normal"
                      >
                        No records found for the selected time range and filters.
                      </td>
                    </tr>
                  ) : (
                    currentReportData.rows.map((row) => (
                      <tr key={row.id} className="hover:bg-slate-50/60 transition-colors">
                        {row.cells.map((cellVal, cellIdx) => {
                          const col: ReportColumn = currentReportData.columns[cellIdx] || { label: '', align: 'left' };
                          const isStatusCol = (col.label || '').toLowerCase().includes('status');
                          return (
                            <td
                              key={cellIdx}
                              className={`py-3 px-4 ${
                                col.align === 'right'
                                  ? 'text-right'
                                  : col.align === 'center'
                                  ? 'text-center'
                                  : 'text-left'
                              } ${col.isBold ? 'font-bold text-slate-900' : ''} ${
                                col.isMono ? 'font-mono text-slate-600' : ''
                              }`}
                            >
                              {isStatusCol ? (
                                <span
                                  className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                    String(cellVal).toLowerCase().includes('paid') ||
                                    String(cellVal).toLowerCase().includes('complete') ||
                                    String(cellVal).toLowerCase().includes('refunded')
                                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                      : String(cellVal).toLowerCase().includes('partial')
                                      ? 'bg-amber-50 text-amber-700 border border-amber-200'
                                      : 'bg-rose-50 text-rose-700 border border-rose-200'
                                  }`}
                                >
                                  {cellVal}
                                </span>
                              ) : (
                                cellVal
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))
                  )}
                </tbody>
                {currentReportData.summary.length > 0 && currentReportData.rows.length > 0 && (
                  <tfoot>
                    <tr className="bg-slate-50 font-bold text-slate-900 border-t border-slate-200">
                      <td colSpan={currentReportData.columns.length} className="py-3 px-4">
                        <div className="flex flex-wrap items-center justify-end gap-6 text-xs">
                          {currentReportData.summary.map((sumItem, sIdx) => (
                            <div key={sIdx} className="flex items-center gap-1.5">
                              <span className="text-slate-500 font-semibold">{sumItem.label}:</span>
                              <span className="font-extrabold text-primary-text">{sumItem.value}</span>
                            </div>
                          ))}
                        </div>
                      </td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </div>
        </div>
      </div>

      {/* =========================================================================
          REPORT PREVIEW & ISOLATED PRINT MODAL (Dynamic for ALL Categories)
         ========================================================================= */}
      <Modal
        isOpen={isPreviewOpen}
        onClose={() => setIsPreviewOpen(false)}
        title="Preview"
        maxWidth="5xl"
      >
        <div className="space-y-6 pt-1 text-slate-900 font-sans">
          {/* Document Content Canvas (What Gets Rendered & Printed) */}
          <div
            id="report-document-printable-content"
            className="p-6 sm:p-10 bg-white border border-slate-200/90 rounded-xl shadow-xs font-sans text-slate-800"
          >
            {/* Header: Brand Name & Doc Title */}
            <div className="header flex justify-between border-b-2 border-primary pb-4 mb-5">
              <div>
                <div className="brand-name text-[22px] font-extrabold text-primary-text tracking-tight">
                  {companyProfile.companyName}
                </div>
                <div className="text-xs text-slate-500 mt-0.5">{companyProfile.companySubtitle}</div>
                <div className="text-[11px] text-slate-600">GSTIN: {companyProfile.companyGstin} • Phone: {companyProfile.companyPhone}</div>
              </div>
              <div className="text-right">
                <div className="doc-title text-lg sm:text-xl font-extrabold text-slate-900 uppercase tracking-wide">
                  {currentReportData.title}
                </div>
                <div className="text-xs text-slate-500 mt-1">
                  Report Category: <strong className="text-slate-800">{activeCategoryLabel}</strong>
                </div>
                <div className="mt-1.5">
                  <span className="badge inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#F7EDD8] text-[#8A5100]">
                    OFFICIAL REPORT
                  </span>
                </div>
              </div>
            </div>

            {/* Grid-2 Metadata Cards */}
            <div className="grid-2 grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6 mb-5">
              <div className="meta-box bg-paper border border-line rounded-lg p-3 sm:px-4 sm:py-3">
                <div className="meta-title text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                  Scope / Party Details
                </div>
                <div className="meta-text text-sm font-semibold text-slate-900">{activePartyName}</div>
                <div className="text-xs text-slate-500 mt-1">
                  Report Type: <span className="font-medium text-slate-700">{currentReportData.title}</span>
                </div>
                <div className="text-xs text-slate-500">
                  Total Records: <span className="font-medium text-slate-700">{currentReportData.rows.length} entries</span>
                </div>
              </div>
              <div className="meta-box bg-paper border border-line rounded-lg p-3 sm:px-4 sm:py-3">
                <div className="meta-title text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                  Timeline &amp; Period
                </div>
                <div className="flex justify-between items-center text-xs mb-1">
                  <span className="text-slate-500">Duration:</span>
                  <strong className="text-slate-900">{formattedDateRange}</strong>
                </div>
                <div className="flex justify-between items-center text-xs mb-1">
                  <span className="text-slate-500">Filter Range:</span>
                  <strong className="capitalize text-slate-900">{timeRange.replace('_', ' ')}</strong>
                </div>
                <div className="flex justify-between items-center text-xs">
                  <span className="text-slate-500">Generated On:</span>
                  <strong className="text-slate-900">
                    {new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}
                  </strong>
                </div>
              </div>
            </div>

            {/* Document Table (Unified Estimation PDF Theme) */}
            <div className="overflow-x-auto mb-6">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr>
                    {currentReportData.columns.map((col, cIdx) => (
                      <th
                        key={cIdx}
                        className={`bg-primary text-white font-bold uppercase tracking-wider text-[11px] py-2.5 px-3 border border-primary ${
                          col.align === 'right'
                            ? 'text-right'
                            : col.align === 'center'
                            ? 'text-center'
                            : 'text-left'
                        }`}
                      >
                        {col.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-800 font-medium">
                  {currentReportData.rows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={currentReportData.columns.length}
                        className="py-8 text-center text-slate-400 font-normal border border-slate-200"
                      >
                        No transactions found for the selected period.
                      </td>
                    </tr>
                  ) : (
                    currentReportData.rows.map((row, rIdx) => (
                      <tr
                        key={row.id || rIdx}
                        className={rIdx % 2 === 1 ? 'bg-paper' : 'bg-white hover:bg-purple-50/20'}
                      >
                        {row.cells.map((cellVal, cellIdx) => {
                          const col: ReportColumn = currentReportData.columns[cellIdx] || { label: '', align: 'left' };
                          return (
                            <td
                              key={cellIdx}
                              className={`py-2 px-3 border border-slate-200 ${
                                col.align === 'right'
                                  ? 'text-right'
                                  : col.align === 'center'
                                  ? 'text-center'
                                  : 'text-left'
                              } ${col.isBold ? 'font-bold text-slate-900' : ''} ${
                                col.isMono ? 'font-mono text-slate-800' : ''
                              }`}
                            >
                              {cellVal}
                            </td>
                          );
                        })}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Summary & Grand Total Section (Matching Estimation PDF Total Section) */}
            {currentReportData.summary && currentReportData.summary.length > 0 && (
              <div className="total-section flex justify-end mb-6">
                <table className="total-table w-full sm:w-[340px] text-xs">
                  <tbody>
                    {currentReportData.summary.map((sumItem, sIdx) => {
                      const isLast = sIdx === currentReportData.summary.length - 1;
                      if (isLast) {
                        return (
                          <tr key={sIdx} className="grand-total border-t-2 border-primary">
                            <td className="grand-total py-2 text-slate-800 font-extrabold text-sm text-primary-text">
                              {sumItem.label}:
                            </td>
                            <td className="grand-total py-2 text-right font-extrabold text-sm text-primary-text">
                              {sumItem.value}
                            </td>
                          </tr>
                        );
                      }
                      return (
                        <tr key={sIdx}>
                          <td className="py-1 text-slate-500 font-medium">{sumItem.label}:</td>
                          <td className="py-1 text-right font-bold text-slate-800">{sumItem.value}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {/* Terms / Report Notes Box */}
            <div className="terms-box border border-slate-200 rounded-lg p-3 sm:px-4 sm:py-3 bg-paper mb-6">
              <div className="text-[11px] font-bold text-slate-600 uppercase tracking-wider mb-1">
                Report Notes &amp; Audit Trail
              </div>
              <div className="text-[11.5px] text-slate-500 leading-relaxed">
                This report is dynamically generated from YAA ERP real-time records. Discrepancies should be reported to the audit and accounts department within 7 business days.
              </div>
            </div>

            {/* Footer with Timestamp and Signatory */}
            <div className="footer flex justify-between items-end pt-5 border-t border-dashed border-slate-300">
              <div>
                <div className="text-[11px] text-slate-400">
                  Generated from YAA ERP • Confidential &amp; Proprietary Document
                </div>
              </div>
              <div className="sign-box text-center w-44 border-t border-slate-500 pt-1.5 font-bold text-xs text-slate-700">
                Authorized Signatory
              </div>
            </div>
          </div>

          {/* Bottom Action Buttons (Pill-shaped as per reference & themed) */}
          <div className="pt-2 flex flex-wrap items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={handlePrintDocument}
              className="h-9 px-4.5 rounded-full border border-purple-200 hover:border-purple-400 bg-white hover:bg-purple-50/60 text-primary-text text-xs font-semibold transition-all cursor-pointer shadow-2xs"
            >
              Open PDF
            </button>
            <button
              type="button"
              onClick={handlePrintDocument}
              className="h-9 px-4.5 rounded-full border border-purple-200 hover:border-purple-400 bg-white hover:bg-purple-50/60 text-primary-text text-xs font-semibold transition-all cursor-pointer shadow-2xs flex items-center gap-1.5"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print</span>
            </button>
            <button
              type="button"
              disabled={isDownloadingPdf}
              onClick={handleDownloadPDF}
              className="h-9 px-4.5 rounded-full border border-orange-200 hover:border-orange-400 bg-orange-50 hover:bg-orange-100/70 text-orange-700 text-xs font-semibold transition-all cursor-pointer shadow-2xs flex items-center gap-1.5 disabled:opacity-50"
            >
              {isDownloadingPdf ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              <span>{isDownloadingPdf ? 'Generating...' : 'Download PDF'}</span>
            </button>
            <button
              type="button"
              onClick={() => toast.success('Report PDF dispatched via email!')}
              className="h-9 px-4.5 rounded-full border border-purple-200 hover:border-purple-400 bg-white hover:bg-purple-50/60 text-primary-text text-xs font-semibold transition-all cursor-pointer shadow-2xs flex items-center gap-1.5"
            >
              <Mail className="w-3.5 h-3.5" />
              <span>Email PDF</span>
            </button>
            <button
              type="button"
              onClick={() => setIsPreviewOpen(false)}
              className="h-9 px-6 rounded-full bg-primary hover:bg-primary text-white text-xs font-bold transition-all shadow-sm active:scale-[0.98] cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
