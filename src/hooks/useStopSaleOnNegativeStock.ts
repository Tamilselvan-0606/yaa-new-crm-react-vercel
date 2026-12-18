import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useActiveOrgType } from './useActiveOrgType';
import { useGetGeneralSettingsQuery } from '../api/platform/generalSettingsApi';
import { useGetItemSettingsQuery } from '../api/platform/itemSettingsApi';
import { useItemSettings } from '../views/sale-management/inventory/ItemSettingsModal';

const GENERAL_SETTINGS_LS_KEY = 'yaa_crm_general_settings_v1';
const GENERAL_SETTINGS_UPDATED_EVENT = 'yaa_general_settings_updated';

const readLocalStopSaleOnNegativeStock = (): boolean => {
  if (typeof window === 'undefined') return false;
  try {
    const raw = window.localStorage.getItem(GENERAL_SETTINGS_LS_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw);
    return Boolean(parsed?.application?.stopSaleOnNegativeStock);
  } catch {
    return false;
  }
};

/**
 * Reads `GET /settings/general -> data.application.stopSaleOnNegativeStock`
 * and `GET /settings/item -> stockMaintenance` (Guide Section 6).
 * Negative stock validation is only enforced on sales documents when BOTH are enabled.
 */
export function useStopSaleOnNegativeStock() {
  const { currentUser, isSuperAdmin, isOrgSuperAdmin } = useAuth();
  const { isSaleManagement } = useActiveOrgType();
  const isPlatformAdmin = Boolean(
    (isSuperAdmin || currentUser?.isPlatformAdmin) && !isOrgSuperAdmin,
  );
  const canUseSaleSettings = Boolean(
    currentUser && !isPlatformAdmin && isSaleManagement,
  );

  const [localStopSale, setLocalStopSale] = useState<boolean>(() =>
    readLocalStopSaleOnNegativeStock(),
  );
  const [itemSettings] = useItemSettings();

  const { data: generalSettingsRes } = useGetGeneralSettingsQuery(undefined, {
    skip: !canUseSaleSettings,
    refetchOnMountOrArgChange: true,
  });
  const { data: itemSettingsRes } = useGetItemSettingsQuery(undefined, {
    skip: !canUseSaleSettings,
    refetchOnMountOrArgChange: true,
  });

  useEffect(() => {
    const onUpdated = (e: Event) => {
      const detail = (e as CustomEvent<any>).detail;
      if (typeof detail?.application?.stopSaleOnNegativeStock === 'boolean') {
        setLocalStopSale(detail.application.stopSaleOnNegativeStock);
      } else {
        setLocalStopSale(readLocalStopSaleOnNegativeStock());
      }
    };
    window.addEventListener(GENERAL_SETTINGS_UPDATED_EVENT, onUpdated);
    return () => window.removeEventListener(GENERAL_SETTINGS_UPDATED_EVENT, onUpdated);
  }, []);

  const serverStopSale = generalSettingsRes?.data?.application?.stopSaleOnNegativeStock;
  const stopSaleOnNegativeStock =
    typeof serverStopSale === 'boolean' ? serverStopSale : localStopSale;

  const serverStockMaintenance = itemSettingsRes?.data?.stockMaintenance;
  const stockMaintenance =
    typeof serverStockMaintenance === 'boolean'
      ? serverStockMaintenance
      : Boolean(itemSettings.stockMaintenance);

  return {
    stopSaleOnNegativeStock,
    stockMaintenance,
    enforceStopSale: stopSaleOnNegativeStock && stockMaintenance,
  };
}
