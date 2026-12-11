/**
 * Pantry quantities. The server stores exact decimals with three places and an explicit
 * unit; the app keeps them as text and compares them as whole thousandths, so 0.1 + 0.2
 * style drift cannot happen. Units are never converted into each other.
 */
export const UNITS = ['pc', 'pack', 'bottle', 'can', 'box', 'sack', 'kg', 'g', 'L', 'mL'] as const;
export type Unit = (typeof UNITS)[number];
export const UNIT_LABEL: Record<Unit, string> = { pc: 'piece', pack: 'pack', bottle: 'bottle', can: 'can', box: 'box', sack: 'sack', kg: 'kg', g: 'g', L: 'litre', mL: 'mL' };
const WHOLE: ReadonlySet<string> = new Set(['pc', 'pack', 'bottle', 'can', 'box', 'sack']);
export const isWholeUnit = (unit: string | null | undefined) => WHOLE.has(unit ?? '');

export const PANTRY_CATEGORIES = ['rice_grains', 'fresh', 'canned', 'condiments', 'snacks', 'drinks', 'cleaning', 'toiletries', 'other'] as const;
export type PantryCategory = (typeof PANTRY_CATEGORIES)[number];
export const PANTRY_CATEGORY_LABEL: Record<PantryCategory, string> = {
  rice_grains: 'Rice and grains',
  fresh: 'Fresh food',
  canned: 'Canned goods',
  condiments: 'Condiments',
  snacks: 'Snacks',
  drinks: 'Drinks',
  cleaning: 'Cleaning',
  toiletries: 'Toiletries',
  other: 'Other',
};

/** "2.5" -> 2500. Returns null for anything that is not a non-negative number with at most three decimals. */
export function toMilli(text: string | number | null | undefined): number | null {
  const input = String(text ?? '').trim();
  if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,3})?$/.test(input)) return null;
  const raw = input.replace(/,/g, '');
  const m = /^(\d{1,6})(?:\.(\d{1,3}))?$/.exec(raw);
  if (!m) return null;
  const milli = Number(m[1]) * 1000 + Number((m[2] ?? '').padEnd(3, '0') || '0');
  return milli <= 999999000 ? milli : null; // Same maximum as app.check_quantity.
}

/** 2500 -> "2.500", the form sent to the server. */
export const milliToText = (milli: number) => `${Math.floor(milli / 1000)}.${String(milli % 1000).padStart(3, '0')}`;

export type QuantityProblem = 'required' | 'invalid' | 'whole_only';

/** What a person typed, checked against the unit. */
export function parseQuantity(input: string, unit: string | null, allowZero = true): { ok: true; milli: number; text: string } | { ok: false; problem: QuantityProblem } {
  if (input.trim() === '') return { ok: false, problem: 'required' };
  const milli = toMilli(input);
  if (milli === null || (!allowZero && milli === 0)) return { ok: false, problem: 'invalid' };
  if (isWholeUnit(unit) && milli % 1000 !== 0) return { ok: false, problem: 'whole_only' };
  return { ok: true, milli, text: milliToText(milli) };
}

export const QUANTITY_MESSAGE: Record<QuantityProblem, string> = {
  required: 'Enter a quantity.',
  invalid: 'Enter a number that is not below zero, with at most three decimals.',
  whole_only: 'This unit is counted in whole numbers.',
};

/** "0.500" + kg -> "0.5 kg"; "3.000" + pc -> "3 pc". The unit is always shown. */
export function formatQuantity(text: string | number | null | undefined, unit: string | null | undefined): string {
  const milli = toMilli(text);
  if (milli === null) return '—';
  const whole = Math.floor(milli / 1000);
  const frac = String(milli % 1000).padStart(3, '0').replace(/0+$/, '');
  return `${whole}${frac ? `.${frac}` : ''}${unit ? ` ${unit}` : ''}`;
}

export type StockState = 'out' | 'low' | 'in';

/** Zero is out of stock; at or below the item's own threshold is low; otherwise in stock. */
export function stockState(quantity: string | number, threshold: string | number): StockState {
  const q = toMilli(quantity) ?? 0;
  const t = toMilli(threshold) ?? 0;
  return q === 0 ? 'out' : q <= t ? 'low' : 'in';
}
export const STOCK_LABEL: Record<StockState, string> = { out: 'Out of stock', low: 'Low stock', in: 'In stock' };
