/**
 * Pantry and shopping: exact quantities, explicit sharing, and restocking that cannot
 * happen twice. Runs against the local Supabase stack.
 */
import { beforeAll, describe, expect, it } from 'vitest';

import { adminClient, call, expectRefused, key, type ModuleWorld, moduleWorld } from './helpers';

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

  it('only the owner adds items; the same request twice adds one', async () => {
    await expectRefused(w.c.helper1.rpc('save_pantry_item', item(w.c.workspaceId)), 'owner_only', 403);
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
