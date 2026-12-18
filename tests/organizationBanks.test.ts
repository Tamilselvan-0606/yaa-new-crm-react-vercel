import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildBankAccountPayload,
} from '../src/api/platform/organizationBankApi';
import {
  buildOrganizationBankOptions,
  resolveBankAccountId,
  resolvePaymentModeDisplayValue,
} from '../src/hooks/useOrganizationBanks';
import {
  mapUiToCreatePaymentOutPayload,
  mapUiToUpdatePaymentOutPayload,
} from '../src/api/work/paymentOutApi';
import { mapSalePaymentInToApiPayload } from '../src/api/commerce/paymentInApi';
import { mapUiToCreateExpensePayload } from '../src/api/work/expenseApi';
import { mapSaleTransactionToInvoicePayload } from '../src/api/commerce/invoiceApi';
import {
  SALES_SPLIT_PAYMENT_METHODS,
  splitRowToPaymentFields,
} from '../src/utils/splitPayments';

const BANK_ID_1 = '11111111-1111-4111-8111-111111111101';
const BANK_ID_2 = '11111111-1111-4111-8111-111111111102';
const BANK_ID_3 = '11111111-1111-4111-8111-111111111103';

describe('Organization bank dropdown helpers', () => {
  it('builds bank dropdown options from API accountDisplayName and disambiguates duplicates', () => {
    const banks = [
      { id: BANK_ID_1, accountDisplayName: 'Sbi', bankName: 'State Bank of India', accountNumber: '123456789012', isDefault: true },
      { id: BANK_ID_2, accountDisplayName: 'Sbi', bankName: 'State Bank of India', accountNumber: '998877665544', isDefault: false },
      { id: BANK_ID_3, accountDisplayName: 'HDFC', bankName: 'HDFC Bank', accountNumber: null, isDefault: false },
    ];

    const opts = buildOrganizationBankOptions(banks as any);
    assert.deepEqual(
      opts.map((o) => o.label),
      ['Sbi (••9012)', 'Sbi (••5544)', 'HDFC'],
    );
    assert.equal(opts[0].isDefault, true);
    assert.equal(opts[2].accountNumber, undefined);

    // Resolves bankAccountId strictly from chosen bank option (never falls back to isDefault)
    assert.equal(resolveBankAccountId('HDFC', opts), BANK_ID_3);
    assert.equal(resolveBankAccountId('Sbi (••5544)', opts), BANK_ID_2);
    assert.equal(resolveBankAccountId('Cash', opts), undefined);
    assert.equal(resolveBankAccountId('UPI', opts), undefined);

    assert.equal(
      resolvePaymentModeDisplayValue('Bank Transfer', BANK_ID_2, opts),
      'Sbi (••5544)',
    );
  });

  it('passes bankAccountId cleanly without polluting notes across Payment Out, Payment In, Invoice, Split Rows & Expense', () => {
    const banks = [
      { id: BANK_ID_1, accountDisplayName: 'Sbi', bankName: 'State Bank of India', accountNumber: '123456789012', isDefault: true },
      { id: BANK_ID_3, accountDisplayName: 'HDFC', bankName: 'HDFC Bank', accountNumber: null, isDefault: false },
    ];
    const opts = buildOrganizationBankOptions(banks as any);

    const createOut = mapUiToCreatePaymentOutPayload({
      supplierId: '11111111-1111-4111-8111-111111111111',
      paymentType: 'Sbi',
      bankAccountId: BANK_ID_1,
      amount: 2500,
      notes: 'Supplier settlement',
    });
    assert.equal(createOut.paymentType, 'Bank Transfer');
    assert.equal(createOut.bankAccountId, BANK_ID_1);
    assert.equal(createOut.notes, 'Supplier settlement');

    const updateOut = mapUiToUpdatePaymentOutPayload({
      paymentType: 'Cash',
      bankAccountId: null,
      amount: 1200,
    });
    assert.equal(updateOut.paymentType, 'Cash');
    assert.equal(updateOut.bankAccountId, null);

    const payInPayload = mapSalePaymentInToApiPayload({
      partyName: 'Rajiee Bro',
      paymentType: 'HDFC',
      bankAccountId: BANK_ID_3,
      receivedAmount: 1500,
      date: '2026-12-11',
    });
    assert.equal(payInPayload.paymentType, 'Bank Transfer');
    assert.equal(payInPayload.bankAccountId, BANK_ID_3);
    assert.equal(payInPayload.notes, undefined);

    const expPayload = mapUiToCreateExpensePayload({
      categoryId: '11111111-1111-4111-8111-111111111199',
      expenseDate: '2026-12-11',
      title: 'Office WiFi',
      amount: 999,
      paymentMode: 'HDFC',
      bankAccountId: BANK_ID_3,
    });
    assert.equal(expPayload.paymentMethod, 'Bank Transfer');
    assert.equal(expPayload.bankAccountId, BANK_ID_3);

    const invPayload = mapSaleTransactionToInvoicePayload({
      customerName: 'Keerthivasan',
      saleDate: '2026-12-11',
      items: [{ id: '1', productId: 'p1', productName: 'Item', quantity: 1, unitPrice: 100, purchasePrice: 50, salesPrice: 100, discountPercent: 0, taxPercent: 0, total: 100 } as any],
      paidAmount: 100,
      paymentMethod: 'Bank Transfer',
      bankAccountId: BANK_ID_1,
    });
    assert.equal(invPayload.bankAccountId, BANK_ID_1);

    const splitFields = splitRowToPaymentFields(
      { id: 'sp_1', method: 'HDFC', amount: '500', reference: 'TXN123', bankDetails: '' },
      'PO-001',
      opts,
    );
    assert.equal(splitFields.paymentType, 'Bank Transfer');
    assert.equal(splitFields.bankAccountId, BANK_ID_3);
    assert.equal(splitFields.notes, 'Payment for PO-001 (HDFC)');

    assert.equal(SALES_SPLIT_PAYMENT_METHODS.includes('Bank Transfer'), false);
    assert.equal(SALES_SPLIT_PAYMENT_METHODS.includes('UPI'), false);
    assert.equal(SALES_SPLIT_PAYMENT_METHODS.includes('Card'), false);
    assert.deepEqual(SALES_SPLIT_PAYMENT_METHODS, ['Cash', 'Cheque', 'Online Payment']);
  });

  it('includes only entered fields in buildBankAccountPayload', () => {
    const minimal = buildBankAccountPayload({
      accountDisplayName: 'HDFC',
      openingBalance: '',
      asOfDate: '',
      accountNumber: '',
      ifscCode: '',
      bankName: '',
      accountHolderName: '',
      branchName: '',
      accountType: '',
      printBankDetailsOnInvoices: false,
      isDefault: false,
    });
    assert.deepEqual(minimal, {
      accountDisplayName: 'HDFC',
    });

    const full = buildBankAccountPayload({
      accountDisplayName: 'SBI Current',
      openingBalance: '50000',
      asOfDate: '2026-10-01',
      accountNumber: '120001388029',
      ifscCode: 'sbin0005803',
      bankName: 'State Bank of India',
      accountHolderName: '',
      branchName: '',
      accountType: '',
      printBankDetailsOnInvoices: true,
      isDefault: true,
    });
    assert.deepEqual(full, {
      accountDisplayName: 'SBI Current',
      openingBalance: 50000,
      asOfDate: '2026-10-01',
      printBankDetailsOnInvoices: true,
      accountNumber: '120001388029',
      bankName: 'State Bank of India',
      ifscCode: 'SBIN0005803',
      isDefault: true,
    });
  });
});
