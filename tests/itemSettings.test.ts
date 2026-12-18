import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSanitizedMrpMeta,
  calculatePriceFromMrp,
  computeTaxBasisFromMrp,
  filterActiveCustomFieldValues,
  normalizeCustomFieldConfig,
  resolvePartyWiseItemRate,
  validateItemCustomFields,
  validateItemSettings,
} from '../src/views/sale-management/inventory/mrpPricingUtils';
import type { ItemSettingsConfig } from '../src/views/sale-management/inventory/ItemSettingsModal';

const baseSettings: ItemSettingsConfig = {
  enableItem: true,
  stockMaintenance: true,
  manufacturing: false,
  showLowStockDialog: true,
  itemUnits: true,
  defaultUnitEnabled: false,
  defaultUnitId: '',
  defaultUnitLabel: '',
  itemCategory: true,
  partyWiseItemRate: true,
  description: false,
  descriptionLabel: 'Description',
  itemWiseTax: true,
  hsnSacCode: true,
  itemWiseDiscount: true,
  updateSalePriceFromTxn: true,
  quantityDecimalPlaces: 2,
  wholesalePrice: true,
  mrpEnabled: true,
  mrpLabel: 'MRP',
  calculateSalePriceFromMrpDisc: true,
  useMrpForBatchTracking: false,
  calculateTaxOnMrp: true,
  serialNoEnabled: false,
  serialNoLabel: 'Serial No.',
  batchNoEnabled: true,
  batchNoLabel: 'Batch No.',
  expDateEnabled: true,
  expDateFormat: 'mm/yy',
  expDateLabel: 'Exp. Date',
  mfgDateEnabled: true,
  mfgDateFormat: 'dd/mm/yy',
  mfgDateLabel: 'Mfg. Date',
  modelNoEnabled: false,
  modelNoLabel: 'Model No.',
  sizeEnabled: false,
  sizeLabel: 'Size',
  customFields: [
    { id: 'cf-1', name: 'Color', type: 'text', required: true, enabled: true, showInPrint: true },
    { id: 'cf-2', name: 'WeightKg', type: 'number', required: false, enabled: true, showInPrint: false },
    { id: 'cf-3', name: 'DisabledAttr', type: 'text', required: true, enabled: false, showInPrint: true },
  ],
};

describe('Item Settings validation & custom field normalization', () => {
  it('validates custom display labels only when corresponding features are enabled', () => {
    assert.deepEqual(validateItemSettings(baseSettings), {});

    const blankMrp = { ...baseSettings, mrpEnabled: true, mrpLabel: '   ' };
    assert.ok(validateItemSettings(blankMrp).mrpLabel);

    const disabledBlankMrp = { ...baseSettings, mrpEnabled: false, mrpLabel: '' };
    assert.equal(validateItemSettings(disabledBlankMrp).mrpLabel, undefined);

    const dupCustom = {
      ...baseSettings,
      customFields: [
        { id: '1', name: 'Brand', type: 'text' as const, required: false, enabled: true, showInPrint: true },
        { id: '2', name: 'brand', type: 'text' as const, required: false, enabled: true, showInPrint: true },
      ],
    };
    assert.ok(validateItemSettings(dupCustom)['customField:2']);
  });

  it('normalizes legacy custom fields safely', () => {
    const normalized = normalizeCustomFieldConfig({ id: 'x', name: '  Grade ', enabled: false }, 0);
    assert.deepEqual(normalized, {
      id: 'x',
      name: 'Grade',
      type: 'text',
      required: false,
      enabled: false,
      showInPrint: true,
    });
  });
});

describe('MRP pricing and tax valuation helpers', () => {
  it('calculates discounted sale price from MRP and discount percentage', () => {
    assert.equal(calculatePriceFromMrp('1000', '15'), '850');
    assert.equal(calculatePriceFromMrp('250', '0'), '250');
    assert.equal(calculatePriceFromMrp('', '10'), '');
  });

  it('computes MRP-inclusive GST tax basis', () => {
    const res = computeTaxBasisFromMrp('1180', 'GST @ 18%');
    assert.deepEqual(res, { mrp: 1180, rate: 18, taxAmount: 180 });
    assert.equal(computeTaxBasisFromMrp('0', 'GST @ 18%'), null);
  });
});

describe('Custom field validation & disabled payload exclusion', () => {
  it('ignores disabled custom fields during validation and value filtering', () => {
    const errs = validateItemCustomFields({ Color: '', WeightKg: 'abc' }, baseSettings);
    assert.equal(errs['customField:Color'], 'Color is required.');
    assert.equal(errs['customField:WeightKg'], 'WeightKg must be a valid number.');
    assert.equal(errs['customField:DisabledAttr'], undefined);

    const active = filterActiveCustomFieldValues(
      { Color: ' Navy ', WeightKg: '2.5', DisabledAttr: 'stale-value' },
      baseSettings,
    );
    assert.deepEqual(active, { Color: 'Navy', WeightKg: '2.5' });
  });

  it('excludes disabled MRP fields on create while preserving untouched existing values on edit', () => {
    const disabledMrpSettings = { ...baseSettings, mrpEnabled: false };
    const freshMeta = buildSanitizedMrpMeta(
      { mrp: '500', discOnMrpForSale: '10', calculateTaxOnMrp: true, customFieldValues: { DisabledAttr: 'x' } },
      disabledMrpSettings,
    );
    assert.equal(freshMeta.mrp, '');
    assert.equal(freshMeta.discOnMrpForSale, '');
    assert.deepEqual(freshMeta.customFieldValues, {});

    const editedMeta = buildSanitizedMrpMeta(
      { mrp: '', customFieldValues: { Color: 'Red' } },
      disabledMrpSettings,
      { mrp: '500', customFieldValues: { DisabledAttr: 'LegacyVal' } },
    );
    assert.equal(editedMeta.mrp, '500');
    assert.deepEqual(editedMeta.customFieldValues, { DisabledAttr: 'LegacyVal', Color: 'Red' });
  });
});

describe('Party-wise item rate lookup', () => {
  it('resolves the latest rate matching customer/supplier and product', () => {
    const invoices = [
      {
        customerId: 'cust-1',
        saleDate: '2026-11-10',
        items: [{ productId: 'prod-a', unitPrice: 410 }],
      },
      {
        customerId: 'cust-1',
        saleDate: '2026-11-28',
        items: [{ productId: 'prod-a', unitPrice: 445 }],
      },
      {
        customerId: 'cust-2',
        saleDate: '2026-12-01',
        items: [{ productId: 'prod-a', unitPrice: 499 }],
      },
    ];

    const rate = resolvePartyWiseItemRate(invoices, {
      partyId: 'cust-1',
      partyIdField: 'customerId',
      partyNameField: 'customerName',
      dateField: 'saleDate',
      priceField: 'unitPrice',
      productId: 'prod-a',
    });
    assert.equal(rate, 445);

    const missing = resolvePartyWiseItemRate(invoices, {
      partyId: 'cust-3',
      partyIdField: 'customerId',
      partyNameField: 'customerName',
      dateField: 'saleDate',
      priceField: 'unitPrice',
      productId: 'prod-a',
    });
    assert.equal(missing, null);
  });
});
