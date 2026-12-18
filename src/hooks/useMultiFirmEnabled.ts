import { useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { useActiveOrgType } from "./useActiveOrgType";
import { useGetGeneralSettingsQuery } from "../api/platform/generalSettingsApi";
import {
  GENERAL_SETTINGS_STORAGE_KEY,
  GENERAL_SETTINGS_UPDATED_EVENT,
  extractStoredMultiFirmFlag,
  isMultiFirmActive,
  readStoredGeneralSettings,
  type StoredGeneralSettingsSnapshot,
} from "../utils/multiFirm";

export {
  GENERAL_SETTINGS_STORAGE_KEY,
  GENERAL_SETTINGS_UPDATED_EVENT,
  extractStoredMultiFirmFlag,
  isMultiFirmActive,
  readStoredGeneralSettings,
  type StoredGeneralSettingsSnapshot,
};

/**
 * Reactive hook returning whether Multi Firm is currently enabled in General Settings.
 * Keeps Sidebar, Routes, Firm selectors, and bill generation aligned with GET /settings/general.
 */
export function useMultiFirmEnabled(): boolean {
  const { currentUser, isSuperAdmin, isOrgSuperAdmin } = useAuth();
  const { isSaleManagement } = useActiveOrgType();
  const isPlatformAdmin = Boolean(
    (isSuperAdmin || currentUser?.isPlatformAdmin) && !isOrgSuperAdmin,
  );
  const canUseSaleGeneralSettings = Boolean(
    currentUser && !isPlatformAdmin && isSaleManagement,
  );

  const { data: generalSettingsRes } = useGetGeneralSettingsQuery(undefined, {
    skip: !canUseSaleGeneralSettings,
  });
  const [storedFlag, setStoredFlag] = useState<boolean | undefined>(() =>
    extractStoredMultiFirmFlag(readStoredGeneralSettings()),
  );

  useEffect(() => {
    const syncFromStorage = () => {
      setStoredFlag(extractStoredMultiFirmFlag(readStoredGeneralSettings()));
    };
    window.addEventListener(GENERAL_SETTINGS_UPDATED_EVENT, syncFromStorage);
    window.addEventListener("storage", syncFromStorage);
    return () => {
      window.removeEventListener(
        GENERAL_SETTINGS_UPDATED_EVENT,
        syncFromStorage,
      );
      window.removeEventListener("storage", syncFromStorage);
    };
  }, []);

  if (!canUseSaleGeneralSettings) {
    return false;
  }

  const apiMultiFirm = (
    generalSettingsRes?.data as {
      multiFirm?: { multiFirmEnabled?: boolean | null } | null;
    } | undefined
  )?.multiFirm;

  return isMultiFirmActive(
    apiMultiFirm,
    typeof storedFlag === "boolean"
      ? { multiFirm: { multiFirmEnabled: storedFlag } }
      : null,
  );
}
