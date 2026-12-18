import { round2 } from './financialCalculations';
import type { ApiStockItem, StockComputed, StockTaxType } from '../api/commerce/stockTypes';
import { mapApiStockBatchToStockBatch, stockApi } from '../api/commerce/stockApi';
import { validateBatchStock, type FieldErrors } from './formValidation';

export interface SaleStockBatchLike {
  id?: string;
  batchNo?: string;
  quantity?: unknown;
  costPrice?: number;
  sellingPrice?: number;
  expDate?: string | null;
  mfgDate?: string | null;
  daysToExpiry?: number | null;
  status?: string;
}

export interface SaleStockProductLike {
  id?: string;
  productId?: string;
  name?: string;
  productName?: string;
  sku?: string;
  productCode?: string;
  category?: string;
  hsnCode?: string | null;
  unit?: string;
  itemType?: 'Product' | 'Service' | string;
  status?: string;
  inStock?: number;
  stockQty?: number;
  isLowStock?: boolean;
  price?: number;
  unitPrice?: number;
  sellingPrice?: number;
  salePrice?: number;
  salePriceTaxType?: StockTaxType;
  discountValue?: number;
  discountType?: 'Percentage' | 'Amount' | string;
  hasWholesale?: boolean;
  wholesalePrice?: number | null;
  wholesaleTaxType?: StockTaxType;
  minWholesaleQty?: number | null;
  taxPercent?: number;
  mrp?: number | null;
  isBatchTracking?: boolean;
  computed?: StockComputed | null;
  batches?: SaleStockBatchLike[];
}

export interface ComputedSaleLineValues {
  unitPrice: number;
  discountType: 'percent' | 'amount';
  discountPercent: number;
  discountAmount: number;
  taxPercent: number;
  isWholesaleApplied: boolean;
  isPartyRateApplied: boolean;
}

export interface MirroredLineDiscountResult {
  discountType: 'percent' | 'amount';
  discountPercent: number;
  discountAmount: number;
  calcDiscountPercent: number;
  calcDiscountAmount: number;
}

/**
 * Synchronizes Discount (%) and Discount (Amount) so both table columns always display
 * matching values while passing only the authoritative field (`discountType`) to
 * `calculateLineItem` / `calculateDocumentTotals` to avoid double-discounting.
 */
export const syncMirroredLineDiscounts = (params: {
  quantity: number;
  unitPrice: number;
  discountType?: string;
  discountPercent?: number;
  discountAmount?: number;
}): MirroredLineDiscountResult => {
  const qtyForGross = params.quantity > 0 ? params.quantity : 1;
  const gross = round2(Math.max(0, Number(params.unitPrice) || 0) * qtyForGross);
  const useAmt =
    String(params.discountType || '').toLowerCase() === 'amount' ||
    (Number(params.discountAmount) > 0 && Number(params.discountPercent) === 0);

  if (useAmt) {
    const amt = Math.min(
      gross,
      Math.max(0, round2(Number(params.discountAmount) || 0)),
    );
    const pct = gross > 0 ? Math.min(100, round2((amt / gross) * 100)) : 0;
    return {
      discountType: 'amount',
      discountPercent: pct,
      discountAmount: amt,
      calcDiscountPercent: 0,
      calcDiscountAmount: amt,
    };
  }

  const pct = Math.min(
    100,
    Math.max(0, round2(Number(params.discountPercent) || 0)),
  );
  const amt = gross > 0 ? round2((gross * pct) / 100) : 0;
  return {
    discountType: 'percent',
    discountPercent: pct,
    discountAmount: amt,
    calcDiscountPercent: pct,
    calcDiscountAmount: 0,
  };
};

const isInactiveBatchStatus = (status: unknown): boolean => {
  const s = String(status || '').trim().toLowerCase();
  return s === 'depleted' || s === 'expired';
};

/**
 * Guide Section 4: `GET /commerce/stocks` `batches` includes depleted and expired batches.
 * Filter them out in sales pickers, keeping an already-selected batch on an edited line if needed.
 */
export const filterAvailableBatchesForSale = <
  T extends SaleStockBatchLike = SaleStockBatchLike,
