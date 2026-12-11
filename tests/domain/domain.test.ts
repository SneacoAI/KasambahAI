import { describe, expect, it } from 'vitest';

import {
  canReportProblem,
  canSubmit,
  isCompletedToday,
  isDueToday,
  isOverdue,
  matchesHelperFilter,
  matchesOwnerFilter,
  type OccurrenceLike,
} from '@/domain/chores';
import {
  addDays,
  daysInMonth,
  diffDays,
  formatTime,
  isLocalDate,
  isoWeekday,
  localToday,
  parseTimeInput,
  relativeDay,
} from '@/domain/dates';
import { toAppError } from '@/domain/errors';
import { buildJoinLink, formatCountdown, parseJoinPayload, secondsLeft } from '@/domain/invite';
import { formatPhMobile, normalizePhMobile } from '@/domain/phone';
import { datesBetween, describeSchedule, nextDates, occursOn, validateSchedule } from '@/domain/recurrence';

describe('Philippine mobile numbers', () => {
  it.each([
    ['09171234567', '+639171234567'],
    ['0917 123 4567', '+639171234567'],
    ['0917-123-4567', '+639171234567'],
    ['9171234567', '+639171234567'],
    ['+63 917 123 4567', '+639171234567'],
    ['639171234567', '+639171234567'],
    ['(0917) 123 4567', '+639171234567'],
  ])('normalises %s', (input, expected) => {
    expect(normalizePhMobile(input)).toEqual({ ok: true, e164: expected });
  });

  it.each([
    ['', 'empty'],
    ['   ', 'empty'],
    ['0917123456', 'invalid'], // too short
    ['091712345678', 'invalid'], // too long
    ['08171234567', 'invalid'], // not a mobile prefix
    ['+1 415 212 7777', 'invalid'], // not PH
    ['0917abc4567', 'invalid'],
    ['0917+1234567', 'invalid'],
    ['028123456', 'invalid'], // landline
  ])('rejects %s', (input, reason) => {
    expect(normalizePhMobile(input)).toEqual({ ok: false, reason });
  });

  it('formats for display', () => {
    expect(formatPhMobile('+639171234567')).toBe('0917 123 4567');
    expect(formatPhMobile(null)).toBe('');
    expect(formatPhMobile('+14152127777')).toBe('+14152127777');
  });
});

describe('calendar dates', () => {
  it('validates real dates only', () => {
    expect(isLocalDate('2026-02-28')).toBe(true);
    expect(isLocalDate('2026-02-29')).toBe(false);
    expect(isLocalDate('2028-02-29')).toBe(true);
    expect(isLocalDate('2026-13-01')).toBe(false);
    expect(isLocalDate('26-1-1')).toBe(false);
  });

  it('adds days across month, year and leap boundaries', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(diffDays('2026-11-14', '2026-11-13')).toBe(1);
  });

  it('uses ISO weekdays', () => {
    expect(isoWeekday('2026-11-13')).toBe(5); // Friday
    expect(isoWeekday('2026-11-15')).toBe(7); // Sunday
    expect(isoWeekday('2026-11-16')).toBe(1); // Monday
    expect(daysInMonth(2026, 2)).toBe(28);
    expect(daysInMonth(2028, 2)).toBe(29);
  });

  it('takes "today" from the household timezone, not UTC', () => {
    // 16:30 UTC on the 13th is already 00:30 on the 14th in Manila.
    expect(localToday('Asia/Manila', new Date('2026-11-13T16:30:00Z'))).toBe('2026-11-14');
    expect(localToday('Asia/Manila', new Date('2026-11-13T15:59:59Z'))).toBe('2026-11-13');
    expect(localToday('UTC', new Date('2026-11-13T16:30:00Z'))).toBe('2026-11-13');
  });

  it('labels relative days', () => {
    expect(relativeDay('2026-11-13', '2026-11-13')).toBe('Today');
    expect(relativeDay('2026-11-14', '2026-11-13')).toBe('Tomorrow');
    expect(relativeDay('2026-11-12', '2026-11-13')).toBe('Yesterday');
    expect(relativeDay('2026-11-20', '2026-11-13')).toBe('Fri, Nov 20');
  });

  it('parses and formats clock times', () => {
    expect(parseTimeInput('7:30')).toBe('07:30');
    expect(parseTimeInput('7:30 PM')).toBe('19:30');
    expect(parseTimeInput('12am')).toBe('00:00');
    expect(parseTimeInput('12 pm')).toBe('12:00');
    expect(parseTimeInput('1930')).toBe('19:30');
    expect(parseTimeInput('24:00')).toBeNull();
    expect(parseTimeInput('7:75')).toBeNull();
    expect(parseTimeInput('13pm')).toBeNull();
    expect(parseTimeInput('soon')).toBeNull();
    expect(formatTime('07:30:00')).toBe('7:30 AM');
    expect(formatTime('00:05')).toBe('12:05 AM');
    expect(formatTime('12:00')).toBe('12:00 PM');
    expect(formatTime('19:30')).toBe('7:30 PM');
  });
});

