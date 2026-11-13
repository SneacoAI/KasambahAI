/**
 * Authorization, transactions and private media, tested below the UI against the local
 * Supabase stack. Two synthetic households, separate owners and helpers.
 * The tests in this file run in order and build on each other.
 */
import { execSync } from 'node:child_process';
import type { SupabaseClient } from '@supabase/supabase-js';
import { beforeAll, describe, expect, it } from 'vitest';

import { isCompletedToday, isDueToday } from '@/domain/chores';
import { datesBetween, type Schedule } from '@/domain/recurrence';

import {
  addDays,
  adminClient,
  anonClient,
  call,
  createHousehold,
  expectRefused,
  finalize,
  HTML_BYTES,
  joinHousehold,
  JPEG_BYTES,
  key,
  manilaToday,
  objectPath,
  PEOPLE,
  PNG_BYTES,
  requestUpload,
  signIn,
  uploadPhoto,
  userId,
} from './helpers';

const BUCKET = 'household-media';
const today = manilaToday();
const admin = adminClient();

function sql(statement: string): string {
  return execSync(`docker exec supabase_db_kasambahai psql -U postgres -d postgres -At -c "${statement}"`, {
    encoding: 'utf8',
  }).trim();
}

type Household = { client: SupabaseClient; workspaceId: string; membershipId: string };
type Member = { client: SupabaseClient; membershipId: string };

let A: Household;
let B: Household;
let A1: Member;
let A2: Member;
let S1: Member; // spare helper in household A, later deactivated
let B1: Member;
let outsider: SupabaseClient;

async function createTask(owner: Household, overrides: Record<string, unknown> = {}) {
  return owner.client.rpc('create_task', {
    p_workspace: owner.workspaceId,
    p_title: 'Wipe the dining table',
    p_instructions: 'Use the blue cloth.',
    p_assignee: A1?.membershipId,
    p_recurrence: 'daily',
    p_due_time: '23:30',
    p_photo_required: true,
    p_review_required: false,
    p_idempotency_key: key(),
    ...overrides,
  });
}

async function occurrenceFor(client: SupabaseClient, taskId: string, date: string) {
  const { data, error } = await client.from('occurrences').select('*').eq('task_id', taskId).eq('local_date', date).maybeSingle();
  if (error) throw error;
  return data;
}

async function submit(member: Member, occurrence: any, attachmentIds: string[], extra: Record<string, unknown> = {}) {
  return member.client.rpc('submit_occurrence', {
    p_occurrence: occurrence.id,
    p_expected_version: occurrence.row_version,
    p_attachment_ids: attachmentIds,
    p_idempotency_key: key(),
    ...extra,
  });
}

beforeAll(async () => {
  A = await createHousehold('ownerA', 'Dela Cruz household');
  B = await createHousehold('ownerB', 'Bautista household');
  outsider = await signIn('outsider');
});

