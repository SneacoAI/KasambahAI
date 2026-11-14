import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { randomUUID } from 'node:crypto';
import { expect, inject } from 'vitest';

/**
 * Synthetic people only. These numbers are the local test_otp entries in
 * supabase/config.toml: Auth never sends an SMS to them and accepts the fixed code.
 * That is a local test facility, not a working SMS integration.
 */
export const PEOPLE = {
  ownerA: { phone: '+639000000001', otp: '111111', name: 'Marites Dela Cruz' },
  helperA1: { phone: '+639000000002', otp: '222222', name: 'Ate Lorna' },
  helperA2: { phone: '+639000000003', otp: '333333', name: 'Ate Nena' },
  ownerB: { phone: '+639000000004', otp: '444444', name: 'Ramon Bautista' },
  helperB1: { phone: '+639000000005', otp: '555555', name: 'Kuya Jun' },
  outsider: { phone: '+639000000006', otp: '666666', name: 'No Household' },
  spare1: { phone: '+639000000007', otp: '777777', name: 'Ate Divina' },
  spare2: { phone: '+639000000008', otp: '888888', name: 'Ate Carmela' },
  // A second pair of households for the module tests (expenses, pantry, Kids), so they do
  // not depend on what the foundation tests did to households A and B.
  ownerC: { phone: '+639000000009', otp: '999999', name: 'Liza Mercado' },
  helperC1: { phone: '+639000000010', otp: '101010', name: 'Ate Belen' },
  helperC2: { phone: '+639000000011', otp: '111112', name: 'Kuya Dado' },
  ownerD: { phone: '+639000000012', otp: '121212', name: 'Tess Aquino' },
  helperD1: { phone: '+639000000013', otp: '131313', name: 'Ate Sol' },
} as const;
export type PersonKey = keyof typeof PEOPLE;

const options = { auth: { persistSession: false, autoRefreshToken: false } };

export function anonClient(): SupabaseClient {
  return createClient(inject('supabaseUrl'), inject('anonKey'), options);
}

/** Service role: test setup and assertions only. The app never holds this key. */
export function adminClient(): SupabaseClient {
  return createClient(inject('supabaseUrl'), inject('serviceKey'), options);
}

const sessions = new Map<PersonKey, SupabaseClient>();

export async function signIn(key: PersonKey): Promise<SupabaseClient> {
  const cached = sessions.get(key);
  if (cached) return cached;
  const client = anonClient();
  const person = PEOPLE[key];
  // The local auth server allows one code request per number per second; wait and retry.
  let sent = await client.auth.signInWithOtp({ phone: person.phone });
  for (let attempt = 0; sent.error && /security purposes|rate limit/i.test(sent.error.message) && attempt < 6; attempt++) {
    await new Promise((resolve) => setTimeout(resolve, 1300));
    sent = await client.auth.signInWithOtp({ phone: person.phone });
  }
  if (sent.error) throw new Error(`OTP request failed for ${key}: ${sent.error.message}`);
  const verified = await client.auth.verifyOtp({ phone: person.phone, token: person.otp, type: 'sms' });
  if (verified.error || !verified.data.session) throw new Error(`OTP verify failed for ${key}: ${verified.error?.message}`);
  sessions.set(key, client);
  return client;
}

export async function userId(client: SupabaseClient): Promise<string> {
  const { data } = await client.auth.getUser();
  return data.user!.id;
}

type RpcResult = { data: any; error: any };

/** Calls a command and returns its data, failing the test on any error. */
export async function call<T = any>(client: SupabaseClient, fn: string, args: Record<string, unknown> = {}): Promise<T> {
  const { data, error } = (await client.rpc(fn, args)) as RpcResult;
  if (error) throw new Error(`${fn} failed: ${error.code} ${error.message} ${error.details ?? ''}`);
  return data as T;
}

/** Asserts a command is refused with the given machine code (and HTTP status when given). */
export async function expectRefused(promise: PromiseLike<any>, code: string, status?: number) {
  const res = await promise;
  expect(res.error, `expected refusal "${code}" but the call succeeded`).toBeTruthy();
  expect(res.error.message).toBe(code);
  if (status) expect(res.status ?? Number(String(res.error.code).replace('PT', ''))).toBe(status);
}

export async function createHousehold(owner: PersonKey, name: string) {
  const client = await signIn(owner);
  const res = await call(client, 'create_workspace', { p_household_name: name, p_display_name: PEOPLE[owner].name });
  return { client, workspaceId: res.workspace_id as string, membershipId: res.membership_id as string };
}

export async function joinHousehold(ownerClient: SupabaseClient, workspaceId: string, helper: PersonKey) {
  const invite = await call(ownerClient, 'create_invitation', { p_workspace: workspaceId });
  const client = await signIn(helper);
  const res = await call(client, 'accept_invitation', { p_token: invite.token, p_display_name: PEOPLE[helper].name });
  if (!res.ok) throw new Error(`join failed for ${helper}: ${res.reason}`);
  return { client, membershipId: res.membership_id as string, token: invite.token as string };
}