>(
  batches: readonly T[] | undefined | null,
  keepBatchNo?: string,
): T[] => {
  if (!Array.isArray(batches)) return [];
  const keep = keepBatchNo ? keepBatchNo.trim() : '';
  return batches.filter((b) => {
    if (!b || !b.batchNo) return false;
    if (keep && b.batchNo === keep) return true;
    if (isInactiveBatchStatus(b.status)) return false;
    const qty = Number(b.quantity ?? 0);
    if (Number.isFinite(qty) && qty <= 0) return false;
    return true;
  });
};

export const isServiceStockItem = (
  item: { itemType?: unknown } | undefined | null,
): boolean => String(item?.itemType || '').trim().toLowerCase() === 'service';

/**
 * Guide Section 5 picker price display: `computed.finalSalePriceWithTax` with graceful fallback.
 */
export const resolveStockPickerPrice = (item: SaleStockProductLike): number => {
  if (
    item.computed &&
    typeof item.computed.finalSalePriceWithTax === 'number' &&
    Number.isFinite(item.computed.finalSalePriceWithTax)
  ) {
    return item.computed.finalSalePriceWithTax;
  }
  return Number(item.sellingPrice ?? item.salePrice ?? item.unitPrice ?? item.price ?? 0) || 0;
};

/**
 * Resolves the authoritative line GST percentage from `computed.taxPercent` (0 when item-wise tax is off).
 */
export const resolveStockTaxPercent = (
  item: SaleStockProductLike,
  itemWiseTaxEnabled = true,
): number => {
  if (!itemWiseTaxEnabled) return 0;
  if (item.computed && typeof item.computed.taxPercent === 'number') {
    return Number.isFinite(item.computed.taxPercent) ? item.computed.taxPercent : 0;
  }
  const raw = Number(item.taxPercent ?? 0);
  return Number.isFinite(raw) ? raw : 0;
};

/**
 * Guide Section 5 line rate math (single source of truth across Invoice, Estimate, Proforma, Order, Challan):
 *  - Document APIs treat `unitPrice` as EX-TAX and add `taxPercent` on top, and apply `discountPercent` to `unitPrice`.
 *  - Never use `computed.taxableSaleUnitPrice` or `computed.netSalePrice` with a discount or discount applies twice.
 *  - Priority: party-wise rate or wholesale price (`hasWholesale && wholesalePrice != null && minWholesaleQty != null && quantity >= minWholesaleQty`)
 *    overrides batch price; otherwise when `isBatchTracking` and chosen batch has `sellingPrice > 0`, use it as `listPrice`.
 */