// ---------------------------------------------------------------------------
describe('accounts and QR joining (M1)', () => {
  it('refuses every command without a session', async () => {
    const anon = anonClient();
    const res = await anon.rpc('create_workspace', { p_household_name: 'x', p_display_name: 'y' });
    expect(res.error).toBeTruthy();
    const read = await anon.from('workspaces').select('id');
    expect(read.data ?? []).toHaveLength(0);
  });

  it('gives no session for a wrong verification code', async () => {
    const client = anonClient();
    await client.auth.signInWithOtp({ phone: PEOPLE.spare2.phone });
    const res = await client.auth.verifyOtp({ phone: PEOPLE.spare2.phone, token: '000000', type: 'sms' });
    expect(res.error).toBeTruthy();
    expect(res.data.session).toBeNull();
  });

  it('creating a household twice returns the same household', async () => {
    const again = await call(A.client, 'create_workspace', { p_household_name: 'Another', p_display_name: 'Someone' });
    expect(again.workspace_id).toBe(A.workspaceId);
    expect(again.created).toBe(false);
  });

  it('lets only the owner issue a QR invitation', async () => {
    await expectRefused(outsider.rpc('create_invitation', { p_workspace: A.workspaceId }), 'not_found', 404);
    await expectRefused(B.client.rpc('create_invitation', { p_workspace: A.workspaceId }), 'not_found', 404);
  });

  it('looking at a QR code does not use it, and shows only the household name', async () => {
    const invite = await call(A.client, 'create_invitation', { p_workspace: A.workspaceId });
    expect(invite.token).toMatch(/^[0-9a-f]{64}$/);
    const helper = await signIn('helperA1');

    const preview = await call(helper, 'preview_invitation', { p_token: invite.token });
    expect(preview).toMatchObject({ status: 'valid', household_name: 'Dela Cruz household' });
    expect(Object.keys(preview).sort()).toEqual(['expires_at', 'household_name', 'status']);

    // Before joining: no access to anything in the household.
    expect((await helper.from('workspaces').select('id')).data).toHaveLength(0);
    expect((await helper.from('memberships').select('id')).data).toHaveLength(0);

    const joined = await call(helper, 'accept_invitation', { p_token: invite.token, p_display_name: PEOPLE.helperA1.name });
    expect(joined).toMatchObject({ ok: true, workspace_id: A.workspaceId, already_member: false });
    A1 = { client: helper, membershipId: joined.membership_id };

    // Same person, same code again: same membership, still one row.
    const again = await call(helper, 'accept_invitation', { p_token: invite.token, p_display_name: 'Changed Name' });
    expect(again).toMatchObject({ ok: true, membership_id: A1.membershipId, already_member: true });
    const rows = await admin.from('memberships').select('id').eq('workspace_id', A.workspaceId).eq('user_id', await userId(helper));
    expect(rows.data).toHaveLength(1);

    // A different person cannot reuse the consumed code.
    const reuse = await call(outsider, 'accept_invitation', { p_token: invite.token, p_display_name: 'Someone Else' });
    expect(reuse).toEqual({ ok: false, reason: 'used' });
    await expectRefused(A.client.rpc('revoke_invitation', { p_invitation: invite.invitation_id }), 'invitation_already_used', 409);
  });

  it('the helper appears on the owner list with the verified number, without owner data entry', async () => {
    const members = await call<any[]>(A.client, 'list_members', { p_workspace: A.workspaceId });
    const helper = members.find((m) => m.membership_id === A1.membershipId);
    expect(helper).toMatchObject({ role: 'helper', status: 'active', display_name: PEOPLE.helperA1.name, phone: PEOPLE.helperA1.phone });

    const inbox = await A.client.from('notifications').select('kind, summary, source_id').eq('kind', 'member_joined');
    expect(inbox.data).toHaveLength(1);
    expect(inbox.data![0].summary).not.toContain(PEOPLE.helperA1.name); // generic text only
    const audit = await A.client.from('audit_events').select('action').eq('action', 'member.joined');
    expect(audit.data).toHaveLength(1);
  });

  it('refuses expired and revoked codes', async () => {
    const expired = await call(A.client, 'create_invitation', { p_workspace: A.workspaceId });
    await admin.from('invitations').update({ expires_at: new Date(Date.now() - 1000).toISOString() }).eq('id', expired.invitation_id);
    const helper = await signIn('helperA2');
    expect(await call(helper, 'preview_invitation', { p_token: expired.token })).toMatchObject({ status: 'expired', household_name: null });
    expect(await call(helper, 'accept_invitation', { p_token: expired.token, p_display_name: 'x' })).toEqual({ ok: false, reason: 'expired' });

    const revoked = await call(A.client, 'create_invitation', { p_workspace: A.workspaceId });
    await call(A.client, 'revoke_invitation', { p_invitation: revoked.invitation_id });
    expect(await call(helper, 'accept_invitation', { p_token: revoked.token, p_display_name: 'x' })).toEqual({ ok: false, reason: 'revoked' });
    expect((await admin.from('memberships').select('id').eq('user_id', await userId(helper))).data).toHaveLength(0);
  });

  it('two people racing for one code produce exactly one new member', async () => {
    const invite = await call(A.client, 'create_invitation', { p_workspace: A.workspaceId });
    const p2 = await signIn('helperA2');
    const p3 = await signIn('spare1');
    const [r2, r3] = await Promise.all([
      call(p2, 'accept_invitation', { p_token: invite.token, p_display_name: PEOPLE.helperA2.name }),
      call(p3, 'accept_invitation', { p_token: invite.token, p_display_name: PEOPLE.spare1.name }),
    ]);
    expect([r2.ok, r3.ok].filter(Boolean)).toHaveLength(1);
    const loser = r2.ok ? r3 : r2;
    expect(loser).toEqual({ ok: false, reason: 'used' });

    // The other helper gets a fresh code from the owner, as the product flow requires.
    const fresh = await joinHousehold(A.client, A.workspaceId, r2.ok ? 'spare1' : 'helperA2');
    A2 = { client: p2, membershipId: r2.ok ? r2.membership_id : fresh.membershipId };
    S1 = { client: p3, membershipId: r3.ok ? r3.membership_id : fresh.membershipId };

    const members = await call<any[]>(A.client, 'list_members', { p_workspace: A.workspaceId });
    expect(members.filter((m) => m.role === 'helper')).toHaveLength(3);
  });

  it('a person already in one household cannot join another', async () => {
    B1 = await joinHousehold(B.client, B.workspaceId, 'helperB1');
    const invite = await call(A.client, 'create_invitation', { p_workspace: A.workspaceId });
    const res = await call(B1.client, 'accept_invitation', { p_token: invite.token, p_display_name: 'x' });
    expect(res).toEqual({ ok: false, reason: 'already_in_household' });
    await call(A.client, 'revoke_invitation', { p_invitation: invite.invitation_id });
  });

  it('never lets the client choose a role or write memberships directly', async () => {
    const uid = await userId(A1.client);
    const insert = await outsider.from('memberships').insert({ workspace_id: A.workspaceId, user_id: await userId(outsider), role: 'owner' });
    expect(insert.error).toBeTruthy();
    const update = await A1.client.from('memberships').update({ role: 'owner' }).eq('user_id', uid).select();
    expect(update.error).toBeTruthy();
    const row = await admin.from('memberships').select('role').eq('id', A1.membershipId).single();
    expect(row.data!.role).toBe('helper');
    await expectRefused(A1.client.rpc('create_invitation', { p_workspace: A.workspaceId }), 'owner_only', 403);
  });

  it('never exposes the token hash, even to the owner', async () => {
    const res = await A.client.from('invitations').select('token_hash');
    expect(res.error).toBeTruthy();
    const ok = await A.client.from('invitations').select('id, expires_at, redeemed_at');
    expect(ok.error).toBeNull();
    expect((await A1.client.from('invitations').select('id')).data).toHaveLength(0);
  });

  it('caps open QR codes and throttles guessing', async () => {
    const open: string[] = [];
    for (let i = 0; i < 5; i++) open.push((await call(A.client, 'create_invitation', { p_workspace: A.workspaceId })).invitation_id);
    await expectRefused(A.client.rpc('create_invitation', { p_workspace: A.workspaceId }), 'too_many_open_invitations', 429);
    for (const id of open) await call(A.client, 'revoke_invitation', { p_invitation: id });

    for (let i = 0; i < 10; i++) {
      const guess = await call(outsider, 'preview_invitation', { p_token: `${i}`.padStart(64, 'f') });
      expect(guess.status).toBe('not_found');
    }
    await expectRefused(outsider.rpc('preview_invitation', { p_token: 'e'.repeat(64) }), 'too_many_attempts', 429);
  });
});