describe('recurrence', () => {
  it('once matches a single date', () => {
    const s = { kind: 'once', date: '2026-11-20' } as const;
    expect(datesBetween(s, '2026-11-13', '2026-11-27')).toEqual(['2026-11-20']);
  });

  it('daily matches every date', () => {
    expect(datesBetween({ kind: 'daily' }, '2026-11-13', '2026-11-16')).toHaveLength(4);
  });

  it('weekly matches selected ISO weekdays', () => {
    const s = { kind: 'weekly', weekdays: [1, 3, 5] } as const;
    expect(datesBetween({ ...s, weekdays: [...s.weekdays] }, '2026-11-13', '2026-11-20')).toEqual([
      '2026-11-13', // Fri
      '2026-11-16', // Mon
      '2026-11-18', // Wed
      '2026-11-20', // Fri
    ]);
  });

  it('monthly clamps a missing day to the last day of the month', () => {
    const s = { kind: 'monthly', monthDay: 31 } as const;
    expect(occursOn(s, '2026-01-31')).toBe(true);
    expect(occursOn(s, '2026-02-28')).toBe(true);
    expect(occursOn(s, '2026-02-27')).toBe(false);
    expect(occursOn(s, '2028-02-29')).toBe(true); // leap year
    expect(occursOn(s, '2028-02-28')).toBe(false);
    expect(occursOn(s, '2026-04-30')).toBe(true);
    expect(occursOn({ kind: 'monthly', monthDay: 30 }, '2026-02-28')).toBe(true);
    expect(occursOn({ kind: 'monthly', monthDay: 15 }, '2026-02-15')).toBe(true);
    // Exactly one occurrence in every month of a year.
    expect(datesBetween(s, '2026-01-01', '2026-12-31')).toHaveLength(12);
  });

  it('previews upcoming dates', () => {
    expect(nextDates({ kind: 'weekly', weekdays: [7] }, '2026-11-13', 3)).toEqual([
      '2026-11-15',
      '2026-11-22',
      '2026-11-29',
    ]);
    expect(nextDates({ kind: 'once', date: '2026-01-01' }, '2026-11-13', 3)).toEqual([]);
  });

  it('validates schedules', () => {
    expect(validateSchedule({ kind: 'once', date: '' }, '2026-11-13')).toBe('date_required');
    expect(validateSchedule({ kind: 'once', date: '2026-11-12' }, '2026-11-13')).toBe('date_in_past');
    expect(validateSchedule({ kind: 'once', date: '2026-11-13' }, '2026-11-13')).toBeNull();
    expect(validateSchedule({ kind: 'weekly', weekdays: [] }, '2026-11-13')).toBe('weekday_required');
    expect(validateSchedule({ kind: 'weekly', weekdays: [8] }, '2026-11-13')).toBe('weekday_required');
    expect(validateSchedule({ kind: 'monthly', monthDay: 0 }, '2026-11-13')).toBe('month_day_invalid');
    expect(validateSchedule({ kind: 'monthly', monthDay: 32 }, '2026-11-13')).toBe('month_day_invalid');
    expect(validateSchedule({ kind: 'monthly', monthDay: 31 }, '2026-11-13')).toBeNull();
  });

  it('describes schedules in plain words', () => {
    expect(describeSchedule({ kind: 'daily' })).toBe('Every day');
    expect(describeSchedule({ kind: 'weekly', weekdays: [5, 1, 3] })).toBe('Every Mon, Wed, Fri');
    expect(describeSchedule({ kind: 'weekly', weekdays: [1, 2, 3, 4, 5] })).toBe('Weekdays');
    expect(describeSchedule({ kind: 'monthly', monthDay: 1 })).toBe('Monthly on the 1st');
    expect(describeSchedule({ kind: 'monthly', monthDay: 22 })).toBe('Monthly on the 22nd');
    expect(describeSchedule({ kind: 'monthly', monthDay: 31 })).toContain('last day');
  });
});