export const computeSaleLineFromStock = (
  item: SaleStockProductLike,
  quantity: number,
  opts?: {
    chosenBatch?: SaleStockBatchLike | null;
    partyRate?: number | null;
    itemWiseTaxEnabled?: boolean;
    itemWiseDiscountEnabled?: boolean;
    wholesaleEnabled?: boolean;
    ignoreWholesale?: boolean;
  },
): ComputedSaleLineValues => {
  const taxPercent = resolveStockTaxPercent(item, opts?.itemWiseTaxEnabled ?? true);
  const qty = Number(quantity) || 0;

  if (
    opts?.partyRate !== null &&
    opts?.partyRate !== undefined &&
    Number.isFinite(opts.partyRate)
  ) {
    return {
      unitPrice: round2(opts.partyRate),
      discountType: 'percent',
      discountPercent: 0,
      discountAmount: 0,
      taxPercent,
      isWholesaleApplied: false,
      isPartyRateApplied: true,
    };
  }

  const minWholesaleQty =
    item.minWholesaleQty !== null && item.minWholesaleQty !== undefined && item.minWholesaleQty !== ('' as any)
      ? Number(item.minWholesaleQty)
      : null;
  const hasComputedWholesaleField =
    Boolean(item.computed) &&
    Object.prototype.hasOwnProperty.call(item.computed, 'taxableWholesaleUnitPrice');
  const resolvedWholesaleExTax = hasComputedWholesaleField
    ? Number(item.computed?.taxableWholesaleUnitPrice ?? 0)
    : Number(item.wholesalePrice ?? 0) > 0
      ? item.wholesaleTaxType === 'Included' && taxPercent > 0
        ? round2(Number(item.wholesalePrice) / (1 + taxPercent / 100))
        : round2(Number(item.wholesalePrice))
      : 0;
  const wholesaleQualifies =
    opts?.wholesaleEnabled !== false &&
    !opts?.ignoreWholesale &&
    item.hasWholesale === true &&
    minWholesaleQty !== null &&
    Number.isFinite(minWholesaleQty) &&
    minWholesaleQty > 0 &&
    Number.isFinite(resolvedWholesaleExTax) &&
    resolvedWholesaleExTax > 0 &&
    qty >= minWholesaleQty;

  if (wholesaleQualifies) {
    return {
      unitPrice: round2(resolvedWholesaleExTax),
      discountType: 'percent',
      discountPercent: 0,
      discountAmount: 0,
      taxPercent,
      isWholesaleApplied: true,
      isPartyRateApplied: false,
    };
  }

  const baseListPrice = Number(
    item.computed?.computedSalePriceFromMrp ??
      item.sellingPrice ??
      item.salePrice ??
      item.unitPrice ??
      item.price ??
      0,
  ) || 0;

  const batchSellingPrice =
    item.isBatchTracking && opts?.chosenBatch && Number(opts.chosenBatch.sellingPrice) > 0
      ? Number(opts.chosenBatch.sellingPrice)
      : null;

  const listPrice = batchSellingPrice ?? baseListPrice;

  const unitPrice =
    item.salePriceTaxType === 'Included' && taxPercent > 0
      ? round2(listPrice / (1 + taxPercent / 100))
      : round2(listPrice);

  let discountType: 'percent' | 'amount' = 'percent';
  let discountPercent = 0;
  let discountAmount = 0;
  const lineQtyForDiscount = qty > 0 ? qty : 1;
  const isTaxIncludedList =
    item.salePriceTaxType === 'Included' &&
    taxPercent > 0 &&
    batchSellingPrice === null;

  if (opts?.itemWiseDiscountEnabled !== false) {
    if (String(item.discountType || '').toLowerCase() === 'amount') {
      const rawUnitAmt =
        Number(item.discountValue ?? 0) > 0
          ? Number(item.discountValue)
          : Number(item.computed?.saleDiscountAmount ?? 0);
      if (rawUnitAmt > 0) {
        const exTaxUnitAmt = isTaxIncludedList
          ? round2(rawUnitAmt / (1 + taxPercent / 100))
          : round2(rawUnitAmt);
        discountType = 'amount';
        discountAmount = round2(
          Math.min(
            unitPrice * lineQtyForDiscount,
            exTaxUnitAmt * lineQtyForDiscount,
          ),
        );
        if (batchSellingPrice !== null && batchSellingPrice !== baseListPrice) {
          discountPercent =
            listPrice > 0
              ? Math.min(100, Math.max(0, round2((rawUnitAmt / listPrice) * 100)))
              : 0;
        } else if (
          item.computed &&
          typeof item.computed.saleDiscountAmount === 'number'
        ) {
          discountPercent =
            listPrice > 0
              ? Math.min(
                  100,
                  Math.max(
                    0,
                    round2((item.computed.saleDiscountAmount / listPrice) * 100),
                  ),
                )
              : 0;
        } else {
          discountPercent =
            listPrice > 0
              ? Math.min(100, Math.max(0, round2((rawUnitAmt / listPrice) * 100)))
              : 0;
        }
      }
    } else if (batchSellingPrice !== null && batchSellingPrice !== baseListPrice) {
      const pct =
        item.discountValue !== undefined && Number(item.discountValue) > 0
          ? Number(item.discountValue)
          : baseListPrice > 0 && item.computed
            ? (item.computed.saleDiscountAmount / baseListPrice) * 100
            : 0;
      discountPercent = Math.min(100, Math.max(0, round2(pct)));
      discountAmount = round2((unitPrice * lineQtyForDiscount * discountPercent) / 100);
    } else if (
      item.computed &&
      typeof item.computed.saleDiscountAmount === 'number'
    ) {
      discountPercent =
        listPrice > 0
          ? Math.min(
              100,
              Math.max(
                0,
                round2((item.computed.saleDiscountAmount / listPrice) * 100),
              ),
            )
          : 0;
      discountAmount = round2((unitPrice * lineQtyForDiscount * discountPercent) / 100);
    } else if (Number(item.discountValue) > 0) {
      discountPercent = Math.min(
        100,
        Math.max(0, round2(Number(item.discountValue))),
      );
      discountAmount = round2((unitPrice * lineQtyForDiscount * discountPercent) / 100);
    }
  }

  return {
    unitPrice,
    discountType,
    discountPercent,
    discountAmount,
    taxPercent,
    isWholesaleApplied: false,
    isPartyRateApplied: false,
  };
};