// ---------------------------------------------------------------------------
describe('household isolation and helper privacy (M10)', () => {
  it('one household cannot see another', async () => {
    expect((await B.client.from('workspaces').select('id').eq('id', A.workspaceId)).data).toHaveLength(0);
    expect((await B.client.from('memberships').select('id').eq('workspace_id', A.workspaceId)).data).toHaveLength(0);
    expect((await B.client.from('profiles').select('user_id').eq('user_id', await userId(A1.client))).data).toHaveLength(0);
    await expectRefused(B.client.rpc('list_members', { p_workspace: A.workspaceId }), 'not_found', 404);
    await expectRefused(B1.client.rpc('home_summary', { p_workspace: A.workspaceId }), 'not_found', 404);
  });

  it('a helper sees themself and the owner, never other helpers or the owner’s number', async () => {
    const rows = await A1.client.from('memberships').select('id, role').eq('workspace_id', A.workspaceId);
    expect(rows.data!.map((r) => r.id).sort()).toEqual([A.membershipId, A1.membershipId].sort());

    const members = await call<any[]>(A1.client, 'list_members', { p_workspace: A.workspaceId });
    expect(members).toHaveLength(2);
    expect(members.find((m) => m.role === 'owner').phone).toBeNull();
    expect(members.find((m) => m.membership_id === A1.membershipId).phone).toBe(PEOPLE.helperA1.phone);

    expect((await A1.client.from('profiles').select('user_id').eq('user_id', await userId(A2.client))).data).toHaveLength(0);
  });

  it('household activity is owner-only and each inbox is private', async () => {
    expect((await A1.client.from('audit_events').select('id')).data).toHaveLength(0);
    expect((await A.client.from('audit_events').select('id')).data!.length).toBeGreaterThan(0);
    const mine = await A1.client.from('notifications').select('recipient_user_id');
    const uid = await userId(A1.client);
    expect(mine.data!.every((n) => n.recipient_user_id === uid)).toBe(true);
    expect((await A.client.from('notifications').select('id').eq('recipient_user_id', uid)).data).toHaveLength(0);
  });

  it('tables are read-only through the API: every write is a command', async () => {
    for (const table of ['profiles', 'workspaces', 'memberships', 'tasks', 'occurrences', 'submissions', 'attachments', 'audit_events', 'notifications']) {
      const del = await A.client.from(table).delete().neq('created_at', '1900-01-01').select();
      expect(del.error, `delete on ${table} must be denied`).toBeTruthy();
    }
    const ins = await A.client.from('tasks').insert({ workspace_id: A.workspaceId, title: 'x', created_by_membership: A.membershipId });
    expect(ins.error).toBeTruthy();
  });

  it('command functions are not executable by the anonymous role, and internals not by users', () => {
    const exposed = sql(
      "select count(*) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and has_function_privilege('anon', p.oid, 'execute')",
    );
    expect(exposed).toBe('0');
    expect(sql("select has_function_privilege('authenticated', 'public.internal_finalize_attachment(uuid, boolean, text, int, text)', 'execute')")).toBe('f');
    // Every public table has RLS on.
    expect(sql("select count(*) from pg_tables where schemaname = 'public' and not rowsecurity")).toBe('0');
  });
});

