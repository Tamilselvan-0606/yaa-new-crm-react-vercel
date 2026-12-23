import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { parseApiNumber, pickNumber } from '../src/utils/apiCalculatedValues';
import {
  mapApiPurchaseOrderToUi,
  mapUiToCreatePurchaseOrderPayload,
  mapUiToUpdatePurchaseOrderPayload,
} from '../src/api/work/purchaseOrderApi';

const SUP_UUID = '3fc0dcc2-3f76-4714-9a4d-3e647ea9aa88';
const PROD_UUID = '0a2007ee-47d8-4f20-8fd6-a4aba9d525c1';
const PO_UUID = '70d7c217-e3af-4b2f-8bc2-593ee6c48dce';

describe('Purchase Order Decimal parsing & shippingCharges payload/mapping', () => {
  it('parseApiNumber and pickNumber handle Decimal.js { s, e, d } objects', () => {
    assert.equal(parseApiNumber({ s: 1, e: 4, d: [80000] }), 80000);
    assert.equal(parseApiNumber({ s: 1, e: 3, d: [2400] }), 2400);
    assert.equal(parseApiNumber({ s: 1, e: 3, d: [1575, 5000000] }), 1575.5);
    assert.equal(parseApiNumber({ s: 1, e: -1, d: [5000000] }), 0.5);
    assert.equal(parseApiNumber({ s: -1, e: 2, d: [125, 2500000] }), -125.25);
    assert.equal(parseApiNumber({ s: 1, e: 0, d: [0] }), 0);
    assert.equal(pickNumber(null, { s: 1, e: 2, d: [500] }), 500);
  });

  it('mapApiPurchaseOrderToUi maps Decimal totals and shippingCharges cleanly', () => {
    const po = mapApiPurchaseOrderToUi({
      id: PO_UUID,
      poNo: 'PB-0001',
      supplierId: SUP_UUID,
      subTotal: { s: 1, e: 4, d: [80000] } as any,
      taxAmount: { s: 1, e: 3, d: [2400] } as any,
      discountAmount: { s: 1, e: 3, d: [8000] } as any,
      shippingCharges: { s: 1, e: 2, d: [750] } as any,
      grandTotal: { s: 1, e: 4, d: [75150] } as any,
      status: 'Pending',
      items: [
        {
          productId: PROD_UUID,
          productName: '5 Watts Bulb',
          quantity: 100,
          unitCost: 800,
          taxPercent: 3,
          taxAmount: 2400,
          lineTotal: 82400,
        },
      ],
      createdAt: '2026-12-19T11:47:15.613Z',
      updatedAt: '2026-12-19T11:47:15.613Z',
    });

    assert.equal(po.subtotal, 80000);
    assert.equal(po.tax, 2400);
    assert.equal(po.discount, 8000);
    assert.equal(po.shipping, 750);
    assert.equal(po.grandTotal, 75150);

    const poWithShippingAlias = mapApiPurchaseOrderToUi({
      id: PO_UUID,
      poNo: 'PB-0002',
      supplierId: SUP_UUID,
      subTotal: 1000,
      taxAmount: 50,
      discountAmount: 0,
      shipping: 250,
      grandTotal: 1300,
      status: 'Pending',
      items: [],
      createdAt: '2026-12-19T11:47:15.613Z',
      updatedAt: '2026-12-19T11:47:15.613Z',
    } as any);
    assert.equal(poWithShippingAlias.shipping, 250);
  });

  it('mapUiToCreatePurchaseOrderPayload and mapUiToUpdatePurchaseOrderPayload send shippingCharges', () => {
    const items = [
      {
        id: '1',
        productId: PROD_UUID,
        productName: '20 Watts Bulb',
        quantity: 100,
        purchasePrice: 1500,
        discountPercent: 0,
        taxPercent: 3,
        total: 154500,
      },
    ];

    const createPayload = mapUiToCreatePurchaseOrderPayload(
      { supplierId: SUP_UUID, shipping: 500 },
      items,
    );
    assert.equal(createPayload.shippingCharges, 500);

    const updatePayload = mapUiToUpdatePurchaseOrderPayload(
      { shippingCharges: 1200 },
      items,
    );
    assert.equal(updatePayload.shippingCharges, 1200);

    const clearShippingPayload = mapUiToUpdatePurchaseOrderPayload(
      { shipping: 0 },
      items,
    );
    assert.equal(clearShippingPayload.shippingCharges, 0);
  });
});