export interface NegativeStockCheckLine {
  id?: string;
  productId?: string;
  productName?: string;
  itemType?: 'Product' | 'Service' | string;
  batch?: string;
  quantity?: unknown;
}

/**
 * Guide Section 6: Stop Sale on Negative Stock rules across UI billing screens:
 *  - Only enforced when `enforceStopSale` (`stopSaleOnNegativeStock && stockMaintenance`) is true.
 *  - Never blocks Services (`itemType === 'Service'`).
 *  - Never blocks because `isLowStock` is true: a low-stock item with enough quantity succeeds.
 *  - Blocks only when requested `quantity > available` (batch quantity or product `inStock`).
 */
export const computeNegativeStockLineErrors = (
  items: NegativeStockCheckLine[],
  opts: {
    enforceStopSale: boolean;
    resolveProductId?: (item: NegativeStockCheckLine) => string | undefined;
    getItemType?: (productId: string, item: NegativeStockCheckLine) => string | undefined;
    getBatchAvailable?: (productId: string, batchNo: string) => number | null;
    getProductStockQty?: (productId: string) => number | null | undefined;
    getBatchCredit?: (item: NegativeStockCheckLine, index: number) => number;
    getProductCredit?: (item: NegativeStockCheckLine, index: number) => number;
  },
): FieldErrors => {
  if (!opts.enforceStopSale) return {};

  const resolvedRows = items.map((it, i) => {
    const pid = (opts.resolveProductId ? opts.resolveProductId(it) : it.productId) || '';
    const itemType = it.itemType || (pid && opts.getItemType ? opts.getItemType(pid, it) : undefined);
    return {
      index: i,
      item: it,
      productId: pid,
      isService: isServiceStockItem({ itemType }),
    };
  });

  // 1. Batch-level availability check (skipping services and rows with unknown batch stock).
  const batchErrs = opts.getBatchAvailable
    ? validateBatchStock(
        resolvedRows.map((r) =>
          r.isService || !r.productId
            ? {}
            : {
                id: r.item.id,
                productId: r.productId,
                productName: r.item.productName,
                batch: r.item.batch,
                quantity: r.item.quantity,
              },
        ),
        {
          getAvailable: (line) =>
            line.productId && line.batch
              ? opts.getBatchAvailable!(line.productId, line.batch)
              : null,
          credit: opts.getBatchCredit
            ? (_line, i) => opts.getBatchCredit!(items[i], i)
            : undefined,
        },
      )
    : {};

  const out: FieldErrors = { ...batchErrs };

  // 2. Product-level stock check: sum demand across rows of the same product.
  if (!opts.getProductStockQty) return out;

  const productDemand = new Map<string, number>();
  const productCredit = new Map<string, number>();

  for (const r of resolvedRows) {
    if (r.isService || !r.productId) continue;
    const qty = Number(r.item.quantity) || 0;
    if (qty <= 0) continue;
    productDemand.set(r.productId, (productDemand.get(r.productId) || 0) + qty);
    if (opts.getProductCredit) {
      // Credit across lines of the same product comes from the existing saved document's total on that product
      productCredit.set(
        r.productId,
        Math.max(productCredit.get(r.productId) || 0, opts.getProductCredit(r.item, r.index)),
      );
    }
  }

  for (const r of resolvedRows) {
    const key = `items.${r.index}.quantity`;
    if (out[key] || r.isService || !r.productId) continue;
    const qty = Number(r.item.quantity) || 0;
    if (qty <= 0) continue;
    const rawInStock = opts.getProductStockQty(r.productId);
    if (rawInStock === null || rawInStock === undefined || !Number.isFinite(Number(rawInStock))) {
      continue;
    }
    const credit = productCredit.get(r.productId) || 0;
    const available = Number(rawInStock) + credit;
    const requestedTotal = productDemand.get(r.productId) || qty;

    if (requestedTotal > available) {
      if (available <= 0) {
        out[key] = 'Out of stock (0 available). Reduce quantity or disable Stop Sale on Negative Stock.';
      } else {
        out[key] = `Requested qty (${requestedTotal}) exceeds available stock (${available}).`;
      }
    }
  }

  return out;
};

