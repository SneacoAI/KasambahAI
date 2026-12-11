import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { expect, inject } from 'vitest';

// Synthetic scenario identities. Helper contact details are unrelated to authentication.
export const PEOPLE = {
  ownerA: { email: 'marites@db.kasambahai.local', name: 'Marites Dela Cruz' },
  helperA1: { contactPhone: '+639000000002', name: 'Ate Lorna' },
  helperA2: { contactPhone: null, name: 'Ate Nena' },
  ownerB: { email: 'ramon@db.kasambahai.local', name: 'Ramon Bautista' },
  helperB1: { contactPhone: null, name: 'Kuya Jun' },
  outsider: { email: 'outsider@db.kasambahai.local', name: 'No Household' },
  spare1: { contactPhone: null, name: 'Ate Divina' },
  ownerC: { email: 'liza@db.kasambahai.local', name: 'Liza Mercado' },
  helperC1: { contactPhone: null, name: 'Ate Belen' },
  helperC2: { contactPhone: null, name: 'Kuya Dado' },
  ownerD: { email: 'tess@db.kasambahai.local', name: 'Tess Aquino' },
  helperD1: { contactPhone: null, name: 'Ate Sol' },
} as const;
type PersonKey = keyof typeof PEOPLE;
type OwnerKey = { [K in PersonKey]: (typeof PEOPLE)[K] extends { email: string } ? K : never }[PersonKey];
type HelperKey = Exclude<PersonKey, OwnerKey>;

const options = { auth: { persistSession: false, autoRefreshToken: false } };

export function anonClient(): SupabaseClient {
  return createClient(inject('supabaseUrl'), inject('anonKey'), options);
}

/** Service role for local test setup and assertions. */
export function adminClient(): SupabaseClient {
  return createClient(inject('supabaseUrl'), inject('serviceKey'), options);
}

export function sql(statement: string): string {
  return execFileSync('docker', ['exec', 'supabase_db_kasambahai', 'psql',
    '-U', 'postgres', '-d', 'postgres', '-At', '-v', 'ON_ERROR_STOP=1', '-c', statement],
  { encoding: 'utf8' }).trim();
}

export function clearInvitationRates() {
  sql('delete from public.invitation_rate_limits');
}

const sessions = new Map<OwnerKey, SupabaseClient>();

export async function emailSession(email: string, actorType?: 'helper_qr'): Promise<SupabaseClient> {
  const admin = adminClient();
  const created = await admin.auth.admin.createUser({
    email, email_confirm: true, ...(actorType ? { app_metadata: { actor_type: actorType } } : {}),
  });
  if (created.error && !['email_exists', 'user_already_exists'].includes(created.error.code ?? '')) {
    throw new Error(`Local fixture creation failed: ${created.error.code}`);
  }
  const link = await admin.auth.admin.generateLink({ type: 'magiclink', email });
  if (link.error) throw new Error(`Local sign-in link failed: ${link.error.code}`);
  const client = anonClient();
  const verified = await client.auth.verifyOtp({ token_hash: link.data.properties.hashed_token, type: 'email' });
  if (verified.error || !verified.data.session) throw new Error(`Local email verification failed: ${verified.error?.code}`);
  return client;
}

export async function signIn(key: OwnerKey): Promise<SupabaseClient> {
  const cached = sessions.get(key);
  if (cached) return cached;
  const client = await emailSession(PEOPLE[key].email);
  sessions.set(key, client);
  return client;
}

export async function edge(name: string, body: Record<string, unknown>, client?: SupabaseClient, origin?: string) {
  const url = new URL(inject('supabaseUrl'));
  const invitation = name === 'preview-invitation' || name === 'redeem-invitation';
  if (invitation && (url.protocol !== 'http:' || !['127.0.0.1', 'localhost'].includes(url.hostname))) {
    throw new Error('The invitation test header requires a local Supabase API');
  }
  const token = client && (await client.auth.getSession()).data.session?.access_token;
  const res = await fetch(new URL(`/functions/v1/${name}`, url), {
    method: 'POST',
    redirect: 'error',
    headers: {
      apikey: inject('anonKey'),
      'Content-Type': 'application/json',
      ...(invitation ? { 'CF-Connecting-IP': '127.0.0.1' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(origin ? { Origin: origin } : {}),
    },
    body: JSON.stringify(body),
  });
  return { status: res.status, body: (await res.json()) as any, headers: res.headers };
}

export const previewInvitation = (token: unknown, origin?: string) =>
  edge('preview-invitation', { token }, undefined, origin);
export const redeemInvitation = (token: string, profile: Record<string, unknown> = {}) =>
  edge('redeem-invitation', { token, ...profile });

export async function clientForSession(session: { access_token: string; refresh_token: string }, client = anonClient()) {
  const { error } = await client.auth.setSession(session);
  if (error) throw new Error(`Setting QR session failed: ${error.code}`);
  return client;
}

export async function setHelperAccess(owner: SupabaseClient, membershipId: string, active: boolean) {
  const result = await edge('manage-helper-access', { membership_id: membershipId, active }, owner);
  if (result.status !== 200) throw new Error(`Changing helper access failed: ${result.status} ${result.body.code}`);
  return result.body;
}

export async function reconnectHelper(owner: SupabaseClient, membershipId: string, client?: SupabaseClient) {
  const invite = await call(owner, 'create_rebind_invitation', { p_membership: membershipId });
  const result = await redeemInvitation(invite.token);
  if (result.status !== 200 || !result.body.ok) {
    throw new Error(`Reconnect failed: ${result.status} ${result.body.code ?? result.body.reason}`);
  }
  return clientForSession(result.body.session, client);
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

export async function createHousehold(owner: OwnerKey, name: string) {
  const client = await signIn(owner);
  const res = await call(client, 'create_workspace', { p_household_name: name, p_display_name: PEOPLE[owner].name });
  return { client, workspaceId: res.workspace_id as string, membershipId: res.membership_id as string };
}

export async function joinHousehold(ownerClient: SupabaseClient, workspaceId: string, helper: HelperKey) {
  const invite = await call(ownerClient, 'create_invitation', { p_workspace: workspaceId });
  const person = PEOPLE[helper];
  const result = await redeemInvitation(invite.token, { display_name: person.name, contact_phone: person.contactPhone });
  if (result.status !== 200 || !result.body.ok) throw new Error(`join failed for ${helper}: ${result.body.code ?? result.body.reason}`);
  const client = await clientForSession(result.body.session);
  return { client, membershipId: result.body.membership_id as string, token: invite.token as string };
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

export const finalize = (client: SupabaseClient, attachmentId: string) =>
  edge('finalize-attachment', { attachment_id: attachmentId }, client);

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

async function ensureOwner(key: OwnerKey, name: string) {
  const client = await signIn(key);
  const existing = await ownMembership(client);
  if (existing) return { client, workspaceId: existing.workspace_id, membershipId: existing.id };
  return createHousehold(key, name);
}

async function ensureHelper(owner: SupabaseClient, workspaceId: string, key: HelperKey) {
  const members = await call<{ membership_id: string; role: string; display_name: string }[]>(owner, 'list_members', { p_workspace: workspaceId });
  const existing = members.find((member) => member.role === 'helper' && member.display_name === PEOPLE[key].name);
  if (!existing) return joinHousehold(owner, workspaceId, key);
  return { client: await reconnectHelper(owner, existing.membership_id), membershipId: existing.membership_id };
}

/**
 * Two households with their own people. Safe to call from every module test file: it
 * creates what is missing and reuses what exists.
 */
export async function moduleWorld(): Promise<ModuleWorld> {
  clearInvitationRates();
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
