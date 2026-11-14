/**
 * Kids: private-by-default records, minimum-data assignments, acknowledgment that is
 * never a dose record, and a plan whose edits do not rewrite the past.
 * Runs against the local Supabase stack. All names are synthetic.
 */
import { beforeAll, describe, expect, it } from 'vitest';

import { addDays, adminClient, call, expectRefused, key, manilaToday, type ModuleWorld, moduleWorld } from './helpers';

const today = manilaToday();
const tomorrow = addDays(today, 1);
const admin = adminClient();
let w: ModuleWorld;

const event = (childId: string, over: Record<string, unknown> = {}) => ({
  p_child: childId,
  p_series: null,
  p_expected_version: null,
  p_kind: 'school',
  p_title: 'Sundo sa school',
  p_instructions: 'Gate 2. Dalhin ang payong.',
  p_recurrence: 'daily',
  p_once_date: null,
  p_weekdays: null,
  p_time: '15:30',
  p_assignee: null,
  p_linked_record: null,
  p_idempotency_key: key(),
  ...over,
});
const occurrence = async (seriesId: string, date: string) =>
  (await admin.from('child_event_occurrences').select('id, title, status, row_version, child_name, assignee_membership_id').eq('series_id', seriesId).eq('local_date', date).single()).data!;

beforeAll(async () => {
  w = await moduleWorld();
});