/**
 * Maps a single row from `GET /commerce/stocks?activeOnly=true` into a unified item option
 * carrying pricing (`computed`, `sellingPrice`, `salePriceTaxType`, wholesale, MRP, GST) and stock/batches.
 */
export const mapStockApiItemToSalesPickerProduct = (s: ApiStockItem | any) => {
  const pid = String(s.productId || s.id || '');
  const name = s.productName || s.name || 'Unnamed Product';
  const sku = s.sku || s.productCode || s.code || '';
  const unit = s.unit && s.unit !== 'NONE' ? s.unit : 'PCS';
  const inStockNum = Number(s.inStock ?? s.currentStock ?? 0);
  const inStock = Number.isFinite(inStockNum) ? inStockNum : 0;
  const pickerPrice = resolveStockPickerPrice(s);
  const sellingPrice = Number(s.sellingPrice ?? s.salePrice ?? s.unitPrice ?? s.price ?? 0) || 0;
  const taxPercent = resolveStockTaxPercent(s);
  const rawBatches: any[] = Array.isArray(s.batches)
    ? s.batches
    : Array.isArray(s.stockBatches)
      ? s.stockBatches
      : [];

  return {
    id: pid,
    productId: pid,
    name,
    productName: name,
    sku,
    code: sku,
    productCode: sku,
    itemCode: sku,
    itemType: s.itemType || 'Product',
    status: s.status || 'Active',
    category: s.category || 'General',
    subcategory: s.subcategory || '',
    hsnCode: s.hsnCode || '',
    unit,
    baseUnit: s.baseUnit ?? null,
    secondaryUnit: s.secondaryUnit ?? null,
    price: pickerPrice,
    unitPrice: pickerPrice,
    sellingPrice,
    salePrice: Number(s.salePrice ?? s.sellingPrice ?? s.unitPrice ?? 0) || 0,
    salePriceTaxType: (s.salePriceTaxType || 'Excluded') as StockTaxType,
    discountValue: Number(s.discountValue ?? 0) || 0,
    discountType: s.discountType || 'Percentage',
    hasWholesale: Boolean(s.hasWholesale),
    wholesalePrice:
      s.wholesalePrice !== undefined && s.wholesalePrice !== null && s.wholesalePrice !== ''
        ? Number(s.wholesalePrice)
        : null,
    wholesaleTaxType: (s.wholesaleTaxType || 'Excluded') as StockTaxType,
    minWholesaleQty:
      s.minWholesaleQty !== undefined && s.minWholesaleQty !== null && s.minWholesaleQty !== ''
        ? Number(s.minWholesaleQty)
        : null,
    taxPercent,
    taxRate: s.taxRate ?? null,
    mrp: s.mrp !== undefined ? s.mrp : null,
    isBatchTracking: Boolean(s.isBatchTracking),
    computed: s.computed ?? null,
    cost: Number(s.unitCost ?? s.costPrice ?? s.purchasePrice ?? 0) || 0,
    stockQty: isServiceStockItem(s) ? undefined : inStock,
    inStock,
    stock: inStock,
    isLowStock: Boolean(s.isLowStock),
    imageUrl: s.itemImage || s.imageUrl || s.image || '',
    batches: rawBatches.map(mapApiStockBatchToStockBatch).filter((b) => Boolean(b.batchNo)),
  };
};

/**
 * Single-call billing item loader backed by `GET /commerce/stocks?activeOnly=true`.
 */
export const fetchSalesPickerStocks = async (searchQuery?: string) => {
  const q = searchQuery?.trim();
  const res = await stockApi.getStocks(
    q
      ? {
          activeOnly: true,
          page_no: 1,
          page_size: 50,
          pagination_required: true,
          search: q,
        }
      : {
          activeOnly: true,
          page_size: 200,
          pagination_required: false,
        },
  );
  const rows: any[] = Array.isArray(res?.data) ? res.data : [];
  return {
    raw: rows,
    items: rows.map(mapStockApiItemToSalesPickerProduct).filter((p) => Boolean(p.productId)),
  };
};