// ---------------------------------------------------------------------------
describe('private media', () => {
  let referenceId: string;

  it('issues upload intents only for permitted purposes', async () => {
    await expectRefused(requestUpload(A1.client, A.workspaceId, 'chore_reference', null), 'owner_only', 403);
    await expectRefused(requestUpload(B.client, A.workspaceId, 'chore_reference', null), 'not_found', 404);
    await expectRefused(requestUpload(A.client, A.workspaceId, 'chore_reference', null, 'image/svg+xml'), 'unsupported_media_type', 415);
    await expectRefused(requestUpload(A.client, A.workspaceId, 'chore_reference', null, 'text/html'), 'unsupported_media_type', 415);
    await expectRefused(requestUpload(A.client, A.workspaceId, 'chore_reference', null, 'image/png', 9 * 1024 * 1024), 'file_too_large', 413);
    await expectRefused(requestUpload(A1.client, A.workspaceId, 'chore_completion', null), 'upload_not_allowed', 403);
  });

  it('stores a photo only at the issued path and verifies the real bytes', async () => {
    referenceId = await uploadPhoto(A.client, A.workspaceId, 'chore_reference', null);
    const row = await admin.from('attachments').select('status, verified_mime, verified_size').eq('id', referenceId).single();
    expect(row.data).toMatchObject({ status: 'verified', verified_mime: 'image/png', verified_size: PNG_BYTES.byteLength });

    // A path the server did not issue is refused.
    const stray = await A.client.storage.from(BUCKET).upload(`${A.workspaceId}/not-issued.png`, PNG_BYTES, { contentType: 'image/png' });
    expect(stray.error).toBeTruthy();
    // Overwriting a stored photo is refused.
    const overwrite = await A.client.storage.from(BUCKET).upload(await objectPath(admin, referenceId), PNG_BYTES, { contentType: 'image/png', upsert: true });
    expect(overwrite.error).toBeTruthy();
  });

  it('nobody else can upload into someone’s pending intent', async () => {
    const intent = await requestUpload(A.client, A.workspaceId, 'chore_reference', null);
    const path = intent.data.object_path;
    for (const client of [A1.client, B.client, outsider]) {
      const res = await client.storage.from(BUCKET).upload(path, PNG_BYTES, { contentType: 'image/png' });
      expect(res.error).toBeTruthy();
    }
    expect((await finalize(A1.client, intent.data.attachment_id)).status).toBe(404);
  });

  it('a missing upload stays pending and can be retried', async () => {
    const intent = await requestUpload(A.client, A.workspaceId, 'chore_reference', null);
    const first = await finalize(A.client, intent.data.attachment_id);
    expect(first.status).toBe(422);
    expect(first.body).toMatchObject({ code: 'upload_missing', status: 'pending' });

    const retry = await A.client.storage.from(BUCKET).upload(intent.data.object_path, PNG_BYTES, { contentType: 'image/png' });
    expect(retry.error).toBeNull();
    const second = await finalize(A.client, intent.data.attachment_id);
    expect(second.status).toBe(200);
    expect(second.body.status).toBe('verified');
    // Finalising again is harmless.
    expect((await finalize(A.client, intent.data.attachment_id)).status).toBe(200);
  });

  it('rejects files that are not the image they claim to be, and deletes them', async () => {
    const html = await requestUpload(A.client, A.workspaceId, 'chore_reference', null, 'image/png', HTML_BYTES.byteLength);
    await A.client.storage.from(BUCKET).upload(html.data.object_path, HTML_BYTES, { contentType: 'image/png' });
    const res = await finalize(A.client, html.data.attachment_id);
    expect(res.status).toBe(415);
    expect(res.body.code).toBe('not_an_image');
    expect((await admin.storage.from(BUCKET).download(html.data.object_path)).error).toBeTruthy();

    const mismatch = await requestUpload(A.client, A.workspaceId, 'chore_reference', null, 'image/png', JPEG_BYTES.byteLength);
    await A.client.storage.from(BUCKET).upload(mismatch.data.object_path, JPEG_BYTES, { contentType: 'image/png' });
    const res2 = await finalize(A.client, mismatch.data.attachment_id);
    expect(res2.status).toBe(415);
    expect(res2.body.code).toBe('type_mismatch');

    // A rejected file can never be attached to a chore.
    await expectRefused(createTask(A, { p_reference_ids: [html.data.attachment_id] }), 'photo_not_ready', 422);
  });

  it('a photo is private to its household, by path and by signed link', async () => {
    const path = await objectPath(admin, referenceId);
    expect((await A.client.storage.from(BUCKET).download(path)).error).toBeNull();
    for (const client of [B.client, B1.client, outsider, anonClient()]) {
      expect((await client.storage.from(BUCKET).download(path)).error).toBeTruthy();
      expect((await client.storage.from(BUCKET).createSignedUrl(path, 60)).error).toBeTruthy();
    }
    // Not yet attached to a chore assigned to them: helpers in the same household are refused too.
    expect((await A1.client.storage.from(BUCKET).download(path)).error).toBeTruthy();
    const pub = await fetch(`${admin.storage.from(BUCKET).getPublicUrl(path).data.publicUrl}`);
    expect(pub.ok).toBe(false);
  });
});

// ---------------------------------------------------------------------------
describe('chores: definitions and recurrence (M4)', () => {
  it('only the owner creates chores, and only for members of their own household', async () => {
    await expectRefused(
      A1.client.rpc('create_task', { p_workspace: A.workspaceId, p_title: 'x', p_instructions: '', p_assignee: A1.membershipId, p_recurrence: 'daily', p_due_time: '08:00', p_idempotency_key: key() }),
      'owner_only', 403,
    );
    await expectRefused(createTask(A, { p_assignee: B1.membershipId }), 'assignee_not_available', 422);
    await expectRefused(createTask(B, { p_assignee: A1.membershipId }), 'assignee_not_available', 422);
  });

  it('validates schedules on the server', async () => {
    await expectRefused(createTask(A, { p_recurrence: 'once', p_once_date: addDays(today, -1) }), 'date_in_past', 400);
    await expectRefused(createTask(A, { p_recurrence: 'once' }), 'invalid_schedule', 400);
    await expectRefused(createTask(A, { p_recurrence: 'weekly', p_weekdays: [] }), 'invalid_schedule', 400);
    await expectRefused(createTask(A, { p_recurrence: 'weekly', p_weekdays: [0, 8] }), 'invalid_schedule', 400);
    await expectRefused(createTask(A, { p_recurrence: 'monthly', p_month_day: 32 }), 'invalid_schedule', 400);
    await expectRefused(createTask(A, { p_title: '   ' }), 'invalid_title', 400);
  });

  it('creates one occurrence per date for 14 days ahead, and a retry creates nothing new', async () => {
    const idem = key();
    const first = await createTask(A, { p_idempotency_key: idem });
    expect(first.error).toBeNull();
    expect(first.data.occurrences_created).toBe(15);

    const replay = await createTask(A, { p_idempotency_key: idem });
    expect(replay.data).toEqual(first.data);
    await expectRefused(createTask(A, { p_idempotency_key: idem, p_title: 'Different chore' }), 'idempotency_key_reused', 409);

    const occ = await A.client.from('occurrences').select('local_date').eq('task_id', first.data.task_id);
    expect(occ.data).toHaveLength(15);
    expect(new Set(occ.data!.map((o) => o.local_date)).size).toBe(15);

    // The hourly generator is safe to re-run.
    expect(sql('select app.extend_occurrences()')).toBe('0');
    expect(sql('select app.extend_occurrences()')).toBe('0');
  });

  it.each<[string, Record<string, unknown>, Schedule]>([
    ['selected weekdays', { p_recurrence: 'weekly', p_weekdays: [5, 1, 3, 3] }, { kind: 'weekly', weekdays: [1, 3, 5] }],
    ['weekends', { p_recurrence: 'weekly', p_weekdays: [6, 7] }, { kind: 'weekly', weekdays: [6, 7] }],
    ['monthly on the 31st (clamped)', { p_recurrence: 'monthly', p_month_day: 31 }, { kind: 'monthly', monthDay: 31 }],
    ['monthly on a nearby day', { p_recurrence: 'monthly', p_month_day: Number(addDays(today, 3).slice(8)) }, { kind: 'monthly', monthDay: Number(addDays(today, 3).slice(8)) }],
    ['one time', { p_recurrence: 'once', p_once_date: addDays(today, 4) }, { kind: 'once', date: addDays(today, 4) }],
  ])('the database generates the same dates as the shared schedule rules: %s', async (_name, args, schedule) => {
    const res = await createTask(A, args);
    expect(res.error).toBeNull();
    const occ = await A.client.from('occurrences').select('local_date').eq('task_id', res.data.task_id).order('local_date');
    expect(occ.data!.map((o) => o.local_date)).toEqual(datesBetween(schedule, today, addDays(today, 14)));
  });

  it('monthly clamping matches the shared rules across a leap year', () => {
    const fromDb = sql(
      "select string_agg(d::date::text, ',' order by d) from generate_series('2028-01-01'::date, '2028-12-31'::date, interval '1 day') d where extract(day from d)::int = least(31, extract(day from (date_trunc('month', d) + interval '1 month - 1 day'))::int)",
    );
    expect(fromDb.split(',')).toEqual(datesBetween({ kind: 'monthly', monthDay: 31 }, '2028-01-01', '2028-12-31'));
    expect(fromDb).toContain('2028-02-29');
  });
});

