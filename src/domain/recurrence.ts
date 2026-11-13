import { addDays, daysInMonth, isLocalDate, isoWeekday, type LocalDate, WEEKDAY_SHORT } from './dates';

/**
 * Chore and child-event schedules. This mirrors app.schedule_matches in the database
 * (supabase/migrations/20261113000300_chores.sql); tests/db checks the two agree.
 */
export type Schedule =
  | { kind: 'once'; date: LocalDate }
  | { kind: 'daily' }
  | { kind: 'weekly'; weekdays: number[] } // ISO weekdays 1 = Mon ... 7 = Sun
  | { kind: 'monthly'; monthDay: number }; // 1-31, clamped to the month's last day

export type ScheduleProblem = 'date_required' | 'date_in_past' | 'weekday_required' | 'month_day_invalid';

export function validateSchedule(schedule: Schedule, earliest: LocalDate): ScheduleProblem | null {
  switch (schedule.kind) {
    case 'once':
      if (!schedule.date || !isLocalDate(schedule.date)) return 'date_required';
      return schedule.date < earliest ? 'date_in_past' : null;
    case 'daily':
      return null;
    case 'weekly':
      if (schedule.weekdays.length === 0 || schedule.weekdays.some((d) => !Number.isInteger(d) || d < 1 || d > 7)) {
        return 'weekday_required';
      }
      return null;
    case 'monthly':
      return Number.isInteger(schedule.monthDay) && schedule.monthDay >= 1 && schedule.monthDay <= 31
        ? null
        : 'month_day_invalid';
  }
}

export function occursOn(schedule: Schedule, date: LocalDate): boolean {
  switch (schedule.kind) {
    case 'once':
      return date === schedule.date;
    case 'daily':
      return true;
    case 'weekly':
      return schedule.weekdays.includes(isoWeekday(date));
    case 'monthly': {
      const [y, m, d] = date.split('-').map(Number);
      return d === Math.min(schedule.monthDay, daysInMonth(y, m));
    }
  }
}

/** All matching dates in [from, to], inclusive. */
export function datesBetween(schedule: Schedule, from: LocalDate, to: LocalDate): LocalDate[] {
  const out: LocalDate[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) {
    if (occursOn(schedule, d)) out.push(d);
  }
  return out;
}

/** The next `count` dates on or after `from`, looking at most `horizonDays` ahead. */
export function nextDates(schedule: Schedule, from: LocalDate, count: number, horizonDays = 400): LocalDate[] {
  const out: LocalDate[] = [];
  for (let i = 0; i <= horizonDays && out.length < count; i++) {
    const d = addDays(from, i);
    if (occursOn(schedule, d)) out.push(d);
  }
  return out;
}

function ordinal(n: number): string {
  const suffix =
    n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th';
  return `${n}${suffix}`;
}

export function describeSchedule(schedule: Schedule): string {
  switch (schedule.kind) {
    case 'once':
      return 'One time';
    case 'daily':
      return 'Every day';
    case 'weekly': {
      const days = [...new Set(schedule.weekdays)].sort((a, b) => a - b);
      if (days.length === 7) return 'Every day';
      if (days.join() === '1,2,3,4,5') return 'Weekdays';
      if (days.join() === '6,7') return 'Weekends';
      return `Every ${days.map((d) => WEEKDAY_SHORT[d - 1]).join(', ')}`;
    }
    case 'monthly':
      return schedule.monthDay > 28
        ? `Monthly on the ${ordinal(schedule.monthDay)}, or the last day of shorter months`
        : `Monthly on the ${ordinal(schedule.monthDay)}`;
  }
}