describe('kids', () => {
  let child: string;
  let pickup: { series_id: string; row_version: number };
  let medicineNote: string;
  let medicineEvent: string;

  it('only the owner adds a child, and helpers cannot read profiles', async () => {
    await expectRefused(w.c.helper1.rpc('save_child', { p_workspace: w.c.workspaceId, p_child: null, p_expected_version: null, p_name: 'X', p_grade: null, p_school: null }), 'owner_only', 403);
    child = (await call(w.c.owner, 'save_child', { p_workspace: w.c.workspaceId, p_child: null, p_expected_version: null, p_name: 'Migo Mercado', p_grade: 'Grade 2', p_school: 'Mababang Paaralan ng San Roque' })).child_id;
    for (const other of [w.c.helper1, w.c.helper2, w.d.owner, w.d.helper1]) {
      expect((await other.from('children').select('id').eq('id', child)).data).toEqual([]);
    }
  });

  it('an assigned helper sees the event with a first name and its instructions, and nothing else', async () => {
    pickup = await call(w.c.owner, 'save_child_event', event(child, { p_assignee: w.c.helper1Membership }));
    medicineNote = (await call(w.c.owner, 'save_child_record', { p_child: child, p_record: null, p_expected_version: null, p_tab: 'medicine', p_title: 'Vitamins pagkatapos ng almusal', p_body: 'Isang kutsarita ayon sa bilin ng magulang.', p_time: '07:30', p_shared_with: [] })).record_id;

    const mine = await w.c.helper1.from('child_event_occurrences').select('child_name, title, instructions, local_date').eq('series_id', pickup.series_id).eq('local_date', today);
    expect(mine.data).toEqual([{ child_name: 'Migo', title: 'Sundo sa school', instructions: 'Gate 2. Dalhin ang payong.', local_date: today }]);

    // Not the profile, not the plan definition, not the medicine note.
    expect((await w.c.helper1.from('children').select('id')).data).toEqual([]);
    expect((await w.c.helper1.from('child_event_series').select('id')).data).toEqual([]);
    expect((await w.c.helper1.from('child_records').select('id').eq('id', medicineNote)).data).toEqual([]);
    for (const other of [w.c.helper2, w.d.owner, w.d.helper1]) {
      expect((await other.from('child_event_occurrences').select('id').eq('series_id', pickup.series_id)).data).toEqual([]);
      expect((await other.from('child_records').select('id').eq('id', medicineNote)).data).toEqual([]);
    }
  });

  it('helpers cannot write records or the plan', async () => {
    await expectRefused(w.c.helper1.rpc('save_child_record', { p_child: child, p_record: null, p_expected_version: null, p_tab: 'notes', p_title: 'x', p_body: '', p_time: null, p_shared_with: [] }), 'owner_only', 403);
    await expectRefused(w.c.helper1.rpc('save_child_event', event(child)), 'owner_only', 403);
    await expectRefused(w.d.owner.rpc('save_child_event', event(child)), 'not_found', 404);
  });

  it('only the assigned helper can complete it; the same tap twice counts once', async () => {
    const occ = await occurrence(pickup.series_id, today);
    await expectRefused(w.c.helper2.rpc('complete_child_event', { p_occurrence: occ.id, p_expected_version: occ.row_version, p_note: '' }), 'not_found', 404);
    await expectRefused(w.c.helper1.rpc('complete_child_event', { p_occurrence: occ.id, p_expected_version: occ.row_version + 5, p_note: '' }), 'stale_version', 409);
    const done = await call(w.c.helper1, 'complete_child_event', { p_occurrence: occ.id, p_expected_version: occ.row_version, p_note: 'Nakauwi na po.' });
    expect(done).toMatchObject({ status: 'done', replayed: false });
    expect(await call(w.c.helper1, 'complete_child_event', { p_occurrence: occ.id, p_expected_version: occ.row_version, p_note: '' })).toMatchObject({ status: 'done', replayed: true });
  });

  it('editing the plan changes tomorrow, not the day already done', async () => {
    const edited = await call(w.c.owner, 'save_child_event', event(child, { p_series: pickup.series_id, p_expected_version: pickup.row_version, p_title: 'Sundo sa school at meryenda', p_time: '16:00', p_assignee: w.c.helper1Membership }));
    expect(edited.row_version).toBe(2);
    expect((await occurrence(pickup.series_id, today)).title).toBe('Sundo sa school');
    expect((await occurrence(pickup.series_id, today)).status).toBe('done');
    expect((await occurrence(pickup.series_id, tomorrow)).title).toBe('Sundo sa school at meryenda');
    // Saving from an old screen is refused.
    await expectRefused(w.c.owner.rpc('save_child_event', event(child, { p_series: pickup.series_id, p_expected_version: 1 })), 'stale_version', 409);
  });

  it('reopening is owner-only and needs a reason', async () => {
    const occ = await occurrence(pickup.series_id, today);
    await expectRefused(w.c.helper1.rpc('reopen_child_event', { p_occurrence: occ.id, p_expected_version: occ.row_version, p_reason: 'x' }), 'owner_only', 403);
    await expectRefused(w.c.owner.rpc('reopen_child_event', { p_occurrence: occ.id, p_expected_version: occ.row_version, p_reason: ' ' }), 'invalid_reason', 400);
    expect((await call(w.c.owner, 'reopen_child_event', { p_occurrence: occ.id, p_expected_version: occ.row_version, p_reason: 'Maling araw ang na-tap' })).status).toBe('scheduled');
  });

  it('a medicine reminder is acknowledged, never marked as given', async () => {
    medicineEvent = (await call(w.c.owner, 'save_child_event', event(child, { p_kind: 'medicine', p_title: 'Paalala: vitamins', p_instructions: 'Tingnan ang bilin sa Medicine.', p_time: '07:30', p_assignee: w.c.helper1Membership, p_linked_record: medicineNote }))).series_id;
    const occ = await occurrence(medicineEvent, today);
    const ack = await call(w.c.helper1, 'complete_child_event', { p_occurrence: occ.id, p_expected_version: occ.row_version, p_note: '' });
    expect(ack.status).toBe('acknowledged');
    expect((await occurrence(medicineEvent, today)).status).toBe('acknowledged');
  });

  it('a record reaches a helper only when shared, and leaves when the share is removed', async () => {
    // Being assigned the reminder did not expose the note.
    expect((await w.c.helper1.from('child_records').select('id').eq('id', medicineNote)).data).toEqual([]);
    await expectRefused(
      w.c.owner.rpc('save_child_record', { p_child: child, p_record: medicineNote, p_expected_version: 1, p_tab: 'medicine', p_title: 'Vitamins', p_body: '', p_time: null, p_shared_with: [w.d.helper1Membership] }),
      'assignee_not_available', 400,
    );
    const shared = await call(w.c.owner, 'save_child_record', { p_child: child, p_record: medicineNote, p_expected_version: 1, p_tab: 'medicine', p_title: 'Vitamins pagkatapos ng almusal', p_body: 'Isang kutsarita ayon sa bilin ng magulang.', p_time: '07:30', p_shared_with: [w.c.helper1Membership] });
    expect((await w.c.helper1.from('child_records').select('title').eq('id', medicineNote)).data).toHaveLength(1);
    expect((await w.c.helper2.from('child_records').select('id').eq('id', medicineNote)).data).toEqual([]);
    // Edit history stays with the owner.
    expect((await w.c.owner.from('child_record_versions').select('version_no').eq('record_id', medicineNote)).data).toHaveLength(2);
    expect((await w.c.helper1.from('child_record_versions').select('id').eq('record_id', medicineNote)).data).toEqual([]);

    await call(w.c.owner, 'save_child_record', { p_child: child, p_record: medicineNote, p_expected_version: shared.row_version, p_tab: 'medicine', p_title: 'Vitamins pagkatapos ng almusal', p_body: 'Isang kutsarita ayon sa bilin ng magulang.', p_time: '07:30', p_shared_with: [] });
    expect((await w.c.helper1.from('child_records').select('id').eq('id', medicineNote)).data).toEqual([]);
  });

  it('reassigning moves future days to the new helper and away from the old one', async () => {
    const series = (await admin.from('child_event_series').select('row_version').eq('id', pickup.series_id).single()).data!;
    await call(w.c.owner, 'save_child_event', event(child, { p_series: pickup.series_id, p_expected_version: series.row_version, p_title: 'Sundo sa school at meryenda', p_time: '16:00', p_assignee: w.c.helper2Membership }));
    expect((await w.c.helper1.from('child_event_occurrences').select('id').eq('series_id', pickup.series_id).eq('local_date', tomorrow)).data).toEqual([]);
    expect((await w.c.helper2.from('child_event_occurrences').select('id').eq('series_id', pickup.series_id).eq('local_date', tomorrow)).data).toHaveLength(1);
  });

  it('the Home count and the timeline refer to the same occurrences', async () => {
    const summary = await call(w.c.owner, 'kids_summary', { p_workspace: w.c.workspaceId });
    const rows = await w.c.owner.from('child_event_occurrences').select('id, status').eq('workspace_id', w.c.workspaceId).eq('local_date', today).neq('status', 'cancelled');
    expect(summary.events_today).toBe(rows.data!.length);
    expect(summary.events_open_today).toBe(rows.data!.filter((r) => r.status === 'scheduled').length);
    await expectRefused(w.c.helper1.rpc('kids_summary', { p_workspace: w.c.workspaceId }), 'owner_only', 403);
  });

  it('archiving a child cancels what is still planned and keeps what happened', async () => {
    const before = (await admin.from('children').select('row_version').eq('id', child).single()).data!;
    await expectRefused(w.c.helper1.rpc('archive_child', { p_child: child, p_expected_version: before.row_version }), 'owner_only', 403);
    await call(w.c.owner, 'archive_child', { p_child: child, p_expected_version: before.row_version });
    expect((await occurrence(medicineEvent, today)).status).toBe('acknowledged');
    expect((await occurrence(pickup.series_id, tomorrow)).status).toBe('cancelled');
    expect((await w.c.helper2.from('child_event_occurrences').select('id').eq('series_id', pickup.series_id).eq('local_date', tomorrow)).data).toEqual([]);
    const direct = await w.c.owner.from('child_event_occurrences').update({ status: 'done' }).eq('series_id', pickup.series_id).select();
    expect(direct.data ?? []).toEqual([]);
  });
});