// ---------------------------------------------------------------------------
describe('chores: photo completion, review and exceptions (M5)', () => {
  let plainTask: any;
  let reviewTask: any;
  let referenceId: string;

  beforeAll(async () => {
    referenceId = await uploadPhoto(A.client, A.workspaceId, 'chore_reference', null);
    plainTask = (await createTask(A, { p_title: 'Water the plants', p_reference_ids: [referenceId] })).data;
    reviewTask = (await createTask(A, { p_title: 'Clean the bathroom', p_review_required: true })).data;
  });

  it('the assigned helper sees the chore and its reference photo; other helpers do not', async () => {
    const mine = await occurrenceFor(A1.client, plainTask.task_id, today);
    expect(mine).toMatchObject({ status: 'pending', photo_required: true, review_required: false, title: 'Water the plants' });
    expect(await occurrenceFor(A2.client, plainTask.task_id, today)).toBeNull();
    expect((await A1.client.from('tasks').select('id')).data).toHaveLength(0); // definitions are the owner's

    const path = await objectPath(admin, referenceId);
    expect((await A1.client.storage.from(BUCKET).download(path)).error).toBeNull();
    expect((await A2.client.storage.from(BUCKET).download(path)).error).toBeTruthy();

    const inbox = await A1.client.from('notifications').select('kind').eq('kind', 'chore_assigned');
    expect(inbox.data!.length).toBeGreaterThan(0);
  });

  it('a required photo must exist before the chore can be completed', async () => {
    const occ = await occurrenceFor(A1.client, plainTask.task_id, today);
    await expectRefused(submit(A1, occ, []), 'photo_required', 422);
    expect((await occurrenceFor(A1.client, plainTask.task_id, today)).status).toBe('pending');
    expect((await admin.from('submissions').select('id').eq('occurrence_id', occ.id)).data).toHaveLength(0);
  });

  it('only the assigned person can submit', async () => {
    const occ = await occurrenceFor(A.client, plainTask.task_id, today);
    await expectRefused(submit(A2, occ, []), 'not_found', 404);
    await expectRefused(submit(A, occ, []), 'not_assigned', 403);
    await expectRefused(submit({ client: B.client, membershipId: B.membershipId }, occ, []), 'not_found', 404);
    await expectRefused(requestUpload(A2.client, A.workspaceId, 'chore_completion', occ.id), 'upload_not_allowed', 403);
  });

  it('photo submission completes a standard chore exactly once', async () => {
    const occ = await occurrenceFor(A1.client, plainTask.task_id, today);
    const photo = await uploadPhoto(A1.client, A.workspaceId, 'chore_completion', occ.id);
    const idem = key();

    const done = await submit(A1, occ, [photo], { p_idempotency_key: idem, p_note: 'Watered front and back.' });
    expect(done.error).toBeNull();
    expect(done.data).toMatchObject({ status: 'completed', replayed: false, row_version: occ.row_version + 1 });

    // Lost response, same request again: same submission, nothing duplicated.
    const replay = await submit(A1, occ, [photo], { p_idempotency_key: idem, p_note: 'Watered front and back.' });
    expect(replay.data).toMatchObject({ submission_id: done.data.submission_id, status: 'completed', replayed: true });
    expect((await admin.from('submissions').select('id').eq('occurrence_id', occ.id)).data).toHaveLength(1);

    const after = await occurrenceFor(A.client, plainTask.task_id, today);
    expect(after).toMatchObject({ status: 'completed', current_submission_id: done.data.submission_id });
    expect(after.completed_at).toBeTruthy();

    // Old version and already-completed work are refused.
    await expectRefused(submit(A1, occ, [photo]), 'stale_version', 409);
    await expectRefused(submit(A1, after, []), 'invalid_transition', 409);

    // The same photo cannot complete another chore.
    const tomorrow = await occurrenceFor(A1.client, plainTask.task_id, addDays(today, 1));
    await expectRefused(submit(A1, tomorrow, [photo]), 'photo_not_ready', 422);

    const note = await A.client.from('notifications').select('kind, summary').eq('source_id', occ.id).eq('kind', 'chore_completed');
    expect(note.data).toHaveLength(1);
    expect(note.data![0].summary).toBe('A chore was completed');
  });

  it('completion photos are visible to the owner and the author only', async () => {
    const occ = await occurrenceFor(A.client, plainTask.task_id, today);
    const link = await A.client.from('submission_attachments').select('attachment_id').eq('submission_id', occ.current_submission_id);
    const path = await objectPath(admin, link.data![0].attachment_id);
    expect((await A.client.storage.from(BUCKET).download(path)).error).toBeNull();
    expect((await A1.client.storage.from(BUCKET).download(path)).error).toBeNull();
    expect((await A.client.storage.from(BUCKET).createSignedUrl(path, 300)).error).toBeNull();
    for (const client of [A2.client, B.client, B1.client]) {
      expect((await client.storage.from(BUCKET).download(path)).error).toBeTruthy();
    }
    expect((await A2.client.from('submissions').select('id')).data).toHaveLength(0);
  });

  it('review-enabled chores wait as Needs Review and are not counted completed', async () => {
    const occ = await occurrenceFor(A1.client, reviewTask.task_id, today);
    expect(occ.review_required).toBe(true);
    const photo = await uploadPhoto(A1.client, A.workspaceId, 'chore_completion', occ.id);
    const sent = await submit(A1, occ, [photo]);
    expect(sent.data.status).toBe('needs_review');

    const waiting = await occurrenceFor(A.client, reviewTask.task_id, today);
    expect(waiting).toMatchObject({ status: 'needs_review', completed_at: null });

    // The helper cannot decide their own review.
    await expectRefused(
      A1.client.rpc('review_occurrence', { p_occurrence: occ.id, p_submission: sent.data.submission_id, p_expected_version: waiting.row_version, p_decision: 'approve' }),
      'owner_only', 403,
    );
    const note = await A.client.from('notifications').select('summary').eq('source_id', occ.id).eq('kind', 'chore_needs_review');
    expect(note.data![0].summary).toBe('A chore is waiting for your review');
  });

  it('the owner reviews the exact current submission; redo keeps every earlier attempt', async () => {
    const waiting = await occurrenceFor(A.client, reviewTask.task_id, today);
    const review = (args: Record<string, unknown>) =>
      A.client.rpc('review_occurrence', { p_occurrence: waiting.id, p_submission: waiting.current_submission_id, p_expected_version: waiting.row_version, ...args });

    await expectRefused(review({ p_decision: 'approve', p_expected_version: waiting.row_version - 1 }), 'stale_version', 409);
    await expectRefused(review({ p_decision: 'approve', p_submission: key() }), 'not_current_submission', 409);
    await expectRefused(review({ p_decision: 'redo' }), 'reason_required', 400);

    const redo = await review({ p_decision: 'redo', p_comment: 'The sink is still wet. Wipe it dry.' });
    expect(redo.data.status).toBe('redo_requested');
    const reopened = await occurrenceFor(A1.client, reviewTask.task_id, today);
    expect(reopened).toMatchObject({ status: 'redo_requested', redo_reason: 'The sink is still wet. Wipe it dry.' });

    // The old review cannot be replayed against the new state.
    await expectRefused(review({ p_decision: 'approve' }), 'stale_version', 409);

    const photo = await uploadPhoto(A1.client, A.workspaceId, 'chore_completion', reopened.id);
    const second = await submit(A1, reopened, [photo]);
    expect(second.data.status).toBe('needs_review');

    const again = await occurrenceFor(A.client, reviewTask.task_id, today);
    // Approving the first (superseded) submission is refused.
    await expectRefused(
      A.client.rpc('review_occurrence', { p_occurrence: again.id, p_submission: waiting.current_submission_id, p_expected_version: again.row_version, p_decision: 'approve' }),
      'not_current_submission', 409,
    );
    const approve = await A.client.rpc('review_occurrence', { p_occurrence: again.id, p_submission: again.current_submission_id, p_expected_version: again.row_version, p_decision: 'approve' });
    expect(approve.data.status).toBe('completed');

    const history = await A.client.from('submissions').select('id, submitted_at').eq('occurrence_id', again.id).order('submitted_at');
    expect(history.data).toHaveLength(2);
    const reviews = await A.client.from('task_reviews').select('decision').eq('occurrence_id', again.id).order('decided_at');
    expect(reviews.data!.map((r) => r.decision)).toEqual(['redo', 'approve']);
    expect((await A1.client.from('task_reviews').select('decision').eq('occurrence_id', again.id)).data).toHaveLength(2);
  });

  it('submission history cannot be edited or deleted, even with the service credential', async () => {
    const one = await admin.from('submissions').select('id').limit(1).single();
    expect((await admin.from('submissions').update({ note: 'rewritten' }).eq('id', one.data!.id)).error).toBeTruthy();
    expect((await admin.from('submissions').delete().eq('id', one.data!.id)).error).toBeTruthy();
    expect((await admin.from('audit_events').delete().gt('id', 0)).error).toBeTruthy();
  });

  it('problems block a chore until the owner resolves, skips or reassigns it', async () => {
    const date = addDays(today, 1);
    let occ = await occurrenceFor(A1.client, plainTask.task_id, date);
    const idem = key();
    const report = (extra: Record<string, unknown> = {}) =>
      A1.client.rpc('report_issue', { p_occurrence: occ.id, p_expected_version: occ.row_version, p_reason: 'The hose is broken.', p_idempotency_key: idem, ...extra });

    const blocked = await report();
    expect(blocked.data).toMatchObject({ status: 'blocked', replayed: false });
    expect((await report()).data).toMatchObject({ issue_id: blocked.data.issue_id, replayed: true });
    expect((await admin.from('issues').select('id').eq('occurrence_id', occ.id)).data).toHaveLength(1);
    expect((await A.client.from('notifications').select('id').eq('kind', 'chore_blocked').eq('source_id', occ.id)).data).toHaveLength(1);

    const action = async (p_action: string, extra: Record<string, unknown> = {}) => {
      const current = await occurrenceFor(A.client, plainTask.task_id, date);
      return A.client.rpc('occurrence_action', { p_occurrence: current.id, p_expected_version: current.row_version, p_action, ...extra });
    };
    await expectRefused(
      A1.client.rpc('occurrence_action', { p_occurrence: occ.id, p_expected_version: occ.row_version + 1, p_action: 'skip', p_reason: 'x' }),
      'owner_only', 403,
    );

    expect((await action('resolve', { p_reason: 'Use the watering can.' })).data.status).toBe('pending');
    expect((await admin.from('issues').select('resolved_at').eq('occurrence_id', occ.id).single()).data!.resolved_at).toBeTruthy();

    await expectRefused(action('skip'), 'reason_required', 400);
    expect((await action('skip', { p_reason: 'Raining all day.' })).data.status).toBe('skipped');
    await expectRefused(action('skip', { p_reason: 'again' }), 'invalid_transition', 409);
    expect((await action('restore', { p_reason: 'Rain stopped.' })).data.status).toBe('pending');

    // Reassign: the previous helper loses the chore, the new one gains it.
    await expectRefused(action('reassign', { p_reason: 'Day off', p_new_assignee: B1.membershipId }), 'assignee_not_available', 422);
    await expectRefused(action('reassign', { p_reason: 'Day off', p_new_assignee: A1.membershipId }), 'same_assignee', 409);
    expect((await action('reassign', { p_reason: 'Day off', p_new_assignee: A2.membershipId })).data.assignee_membership_id).toBe(A2.membershipId);
    expect(await occurrenceFor(A1.client, plainTask.task_id, date)).toBeNull();
    occ = await occurrenceFor(A2.client, plainTask.task_id, date);
    expect(occ.status).toBe('pending');
    // The new assignee does not inherit the previous helper's problem report.
    expect((await A2.client.from('issues').select('id')).data).toHaveLength(0);
    expect((await A1.client.from('issues').select('id')).data).toHaveLength(1);
  });

  it('schedule edits apply from a future date and never rewrite history', async () => {
    const task = await A.client.from('tasks').select('*').eq('id', plainTask.task_id).single();
    const edit = (extra: Record<string, unknown> = {}) =>
      A.client.rpc('update_task', {
        p_task: plainTask.task_id, p_expected_version: task.data!.row_version, p_title: 'Water the plants (front only)',
        p_instructions: 'Front garden only.', p_assignee: A2.membershipId, p_recurrence: 'weekly', p_weekdays: [1, 4],
        p_due_time: '06:15', ...extra,
      });

    await expectRefused(edit({ p_expected_version: 99 }), 'stale_version', 409);
    await expectRefused(edit({ p_effective_from: addDays(today, -1) }), 'date_in_past', 400);

    const res = await edit();
    expect(res.error).toBeNull();
    expect(res.data.effective_from).toBe(addDays(today, 1));

    // Today's completed chore keeps its original snapshot.
    const done = await occurrenceFor(A.client, plainTask.task_id, today);
    expect(done).toMatchObject({ status: 'completed', title: 'Water the plants', due_local_time: '23:30:00' });

    const future = await A.client.from('occurrences').select('local_date, status, skip_reason, title, due_local_time, assignee_membership_id')
      .eq('task_id', plainTask.task_id).gt('local_date', today).order('local_date');
    const expected = datesBetween({ kind: 'weekly', weekdays: [1, 4] }, addDays(today, 1), addDays(today, 14));
    const live = future.data!.filter((o) => o.status !== 'skipped');
    expect(live.map((o) => o.local_date)).toEqual(expected);
    expect(live.every((o) => o.title === 'Water the plants (front only)' && o.due_local_time === '06:15:00' && o.assignee_membership_id === A2.membershipId)).toBe(true);
    const skipped = future.data!.filter((o) => o.status === 'skipped');
    expect(skipped.every((o) => o.skip_reason === 'schedule_changed')).toBe(true);
    expect(live.length + skipped.length).toBe(14);

    // Versions are kept, not overwritten.
    const versions = await A.client.from('schedule_versions').select('version_no, effective_from, effective_to').eq('task_id', plainTask.task_id).order('version_no');
    expect(versions.data).toHaveLength(2);
    expect(versions.data![0].effective_to).toBe(today);
  });

  it('archiving stops future work and keeps history', async () => {
    const task = await A.client.from('tasks').select('row_version').eq('id', reviewTask.task_id).single();
    const res = await A.client.rpc('archive_task', { p_task: reviewTask.task_id, p_expected_version: task.data!.row_version });
    expect(res.data.archived).toBe(true);
    expect(res.data.occurrences_cancelled).toBe(14);
    const done = await occurrenceFor(A.client, reviewTask.task_id, today);
    expect(done.status).toBe('completed');
    expect(sql('select app.extend_occurrences()')).toBe('0');
    await expectRefused(
      A.client.rpc('update_task', { p_task: reviewTask.task_id, p_expected_version: res.data.row_version, p_title: 'x', p_instructions: '', p_assignee: A1.membershipId, p_recurrence: 'daily', p_due_time: '08:00' }),
      'task_archived', 409,
    );
  });
});

