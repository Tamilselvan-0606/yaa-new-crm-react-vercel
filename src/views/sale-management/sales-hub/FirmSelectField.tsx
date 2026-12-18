import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  firmApi,
  FirmItem,
  DocumentFirmRef,
  mapApiFirmToFirmItem,
} from "../../../api/commerce/firmApi";
import type { CompanyDocumentProfile } from "../../../hooks/useCompanyDocumentProfile";
import { SearchableSelect, SearchableOption } from "../../../components/common/SearchableSelect";
import { usePaginatedDropdown } from "../../../hooks/usePaginatedDropdown";
import { useMultiFirmEnabled } from "../../../hooks/useMultiFirmEnabled";
import { useGetGeneralSettingsQuery } from "../../../api/platform/generalSettingsApi";
import { readStoredGeneralSettings } from "../../../utils/multiFirm";

const FIRM_META_STORAGE_KEY = "yaa_crm_firm_profile_meta_v1";

interface StoredFirmMeta {
  gstin?: string;
  email?: string;
  logoUrl?: string;
  signatureUrl?: string;
  businessAddress?: string;
  pincode?: string;
  state?: string;
  businessDescription?: string;
  businessType?: string;
  businessCategory?: string;
}

const loadFirmMetaMap = (): Record<string, StoredFirmMeta> => {
  try {
    const raw = window.localStorage.getItem(FIRM_META_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
};

const mergeFirmWithMeta = (
  firm: FirmItem,
  metaMap: Record<string, StoredFirmMeta>,
): FirmItem => {
  const meta = metaMap[firm.id];
  if (!meta) return firm;
  return {
    ...firm,
    gstin: firm.gstin || meta.gstin || undefined,
    email: firm.email || meta.email || undefined,
    logoUrl: firm.logoUrl || meta.logoUrl || undefined,
    signatureUrl: firm.signatureUrl || meta.signatureUrl || undefined,
    businessAddress: firm.businessAddress || meta.businessAddress || undefined,
    pincode: firm.pincode || meta.pincode || undefined,
    state: firm.state || meta.state || undefined,
    businessDescription:
      firm.businessDescription || meta.businessDescription || undefined,
    businessType: firm.businessType || meta.businessType || undefined,
    businessCategory: firm.businessCategory || meta.businessCategory || undefined,
  };
};

// Module-level cache so Sales Hub forms share loaded firms without duplicate requests.
let cachedActiveFirms: FirmItem[] | null = null;
let inflightFirmsRequest: Promise<FirmItem[]> | null = null;

/** Invalidates the shared firms cache (e.g. after firm creation or explicit refresh). */
export const invalidateActiveFirmsCache = () => {
  cachedActiveFirms = null;
  inflightFirmsRequest = null;
};

const fetchActiveFirmsOnce = async (force = false): Promise<FirmItem[]> => {
  if (!force && cachedActiveFirms) return cachedActiveFirms;
  if (!force && inflightFirmsRequest) return inflightFirmsRequest;

  inflightFirmsRequest = (async () => {
    const res = await firmApi.getFirms({
      pagination_required: "false",
      status: "Active",
    });
    const metaMap = loadFirmMetaMap();
    const list = Array.isArray(res?.data)
      ? res.data.map((f) => mergeFirmWithMeta(mapApiFirmToFirmItem(f), metaMap))
      : [];
    cachedActiveFirms = list;
    return list;
  })();

  try {
    return await inflightFirmsRequest;
  } finally {
    inflightFirmsRequest = null;
  }
};

/**
 * Loads active firms dynamically from GET /firms for Sales Hub transaction forms.
 */
export const useActiveFirms = () => {
  const multiFirmEnabled = useMultiFirmEnabled();
  const [firms, setFirms] = useState<FirmItem[]>(() =>
    multiFirmEnabled ? cachedActiveFirms || [] : [],
  );
  const [isLoading, setIsLoading] = useState<boolean>(
    () => multiFirmEnabled && !cachedActiveFirms,
  );
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (force = false) => {
      if (!multiFirmEnabled) {
        setFirms([]);
        setIsLoading(false);
        setError(null);
        return;
      }
      if (!force && cachedActiveFirms) {
        setFirms(cachedActiveFirms);
        setIsLoading(false);
        setError(null);
        return;
      }
      setIsLoading(true);
      setError(null);
      try {
        const list = await fetchActiveFirmsOnce(force);
        setFirms(list);
      } catch (err: any) {
        setError(err?.message || "Failed to load firms");
      } finally {
        setIsLoading(false);
      }
    },
    [multiFirmEnabled],
  );

  useEffect(() => {
    void load(false);
  }, [load]);

  return {
    firms: multiFirmEnabled ? firms : [],
    isLoading: multiFirmEnabled ? isLoading : false,
    error: multiFirmEnabled ? error : null,
    refresh: () => (multiFirmEnabled ? load(true) : Promise.resolve()),
  };
};

/**
 * Resolves the document header profile strictly from a selected Firm when present
 * (omitted firm attributes stay blank instead of leaking Organization details),
 * and falls back to the active Organization profile only when no Firm is selected
 * or Multi Firm is disabled.
 */
export const resolveFirmDocumentProfile = (
  firm: FirmItem | null | undefined,
  orgProfile: CompanyDocumentProfile,
  multiFirmEnabled = true,
): CompanyDocumentProfile => {
  if (!multiFirmEnabled || !firm) return orgProfile;

  const firmAddress = [firm.businessAddress, firm.state, firm.pincode]
    .filter((part): part is string => Boolean(part && String(part).trim()))
    .join(", ");

  return {
    companyName: firm.name || "",
    companySubtitle: firm.businessDescription || "",
    companyAddress: firmAddress,
    companyGstin: firm.gstin || firm.gstNumber || "",
    companyPhone: firm.mobileNumber || firm.phone || "",
    companyEmail: firm.email || "",
    logo: firm.logoUrl || undefined,
    isLoading: false,
  };
};

const firmByIdCache = new Map<string, FirmItem>();

export interface RecordFirmResolution {
  profile: CompanyDocumentProfile;
  firmDisplayName?: string;
}

/**
 * Resolves company/firm header details and optional Firm label for a specific GET record
 * (used when printing, downloading PDF, or previewing rows from list/detail endpoints).
 */
export const resolveRecordFirmDocument = (
  record: DocumentFirmRef | null | undefined,
  activeFirms: FirmItem[],
  fallbackProfile: CompanyDocumentProfile,
  multiFirmEnabled = true,
): RecordFirmResolution => {
  if (!multiFirmEnabled) {
    return { profile: fallbackProfile };
  }
  const details = record?.firmDetails;
  const fId = record?.firmId || details?.id;
  const fName = record?.firmName || details?.name;

  const matchedFromList =
    (fId ? activeFirms.find((f) => f.id === fId) : undefined) ||
    (fName
      ? activeFirms.find(
          (f) => f.name.trim().toLowerCase() === fName.trim().toLowerCase(),
        )
      : undefined) ||
    (fId ? firmByIdCache.get(fId) : undefined) ||
    null;

  if (!matchedFromList && !details && !(fName && fName.trim())) {
    return { profile: fallbackProfile };
  }

  const metaMap = loadFirmMetaMap();
  const lookupId = matchedFromList?.id || fId;
  const storedMeta = lookupId ? metaMap[lookupId] : undefined;

  const syntheticFirm: FirmItem = {
    id: lookupId || "",
    name: details?.name || fName || matchedFromList?.name || "",
    code: details?.code || matchedFromList?.code || "-",
    mobileNumber:
      details?.mobileNumber ||
      details?.phone ||
      matchedFromList?.mobileNumber ||
      "",
    phone:
      details?.phone ||
      details?.mobileNumber ||
      matchedFromList?.phone ||
      "",
    gstin: details?.gstin || matchedFromList?.gstin || storedMeta?.gstin,
    email: details?.email || matchedFromList?.email || storedMeta?.email,
    logoUrl: details?.logoUrl || matchedFromList?.logoUrl || storedMeta?.logoUrl,
    signatureUrl:
      details?.signatureUrl ||
      matchedFromList?.signatureUrl ||
      storedMeta?.signatureUrl,
    businessAddress:
      details?.businessAddress ||
      matchedFromList?.businessAddress ||
      storedMeta?.businessAddress,
    pincode:
      details?.pincode || matchedFromList?.pincode || storedMeta?.pincode,
    state: details?.state || matchedFromList?.state || storedMeta?.state,
    businessDescription:
      details?.businessDescription ||
      matchedFromList?.businessDescription ||
      storedMeta?.businessDescription,
    status: matchedFromList?.status || "Active",
    createdAt: matchedFromList?.createdAt || "",
  };

  const resolvedProfile = resolveFirmDocumentProfile(
    syntheticFirm.name ? syntheticFirm : null,
    fallbackProfile,
  );
  const firmDisplayName =
    syntheticFirm.name &&
    syntheticFirm.code &&
    syntheticFirm.code !== "-"
      ? `${syntheticFirm.name} (${syntheticFirm.code})`
      : syntheticFirm.name || undefined;

  return {
    profile: resolvedProfile,
    firmDisplayName,
  };
};

/**
 * Fetches GET /firms/:id on demand if a transaction GET record provides firmId
 * without nested firm details and is not already in activeFirms.
 */
export const hydrateRecordFirmDetails = async <T extends DocumentFirmRef>(
  record: T,
  activeFirms: FirmItem[],
  multiFirmEnabled = true,
): Promise<T> => {
  if (
    !multiFirmEnabled ||
    !record?.firmId ||
    (record.firmDetails?.businessAddress && record.firmDetails?.gstin)
  ) {
    return record;
  }
  const cached = firmByIdCache.get(record.firmId);
  if (cached) {
    return {
      ...record,
      firmName: record.firmName || cached.name,
      firmDetails: { ...cached, ...record.firmDetails },
    };
  }
  const inActive = activeFirms.find((f) => f.id === record.firmId);
  if (inActive && (inActive.businessAddress || inActive.gstin || inActive.email)) {
    return {
      ...record,
      firmName: record.firmName || inActive.name,
      firmDetails: { ...inActive, ...record.firmDetails },
    };
  }
  try {
    const res = await firmApi.getFirmById(record.firmId);
    if (res?.data) {
      const mapped = mergeFirmWithMeta(
        mapApiFirmToFirmItem(res.data),
        loadFirmMetaMap(),
      );
      firmByIdCache.set(record.firmId, mapped);
      return {
        ...record,
        firmName: record.firmName || mapped.name,
        firmDetails: { ...mapped, ...record.firmDetails },
      };
    }
  } catch {
    // Fallback cleanly to activeFirms entry / org profile if firm lookup fails.
  }
  if (inActive) {
    return {
      ...record,
      firmName: record.firmName || inActive.name,
      firmDetails: { ...inActive, ...record.firmDetails },
    };
  }
  return record;
};

const toFirmOption = (firm: FirmItem): SearchableOption => {
  const code = firm.code && firm.code !== "-" ? firm.code : undefined;
  const subParts = [code, firm.mobileNumber || firm.phone].filter(Boolean);
  return {
    value: firm.id,
    label: firm.name,
    subLabel: subParts.length > 0 ? subParts.join(" • ") : undefined,
    badge: code,
    data: firm,
  };
};

export interface FirmSelectFieldProps {
  value?: string;
  firmName?: string;
  onChange: (firmId: string, firm: FirmItem | null) => void;
  label?: string;
  required?: boolean;
  disabled?: boolean;
  autoSelectDefault?: boolean;
  allowClear?: boolean;
  placeholder?: string;
  size?: "sm" | "md" | "lg";
  className?: string;
  triggerClassName?: string;
  labelClassName?: string;
}

/**
 * Searchable Firm dropdown matching CustomerSearchableSelect UX and styling,
 * backed dynamically by GET /firms with server-side search and pagination.
 */
export const FirmSelectField: React.FC<FirmSelectFieldProps> = ({
  value = "",
  firmName,
  onChange,
  label = "Firm",
  required = false,
  disabled = false,
  autoSelectDefault = true,
  allowClear = true,
  placeholder = "Select or search firm...",
  size = "md",
  className = "",
  triggerClassName = "",
  labelClassName = "text-xs sm:text-[13px] font-medium text-slate-500",
}) => {
  const multiFirmEnabled = useMultiFirmEnabled();
  const { data: generalSettingsRes } = useGetGeneralSettingsQuery(undefined, {
    skip: !multiFirmEnabled,
  });
  const configuredDefaultFirmId =
    (generalSettingsRes?.data as any)?.multiFirm?.defaultFirmId ||
    readStoredGeneralSettings()?.multiFirm?.defaultFirmId ||
    readStoredGeneralSettings()?.genSelectedFirmId ||
    "";
  const { firms: activeFirms, isLoading: activeFirmsLoading } = useActiveFirms();
  const hasAutoSelectedRef = useRef(false);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const fetchPage = useCallback(
    async ({
      page,
      limit,
      search,
    }: {
      page: number;
      limit: number;
      search: string;
    }) => {
      if (!multiFirmEnabled) {
        return {
          data: [] as FirmItem[],
          hasNextPage: false,
          totalRecords: 0,
        };
      }
      try {
        const res = await firmApi.getFirms({
          page_no: page,
          page_size: limit,
          pagination_required: true,
          search: search || undefined,
          status: "Active",
        });

        const metaMap = loadFirmMetaMap();
        const data = (res?.data || [])
          .filter(
            (f) => !f.status || String(f.status).toLowerCase() === "active",
          )
          .map((f) => mergeFirmWithMeta(mapApiFirmToFirmItem(f), metaMap));
        const pagination = res?.pagination;

        return {
          data,
          hasNextPage: pagination?.hasNextPage ?? data.length >= limit,
          totalRecords: pagination?.totalRecords,
        };
      } catch (err) {
        console.warn("FirmSelectField fetch error:", err);
        return {
          data: [] as FirmItem[],
          hasNextPage: false,
          totalRecords: 0,
        };
      }
    },
    [multiFirmEnabled],
  );

  const {
    items,
    isLoading,
    isLoadingMore,
    hasMore,
    handleSearch,
    loadMore,
    loadInitial,
  } = usePaginatedDropdown<FirmItem>({
    fetchPage,
    limit: 10,
    getId: (f) => f.id,
  });

  const selectedFirm = useMemo(() => {
    const pool = items.length > 0 ? items : activeFirms;
    if (value) {
      return (
        items.find((f) => f.id === value) ||
        activeFirms.find((f) => f.id === value) ||
        null
      );
    }
    if (firmName && firmName.trim()) {
      const target = firmName.trim().toLowerCase();
      return (
        pool.find((f) => f.name.trim().toLowerCase() === target) ||
        activeFirms.find((f) => f.name.trim().toLowerCase() === target) ||
        null
      );
    }
    return null;
  }, [items, activeFirms, value, firmName]);

  // Auto-select the default firm once when no firm is set yet (e.g. new document),
  // or backfill missing firmId when editing a record that only stored firmName.
  // When Multi Firm is disabled, clear any stale firm selection so bills use Organization details.
  useEffect(() => {
    if (!multiFirmEnabled) {
      hasAutoSelectedRef.current = false;
      if (value || (firmName && firmName.trim())) {
        onChangeRef.current("", null);
      }
      return;
    }

    if (activeFirmsLoading || activeFirms.length === 0) return;

    if (selectedFirm && selectedFirm.id !== value) {
      hasAutoSelectedRef.current = true;
      onChangeRef.current(selectedFirm.id, selectedFirm);
      return;
    }

    if (
      autoSelectDefault &&
      !hasAutoSelectedRef.current &&
      !value &&
      !(firmName && firmName.trim())
    ) {
      hasAutoSelectedRef.current = true;
      const defaultFirm =
        (configuredDefaultFirmId
          ? activeFirms.find((f) => f.id === configuredDefaultFirmId)
          : undefined) || activeFirms[0];
      onChangeRef.current(defaultFirm.id, defaultFirm);
    }
  }, [
    multiFirmEnabled,
    activeFirmsLoading,
    activeFirms,
    configuredDefaultFirmId,
    selectedFirm,
    value,
    firmName,
    autoSelectDefault,
  ]);

  const options: SearchableOption[] = useMemo(() => {
    const source = items.length > 0 ? items : activeFirms;
    return source.map(toFirmOption);
  }, [items, activeFirms]);

  const effectiveValue = selectedFirm?.id || value || "";

  const selectedItemOption: SearchableOption | undefined = useMemo(() => {
    if (selectedFirm) return toFirmOption(selectedFirm);
    if (firmName && firmName.trim()) {
      return { value: value || "", label: firmName.trim() };
    }
    return undefined;
  }, [selectedFirm, firmName, value]);

  const selectEl = (
    <SearchableSelect
      value={effectiveValue}
      onChange={(val, opt) => {
        hasAutoSelectedRef.current = true;
        onChange(val, (opt?.data as FirmItem | undefined) || null);
      }}
      options={options}
      selectedItem={selectedItemOption}
      onOpen={loadInitial}
      onSearch={handleSearch}
      onLoadMore={loadMore}
      hasMore={hasMore}
      isLoading={isLoading}
      isLoadingMore={isLoadingMore}
      placeholder={placeholder}
      emptyText="No firms found"
      disabled={disabled}
      className={className}
      triggerClassName={triggerClassName}
      size={size}
      allowClear={allowClear}
    />
  );

  if (!multiFirmEnabled) return null;

  if (!label) return selectEl;

  return (
    <div>
      <div className="flex items-center justify-between gap-2 mb-1.5 min-h-[20px]">
        <label className={labelClassName}>
          {label} {required && <span className="text-rose-500 font-bold">*</span>}
        </label>
      </div>
      {selectEl}
    </div>
  );
};
