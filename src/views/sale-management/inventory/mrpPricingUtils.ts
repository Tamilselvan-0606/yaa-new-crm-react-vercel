/**
 * Shared MRP pricing calculation and per-product extended metadata helpers.
 * Used by both AddItemModal and InventoryProductsView to keep MRP-based
 * pricing and dynamic settings fields (Serial No., Batch MRP, Model No.,
 * Size, Manufacturing, Custom Fields) consistent without modifying backend schemas.
 */

import type {
  ItemCustomFieldConfig,
  ItemSettingsConfig,
} from "./ItemSettingsModal";

export const normalizeCustomFieldConfig = (
  cf: any,
  idx = 0,
): ItemCustomFieldConfig => ({
  id: String(cf?.id || `cf-${idx}`),
  name: String(cf?.name || "").trim(),
  type: cf?.type === "number" || cf?.type === "date" ? cf.type : "text",
  required: Boolean(cf?.required),
  enabled: cf?.enabled !== undefined ? Boolean(cf.enabled) : true,
  showInPrint: cf?.showInPrint !== undefined ? Boolean(cf.showInPrint) : true,
});

export const validateItemSettings = (
  cfg: ItemSettingsConfig,
): Record<string, string> => {
  const errors: Record<string, string> = {};
  if (cfg.mrpEnabled && !String(cfg.mrpLabel || "").trim()) {
    errors.mrpLabel = "MRP display label cannot be empty.";
  }
  if (cfg.batchNoEnabled && !String(cfg.batchNoLabel || "").trim()) {
    errors.batchNoLabel = "Batch No. display label cannot be empty.";
  }
  if (cfg.expDateEnabled && !String(cfg.expDateLabel || "").trim()) {
    errors.expDateLabel = "Exp Date display label cannot be empty.";
  }
  if (cfg.mfgDateEnabled && !String(cfg.mfgDateLabel || "").trim()) {
    errors.mfgDateLabel = "Mfg Date display label cannot be empty.";
  }
  const seen = new Set<string>();
  for (const cf of cfg.customFields || []) {
    const trimmed = String(cf.name || "").trim();
    if (!trimmed) {
      errors[`customField:${cf.id}`] = "Custom field label cannot be empty.";
      continue;
    }
    const lower = trimmed.toLowerCase();
    if (seen.has(lower)) {
      errors[`customField:${cf.id}`] = `Duplicate custom field "${trimmed}".`;
    }
    seen.add(lower);
  }
  return errors;
};

export interface ProductMrpMeta {
  mrp?: string | number;
  discOnMrpForSale?: string | number;
  discOnMrpForWholesale?: string | number;
  calculateTaxOnMrp?: boolean;
  serialNo?: string;
  modelNo?: string;
  size?: string;
  batchMrp?: string | number;
  manufacturingCost?: string | number;
  rawMaterialNotes?: string;
  customFieldValues?: Record<string, string>;
}

export interface MrpFieldHandlersConfig {
  itemSettings: ItemSettingsConfig;
  getValues: (field: any) => any;
  setValue: (field: any, value: any, options?: any) => void;
  shouldValidate?: boolean;
  onSalePriceAutoUpdated?: (nextSalePrice: string) => void;
  onWholesalePriceAutoUpdated?: (nextWholesalePrice: string) => void;
}

