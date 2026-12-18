import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeSaleLineFromStock,
  mapStockApiItemToSalesPickerProduct,
} from '../src/utils/salesStockPricing';
import { calculateLineItem } from '../src/utils/financialCalculations';
import {
  mapApiInvoiceItemToSaleProductItem,
  mapSaleTransactionToInvoicePayload,
} from '../src/api/commerce/invoiceApi';
import { mapSaleQuotationToPayload } from '../src/api/commerce/quotationApi';
import { mapSaleProformaToPayload } from '../src/api/commerce/proformaApi';
import { mapSaleOrderRecordToPayload } from '../src/api/commerce/saleOrderApi';
import { mapDeliveryChallanRecordToPayload } from '../src/api/commerce/deliveryChallanApi';
import { mapSalesReturnToApiPayload } from '../src/api/commerce/salesReturnApi';
import type { ApiStockItem, StockComputed } from '../src/api/commerce/stockTypes';

const makeComputed = (overrides: Partial<StockComputed> = {}): StockComputed => ({
  taxPercent: 18,
  computedSalePriceFromMrp: null,
  computedWholesalePriceFromMrp: null,
  saleDiscountAmount: 0,
  netSalePrice: 2000,
  taxableSaleUnitPrice: 2000,
  saleTaxAmount: 360,
  finalSalePriceWithTax: 2360,
  taxableWholesaleUnitPrice: 1500,
  wholesaleTaxAmount: 270,
  finalWholesalePriceWithTax: 1770,
  taxablePurchaseUnitPrice: 1200,
  purchaseTaxAmount: 216,
  finalPurchasePriceWithTax: 1416,
  mrpTaxBasis: null,
  profitMarginAmount: 800,
  profitMarginPercent: 40,
  openingStockValue: 0,
  warnings: [],
  ...overrides,
});

const makeWholesaleProduct = (
  overrides: Partial<ApiStockItem> = {},
): ApiStockItem => ({
  id: 'e6385b7f-d518-4a31-99f6-6529ac5aff77',
  productId: 'e6385b7f-d518-4a31-99f6-6529ac5aff77',
  itemType: 'Product',
  status: 'Active',
  productName: 'Sample Product',
  sku: 'PRD-2026-0001',
  category: 'General',
  unit: 'Pcs',
  inStock: 100,
  reorderLevel: 10,
  isLowStock: false,
  unitCost: 1200,
  unitPrice: 2000,
  sellingPrice: 2000,
  salePrice: 2000,
  salePriceTaxType: 'Excluded',
  discountValue: 5,
  discountType: 'Percentage',
  hasWholesale: true,
  wholesalePrice: 1500,
  wholesaleTaxType: 'Excluded',
  minWholesaleQty: 50,
  taxPercent: 18,
  mrp: null,
  isBatchTracking: false,
  computed: makeComputed({
    saleDiscountAmount: 100,
    netSalePrice: 1900,
    taxableSaleUnitPrice: 1900,
  }),
  batches: [],
  ...overrides,
});

