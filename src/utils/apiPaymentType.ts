/**
 * Shared conversion of the Payment Mode / Payment Type dropdown value into what the Work API accepts.
 *
 * The dropdown can hold a standard type ("Cash", "UPI", ...) or the name of an organization bank account
 * (e.g. "SBI Salem"). The API only accepts the fixed list below, so a bank account is sent as
 * "Bank Transfer" (its id travels separately in `bankAccountId`).
 */
export const WORK_PAYMENT_TYPES = ['Cash', 'UPI', 'Card', 'Cheque', 'Bank Transfer', 'Credit'] as const;

export type WorkPaymentType = (typeof WORK_PAYMENT_TYPES)[number];

export const normalizeWorkPaymentType = (
  raw?: string | null,
): { paymentType: WorkPaymentType; bankAccountLabel?: string } => {
  const clean = (raw || '').trim();
  if (!clean) return { paymentType: 'Cash' };
  const exact = WORK_PAYMENT_TYPES.find((t) => t.toLowerCase() === clean.toLowerCase());
  if (exact) return { paymentType: exact };
  // Not a standard type: it is a bank account name. Keep it as a label so it is not lost
  // when no bank account id could be resolved.
  return { paymentType: 'Bank Transfer', bankAccountLabel: clean };
};

/** Appends "Bank Account: <name>" to the notes when a bank name had no resolved account id. */
export const withBankLabelNote = (
  notes: string | undefined,
  bankAccountLabel: string | undefined,
  hasBankAccountId: boolean,
): string | undefined => {
  const base = (notes || '').trim();
  if (hasBankAccountId || !bankAccountLabel) return base || undefined;
  if (base.toLowerCase().includes(bankAccountLabel.toLowerCase())) return base;
  return base ? `${base} (Bank Account: ${bankAccountLabel})` : `Bank Account: ${bankAccountLabel}`;
};