/** Creates shared change handlers that recalculate Sale Price & Wholesale Price from MRP inputs. */
export const createMrpFieldHandlers = ({
  itemSettings,
  getValues,
  setValue,
  shouldValidate = false,
  onSalePriceAutoUpdated,
  onWholesalePriceAutoUpdated,
}: MrpFieldHandlersConfig) => {
  const autoCalcEnabled = Boolean(itemSettings.calculateSalePriceFromMrpDisc);
  const wholesaleEnabled =
    Boolean(itemSettings.wholesalePrice) &&
    getValues("itemType") === "Product";

  const onMrpChange = (nextMrp: string) => {
    setValue("mrp", nextMrp, { shouldValidate });
    if (!autoCalcEnabled) return;

    const saleDisc = getValues("discOnMrpForSale");
    const nextSalePrice = calculatePriceFromMrp(nextMrp, saleDisc);
    setValue("salePrice", nextSalePrice, { shouldValidate });
    onSalePriceAutoUpdated?.(nextSalePrice);

    const wholesaleDisc = getValues("discOnMrpForWholesale");
    const hasWholesale = Boolean(getValues("hasWholesale"));
    const hasWholesaleDisc =
      wholesaleDisc !== undefined && String(wholesaleDisc).trim() !== "";

    if (wholesaleEnabled && (hasWholesale || hasWholesaleDisc)) {
      if (hasWholesaleDisc && nextMrp !== "" && !hasWholesale) {
        setValue("hasWholesale", true);
      }
      const nextWholesalePrice = calculatePriceFromMrp(nextMrp, wholesaleDisc);
      setValue("wholesalePrice", nextWholesalePrice, { shouldValidate });
      onWholesalePriceAutoUpdated?.(nextWholesalePrice);
    }
  };

  const onDiscOnMrpForSaleChange = (nextDisc: string) => {
    setValue("discOnMrpForSale", nextDisc, { shouldValidate });
    if (!autoCalcEnabled) return;

    const currentMrp = getValues("mrp");
    if (currentMrp === undefined || String(currentMrp).trim() === "") return;

    const nextSalePrice = calculatePriceFromMrp(currentMrp, nextDisc);
    setValue("salePrice", nextSalePrice, { shouldValidate });
    onSalePriceAutoUpdated?.(nextSalePrice);
  };

  const onDiscOnMrpForWholesaleChange = (nextDisc: string) => {
    setValue("discOnMrpForWholesale", nextDisc, { shouldValidate });
    if (!autoCalcEnabled || !wholesaleEnabled) return;

    const currentMrp = getValues("mrp");
    if (currentMrp === undefined || String(currentMrp).trim() === "") return;

    if (nextDisc.trim() !== "" && !getValues("hasWholesale")) {
      setValue("hasWholesale", true);
    }
    const nextWholesalePrice = calculatePriceFromMrp(currentMrp, nextDisc);
    setValue("wholesalePrice", nextWholesalePrice, { shouldValidate });
    onWholesalePriceAutoUpdated?.(nextWholesalePrice);
  };

  const onCalculateTaxOnMrpChange = (checked: boolean) => {
    setValue("calculateTaxOnMrp", checked);
  };

  return {
    onMrpChange,
    onDiscOnMrpForSaleChange,
    onDiscOnMrpForWholesaleChange,
    onCalculateTaxOnMrpChange,
  };
};

const PRODUCT_MRP_META_KEY = "yaa_crm_product_mrp_meta_v1";

/** Filters custom field values to only active (enabled) custom fields with non-empty values. */
export const filterActiveCustomFieldValues = (
  values: Record<string, string> | undefined,
  itemSettings: ItemSettingsConfig,
): Record<string, string> => {
  if (!values || typeof values !== "object") return {};
  const enabledNames = new Set(
    (itemSettings.customFields || [])
      .filter((cf) => Boolean(cf.enabled))
      .map((cf) => cf.name),
  );
  const filtered: Record<string, string> = {};
  for (const [k, v] of Object.entries(values)) {
    if (!enabledNames.has(k)) continue;
    const str = String(v ?? "").trim();
    if (str !== "") filtered[k] = str;
  }
  return filtered;
};

/** Validates enabled custom fields against their configured required/type rules. */
export const validateItemCustomFields = (
  values: Record<string, string> | undefined,
  itemSettings: ItemSettingsConfig,
): Record<string, string> => {
  const errors: Record<string, string> = {};
  const enabledFields = (itemSettings.customFields || []).filter((cf) =>
    Boolean(cf.enabled),
  );
  for (const cf of enabledFields) {
    const raw = String(values?.[cf.name] ?? "").trim();
    const key = `customField:${cf.name}`;
    if (cf.required && !raw) {
      errors[key] = `${cf.name} is required.`;
      continue;
    }
    if (raw && cf.type === "number") {
      const n = Number(raw);
      if (!Number.isFinite(n)) {
        errors[key] = `${cf.name} must be a valid number.`;
      }
    }
  }
  return errors;
};

/**
 * Builds normalized ProductMrpMeta respecting currently enabled Item Settings.
 * Disabled fields are omitted from new payloads; when existingMeta is passed (edit mode),
 * prior values for temporarily disabled settings are preserved untouched.
 */
