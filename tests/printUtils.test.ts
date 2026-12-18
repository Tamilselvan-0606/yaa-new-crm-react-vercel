import { describe, it } from 'node:test';
import assert from 'node:assert';
// printUtils pulls in app code that reads localStorage when it loads; Node has none, so give it a small stand-in
// and import the module afterwards.
const memory = new Map<string, string>();
(globalThis as any).localStorage ??= {
  getItem: (k: string) => (memory.has(k) ? memory.get(k)! : null),
  setItem: (k: string, v: string) => void memory.set(k, String(v)),
  removeItem: (k: string) => void memory.delete(k),
  clear: () => memory.clear(),
  key: (i: number) => Array.from(memory.keys())[i] ?? null,
  get length() {
    return memory.size;
  },
};
const {
  numberToWordsIndian,
  formatDocumentDiscountCell,
  formatDocumentTaxCell,
  resolveApiDocumentColumnTotals,
} = await import('../src/utils/printUtils');
const { withCalculatedLine } = await import('../src/utils/apiCalculatedValues');

describe('Print Utilities & Financial Formatting', () => {
  it('converts small integer amounts to Indian currency words', () => {
    assert.strictEqual(numberToWordsIndian(500), 'Five Hundred Rupees Only');
    assert.strictEqual(numberToWordsIndian(1250), 'One Thousand Two Hundred Fifty Rupees Only');
  });

  it('converts lakh and crore amounts correctly', () => {
    assert.strictEqual(numberToWordsIndian(100000), 'One Lakh Rupees Only');
    assert.strictEqual(numberToWordsIndian(1500000), 'Fifteen Lakh Rupees Only');
    assert.strictEqual(numberToWordsIndian(10000000), 'One Crore Rupees Only');
  });

  it('converts decimal paisa amounts correctly', () => {
    assert.strictEqual(numberToWordsIndian(125.50), 'One Hundred Twenty Five Rupees and Fifty Paise Only');
    assert.strictEqual(numberToWordsIndian(0.75), 'Seventy Five Paise Only');
  });

  it('handles zero gracefully', () => {
    assert.strictEqual(numberToWordsIndian(0), 'Zero Rupees Only');
  });
});

describe('API-Sourced Document Discount & GST Formatting', () => {
  it('formats API discount amount and percentage together, without inventing missing amounts', () => {
    assert.strictEqual(
      formatDocumentDiscountCell({ discountAmount: 5.71, discountPercent: 5 }),
      '₹5.71 (5%)'
    );
    assert.strictEqual(
      formatDocumentDiscountCell({ discountAmount: 5.71, discountPercent: 5 }, 'Rs. '),
      'Rs. 5.71 (5%)'
    );
    // Missing discountAmount -> never calculate locally, show percentage only or dash
    assert.strictEqual(
      formatDocumentDiscountCell({ discountAmount: undefined, discountPercent: 2.5 }),
      '2.5%'
    );
    assert.strictEqual(
      formatDocumentDiscountCell({ discountAmount: undefined, discountPercent: 0 }),
      '0%'
    );
    assert.strictEqual(
      formatDocumentDiscountCell({ discountAmount: undefined, discountPercent: undefined }),
      '—'
    );
  });

  it('formats API GST amount and percentage together when GST is active, without inventing missing amounts', () => {
    assert.strictEqual(
      formatDocumentTaxCell({ taxAmount: 5.43, taxPercent: 5 }, true),
      '₹5.43 (5%)'
    );
    assert.strictEqual(
      formatDocumentTaxCell({ taxAmount: 5.43, taxPercent: 5 }, true, 'Rs. '),
      'Rs. 5.43 (5%)'
    );
    // Missing taxAmount -> percentage only
    assert.strictEqual(
      formatDocumentTaxCell({ taxAmount: undefined, taxPercent: 18 }, true),
      '18%'
    );
    assert.strictEqual(
      formatDocumentTaxCell({ taxAmount: undefined, taxPercent: undefined }, true),
      '—'
    );
    // Non-GST mode
    assert.strictEqual(
      formatDocumentTaxCell({ taxAmount: 5.43, taxPercent: 5 }, false),
      '₹0.00 (0%)'
    );
  });

  it('resolves document column totals strictly from API amounts without local fallback math', () => {
    const totalsFromItems = resolveApiDocumentColumnTotals({
      items: [
        { name: 'Item A', quantity: 1, unitPrice: 114.29, discountAmount: 5.71, taxAmount: 5.43, total: 114 },
        { name: 'Item B', quantity: 2, unitPrice: 100, discountAmount: 10, taxAmount: 9, total: 199 },
      ],
      isGstActive: true,
    });
    assert.deepStrictEqual(totalsFromItems, {
      discountTotal: 15.71,
      taxTotal: 14.43,
      amountTotal: 313,
    });

    // Uses summary API discount & taxAmount when present
    const totalsFromSummary = resolveApiDocumentColumnTotals({
      items: [{ name: 'Item A', quantity: 1, unitPrice: 100, discountPercent: 10, taxPercent: 18, total: 106.2 }],
      isGstActive: true,
      discount: 10,
      tax: { withGst: true, taxAmount: 16.2 },
      grandTotal: 106.2,
    });
    assert.deepStrictEqual(totalsFromSummary, {
      discountTotal: 10,
      taxTotal: 16.2,
      amountTotal: 106.2,
    });

    // When API omits both line and summary discountAmount / taxAmount, returns undefined
    const omittedTotals = resolveApiDocumentColumnTotals({
      items: [{ name: 'Item A', quantity: 1, unitPrice: 100, discountPercent: 10, taxPercent: 18, total: 106.2 }],
      isGstActive: true,
    });
    assert.deepStrictEqual(omittedTotals, {
      discountTotal: undefined,
      taxTotal: undefined,
      amountTotal: 106.2,
    });
  });

  it('tracks apiDiscountAmount and apiTaxAmount strictly from raw API items in withCalculatedLine', () => {
    const withApiAmounts = withCalculatedLine(
      { total: 114, discountAmount: 999, taxAmount: 888 },
      { discountAmount: 5.71, taxAmount: 5.43 }
    );
    assert.strictEqual(withApiAmounts.apiDiscountAmount, 5.71);
    assert.strictEqual(withApiAmounts.apiTaxAmount, 5.43);

    // Even if base object had fallback discountAmount/taxAmount, api* fields remain undefined when raw API omitted them
    const withoutApiAmounts = withCalculatedLine(
      { total: 98280, discountAmount: 2400, taxAmount: 4680 },
      { discountPercent: 2.5, taxPercent: 5 }
    );
    assert.strictEqual(withoutApiAmounts.apiDiscountAmount, undefined);
    assert.strictEqual(withoutApiAmounts.apiTaxAmount, undefined);
  });
});