// ---------------------------------------------------------------------------
describe('owner Home counters share one definition with the Chores list (M3)', () => {
  it('today’s progress equals the drill-down, and Needs Review is not completed', async () => {
    const pending = (await createTask(A, { p_title: 'Fold the laundry', p_review_required: true })).data;
    const occ = await occurrenceFor(A1.client, pending.task_id, today);
    const photo = await uploadPhoto(A1.client, A.workspaceId, 'chore_completion', occ.id);
    await submit(A1, occ, [photo]);

    const summary = await call(A.client, 'home_summary', { p_workspace: A.workspaceId });
    const list = await A.client.from('occurrences').select('status, local_date, due_at').eq('workspace_id', A.workspaceId);
    const rows = list.data as any[];

    expect(summary.today).toBe(today);
    expect(summary.chores_due_today).toBe(rows.filter((o) => isDueToday(o, today)).length);
    expect(summary.chores_completed_today).toBe(rows.filter((o) => isCompletedToday(o, today)).length);
    expect(summary.chores_needs_review).toBe(rows.filter((o) => o.status === 'needs_review').length);
    expect(summary.chores_needs_review).toBeGreaterThanOrEqual(1);
    expect(summary.chores_completed_today).toBeLessThan(summary.chores_due_today);
    expect(summary.unread_notifications).toBeGreaterThan(0);

    await expectRefused(A1.client.rpc('home_summary', { p_workspace: A.workspaceId }), 'owner_only', 403);
  });

  it('marking notifications read affects only the caller’s inbox', async () => {
    const before = await A1.client.from('notifications').select('id').is('read_at', null);
    await call(A.client, 'mark_notifications_read', { p_workspace: A.workspaceId });
    expect((await call(A.client, 'home_summary', { p_workspace: A.workspaceId })).unread_notifications).toBe(0);
    const after = await A1.client.from('notifications').select('id').is('read_at', null);
    expect(after.data).toHaveLength(before.data!.length);
  });
});

