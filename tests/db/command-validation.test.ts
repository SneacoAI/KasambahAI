import { expect, it } from 'vitest';

import { call, expectRefused, key, manilaToday, moduleWorld } from './helpers';

it('explicit same-day edits update an unsubmitted one-time chore without creating a second occurrence', async () => {
  const { c } = await moduleWorld();
  const today = manilaToday();
  const args = {
    p_title: 'Synthetic same-day edit', p_instructions: '',
    p_assignee: c.helper1Membership, p_recurrence: 'once', p_once_date: today,
    p_due_time: '23:30', p_photo_required: false, p_review_required: false,
  };
  const made = await call(c.owner, 'create_task', {
    ...args, p_workspace: c.workspaceId, p_idempotency_key: key(),
  });
  const before = await c.owner.from('occurrences').select('id').eq('task_id', made.task_id).single();
  expect(before.error).toBeNull();
  const task = await c.owner.from('tasks').select('row_version').eq('id', made.task_id).single();
  expect(task.error).toBeNull();
  await call(c.owner, 'update_task', {
    ...args, p_task: made.task_id, p_expected_version: task.data!.row_version,
    p_effective_from: today, p_title: 'Synthetic edited today', p_instructions: 'Updated instructions',
  });
  const after = await c.helper1.from('occurrences').select('id, title, instructions')
    .eq('task_id', made.task_id);
  expect(after.error).toBeNull();
  expect(after.data).toEqual([{ id: before.data!.id, title: 'Synthetic edited today', instructions: 'Updated instructions' }]);
});

it('missing chore versions and review identities cannot bypass concurrency checks', async () => {
  const { c } = await moduleWorld();
  const made = await call(c.owner, 'create_task', {
    p_workspace: c.workspaceId, p_title: 'Synthetic validation chore', p_instructions: '',
    p_assignee: c.helper1Membership, p_recurrence: 'daily', p_due_time: '23:30',
    p_photo_required: false, p_review_required: true, p_idempotency_key: key(),
  });
  const { data: occ, error } = await c.owner.from('occurrences').select('id, row_version')
    .eq('task_id', made.task_id).eq('local_date', manilaToday()).single();
  expect(error).toBeNull();
  const submit = { p_occurrence: occ!.id, p_expected_version: occ!.row_version, p_attachment_ids: [], p_idempotency_key: key() };
  await expectRefused(c.helper1.rpc('submit_occurrence', { ...submit, p_expected_version: null }), 'stale_version', 409);
  await expectRefused(c.owner.rpc('archive_task', { p_task: made.task_id, p_expected_version: null }), 'stale_version', 409);
  await expectRefused(c.owner.rpc('update_task', {
    p_task: made.task_id, p_expected_version: null, p_title: 'Changed', p_instructions: '',
    p_assignee: c.helper1Membership, p_recurrence: 'daily', p_due_time: '23:30',
  }), 'stale_version', 409);
  await expectRefused(c.helper1.rpc('report_issue', {
    p_occurrence: occ!.id, p_expected_version: null, p_reason: 'Synthetic issue', p_idempotency_key: key(),
  }), 'stale_version', 409);
  await expectRefused(c.owner.rpc('occurrence_action', {
    p_occurrence: occ!.id, p_expected_version: null, p_action: 'skip', p_reason: 'Synthetic check',
  }), 'stale_version', 409);
  const sent = await call(c.helper1, 'submit_occurrence', submit);
  expect(await call(c.helper1, 'submit_occurrence', submit)).toMatchObject({ replayed: true });
  await expectRefused(c.helper1.rpc('submit_occurrence', { ...submit, p_note: 'Changed note' }), 'idempotency_key_reused', 409);
  await expectRefused(c.helper1.rpc('submit_occurrence', { ...submit, p_attachment_ids: [key()] }), 'idempotency_key_reused', 409);
  const review = { p_occurrence: occ!.id, p_expected_version: sent.row_version, p_submission: sent.submission_id, p_decision: 'approve' };
  await expectRefused(c.owner.rpc('review_occurrence', { ...review, p_expected_version: null }), 'stale_version', 409);
  await expectRefused(c.owner.rpc('review_occurrence', { ...review, p_submission: null }), 'not_current_submission', 409);
  await expectRefused(c.owner.rpc('review_occurrence', { ...review, p_decision: null }), 'unknown_action', 400);
  expect(await call(c.owner, 'review_occurrence', review)).toMatchObject({ status: 'completed' });
  const { data: next } = await c.owner.from('occurrences').select('id, row_version').eq('task_id', made.task_id)
    .gt('local_date', manilaToday()).order('local_date').limit(1).single();
  const issue = { p_occurrence: next!.id, p_expected_version: next!.row_version, p_reason: 'Synthetic blocker', p_idempotency_key: key() };
  await call(c.helper1, 'report_issue', issue);
  expect(await call(c.helper1, 'report_issue', issue)).toMatchObject({ replayed: true });
  await expectRefused(c.helper1.rpc('report_issue', { ...issue, p_reason: 'Different blocker' }), 'idempotency_key_reused', 409);
  await expectRefused(c.owner.rpc('report_issue', issue), 'idempotency_key_reused', 409);
});