export const buildSanitizedMrpMeta = (
  data: Partial<ProductMrpMeta>,
  itemSettings: ItemSettingsConfig,
  existingMeta?: ProductMrpMeta | null,
): ProductMrpMeta => {
  const activeCustom = filterActiveCustomFieldValues(
    data.customFieldValues,
    itemSettings,
  );
  const preservedCustom: Record<string, string> = {};
  if (existingMeta?.customFieldValues) {
    const enabledNames = new Set(
      (itemSettings.customFields || [])
        .filter((cf) => Boolean(cf.enabled))
        .map((cf) => cf.name),
    );
    for (const [k, v] of Object.entries(existingMeta.customFieldValues)) {
      if (!enabledNames.has(k) && String(v ?? "").trim() !== "") {
        preservedCustom[k] = v;
      }
    }
  }

  return {
    mrp: itemSettings.mrpEnabled
      ? (data.mrp ?? "")
      : (existingMeta?.mrp ?? ""),
    discOnMrpForSale:
      itemSettings.mrpEnabled && itemSettings.calculateSalePriceFromMrpDisc
        ? (data.discOnMrpForSale ?? "")
        : (existingMeta?.discOnMrpForSale ?? ""),
    discOnMrpForWholesale:
      itemSettings.mrpEnabled &&
      itemSettings.calculateSalePriceFromMrpDisc &&
      itemSettings.wholesalePrice
        ? (data.discOnMrpForWholesale ?? "")
        : (existingMeta?.discOnMrpForWholesale ?? ""),
    calculateTaxOnMrp:
      itemSettings.mrpEnabled && itemSettings.calculateTaxOnMrp
        ? Boolean(data.calculateTaxOnMrp)
        : Boolean(existingMeta?.calculateTaxOnMrp),
    customFieldValues: { ...preservedCustom, ...activeCustom },
  };
};

/**
 * Looks up the most recent party-specific unit rate for a product across previously fetched
 * transactions (e.g., Sales Invoices for a customer or Purchase Bills for a supplier).
 */
export const resolvePartyWiseItemRate = (
  transactions: any[],
  options: {
    partyId?: string;
    partyName?: string;
    partyIdField: string;
    partyNameField: string;
    dateField: string;
    priceField: string;
    productId: string;
    sku?: string;
  },
): number | null => {
  if (!Array.isArray(transactions) || transactions.length === 0) return null;
  const targetPartyId = String(options.partyId || "").trim();
  const targetPartyName = String(options.partyName || "").trim().toLowerCase();
  if (!targetPartyId && !targetPartyName) return null;

  const targetProductId = String(options.productId || "").trim();
  const targetSku = String(options.sku || "").trim().toLowerCase();
  if (!targetProductId && !targetSku) return null;

  const matching = transactions
    .filter((tx) => {
      if (!tx || !Array.isArray(tx.items)) return false;
      const txPartyId = String(tx[options.partyIdField] || "").trim();
      const txPartyName = String(tx[options.partyNameField] || "")
        .trim()
        .toLowerCase();
      if (targetPartyId && txPartyId === targetPartyId) return true;
      return Boolean(targetPartyName && txPartyName === targetPartyName);
    })
    .sort((a, b) => {
      const ta = new Date(a[options.dateField] || a.createdAt || 0).getTime() || 0;
      const tb = new Date(b[options.dateField] || b.createdAt || 0).getTime() || 0;
      return tb - ta;
    });

  for (const tx of matching) {
    for (const line of tx.items) {
      const lineProdId = String(line?.productId || "").trim();
      const lineSku = String(line?.sku || "").trim().toLowerCase();
      const matchesProduct =
        (targetProductId && lineProdId === targetProductId) ||
        (targetSku && lineSku === targetSku);
      if (!matchesProduct) continue;

      const candidate = Number(line?.[options.priceField] ?? line?.unitPrice ?? 0);
      if (Number.isFinite(candidate) && candidate > 0) {
        return candidate;
      }
    }
  }
  return null;
};

/** Computes GST amount when tax calculation is based on MRP valuation. */
export const computeTaxBasisFromMrp = (
  mrpRaw: string | number | undefined,
  taxRateLabel: string | undefined,
): { mrp: number; rate: number; taxAmount: number } | null => {
  const mrp = Number(mrpRaw);
  if (!Number.isFinite(mrp) || mrp <= 0 || !taxRateLabel) return null;
  const match = String(taxRateLabel).match(/(\d+(?:\.\d+)?)/);
  if (!match) return null;
  const rate = Number(match[1]);
  if (!Number.isFinite(rate) || rate <= 0) return null;
  const taxAmount = Math.round(((mrp * rate) / (100 + rate)) * 100) / 100;
  return { mrp, rate, taxAmount };
};

