import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeNegativeStockLineErrors,
  computeSaleLineFromStock,
  filterAvailableBatchesForSale,
  mapStockApiItemToSalesPickerProduct,
  syncMirroredLineDiscounts,
} from '../src/utils/salesStockPricing';
import { calculateLineItem } from '../src/utils/financialCalculations';
import { buildStockQueryParams } from '../src/api/commerce/stockApi';
import {
  extractApiFieldErrors,
  extractApiStockErrorMessages,
  isStockRejectionApiError,
} from '../src/utils/formValidation';
import type { ApiStockItem, StockComputed } from '../src/api/commerce/stockTypes';

const makeComputed = (overrides: Partial<StockComputed> = {}): StockComputed => ({
  taxPercent: 0,
  computedSalePriceFromMrp: null,
  computedWholesalePriceFromMrp: null,
  saleDiscountAmount: 0,
  netSalePrice: 100,
  taxableSaleUnitPrice: 100,
  saleTaxAmount: 0,
  finalSalePriceWithTax: 100,
  taxableWholesaleUnitPrice: null,
  wholesaleTaxAmount: null,
  finalWholesalePriceWithTax: null,
  taxablePurchaseUnitPrice: 80,
  purchaseTaxAmount: 0,
  finalPurchasePriceWithTax: 80,
  mrpTaxBasis: null,
  profitMarginAmount: 20,
  profitMarginPercent: 20,
  openingStockValue: 0,
  warnings: [],
  ...overrides,
});

const makeStockItem = (overrides: Partial<ApiStockItem> = {}): ApiStockItem => ({
  id: 'prod-1',
  productId: 'prod-1',
  itemType: 'Product',
  status: 'Active',
  productName: 'WATER BOTTLE',
  sku: 'PRD-2026-0006',
  category: 'General',
  unit: 'Pcs',
  inStock: 19,
  reorderLevel: 25,
  isLowStock: true,
  unitCost: 80,
  unitPrice: 190,
  sellingPrice: 190,
  salePrice: 190,
  salePriceTaxType: 'Excluded',
  discountValue: 0,
  discountType: 'Percentage',
  hasWholesale: false,
  wholesalePrice: null,
  wholesaleTaxType: 'Excluded',
  minWholesaleQty: null,
  taxPercent: 5,
  mrp: null,
  isBatchTracking: false,
  computed: makeComputed({
    taxPercent: 5,
    netSalePrice: 190,
    taxableSaleUnitPrice: 190,
    saleTaxAmount: 9.5,
    finalSalePriceWithTax: 199.5,
  }),
  batches: [],
  ...overrides,
});

