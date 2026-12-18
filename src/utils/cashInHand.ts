import type { ApiSalesInvoice } from '../api/commerce/invoiceTypes';
import type {
  ApiCashLedgerItem,
  CashAdjustmentType,
} from '../api/commerce/cashInHandApi';

export type CashSourceModule =
  | 'customer-invoice'
  | 'payment-in'
  | 'payment-out'
  | 'purchase-order'
  | 'expense'
  | 'manual';

export interface CashLedgerRow {
  id: string;
  date: string;
  title: string;
  description?: string;
  documentNo?: string;
  partyName?: string;
  paymentMode?: string;
  type: 'Inflow' | 'Outflow';
  source: string;
  sourceModule?: CashSourceModule;
  sourceRecordId?: string;
  amount: number;
  bankAccountId?: string;
  bankName?: string;
  isAdjustment?: boolean;
  adjustmentId?: string;
  adjustmentType?: CashAdjustmentType | string;
  reversalOfId?: string;
  reversedById?: string;
  isReversed?: boolean;
}

const mapLedgerSourceToModule = (
  source?: string | null,
  isAdjustment?: boolean,
): CashSourceModule => {
  if (isAdjustment) return 'manual';
  const s = String(source || '').trim().toLowerCase();
  if (s.includes('customer invoice') || s.includes('invoice')) {
    return 'customer-invoice';
  }
  if (s.includes('payment-in') || s.includes('payment in')) {
    return 'payment-in';
  }
  if (s.includes('payment-out') || s.includes('payment out')) {
    return 'payment-out';
  }
  if (s.includes('purchase')) {
    return 'purchase-order';
  }
  if (s.includes('expense')) {
    return 'expense';
  }
  return 'manual';
};

export const mapApiCashLedgerItemToRow = (
  item: ApiCashLedgerItem,
): CashLedgerRow => {
  const isAdjustment = Boolean(item.isAdjustment);
  const partyOrName = (item.name || '').trim();
  const docNo = (item.documentNo || '').trim() || undefined;
  const note = (item.note || '').trim() || undefined;
  const bankLabel = (item.bankName || '').trim() || undefined;

  let title = partyOrName || item.type || item.source || 'Cash Transaction';
  if (isAdjustment) {
    title = bankLabel
      ? `${item.type} (${bankLabel})${note ? ` — ${note}` : ''}`
      : `${item.type}${note ? ` — ${note}` : ''}`;
  } else if (docNo && partyOrName && !partyOrName.includes(docNo)) {
    title = `${partyOrName} (${docNo})`;
  } else if (docNo && !partyOrName) {
    title = docNo;
  }

  const displaySource = item.reversalOfId
    ? `${item.type || item.source} (Reversal)`
    : item.type || item.source || 'Cash Transaction';

  return {
    id: item.id,
    date: (item.date || item.createdAt || new Date().toISOString()).slice(0, 10),
    title,
    description: note,
    documentNo: docNo,
    partyName: partyOrName || bankLabel || item.source || undefined,
    paymentMode: item.paymentMode || 'Cash',
    type: item.flow === 'Outflow' ? 'Outflow' : 'Inflow',
    source: displaySource,
    sourceModule: mapLedgerSourceToModule(item.source || item.type, isAdjustment),
    sourceRecordId: item.sourceRecordId || undefined,
    amount: Number(item.amount || 0),
    bankAccountId: item.bankAccountId || undefined,
    bankName: bankLabel,
    isAdjustment,
    adjustmentId: isAdjustment ? item.sourceRecordId || item.id : undefined,
    adjustmentType: isAdjustment ? item.type : undefined,
    reversalOfId: item.reversalOfId || undefined,
    reversedById: item.reversedById || undefined,
    isReversed: Boolean(item.isReversed || item.reversedById),
  };
};

export const getOppositeAdjustmentType = (
  type: CashAdjustmentType | string,
): CashAdjustmentType => {
  switch (type) {
    case 'Add Cash':
      return 'Reduce Cash';
    case 'Reduce Cash':
      return 'Add Cash';
    case 'Deposit to Bank':
      return 'Withdraw from Bank';
    case 'Withdraw from Bank':
      return 'Deposit to Bank';
    default:
      return 'Reduce Cash';
  }
};

