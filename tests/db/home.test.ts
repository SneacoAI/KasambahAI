/**
 * Integrated Home counts and in-app reminders. Runs against the local Supabase stack.
 */
import { execSync } from 'node:child_process';
import { beforeAll, describe, expect, it } from 'vitest';

import { call, expectRefused, key, type ModuleWorld, moduleWorld } from './helpers';

let w: ModuleWorld;
const sql = (statement: string) => execSync(`docker exec supabase_db_kasambahai psql -U postgres -d postgres -At -c "${statement}"`, { encoding: 'utf8' }).trim();

/** Date and clock time in Manila a few minutes from now. */
function manilaIn(minutes: number): { date: string; time: string } {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Manila', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(new Date(Date.now() + minutes * 60_000));
  const get = (type: string) => parts.find((p) => p.type === type)!.value;
  return { date: `${get('year')}-${get('month')}-${get('day')}`, time: `${get('hour') === '24' ? '00' : get('hour')}:${get('minute')}` };
}

beforeAll(async () => {
  w = await moduleWorld();
});

describe('home and reminders', () => {
  it('Home counts are the module counts, and are owner-only', async () => {
    const [overview, expenses, pantry, kids] = await Promise.all([
      call(w.c.owner, 'household_overview', { p_workspace: w.c.workspaceId }),
      call(w.c.owner, 'expense_summary', { p_workspace: w.c.workspaceId }),
      call(w.c.owner, 'pantry_summary', { p_workspace: w.c.workspaceId }),
      call(w.c.owner, 'kids_summary', { p_workspace: w.c.workspaceId }),
    ]);
    expect(overview.expenses_pending_count).toBe(expenses.pending_count);
    expect(overview.expenses_pending_total).toBe(expenses.pending_total);
    expect(overview.low_stock).toBe(pantry.low_stock);
    expect(overview.shopping_open).toBe(pantry.shopping_open);
    expect(overview.events_today).toBe(kids.events_today);
    await expectRefused(w.c.helper1.rpc('household_overview', { p_workspace: w.c.workspaceId }), 'owner_only', 403);
    await expectRefused(w.d.owner.rpc('household_overview', { p_workspace: w.c.workspaceId }), 'not_found');
  });

  it('a chore due soon reminds the assigned helper once, with generic text', async () => {
    const soon = manilaIn(12);
    const task = await call(w.c.owner, 'create_task', {
      p_workspace: w.c.workspaceId, p_title: 'Sikretong gawain', p_instructions: '', p_assignee: w.c.helper1Membership,
      p_recurrence: 'once', p_due_time: soon.time, p_once_date: soon.date, p_photo_required: false, p_review_required: false,
      p_reference_ids: [], p_idempotency_key: key(),
    });
    const occurrence = sql(`select id from public.occurrences where task_id = '${task.task_id}'`);
    sql('select app.send_reminders()');
    const mine = await w.c.helper1.from('notifications').select('kind, summary').eq('source_id', occurrence).eq('kind', 'chore_due_soon');
    expect(mine.data).toEqual([{ kind: 'chore_due_soon', summary: 'A chore is due soon' }]);
    // Nothing about the chore itself is in the notification.
    expect(JSON.stringify(mine.data)).not.toContain('Sikretong');

    // Running the job again does not repeat it, and nobody else received it.
    expect(sql('select app.send_reminders()')).toBe('0');
    for (const other of [w.c.helper2, w.c.owner, w.d.owner]) {
      expect((await other.from('notifications').select('id').eq('source_id', occurrence).eq('kind', 'chore_due_soon')).data).toEqual([]);
    }
  });

  it('the reminder job cannot be run by a signed-in person', async () => {
    const res = await w.c.owner.rpc('send_reminders');
    expect(res.error).toBeTruthy();
  });
});