describe('chore status rules', () => {
  const today = '2026-11-13';
  const occ = (status: OccurrenceLike['status'], local_date = today, due_at = '2026-11-13T02:00:00Z'): OccurrenceLike => ({
    status,
    local_date,
    due_at,
  });

  it('allows submission only from open states', () => {
    expect(canSubmit('pending')).toBe(true);
    expect(canSubmit('blocked')).toBe(true);
    expect(canSubmit('redo_requested')).toBe(true);
    expect(canSubmit('needs_review')).toBe(false);
    expect(canSubmit('completed')).toBe(false);
    expect(canSubmit('skipped')).toBe(false);
    expect(canReportProblem('blocked')).toBe(false);
  });

  it('counts needs-review as due but not completed', () => {
    const list = [occ('completed'), occ('needs_review'), occ('pending'), occ('skipped'), occ('completed', '2026-11-12')];
    expect(list.filter((o) => isDueToday(o, today))).toHaveLength(3);
    expect(list.filter((o) => isCompletedToday(o, today))).toHaveLength(1);
  });

  it('does not show work waiting for the owner as overdue', () => {
    const now = new Date('2026-11-13T09:00:00Z');
    expect(isOverdue(occ('pending'), now)).toBe(true);
    expect(isOverdue(occ('redo_requested'), now)).toBe(true);
    expect(isOverdue(occ('needs_review'), now)).toBe(false);
    expect(isOverdue(occ('completed'), now)).toBe(false);
    expect(isOverdue(occ('skipped'), now)).toBe(false);
    expect(isOverdue(occ('pending', today, '2026-11-13T10:00:00Z'), now)).toBe(false);
  });

  it('filters the owner list', () => {
    expect(matchesOwnerFilter(occ('needs_review'), 'needs_review', today)).toBe(true);
    expect(matchesOwnerFilter(occ('needs_review'), 'completed', today)).toBe(false);
    expect(matchesOwnerFilter(occ('skipped'), 'due_today', today)).toBe(false);
    expect(matchesOwnerFilter(occ('completed', '2026-11-10'), 'completed', today)).toBe(true);
  });

  it('keeps late and waiting work on the helper Today tab', () => {
    expect(matchesHelperFilter(occ('pending'), 'today', today)).toBe(true);
    expect(matchesHelperFilter(occ('needs_review'), 'today', today)).toBe(true);
    expect(matchesHelperFilter(occ('pending', '2026-11-11'), 'today', today)).toBe(true);
    expect(matchesHelperFilter(occ('completed', '2026-11-11'), 'today', today)).toBe(false);
    expect(matchesHelperFilter(occ('completed'), 'today', today)).toBe(false);
    expect(matchesHelperFilter(occ('pending', '2026-11-14'), 'upcoming', today)).toBe(true);
    expect(matchesHelperFilter(occ('skipped', '2026-11-14'), 'upcoming', today)).toBe(false);
    expect(matchesHelperFilter(occ('needs_review'), 'completed', today)).toBe(false);
    expect(matchesHelperFilter(occ('completed'), 'completed', today)).toBe(true);
  });
});

