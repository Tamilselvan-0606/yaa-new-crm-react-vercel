export const GENERAL_SETTINGS_STORAGE_KEY = "yaa_crm_general_settings_v1";
export const GENERAL_SETTINGS_UPDATED_EVENT = "yaa_general_settings_updated";

export interface StoredGeneralSettingsSnapshot {
  multiFirm?: {
    multiFirmEnabled?: boolean | null;
    defaultFirmId?: string | null;
  } | null;
  genMultiFirmEnabled?: boolean;
  genSelectedFirmId?: string;
}

export function readStoredGeneralSettings(): StoredGeneralSettingsSnapshot | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(GENERAL_SETTINGS_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

export function extractStoredMultiFirmFlag(
  stored?: StoredGeneralSettingsSnapshot | null,
): boolean | undefined {
  if (typeof stored?.multiFirm?.multiFirmEnabled === "boolean") {
    return stored.multiFirm.multiFirmEnabled;
  }
  if (typeof stored?.genMultiFirmEnabled === "boolean") {
    return stored.genMultiFirmEnabled;
  }
  return undefined;
}

/**
 * Resolves whether the Multi Firm feature is active.
 * Backend general settings (`data.multiFirm.multiFirmEnabled`) is authoritative;
 * falls back to cached localStorage settings and defaults to `false` when unset.
 */
export function isMultiFirmActive(
  apiMultiFirm?: { multiFirmEnabled?: boolean | null } | null,
  stored?: StoredGeneralSettingsSnapshot | null,
): boolean {
  if (typeof apiMultiFirm?.multiFirmEnabled === "boolean") {
    return apiMultiFirm.multiFirmEnabled;
  }
  const storedFlag = extractStoredMultiFirmFlag(stored);
  if (typeof storedFlag === "boolean") {
    return storedFlag;
  }
  return false;
}
