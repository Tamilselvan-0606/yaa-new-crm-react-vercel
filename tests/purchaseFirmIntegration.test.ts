import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  applyFirmIdToPayload,
  normalizeFirmId,
  resolveFilterFirmId,
  resolveFirmIdForPayload,
} from '../src/utils/purchaseFirm';
import {
  FRIENDLY_FIRM_INACTIVE_MSG,
  FRIENDLY_FIRM_NOT_FOUND_MSG,
  getApiErrorMessage,
} from '../src/utils/apiErrorMessage';
import {
  mapApiSupplierToSupplier,
  mapSupplierToPayload,
} from '../src/api/commerce/supplierApi';
import {
  mapApiPurchaseRequestToUi,
  mapUiToCreatePayload as mapPrCreatePayload,
  mapUiToUpdatePayload as mapPrUpdatePayload,
  sanitizeCommercePurchaseRequestUpdatePayload,
} from '../src/api/commerce/purchaseRequestApi';
import {
  mapApiPurchaseOrderToUi,
  mapUiToCreatePurchaseOrderPayload,
  mapUiToUpdatePurchaseOrderPayload,
} from '../src/api/work/purchaseOrderApi';
import {
  mapApiPurchaseReturnToUi,
  mapUiToCreatePayload as mapReturnCreatePayload,
  mapUiToUpdatePayload as mapReturnUpdatePayload,
} from '../src/api/commerce/purchaseReturnApi';
import {
  mapApiPaymentOutToUi,
  mapUiToCreatePaymentOutPayload,
  mapUiToUpdatePaymentOutPayload,
} from '../src/api/work/paymentOutApi';
import {
  mapApiExpenseToUi,
  mapUiToCreateExpensePayload,
  mapUiToUpdateExpensePayload,
} from '../src/api/work/expenseApi';

const FIRM_UUID = '3b1f0000-0000-4000-8000-000000000001';
const SUP_UUID = '11111111-1111-4111-8111-111111111111';
const PROD_UUID = '22222222-2222-4222-8222-222222222222';
const CAT_UUID = '33333333-3333-4333-8333-333333333333';
const PO_UUID = '44444444-4444-4444-8444-444444444444';

const sampleFirm = {
  id: FIRM_UUID,
  firmName: 'Yaa Trading Co.',
  firmCode: 'FRM-0001',
  mobileNumber: '9876543210',
  gstin: '33ABCDE1234F1Z5',
  email: 'accounts@yaatrading.com',
  businessAddress: '123 Anna Salai, Chennai',
  pincode: '600002',
  state: 'Tamil Nadu',
};

describe('Purchase Firm helpers & error handling', () => {
  it('resolveFirmIdForPayload omits firmId when Multi Firm is off or untouched (auto)', () => {
    assert.equal(
      resolveFirmIdForPayload({ multiFirmEnabled: false, firmId: FIRM_UUID, selectionSource: 'user' }),
      undefined,
    );
    assert.equal(
      resolveFirmIdForPayload({ multiFirmEnabled: false, firmId: '', selectionSource: 'clear' }),
      undefined,
    );
    assert.equal(
      resolveFirmIdForPayload({ multiFirmEnabled: true, firmId: FIRM_UUID, selectionSource: 'auto' }),
      undefined,
    );
    assert.equal(
      resolveFirmIdForPayload({ multiFirmEnabled: true, firmId: FIRM_UUID, selectionSource: 'user' }),
      FIRM_UUID,
    );
    assert.equal(
      resolveFirmIdForPayload({ multiFirmEnabled: true, firmId: '', selectionSource: 'clear' }),
      null,
    );
    assert.equal(normalizeFirmId('not-a-uuid'), undefined);
    assert.equal(resolveFilterFirmId('All'), undefined);
    assert.equal(resolveFilterFirmId(FIRM_UUID), FIRM_UUID);
  });

  it('applyFirmIdToPayload preserves explicit null while omitting undefined', () => {
    const p1: Record<string, any> = {};
    applyFirmIdToPayload(p1, undefined);
    assert.equal('firmId' in p1, false);

    const p2: Record<string, any> = {};
    applyFirmIdToPayload(p2, null);
    assert.equal('firmId' in p2, true);
    assert.equal(p2.firmId, null);

    const p3: Record<string, any> = {};
    applyFirmIdToPayload(p3, FIRM_UUID);
    assert.equal(p3.firmId, FIRM_UUID);
  });

  it('normalizes FIRM_INACTIVE and FIRM_NOT_FOUND to user-friendly messages', () => {
    assert.equal(
      getApiErrorMessage({ response: { data: { error: { code: 'FIRM_INACTIVE', message: 'Firm is inactive' } } } }),
      FRIENDLY_FIRM_INACTIVE_MSG,
    );
    assert.equal(
      getApiErrorMessage({ response: { data: { error: { code: 'FIRM_NOT_FOUND', message: 'Firm not found' } } } }),
      FRIENDLY_FIRM_NOT_FOUND_MSG,
    );
  });
});