/** Sanitizes decimal numeric string input to allow digits and at most one decimal point. */
export const sanitizeDecimalInput = (raw: string): string =>
  raw.replace(/[^0-9.]/g, "").replace(/(\..*?)\..*/g, "$1");

/**
 * Calculates a discounted price from MRP and discount percentage.
 * Returns "" when MRP is empty or invalid so cleared inputs stay clean.
 */
export const calculatePriceFromMrp = (
  mrpRaw: string | number | undefined,
  discountPctRaw: string | number | undefined,
): string => {
  if (mrpRaw === undefined || mrpRaw === null || String(mrpRaw).trim() === "") {
    return "";
  }
  const mrp = Number(mrpRaw);
  if (!Number.isFinite(mrp) || mrp < 0) return "";

  const parsedDisc = Number(discountPctRaw || 0);
  const safeDisc = Number.isFinite(parsedDisc)
    ? Math.min(100, Math.max(0, parsedDisc))
    : 0;

  const computed = Math.round(mrp * (1 - safeDisc / 100) * 100) / 100;
  return String(computed);
};

const readMrpStore = (): Record<string, ProductMrpMeta> => {
  try {
    const raw = localStorage.getItem(PRODUCT_MRP_META_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
};

/** Loads saved extended product metadata by any available product identifier (id, productCode, sku). */
export const loadProductMrpMeta = (
  ...keys: Array<string | undefined | null>
): ProductMrpMeta | null => {
  const store = readMrpStore();
  for (const key of keys) {
    const trimmed = key?.trim();
    if (trimmed && store[trimmed]) {
      return store[trimmed];
    }
  }
  return null;
};

/** Persists extended product metadata against all available product identifiers (id, productCode, sku). */
export const saveProductMrpMeta = (
  keys: Array<string | undefined | null>,
  meta: ProductMrpMeta,
): void => {
  const validKeys = keys
    .map((k) => k?.trim())
    .filter((k): k is string => Boolean(k));
  if (validKeys.length === 0) return;

  try {
    const store = readMrpStore();
    const hasCustomValues = Boolean(
      meta.customFieldValues &&
        Object.values(meta.customFieldValues).some((v) => String(v || "").trim() !== ""),
    );
    const hasValues =
      (meta.mrp !== undefined && meta.mrp !== "") ||
      (meta.discOnMrpForSale !== undefined && meta.discOnMrpForSale !== "") ||
      (meta.discOnMrpForWholesale !== undefined &&
        meta.discOnMrpForWholesale !== "") ||
      meta.calculateTaxOnMrp !== undefined ||
      Boolean(meta.serialNo?.trim()) ||
      Boolean(meta.modelNo?.trim()) ||
      Boolean(meta.size?.trim()) ||
      (meta.batchMrp !== undefined && meta.batchMrp !== "") ||
      (meta.manufacturingCost !== undefined && meta.manufacturingCost !== "") ||
      Boolean(meta.rawMaterialNotes?.trim()) ||
      hasCustomValues;

    if (!hasValues) return;

    const normalized: ProductMrpMeta = {
      mrp: meta.mrp ?? "",
      discOnMrpForSale: meta.discOnMrpForSale ?? "",
      discOnMrpForWholesale: meta.discOnMrpForWholesale ?? "",
      calculateTaxOnMrp: Boolean(meta.calculateTaxOnMrp),
      serialNo: meta.serialNo ?? "",
      modelNo: meta.modelNo ?? "",
      size: meta.size ?? "",
      batchMrp: meta.batchMrp ?? "",
      manufacturingCost: meta.manufacturingCost ?? "",
      rawMaterialNotes: meta.rawMaterialNotes ?? "",
      customFieldValues: meta.customFieldValues || {},
    };

    for (const k of validKeys) {
      store[k] = normalized;
    }
    localStorage.setItem(PRODUCT_MRP_META_KEY, JSON.stringify(store));
  } catch {
    // Ignore storage quota / serialization errors
  }
};
