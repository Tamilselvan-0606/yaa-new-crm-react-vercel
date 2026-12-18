import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  organizationBankApi,
  type OrganizationBankItem,
} from '../api/platform/organizationBankApi';

export const ORGANIZATION_BANKS_UPDATED_EVENT = 'yaa-crm:organization-banks-updated';

export interface OrganizationBankOption {
  id: string;
  value: string;
  label: string;
  bankName: string;
  accountDisplayName: string;
  accountNumber?: string;
  ifscCode?: string;
  isDefault?: boolean;
  raw: OrganizationBankItem;
}

export const getOrganizationBankDisplayName = (
  bank: OrganizationBankItem,
): string =>
  (
    bank.accountDisplayName ||
    bank.accountName ||
    bank.bankName ||
    'Bank Account'
  ).trim();

export const buildOrganizationBankOptions = (
  banks: OrganizationBankItem[],
): OrganizationBankOption[] => {
  const nameCounts = new Map<string, number>();
  banks.forEach((b) => {
    const key = getOrganizationBankDisplayName(b).toLowerCase();
    nameCounts.set(key, (nameCounts.get(key) || 0) + 1);
  });

  const usedValues = new Set<string>();
  return banks.map((b) => {
    const baseName = getOrganizationBankDisplayName(b);
    const cleanAcc =
      b.accountNumber && b.accountNumber !== 'N/A' ? b.accountNumber.trim() : '';
    const last4 = cleanAcc.length >= 4 ? cleanAcc.slice(-4) : cleanAcc;
    const hasDuplicateName = (nameCounts.get(baseName.toLowerCase()) || 0) > 1;
    let label =
      hasDuplicateName && last4 ? `${baseName} (••${last4})` : baseName;

    if (usedValues.has(label.toLowerCase())) {
      label = cleanAcc ? `${baseName} (${cleanAcc})` : `${baseName} #${b.id.slice(0, 4)}`;
    }
    usedValues.add(label.toLowerCase());

    return {
      id: b.id,
      value: label,
      label,
      bankName: b.bankName,
      accountDisplayName: baseName,
      accountNumber: cleanAcc || undefined,
      ifscCode: b.ifscCode || b.ifsc || undefined,
      isDefault: Boolean(b.isDefault),
      raw: b,
    };
  });
};

/**
 * Resolves the selected bank account UUID from a Payment Mode dropdown value or bank option list.
 * Never falls back to `isDefault` — returns undefined for standard non-bank modes (e.g. Cash / Credit).
 */
export const resolveBankAccountId = (
  methodOrLabel: string | undefined | null,
  bankOptions: OrganizationBankOption[],
): string | undefined => {
  const clean = String(methodOrLabel || '').trim().toLowerCase();
  if (!clean || bankOptions.length === 0) return undefined;
  const match = bankOptions.find(
    (opt) =>
      opt.value.toLowerCase() === clean ||
      opt.label.toLowerCase() === clean ||
      opt.accountDisplayName.toLowerCase() === clean ||
      opt.id.toLowerCase() === clean,
  );
  return match?.id;
};

/**
 * Resolves the Payment Mode dropdown display value for an existing record carrying `bankAccountId`.
 */
export const resolvePaymentModeDisplayValue = (
  methodOrType: string | undefined | null,
  bankAccountId: string | undefined | null,
  bankOptions: OrganizationBankOption[],
  bankAccountName?: string | null,
): string => {
  if (bankAccountId) {
    const match = bankOptions.find((opt) => opt.id === bankAccountId);
    if (match) return match.value;
    if (bankAccountName && bankAccountName.trim()) return bankAccountName.trim();
  }
  return String(methodOrType || '').trim() || 'Cash';
};

export const notifyOrganizationBanksUpdated = (newBank?: OrganizationBankItem) => {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent(ORGANIZATION_BANKS_UPDATED_EVENT, { detail: newBank }),
  );
};

export const useOrganizationBanks = () => {
  const [banks, setBanks] = useState<OrganizationBankItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const reloadBanks = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await organizationBankApi.list({
        page: 1,
        limit: 100,
        status: 'Active',
        sortBy: 'isDefault',
        sortOrder: 'desc',
      });
      if (Array.isArray(res?.data)) {
        setBanks(res.data);
      }
    } catch {
      // ignore fetch errors; standard payment modes remain usable
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void reloadBanks();
  }, [reloadBanks]);

  useEffect(() => {
    const onUpdated = (e: Event) => {
      const custom = e as CustomEvent<OrganizationBankItem | undefined>;
      const added = custom.detail;
      if (added && added.id) {
        setBanks((prev) =>
          prev.some((b) => b.id === added.id) ? prev : [added, ...prev],
        );
      }
      void reloadBanks();
    };
    window.addEventListener(ORGANIZATION_BANKS_UPDATED_EVENT, onUpdated);
    return () => {
      window.removeEventListener(ORGANIZATION_BANKS_UPDATED_EVENT, onUpdated);
    };
  }, [reloadBanks]);

  const bankOptions = useMemo(
    () => buildOrganizationBankOptions(banks),
    [banks],
  );

  return {
    banks,
    bankOptions,
    isLoading,
    reloadBanks,
  };
};
