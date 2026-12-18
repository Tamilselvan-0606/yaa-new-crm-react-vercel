import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  extractCashInflowRowsFromInvoices,
  getOppositeAdjustmentType,
  hasDuplicateReversal,
  mapApiCashLedgerItemToRow,
  needsInvoicePaymentHydration,
} from '../src/utils/cashInHand';
import {
  buildCashAdjustmentPayload,
  isCashReversalEndpointUnsupported,
} from '../src/api/commerce/cashInHandApi';
import type { ApiSalesInvoice } from '../src/api/commerce/invoiceTypes';

const baseInv = (overrides: Partial<ApiSalesInvoice> = {}): ApiSalesInvoice => ({
  id: 'inv-1',
  invoiceNo: 'INV-2026-0001',
  customerName: 'Keerthivasan',
  saleDate: '2026-12-09',
  invoiceStatus: 'Invoiced',
  saleStatus: 'Confirmed',
  paidAmount: 0,
  items: [],
  createdAt: '2026-12-09T10:00:00.000Z',
  updatedAt: '2026-12-09T10:00:00.000Z',
  ...overrides,
});

describe('Cash In-Hand Customer Invoice extraction', () => {
  it('extracts cash rows from Customer Invoices using paymentMethod when payments[] is empty', () => {
    const rows = extractCashInflowRowsFromInvoices([
      baseInv({ id: 'i1', invoiceNo: 'INV-0001', paidAmount: 5000, paymentMethod: 'Cash' }),
      baseInv({ id: 'i2', invoiceNo: 'INV-0002', customerName: 'Sujay', paidAmount: 3000, paymentMethod: 'UPI' }),
    ]);

    assert.equal(rows.length, 1);
    assert.deepEqual(rows[0], {
      id: 'inv_i1',
      date: '2026-12-09',
      title: 'Keerthivasan (INV-0001)',
      description: 'Cash received for Customer Invoice INV-0001',
      documentNo: 'INV-0001',
      partyName: 'Keerthivasan',
      paymentMode: 'Cash',
      type: 'Inflow',
      source: 'Customer Invoice',
      sourceModule: 'customer-invoice',
      sourceRecordId: 'i1',
      amount: 5000,
    });
  });

  it('extracts only the Cash portion from split payments on an invoice', () => {
    const rows = extractCashInflowRowsFromInvoices([
      baseInv({
        id: 'i3',
        invoiceNo: 'INV-0003',
        paidAmount: 5000,
        paymentSplits: [
          { id: 's1', method: 'Cash', amount: 2000 },
          { id: 's2', method: 'UPI', amount: 3000 },
        ],
      }),
    ]);

    assert.equal(rows.length, 1);
    assert.equal(rows[0].amount, 2000);
    assert.equal(rows[0].source, 'Customer Invoice');
    assert.equal(rows[0].title, 'Keerthivasan (INV-0003)');
  });

  it('prefers payments[] records without double-counting invoice paidAmount', () => {
    const rows = extractCashInflowRowsFromInvoices([
      baseInv({
        id: 'i4',
        invoiceNo: 'INV-0004',
        paidAmount: 5000,
        paymentMethod: 'Cash',
        payments: [
          {
            id: 'p1',
            paymentType: 'Cash',
            receivedAmount: 3500,
            date: '2026-12-10',
            status: 'Completed',
          },
          {
            id: 'p2',
            paymentType: 'Bank Transfer',
            receivedAmount: 1500,
            date: '2026-12-10',
            status: 'Completed',
          },
        ],
      }),
    ]);

    assert.equal(rows.length, 1);
    assert.equal(rows[0].amount, 3500);
    assert.equal(rows[0].date, '2026-12-10');
    assert.equal(rows[0].title, 'Keerthivasan (INV-0004)');
  });

  it('excludes draft, cancelled, deleted, and cancelled-payment records', () => {
    const rows = extractCashInflowRowsFromInvoices([
      baseInv({ id: 'd1', invoiceStatus: 'Draft', paidAmount: 1000, paymentMethod: 'Cash' }),
      baseInv({ id: 'c1', saleStatus: 'Cancelled', paidAmount: 1000, paymentMethod: 'Cash' }),
      baseInv({ id: 'x1', deletedAt: '2026-12-10T00:00:00Z', paidAmount: 1000, paymentMethod: 'Cash' }),
      baseInv({
        id: 'p-can',
        paidAmount: 0,
        payments: [{ id: 'pm1', paymentType: 'Cash', receivedAmount: 1000, status: 'Cancelled' }],
      }),
    ]);

    assert.equal(rows.length, 0);
  });

  it('flags paid active invoices without inline payment metadata for detail hydration', () => {
    assert.equal(
      needsInvoicePaymentHydration(baseInv({ paidAmount: 2500, paymentMethod: null, paymentSplits: [], payments: [] })),
      true,
    );
    assert.equal(
      needsInvoicePaymentHydration(baseInv({ paidAmount: 2500, paymentMethod: 'Cash' })),
      false,
    );
    assert.equal(
      needsInvoicePaymentHydration(baseInv({ paidAmount: 0 })),
      false,
    );
  });

  it('computes opposite adjustment types, blocks duplicate reversals, and detects unsupported backend responses', () => {
    assert.equal(getOppositeAdjustmentType('Add Cash'), 'Reduce Cash');
    assert.equal(getOppositeAdjustmentType('Reduce Cash'), 'Add Cash');
    assert.equal(getOppositeAdjustmentType('Deposit to Bank'), 'Withdraw from Bank');
    assert.equal(getOppositeAdjustmentType('Withdraw from Bank'), 'Deposit to Bank');

    const entries = [
      { id: 'adj_1', reversalOfId: undefined, reversedById: undefined },
      { id: 'adj_2', reversalOfId: undefined, reversedById: 'rev_2' },
      { id: 'adj_3', reversalOfId: 'adj_2', reversedById: undefined },
      { id: 'adj_4', reversalOfId: undefined, reversedById: undefined },
      { id: 'rev_4', reversalOfId: 'adj_4', reversedById: undefined },
    ];
    assert.equal(hasDuplicateReversal(entries, 'adj_1'), false);
    assert.equal(hasDuplicateReversal(entries, 'adj_2'), true);
    assert.equal(hasDuplicateReversal(entries, 'adj_4'), true);

    assert.equal(isCashReversalEndpointUnsupported({ response: { status: 404 } }), true);
    assert.equal(isCashReversalEndpointUnsupported({ response: { status: 501 } }), true);
    assert.equal(isCashReversalEndpointUnsupported({ response: { status: 500 } }), false);
  });

  it('maps GET /commerce/cash-in-hand/ledger transactions cleanly for view/edit/reverse/source navigation', () => {
    const invRow = mapApiCashLedgerItemToRow({
      id: 'invoice:inv-1:0',
      source: 'Customer Invoice',
      sourceRecordId: 'inv-1',
      type: 'Customer Invoice',
      flow: 'Inflow',
      amount: 20000,
      date: '2026-12-10',
      documentNo: 'INV-2026-0001',
      name: 'Acme Technologies',
      paymentMode: 'Cash',
      note: null,
      bankAccountId: null,
      bankName: null,
      isAdjustment: false,
      reversalOfId: null,
      reversedById: null,
    });
    assert.equal(invRow.type, 'Inflow');
    assert.equal(invRow.sourceModule, 'customer-invoice');
    assert.equal(invRow.title, 'Acme Technologies (INV-2026-0001)');
    assert.equal(invRow.isAdjustment, false);

    const adjRow = mapApiCashLedgerItemToRow({
      id: 'adj-1',
      source: 'Add Cash',
      sourceRecordId: 'adj-1',
      type: 'Add Cash',
      flow: 'Inflow',
      amount: 5000,
      date: '2026-12-10',
      documentNo: null,
      name: 'Opening petty cash',
      paymentMode: 'Cash',
      note: 'Opening petty cash',
      bankAccountId: null,
      bankName: null,
      isAdjustment: true,
      reversalOfId: null,
      reversedById: 'rev-1',
      isReversed: true,
    });
    assert.equal(adjRow.isAdjustment, true);
    assert.equal(adjRow.adjustmentId, 'adj-1');
    assert.equal(adjRow.isReversed, true);
    assert.equal(adjRow.sourceModule, 'manual');
  });

  it('includes only entered fields in buildCashAdjustmentPayload', () => {
    const simple = buildCashAdjustmentPayload({
      date: '2026-12-11',
      type: 'Add Cash',
      amount: '5000',
      bankAccountId: '',
      note: '   ',
    });
    assert.deepEqual(simple, {
      date: '2026-12-11',
      type: 'Add Cash',
      amount: 5000,
    });

    const deposit = buildCashAdjustmentPayload({
      date: '2026-12-11',
      type: 'Deposit to Bank',
      amount: '2500',
      bankAccountId: 'bank-1',
      note: 'Evening cash deposit',
    });
    assert.deepEqual(deposit, {
      date: '2026-12-11',
      type: 'Deposit to Bank',
      amount: 2500,
      bankAccountId: 'bank-1',
      note: 'Evening cash deposit',
    });

    const editWithoutBank = buildCashAdjustmentPayload(
      {
        date: '2026-12-11',
        type: 'Reduce Cash',
        amount: '1000',
        bankAccountId: '',
        note: '',
      },
      { isEdit: true, previousBankAccountId: null },
    );
    assert.deepEqual(editWithoutBank, {
      date: '2026-12-11',
      type: 'Reduce Cash',
      amount: 1000,
    });
  });
});
