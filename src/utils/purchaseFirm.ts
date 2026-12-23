export type FirmSelectionSource = 'auto' | 'user' | 'clear';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Normalizes a firmId input from UI/API:
 * - Valid UUID -> trimmed UUID string
 * - Explicit `null` -> `null`
 * - Empty string / `undefined` / non-UUID -> `undefined`
 */
export const normalizeFirmId = (
  value?: string | null,
): string | null | undefined => {
  if (value === null) return null;
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return trimmed && UUID_REGEX.test(trimmed) ? trimmed : undefined;
};

/**
 * Resolves the `firmId` value to send in create/update payloads according to
 * Multi-Firm Procurement rules:
 * - When Multi Firm is disabled: omit (`undefined`).
 * - When untouched (`source === 'auto'`, including default/parent pre-fill):
 *   omit (`undefined`) so the backend applies its fallback chain (or preserves existing firm on edit).
 * - When user explicitly picked a firm (`source === 'user'`): send the UUID.
 * - When user explicitly cleared the firm (`source === 'clear'`): send `null`.
 */
export const resolveFirmIdForPayload = ({
  multiFirmEnabled,
  firmId,
  selectionSource,
}: {
  multiFirmEnabled: boolean;
  firmId?: string | null;
  selectionSource: FirmSelectionSource;
}): string | null | undefined => {
  if (!multiFirmEnabled) return undefined;
  if (selectionSource === 'clear') return null;
  if (selectionSource === 'user') return normalizeFirmId(firmId);
  return undefined;
};

/**
 * Copies `firmId` into a clean JSON payload object, preserving explicit `null`
 * while stripping `undefined` and invalid non-UUID strings.
 */
export const applyFirmIdToPayload = (
  target: Record<string, any>,
  firmId: string | null | undefined,
): void => {
  if (firmId === null) {
    target.firmId = null;
    return;
  }
  const normalized = normalizeFirmId(firmId);
  if (typeof normalized === 'string') {
    target.firmId = normalized;
  }
};

/**
 * Returns a clean UUID when a list filter has a firm selected (ignoring `'All'` / empty values).
 */
export const resolveFilterFirmId = (value?: string | null): string | undefined => {
  if (!value || value === 'All' || value === 'ALL') return undefined;
  const normalized = normalizeFirmId(value);
  return typeof normalized === 'string' ? normalized : undefined;
};