describe('Wholesale Quantity Pricing Frontend Integration', () => {
  it('applies retail below minWholesaleQty and switches to wholesale at/above threshold', () => {
    const product = makeWholesaleProduct();

    const qty49 = computeSaleLineFromStock(product, 49, { wholesaleEnabled: true });
    assert.equal(qty49.unitPrice, 2000);
    assert.equal(qty49.isWholesaleApplied, false);
    assert.equal(qty49.discountPercent, 5);

    const qty50 = computeSaleLineFromStock(product, 50, { wholesaleEnabled: true });
    assert.equal(qty50.unitPrice, 1500);
    assert.equal(qty50.isWholesaleApplied, true);
    assert.equal(qty50.discountPercent, 0);
    assert.equal(qty50.discountAmount, 0);

    const qty100 = computeSaleLineFromStock(product, 100, { wholesaleEnabled: true });
    assert.equal(qty100.unitPrice, 1500);
    assert.equal(qty100.isWholesaleApplied, true);
  });

  it('uses each product minWholesaleQty threshold and handles numeric string inputs', () => {
    const mapped = mapStockApiItemToSalesPickerProduct(
      makeWholesaleProduct({
        minWholesaleQty: '10' as any,
        wholesalePrice: '1500' as any,
      }),
    );

    const qty9 = computeSaleLineFromStock(mapped, 9, { wholesaleEnabled: true });
    assert.equal(qty9.isWholesaleApplied, false);
    assert.equal(qty9.unitPrice, 2000);

    const qty10 = computeSaleLineFromStock(mapped, 10, { wholesaleEnabled: true });
    assert.equal(qty10.isWholesaleApplied, true);
    assert.equal(qty10.unitPrice, 1500);
  });

  it('uses computed.taxableWholesaleUnitPrice directly without double-stripping Included tax', () => {
    const product = makeWholesaleProduct({
      wholesalePrice: 1500,
      wholesaleTaxType: 'Included',
      minWholesaleQty: 50,
      taxPercent: 18,
      computed: makeComputed({
        taxableWholesaleUnitPrice: 1271.19,
        wholesaleTaxAmount: 228.81,
        finalWholesalePriceWithTax: 1500,
      }),
    });

    const line = computeSaleLineFromStock(product, 60, { wholesaleEnabled: true });
    assert.equal(line.isWholesaleApplied, true);
    assert.equal(line.unitPrice, 1271.19);
    const calc = calculateLineItem(
      { quantity: 1, unitPrice: line.unitPrice, taxPercent: line.taxPercent },
      { withGst: true, gstType: 'intra_state' },
    );
    assert.equal(calc.lineTotal, 1500);
  });

  it('treats all lines as retail when wholesale settings or computed wholesale price are disabled', () => {
    const product = makeWholesaleProduct();

    const settingOff = computeSaleLineFromStock(product, 100, {
      wholesaleEnabled: false,
    });
    assert.equal(settingOff.isWholesaleApplied, false);
    assert.equal(settingOff.unitPrice, 2000);

    const nullComputedWs = computeSaleLineFromStock(
      makeWholesaleProduct({
        computed: makeComputed({ taxableWholesaleUnitPrice: null }),
      }),
      100,
      { wholesaleEnabled: true },
    );
    assert.equal(nullComputedWs.isWholesaleApplied, false);

    const zeroMinQty = computeSaleLineFromStock(
      makeWholesaleProduct({ minWholesaleQty: 0 }),
      100,
      { wholesaleEnabled: true },
    );
    assert.equal(zeroMinQty.isWholesaleApplied, false);
  });

  it('sends isWholesaleApplied and omits retail item discount across all 5 sales document payloads', () => {
    const baseItem = {
      id: 'row-1',
      productId: 'e6385b7f-d518-4a31-99f6-6529ac5aff77',
      productName: 'Sample Product',
      quantity: 60,
      unitPrice: 1500,
      discountPercent: 10, // should be ignored/omitted when isWholesaleApplied is true
      discountAmount: 9000,
      taxPercent: 18,
      total: 106200,
      isWholesaleApplied: true,
    };

    const invPayload = mapSaleTransactionToInvoicePayload({
      customerName: 'Test Customer',
      saleDate: '2026-12-15',
      withGst: true,
      gstType: 'intra_state',
      items: [baseItem],
    });
    assert.equal(invPayload.items[0].isWholesaleApplied, true);
    assert.equal(invPayload.items[0].unitPrice, 1500);
    assert.equal(invPayload.items[0].discountPercent, undefined);

    const quotPayload = mapSaleQuotationToPayload(
      { partyName: 'Test Customer', withGst: true, items: [baseItem] },
      true,
    );
    assert.equal(quotPayload.items[0].isWholesaleApplied, true);
    assert.equal(quotPayload.items[0].discountPercent, undefined);

    const proformaPayload = mapSaleProformaToPayload(
      { partyName: 'Test Customer', withGst: true, items: [baseItem] },
      true,
    );
    assert.equal(proformaPayload.items[0].isWholesaleApplied, true);
    assert.equal(proformaPayload.items[0].discountPercent, undefined);

    const orderPayload = mapSaleOrderRecordToPayload(
      { partyName: 'Test Customer', withGst: true, items: [baseItem] },
      true,
    );
    assert.equal(orderPayload.items[0].isWholesaleApplied, true);
    assert.equal(orderPayload.items[0].discountPercent, undefined);

    const challanPayload = mapDeliveryChallanRecordToPayload(
      { partyName: 'Test Customer', withGst: true, items: [baseItem] },
      true,
    );
    assert.equal(challanPayload.items[0].isWholesaleApplied, true);
    assert.equal(challanPayload.items[0].discountPercent, undefined);

    const mappedFromApi = mapApiInvoiceItemToSaleProductItem({
      id: 'line-1',
      productId: 'e6385b7f-d518-4a31-99f6-6529ac5aff77',
      productName: 'Sample Product',
      quantity: 60,
      unitPrice: 1500,
      isWholesaleApplied: true,
      taxPercent: 18,
      totalAmount: 106200,
    });
    assert.equal(mappedFromApi.isWholesaleApplied, true);
  });

  it('sends original invoice billed unitPrice on Sales Return payloads without recomputing tier', () => {
    const retPayload = mapSalesReturnToApiPayload({
      returnDate: '2026-12-15',
      saleId: '11111111-1111-4111-8111-111111111111',
      customerName: 'Test Customer',
      items: [
        {
          id: 'ret-1',
          productId: 'e6385b7f-d518-4a31-99f6-6529ac5aff77',
          productName: 'Sample Product',
          soldQuantity: 60,
          returnQuantity: 5,
          unitPrice: 1500,
          returnAmount: 7500,
          reason: 'Defective',
        },
      ],
    });
    assert.equal(retPayload.items[0].returnQuantity, 5);
    assert.equal(retPayload.items[0].unitPrice, 1500);
  });
});