describe('Stocks API Query & Mapping (Guide Sections 3 & 4)', () => {
  it('buildStockQueryParams serializes new query parameters cleanly', () => {
    const pickerParams = buildStockQueryParams({
      activeOnly: true,
      search: 'bottle',
      page_size: 20,
      page_no: 1,
      pagination_required: true,
    });
    assert.deepEqual(pickerParams, {
      activeOnly: 'true',
      search: 'bottle',
      page_size: 20,
      page_no: 1,
      pagination_required: 'true',
    });

    const stockMgmtParams = buildStockQueryParams({
      itemType: 'Product',
      categoryId: 'cat-1',
      subcategoryId: 'sub-1',
      subOrganizationId: 'suborg-1',
      excludeLowStock: true,
      inStockOnly: false,
    });
    assert.deepEqual(stockMgmtParams, {
      itemType: 'Product',
      categoryId: 'cat-1',
      subcategoryId: 'sub-1',
      sub_organization_id: 'suborg-1',
      excludeLowStock: 'true',
      inStockOnly: 'false',
    });
  });

  it('filterAvailableBatchesForSale removes Expired and Depleted batches while preserving kept batch', () => {
    const batches = [
      { batchNo: 'BAT-EXP', quantity: 5, status: 'Expired' },
      { batchNo: 'BAT-DEP', quantity: 0, status: 'Depleted' },
      { batchNo: 'BAT-ACT', quantity: 10, status: 'Active' },
      { batchNo: 'BAT-NEAR', quantity: 4, status: 'Near Expiry' },
    ];
    assert.deepEqual(
      filterAvailableBatchesForSale(batches).map((b) => b.batchNo),
      ['BAT-ACT', 'BAT-NEAR'],
    );
    assert.deepEqual(
      filterAvailableBatchesForSale(batches, 'BAT-DEP').map((b) => b.batchNo),
      ['BAT-DEP', 'BAT-ACT', 'BAT-NEAR'],
    );
  });

  it('mapStockApiItemToSalesPickerProduct keeps Services without fake 0 stockQty and uses finalSalePriceWithTax', () => {
    const svc = mapStockApiItemToSalesPickerProduct(
      makeStockItem({
        id: 'svc-1',
        productId: 'svc-1',
        itemType: 'Service',
        productName: 'Installation Charge',
        inStock: 0,
        isLowStock: false,
        computed: makeComputed({
          taxPercent: 18,
          finalSalePriceWithTax: 1180,
          netSalePrice: 1000,
          taxableSaleUnitPrice: 1000,
          saleTaxAmount: 180,
        }),
      }),
    );
    assert.equal(svc.itemType, 'Service');
    assert.equal(svc.stockQty, undefined);
    assert.equal(svc.price, 1180);
  });
});