describe('QR invitation payloads', () => {
  const token = 'a'.repeat(32) + '0123456789abcdef'.repeat(2);

  it('builds an HTTPS join link a phone camera can open', () => {
    expect(buildJoinLink('https://app.example.ph', token)).toBe(`https://app.example.ph/join?t=${token}`);
    expect(buildJoinLink('https://app.example.ph/', token)).toBe(`https://app.example.ph/join?t=${token}`);
  });

  it('round-trips a join link or a bare code', () => {
    const link = buildJoinLink('https://app.example.ph', token);
    expect(parseJoinPayload(link)).toBe(token);
    expect(parseJoinPayload(token.toUpperCase())).toBe(token);
    expect(parseJoinPayload(`  ${link}  `)).toBe(token);
    expect(parseJoinPayload(`http://localhost:8081/join?t=${token}`)).toBe(token);
    expect(parseJoinPayload(`https://app.example.ph/join/?x=1&t=${token}#top`)).toBe(token);
  });

  it('rejects anything that is not our token', () => {
    expect(parseJoinPayload('')).toBeNull();
    expect(parseJoinPayload(null)).toBeNull();
    expect(parseJoinPayload(`kasambahai://join?t=${token}`)).toBeNull();
    expect(parseJoinPayload(`https://app.example.ph/other?t=${token}`)).toBeNull();
    expect(parseJoinPayload(`https://app.example.ph/join?t=${token}0`)).toBeNull();
    expect(parseJoinPayload('https://app.example.ph/join?t=short')).toBeNull();
    expect(parseJoinPayload(token.slice(1))).toBeNull();
    expect(parseJoinPayload('https://app.example.ph/join?workspace=1&role=owner')).toBeNull();
  });

  it('counts down to expiry without going negative', () => {
    const now = new Date('2026-11-13T00:00:00Z');
    expect(secondsLeft('2026-11-13T00:10:00Z', now)).toBe(600);
    expect(secondsLeft('2026-11-12T23:59:00Z', now)).toBe(0);
    expect(formatCountdown(600)).toBe('10:00');
    expect(formatCountdown(65)).toBe('1:05');
    expect(formatCountdown(0)).toBe('0:00');
  });
});

describe('error wording', () => {
  it('words the web auth and QR enrollment codes', () => {
    expect(toAppError({ message: 'email_not_verified' }).kind).toBe('permission');
    expect(toAppError({ message: 'owner_account_required' }).message).toMatch(/owner email/);
    expect(toAppError({ code: 'invalid_contact_phone' }).message).toMatch(/leave it blank/);
    expect(toAppError({ code: 'session_issue_failed' }).message).toMatch(/reconnect QR/);
    expect(toAppError({ code: 'upload_expired' }).message).toMatch(/timed out/);
    expect(toAppError({ code: 'helper_inactive' }).kind).toBe('conflict');
    expect(toAppError({ message: 'phone_not_verified' }).kind).toBe('unknown');
  });

  it('maps Supabase email-auth failures', () => {
    expect(toAppError({ message: 'Token has expired or is invalid', code: 'otp_expired' }).code).toBe('otp_invalid');
    expect(toAppError({ message: 'Email rate limit exceeded', code: 'over_email_send_rate_limit' }).code).toBe('email_rate_limited');
    expect(toAppError({ message: 'JWT expired', code: 'PGRST301' }).code).toBe('not_signed_in');
    expect(toAppError({ message: 'Session from session_id claim in JWT does not exist', code: 'session_not_found' }).code).toBe('not_signed_in');
  });

  it('maps server codes to actionable copy', () => {
    const stale = toAppError({ message: 'stale_version', code: 'PT409' });
    expect(stale.kind).toBe('conflict');
    expect(stale.message).toMatch(/Reload/);
    expect(toAppError({ message: 'photo_required' }).kind).toBe('validation');
    expect(toAppError({ message: 'owner_only' }).kind).toBe('permission');
  });

  it('treats fetch failures as retryable and says nothing was saved', () => {
    const e = toAppError(new TypeError('Network request failed'));
    expect(e.kind).toBe('network');
    expect(e.retryable).toBe(true);
    expect(e.message).toMatch(/Nothing was saved/);
  });

  it('reads function error bodies by code', () => {
    expect(toAppError({ code: 'not_an_image' }).message).toMatch(/not a photo/);
  });

  it('never apologises or leaks raw server text', () => {
    const e = toAppError({ message: 'duplicate key value violates unique constraint "x"' });
    expect(e.message).not.toMatch(/sorry|constraint|duplicate/i);
  });
});
