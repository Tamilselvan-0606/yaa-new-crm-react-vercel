import { describe, it, before } from 'node:test';
import assert from 'node:assert/strict';

const mem = new Map<string, string>();
(globalThis as any).localStorage = {
  getItem: (k: string) => (mem.has(k) ? mem.get(k)! : null),
  setItem: (k: string, v: string) => void mem.set(k, String(v)),
  removeItem: (k: string) => void mem.delete(k),
  clear: () => mem.clear(),
};

let apiMod: typeof import('../src/api/commerce/salesDashboardApi');
let baseApiMod: typeof import('../src/api/baseApi');
let helperMod: typeof import('../src/views/sale-management/dashboard/salesDashboardHelpers');

before(async () => {
  apiMod = await import('../src/api/commerce/salesDashboardApi');
  baseApiMod = await import('../src/api/baseApi');
  helperMod = await import('../src/views/sale-management/dashboard/salesDashboardHelpers');
});

describe('Unified Sales Dashboard API & Helpers', () => {
  it('exposes only the unified getDashboard method on salesDashboardApi', () => {
    assert.equal(typeof apiMod.salesDashboardApi.getDashboard, 'function');
    const keys = Object.keys(apiMod.salesDashboardApi);
    assert.deepEqual(keys, ['getDashboard']);
    assert.equal(typeof apiMod.useGetSalesDashboardQuery, 'function');
  });

  it('builds clean query parameters for GET /commerce/sales/dashboard', () => {
    const params = apiMod.buildSalesDashboardParams({
      period: 'this_month',
      from: '2026-10-01',
      to: '2026-10-31',
      include: ['kpis', 'recent'],
      months: 6,
      limit: 5,
      recentLimit: 10,
      organizationId: 'org-1',
      subOrganizationId: 'sub-1',
      branchId: 'branch-1',
    });

    assert.deepEqual(params, {
      period: 'this_month',
      from: '2026-10-01',
      to: '2026-10-31',
      include: 'kpis,recent',
      months: '6',
      limit: 5,
      recentLimit: 10,
      organization_id: 'org-1',
      sub_organization_id: 'sub-1',
      branch_id: 'branch-1',
    });

    assert.deepEqual(apiMod.buildSalesDashboardParams({}), {});
  });

  it('calls GET /commerce/sales/dashboard with mapped params', async () => {
    const originalGet = baseApiMod.baseClient.get;
    const calls: Array<{ url: string; params: any }> = [];

    (baseApiMod.baseClient as any).get = async (url: string, config?: any) => {
      calls.push({ url, params: config?.params });
      return {
        data: {
          success: true,
          statusCode: 200,
          message: 'Sales dashboard fetched successfully',
          data: {
            period: 'this_month',
            from: '2026-10-01T00:00:00.000Z',
            to: '2026-10-31T23:59:59.999Z',
            kpis: {
              pendingCollections: { amount: 31088.28, invoices: 12, customers: 5, grossMarginPercent: 0 },
            },
          },
        },
      };
    };

    try {
      const res = await apiMod.salesDashboardApi.getDashboard({
        period: 'this_month',
        months: '6',
        limit: 5,
        recentLimit: 10,
      });

      assert.equal(calls.length, 1);
      assert.equal(calls[0].url, '/commerce/sales/dashboard');
      assert.deepEqual(calls[0].params, {
        period: 'this_month',
        months: '6',
        limit: 5,
        recentLimit: 10,
      });
      assert.equal(res.data.kpis?.pendingCollections?.amount, 31088.28);
    } finally {
      (baseApiMod.baseClient as any).get = originalGet;
    }
  });

  it('maps chartRange and salesVsPurchase trend rows across supported response shapes', () => {
    assert.equal(helperMod.chartRangeToMonths('6M'), '6');
    assert.equal(helperMod.chartRangeToMonths('1Y'), '12');
    assert.equal(helperMod.chartRangeToMonths('All'), 'all');

    assert.deepEqual(
      helperMod.mapSalesVsPurchaseTrend({
        months: 6,
        totals: { sales: 48000, purchases: 31000, grossProfit: 11178 },
        trend: [
          { month: '2026-09', label: 'Sep', sales: 12000, purchases: 7000, grossProfit: 5000 },
          { month: '2026-10', label: 'Oct', sales: 48000, purchases: 31000, grossProfit: 11178 },
        ],
      }),
      [
        { month: 'Sep', Sales: 12000, Purchases: 7000, Profit: 5000 },
        { month: 'Oct', Sales: 48000, Purchases: 31000, Profit: 11178 },
      ],
    );

    assert.deepEqual(
      helperMod.mapSalesVsPurchaseTrend({
        months: [
          { month: '2026-09', totalSales: 12000, totalPurchases: 7000, grossProfit: 5000 },
          { label: 'Oct', sales: 15000, purchases: 8500, profit: 6500 },
        ],
      }),
      [
        { month: 'Sep', Sales: 12000, Purchases: 7000, Profit: 5000 },
        { month: 'Oct', Sales: 15000, Purchases: 8500, Profit: 6500 },
      ],
    );

    assert.deepEqual(
      helperMod.mapSalesVsPurchaseTrend([
        { period: 'Nov', salesAmount: -10, purchaseAmount: 2500, netProfit: 0 },
      ]),
      [{ month: 'Nov', Sales: 0, Purchases: 2500, Profit: 0 }],
    );
  });

  it('maps collectionStatus counts from segments, flat, nested, and breakdown shapes', () => {
    assert.deepEqual(
      helperMod.mapCollectionStatusCounts({
        totalInvoices: 9,
        outstandingAmount: 34500,
        collectionRate: 64.06,
        segments: [
          { key: 'paid', label: 'Fully Paid', invoices: 4 },
          { key: 'partial', label: 'Partial', invoices: 3 },
          { key: 'unpaid', label: 'Unpaid / Due', invoices: 2 },
        ],
      }),
      { paid: 4, partial: 3, unpaid: 2, collectedPercent: 64, outstandingAmount: 34500 },
    );

    assert.deepEqual(
      helperMod.mapCollectionStatusCounts({
        paid: 8,
        partial: 3,
        unpaid: 4,
        collectedPercent: 63,
        outstandingAmount: 31088.28,
      }),
      { paid: 8, partial: 3, unpaid: 4, collectedPercent: 63, outstandingAmount: 31088.28 },
    );

    assert.deepEqual(
      helperMod.mapCollectionStatusCounts({
        paid: { count: 5 },
        partial: { count: 2 },
        unpaid: { count: 7 },
      }),
      { paid: 5, partial: 2, unpaid: 7, collectedPercent: null, outstandingAmount: null },
    );

    assert.deepEqual(
      helperMod.mapCollectionStatusCounts({
        breakdown: [
          { status: 'Paid', count: 4 },
          { status: 'Partial', count: 1 },
          { status: 'Unpaid', count: 2 },
          { status: 'Pending', count: 3 },
        ],
      }),
      { paid: 4, partial: 1, unpaid: 5, collectedPercent: null, outstandingAmount: null },
    );
  });

  it('registers cache policies and RTK endpoints with tags for firms, banks, cash-in-hand, reports, and settings', async () => {
    const cacheMod = await import('../src/api/queryCache');
    const firmMod = await import('../src/api/commerce/firmApi');
    const cashMod = await import('../src/api/commerce/cashInHandApi');
    const bankMod = await import('../src/api/platform/organizationBankApi');
    const reportMod = await import('../src/api/commerce/salesReportApi');

    assert.deepEqual(cacheMod.getCachePolicy('/firms')?.tags, ['Firm']);
    assert.deepEqual(cacheMod.getCachePolicy('/platform/organization-banks')?.tags, ['BankAccount']);
    assert.deepEqual(cacheMod.getCachePolicy('/commerce/cash-in-hand/ledger')?.tags, ['CashInHand']);
    assert.deepEqual(cacheMod.getCachePolicy('/settings/general')?.tags, ['GeneralSetting']);
    assert.deepEqual(cacheMod.getCachePolicy('/settings/item')?.tags, ['ItemSetting']);
    assert.deepEqual(cacheMod.getCachePolicy('/settings/tax-rates')?.tags, ['TaxRate']);

    const firmMut = cacheMod.getInvalidationTags('/firms', 'post').map((t) => t.type);
    assert.ok(firmMut.includes('Firm') && firmMut.includes('Dashboard'));

    const bankMut = cacheMod.getInvalidationTags('/platform/organization-banks', 'post').map((t) => t.type);
    assert.ok(bankMut.includes('BankAccount') && bankMut.includes('CashInHand') && bankMut.includes('Dashboard'));

    const cashMut = cacheMod.getInvalidationTags('/commerce/cash-in-hand/adjustments', 'post').map((t) => t.type);
    assert.ok(cashMut.includes('CashInHand') && cashMut.includes('BankAccount') && cashMut.includes('Dashboard'));

    const itemSetMut = cacheMod.getInvalidationTags('/settings/item', 'put').map((t) => t.type);
    assert.deepEqual(new Set(itemSetMut), new Set(['ItemSetting', 'Product']));

    assert.equal(typeof firmMod.useGetCommerceFirmsQuery, 'function');
    assert.equal(typeof cashMod.useGetCommerceCashInHandLedgerQuery, 'function');
    assert.equal(typeof bankMod.useGetPlatformOrganizationBanksQuery, 'function');
    assert.equal(typeof reportMod.useGetCommerceSalesReportSummaryQuery, 'function');
  });
});
