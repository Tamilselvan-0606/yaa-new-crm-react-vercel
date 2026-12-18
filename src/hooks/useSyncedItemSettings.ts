import { useEffect } from "react";
import { useGetItemSettingsQuery } from "../api/platform/itemSettingsApi";
import {
  DEFAULT_ITEM_SETTINGS,
  ItemSettingsConfig,
  saveItemSettings,
  useItemSettings,
} from "../views/sale-management/inventory/ItemSettingsModal";

/**
 * Returns the local reactive ItemSettingsConfig and keeps it synchronized with
 * `GET /settings/item` (readable by any signed-in billing user) so feature flags
 * such as `wholesalePrice`, `itemWiseTax`, `itemWiseDiscount`, `partyWiseItemRate`,
 * and `batchNoEnabled` always reflect the backend organization configuration.
 */
export function useSyncedItemSettings(): [
  ItemSettingsConfig,
  (
    updater:
      | ItemSettingsConfig
      | ((prev: ItemSettingsConfig) => ItemSettingsConfig),
  ) => void,
] {
  const [settings, setSettings] = useItemSettings();
  const { data: itemSettingsRes } = useGetItemSettingsQuery(undefined);

  useEffect(() => {
    const serverCfg = itemSettingsRes?.data;
    if (!serverCfg) return;
    saveItemSettings({
      ...DEFAULT_ITEM_SETTINGS,
      ...serverCfg,
    });
  }, [itemSettingsRes]);

  return [settings, setSettings];
}