export const hasDuplicateReversal = (
  entries: Array<{ id: string; reversalOfId?: string | null; reversedById?: string | null }>,
  targetId: string,
): boolean => {
  const target = entries.find((e) => e.id === targetId);
  if (target?.reversedById) return true;
  return entries.some((e) => e.reversalOfId === targetId);
};

const todayIso = () => new Date().toISOString().split('T')[0];

export const isCashPaymentMethod = (method?: string | null): boolean =>
  String(method || '').trim().toLowerCase().includes('cash');

export const isInvoiceEligibleForCashLedger = (apiInv: ApiSalesInvoice): boolean => {
  if (apiInv.deletedAt) return false;
  const invStatus = String(apiInv.invoiceStatus || '').trim().toLowerCase();
  const saleStatus = String(apiInv.saleStatus || apiInv.status || '').trim().toLowerCase();
  if (invStatus === 'draft' || saleStatus === 'draft' || saleStatus === 'cancelled') {
    return false;
  }
  return true;
};

/**
 * Identifies paid customer invoices from GET /commerce/invoices that lack payment
 * breakdowns (`payments`, `paymentSplits`, `paymentMethod`) so the view can hydrate them
 * individually with GET /commerce/invoices/{id}.
 */
export const needsInvoicePaymentHydration = (apiInv: ApiSalesInvoice): boolean => {
  if (!isInvoiceEligibleForCashLedger(apiInv)) return false;
  const paid = Number(apiInv.paidAmount ?? 0);
  if (!(paid > 0)) return false;
  const hasPayments = Array.isArray(apiInv.payments) && apiInv.payments.length > 0;
  const hasSplits = Array.isArray(apiInv.paymentSplits) && apiInv.paymentSplits.length > 0;
  const hasMethod = Boolean(String(apiInv.paymentMethod || '').trim());
  return !hasPayments && !hasSplits && !hasMethod;
};

/**
 * Builds Cash In-Hand inflow rows strictly from Customer Sales Invoices (excluding Draft,
 * Cancelled, Deleted, and non-cash payments, without double-counting `payments[]` vs `paidAmount`).
 */
