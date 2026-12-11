/**
 * Philippine pesos as integer centavos. Nothing in the app does arithmetic on a decimal
 * peso amount: text is parsed straight to centavos, and centavos are formatted to text.
 */
export const MAX_CENTAVOS = 10_000_000_000;

/** "850", "1,250.50", "₱ 85.5" -> centavos, or null when it is not a valid amount. */
export function parsePesoInput(input: string): number | null {
  const text = (input ?? '').trim().replace(/^₱\s*/, '');
  // Separators are formatting, not arbitrary characters to discard: "1,5" is
  // ambiguous and must never silently become fifteen pesos.
  if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,2})?$/.test(text)) return null;
  const raw = text.replace(/,/g, '');
  const m = /^(\d{1,9})(?:\.(\d{1,2}))?$/.exec(raw);
  if (!m) return null;
  const centavos = Number(m[1]) * 100 + Number((m[2] ?? '').padEnd(2, '0') || '0');
  return centavos > 0 && centavos <= MAX_CENTAVOS ? centavos : null;
}

/** 125050 -> "₱1,250.50". Accepts the server's text form as well. */
export function formatPeso(centavos: number | string): string {
  const value = typeof centavos === 'string' ? Number(centavos) : centavos;
  if (!Number.isSafeInteger(value)) return '₱—';
  const sign = value < 0 ? '−' : '';
  const abs = Math.abs(value);
  const pesos = Math.floor(abs / 100).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${sign}₱${pesos}.${String(abs % 100).padStart(2, '0')}`;
}

/** 125050 -> "1250.50", for putting a saved amount back into a field. */
export function centavosToInput(centavos: number): string {
  return `${Math.floor(centavos / 100)}.${String(centavos % 100).padStart(2, '0')}`;
}

export type Comparison = { kind: 'none' } | { kind: 'new' } | { kind: 'same' } | { kind: 'up' | 'down'; percent: number };

/**
 * This month so far against the same number of days last month. With nothing to compare
 * against there is no percentage: "new spending", never infinity.
 */
export function compareSpending(current: number, previous: number): Comparison {
  if (current === 0 && previous === 0) return { kind: 'none' };
  if (previous === 0) return { kind: 'new' };
  if (current === previous) return { kind: 'same' };
  const percent = Math.round((Math.abs(current - previous) / previous) * 100);
  return { kind: current > previous ? 'up' : 'down', percent };
}

export const EXPENSE_CATEGORIES = ['groceries', 'market', 'utilities', 'transport', 'household', 'kids', 'medicine', 'other'] as const;
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];
export const CATEGORY_LABEL: Record<ExpenseCategory, string> = {
  groceries: 'Groceries',
  market: 'Palengke',
  utilities: 'Bills',
  transport: 'Pamasahe',
  household: 'House supplies',
  kids: 'Kids',
  medicine: 'Medicine',
  other: 'Other',
};

export type ExpenseStatus = 'pending' | 'needs_correction' | 'declined' | 'approved' | 'paid' | 'voided';
export const EXPENSE_STATUS_LABEL: Record<ExpenseStatus, string> = {
  pending: 'Waiting for review',
  needs_correction: 'Needs a correction',
  declined: 'Declined',
  approved: 'Approved · not yet paid',
  paid: 'Paid',
  voided: 'Voided',
};
