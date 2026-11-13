import type { LocalDate } from './dates';

export type OccurrenceStatus = 'pending' | 'blocked' | 'needs_review' | 'completed' | 'redo_requested' | 'skipped';

export type OccurrenceLike = { status: OccurrenceStatus; local_date: LocalDate; due_at: string };

const UNRESOLVED: OccurrenceStatus[] = ['pending', 'blocked', 'needs_review', 'redo_requested'];

export const isUnresolved = (status: OccurrenceStatus) => UNRESOLVED.includes(status);

/** A helper can submit work only from these states. */
export const canSubmit = (status: OccurrenceStatus) =>
  status === 'pending' || status === 'blocked' || status === 'redo_requested';
export const canReportProblem = (status: OccurrenceStatus) => status === 'pending' || status === 'redo_requested';

/**
 * Overdue is derived, never stored. Work that is waiting for the owner's review is the
 * owner's turn, so it is not shown as the helper being late.
 */
export function isOverdue(o: OccurrenceLike, now: Date = new Date()): boolean {
  if (o.status === 'needs_review' || !isUnresolved(o.status)) return false;
  return new Date(o.due_at).getTime() < now.getTime();
}

/**
 * Shared definitions for the Home card, its badge and the Chores drill-down
 * (docs/ARCHITECTURE.md "Dashboard query definitions"). The database function
 * home_summary uses the same rules; tests/db compares them.
 */
export const isDueToday = (o: OccurrenceLike, today: LocalDate) => o.local_date === today && o.status !== 'skipped';
export const isCompletedToday = (o: OccurrenceLike, today: LocalDate) =>
  o.local_date === today && o.status === 'completed';

export type OwnerFilter = 'all' | 'due_today' | 'completed' | 'needs_review';
export type HelperFilter = 'today' | 'upcoming' | 'completed';

export function matchesOwnerFilter(o: OccurrenceLike, filter: OwnerFilter, today: LocalDate): boolean {
  switch (filter) {
    case 'all':
      return true;
    case 'due_today':
      return isDueToday(o, today);
    case 'completed':
      return o.status === 'completed';
    case 'needs_review':
      return o.status === 'needs_review';
  }
}

/**
 * Helper tabs. "Today" also carries anything still open from earlier days, so late work
 * does not disappear. Needs-review work stays under Today until the owner decides:
 * it is submitted, not completed.
 */
export function matchesHelperFilter(o: OccurrenceLike, filter: HelperFilter, today: LocalDate): boolean {
  switch (filter) {
    case 'today':
      return (
        (o.local_date === today && o.status !== 'skipped' && o.status !== 'completed') ||
        (o.local_date < today && isUnresolved(o.status))
      );
    case 'upcoming':
      return o.local_date > today && isUnresolved(o.status);
    case 'completed':
      return o.status === 'completed';
  }
}

export const STATUS_LABEL: Record<OccurrenceStatus, string> = {
  pending: 'To do',
  blocked: 'Problem reported',
  needs_review: 'Waiting for review',
  completed: 'Done',
  redo_requested: 'Redo requested',
  skipped: 'Skipped',
};
