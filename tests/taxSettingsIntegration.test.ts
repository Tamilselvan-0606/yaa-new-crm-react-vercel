import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeTaxSettingsData,
  normalizeTaxRateSlabs,
  buildTransactionGstRateOptions,
  buildProductTaxSelectOptions,
} from '../src/api/platform/taxSettingsHelpers';

describe('Sale Management Tax Settings & Slabs Integration (GET /settings/taxes)', () => {
  const liveApiPayload = {
    compliance: {
      enableGst: true,
      enableHsnSac: false,
      reverseCharge: false,
      enablePlaceOfSupply: false,
      compositeScheme: false,
      enableTcs: false,
      enableTds: false,
    },
    taxRates: [
      {
        id: 'cc298ec4-4377-4153-9865-00c0432d2ba5',
        name: 'GST 0.25%',
        rate: 0.25,
        cgst: 0.125,
        sgst: 0.125,
        igst: 0.25,
        label: 'IGST@0.25%, CGST@0.125%, SGST@0.125%',
        isDefault: false,
        active: true,
        updatedAt: '2026-11-27T10:09:01.724Z',
      },
      {
        id: '2793b51a-0695-49dc-8d50-0bc15bf9b42a',
        name: 'GST 3%',
        rate: 3,
        isDefault: false,
        active: true,
        updatedAt: '2026-11-27T10:09:01.724Z',
      },
      {
        id: '961e61d9-a482-4829-bad2-83dd434df43a',
        name: 'GST 3%',
        rate: 3,
        isDefault: false,
        active: true,
        updatedAt: '2026-11-27T10:09:01.724Z',
      },
      {
        id: '1b57abd2-b091-4feb-91dd-36d439dd9cdc',
        name: 'GST 5%',
        rate: 5,
        isDefault: false,
        active: true,
        updatedAt: '2026-11-27T10:09:01.724Z',
      },
      {
        id: '23a5a7d3-dbfd-4f36-a649-4e1a9d9efcc3',
        name: 'GST 12%',
        rate: 12,
        isDefault: false,
        active: true,
        updatedAt: '2026-11-27T10:09:01.724Z',
      },
      {
        id: 'ff79af84-cac0-4975-b708-621fe88b2110',
        name: 'GST 12%',
        rate: 12,
        isDefault: false,
        active: true,
        updatedAt: '2026-11-27T10:09:01.724Z',
      },
      {
        id: '1897477b-f359-40cd-a591-46a6cd4e90bb',
        name: 'GST 18%',
        rate: 18,
        cgst: 9,
        sgst: 9,
        igst: 18,
        label: 'IGST@18%, CGST@9%, SGST@9%',
        isDefault: true,
        active: true,
        updatedAt: '2026-12-08T08:55:29.789Z',
      },
      {
        id: '85f3515d-5658-4424-96ca-d76c9db32e7c',
        name: 'GST 18%',
        rate: 18,
        isDefault: true,
        active: true,
        updatedAt: '2026-11-27T10:09:01.724Z',
      },
      {
        id: '746805eb-15ab-4e64-88f3-d5c6986bbb31',
        name: 'GST 28%',
        rate: 28,
        isDefault: false,
        active: true,
        updatedAt: '2026-11-27T10:09:01.724Z',
      },
      {
        id: 'inactive-40',
        name: 'GST 40%',
        rate: 40,
        isDefault: false,
        active: false,
        updatedAt: '2026-11-27T10:09:01.724Z',
      },
    ],
  };

  it('extracts nested compliance flags and flat fallback compliance flags cleanly', () => {
    const normalized = normalizeTaxSettingsData(liveApiPayload);
    assert.equal(normalized.compliance.enableGst, true);
    assert.equal(normalized.compliance.enableHsnSac, false);
    assert.equal(normalized.compliance.enablePlaceOfSupply, false);
    assert.equal(normalized.defaultRate, 18);

    const flatPayload = normalizeTaxSettingsData({
      enableGst: false,
      enableHsnSac: true,
      enablePlaceOfSupply: false,
      taxRates: [],
    });
    assert.equal(flatPayload.compliance.enableGst, false);
    assert.equal(flatPayload.compliance.enableHsnSac, true);
    assert.equal(flatPayload.compliance.enablePlaceOfSupply, false);
  });

  it('filters inactive slabs, keeps all active API records by id, and sorts ascending', () => {
    const slabs = normalizeTaxRateSlabs(liveApiPayload.taxRates);
    assert.equal(slabs.length, 9);
    assert.deepEqual(
      slabs.map((s) => s.rate),
      [0.25, 3, 3, 5, 12, 12, 18, 18, 28],
    );
    assert.equal(slabs.some((s) => s.id === 'inactive-40'), false);
  });

  it('builds transaction GST rate options strictly from API slabs plus legacy (>0%) preservation', () => {
    const slabs = normalizeTaxRateSlabs(liveApiPayload.taxRates);
    const opts = buildTransactionGstRateOptions(slabs, 40);
    assert.deepEqual(
      opts.map((o) => o.value),
      ['0.25', '3', '5', '12', '18', '28', '40'],
    );
    assert.equal(opts.find((o) => o.value === '40')?.label, '40% (old slab)');

    const emptyOpts = buildTransactionGstRateOptions([], 0);
    assert.deepEqual(emptyOpts, []);
  });

  it('builds product tax options strictly from all active API slabs with full details and legacy preservation', () => {
    const slabs = normalizeTaxRateSlabs(liveApiPayload.taxRates);
    const opts = buildProductTaxSelectOptions(slabs, 'GST @ 40%');

    assert.deepEqual(
      opts.map((o) => o.value),
      [
        'GST @ 0.25%',
        'GST @ 3%',
        'GST @ 3%',
        'GST @ 5%',
        'GST @ 12%',
        'GST @ 12%',
        'GST @ 18%',
        'GST @ 18%',
        'GST @ 28%',
        'GST @ 40%',
      ],
    );
    const slab18 = opts.find((o) => o.value === 'GST @ 18%');
    assert.equal(slab18?.id, '1897477b-f359-40cd-a591-46a6cd4e90bb');
    assert.equal(slab18?.label, 'GST 18%');
    assert.equal(slab18?.subLabel, 'IGST@18%, CGST@9%, SGST@9%');
    assert.equal(slab18?.badge, 'Default');
    assert.equal(opts.find((o) => o.value === 'GST @ 40%')?.label, 'GST @ 40% (old slab)');
    assert.equal(opts.some((o) => o.value === 'None'), false);
  });

  it('prefers /settings/tax-rates over /settings/taxes and omits hardcoded slabs when empty', () => {
    const merged = normalizeTaxSettingsData(liveApiPayload, [
      {
        id: 'custom-14',
        name: 'Custom Slab 14%',
        rate: 14,
        isDefault: false,
        active: true,
      },
      {
        id: 'gst-18',
        name: 'GST 18%',
        rate: 18,
        isDefault: true,
        active: true,
      },
    ]);
    assert.deepEqual(merged.numericRates, [14, 18]);

    const txOptsEmpty = buildTransactionGstRateOptions([], 0);
    assert.deepEqual(txOptsEmpty, []);
  });
});
