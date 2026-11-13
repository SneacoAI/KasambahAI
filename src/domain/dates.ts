/** Calendar dates are plain YYYY-MM-DD strings in the household's timezone. */
export type LocalDate = string;

const DAY_MS = 86_400_000;

export function isLocalDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d;
}

function toUtc(date: LocalDate): number {
  const [y, m, d] = date.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

function fromUtc(ms: number): LocalDate {
  return new Date(ms).toISOString().slice(0, 10);
}

export function addDays(date: LocalDate, days: number): LocalDate {
  return fromUtc(toUtc(date) + days * DAY_MS);
}

export function diffDays(a: LocalDate, b: LocalDate): number {
  return Math.round((toUtc(a) - toUtc(b)) / DAY_MS);
}

/** ISO weekday: 1 = Monday ... 7 = Sunday. */
export function isoWeekday(date: LocalDate): number {
  const day = new Date(toUtc(date)).getUTCDay();
  return day === 0 ? 7 : day;
}

export function daysInMonth(year: number, month1: number): number {
  return new Date(Date.UTC(year, month1, 0)).getUTCDate();
}

/** Today's calendar date in a named timezone (the household's, not the device's). */
export function localToday(timezone: string, now: Date = new Date()): LocalDate {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

export const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const MONTH_LONG = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
export const WEEKDAY_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export const WEEKDAY_LONG = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export function dateParts(date: LocalDate) {
  const [y, m, d] = date.split('-').map(Number);
  const wd = isoWeekday(date);
  return {
    year: y,
    month: m,
    day: d,
    monthShort: MONTH_SHORT[m - 1],
    monthLong: MONTH_LONG[m - 1],
    weekdayShort: WEEKDAY_SHORT[wd - 1],
    weekdayLong: WEEKDAY_LONG[wd - 1],
    isSunday: wd === 7,
  };
}

/** "Fri, Nov 13" */
export function formatDate(date: LocalDate): string {
  const p = dateParts(date);
  return `${p.weekdayShort}, ${p.monthShort} ${p.day}`;
}

/** Relative day label used on chore rows: Today, Tomorrow, Yesterday, or the date. */
export function relativeDay(date: LocalDate, today: LocalDate): string {
  const diff = diffDays(date, today);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  if (diff === -1) return 'Yesterday';
  return formatDate(date);
}

/** "07:30:00" or "07:30" -> "7:30 AM" */
export function formatTime(time: string): string {
  const m = /^(\d{1,2}):(\d{2})/.exec(time);
  if (!m) return time;
  const h = Number(m[1]);
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${m[2]} ${suffix}`;
}

/** Clock time of an instant in a named timezone, e.g. "8:12 AM". */
export function formatInstantTime(iso: string, timezone: string): string {
  return new Intl.DateTimeFormat('en-US', { timeZone: timezone, hour: 'numeric', minute: '2-digit' }).format(
    new Date(iso),
  );
}

/** Calendar date of an instant in a named timezone. */
export function instantLocalDate(iso: string, timezone: string): LocalDate {
  return localToday(timezone, new Date(iso));
}

/** Accepts "7:30", "07:30", "7:30 pm", "7pm", "1930" and returns "HH:MM", or null. */
export function parseTimeInput(input: string): string | null {
  const raw = input.trim().toLowerCase().replace(/\s+/g, '');
  const m = /^(\d{1,2})(?::?(\d{2}))?(am|pm)?$/.exec(raw);
  if (!m) return null;
  let h = Number(m[1]);
  const min = m[2] ? Number(m[2]) : 0;
  const suffix = m[3];
  if (min > 59) return null;
  if (suffix) {
    if (h < 1 || h > 12) return null;
    if (suffix === 'pm' && h !== 12) h += 12;
    if (suffix === 'am' && h === 12) h = 0;
  } else if (h > 23) {
    return null;
  }
  return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
}
