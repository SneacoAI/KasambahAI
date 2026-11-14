-- Integrated Home counts and in-app reminders.
--
--   * Home counts come from the same functions the module screens use, so a number on
--     Home always matches the list it opens.
--   * Reminders are rows in the in-app inbox. Their text is generic: nothing about a
--     chore, a child or an amount is written into a notification.
--   * No push delivery exists yet. Nothing here claims a message left the device.

create function public.household_overview(p_workspace uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_expenses jsonb;
begin
  perform app.require_owner(p_workspace);
  v_expenses := public.expense_summary(p_workspace, null);
  return jsonb_build_object(
    'expenses_pending_count', v_expenses -> 'pending_count',
    'expenses_pending_total', v_expenses -> 'pending_total',
    'expenses_unpaid_count', v_expenses -> 'unpaid_count',
    'expenses_month_total', v_expenses -> 'month_total'
  ) || public.pantry_summary(p_workspace) || public.kids_summary(p_workspace);
end;
$$;

-- Runs every five minutes. Each reminder is written once: the dedupe key stops repeats.
create function app.send_reminders()
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row record;
  v_before bigint;
  v_after bigint;
begin
  select count(*) into v_before from public.notifications;

  -- A chore due within the next 30 minutes: tell the person doing it.
  for v_row in
    select o.id, o.workspace_id, m.user_id
    from public.occurrences o
    join public.memberships m on m.id = o.assignee_membership_id and m.status = 'active'
    where o.status in ('pending', 'redo_requested') and o.due_at > now() and o.due_at <= now() + interval '30 minutes'
  loop
    insert into public.notifications (workspace_id, recipient_user_id, kind, summary, source_type, source_id, dedupe_key)
    values (v_row.workspace_id, v_row.user_id, 'chore_due_soon', 'A chore is due soon', 'occurrence', v_row.id, 'due-soon:' || v_row.id::text)
    on conflict (recipient_user_id, dedupe_key) do nothing;
  end loop;

  -- A chore more than an hour late: tell the owners.
  for v_row in
    select o.id, o.workspace_id, m.user_id
    from public.occurrences o
    join public.memberships m on m.workspace_id = o.workspace_id and m.role = 'owner' and m.status = 'active'
    where o.status in ('pending', 'redo_requested') and o.due_at <= now() - interval '1 hour' and o.due_at > now() - interval '1 day'
  loop
    insert into public.notifications (workspace_id, recipient_user_id, kind, summary, source_type, source_id, dedupe_key)
    values (v_row.workspace_id, v_row.user_id, 'chore_overdue', 'A chore is late', 'occurrence', v_row.id, 'overdue:' || v_row.id::text)
    on conflict (recipient_user_id, dedupe_key) do nothing;
  end loop;

  -- A Kids task starting within the next 20 minutes: tell the person assigned.
  for v_row in
    select o.id, o.workspace_id, m.user_id
    from public.child_event_occurrences o
    join public.memberships m on m.id = o.assignee_membership_id and m.status = 'active'
    where o.status = 'scheduled' and o.starts_at > now() and o.starts_at <= now() + interval '20 minutes'
  loop
    insert into public.notifications (workspace_id, recipient_user_id, kind, summary, source_type, source_id, dedupe_key)
    values (v_row.workspace_id, v_row.user_id, 'kids_due_soon', 'A Kids task starts soon', 'child_event_occurrence', v_row.id, 'kids-soon:' || v_row.id::text)
    on conflict (recipient_user_id, dedupe_key) do nothing;
  end loop;

  select count(*) into v_after from public.notifications;
  return (v_after - v_before)::int;
end;
$$;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('kasambahai-reminders', '*/5 * * * *', 'select app.send_reminders()');
  end if;
end;
$$;

revoke all on function public.household_overview(uuid) from public, anon;
grant execute on function public.household_overview(uuid) to authenticated;
revoke all on all functions in schema app from public, anon;
grant execute on all functions in schema app to authenticated, service_role;
