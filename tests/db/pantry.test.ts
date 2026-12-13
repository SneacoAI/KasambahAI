/**
 * Pantry and shopping: exact quantities, explicit sharing, and restocking that cannot
 * happen twice. Runs against the local Supabase stack.
 */
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { readFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { beforeAll, describe, expect, it } from 'vitest';

import {
  adminClient, anonClient, call, expectRefused, key, type ModuleWorld, moduleWorld, reconnectHelper, setHelperAccess, userId,
} from './helpers';

const admin = adminClient();
let w: ModuleWorld;
const stamp = Date.now().toString(36);

const item = (workspaceId: string, over: Record<string, unknown> = {}) => ({
  p_workspace: workspaceId,
  p_item: null,
  p_expected_version: null,
  p_name: `Bigas ${stamp}`,
  p_category: 'rice_grains',
  p_unit: 'kg',
  p_quantity: '5',
  p_low_threshold: '1',
  p_idempotency_key: key(),
  ...over,
});
const quantityOf = async (id: string) => (await admin.from('pantry_items').select('quantity, row_version').eq('id', id).single()).data!;

beforeAll(async () => {
  w = await moduleWorld();
});

describe('pantry', () => {
  let rice: string;
  let soap: string;
  let lowBefore: number;

  it('the owner can add items without a grant; the same request twice adds one', async () => {
    await expectRefused(w.c.helper1.rpc('save_pantry_item', item(w.c.workspaceId)), 'no_create_permission', 403);
    lowBefore = (await call(w.c.owner, 'pantry_summary', { p_workspace: w.c.workspaceId })).low_stock;
    const args = item(w.c.workspaceId);
    const made = await call(w.c.owner, 'save_pantry_item', args);
    rice = made.item_id;
    expect((await call(w.c.owner, 'save_pantry_item', args)).item_id).toBe(rice);
    await expectRefused(w.c.owner.rpc('save_pantry_item', item(w.c.workspaceId)), 'item_exists', 409);
    soap = (await call(w.c.owner, 'save_pantry_item', item(w.c.workspaceId, { p_name: `Sabon ${stamp}`, p_category: 'cleaning', p_unit: 'pc', p_quantity: '3', p_low_threshold: '1' }))).item_id;
  });

  it('refuses negative, over-precise and fractional whole-unit quantities', async () => {
    const bad = (over: Record<string, unknown>) => w.c.owner.rpc('save_pantry_item', item(w.c.workspaceId, { p_name: `X ${stamp} ${Math.random()}`, ...over }));
    await expectRefused(bad({ p_quantity: '-1' }), 'invalid_quantity', 400);
    await expectRefused(bad({ p_quantity: '1.2345' }), 'invalid_quantity', 400);
    await expectRefused(bad({ p_unit: 'pc', p_quantity: '1.5' }), 'whole_units_only', 400);
    await expectRefused(bad({ p_unit: 'cups' }), 'invalid_unit', 400);
  });

  it('a helper sees nothing until an item or its category is shared', async () => {
    for (const stranger of [w.c.helper1, w.c.helper2, w.d.owner, w.d.helper1]) {
      const seen = await stranger.from('pantry_items').select('id').in('id', [rice, soap]);
      expect(seen.data).toEqual([]);
    }
    await expectRefused(
      w.c.helper1.rpc('adjust_pantry_item', { p_item: rice, p_expected_version: 1, p_new_quantity: '4', p_reason: 'used', p_note: '', p_idempotency_key: key() }),
      'not_found', 404,
    );
    // A helper cannot share anything with themselves.
    await expectRefused(
      w.c.helper1.rpc('set_pantry_grant', { p_workspace: w.c.workspaceId, p_membership: w.c.helper1Membership, p_item: rice, p_category: null, p_can_update: true, p_granted: true }),
      'owner_only', 403,
    );
  });

  it('view-only sharing shows the item but refuses changes', async () => {
    await call(w.c.owner, 'set_pantry_grant', { p_workspace: w.c.workspaceId, p_membership: w.c.helper2Membership, p_item: rice, p_category: null, p_can_update: false, p_granted: true });
    const seen = await w.c.helper2.from('pantry_items').select('id').eq('id', rice);
    expect(seen.data).toHaveLength(1);
    expect((await w.c.helper2.from('pantry_items').select('id').eq('id', soap)).data).toEqual([]);
    await expectRefused(
      w.c.helper2.rpc('adjust_pantry_item', { p_item: rice, p_expected_version: 1, p_new_quantity: '4', p_reason: 'used', p_note: '', p_idempotency_key: key() }),
      'no_update_permission', 403,
    );
  });

  it('an authorised helper records use: 5 kg to 0.5 kg becomes low stock', async () => {
    await call(w.c.owner, 'set_pantry_grant', { p_workspace: w.c.workspaceId, p_membership: w.c.helper1Membership, p_item: null, p_category: 'rice_grains', p_can_update: true, p_granted: true });
    const use = { p_item: rice, p_expected_version: 1, p_new_quantity: '0.5', p_reason: 'used', p_note: 'Sinaing', p_idempotency_key: key() };
    expect(await call(w.c.helper1, 'adjust_pantry_item', use)).toMatchObject({ quantity: '0.500', row_version: 2, replayed: false });
    // Sent again after a dropped connection: nothing changes.
    expect(await call(w.c.helper1, 'adjust_pantry_item', use)).toMatchObject({ replayed: true, row_version: 2 });
    await expectRefused(w.c.helper1.rpc('adjust_pantry_item', { ...use, p_new_quantity: '0.25' }), 'idempotency_key_reused', 409);
    await expectRefused(w.c.helper1.rpc('adjust_pantry_item', { ...use, p_note: 'Different request' }), 'idempotency_key_reused', 409);
    await expectRefused(w.c.owner.rpc('adjust_pantry_item', use), 'idempotency_key_reused', 409);
    await expectRefused(w.c.helper2.rpc('adjust_pantry_item', use), 'no_update_permission', 403);
    expect(Number((await quantityOf(rice)).quantity)).toBe(0.5);
    const history = await w.c.owner.from('pantry_adjustments').select('quantity_before, quantity_after, reason').eq('item_id', rice).order('created_at');
    expect(history.data?.map((a) => [Number(a.quantity_before), Number(a.quantity_after), a.reason])).toEqual([[0, 5, 'initial'], [5, 0.5, 'used']]);
    expect((await call(w.c.owner, 'pantry_summary', { p_workspace: w.c.workspaceId })).low_stock).toBe(lowBefore + 1);
  });

  it('a second change made from an old screen is refused, and stock never goes below zero', async () => {
    const stale = { p_item: rice, p_expected_version: 1, p_new_quantity: '0.25', p_reason: 'used', p_note: '', p_idempotency_key: key() };
    await expectRefused(w.c.helper1.rpc('adjust_pantry_item', stale), 'stale_version', 409);
    await expectRefused(w.c.helper1.rpc('adjust_pantry_item', { ...stale, p_expected_version: 2, p_new_quantity: '-0.5' }), 'invalid_quantity', 400);
    await expectRefused(w.c.helper1.rpc('adjust_pantry_item', { ...stale, p_expected_version: 2, p_new_quantity: '3' }), 'invalid_quantity', 400);
    expect(Number((await quantityOf(rice)).quantity)).toBe(0.5);
  });

  it('two people changing the same item at once: exactly one wins', async () => {
    const before = await quantityOf(rice);
    const attempt = (client: typeof w.c.owner, q: string) =>
      client.rpc('adjust_pantry_item', { p_item: rice, p_expected_version: before.row_version, p_new_quantity: q, p_reason: 'correction', p_note: '', p_idempotency_key: key() });
    const results = await Promise.all([attempt(w.c.owner, '0.4'), attempt(w.c.helper1, '0.3')]);
    expect(results.filter((r) => !r.error)).toHaveLength(1);
    expect(results.find((r) => r.error)?.error?.message).toBe('stale_version');
    // Put it back to 0.5 for the shopping test.
    const now = await quantityOf(rice);
    await call(w.c.owner, 'adjust_pantry_item', { p_item: rice, p_expected_version: now.row_version, p_new_quantity: '0.5', p_reason: 'correction', p_note: '', p_idempotency_key: key() });
  });

  it('a low item goes on the shopping list once, however often it is added', async () => {
    const add = { p_workspace: w.c.workspaceId, p_line: null, p_expected_version: null, p_item: rice, p_label: null, p_quantity: '2', p_unit: null, p_assignee: w.c.helper1Membership, p_note: '' };
    const first = await call(w.c.owner, 'save_shopping_line', add);
    const again = await call(w.c.owner, 'save_shopping_line', add);
    expect(again).toMatchObject({ line_id: first.line_id, existing: true });
    const open = await w.c.owner.from('shopping_lines').select('id').eq('pantry_item_id', rice).eq('status', 'open');
    expect(open.data).toHaveLength(1);
    // The assigned helper sees it; the other helper and other households do not.
    expect((await w.c.helper1.from('shopping_lines').select('id').eq('id', first.line_id)).data).toHaveLength(1);
    for (const stranger of [w.d.owner, w.d.helper1]) {
      expect((await stranger.from('shopping_lines').select('id').eq('id', first.line_id)).data).toEqual([]);
    }
  });

  it('buying 2 kg with restock makes 2.5 kg, and a retry leaves it at 2.5 kg', async () => {
    const line = (await w.c.owner.from('shopping_lines').select('id, row_version').eq('pantry_item_id', rice).eq('status', 'open').single()).data!;
    const buy = { p_line: line.id, p_expected_version: line.row_version, p_quantity: '2', p_restock: true, p_idempotency_key: key() };
    expect(await call(w.c.helper1, 'purchase_shopping_line', buy)).toMatchObject({ status: 'purchased', restocked: true, replayed: false });
    expect(await call(w.c.helper1, 'purchase_shopping_line', buy)).toMatchObject({ replayed: true });
    await expectRefused(w.c.helper1.rpc('purchase_shopping_line', { ...buy, p_quantity: '3' }), 'idempotency_key_reused', 409);
    await expectRefused(w.c.helper1.rpc('purchase_shopping_line', { ...buy, p_restock: false }), 'idempotency_key_reused', 409);
    await expectRefused(w.c.owner.rpc('purchase_shopping_line', buy), 'idempotency_key_reused', 409);
    await expectRefused(w.c.helper1.rpc('purchase_shopping_line', { ...buy, p_expected_version: line.row_version + 1, p_idempotency_key: key() }), 'invalid_transition', 409);
    expect(Number((await quantityOf(rice)).quantity)).toBe(2.5);
    const restocks = await w.c.owner.from('pantry_adjustments').select('id').eq('item_id', rice).eq('reason', 'restock');
    expect(restocks.data).toHaveLength(1);
  });

  it('"purchased only" leaves the pantry quantity alone; a free-text line cannot restock', async () => {
    const soapLine = await call(w.c.owner, 'save_shopping_line', { p_workspace: w.c.workspaceId, p_line: null, p_expected_version: null, p_item: soap, p_label: null, p_quantity: '2', p_unit: null, p_assignee: null, p_note: '' });
    await call(w.c.owner, 'purchase_shopping_line', { p_line: soapLine.line_id, p_expected_version: 1, p_quantity: '2', p_restock: false, p_idempotency_key: key() });
    expect(Number((await quantityOf(soap)).quantity)).toBe(3);

    const free = await call(w.c.helper2, 'save_shopping_line', { p_workspace: w.c.workspaceId, p_line: null, p_expected_version: null, p_item: null, p_label: 'Kandila', p_quantity: null, p_unit: null, p_assignee: null, p_note: '' });
    await expectRefused(w.c.helper2.rpc('purchase_shopping_line', { p_line: free.line_id, p_expected_version: 1, p_quantity: '1', p_restock: true, p_idempotency_key: key() }), 'no_linked_item', 400);
    // A helper cannot assign a line to someone.
    await expectRefused(
      w.c.helper2.rpc('save_shopping_line', { p_workspace: w.c.workspaceId, p_line: null, p_expected_version: null, p_item: null, p_label: 'Posporo', p_quantity: null, p_unit: null, p_assignee: w.c.helper1Membership, p_note: '' }),
      'owner_only', 403,
    );
  });

  it('removing a share removes access on the next request', async () => {
    await call(w.c.owner, 'set_pantry_grant', { p_workspace: w.c.workspaceId, p_membership: w.c.helper1Membership, p_item: null, p_category: 'rice_grains', p_can_update: true, p_granted: false });
    expect((await w.c.helper1.from('pantry_items').select('id').eq('id', rice)).data).toEqual([]);
    const now = await quantityOf(rice);
    await expectRefused(
      w.c.helper1.rpc('adjust_pantry_item', { p_item: rice, p_expected_version: now.row_version, p_new_quantity: '1', p_reason: 'used', p_note: '', p_idempotency_key: key() }),
      'not_found', 404,
    );
  });

  it('the unit is fixed, history cannot be rewritten, and tables cannot be written directly', async () => {
    const now = await quantityOf(rice);
    await expectRefused(w.c.owner.rpc('save_pantry_item', item(w.c.workspaceId, { p_item: rice, p_expected_version: now.row_version, p_unit: 'g' })), 'unit_locked', 409);
    expect((await admin.from('pantry_adjustments').update({ quantity_after: 99 }).eq('item_id', rice)).error).toBeTruthy();
    const direct = await w.c.owner.from('pantry_items').update({ quantity: 99 }).eq('id', rice).select();
    expect(direct.data ?? []).toEqual([]);
    expect(Number((await quantityOf(rice)).quantity)).toBe(2.5);
  });
});

describe('pantry category creation grants', () => {
  const category = 'snacks';
  const createArgs = () => item(w.c.workspaceId, {
    p_name: `Crackers ${stamp} ${key()}`,
    p_category: category,
    p_quantity: '0',
  });
  const grantArgs = () => ({
    p_workspace: w.c.workspaceId,
    p_membership: w.c.helper1Membership,
    p_category: category,
    p_granted: true,
    p_can_update: false,
    p_can_create: true,
  });
  const setGrant = (over: Partial<ReturnType<typeof grantArgs>> = {}) =>
    call(w.c.owner, 'set_pantry_category_grant', { ...grantArgs(), ...over });
  const legacyGrant = (canUpdate: boolean, granted = true) =>
    call(w.c.owner, 'set_pantry_grant', {
      p_workspace: w.c.workspaceId, p_membership: w.c.helper1Membership, p_item: null, p_category: category,
      p_can_update: canUpdate, p_granted: granted,
    });
  const readGrant = () => w.c.helper1.from('pantry_grants').select('can_update, can_create')
    .eq('workspace_id', w.c.workspaceId).eq('category', category).single();
  const readItem = (id: string) => w.c.helper1.from('pantry_items').select('id').eq('id', id);

  it('requires an owner and a valid category and active same-household helper', async () => {
    const args = grantArgs();
    await expectRefused(w.c.helper1.rpc('set_pantry_category_grant', args), 'owner_only', 403);
    await expectRefused(w.c.owner.rpc('set_pantry_category_grant', { ...args, p_membership: w.d.helper1Membership }), 'assignee_not_available', 400);
    await expectRefused(w.c.owner.rpc('set_pantry_category_grant', { ...args, p_membership: w.c.ownerMembership }), 'assignee_not_available', 400);
    await expectRefused(w.c.owner.rpc('set_pantry_category_grant', { ...args, p_category: null }), 'invalid_category', 400);
    expect((await anonClient().rpc('set_pantry_category_grant', args)).error).toBeTruthy();
    expect((await anonClient().rpc('save_pantry_item', createArgs())).error).toBeTruthy();
    for (const client of [w.c.owner, w.c.helper1]) {
      expect((await client.from('pantry_grants').insert({
        workspace_id: w.c.workspaceId, membership_id: w.c.helper1Membership, category, can_create: true,
      })).error).toBeTruthy();
      expect((await client.from('pantry_items').insert({
        workspace_id: w.c.workspaceId, name: `Direct ${stamp}`, category, quantity: 1, unit: 'pc',
        created_by_membership: w.c.helper1Membership,
      })).error).toBeTruthy();
    }
    expect((await readGrant()).data).toBeNull();
  });

  it('rejects item-only, view-only and update-only grants for creation', async () => {
    const existing = await call(w.c.owner, 'save_pantry_item', createArgs());
    const itemGrant = {
      workspace_id: w.c.workspaceId, membership_id: w.c.helper1Membership, item_id: existing.item_id, can_update: true,
    };
    const invalid = await admin.from('pantry_grants').insert({ ...itemGrant, can_create: true });
    expect(invalid.error?.code).toBe('23514');
    await call(w.c.owner, 'set_pantry_grant', {
      p_workspace: itemGrant.workspace_id, p_membership: itemGrant.membership_id, p_item: itemGrant.item_id,
      p_category: null, p_can_update: true, p_granted: true,
    });
    expect((await readItem(existing.item_id)).data).toHaveLength(1);
    await expectRefused(w.c.helper1.rpc('save_pantry_item', createArgs()), 'no_create_permission', 403);

    for (const canUpdate of [false, true]) {
      expect(await legacyGrant(canUpdate)).toEqual({ granted: true, can_update: canUpdate });
      expect((await readGrant()).data).toEqual({ can_update: canUpdate, can_create: false });
      await expectRefused(w.c.helper1.rpc('save_pantry_item', createArgs()), 'no_create_permission', 403);
    }
  });

  it('adds exact initial stock with helper provenance and one result across parallel retries', async () => {
    expect(await setGrant()).toEqual({ granted: true, can_update: false, can_create: true });
    expect(await legacyGrant(true)).toEqual({ granted: true, can_update: true });
    expect((await readGrant()).data).toEqual({ can_update: true, can_create: true });
    await legacyGrant(false);
    const grantEvents = await w.c.owner.from('audit_events').select('metadata')
      .eq('action', 'pantry.shared').eq('object_id', w.c.helper1Membership);
    expect(grantEvents.data).toContainEqual({
      metadata: { category, granted: true, can_update: true, can_create: true },
    });

    const args = createArgs();
    const helper = w.c.helper1;
    await expectRefused(helper.rpc('save_pantry_item', { ...args, p_category: 'cleaning' }), 'no_create_permission', 403);
    await expectRefused(w.c.helper2.rpc('save_pantry_item', args), 'no_create_permission', 403);
    await expectRefused(w.d.helper1.rpc('save_pantry_item', args), 'not_found', 404);
    await expectRefused(helper.rpc('save_pantry_item', { ...args, p_workspace: w.d.workspaceId }), 'not_found', 404);
    await expectRefused(helper.rpc('save_pantry_item', { ...args, p_quantity: '0.0001' }), 'invalid_quantity', 400);
    await expectRefused(helper.rpc('save_pantry_item', { ...args, p_unit: 'pc', p_low_threshold: '0.5' }), 'whole_units_only', 400);

    const results = await Promise.all([call(helper, 'save_pantry_item', args), call(helper, 'save_pantry_item', args)]);
    const made = results.find((result) => !result.replayed);
    expect(made).toMatchObject({ row_version: 1, replayed: false });
    const id = made.item_id;
    expect(results).toContainEqual({ item_id: id, row_version: 1, replayed: true });
    expect(await call(helper, 'save_pantry_item', args)).toEqual({ item_id: id, row_version: 1, replayed: true });
    await expectRefused(helper.rpc('save_pantry_item', { ...args, p_quantity: '0.125' }), 'idempotency_key_reused', 409);
    await expectRefused(w.c.owner.rpc('save_pantry_item', args), 'item_exists', 409);
    expect((await readItem(id)).data).toEqual([{ id }]);
    expect((await w.c.helper2.from('pantry_items').select('id').eq('id', id)).data).toEqual([]);
    expect((await w.c.helper2.from('pantry_grants').select('id').eq('membership_id', w.c.helper1Membership)).data).toEqual([]);
    await setGrant({ p_membership: w.c.helper2Membership, p_can_create: false });
    expect((await w.c.helper2.from('pantry_items').select('id').eq('id', id)).data).toEqual([{ id }]);
    await setGrant({ p_membership: w.c.helper2Membership });
    await expectRefused(w.c.helper2.rpc('save_pantry_item', args), 'pantry_save_conflict', 409);
    await setGrant({ p_membership: w.c.helper2Membership, p_granted: false });

    const saved = await w.c.owner.from('pantry_items').select('created_by_membership, quantity, row_version').eq('id', id).single();
    expect(saved.data).toEqual({ created_by_membership: w.c.helper1Membership, quantity: 0, row_version: 1 });
    const initial = await w.c.owner.from('pantry_adjustments')
      .select('actor_membership_id, quantity_before, quantity_after, reason, idempotency_key').eq('item_id', id);
    expect(initial.data).toEqual([{
      actor_membership_id: w.c.helper1Membership, quantity_before: 0, quantity_after: 0, reason: 'initial', idempotency_key: args.p_idempotency_key,
    }]);
    const events = await w.c.owner.from('audit_events').select('actor_membership_id, action, object_version').eq('object_id', id);
    expect(events.data).toEqual([{ actor_membership_id: w.c.helper1Membership, action: 'pantry.item_added', object_version: 1 }]);
    expect((await helper.from('audit_events').select('id').eq('object_id', id)).data).toEqual([]);

    await expectRefused(helper.rpc('save_pantry_item', { ...args, p_item: id, p_expected_version: 1 }), 'owner_only', 403);
    await expectRefused(helper.rpc('archive_pantry_item', { p_item: id, p_expected_version: 1 }), 'owner_only', 403);
    await expectRefused(helper.rpc('adjust_pantry_item', {
      p_item: id, p_expected_version: 1, p_new_quantity: '1', p_reason: 'restock', p_note: '', p_idempotency_key: key(),
    }), 'no_update_permission', 403);
    const line = await call(w.c.owner, 'save_shopping_line', {
      p_workspace: w.c.workspaceId, p_line: null, p_expected_version: null, p_item: id, p_label: null,
      p_quantity: '1', p_unit: null, p_assignee: w.c.helper1Membership, p_note: '',
    });
    const purchase = { p_line: line.line_id, p_expected_version: 1, p_quantity: '1', p_restock: true, p_idempotency_key: key() };
    await expectRefused(helper.rpc('purchase_shopping_line', purchase), 'no_update_permission', 403);
    expect(await quantityOf(id)).toEqual({ quantity: 0, row_version: 1 });
    expect(await call(helper, 'purchase_shopping_line', { ...purchase, p_restock: false })).toMatchObject({ status: 'purchased', restocked: false });
    expect(await quantityOf(id)).toEqual({ quantity: 0, row_version: 1 });
  });

  it('keeps household name conflicts generic and admits one concurrent insert', async () => {
    const args = { ...createArgs(), p_quantity: '0.125' };
    await call(w.c.owner, 'save_pantry_item', { ...args, p_category: 'cleaning' });
    const duplicate = await w.c.helper1.rpc('save_pantry_item', { ...args, p_name: args.p_name.toUpperCase() });
    expect(duplicate.status).toBe(409);
    expect(duplicate.error).toMatchObject({ message: 'pantry_save_conflict', details: '', hint: null });
    expect(duplicate.data).toBeNull();
    expect((await admin.from('idempotency_records').select('key').eq('key', args.p_idempotency_key)).data).toHaveLength(1);

    const concurrent = { ...createArgs(), p_quantity: '0.125' };
    const results = await Promise.all([
      w.c.helper1.rpc('save_pantry_item', concurrent),
      w.c.helper1.rpc('save_pantry_item', { ...concurrent, p_idempotency_key: key() }),
    ]);
    expect(results.filter((result) => !result.error)).toHaveLength(1);
    expect(results.find((result) => result.error)?.error?.message).toBe('pantry_save_conflict');
    const saved = results.find((result) => !result.error)?.data;
    expect(await quantityOf(saved.item_id)).toEqual({ quantity: 0.125, row_version: 1 });
  });

  it('checks creation permission and active membership again on a retry', async () => {
    const helper = w.c.helper1;
    const args = createArgs();
    const made = await call(helper, 'save_pantry_item', args);
    expect(await setGrant({ p_can_create: false, p_can_update: true })).toEqual({
      granted: true, can_update: true, can_create: false,
    });
    const fresh = createArgs();
    await expectRefused(helper.rpc('save_pantry_item', args), 'no_create_permission', 403);
    await expectRefused(helper.rpc('save_pantry_item', fresh), 'no_create_permission', 403);
    expect((await readItem(made.item_id)).data).toHaveLength(1);
    expect(await call(helper, 'adjust_pantry_item', {
      p_item: made.item_id, p_expected_version: 1, p_new_quantity: '0.5', p_reason: 'restock', p_note: '', p_idempotency_key: key(),
    })).toMatchObject({ row_version: 2 });
    const unsaved = await admin.from('idempotency_records').select('key').eq('key', fresh.p_idempotency_key);
    expect(unsaved.data).toEqual([]);

    await setGrant();
    await setHelperAccess(w.c.owner, w.c.helper1Membership, false);
    try {
      await expectRefused(helper.rpc('save_pantry_item', args), 'not_found', 404);
      await expectRefused(helper.rpc('save_pantry_item', fresh), 'not_found', 404);
      await expectRefused(w.c.owner.rpc('set_pantry_category_grant', grantArgs()), 'assignee_not_available', 400);
    } finally {
      await setHelperAccess(w.c.owner, w.c.helper1Membership, true);
      await reconnectHelper(w.c.owner, w.c.helper1Membership, helper);
    }
    expect(await call(helper, 'save_pantry_item', args)).toEqual({ item_id: made.item_id, row_version: 1, replayed: true });

    expect(await legacyGrant(true, false)).toEqual({ granted: false, can_update: false });
    expect((await readItem(made.item_id)).data).toEqual([]);
    await expectRefused(helper.rpc('save_pantry_item', args), 'no_create_permission', 403);
    await expectRefused(helper.rpc('save_pantry_item', fresh), 'no_create_permission', 403);
    await legacyGrant(false);
    expect((await readGrant()).data).toEqual({ can_update: false, can_create: false });
  });

  it('returns an original result only while the item is active and visible', async () => {
    await setGrant();
    const helper = w.c.helper1;
    const args = createArgs();
    const made = await call(helper, 'save_pantry_item', args);
    const moved = await call(w.c.owner, 'save_pantry_item', {
      ...args, p_item: made.item_id, p_expected_version: 1, p_category: 'drinks',
    });
    expect(moved).toMatchObject({ row_version: 2 });
    expect((await readItem(made.item_id)).data).toEqual([]);
    await expectRefused(helper.rpc('save_pantry_item', args), 'not_found', 404);
    await setGrant({ p_category: 'drinks', p_can_create: false });
    expect(await call(helper, 'save_pantry_item', args)).toEqual({ item_id: made.item_id, row_version: 1, replayed: true });
    await call(w.c.owner, 'archive_pantry_item', { p_item: made.item_id, p_expected_version: 2 });
    await expectRefused(helper.rpc('save_pantry_item', args), 'not_found', 404);
    for (const p_category of [category, 'drinks']) {
      expect(await setGrant({ p_category, p_granted: false })).toEqual({ granted: false, can_update: false, can_create: false });
    }
  });

  it('holds an owner revocation until the authorized helper create commits', async () => {
    await setGrant();
    const helper = w.c.helper1;
    const actor = await userId(helper);
    const { data, error } = await helper.auth.getClaims();
    const sessionId = data?.claims.session_id;
    if (error || data?.claims.sub !== actor || !sessionId || !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(sessionId)) {
      throw new Error('Pantry fixture requires the active QR helper session');
    }
    const args = createArgs();
    const project = readFileSync('supabase/config.toml', 'utf8').match(/^project_id\s*=\s*"([\w-]+)"/m)?.[1];
    expect(project, 'local Supabase project_id').toBeDefined();

    const psql = spawn('docker', [
      'exec', '-i', `supabase_db_${project}`, 'psql', '-XqAt', '-U', 'postgres', '-d', 'postgres',
      '-v', 'ON_ERROR_STOP=1', '-v', `actor=${actor}`, '-v', `session_id=${sessionId}`,
      ...Object.entries(args).flatMap(([name, value]) => ['-v', `${name}=${value}`]),
    ]);
    const finished = once(psql, 'close');
    const output = createInterface({ input: psql.stdout });
    let stderr = '';
    psql.stderr.setEncoding('utf8').on('data', (chunk: string) => { stderr += chunk; });
    psql.stdin.on('error', (error) => { stderr += error.message; });

    // Keep the helper transaction open until Postgres sees the owner's RPC waiting on it.
    psql.stdin.end(String.raw`
      begin;
      set local statement_timeout = '10s';
      select set_config('request.jwt.claims', json_build_object('sub', :'actor', 'role', 'authenticated', 'session_id', :'session_id')::text, true) as claims \gset
      set local role authenticated;
      select public.save_pantry_item(
        :'p_workspace', null, null, :'p_name', :'p_category', :'p_unit',
        :'p_quantity', :'p_low_threshold', :'p_idempotency_key'
      );
      reset role;
      do $$
      begin
        loop
          perform pg_stat_clear_snapshot();
          exit when exists (
            select 1 from pg_stat_activity
            where pid <> pg_backend_pid()
              and query like '%set_pantry_category_grant%'
              and pg_backend_pid() = any(pg_blocking_pids(pid))
          );
          perform pg_sleep(0.02);
        end loop;
      end;
      $$;
      commit;
    `);

    const revokeAfterCreate = async () => {
      for await (const line of output) {
        const made = JSON.parse(line) as { item_id: string; row_version: number; replayed: boolean };
        const revoked = await setGrant({ p_can_create: false });
        return { made, revoked };
      }
    };
    const [[exitCode], result] = await Promise.all([finished, revokeAfterCreate()]);
    expect(exitCode, `helper transaction failed while waiting for owner revocation: ${stderr}`).toBe(0);
    if (!result) throw new Error('helper create returned no result');
    expect(result.revoked).toEqual({ granted: true, can_update: false, can_create: false });
    expect(result.made).toMatchObject({ row_version: 1, replayed: false });
    expect((await readItem(result.made.item_id)).data).toEqual([{ id: result.made.item_id }]);
    await expectRefused(helper.rpc('save_pantry_item', createArgs()), 'no_create_permission', 403);
    await expectRefused(helper.rpc('save_pantry_item', args), 'no_create_permission', 403);
    await setGrant({ p_granted: false });
  });
});