// ---------------------------------------------------------------------------
describe('removing a helper', () => {
  it('denies new reads, writes and photos; keeps history; QR cannot restore access', async () => {
    const task = (await createTask(A, { p_title: 'Sweep the garage', p_assignee: S1.membershipId })).data;
    const occ = await occurrenceFor(S1.client, task.task_id, today);
    const photo = await uploadPhoto(S1.client, A.workspaceId, 'chore_completion', occ.id);
    const path = await objectPath(admin, photo);
    expect((await S1.client.storage.from(BUCKET).download(path)).error).toBeNull();

    await expectRefused(A1.client.rpc('set_member_status', { p_membership: S1.membershipId, p_active: false }), 'not_found', 404);
    await expectRefused(B.client.rpc('set_member_status', { p_membership: S1.membershipId, p_active: false }), 'not_found', 404);
    const removed = await call(A.client, 'set_member_status', { p_membership: S1.membershipId, p_active: false });
    expect(removed).toMatchObject({ active: false });
    expect(removed.unresolved_assignments).toBeGreaterThan(0); // reported to the owner, never auto-reassigned

    expect((await S1.client.from('occurrences').select('id')).data).toHaveLength(0);
    expect((await S1.client.from('workspaces').select('id')).data).toHaveLength(0);
    expect((await S1.client.from('notifications').select('id')).data).toHaveLength(0);
    expect((await S1.client.storage.from(BUCKET).download(path)).error).toBeTruthy();
    await expectRefused(submit(S1, occ, [photo]), 'not_found', 404);
    await expectRefused(requestUpload(S1.client, A.workspaceId, 'chore_completion', occ.id), 'not_found', 404);

    const invite = await call(A.client, 'create_invitation', { p_workspace: A.workspaceId });
    expect(await call(S1.client, 'accept_invitation', { p_token: invite.token, p_display_name: 'x' })).toEqual({ ok: false, reason: 'inactive_member' });
    await call(A.client, 'revoke_invitation', { p_invitation: invite.invitation_id });

    // The owner still sees the person and their open work.
    const members = await call<any[]>(A.client, 'list_members', { p_workspace: A.workspaceId });
    expect(members.find((m) => m.membership_id === S1.membershipId).status).toBe('inactive');
    expect((await occurrenceFor(A.client, task.task_id, today)).assignee_membership_id).toBe(S1.membershipId);
    await expectRefused(createTask(A, { p_assignee: S1.membershipId }), 'assignee_not_available', 422);
  });

  it('the last owner cannot be removed, and the owner can restore a helper', async () => {
    await expectRefused(A.client.rpc('set_member_status', { p_membership: A.membershipId, p_active: false }), 'final_owner', 409);
    const restored = await call(A.client, 'set_member_status', { p_membership: S1.membershipId, p_active: true });
    expect(restored.active).toBe(true);
    expect((await S1.client.from('occurrences').select('id')).data!.length).toBeGreaterThan(0);
  });
});
