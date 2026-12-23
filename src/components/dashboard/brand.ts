/**
 * Chart palette shared by every dashboard, built from the design tokens so it follows
 * light and dark mode. Current or main series use the brand colour, past or minor ones go muted.
 */
export const BRAND = {
  dark: 'var(--primary)',
  main: 'var(--accent-on-dark)',
  mid: 'var(--highlight)',
  soft: 'var(--chart-muted)',
  pale: 'var(--tint-strong)',
  tint: 'var(--tint)',
  success: 'var(--success)',
  warning: 'var(--warning)',
  danger: 'var(--danger)',
  muted: 'var(--text-muted)',
};
