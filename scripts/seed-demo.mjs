/**
 * Fills the LOCAL stack with one made-up household so every screen has something to show.
 * Set up the loopback-only QR test environment in docs/OPERATIONS.md first.
 *
 * Owner sign-in uses a local admin-confirmed demo email. Helpers enroll through the
 * same QR redemption endpoint the app uses. All names and amounts are invented.
 */
import { execSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';

import { createClient } from '@supabase/supabase-js';

const raw = execSync('npx supabase status -o json', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
const status = JSON.parse(raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1));
const api = new URL(status.API_URL);
if (api.protocol !== 'http:' || !['127.0.0.1', 'localhost'].includes(api.hostname) || api.origin !== status.API_URL) {
  throw new Error('Refusing to seed a non-local API');
}

const ownerEmail = 'carmen@demo.kasambahai.local';
const invitationHeaders = { 'CF-Connecting-IP': '127.0.0.1' };
const options = { auth: { persistSession: false, autoRefreshToken: false } };
const publicClient = () => createClient(status.API_URL, status.ANON_KEY, options);

async function signInOwner() {
  const admin = createClient(status.API_URL, status.SERVICE_ROLE_KEY, options);
  const account = await admin.auth.admin.createUser({ email: ownerEmail, email_confirm: true });
  if (account.error && !['email_exists', 'user_already_exists'].includes(account.error.code)) {
    throw new Error(`Demo owner creation failed: ${account.error.code}`);
  }
  const link = await admin.auth.admin.generateLink({ type: 'magiclink', email: ownerEmail });
  if (link.error) throw new Error(`Demo sign-in link failed: ${link.error.code}`);
  const client = publicClient();
  const login = await client.auth.verifyOtp({ token_hash: link.data.properties.hashed_token, type: 'email' });
  if (login.error || !login.data.session) throw new Error(`Demo sign-in failed: ${login.error?.code}`);
  return client;
}
async function call(client, fn, args) {
  const { data, error } = await client.rpc(fn, args);
  if (error) throw new Error(`${fn}: ${error.message} ${error.details ?? ''}`);
  return data;
}
const key = () => randomUUID();
const manila = (offsetDays = 0) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Manila' }).format(new Date(Date.now() + offsetDays * 86_400_000));
const today = manila();

const owner = await signInOwner();
const existing = await owner.from('memberships').select('id').eq('role', 'owner').limit(1);
if (existing.error) throw new Error(`Demo household lookup failed: ${existing.error.code}`);
if ((existing.data ?? []).length > 0) {
  console.log('This local database already has a household for the demo email.');
  process.exit(0);
}

// Check the Edge test session before creating a household that would block a retry.
const preview = await owner.functions.invoke('preview-invitation', { headers: invitationHeaders, body: { token: null } });
if (preview.error || preview.data?.status !== 'not_found') {
  throw new Error('Local invitation preview failed. Check the QR test environment in docs/OPERATIONS.md.');
}

const home = await call(owner, 'create_workspace', { p_household_name: 'Reyes Home', p_display_name: 'Carmen Reyes' });
const ws = home.workspace_id;
const join = async (profile) => {
  const invite = await call(owner, 'create_invitation', { p_workspace: ws });
  const client = publicClient();
  const response = await client.functions.invoke('redeem-invitation', {
    headers: invitationHeaders, body: { token: invite.token, ...profile },
  });
  if (response.error || !response.data?.ok) throw new Error('Demo helper enrollment failed');
  const res = response.data;
  const login = await client.auth.setSession(res.session);
  if (login.error) throw new Error(`Demo helper session failed: ${login.error.code}`);
  return { client, id: res.membership_id };
};
const lorna = await join({ display_name: 'Lorna Dizon', contact_phone: '+639000000002' });
const nena = await join({ display_name: 'Nena Santos' });

// --- chores ---
const chore = (title, instructions, assignee, time, extra = {}) =>
  call(owner, 'create_task', {
    p_workspace: ws, p_title: title, p_instructions: instructions, p_assignee: assignee, p_recurrence: 'once', p_due_time: time,
    p_once_date: today, p_weekdays: null, p_month_day: null, p_photo_required: false, p_review_required: false, p_reference_ids: [], p_idempotency_key: key(), ...extra,
  });
const occurrenceOf = async (taskId) => (await owner.from('occurrences').select('id, row_version').eq('task_id', taskId).eq('local_date', today).single()).data;
const submit = async (client, taskId, note) => {
  const o = await occurrenceOf(taskId);
  await call(client, 'submit_occurrence', { p_occurrence: o.id, p_expected_version: o.row_version, p_attachment_ids: [], p_note: note, p_client_captured_at: new Date().toISOString(), p_idempotency_key: key() });
};
const sweep = await chore('Sweep the porch', 'Front steps too.', lorna.id, '09:00');
await submit(lorna.client, sweep.task_id, 'Tapos na po.');
const laundry = await chore('Fold the laundry', 'Towels go in the hall cabinet.', nena.id, '11:00', { p_review_required: true });
await submit(nena.client, laundry.task_id, '');
await chore('Water the plants', 'Front garden only. Use the hose, not the pail.', lorna.id, '23:30', { p_photo_required: true });
await chore('Take out the trash', 'Green bin tonight.', nena.id, '23:45', { p_recurrence: 'daily', p_once_date: null });

// --- expenses ---
const claim = (client, kind, centavos, category, description, reason) =>
  call(client, 'submit_expense', {
    p_workspace: ws, p_expense: null, p_expected_version: null, p_kind: kind, p_amount_centavos: centavos, p_purchase_date: today, p_category: category,
    p_description: description, p_merchant: null, p_receipt_ids: [], p_no_receipt_reason: reason, p_idempotency_key: key(),
  });
await claim(lorna.client, 'reimbursement', 85000, 'market', 'Gulay at isda sa palengke', 'Walang resibo sa palengke');
const fare = await claim(nena.client, 'reimbursement', 40000, 'transport', 'Pamasahe papuntang botika', 'Jeep at tricycle, walang resibo');
await call(owner, 'review_expense', { p_expense: fare.expense_id, p_revision: fare.revision_id, p_expected_version: 1, p_decision: 'approve', p_reason: null });
const bill = await claim(owner, 'household', 150050, 'utilities', 'Kuryente ngayong buwan', 'Online ang bayad, nasa email ang resibo');
await call(owner, 'review_expense', { p_expense: bill.expense_id, p_revision: bill.revision_id, p_expected_version: 1, p_decision: 'approve', p_reason: null });
await call(owner, 'settle_expense', { p_expense: bill.expense_id, p_expected_version: 2, p_paid_on: today, p_method: 'gcash', p_reference: 'Demo ref 0001', p_idempotency_key: key() });

// --- pantry and shopping ---
const item = (name, category, unit, quantity, low) =>
  call(owner, 'save_pantry_item', { p_workspace: ws, p_item: null, p_expected_version: null, p_name: name, p_category: category, p_unit: unit, p_quantity: quantity, p_low_threshold: low, p_idempotency_key: key() });
const rice = await item('Bigas', 'rice_grains', 'kg', '5', '1');
await item('Sabong panlaba', 'cleaning', 'pc', '3', '1');
await item('Mantika', 'condiments', 'L', '0.5', '1');
await item('Itlog', 'fresh', 'pc', '0', '6');
await call(owner, 'set_pantry_grant', { p_workspace: ws, p_membership: lorna.id, p_item: null, p_category: 'rice_grains', p_can_update: true, p_granted: true });
await call(lorna.client, 'adjust_pantry_item', { p_item: rice.item_id, p_expected_version: 1, p_new_quantity: '0.5', p_reason: 'used', p_note: 'Sinaing ngayong linggo', p_idempotency_key: key() });
await call(owner, 'save_shopping_line', { p_workspace: ws, p_line: null, p_expected_version: null, p_item: rice.item_id, p_label: null, p_quantity: '5', p_unit: null, p_assignee: lorna.id, p_note: 'Dinorado kung meron' });
await call(owner, 'save_shopping_line', { p_workspace: ws, p_line: null, p_expected_version: null, p_item: null, p_label: 'Kandila', p_quantity: null, p_unit: null, p_assignee: null, p_note: '' });

// --- kids ---
const child = await call(owner, 'save_child', { p_workspace: ws, p_child: null, p_expected_version: null, p_name: 'Migo Reyes', p_grade: 'Grade 2', p_school: 'San Roque Elementary' });
const record = (tab, title, body, time, shared) =>
  call(owner, 'save_child_record', { p_child: child.child_id, p_record: null, p_expected_version: null, p_tab: tab, p_title: title, p_body: body, p_time: time, p_shared_with: shared });
await record('meals', 'Merienda', 'Saging o tinapay. Walang softdrinks.', '15:45', [lorna.id]);
const vitamins = await record('medicine', 'Vitamins pagkatapos ng almusal', 'Isang kutsarita, ayon sa bilin ng magulang.', '07:30', []);
await record('school', 'Bring every Friday', 'PE uniform and water bottle.', null, []);
await record('notes', 'Takot sa aso ng kapitbahay', 'Sa kabilang kalye dumaan pauwi.', null, []);
const plan = (kind, title, instructions, time, assignee, linked = null) =>
  call(owner, 'save_child_event', {
    p_child: child.child_id, p_series: null, p_expected_version: null, p_kind: kind, p_title: title, p_instructions: instructions, p_recurrence: 'daily',
    p_once_date: null, p_weekdays: null, p_time: time, p_assignee: assignee, p_linked_record: linked, p_idempotency_key: key(),
  });
await plan('school', 'Sundo sa school', 'Gate 2. Dalhin ang payong.', '15:30', lorna.id);
await plan('medicine', 'Paalala: vitamins', 'Sundin ang bilin sa Medicine. Huwag dagdagan.', '07:30', nena.id, vitamins.record_id);

console.log('Demo household "Reyes Home" is ready on the local stack.');
console.log(`Owner: ${ownerEmail}. Find its sign-in email in local Mailpit at http://127.0.0.1:54324.`);