describe('Sales Line Rate, Tax, Discount, Wholesale & Batch Math (Guide Section 5)', () => {
  it('prevents double GST on Included items so line total matches finalSalePriceWithTax * quantity', () => {
    const item = makeStockItem({
      sellingPrice: 118,
      salePriceTaxType: 'Included',
      taxPercent: 18,
      computed: makeComputed({
        taxPercent: 18,
        netSalePrice: 118,
        taxableSaleUnitPrice: 100,
        saleTaxAmount: 18,
        finalSalePriceWithTax: 118,
      }),
    });

    const line = computeSaleLineFromStock(item, 3);
    assert.equal(line.unitPrice, 100);
    assert.equal(line.taxPercent, 18);
    assert.equal(line.discountPercent, 0);

    const calc = calculateLineItem(
      {
        quantity: 3,
        unitPrice: line.unitPrice,
        discountPercent: line.discountPercent,
        taxPercent: line.taxPercent,
      },
      { withGst: true, gstType: 'intra_state' },
    );
    assert.equal(calc.lineTotal, 354); // 118 * 3
  });

  it('computes discountPercent from listPrice (not already-discounted netSalePrice) so discount applies once', () => {
    const item = makeStockItem({
      sellingPrice: 200,
      salePriceTaxType: 'Excluded',
      discountValue: 20,
      discountType: 'Amount',
      taxPercent: 0,
      computed: makeComputed({
        taxPercent: 0,
        saleDiscountAmount: 20,
        netSalePrice: 180,
        taxableSaleUnitPrice: 180,
        finalSalePriceWithTax: 180,
      }),
    });

    const line = computeSaleLineFromStock(item, 2);
    assert.equal(line.unitPrice, 200);
    assert.equal(line.discountType, 'amount');
    assert.equal(line.discountPercent, 10);
    assert.equal(line.discountAmount, 40);

    const calc = calculateLineItem(
      {
        quantity: 2,
        unitPrice: line.unitPrice,
        discountPercent: line.discountPercent,
        taxPercent: line.taxPercent,
      },
      { withGst: false },
    );
    assert.equal(calc.lineTotal, 360); // 180 * 2, NOT 324 (double-discounted)
  });

  it('preserves flat Amount discounts for Boat Airdopes (2000 Excl, 50 Amount, 5% GST -> 2047.50 for qty 1)', () => {
    const item = makeStockItem({
      sellingPrice: 2000,
      salePriceTaxType: 'Excluded',
      discountValue: 50,
      discountType: 'Amount',
      taxPercent: 5,
      computed: makeComputed({
        taxPercent: 5,
        saleDiscountAmount: 50,
        netSalePrice: 1950,
        taxableSaleUnitPrice: 1950,
        saleTaxAmount: 97.5,
        finalSalePriceWithTax: 2047.5,
      }),
    });

    // Initial selection when qty=0 previews 1 unit discountAmount=50
    const initialLine = computeSaleLineFromStock(item, 0);
    assert.equal(initialLine.unitPrice, 2000);
    assert.equal(initialLine.discountType, 'amount');
    assert.equal(initialLine.discountAmount, 50);

    const qty1Calc = calculateLineItem(
      {
        quantity: 1,
        unitPrice: initialLine.unitPrice,
        discountPercent: 0,
        discountAmount: initialLine.discountAmount,
        taxPercent: initialLine.taxPercent,
      },
      { withGst: true, gstType: 'intra_state' },
    );
    assert.equal(qty1Calc.discountAmount, 50);
    assert.equal(qty1Calc.lineTotal, 2047.5);

    // Qty=2 scales flat per-unit discountAmount to 100 and keeps 2.5% mirrored
    const qty2Line = computeSaleLineFromStock(item, 2);
    assert.equal(qty2Line.discountAmount, 100);
    assert.equal(qty2Line.discountPercent, 2.5);

    const mirroredAmt = syncMirroredLineDiscounts({
      quantity: 0,
      unitPrice: initialLine.unitPrice,
      discountType: initialLine.discountType,
      discountPercent: initialLine.discountPercent,
      discountAmount: initialLine.discountAmount,
    });
    assert.equal(mirroredAmt.discountPercent, 2.5);
    assert.equal(mirroredAmt.discountAmount, 50);
    assert.equal(mirroredAmt.calcDiscountPercent, 0);
    assert.equal(mirroredAmt.calcDiscountAmount, 50);

    // Percentage discount mirrors discountAmount (e.g. 10% on 2000 qty=2 -> 400)
    const mirroredPct = syncMirroredLineDiscounts({
      quantity: 2,
      unitPrice: 2000,
      discountType: 'percent',
      discountPercent: 10,
      discountAmount: 0,
    });
    assert.equal(mirroredPct.discountPercent, 10);
    assert.equal(mirroredPct.discountAmount, 400);
    assert.equal(mirroredPct.calcDiscountPercent, 10);
    assert.equal(mirroredPct.calcDiscountAmount, 0);
  });

  it('uses computedSalePriceFromMrp when present', () => {
    const item = makeStockItem({
      sellingPrice: 500,
      mrp: 500,
      salePriceTaxType: 'Included',
      computed: makeComputed({
        taxPercent: 18,
        computedSalePriceFromMrp: 472,
        saleDiscountAmount: 0,
        finalSalePriceWithTax: 472,
      }),
    });

    const line = computeSaleLineFromStock(item, 1);
    assert.equal(line.unitPrice, 400); // 472 / 1.18
  });

  it('enforces priority: party-wise rate or wholesale (when qty >= minWholesaleQty) overrides batch sellingPrice', () => {
    const item = makeStockItem({
      sellingPrice: 200,
      isBatchTracking: true,
      hasWholesale: true,
      wholesalePrice: 150,
      minWholesaleQty: 10,
      computed: makeComputed({
        taxPercent: 0,
        taxableWholesaleUnitPrice: 150,
      }),
    });
    const batch = { batchNo: 'BAT-01', sellingPrice: 220 };

    // Below wholesale threshold -> uses batch sellingPrice 220
    const regularLine = computeSaleLineFromStock(item, 5, { chosenBatch: batch });
    assert.equal(regularLine.unitPrice, 220);
    assert.equal(regularLine.isWholesaleApplied, false);

    // At/above minWholesaleQty -> uses taxableWholesaleUnitPrice 150 with 0 discount
    const wholesaleLine = computeSaleLineFromStock(item, 10, { chosenBatch: batch });
    assert.equal(wholesaleLine.unitPrice, 150);
    assert.equal(wholesaleLine.discountPercent, 0);
    assert.equal(wholesaleLine.isWholesaleApplied, true);

    // Party-wise rate overrides both batch and wholesale
    const partyLine = computeSaleLineFromStock(item, 10, {
      chosenBatch: batch,
      partyRate: 140,
    });
    assert.equal(partyLine.unitPrice, 140);
    assert.equal(partyLine.isPartyRateApplied, true);

    // Null minWholesaleQty never auto-applies wholesale
    const nullMinWs = makeStockItem({
      sellingPrice: 200,
      hasWholesale: true,
      wholesalePrice: 150,
      minWholesaleQty: null,
      computed: makeComputed({ taxPercent: 0, taxableWholesaleUnitPrice: 150 }),
    });
    assert.equal(computeSaleLineFromStock(nullMinWs, 500).isWholesaleApplied, false);
  });
});