export const extractCashInflowRowsFromInvoices = (
  invoices: ApiSalesInvoice[],
): CashLedgerRow[] => {
  const rows: CashLedgerRow[] = [];

  invoices.forEach((apiInv) => {
    if (!isInvoiceEligibleForCashLedger(apiInv)) return;

    const paidAmount = Number(apiInv.paidAmount ?? 0);
    const customerName =
      (
        apiInv.customerName ||
        apiInv.partyName ||
        apiInv.customer?.name ||
        'Customer'
      ).trim() || 'Customer';
    const invoiceNo = (apiInv.invoiceNo || 'Sales Invoice').trim();
    const baseDate = (
      apiInv.saleDate ||
      apiInv.invoiceDate ||
      apiInv.createdAt ||
      todayIso()
    ).slice(0, 10);
    const title = `${customerName} (${invoiceNo})`;

    const activePayments = Array.isArray(apiInv.payments)
      ? apiInv.payments.filter(
          (p) => String(p.status || '').trim().toLowerCase() !== 'cancelled',
        )
      : [];

    if (activePayments.length > 0) {
      let paymentsTotal = 0;
      activePayments.forEach((p, idx) => {
        const amt = Number(p.receivedAmount ?? p.amount ?? 0);
        if (!(amt > 0)) return;
        paymentsTotal += amt;

        const method =
          p.paymentType ||
          (p as { paymentMethod?: string; method?: string }).paymentMethod ||
          (p as { method?: string }).method;
        if (!isCashPaymentMethod(method)) return;

        const payDate = (
          p.date ||
          p.paymentDate ||
          p.createdAt ||
          baseDate
        ).slice(0, 10);

        const receiptRef = p.receiptNo?.trim();
        rows.push({
          id: `inv_${apiInv.id}_pay_${p.id || idx}`,
          date: payDate,
          title,
          description:
            p.notes?.trim() ||
            p.description?.trim() ||
            apiInv.notes?.trim() ||
            `Cash payment${receiptRef ? ` (${receiptRef})` : ''} for Customer Invoice ${invoiceNo}`,
          documentNo: invoiceNo,
          partyName: customerName,
          paymentMode: method || 'Cash',
          type: 'Inflow',
          source: 'Customer Invoice',
          sourceModule: 'customer-invoice',
          sourceRecordId: apiInv.id,
          amount: amt,
        });
      });

      // Only add upfront cash if `paidAmount` exceeds recorded `payments[]` total
      const remainingPaid = paidAmount - paymentsTotal;
      if (remainingPaid > 0.01) {
        if (Array.isArray(apiInv.paymentSplits) && apiInv.paymentSplits.length > 0) {
          let splitRemaining = remainingPaid;
          apiInv.paymentSplits.forEach((split, idx) => {
            const splitAmt = Number(split.amount || 0);
            if (!(splitAmt > 0) || !isCashPaymentMethod(split.method) || splitRemaining <= 0.01) {
              return;
            }
            const used = Math.min(splitAmt, splitRemaining);
            splitRemaining -= used;
            rows.push({
              id: `inv_${apiInv.id}_split_${split.id || idx}`,
              date: baseDate,
              title,
              description:
                apiInv.notes?.trim() ||
                `Cash split payment for Customer Invoice ${invoiceNo}`,
              documentNo: invoiceNo,
              partyName: customerName,
              paymentMode: split.method || 'Cash',
              type: 'Inflow',
              source: 'Customer Invoice',
              sourceModule: 'customer-invoice',
              sourceRecordId: apiInv.id,
              amount: used,
            });
          });
        } else if (isCashPaymentMethod(apiInv.paymentMethod)) {
          rows.push({
            id: `inv_${apiInv.id}`,
            date: baseDate,
            title,
            description:
              apiInv.notes?.trim() ||
              `Cash received for Customer Invoice ${invoiceNo}`,
            documentNo: invoiceNo,
            partyName: customerName,
            paymentMode: apiInv.paymentMethod || 'Cash',
            type: 'Inflow',
            source: 'Customer Invoice',
            sourceModule: 'customer-invoice',
            sourceRecordId: apiInv.id,
            amount: remainingPaid,
          });
        }
      }
      return;
    }

    if (!(paidAmount > 0)) return;

    if (Array.isArray(apiInv.paymentSplits) && apiInv.paymentSplits.length > 0) {
      apiInv.paymentSplits.forEach((split, idx) => {
        const amt = Number(split.amount || 0);
        if (!(amt > 0) || !isCashPaymentMethod(split.method)) return;
        rows.push({
          id: `inv_${apiInv.id}_split_${split.id || idx}`,
          date: baseDate,
          title,
          description:
            apiInv.notes?.trim() ||
            `Cash split payment for Customer Invoice ${invoiceNo}`,
          documentNo: invoiceNo,
          partyName: customerName,
          paymentMode: split.method || 'Cash',
          type: 'Inflow',
          source: 'Customer Invoice',
          sourceModule: 'customer-invoice',
          sourceRecordId: apiInv.id,
          amount: amt,
        });
      });
      return;
    }

    if (isCashPaymentMethod(apiInv.paymentMethod)) {
      rows.push({
        id: `inv_${apiInv.id}`,
        date: baseDate,
        title,
        description:
          apiInv.notes?.trim() ||
          `Cash received for Customer Invoice ${invoiceNo}`,
        documentNo: invoiceNo,
        partyName: customerName,
        paymentMode: apiInv.paymentMethod || 'Cash',
        type: 'Inflow',
        source: 'Customer Invoice',
        sourceModule: 'customer-invoice',
        sourceRecordId: apiInv.id,
        amount: paidAmount,
      });
    }
  });

  return rows;
};
