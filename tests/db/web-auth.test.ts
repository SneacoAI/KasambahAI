import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { aroundEach, beforeAll, beforeEach, describe, expect, inject, it } from 'vitest';

import {
  adminClient, anonClient, call, clearInvitationRates, clientForSession, createHousehold, edge, emailSession,
  expectRefused, finalize, joinHousehold, key, manilaToday, objectPath, PNG_BYTES, previewInvitation, reconnectHelper,
  redeemInvitation, requestUpload, setHelperAccess, sql, uploadPhoto, userId,
} from './helpers';

const createArgs = { p_household_name: 'Email Test Home', p_display_name: 'Email Test Owner' };
const redirectTo = 'http://localhost:8081/auth/confirm';
const testWebOrigin = process.env.KASAMBAHAI_TEST_WEB_ORIGIN;
const mailpit = 'http://127.0.0.1:54324/api/v1';
const testEmail = () => `${key()}@web-auth.kasambahai.local`;
const nullPreview = { kind: null, household_name: null, expires_at: null };
const helperAccountCount = () =>
  Number(sql("select count(*) from auth.users where raw_app_meta_data->>'actor_type' = 'helper_qr'"));

type MailSummary = { ID: string; To: { Address: string }[] };
async function mailFor(email: string, exclude: string[] = []) {
  for (let attempt = 0; attempt < 30; attempt++) {
    const response = await fetch(`${mailpit}/messages`);
    if (!response.ok) throw new Error('Could not list local Mailpit messages');
    const data = await response.json() as { messages: MailSummary[] };
    const mail = data.messages.find((m) => !exclude.includes(m.ID) && m.To.some((to) => to.Address === email));
    if (mail) {
      const message = await fetch(`${mailpit}/message/${mail.ID}`);
      if (!message.ok) throw new Error('Could not read local Mailpit message');
      const { HTML } = await message.json() as { HTML: string };
      const href = HTML.match(/href="([^"]+token_hash=[^"]+)"/)?.[1].replaceAll('&amp;', '&');
      const code = HTML.match(/<strong>([0-9]{6})<\/strong>/)?.[1];
      if (!href || !code) throw new Error('Expected a custom auth link and six-digit code');
      const url = new URL(href);
      const token_hash = url.searchParams.get('token_hash');
      const type = url.searchParams.get('type');
      if (!token_hash || (type !== 'email' && type !== 'signup' && type !== 'email_change')) {
        throw new Error('Mailpit auth link is missing the expected token or type');
      }
      const heading = HTML.match(/<h1>([^<]+)<\/h1>/)?.[1];
      return { id: mail.ID, url, token_hash, type, code, heading };
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw new Error('Local Mailpit did not receive an auth message');
}

it.skipIf(testWebOrigin === undefined)('serves the local KasambahAI confirmation page', async () => {
  const origin = URL.parse(testWebOrigin ?? '');
  if (origin?.protocol !== 'http:' || origin.hostname !== '127.0.0.1' || !origin.port || origin.origin !== testWebOrigin) {
    throw new Error('Set KASAMBAHAI_TEST_WEB_ORIGIN to a loopback origin such as http://127.0.0.1:8082');
  }

  const page = await fetch(new URL('/auth/confirm', origin), {
    credentials: 'omit',
    redirect: 'manual',
    signal: AbortSignal.timeout(2000),
  });
  expect(page.status).toBe(200);
  expect(page.headers.get('content-type')).toContain('text/html');
  const html = await page.text();
  expect(html).toContain('<title>KasambahAI</title>');
  expect(html).toContain('id="expo-reset"');
});

describe('owner email through local Auth and Mailpit', () => {
  beforeAll(async () => {
    // Isolate the test messages from a previous authorized local test run.
    const response = await fetch(`${mailpit}/messages`, { method: 'DELETE' });
    expect(response.ok).toBe(true);
  });

  it('confirms a new owner once, then signs in the same owner from a fresh browser client', async () => {
    const email = testEmail();
    const first = anonClient();
    expect((await first.auth.signInWithOtp({ email, options: { emailRedirectTo: redirectTo } })).error).toBeNull();
    const initial = await mailFor(email);
    expect(initial.url.origin + initial.url.pathname).toBe(redirectTo);
    expect(initial.heading).toBe('Confirm your KasambahAI email');
    expect((await first.auth.getSession()).data.session).toBeNull();

    const callback = anonClient();
    const verified = await callback.auth.verifyOtp({ token_hash: initial.token_hash, type: initial.type });
    expect(verified.error?.code ?? null).toBeNull();
    const created = await call(callback, 'create_workspace', createArgs);
    expect(created.created).toBe(true);
    expect((await anonClient().auth.verifyOtp({ token_hash: initial.token_hash, type: initial.type })).error).toBeTruthy();
    expect((await callback.auth.signOut()).error).toBeNull();
    expect((await callback.auth.getSession()).data.session).toBeNull();

    const returning = anonClient();
    await new Promise((resolve) => setTimeout(resolve, 1100));
    expect((await returning.auth.signInWithOtp({ email, options: { emailRedirectTo: redirectTo } })).error).toBeNull();
    const link = await mailFor(email, [initial.id]);
    expect(link.type).toBe('email');
    expect(link.heading).toBe('Sign in to KasambahAI');
    expect((await returning.auth.verifyOtp({ token_hash: link.token_hash, type: 'email' })).error?.code ?? null).toBeNull();
    expect(await call(returning, 'create_workspace', createArgs)).toMatchObject({
      workspace_id: created.workspace_id, membership_id: created.membership_id, created: false,
    });
  });

  it('handles invalid codes, the six-digit fallback, and expired links', async () => {
    const email = testEmail();
    const client = anonClient();
    expect((await client.auth.signInWithOtp({ email, options: { emailRedirectTo: redirectTo } })).error).toBeNull();
    const message = await mailFor(email);
    const wrong = message.code === '000000' ? '111111' : '000000';
    expect((await client.auth.verifyOtp({ email, token: wrong, type: 'email' })).data.session).toBeNull();
    expect((await client.auth.verifyOtp({ email, token: message.code, type: 'email' })).error?.code ?? null).toBeNull();

    const expiredEmail = testEmail();
    expect((await client.auth.signInWithOtp({ email: expiredEmail, options: { emailRedirectTo: redirectTo } })).error).toBeNull();
    const expired = await mailFor(expiredEmail);
    sql(`update auth.users set confirmation_sent_at = now() - interval '16 minutes' where email = '${expiredEmail}'`);
    const result = await anonClient().auth.verifyOtp({ token_hash: expired.token_hash, type: expired.type });
    expect(result.error).toBeTruthy();
    expect(result.data.session).toBeNull();
  });

  it('changes an owner email only after both confirmations and preserves the workspace', async () => {
    const email = testEmail();
    const owner = await emailSession(email);
    const uid = await userId(owner);
    const home = await call(owner, 'create_workspace', createArgs);
    const newEmail = testEmail();
    expect((await owner.auth.updateUser({ email: newEmail }, { emailRedirectTo: redirectTo })).error).toBeNull();
    const [oldSide, newSide] = await Promise.all([mailFor(email), mailFor(newEmail)]);
    const databaseEmail = async () => (await adminClient().auth.admin.getUserById(uid)).data.user?.email;

    expect(oldSide.type).toBe('email_change');
    const oldResult = await anonClient().auth.verifyOtp({ token_hash: oldSide.token_hash, type: 'email_change' });
    expect(oldResult.error?.code ?? null).toBeNull();
    expect(await databaseEmail()).toBe(email);
    expect(newSide.type).toBe('email_change');
    const callback = anonClient();
    const newResult = await callback.auth.verifyOtp({ token_hash: newSide.token_hash, type: 'email_change' });
    expect(newResult.error?.code ?? null).toBeNull();
    expect(await databaseEmail()).toBe(newEmail);
    expect((await owner.from('workspaces').select('id').eq('id', home.workspace_id)).data).toEqual([{ id: home.workspace_id }]);
  });
});

describe('web-auth authorization and QR endpoints', () => {
  let home: Awaited<ReturnType<typeof createHousehold>>;
  let other: Awaited<ReturnType<typeof createHousehold>>;
  const admin = adminClient();
  const newJoin = () => call(home.client, 'create_invitation', { p_workspace: home.workspaceId });

  beforeAll(async () => {
    const client = await emailSession(testEmail());
    const workspace = await call(client, 'create_workspace', createArgs);
    home = { client, workspaceId: workspace.workspace_id, membershipId: workspace.membership_id };
    const otherClient = await emailSession(testEmail());
    const otherWorkspace = await call(otherClient, 'create_workspace', createArgs);
    other = { client: otherClient, workspaceId: otherWorkspace.workspace_id, membershipId: otherWorkspace.membership_id };
  });
  beforeEach(clearInvitationRates);
  aroundEach(async (runTest) => {
    try {
      await runTest();
    } finally {
      // These tests share a dedicated household but never share an open invitation.
      const { data, error } = await admin.from('invitations').select('id')
        .eq('workspace_id', home.workspaceId).is('redeemed_at', null).is('revoked_at', null)
        .gt('expires_at', new Date().toISOString());
      if (error) throw new Error(`Could not check open QR fixtures: ${error.code}`);
      const results = await Promise.allSettled(data.map(({ id }) =>
        call(home.client, 'revoke_invitation', { p_invitation: id }),
      ));
      const failures = results.flatMap((result) => result.status === 'rejected' ? [result.reason] : []);
      if (failures.length) throw new AggregateError(failures, 'Could not revoke open QR fixtures');
    }
  });

  it('exposes no public database surface to anon and rejects anonymous Auth signup', async () => {
    expect(sql("select count(*) from pg_proc f join pg_namespace n on n.oid = f.pronamespace where n.nspname = 'public' and has_function_privilege('anon', f.oid, 'EXECUTE')")).toBe('0');
    expect(sql("select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind in ('r','p','v','m') and has_any_column_privilege('anon', c.oid, 'SELECT')")).toBe('0');
    const anon = anonClient();
    expect((await anon.from('workspaces').select('id')).data ?? []).toEqual([]);
    expect((await anon.auth.signInAnonymously()).error).toBeTruthy();
  });

  it('rejects unconfirmed email and synthetic email identities as household owners', async () => {
    const unverified = await emailSession(testEmail());
    const unverifiedId = await userId(unverified);
    sql(`update auth.users set email_confirmed_at = null where id = '${unverifiedId}'`);
    await expectRefused(unverified.rpc('create_workspace', createArgs), 'email_not_verified', 403);
    await expectRefused(unverified.rpc('get_my_profile'), 'email_not_verified', 403);

    const internalEmail = `reserved-${key()}@internal.kasambahai.invalid`;
    const signup = await anonClient().auth.signUp({ email: internalEmail, password: `${key()}!aA` });
    expect(signup.data.session).toBeNull();
    const synthetic = await emailSession(internalEmail);
    await expectRefused(synthetic.rpc('get_my_profile'), 'email_not_verified', 403);
    await expectRefused(synthetic.rpc('create_workspace', createArgs), 'email_not_verified', 403);

    const unattached = await emailSession(`helper-${key()}@internal.kasambahai.invalid`, 'helper_qr');
    await expectRefused(unattached.rpc('get_my_profile'), 'email_not_verified', 403);
    await expectRefused(unattached.rpc('create_workspace', createArgs), 'owner_account_required', 403);
    expect((await unattached.from('memberships').select('id')).data).toEqual([]);
  });

  it('rejects legacy and internal RPCs from an authenticated client', async () => {
    const owner = home.client;
    const token = 'a'.repeat(64);
    expect(sql("select count(*) from pg_proc f join pg_namespace n on n.oid = f.pronamespace where n.nspname = 'public' and f.proname ~ '^internal_' and has_function_privilege('authenticated', f.oid, 'EXECUTE')")).toBe('0');
    for (const response of [
      await owner.rpc('preview_invitation', { p_token: token }),
      await owner.rpc('accept_invitation', { p_token: token, p_display_name: 'Test' }),
      await owner.rpc('internal_preview_invitation', { p_token: token }),
      await owner.rpc('internal_claim_join_invitation', { p_token: token }),
    ]) expect(response.error?.code).toBe('42501');
  });

  it('returns only valid QR metadata and rejects disallowed browser origins', async () => {
    const invite = await newJoin();
    const preview = await previewInvitation(invite.token.toUpperCase(), 'http://localhost:8081');
    expect(preview).toMatchObject({ status: 200, body: {
      status: 'valid', kind: 'join', household_name: createArgs.p_household_name, expires_at: invite.expires_at,
    } });
    expect(Object.keys(preview.body).sort()).toEqual(['expires_at', 'household_name', 'kind', 'status']);
    expect(preview.headers.get('cache-control')).toBe('no-store');
    expect(preview.headers.get('pragma')).toBe('no-cache');
    // Local Kong supplies its own CORS headers. Check the Edge Function's refusal on POST.
    const untrustedOrigin = 'https://untrusted.invalid';
    const originRefusal = { status: 403, body: { code: 'invalid_request' } };
    const deniedPreview = await previewInvitation(invite.token, untrustedOrigin);
    expect({ status: deniedPreview.status, body: deniedPreview.body }).toEqual(originRefusal);
    const deniedRedemption = await edge('redeem-invitation', {
      token: invite.token, display_name: 'QR Origin Fixture',
    }, undefined, untrustedOrigin);
    expect({ status: deniedRedemption.status, body: deniedRedemption.body }).toEqual(originRefusal);
    const endpoint = `${inject('supabaseUrl')}/functions/v1/preview-invitation`;
    expect((await fetch(`${endpoint}?token=${'0'.repeat(64)}`, { headers: { apikey: inject('anonKey') } })).status).toBe(405);
    expect((await fetch(endpoint, { method: 'POST', headers: { apikey: inject('anonKey') }, body: '{' })).status).toBe(400);

    for (const missing of ['bogus', 'b'.repeat(64), null]) {
      expect((await previewInvitation(missing)).body).toEqual({ status: 'not_found', ...nullPreview });
    }
    const old = await newJoin();
    expect((await admin.from('invitations').update({ expires_at: '2000-01-01T00:00:00Z' }).eq('id', old.invitation_id)).error).toBeNull();
    expect((await previewInvitation(old.token)).body).toEqual({ status: 'expired', ...nullPreview });
    await call(home.client, 'revoke_invitation', { p_invitation: invite.invitation_id });
    expect((await previewInvitation(invite.token)).body).toEqual({ status: 'revoked', ...nullPreview });
  });

  it('validates join fields before consumption and scopes optional contact details', async () => {
    const invite = await newJoin();
    for (const [profile, code] of [
      [{ display_name: '   ' }, 'invalid_display_name'],
      [{ display_name: 'QR Helper', job_label: 'a'.repeat(61) }, 'invalid_job_label'],
      [{ display_name: 'QR Helper', contact_phone: '09170000000' }, 'invalid_contact_phone'],
    ] as const) {
      expect(await redeemInvitation(invite.token, profile)).toMatchObject({ status: 400, body: { code } });
    }
    expect((await previewInvitation(invite.token)).body.status).toBe('valid');
    const joined = await redeemInvitation(invite.token, { display_name: ' QR   Helper ', job_label: '  Daily   help  ', contact_phone: '+639170000001' });
    expect(joined.status).toBe(200);
    expect(Object.keys(joined.body.session).sort()).toEqual(['access_token', 'expires_at', 'refresh_token']);
    expect(joined.headers.get('cache-control')).toBe('no-store');
    const helper = await clientForSession(joined.body.session);
    const uid = await userId(helper);
    const contact = '+639170000001';
    const noPhone = await joinHousehold(home.client, home.workspaceId, 'helperA2');
    expect(await call(noPhone.client, 'get_my_profile')).toMatchObject({ contact_phone: null });
    await call(home.client, 'update_profile', { p_display_name: 'Owner Name', p_contact_phone: '+639170000002' });
    expect(await call(helper, 'get_my_profile')).toEqual({ user_id: uid, display_name: 'QR Helper', job_label: 'Daily help', contact_phone: contact });
    expect((await helper.from('profiles').select('contact_phone')).error?.code).toBe('42501');
    expect((await home.client.from('profiles').select('contact_phone')).error?.code).toBe('42501');
    const visible = await call<any[]>(helper, 'list_members', { p_workspace: home.workspaceId });
    expect(visible).toHaveLength(2);
    expect(visible.find((m) => m.role === 'owner').phone).toBeNull();
    expect(visible.find((m) => m.user_id === uid).phone).toBe(contact);
    expect(visible.every((m) => !('email' in m))).toBe(true);
    const ownerList = await call<any[]>(home.client, 'list_members', { p_workspace: home.workspaceId });
    expect(ownerList.find((m) => m.user_id === uid).phone).toBe(contact);
    expect(ownerList.every((m) => !('email' in m))).toBe(true);

    await expectRefused(helper.rpc('create_workspace', createArgs), 'owner_account_required', 403);
    await expectRefused(helper.rpc('create_invitation', { p_workspace: home.workspaceId }), 'owner_only', 403);
    await expectRefused(helper.rpc('create_rebind_invitation', { p_membership: joined.body.membership_id }), 'owner_only', 403);
    expect((await helper.auth.updateUser({ data: { actor_type: 'owner_email', role: 'owner' } })).error).toBeNull();
    await expectRefused(helper.rpc('create_workspace', createArgs), 'owner_account_required', 403);
    await expectRefused(helper.rpc('home_summary', { p_workspace: home.workspaceId }), 'owner_only', 403);
    expect((await helper.from('workspaces').select('id').eq('id', other.workspaceId)).data).toEqual([]);
    expect((await helper.from('expenses').select('id')).data).toEqual([]);

    const task = await call(home.client, 'create_task', {
      p_workspace: home.workspaceId, p_title: 'Sweep the patio', p_assignee: joined.body.membership_id,
      p_instructions: '', p_recurrence: 'once', p_due_time: '23:00', p_once_date: manilaToday(),
      p_photo_required: false, p_idempotency_key: key(),
    });
    const occurrence = await helper.from('occurrences').select('id, row_version').eq('task_id', task.task_id).single();
    expect(occurrence.error).toBeNull();
    expect((await noPhone.client.from('occurrences').select('id').eq('task_id', task.task_id)).data).toEqual([]);
    const submit = (client: typeof helper) => client.rpc('submit_occurrence', {
      p_occurrence: occurrence.data!.id, p_expected_version: occurrence.data!.row_version, p_attachment_ids: [], p_idempotency_key: key(),
    });
    await expectRefused(submit(noPhone.client), 'not_found', 404);
    expect((await submit(helper)).error).toBeNull();

    const nextEmail = testEmail();
    expect((await helper.auth.updateUser({ email: nextEmail }, { emailRedirectTo: redirectTo })).error).toBeNull();
    const mail = await mailFor(nextEmail);
    expect((await anonClient().auth.verifyOtp({ token_hash: mail.token_hash, type: 'email_change' })).error?.code ?? null).toBeNull();
    expect((await admin.auth.admin.getUserById(uid)).data.user?.email).toMatch(/@internal\.kasambahai\.invalid$/);
  });

  it('allows one join claimant and creates exactly one Auth user and membership', async () => {
    const before = helperAccountCount();
    const invite = await newJoin();
    const attempts = await Promise.all([
      redeemInvitation(invite.token, { display_name: 'Racing helper A' }),
      redeemInvitation(invite.token, { display_name: 'Racing helper B' }),
    ]);
    const successful = attempts.filter(({ body }) => body.ok);
    expect(successful).toHaveLength(1);
    expect(attempts.find(({ body }) => !body.ok)).toMatchObject({ status: 200, body: { ok: false, reason: 'used' } });
    const members = await admin.from('memberships').select('id, user_id').eq('joined_via_invitation', invite.invitation_id);
    expect(members.error).toBeNull();
    expect(members.data).toHaveLength(1);
    expect(members.data![0].id).toBe(successful[0].body.membership_id);
    expect(helperAccountCount()).toBe(before + 1);
    expect((await previewInvitation(invite.token)).body).toEqual({ status: 'used', ...nullPreview });
  });

  it('keeps a second Auth session for an enrolled helper outside the household', async () => {
    const helper = await joinHousehold(home.client, home.workspaceId, 'helperC2');
    const { data } = await helper.client.auth.getUser();
    const link = await admin.auth.admin.generateLink({ type: 'magiclink', email: data.user!.email! });
    expect(link.error?.code ?? null).toBeNull();
    if (link.error) throw new Error('Could not mint the alternate Auth session');
    const otherSession = anonClient();
    expect((await otherSession.auth.verifyOtp({ token_hash: link.data.properties.hashed_token, type: 'email' })).error?.code ?? null).toBeNull();
    expect((await otherSession.from('memberships').select('id')).data).toEqual([]);
    await expectRefused(otherSession.rpc('get_my_profile'), 'not_found', 404);
    expect((await helper.client.from('memberships').select('id').eq('id', helper.membershipId)).data).toEqual([{ id: helper.membershipId }]);
  });

  it('releases only the matching reservation and refuses completion after owner revocation', async () => {
    const invite = await newJoin();
    const first = await call(admin, 'internal_claim_join_invitation', { p_token: invite.token });
    expect(first.ok).toBe(true);
    await call(admin, 'internal_release_join_claim', { p_invitation_id: invite.invitation_id, p_claim_nonce: key() });
    expect(await call(admin, 'internal_claim_join_invitation', { p_token: invite.token })).toEqual({ ok: false, reason: 'used' });
    sql(`update public.invitations set claiming_at = now() - interval '31 seconds' where id = '${invite.invitation_id}'`);
    const second = await call(admin, 'internal_claim_join_invitation', { p_token: invite.token });
    expect(second.ok).toBe(true);
    expect(second.claim_nonce).not.toBe(first.claim_nonce);
    await call(home.client, 'revoke_invitation', { p_invitation: invite.invitation_id });
    expect(await call(admin, 'internal_complete_join_invitation', {
      p_invitation_id: invite.invitation_id, p_claim_nonce: second.claim_nonce, p_user_id: key(),
      p_display_name: 'Test', p_job_label: null, p_contact_phone: null,
    })).toEqual({ ok: false, reason: 'revoked' });
    await call(admin, 'internal_release_join_claim', { p_invitation_id: invite.invitation_id, p_claim_nonce: second.claim_nonce });
    const released = await admin.from('invitations').select('claim_nonce, claiming_at').eq('id', invite.invitation_id).single();
    expect(released.data).toEqual({ claim_nonce: null, claiming_at: null });
  });

  it('cleans up Auth and releases the claim when the enrollment transaction fails', async () => {
    const invite = await newJoin();
    const before = helperAccountCount();
    sql("alter table public.profiles add constraint test_reject_qr_profile check (display_name <> 'Reject QR fixture') not valid");
    try {
      expect(await redeemInvitation(invite.token, { display_name: 'Reject QR fixture' })).toMatchObject({
        status: 503, body: { code: 'temporarily_unavailable' },
      });
      expect(helperAccountCount()).toBe(before);
      const member = await admin.from('memberships').select('id').eq('joined_via_invitation', invite.invitation_id);
      expect(member.data).toEqual([]);
      expect((await previewInvitation(invite.token)).body.status).toBe('valid');
    } finally {
      sql('alter table public.profiles drop constraint test_reject_qr_profile');
    }
    expect((await redeemInvitation(invite.token, { display_name: 'Recover QR fixture' })).body.ok).toBe(true);
    expect(helperAccountCount()).toBe(before + 1);
  });

  it('enforces preview, redeem, and combined open-invitation budgets', async () => {
    const before = helperAccountCount();
    for (let i = 0; i < 10; i++) expect((await previewInvitation(`invalid-${i}`)).status).toBe(200);
    expect(await previewInvitation('invalid')).toMatchObject({ status: 429, body: { code: 'too_many_attempts' } });
    for (let i = 0; i < 10; i++) expect((await redeemInvitation(key())).status).toBe(200);
    expect(await redeemInvitation(key())).toMatchObject({ status: 429, body: { code: 'too_many_attempts' } });
    clearInvitationRates();

    const invite = await newJoin();
    for (let i = 0; i < 5; i++) expect((await redeemInvitation(invite.token, { display_name: '' })).status).toBe(400);
    expect(await redeemInvitation(invite.token, { display_name: 'Valid' })).toMatchObject({
      status: 429, body: { code: 'too_many_attempts' },
    });
    for (let i = 0; i < 30; i++) expect((await previewInvitation(invite.token)).status).toBe(200);
    expect((await previewInvitation(invite.token)).status).toBe(429);
    expect(helperAccountCount()).toBe(before);
    await call(home.client, 'revoke_invitation', { p_invitation: invite.invitation_id });
    clearInvitationRates();

    const helper = await joinHousehold(home.client, home.workspaceId, 'spare1');
    const rebind = await call(home.client, 'create_rebind_invitation', { p_membership: helper.membershipId });
    for (let i = 0; i < 4; i++) await newJoin();
    await expectRefused(home.client.rpc('create_invitation', { p_workspace: home.workspaceId }), 'too_many_open_invitations', 429);
    await call(home.client, 'create_rebind_invitation', { p_membership: helper.membershipId });
    expect((await previewInvitation(rebind.token)).body).toEqual({ status: 'revoked', ...nullPreview });
  });

  it('reconnects the bound helper, preserves assignments, and invalidates the old JWT and refresh token', async () => {
    const before = helperAccountCount();
    const helper = await joinHousehold(home.client, home.workspaceId, 'helperB1');
    const uid = await userId(helper.client);
    const oldSession = (await helper.client.auth.getSession()).data.session!;
    const photo = await uploadPhoto(helper.client, home.workspaceId, 'profile_avatar', null);
    await expectRefused(other.client.rpc('create_rebind_invitation', { p_membership: helper.membershipId }), 'not_found', 404);
    await expectRefused(home.client.rpc('create_rebind_invitation', { p_membership: home.membershipId }), 'invalid_target', 400);
    const invite = await call(home.client, 'create_rebind_invitation', { p_membership: helper.membershipId });
    expect((await previewInvitation(invite.token)).body).toEqual({
      status: 'valid', kind: 'rebind', household_name: createArgs.p_household_name, expires_at: invite.expires_at,
    });
    const attempts = await Promise.all([redeemInvitation(invite.token), redeemInvitation(invite.token, { display_name: 'Ignored' })]);
    const wins = attempts.filter(({ body }) => body.ok);
    expect(wins).toHaveLength(1);
    expect(wins[0].body).toMatchObject({ kind: 'rebind', membership_id: helper.membershipId, workspace_id: home.workspaceId });
    expect(attempts.find(({ body }) => !body.ok)?.body).toEqual({ ok: false, reason: 'used' });
    const fresh = await clientForSession(wins[0].body.session);
    expect(await userId(fresh)).toBe(uid);
    expect(await call(fresh, 'get_my_profile')).toMatchObject({ display_name: 'Kuya Jun' });
    expect((await fresh.from('attachments').select('id').eq('id', photo)).data).toEqual([{ id: photo }]);
    expect((await helper.client.from('attachments').select('id').eq('id', photo)).data).toEqual([]);
    expect((await anonClient().auth.refreshSession({ refresh_token: oldSession.refresh_token })).error).toBeTruthy();
    expect((await redeemInvitation(invite.token)).body).toEqual({ ok: false, reason: 'used' });
    expect(helperAccountCount()).toBe(before + 1);
    expect((await home.client.from('audit_events').select('action').eq('action', 'member.reconnected').eq('object_id', helper.membershipId)).data).toHaveLength(1);
  });

  it('revokes access immediately, restores only with a fresh QR, and rejects expired uploads', async () => {
    const helper = await joinHousehold(home.client, home.workspaceId, 'helperC1');
    const uid = await userId(helper.client);
    const oldSession = (await helper.client.auth.getSession()).data.session!;
    const photo = await uploadPhoto(helper.client, home.workspaceId, 'profile_avatar', null);
    const path = await objectPath(admin, photo);
    const rebind = await call(home.client, 'create_rebind_invitation', { p_membership: helper.membershipId });
    expect(await edge('manage-helper-access', { membership_id: helper.membershipId, active: false }, other.client)).toMatchObject({
      status: 404, body: { code: 'not_found' },
    });
    await expectRefused(home.client.rpc('set_member_status', { p_membership: helper.membershipId, p_active: false }), 'owner_only', 403);
    expect(await setHelperAccess(home.client, helper.membershipId, false)).toMatchObject({
      active: false, sessions_revoked: true, reconnect_required: false,
    });
    expect((await previewInvitation(rebind.token)).body).toEqual({ status: 'revoked', ...nullPreview });
    expect((await redeemInvitation(rebind.token)).body).toEqual({ ok: false, reason: 'revoked' });
    await expectRefused(home.client.rpc('create_rebind_invitation', { p_membership: helper.membershipId }), 'helper_inactive', 409);
    for (const table of ['memberships', 'profiles', 'workspaces', 'attachments', 'occurrences', 'expenses', 'notifications']) {
      const read = await helper.client.from(table).select(table === 'profiles' ? 'user_id' : 'id');
      expect(read.error).toBeNull();
      expect(read.data).toEqual([]);
    }
    await expectRefused(helper.client.rpc('get_my_profile'), 'not_found', 404);
    expect((await helper.client.storage.from('household-media').createSignedUrl(path, 60)).error).toBeTruthy();
    const deniedFinalization = await finalize(helper.client, photo);
    // Auth can reject the invalidated token before the attachment visibility check.
    expect([
      { status: 401, body: { code: 'not_signed_in' } },
      { status: 404, body: { code: 'not_found' } },
    ]).toContainEqual({ status: deniedFinalization.status, body: deniedFinalization.body });
    expect((await anonClient().auth.getUser(oldSession.access_token)).error).toBeTruthy();
    expect((await anonClient().auth.refreshSession({ refresh_token: oldSession.refresh_token })).error).toBeTruthy();

    expect(await setHelperAccess(home.client, helper.membershipId, true)).toMatchObject({
      active: true, sessions_revoked: false, reconnect_required: true,
    });
    expect((await helper.client.from('memberships').select('id')).data).toEqual([]);
    expect((await anonClient().auth.refreshSession({ refresh_token: oldSession.refresh_token })).error).toBeTruthy();
    const current = await reconnectHelper(home.client, helper.membershipId);
    expect(await userId(current)).toBe(uid);
    const pending = await requestUpload(current, home.workspaceId, 'profile_avatar', null);
    expect(pending.error).toBeNull();
    const stored = await current.storage.from('household-media').upload(pending.data.object_path, PNG_BYTES, { contentType: 'image/png' });
    expect(stored.error).toBeNull();
    expect((await admin.from('attachments').update({ expires_at: '2000-01-01T00:00:00Z' }).eq('id', pending.data.attachment_id)).error).toBeNull();
    expect(await finalize(current, pending.data.attachment_id)).toMatchObject({
      status: 410, body: { code: 'upload_expired', status: 'rejected', attachment_id: pending.data.attachment_id },
    });
    expect((await admin.storage.from('household-media').download(pending.data.object_path)).error).toBeTruthy();
  });
});

it('keeps service credentials out of the client source and any available web export', () => {
  const scan = (dirname: string) => {
    for (const file of readdirSync(dirname, { encoding: 'utf8', recursive: true })) {
      if (!/\.(?:js|mjs|ts|tsx|html)$/.test(file)) continue;
      expect(/SERVICE_ROLE|SUPABASE_SECRET_KEY/.test(readFileSync(`${dirname}/${file}`, 'utf8')), file).toBe(false);
    }
  };
  scan('src');
  if (existsSync('dist')) scan('dist');
});
