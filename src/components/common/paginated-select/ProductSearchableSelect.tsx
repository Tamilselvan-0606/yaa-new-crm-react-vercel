import React, { useMemo, useCallback } from 'react';
import { SearchableSelect, SearchableOption } from '../SearchableSelect';
import { ProductOptionRow } from './ProductOptionRow';
import { usePaginatedDropdown } from '../../../hooks/usePaginatedDropdown';
import { productApi, ApiProduct, isProductActive } from '../../../api/commerce/productApi';

export interface ProductSearchableSelectProps {
  value: string;
  onChange: (productId: string, product?: ApiProduct) => void;
  selectedProduct?: {
    id: string;
    productName: string;
    productCode?: string;
    salePrice?: number;
    purchasePrice?: number;
    currentStock?: number;
  } | null;
  onAddNewProduct?: () => void;
  allowNone?: boolean;
  disabled?: boolean;
  placeholder?: string;
  className?: string;
  triggerClassName?: string;
  size?: 'sm' | 'md' | 'lg';
  priceType?: 'sale' | 'purchase';
}

export const ProductSearchableSelect: React.FC<ProductSearchableSelectProps> = ({
  value,
  onChange,
  selectedProduct,
  onAddNewProduct,
  allowNone = false,
  disabled = false,
  placeholder = 'Select Product...',
  className = '',
  triggerClassName = '',
  size = 'sm',
  priceType = 'sale',
}) => {
  const fetchPage = useCallback(
    async ({ page, limit, search }: { page: number; limit: number; search: string }) => {
      try {
        const res = await productApi.getProducts({
          activeOnly: true,
          page_no: page,
          page_size: limit,
          pagination_required: true,
          search: search || undefined,
        });

        let data = (res?.data || []).filter(isProductActive);
        const pagination = res?.pagination;

        // The server may ignore symbols it cannot search (e.g. "@@$$%%") and then return every product.
        // Keep only products that really contain the typed text in a searchable field.
        const q = (search || '').trim().toLowerCase();
        let narrowed = false;
        if (q) {
          const before = data.length;
          data = data.filter((p: any) =>
            [p.productName, p.name, p.productCode, p.sku, p.hsnCode, p.category, p.subcategory, p.barcode, p.batchNo]
              .some((f) => String(f ?? '').toLowerCase().includes(q)),
          );
          narrowed = data.length < before;
        }

        return {
          data,
          hasNextPage: narrowed ? false : pagination?.hasNextPage ?? (data.length >= limit),
          totalRecords: narrowed ? data.length : pagination?.totalRecords,
        };
      } catch (err) {
        console.warn('ProductSearchableSelect fetch error:', err);
        return {
          data: [],
          hasNextPage: false,
          totalRecords: 0,
        };
      }
    },
    []
  );

  const {
    items,
    isLoading,
    isLoadingMore,
    hasMore,
    totalRecords,
    handleSearch,
    loadMore,
    loadInitial,
  } = usePaginatedDropdown<ApiProduct>({
    fetchPage,
    limit: 10,
    getId: (p) => p.id,
  });

  const formatCurrency = (val: number) =>
    `₹${Number(val || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

  const options: SearchableOption[] = useMemo(() => {
    return items.filter(isProductActive).map((p) => {
      const anyP = p as any;
      const name = p.productName || anyP.name || anyP.title || '';
      const code = p.productCode || anyP.sku || '';
      const price = Number(
        priceType === 'purchase'
          ? (p.purchasePrice ?? anyP.costPrice ?? 0)
          : (p.salePrice ?? anyP.sellingPrice ?? 0),
      );
      const stock = Number(p.currentStock ?? anyP.inStock ?? p.openingStock ?? 0);
      return {
        value: p.id,
        label: name || code || 'Product',
        subLabel: `${code ? `SKU: ${code} • ` : ''}${priceType === 'purchase' ? 'Cost' : 'Price'}: ${formatCurrency(price)} • Stock: ${stock}`,
        customContent: <ProductOptionRow product={p} priceType={priceType} />,
        data: p,
      };
    });
  }, [items, priceType]);

  // Selected item preservation
  const selectedItemOption: SearchableOption | undefined = useMemo(() => {
    if (!value) return undefined;
    const inLoaded = options.find((o) => o.value === value);
    if (inLoaded) return inLoaded;

    if (selectedProduct && selectedProduct.id === value) {
      const anySel = selectedProduct as any;
      const name = selectedProduct.productName || anySel.name || '';
      const code = selectedProduct.productCode || anySel.sku || '';
      const price = Number(
        priceType === 'purchase'
          ? (selectedProduct.purchasePrice ?? anySel.costPrice ?? 0)
          : (selectedProduct.salePrice ?? anySel.sellingPrice ?? 0),
      );
      const stock = Number(selectedProduct.currentStock ?? anySel.inStock ?? 0);
      return {
        value: selectedProduct.id,
        label: name || code || 'Product',
        subLabel: `${code ? `SKU: ${code} • ` : ''}${priceType === 'purchase' ? 'Cost' : 'Price'}: ${formatCurrency(price)} • Stock: ${stock}`,
        customContent: <ProductOptionRow product={selectedProduct} priceType={priceType} />,
      };
    }
    return undefined;
  }, [value, options, selectedProduct, priceType]);

  const staticOptions: SearchableOption[] = useMemo(() => {
    if (!allowNone) return [];
    return [{ value: '', label: 'None / Select Later' }];
  }, [allowNone]);

  return (
    <SearchableSelect
      value={value}
      onChange={(val, opt) => onChange(val, opt?.data)}
      options={options}
      selectedItem={selectedItemOption}
      staticOptions={staticOptions}
      onOpen={loadInitial}
      onSearch={handleSearch}
      onLoadMore={loadMore}
      hasMore={hasMore}
      isLoading={isLoading}
      isLoadingMore={isLoadingMore}
      onAddNew={onAddNewProduct}
      addNewText="Add New Product"
      countLabel={{ singular: 'product', plural: 'products' }}
      totalCount={totalRecords}
      placeholder={placeholder}
      emptyText="No products found"
      disabled={disabled}
      className={className}
      triggerClassName={triggerClassName}
      size={size}
      allowClear
    />
  );
};

