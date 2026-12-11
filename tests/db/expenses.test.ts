/**
 * Expenses and reimbursements: own-claim privacy, revision conflicts, exact totals and
 * one-time settlement. Runs against the local Supabase stack.
 */
import { beforeAll, describe, expect, it } from 'vitest';

import { adminClient, call, expectRefused, key, manilaToday, type ModuleWorld, moduleWorld, objectPath, uploadPhoto } from './helpers';

const today = manilaToday();
const admin = adminClient();
let w: ModuleWorld;

const claim = (workspaceId: string, over: Record<string, unknown> = {}) => ({
  p_workspace: workspaceId,
  p_expense: null,
  p_expected_version: null,
  p_kind: 'reimbursement',
  p_amount_centavos: 85000,
  p_purchase_date: today,
  p_category: 'market',
  p_description: 'Gulay at isda sa palengke',
  p_merchant: null,
  p_receipt_ids: [],
  p_no_receipt_reason: 'Walang resibo sa palengke',
  p_idempotency_key: key(),
  ...over,
});

beforeAll(async () => {
  w = await moduleWorld();
});

describe('expenses', () => {
  let first: { expense_id: string; revision_id: string; row_version: number };
  let second: { expense_id: string; revision_id: string; row_version: number };
  let base: { pending: number; month: number };
  let receiptId: string;

  it('reads the starting totals so later checks are exact differences', async () => {
    const s = await call(w.c.owner, 'expense_summary', { p_workspace: w.c.workspaceId });
    base = { pending: Number(s.pending_total), month: Number(s.month_total) };
    expect(Number.isInteger(base.pending) && Number.isInteger(base.month)).toBe(true);
  });

  it('refuses a claim with no amount, no receipt and no reason, or a future date', async () => {
    await expectRefused(w.c.helper1.rpc('submit_expense', claim(w.c.workspaceId, { p_amount_centavos: 0 })), 'invalid_amount', 400);
    await expectRefused(w.c.helper1.rpc('submit_expense', claim(w.c.workspaceId, { p_no_receipt_reason: '' })), 'receipt_or_reason_required', 400);
    await expectRefused(w.c.helper1.rpc('submit_expense', claim(w.c.workspaceId, { p_purchase_date: '2999-01-01' })), 'invalid_purchase_date', 400);
    await expectRefused(w.c.helper1.rpc('submit_expense', claim(w.c.workspaceId, { p_category: 'yachts' })), 'invalid_category', 400);
  });

  it('a helper cannot record a household expense, only their own reimbursement', async () => {
    await expectRefused(w.c.helper1.rpc('submit_expense', claim(w.c.workspaceId, { p_kind: 'household' })), 'owner_only', 403);
  });

  it('a helper submits a claim with a private receipt photo', async () => {
    receiptId = await uploadPhoto(w.c.helper1, w.c.workspaceId, 'receipt', null);
    const args = claim(w.c.workspaceId, { p_receipt_ids: [receiptId], p_no_receipt_reason: null });
    first = await call(w.c.helper1, 'submit_expense', args);
    expect(first).toMatchObject({ status: 'pending', row_version: 1, replayed: false });

    // The same request again creates nothing new.
    const again = await call(w.c.helper1, 'submit_expense', args);
    expect(again).toMatchObject({ expense_id: first.expense_id, replayed: true });
    // The same key with a different amount is refused, not silently accepted.
    await expectRefused(w.c.helper1.rpc('submit_expense', { ...args, p_amount_centavos: 99900 }), 'idempotency_key_reused', 409);
  });

  it('a receipt cannot be attached to two claims', async () => {
    await expectRefused(w.c.helper1.rpc('submit_expense', claim(w.c.workspaceId, { p_receipt_ids: [receiptId], p_no_receipt_reason: null })), 'photo_not_ready', 422);
  });

  it('only the submitter and the owner can see the claim or its receipt', async () => {
    const mine = await w.c.helper1.from('expenses').select('id').eq('id', first.expense_id);
    expect(mine.data).toHaveLength(1);
    const owners = await w.c.owner.from('expense_revisions').select('amount_centavos').eq('expense_id', first.expense_id);
    expect(owners.data?.[0]?.amount_centavos).toBe(85000);

    for (const stranger of [w.c.helper2, w.d.owner, w.d.helper1]) {
      const seen = await stranger.from('expenses').select('id').eq('id', first.expense_id);
      expect(seen.data).toEqual([]);
      const revisions = await stranger.from('expense_revisions').select('id').eq('expense_id', first.expense_id);
      expect(revisions.data).toEqual([]);
      const link = await stranger.storage.from('household-media').createSignedUrl(await objectPath(admin, receiptId), 60);
      expect(link.error).toBeTruthy();
    }
    const ownerLink = await w.c.owner.storage.from('household-media').createSignedUrl(await objectPath(admin, receiptId), 60);
    expect(ownerLink.error).toBeNull();
  });

  it('pending totals add up exactly (850 + 400 = 1,250)', async () => {
    second = await call(w.c.helper2, 'submit_expense', claim(w.c.workspaceId, { p_amount_centavos: 40000, p_description: 'Pamasahe' , p_category: 'transport' }));
    const s = await call(w.c.owner, 'expense_summary', { p_workspace: w.c.workspaceId });
    expect(Number(s.pending_total) - base.pending).toBe(125000);
    expect(Number(s.month_total) - base.month).toBe(0);
  });

  it('household totals are owner-only; reviewing is owner-only', async () => {
    await expectRefused(w.c.helper1.rpc('expense_summary', { p_workspace: w.c.workspaceId }), 'owner_only', 403);
    await expectRefused(w.d.owner.rpc('expense_summary', { p_workspace: w.c.workspaceId }), 'not_found');
    const review = { p_expense: first.expense_id, p_revision: first.revision_id, p_expected_version: 1, p_decision: 'approve', p_reason: null };
    await expectRefused(w.c.helper1.rpc('review_expense', review), 'owner_only', 403);
    await expectRefused(w.c.helper2.rpc('review_expense', review), 'not_found', 404);
    await expectRefused(w.d.owner.rpc('review_expense', review), 'not_found', 404);
  });

  it('a correction needs a reason, then only the newest revision can be reviewed', async () => {
    const sendBack = { p_expense: second.expense_id, p_revision: second.revision_id, p_expected_version: 1, p_decision: 'request_correction' };
    await expectRefused(w.c.owner.rpc('review_expense', { ...sendBack, p_reason: ' ' }), 'reason_required', 400);
    const back = await call(w.c.owner, 'review_expense', { ...sendBack, p_reason: 'Pakilagay ang petsa ng biyahe' });
    expect(back).toMatchObject({ status: 'needs_correction', row_version: 2 });

    // Someone else cannot correct it; the submitter can, with the current version.
    const fix = claim(w.c.workspaceId, { p_expense: second.expense_id, p_expected_version: 2, p_amount_centavos: 40000, p_description: 'Pamasahe papuntang palengke', p_category: 'transport' });
    await expectRefused(w.c.helper1.rpc('submit_expense', fix), 'not_found', 404);
    await expectRefused(w.c.helper2.rpc('submit_expense', { ...fix, p_expected_version: 1 }), 'stale_version', 409);
    const resent = await call(w.c.helper2, 'submit_expense', fix);
    expect(resent).toMatchObject({ status: 'pending', row_version: 3, replayed: false });

    // The owner still has the old revision on screen: refused.
    await expectRefused(
      w.c.owner.rpc('review_expense', { p_expense: second.expense_id, p_revision: second.revision_id, p_expected_version: 3, p_decision: 'approve', p_reason: null }),
      'not_current_revision', 409,
    );
    second = { expense_id: second.expense_id, revision_id: resent.revision_id, row_version: 3 };
    const revisions = await w.c.owner.from('expense_revisions').select('revision_no').eq('expense_id', second.expense_id).order('revision_no');
    expect(revisions.data?.map((r) => r.revision_no)).toEqual([1, 2]);
  });

  it('approving moves the amount from pending to spending, once', async () => {
    const approve = { p_expense: first.expense_id, p_revision: first.revision_id, p_expected_version: 1, p_decision: 'approve', p_reason: null };
    expect(await call(w.c.owner, 'review_expense', approve)).toMatchObject({ status: 'approved', row_version: 2, replayed: false });
    expect(await call(w.c.owner, 'review_expense', approve)).toMatchObject({ status: 'approved', replayed: true });

    const s = await call(w.c.owner, 'expense_summary', { p_workspace: w.c.workspaceId });
    expect(Number(s.pending_total) - base.pending).toBe(40000);
    expect(Number(s.month_total) - base.month).toBe(85000);
    // The weekly buckets always add up to the month total.
    const weeks = (s.weeks as { total: string }[]).reduce((sum, wk) => sum + Number(wk.total), 0);
    expect(weeks).toBe(Number(s.month_total));
  });

  it('marking paid records one settlement and does not count the amount again', async () => {
    const pay = { p_expense: first.expense_id, p_expected_version: 2, p_paid_on: today, p_method: 'gcash', p_reference: 'Ref 0001', p_idempotency_key: key() };
    await expectRefused(w.c.helper1.rpc('settle_expense', pay), 'owner_only', 403);
    await expectRefused(w.c.owner.rpc('settle_expense', { ...pay, p_method: 'barter' }), 'invalid_method', 400);
    expect(await call(w.c.owner, 'settle_expense', pay)).toMatchObject({ status: 'paid', row_version: 3, replayed: false });
    expect(await call(w.c.owner, 'settle_expense', pay)).toMatchObject({ status: 'paid', replayed: true });
    await expectRefused(w.c.owner.rpc('settle_expense', { ...pay, p_method: 'cash' }), 'idempotency_key_reused', 409);
    await expectRefused(w.c.owner.rpc('settle_expense', { ...pay, p_reference: 'Changed reference' }), 'idempotency_key_reused', 409);
    await expectRefused(w.c.owner.rpc('settle_expense', { ...pay, p_paid_on: null }), 'idempotency_key_reused', 409);
    await expectRefused(w.c.owner.rpc('settle_expense', { ...pay, p_expected_version: 3, p_idempotency_key: key() }), 'already_paid', 409);

    const rows = await w.c.owner.from('expense_settlements').select('kind, amount_centavos').eq('expense_id', first.expense_id);
    expect(rows.data).toEqual([{ kind: 'payment', amount_centavos: 85000 }]);
    const s = await call(w.c.owner, 'expense_summary', { p_workspace: w.c.workspaceId });
    expect(Number(s.month_total) - base.month).toBe(85000);
  });

  it('an unapproved expense cannot be paid; a declined one leaves spending alone', async () => {
    await expectRefused(
      w.c.owner.rpc('settle_expense', { p_expense: second.expense_id, p_expected_version: 3, p_paid_on: today, p_method: 'cash', p_reference: null, p_idempotency_key: key() }),
      'invalid_transition', 409,
    );
    const declined = await call(w.c.owner, 'review_expense', { p_expense: second.expense_id, p_revision: second.revision_id, p_expected_version: 3, p_decision: 'decline', p_reason: 'Hindi ito gastos ng bahay' });
    expect(declined.status).toBe('declined');
    const s = await call(w.c.owner, 'expense_summary', { p_workspace: w.c.workspaceId });
    expect(Number(s.pending_total) - base.pending).toBe(0);
    expect(Number(s.month_total) - base.month).toBe(85000);
  });

  it('voiding a paid expense keeps the payment and adds a reversal', async () => {
    await expectRefused(w.c.owner.rpc('void_expense', { p_expense: first.expense_id, p_expected_version: 3, p_reason: '' }), 'reason_required', 400);
    await expectRefused(w.c.helper1.rpc('void_expense', { p_expense: first.expense_id, p_expected_version: 3, p_reason: 'x' }), 'owner_only', 403);
    const voided = await call(w.c.owner, 'void_expense', { p_expense: first.expense_id, p_expected_version: 3, p_reason: 'Mali ang halaga, gagawa ng bago' });
    expect(voided).toMatchObject({ status: 'voided', row_version: 4 });

    const rows = await w.c.owner.from('expense_settlements').select('kind').eq('expense_id', first.expense_id).order('created_at');
    expect(rows.data?.map((r) => r.kind)).toEqual(['payment', 'reversal']);
    const s = await call(w.c.owner, 'expense_summary', { p_workspace: w.c.workspaceId });
    expect(Number(s.month_total) - base.month).toBe(0);
  });

  it('submitted revisions and settlements cannot be rewritten, even with the service key', async () => {
    const edit = await admin.from('expense_revisions').update({ amount_centavos: 1 }).eq('id', first.revision_id);
    expect(edit.error).toBeTruthy();
    const wipe = await admin.from('expense_settlements').delete().eq('expense_id', first.expense_id);
    expect(wipe.error).toBeTruthy();
    const direct = await w.c.helper1.from('expenses').update({ status: 'paid' }).eq('id', first.expense_id).select();
    expect(direct.data ?? []).toEqual([]);
  });

  it('the owner can record a household expense, which still needs explicit approval', async () => {
    const made = await call(w.c.owner, 'submit_expense', claim(w.c.workspaceId, { p_kind: 'household', p_amount_centavos: 150050, p_category: 'utilities', p_description: 'Kuryente' }));
    expect(made.status).toBe('pending');
    const before = await call(w.c.owner, 'expense_summary', { p_workspace: w.c.workspaceId });
    await call(w.c.owner, 'review_expense', { p_expense: made.expense_id, p_revision: made.revision_id, p_expected_version: 1, p_decision: 'approve', p_reason: null });
    const after = await call(w.c.owner, 'expense_summary', { p_workspace: w.c.workspaceId });
    expect(Number(after.month_total) - Number(before.month_total)).toBe(150050);
    // The helpers of the same household do not see it.
    const seen = await w.c.helper1.from('expenses').select('id').eq('id', made.expense_id);
    expect(seen.data).toEqual([]);
  });
});
