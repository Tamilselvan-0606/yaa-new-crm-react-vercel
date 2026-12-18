import React from 'react';
import { ProductStockLabel } from '../ProductStockLabel';
import { getInitials } from '../../../views/sale-management/sales-hub/sales-invoice/salesInvoiceFormat';
import { useSaleTaxConfig } from '../../../hooks/useSaleTaxConfig';
import type { ApiProduct } from '../../../api/commerce/productTypes';

export interface ProductOptionRowProps {
  product: ApiProduct | Record<string, any>;
  priceType?: 'sale' | 'purchase';
}

const resolveProductGstPercent = (p: Record<string, any>): number => {
  const rawPct = p?.computed?.taxPercent ?? p?.taxPercent;
  if (typeof rawPct === 'number' && Number.isFinite(rawPct)) return Math.max(0, rawPct);
  if (typeof p?.taxRate === 'string') {
    const match = p.taxRate.match(/(\d+(?:\.\d+)?)/);
    if (match) return Math.max(0, Number(match[1]) || 0);
  }
  return 0;
};

/**
 * Rich product dropdown row rendered strictly from Product API (`GET /commerce/products`) data.
 */
export const ProductOptionRow: React.FC<ProductOptionRowProps> = ({
  product,
  priceType = 'sale',
}) => {
  const { enableGst, enableHsnSac } = useSaleTaxConfig();
  const p = product as Record<string, any>;
  const imgUrl = p.itemImage || p.image || p.imageUrl;
  const pName = p.productName || p.name || p.title || 'Product';
  const pSku = p.productCode || p.sku || p.code || 'PRD';
  const pCategory =
    typeof p.category === 'string' ? p.category : p.category?.name || '';
  const pUnit = p.unit || p.baseUnit?.shortCode || 'Pcs';
  const isService = String(p.itemType || '').toLowerCase() === 'service';
  const pStatus = p.status || 'Active';
  const isInactive = String(pStatus).toLowerCase() === 'inactive';

  const stockQty = p.currentStock ?? p.inStock ?? p.openingStock;
  const pGst = resolveProductGstPercent(p);

  const displayPrice = Number(
    priceType === 'purchase'
      ? (p.purchasePrice ?? p.costPrice ?? 0)
      : (p.computed?.finalSalePriceWithTax ?? p.salePrice ?? p.sellingPrice ?? 0),
  );
  const pMrp =
    p.mrp !== null && p.mrp !== undefined && Number(p.mrp) > 0
      ? Number(p.mrp)
      : null;

  return (
    <div className="w-full flex items-center justify-between gap-3 text-xs text-left">
      <div className="flex items-center gap-2.5 min-w-0 flex-1">
        <div className="w-8 h-8 rounded-full bg-purple-100 text-[#33077C] font-bold text-xs flex items-center justify-center shrink-0 border border-purple-200/60 overflow-hidden">
          {imgUrl ? (
            <img src={imgUrl} alt={pName} className="w-full h-full object-cover" />
          ) : (
            <span>{getInitials(pName, 'PR')}</span>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-bold text-slate-900 truncate">{pName}</span>
            {pCategory && (
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 font-medium truncate max-w-[120px]">
                {pCategory}
              </span>
            )}
            <span
              className={`text-[10px] px-2 py-0.5 rounded-full font-semibold border ${
                isInactive
                  ? 'bg-rose-50 text-rose-700 border-rose-200/60'
                  : 'bg-emerald-50 text-emerald-700 border-emerald-200/60'
              }`}
            >
              {pStatus}
            </span>
          </div>

          <div className="flex items-center gap-2 text-[11px] text-slate-500 mt-0.5 flex-wrap">
            <span className="font-mono text-slate-600">SKU: {pSku}</span>
            {isService ? (
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 font-semibold border border-indigo-200/60">
                Service
              </span>
            ) : (
              <ProductStockLabel
                qty={stockQty !== undefined && stockQty !== null ? Number(stockQty) : null}
                unit={pUnit}
              />
            )}
            {enableGst && pGst > 0 && (
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-purple-50 text-[#33077C] font-semibold border border-purple-200/60">
                GST {pGst}%
              </span>
            )}
            {enableHsnSac && p.hsnCode && (
              <span className="text-slate-400 font-mono text-[10px]">
                • HSN: {p.hsnCode}
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="shrink-0 text-right tabular-nums">
        <span className="font-bold text-[#33077C] text-xs block">
          ₹{displayPrice.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
        </span>
        {pMrp !== null && (
          <span className="text-[10px] text-slate-400 line-through block">
            MRP ₹{pMrp.toLocaleString('en-IN')}
          </span>
        )}
      </div>
    </div>
  );
};