// --- media -----------------------------------------------------------------

/** A real 1x1 PNG. */
export const PNG_BYTES = Uint8Array.from(
  Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg==', 'base64'),
);
/** Starts with the JPEG signature; enough for signature checks. */
export const JPEG_BYTES = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0xff, 0xd9]);
/** HTML pretending to be a PNG. */
export const HTML_BYTES = new TextEncoder().encode('<html><script>alert(1)</script></html>');

export async function requestUpload(
  client: SupabaseClient, workspaceId: string, purpose: string, parentId: string | null,
  mime = 'image/png', size = PNG_BYTES.byteLength,
) {
  return client.rpc('create_upload_intent', {
    p_workspace: workspaceId, p_purpose: purpose, p_mime: mime, p_byte_size: size, p_parent_id: parentId,
  });
}

export async function finalize(client: SupabaseClient, attachmentId: string) {
  const { data } = await client.auth.getSession();
  const res = await fetch(`${inject('supabaseUrl')}/functions/v1/finalize-attachment`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${data.session!.access_token}`,
      apikey: inject('anonKey'),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ attachment_id: attachmentId }),
  });
  return { status: res.status, body: (await res.json()) as any };
}

/** Full happy path: intent -> upload -> server-side byte verification. Returns the attachment id. */
export async function uploadPhoto(
  client: SupabaseClient, workspaceId: string, purpose: string, parentId: string | null,
  bytes: Uint8Array = PNG_BYTES, mime = 'image/png',
): Promise<string> {
  const intent = await requestUpload(client, workspaceId, purpose, parentId, mime, bytes.byteLength);
  if (intent.error) throw new Error(`upload intent failed: ${intent.error.message}`);
  const up = await client.storage.from('household-media').upload(intent.data.object_path, bytes, { contentType: mime });
  if (up.error) throw new Error(`upload failed: ${up.error.message}`);
  const done = await finalize(client, intent.data.attachment_id);
  if (done.status !== 200) throw new Error(`finalize failed: ${done.status} ${JSON.stringify(done.body)}`);
  return intent.data.attachment_id as string;
}

export async function objectPath(admin: SupabaseClient, attachmentId: string): Promise<string> {
  const { data } = await admin.from('attachments').select('object_path').eq('id', attachmentId).single();
  return data!.object_path as string;
}

export const key = () => randomUUID();

/** Today in Asia/Manila, matching app.local_today for the default household timezone. */
export function manilaToday(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Manila' }).format(new Date());
}

export function addDays(date: string, days: number): string {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

// --- shared world for the module tests ----------------------------------------------

export type ModuleWorld = {
  c: { owner: SupabaseClient; workspaceId: string; ownerMembership: string; helper1: SupabaseClient; helper1Membership: string; helper2: SupabaseClient; helper2Membership: string };
  d: { owner: SupabaseClient; workspaceId: string; helper1: SupabaseClient; helper1Membership: string };
};

async function ownMembership(client: SupabaseClient): Promise<{ id: string; workspace_id: string } | null> {
  const { data } = await client.from('memberships').select('id, workspace_id').eq('user_id', await userId(client)).eq('status', 'active').maybeSingle();
  return (data as { id: string; workspace_id: string } | null) ?? null;
}

async function ensureOwner(key: PersonKey, name: string) {
  const client = await signIn(key);
  const existing = await ownMembership(client);
  if (existing) return { client, workspaceId: existing.workspace_id, membershipId: existing.id };
  return createHousehold(key, name);
}

async function ensureHelper(owner: SupabaseClient, workspaceId: string, key: PersonKey) {
  const client = await signIn(key);
  const existing = await ownMembership(client);
  if (existing) return { client, membershipId: existing.id };
  return joinHousehold(owner, workspaceId, key);
}

/**
 * Two households with their own people. Safe to call from every module test file: it
 * creates what is missing and reuses what exists.
 */
export async function moduleWorld(): Promise<ModuleWorld> {
  const c = await ensureOwner('ownerC', 'Mercado Home');
  const c1 = await ensureHelper(c.client, c.workspaceId, 'helperC1');
  const c2 = await ensureHelper(c.client, c.workspaceId, 'helperC2');
  const d = await ensureOwner('ownerD', 'Aquino Home');
  const d1 = await ensureHelper(d.client, d.workspaceId, 'helperD1');
  return {
    c: { owner: c.client, workspaceId: c.workspaceId, ownerMembership: c.membershipId, helper1: c1.client, helper1Membership: c1.membershipId, helper2: c2.client, helper2Membership: c2.membershipId },
    d: { owner: d.client, workspaceId: d.workspaceId, helper1: d1.client, helper1Membership: d1.membershipId },
  };
}
