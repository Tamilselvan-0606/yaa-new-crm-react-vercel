import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { DocumentPrintOptions } from '../src/utils/printUtils';
import type { CompanyDocumentProfile } from '../src/hooks/useCompanyDocumentProfile';
import type { SaleTransaction } from '../src/store/useSalesManagementStore';

// Ensure browser storage globals exist when importing modules that touch useAuthStore in Node tests.
if (typeof globalThis.localStorage === 'undefined') {
  const store = new Map<string, string>();
  (globalThis as any).localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, String(v));
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
    clear: () => {
      store.clear();
    },
  };
}

const makeBasePrintOptions = (overrides: Partial<DocumentPrintOptions> = {}): DocumentPrintOptions => ({
  docTypeTitle: 'TAX INVOICE',
  docNo: 'INV-001',
  docDate: '2026-12-19',
  partyName: 'Test Customer',
  items: [{ name: 'Red Carpet', quantity: 1, unitPrice: 100, total: 100 }],
  grandTotal: 100,
  ...overrides,
});

describe('Firm logo propagation in document print/PDF options', () => {
  it('withCompanyProfile preserves explicit firm companyLogo when companyName is set', async () => {
    const { withCompanyProfile } = await import('../src/utils/printUtils');
    const logoUrl = 'https://cdn.example.com/firms/vkv-traders-logo.png';
    const resolved = await withCompanyProfile(
      makeBasePrintOptions({
        companyName: 'VKV traders',
        companyLogo: logoUrl,
      }),
    );

    assert.equal(resolved.companyName, 'VKV traders');
    assert.equal(resolved.companyLogo, logoUrl);
  });

  it('withCompanyProfile does not inject org logo when explicit firm has no logo', async () => {
    const { withCompanyProfile } = await import('../src/utils/printUtils');
    const resolved = await withCompanyProfile(
      makeBasePrintOptions({
        companyName: 'KV enterprises',
        companyLogo: undefined,
      }),
    );

    assert.equal(resolved.companyName, 'KV enterprises');
    assert.equal(resolved.companyLogo, undefined);
  });

  it('mapSaleToDocumentPrintOptions forwards companyProfile.logo into companyLogo', async () => {
    const { mapSaleToDocumentPrintOptions } = await import(
      '../src/views/sale-management/sales-hub/sales-invoice/salesInvoiceDocument'
    );
    const sale = {
      id: 'sale-1',
      invoiceNo: 'INV-001',
      saleDate: '2026-12-19',
      paymentStatus: 'Paid',
      customerName: 'Test Customer',
      items: [
        {
          id: 'item-1',
          productId: 'prod-1',
          productName: 'Red Carpet',
          quantity: 2,
          unitPrice: 350,
          discount: 0,
          gstRate: 5,
          gstAmount: 35,
          total: 735,
        },
      ],
      subtotal: 700,
      discountTotal: 0,
      totalTax: 35,
      grandTotal: 735,
      paidAmount: 735,
      balanceAmount: 0,
      withGst: true,
    } as unknown as SaleTransaction;

    const profileWithLogo: CompanyDocumentProfile = {
      companyName: 'VKV traders',
      companySubtitle: '',
      companyAddress: 'Chennai',
      companyGstin: '33AAACI1607G2Z5',
      companyPhone: '7894563210',
      companyEmail: 'vkv@example.com',
      logo: 'https://cdn.example.com/firms/vkv.png',
      isLoading: false,
    };

    const withLogo = mapSaleToDocumentPrintOptions(sale, profileWithLogo, 'VKV traders (FRM-001)');
    assert.equal(withLogo.companyLogo, 'https://cdn.example.com/firms/vkv.png');

    const withoutLogo = mapSaleToDocumentPrintOptions(sale, {
      ...profileWithLogo,
      logo: undefined,
    });
    assert.equal(withoutLogo.companyLogo, undefined);
  });
});