describe('Purchase Firm response & payload mapping across all 6 procurement modules', () => {
  it('maps Supplier firm response & payload (omit / UUID / null)', () => {
    const sup = mapApiSupplierToSupplier({
      id: SUP_UUID,
      name: 'Sri Traders',
      phone: '9876500000',
      status: 'Active',
      firmId: FIRM_UUID,
      firmName: 'Yaa Trading Co.',
      firm: sampleFirm,
    });
    assert.equal(sup.firmId, FIRM_UUID);
    assert.equal(sup.firmName, 'Yaa Trading Co.');
    assert.equal(sup.firmDetails?.gstin, '33ABCDE1234F1Z5');

    const omitted = mapSupplierToPayload({ name: 'Sri Traders', phone: '9876500000' });
    assert.equal('firmId' in omitted, false);

    const picked = mapSupplierToPayload({ name: 'Sri Traders', phone: '9876500000', firmId: FIRM_UUID });
    assert.equal(picked.firmId, FIRM_UUID);

    const cleared = mapSupplierToPayload({ name: 'Sri Traders', phone: '9876500000', firmId: null });
    assert.equal('firmId' in cleared, true);
    assert.equal(cleared.firmId, null);
  });

  it('maps Purchase Request firm response & create/update payloads', () => {
    const pr = mapApiPurchaseRequestToUi({
      id: 'pr-1',
      requestNo: 'PR-2026-0001',
      requestDate: '2026-12-19',
      requestedBy: 'Admin',
      department: 'Procurement',
      priority: 'Medium',
      status: 'Approved',
      items: [],
      firmId: FIRM_UUID,
      firmName: 'Yaa Trading Co.',
      firm: sampleFirm,
      createdAt: '2026-12-19T10:00:00.000Z',
      updatedAt: '2026-12-19T10:00:00.000Z',
    });
    assert.equal(pr.firmId, FIRM_UUID);
    assert.equal(pr.firmName, 'Yaa Trading Co.');
    assert.equal(pr.firmDetails?.code, 'FRM-0001');

    const items = [{ id: '1', productId: PROD_UUID, productName: 'Bolt', currentStock: 5, requestedQuantity: 10, requiredDate: '2026-12-20' }];
    const createOmit = mapPrCreatePayload({ requestedBy: 'Admin', priority: 'Medium' }, items);
    assert.equal('firmId' in createOmit, false);

    const createWithFirm = mapPrCreatePayload({ requestedBy: 'Admin', priority: 'Medium', firmId: FIRM_UUID }, items);
    assert.equal(createWithFirm.firmId, FIRM_UUID);

    const updateClear = mapPrUpdatePayload({ priority: 'High', firmId: null });
    assert.equal('firmId' in updateClear, true);
    assert.equal(updateClear.firmId, null);

    const sanitizedClear = sanitizeCommercePurchaseRequestUpdatePayload({ firmId: null });
    assert.equal('firmId' in sanitizedClear, true);
    assert.equal(sanitizedClear.firmId, null);
  });

  it('maps Purchase Bill firm response & create/update payloads', () => {
    const po = mapApiPurchaseOrderToUi({
      id: PO_UUID,
      poNo: 'PB-2026-0001',
      supplierId: SUP_UUID,
      subTotal: 1000,
      taxAmount: 180,
      discountAmount: 0,
      grandTotal: 1180,
      status: 'Pending',
      items: [],
      firmId: FIRM_UUID,
      firmName: 'Yaa Trading Co.',
      firm: sampleFirm,
      createdAt: '2026-12-19T10:00:00.000Z',
      updatedAt: '2026-12-19T10:00:00.000Z',
    });
    assert.equal(po.firmId, FIRM_UUID);
    assert.equal(po.firmName, 'Yaa Trading Co.');
    assert.equal(po.firmDetails?.businessAddress, '123 Anna Salai, Chennai');

    const items = [{ id: '1', productId: PROD_UUID, productName: 'Bolt', quantity: 2, purchasePrice: 100, discountPercent: 0, taxPercent: 18, total: 236 }];
    const createOmit = mapUiToCreatePurchaseOrderPayload({ supplierId: SUP_UUID }, items);
    assert.equal('firmId' in createOmit, false);

    const createWithFirm = mapUiToCreatePurchaseOrderPayload({ supplierId: SUP_UUID, firmId: FIRM_UUID }, items);
    assert.equal(createWithFirm.firmId, FIRM_UUID);

    const updateClear = mapUiToUpdatePurchaseOrderPayload({ firmId: null }, items);
    assert.equal('firmId' in updateClear, true);
    assert.equal(updateClear.firmId, null);
  });

  it('maps Purchase Return firm response & create/update payloads', () => {
    const ret = mapApiPurchaseReturnToUi({
      id: 'ret-1',
      returnNo: 'PRET-0001',
      purchaseId: PO_UUID,
      purchaseNo: 'PB-2026-0001',
      supplierId: SUP_UUID,
      supplierName: 'Sri Traders',
      returnDate: '2026-12-19',
      items: [],
      returnAmount: 100,
      refundStatus: 'Supplier Credit',
      returnStatus: 'Requested',
      firmId: FIRM_UUID,
      firmName: 'Yaa Trading Co.',
      firm: sampleFirm,
      createdAt: '2026-12-19T10:00:00.000Z',
      updatedAt: '2026-12-19T10:00:00.000Z',
    });
    assert.equal(ret.firmId, FIRM_UUID);
    assert.equal(ret.firmName, 'Yaa Trading Co.');

    const items = [{ id: '1', productId: PROD_UUID, productName: 'Bolt', purchasedQuantity: 5, returnQuantity: 1, unitPrice: 100, returnAmount: 100, reason: 'Damaged' as const }];
    const createOmit = mapReturnCreatePayload({ supplierId: SUP_UUID }, items);
    assert.equal('firmId' in createOmit, false);

    const updateWithFirm = mapReturnUpdatePayload({ firmId: FIRM_UUID });
    assert.equal(updateWithFirm.firmId, FIRM_UUID);
    const updateClear = mapReturnUpdatePayload({ firmId: null });
    assert.equal('firmId' in updateClear, true);
    assert.equal(updateClear.firmId, null);
  });

  it('maps Payment Out firm response & create/update payloads', () => {
    const pout = mapApiPaymentOutToUi({
      id: 'pout-1',
      organizationId: 'org-1',
      paymentNo: 'POUT-0001',
      supplierId: SUP_UUID,
      paymentDate: '2026-12-19',
      paymentType: 'Cash',
      amount: 500,
      status: 'Completed',
      firmId: FIRM_UUID,
      firmName: 'Yaa Trading Co.',
      firm: sampleFirm,
      createdAt: '2026-12-19T10:00:00.000Z',
    });
    assert.equal(pout.firmId, FIRM_UUID);
    assert.equal(pout.firmName, 'Yaa Trading Co.');

    const createFromBill = mapUiToCreatePaymentOutPayload({ supplierId: SUP_UUID, purchaseOrderId: PO_UUID, amount: 500, paymentType: 'Cash' });
    assert.equal('firmId' in createFromBill, false);

    const createWithFirm = mapUiToCreatePaymentOutPayload({ supplierId: SUP_UUID, amount: 500, paymentType: 'Cash', firmId: FIRM_UUID });
    assert.equal(createWithFirm.firmId, FIRM_UUID);

    const updateClear = mapUiToUpdatePaymentOutPayload({ amount: 500, firmId: null });
    assert.equal('firmId' in updateClear, true);
    assert.equal(updateClear.firmId, null);
  });

  it('maps Expense firm response & create/update payloads', () => {
    const exp = mapApiExpenseToUi({
      id: 'exp-1',
      organizationId: 'org-1',
      expenseNo: 'EXP-0001',
      categoryId: CAT_UUID,
      expenseDate: '2026-12-19',
      title: 'Office Stationery',
      amount: 200,
      taxPercent: 0,
      taxAmount: 0,
      totalAmount: 200,
      paymentMethod: 'Cash',
      firmId: FIRM_UUID,
      firmName: 'Yaa Trading Co.',
      firm: sampleFirm,
      createdAt: '2026-12-19T10:00:00.000Z',
      updatedAt: '2026-12-19T10:00:00.000Z',
    });
    assert.equal(exp.firmId, FIRM_UUID);
    assert.equal(exp.firmName, 'Yaa Trading Co.');

    const createOmit = mapUiToCreateExpensePayload({
      categoryId: CAT_UUID,
      expenseDate: '2026-12-19',
      title: 'Office Stationery',
      amount: 200,
      paymentMethod: 'Cash',
    });
    assert.equal('firmId' in createOmit, false);

    const createWithFirm = mapUiToCreateExpensePayload({
      categoryId: CAT_UUID,
      expenseDate: '2026-12-19',
      title: 'Office Stationery',
      amount: 200,
      paymentMethod: 'Cash',
      firmId: FIRM_UUID,
    });
    assert.equal(createWithFirm.firmId, FIRM_UUID);

    const updateClear = mapUiToUpdateExpensePayload({ title: 'Updated', firmId: null });
    assert.equal('firmId' in updateClear, true);
    assert.equal(updateClear.firmId, null);
  });
});