describe('Stop Sale on Negative Stock & 422 Error Parsing (Guide Section 6)', () => {
  it('does NOT block low-stock items when requested quantity fits within available stock', () => {
    const errs = computeNegativeStockLineErrors(
      [{ productId: 'p1', productName: 'Sweat shirt', quantity: 10 }],
      {
        enforceStopSale: true,
        getItemType: () => 'Product',
        getProductStockQty: () => 19, // reorderLevel=25 => isLowStock=true, but 10 <= 19!
      },
    );
    assert.deepEqual(errs, {});
  });

  it('blocks only when requested qty > available on Products when enforceStopSale=true', () => {
    const errs = computeNegativeStockLineErrors(
      [{ productId: 'p1', productName: 'WATER BOTTLE', quantity: 30 }],
      {
        enforceStopSale: true,
        getItemType: () => 'Product',
        getProductStockQty: () => 19,
      },
    );
    assert.ok(errs['items.0.quantity']);
  });

  it('never blocks Services even when inStock is 0 and enforceStopSale=true', () => {
    const errs = computeNegativeStockLineErrors(
      [{ productId: 'svc-1', productName: 'Consultancy', itemType: 'Service', quantity: 5 }],
      {
        enforceStopSale: true,
        getItemType: () => 'Service',
        getProductStockQty: () => 0,
      },
    );
    assert.deepEqual(errs, {});
  });

  it('skips blocking entirely when Stop Sale on Negative Stock is disabled', () => {
    const errs = computeNegativeStockLineErrors(
      [{ productId: 'p1', productName: 'New Item', quantity: 50 }],
      {
        enforceStopSale: false,
        getItemType: () => 'Product',
        getProductStockQty: () => 0,
      },
    );
    assert.deepEqual(errs, {});
  });

  it('parses 422 NEGATIVE_STOCK_DISALLOWED fields[].message for both dotted path and bracket field', () => {
    const err = {
      response: {
        status: 422,
        data: {
          error: {
            code: 'NEGATIVE_STOCK_DISALLOWED',
            message: 'Requested qty (30) exceeds available stock (19) for WATER BOTTLE',
            fields: [
              {
                field: 'items[0].quantity',
                path: ['items', 0, 'quantity'],
                code: 'NEGATIVE_STOCK_DISALLOWED',
                message: 'Requested qty (30) exceeds available stock (19) for WATER BOTTLE',
              },
              {
                field: 'items[1].quantity',
                code: 'BATCH_EXPIRED',
                message: 'Selected batch BAT-OLD is expired',
              },
            ],
          },
        },
      },
    };

    assert.equal(isStockRejectionApiError(err), true);
    assert.deepEqual(extractApiFieldErrors(err), {
      'items.0.quantity': 'Requested qty (30) exceeds available stock (19) for WATER BOTTLE',
      'items.1.quantity': 'Selected batch BAT-OLD is expired',
    });
    assert.deepEqual(extractApiStockErrorMessages(err), [
      'Requested qty (30) exceeds available stock (19) for WATER BOTTLE',
      'Selected batch BAT-OLD is expired',
    ]);
  });
});
