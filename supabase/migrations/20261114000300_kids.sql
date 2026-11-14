-- Kids (Phase 1: profiles, a schedule, and four kinds of owner-written record).
--
-- Rules carried by this migration:
--   * Child records are private to the owner unless shared with a named helper.
--   * A helper sees only the events assigned to them, with the child's first name and the
--     instructions written for that event: not the profile, not the other tabs.
--   * A medicine reminder is acknowledged, never "given". Nothing here records a dose.
--   * A recurring activity is one definition; each day is its own occurrence, so editing
--     the plan never rewrites a day that already happened.
--   * Only owner-written content is stored. The system suggests nothing.

create table public.children (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete restrict,
  name text not null,
  grade text,
  school text,
  archived_at timestamptz,
  row_version int not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index children_workspace_idx on public.children (workspace_id) where archived_at is null;

create table public.child_records (
  id uuid primary key default gen_random_uuid(),
  child_id uuid not null references public.children (id) on delete restrict,
  workspace_id uuid not null references public.workspaces (id) on delete restrict,
  tab text not null check (tab in ('school', 'meals', 'medicine', 'notes')),
  title text not null,
  body text not null default '',
  time_of_day time,
  author_membership_id uuid not null references public.memberships (id) on delete restrict,
  archived_at timestamptz,
  row_version int not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index child_records_child_idx on public.child_records (child_id, tab) where archived_at is null;

-- Every saved wording of a record is kept.
create table public.child_record_versions (
  id uuid primary key default gen_random_uuid(),
  record_id uuid not null references public.child_records (id) on delete restrict,
  version_no int not null,
  title text not null,
  body text not null,
  time_of_day time,
  edited_by_membership uuid not null references public.memberships (id) on delete restrict,
  created_at timestamptz not null default now(),
  unique (record_id, version_no)
);
create trigger child_record_versions_append_only before update or delete on public.child_record_versions
  for each row execute function app.forbid_mutation();

create table public.child_record_shares (
  record_id uuid not null references public.child_records (id) on delete cascade,
  membership_id uuid not null references public.memberships (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (record_id, membership_id)
);

create table public.child_event_series (
  id uuid primary key default gen_random_uuid(),
  child_id uuid not null references public.children (id) on delete restrict,
  workspace_id uuid not null references public.workspaces (id) on delete restrict,
  kind text not null check (kind in ('activity', 'school', 'meal', 'medicine')),
  title text not null,
  instructions text not null default '',
  recurrence text not null check (recurrence in ('once', 'daily', 'weekly')),
  once_date date,
  weekdays smallint[],
  start_time time not null,
  assignee_membership_id uuid references public.memberships (id) on delete set null,
  linked_record_id uuid references public.child_records (id) on delete set null,
  archived_at timestamptz,
  row_version int not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((recurrence = 'once') = (once_date is not null)),
  check ((recurrence = 'weekly') = (weekdays is not null and cardinality(weekdays) > 0))
);

create table public.child_event_occurrences (
  id uuid primary key default gen_random_uuid(),
  series_id uuid not null references public.child_event_series (id) on delete restrict,
  child_id uuid not null references public.children (id) on delete restrict,
  workspace_id uuid not null references public.workspaces (id) on delete restrict,
  local_date date not null,
  start_time time not null,
  starts_at timestamptz not null,
  -- Snapshots: what the assigned person needs, and nothing else about the child.
  child_name text not null,
  kind text not null,
  title text not null,
  instructions text not null default '',
  assignee_membership_id uuid references public.memberships (id) on delete set null,
  status text not null default 'scheduled' check (status in ('scheduled', 'done', 'acknowledged', 'cancelled')),
  completed_by_membership uuid references public.memberships (id) on delete set null,
  completed_at timestamptz,
  note text not null default '',
  row_version int not null default 1,
  updated_at timestamptz not null default now(),
  unique (series_id, local_date)
);
create index child_event_occurrences_day_idx on public.child_event_occurrences (workspace_id, local_date, starts_at);
create index child_event_occurrences_assignee_idx on public.child_event_occurrences (assignee_membership_id, local_date);

-- ---------------------------------------------------------------------------
-- Access
-- ---------------------------------------------------------------------------
create function app.can_see_child_record(p_record uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.child_records r
    where r.id = p_record and app.is_member(r.workspace_id) and (
      app.is_owner(r.workspace_id)
      or (r.archived_at is null and exists (
        select 1 from public.child_record_shares s
        where s.record_id = r.id and s.membership_id = app.membership_id(r.workspace_id)
      ))
    )
  );
$$;

alter table public.children enable row level security;
alter table public.child_records enable row level security;
alter table public.child_record_versions enable row level security;
alter table public.child_record_shares enable row level security;
alter table public.child_event_series enable row level security;
alter table public.child_event_occurrences enable row level security;
grant select on public.children, public.child_records, public.child_record_versions, public.child_record_shares,
  public.child_event_series, public.child_event_occurrences to authenticated;

-- Profiles, definitions and edit history: owner only.
create policy children_read on public.children for select to authenticated
  using ((select app.is_owner(workspace_id)));
create policy child_event_series_read on public.child_event_series for select to authenticated
  using ((select app.is_owner(workspace_id)));
create policy child_record_versions_read on public.child_record_versions for select to authenticated
  using (exists (select 1 from public.child_records r where r.id = record_id and app.is_owner(r.workspace_id)));
-- Records: owner, or a helper it was explicitly shared with.
create policy child_records_read on public.child_records for select to authenticated
  using (app.can_see_child_record(id));
create policy child_record_shares_read on public.child_record_shares for select to authenticated
  using (exists (select 1 from public.child_records r where r.id = record_id
    and (app.is_owner(r.workspace_id) or membership_id = app.membership_id(r.workspace_id))));
-- Occurrences: owner, or the helper currently assigned.
create policy child_event_occurrences_read on public.child_event_occurrences for select to authenticated
  using ((select app.is_owner(workspace_id)) or (
    (select app.is_member(workspace_id)) and assignee_membership_id = (select app.membership_id(workspace_id)) and status <> 'cancelled'
  ));

-- ---------------------------------------------------------------------------
-- Occurrence generation
-- ---------------------------------------------------------------------------
create function app.child_series_matches(p_series public.child_event_series, p_date date)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select case p_series.recurrence
    when 'once' then p_date = p_series.once_date
    when 'daily' then true
    when 'weekly' then extract(isodow from p_date)::smallint = any (p_series.weekdays)
  end;
$$;

-- Creates missing days and brings still-scheduled future days in line with the definition.
-- Days already done, acknowledged or in the past are never touched.
create function app.generate_child_events(p_series uuid, p_from date, p_to date)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_series public.child_event_series;
  v_child public.children;
  v_zone text;
  v_day date;
  v_count int := 0;
  v_first_name text;
begin
  select * into v_series from public.child_event_series s where s.id = p_series;
  if not found or v_series.archived_at is not null then
    return 0;
  end if;
  select * into v_child from public.children c where c.id = v_series.child_id;
  select w.timezone into v_zone from public.workspaces w where w.id = v_series.workspace_id;
  v_first_name := split_part(v_child.name, ' ', 1);

  for v_day in select d::date from generate_series(p_from, p_to, interval '1 day') d loop
    if app.child_series_matches(v_series, v_day) then
      insert into public.child_event_occurrences (
        series_id, child_id, workspace_id, local_date, start_time, starts_at,
        child_name, kind, title, instructions, assignee_membership_id
      ) values (
        v_series.id, v_series.child_id, v_series.workspace_id, v_day, v_series.start_time,
        (v_day + v_series.start_time) at time zone v_zone,
        v_first_name, v_series.kind, v_series.title, v_series.instructions, v_series.assignee_membership_id
      )
      on conflict (series_id, local_date) do update set
        start_time = excluded.start_time, starts_at = excluded.starts_at, child_name = excluded.child_name,
        kind = excluded.kind, title = excluded.title, instructions = excluded.instructions,
        assignee_membership_id = excluded.assignee_membership_id,
        row_version = public.child_event_occurrences.row_version + 1, updated_at = now()
      where public.child_event_occurrences.status = 'scheduled';
      v_count := v_count + 1;
    else
      -- The plan no longer includes this day: cancel it if nothing happened yet.
      update public.child_event_occurrences set status = 'cancelled', row_version = row_version + 1, updated_at = now()
      where series_id = v_series.id and local_date = v_day and status = 'scheduled';
    end if;
  end loop;
  return v_count;
end;
$$;

create function app.extend_child_events()
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row record;
  v_total int := 0;
begin
  for v_row in
    select s.id, (now() at time zone w.timezone)::date as today
    from public.child_event_series s join public.workspaces w on w.id = s.workspace_id
    where s.archived_at is null and s.recurrence <> 'once'
  loop
    v_total := v_total + app.generate_child_events(v_row.id, v_row.today, v_row.today + 14);
  end loop;
  return v_total;
end;
$$;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('kasambahai-extend-child-events', '11 * * * *', 'select app.extend_child_events()');
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Commands (profiles, records and the plan are owner-only)
-- ---------------------------------------------------------------------------
create function public.save_child(p_workspace uuid, p_child uuid, p_expected_version int, p_name text, p_grade text, p_school text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner uuid;
  v_name text := app.clean_text(p_name, 'name', 1, 60);
  v_grade text := nullif(app.clean_text(p_grade, 'grade', 0, 40), '');
  v_school text := nullif(app.clean_text(p_school, 'school', 0, 80), '');
  v_child public.children;
  v_id uuid;
begin
  perform app.require_user();
  v_owner := app.require_owner(p_workspace);
  if p_child is null then
    if (select count(*) from public.children c where c.workspace_id = p_workspace and c.archived_at is null) >= 12 then
      perform app.fail(409, 'too_many_children', 'Up to 12 children can be added');
    end if;
    insert into public.children (workspace_id, name, grade, school) values (p_workspace, v_name, v_grade, v_school) returning id into v_id;
    perform app.audit(p_workspace, v_owner, 'kids.child_added', 'child', v_id, 1);
    return jsonb_build_object('child_id', v_id, 'row_version', 1);
  end if;
  select * into v_child from public.children c where c.id = p_child and c.workspace_id = p_workspace for update;
  if not found or v_child.archived_at is not null then
    perform app.fail(404, 'not_found');
  end if;
  if v_child.row_version is distinct from p_expected_version then
    perform app.fail(409, 'stale_version', 'This profile changed. Reload and try again.');
  end if;
  update public.children set name = v_name, grade = v_grade, school = v_school, row_version = row_version + 1, updated_at = now() where id = p_child;
  -- Future days carry the new first name; past days keep what was shown then.
  update public.child_event_occurrences set child_name = split_part(v_name, ' ', 1), row_version = row_version + 1, updated_at = now()
  where child_id = p_child and status = 'scheduled' and local_date >= app.local_today(p_workspace);
  perform app.audit(p_workspace, v_owner, 'kids.child_changed', 'child', p_child, v_child.row_version + 1);
  return jsonb_build_object('child_id', p_child, 'row_version', v_child.row_version + 1);
end;
$$;

create function public.archive_child(p_child uuid, p_expected_version int)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_child public.children;
  v_owner uuid;
begin
  perform app.require_user();
  select * into v_child from public.children c where c.id = p_child for update;
  if not found or not app.is_member(v_child.workspace_id) then
    perform app.fail(404, 'not_found');
  end if;
  v_owner := app.require_owner(v_child.workspace_id);
  if v_child.archived_at is not null then
    return jsonb_build_object('archived', true, 'replayed', true);
  end if;
  if v_child.row_version is distinct from p_expected_version then
    perform app.fail(409, 'stale_version', 'This profile changed. Reload and try again.');
  end if;
  update public.children set archived_at = now(), row_version = row_version + 1, updated_at = now() where id = p_child;
  update public.child_event_series set archived_at = now(), updated_at = now() where child_id = p_child and archived_at is null;
  update public.child_event_occurrences set status = 'cancelled', row_version = row_version + 1, updated_at = now()
  where child_id = p_child and status = 'scheduled';
  delete from public.child_record_shares s using public.child_records r where r.id = s.record_id and r.child_id = p_child;
  perform app.audit(v_child.workspace_id, v_owner, 'kids.child_archived', 'child', p_child, v_child.row_version + 1);
  return jsonb_build_object('archived', true, 'replayed', false);
end;
$$;

-- Creates or rewrites a record and sets exactly who it is shared with.
create function public.save_child_record(
  p_child uuid, p_record uuid, p_expected_version int, p_tab text, p_title text, p_body text,
  p_time time, p_shared_with uuid[]
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_child public.children;
  v_owner uuid;
  v_title text := app.clean_text(p_title, 'title', 1, 120);
  v_body text := btrim(coalesce(p_body, ''));
  v_shared uuid[] := coalesce(p_shared_with, '{}'::uuid[]);
  v_record public.child_records;
  v_id uuid := p_record;
  v_version int := 1;
begin
  perform app.require_user();
  select * into v_child from public.children c where c.id = p_child;
  if not found or not app.is_member(v_child.workspace_id) then
    perform app.fail(404, 'not_found');
  end if;
  v_owner := app.require_owner(v_child.workspace_id);
  if v_child.archived_at is not null then
    perform app.fail(404, 'not_found');
  end if;
  if char_length(v_body) > 2000 then
    perform app.fail(400, 'invalid_body', 'Keep it to 2,000 characters or fewer');
  end if;
  if exists (
    select 1 from unnest(v_shared) x
    where not exists (select 1 from public.memberships m where m.id = x and m.workspace_id = v_child.workspace_id and m.status = 'active' and m.role = 'helper')
  ) then
    perform app.fail(400, 'assignee_not_available', 'Share only with active helpers of this household');
  end if;

  if p_record is null then
    if p_tab is null or p_tab not in ('school', 'meals', 'medicine', 'notes') then
      perform app.fail(400, 'invalid_tab');
    end if;
    insert into public.child_records (child_id, workspace_id, tab, title, body, time_of_day, author_membership_id)
    values (p_child, v_child.workspace_id, p_tab, v_title, v_body, p_time, v_owner)
    returning id into v_id;
  else
    select * into v_record from public.child_records r where r.id = p_record and r.child_id = p_child for update;
    if not found or v_record.archived_at is not null then
      perform app.fail(404, 'not_found');
    end if;
    if v_record.row_version is distinct from p_expected_version then
      perform app.fail(409, 'stale_version', 'This record changed. Reload and try again.');
    end if;
    v_version := v_record.row_version + 1;
    update public.child_records set title = v_title, body = v_body, time_of_day = p_time, row_version = v_version, updated_at = now() where id = p_record;
  end if;
  insert into public.child_record_versions (record_id, version_no, title, body, time_of_day, edited_by_membership)
  values (v_id, v_version, v_title, v_body, p_time, v_owner);

  delete from public.child_record_shares s where s.record_id = v_id and not (s.membership_id = any (v_shared));
  insert into public.child_record_shares (record_id, membership_id)
  select v_id, x from unnest(v_shared) x on conflict do nothing;

  perform app.audit(v_child.workspace_id, v_owner, 'kids.record_saved', 'child_record', v_id, v_version);
  return jsonb_build_object('record_id', v_id, 'row_version', v_version);
end;
$$;

create function public.archive_child_record(p_record uuid, p_expected_version int)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_record public.child_records;
  v_owner uuid;
begin
  perform app.require_user();
  select * into v_record from public.child_records r where r.id = p_record for update;
  if not found or not app.is_member(v_record.workspace_id) or not app.can_see_child_record(p_record) then
    perform app.fail(404, 'not_found');
  end if;
  v_owner := app.require_owner(v_record.workspace_id);
  if v_record.archived_at is not null then
    return jsonb_build_object('archived', true, 'replayed', true);
  end if;
  if v_record.row_version is distinct from p_expected_version then
    perform app.fail(409, 'stale_version', 'This record changed. Reload and try again.');
  end if;
  update public.child_records set archived_at = now(), row_version = row_version + 1, updated_at = now() where id = p_record;
  delete from public.child_record_shares where record_id = p_record;
  perform app.audit(v_record.workspace_id, v_owner, 'kids.record_archived', 'child_record', p_record, v_record.row_version + 1);
  return jsonb_build_object('archived', true, 'replayed', false);
end;
$$;

-- Creates or changes a planned activity. Changes apply from today onward.
create function public.save_child_event(
  p_child uuid, p_series uuid, p_expected_version int, p_kind text, p_title text, p_instructions text,
  p_recurrence text, p_once_date date, p_weekdays int[], p_time time, p_assignee uuid, p_linked_record uuid,
  p_idempotency_key uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := app.require_user();
  v_child public.children;
  v_owner uuid;
  v_today date;
  v_title text := app.clean_text(p_title, 'title', 1, 120);
  v_instructions text := btrim(coalesce(p_instructions, ''));
  v_days smallint[];
  v_series public.child_event_series;
  v_id uuid := p_series;
  v_hash text;
  v_replay jsonb;
  v_result jsonb;
begin
  select * into v_child from public.children c where c.id = p_child;
  if not found or not app.is_member(v_child.workspace_id) then
    perform app.fail(404, 'not_found');
  end if;
  v_owner := app.require_owner(v_child.workspace_id);
  if v_child.archived_at is not null then
    perform app.fail(404, 'not_found');
  end if;
  v_today := app.local_today(v_child.workspace_id);
  if p_kind is null or p_kind not in ('activity', 'school', 'meal', 'medicine') then
    perform app.fail(400, 'invalid_kind');
  end if;
  if p_time is null then
    perform app.fail(400, 'invalid_due_time', 'Enter a time');
  end if;
  if char_length(v_instructions) > 1000 then
    perform app.fail(400, 'invalid_instructions', 'Keep the instructions to 1,000 characters or fewer');
  end if;
  if p_recurrence is null or p_recurrence not in ('once', 'daily', 'weekly') then
    perform app.fail(400, 'invalid_schedule');
  end if;
  if p_recurrence = 'once' and (p_once_date is null or p_once_date < v_today) then
    perform app.fail(400, 'date_in_past', 'Choose today or a later date');
  end if;
  if p_recurrence = 'weekly' then
    select array_agg(distinct d::smallint order by d::smallint) into v_days from unnest(coalesce(p_weekdays, '{}'::int[])) d where d between 1 and 7;
    if v_days is null then
      perform app.fail(400, 'invalid_schedule', 'Choose at least one weekday');
    end if;
  end if;
  if p_assignee is not null then
    perform app.require_active_assignee(v_child.workspace_id, p_assignee);
  end if;
  if p_linked_record is not null and not exists (
    select 1 from public.child_records r where r.id = p_linked_record and r.child_id = p_child and r.archived_at is null
  ) then
    perform app.fail(404, 'not_found');
  end if;

  if p_series is null then
    v_hash := md5(concat_ws('|', p_child, p_kind, v_title, v_instructions, p_recurrence, p_once_date, array_to_string(v_days, ','), p_time, p_assignee, p_linked_record));
    v_replay := app.idem_begin(v_user, 'save_child_event', p_idempotency_key, v_hash);
    if v_replay is not null then
      return v_replay || jsonb_build_object('replayed', true);
    end if;
    insert into public.child_event_series (child_id, workspace_id, kind, title, instructions, recurrence, once_date, weekdays, start_time, assignee_membership_id, linked_record_id)
    values (p_child, v_child.workspace_id, p_kind, v_title, v_instructions, p_recurrence,
      case when p_recurrence = 'once' then p_once_date end, case when p_recurrence = 'weekly' then v_days end,
      p_time, p_assignee, p_linked_record)
    returning id into v_id;
  else
    select * into v_series from public.child_event_series s where s.id = p_series and s.child_id = p_child for update;
    if not found or v_series.archived_at is not null then
      perform app.fail(404, 'not_found');
    end if;
    if v_series.row_version is distinct from p_expected_version then
      perform app.fail(409, 'stale_version', 'This activity changed. Reload and try again.');
    end if;
    update public.child_event_series set kind = p_kind, title = v_title, instructions = v_instructions, recurrence = p_recurrence,
      once_date = case when p_recurrence = 'once' then p_once_date end, weekdays = case when p_recurrence = 'weekly' then v_days end,
      start_time = p_time, assignee_membership_id = p_assignee, linked_record_id = p_linked_record,
      row_version = row_version + 1, updated_at = now()
    where id = p_series;
  end if;

  perform app.generate_child_events(v_id, v_today, case when p_recurrence = 'once' then greatest(p_once_date, v_today) else v_today + 14 end);
  perform app.audit(v_child.workspace_id, v_owner, case when p_series is null then 'kids.event_added' else 'kids.event_changed' end, 'child_event', v_id);
  if p_assignee is not null and (p_series is null or v_series.assignee_membership_id is distinct from p_assignee) then
    -- Generic text: nothing about the child or the activity leaves the app.
    perform app.notify_member(v_child.workspace_id, p_assignee, 'kids_assigned', 'You have a new Kids task', 'child_event', v_id,
      'kids-assign:' || v_id::text || ':' || p_assignee::text);
  end if;
  v_result := jsonb_build_object('series_id', v_id, 'row_version', case when p_series is null then 1 else v_series.row_version + 1 end);
  if p_series is null then
    perform app.idem_finish(v_child.workspace_id, v_user, 'save_child_event', p_idempotency_key, v_hash, v_result);
  end if;
  return v_result || jsonb_build_object('replayed', false);
end;
$$;

create function public.archive_child_event(p_series uuid, p_expected_version int)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_series public.child_event_series;
  v_owner uuid;
begin
  perform app.require_user();
  select * into v_series from public.child_event_series s where s.id = p_series for update;
  if not found or not app.is_member(v_series.workspace_id) then
    perform app.fail(404, 'not_found');
  end if;
  v_owner := app.require_owner(v_series.workspace_id);
  if v_series.archived_at is not null then
    return jsonb_build_object('archived', true, 'replayed', true);
  end if;
  if v_series.row_version is distinct from p_expected_version then
    perform app.fail(409, 'stale_version', 'This activity changed. Reload and try again.');
  end if;
  update public.child_event_series set archived_at = now(), row_version = row_version + 1, updated_at = now() where id = p_series;
  update public.child_event_occurrences set status = 'cancelled', row_version = row_version + 1, updated_at = now()
  where series_id = p_series and status = 'scheduled';
  perform app.audit(v_series.workspace_id, v_owner, 'kids.event_archived', 'child_event', p_series);
  return jsonb_build_object('archived', true, 'replayed', false);
end;
$$;

-- The assigned person (or the owner) records that it happened. A medicine reminder is
-- acknowledged: that means "I saw the reminder", and is never shown as a dose given.
create function public.complete_child_event(p_occurrence uuid, p_expected_version int, p_note text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_occ public.child_event_occurrences;
  v_member uuid;
  v_note text := app.clean_text(p_note, 'note', 0, 300);
  v_status text;
begin
  perform app.require_user();
  select * into v_occ from public.child_event_occurrences o where o.id = p_occurrence for update;
  if not found then
    perform app.fail(404, 'not_found');
  end if;
  v_member := app.membership_id(v_occ.workspace_id);
  if v_member is null or (not app.is_owner(v_occ.workspace_id) and v_occ.assignee_membership_id is distinct from v_member) then
    perform app.fail(404, 'not_found');
  end if;
  v_status := case when v_occ.kind = 'medicine' then 'acknowledged' else 'done' end;
  if v_occ.status = v_status and v_occ.completed_by_membership = v_member then
    return jsonb_build_object('status', v_occ.status, 'row_version', v_occ.row_version, 'replayed', true);
  end if;
  if v_occ.row_version is distinct from p_expected_version then
    perform app.fail(409, 'stale_version', 'This changed just now. Reload and try again.');
  end if;
  if v_occ.status <> 'scheduled' then
    perform app.fail(409, 'invalid_transition', 'This is no longer open');
  end if;
  update public.child_event_occurrences set status = v_status, completed_by_membership = v_member, completed_at = now(),
    note = v_note, row_version = row_version + 1, updated_at = now()
  where id = p_occurrence;
  perform app.audit(v_occ.workspace_id, v_member, 'kids.event_' || v_status, 'child_event_occurrence', p_occurrence, v_occ.row_version + 1);
  perform app.notify_owners(v_occ.workspace_id, 'kids_update', 'A Kids task was updated', 'child_event_occurrence', p_occurrence,
    'kids-done:' || p_occurrence::text || ':' || (v_occ.row_version + 1)::text);
  return jsonb_build_object('status', v_status, 'row_version', v_occ.row_version + 1, 'replayed', false);
end;
$$;

create function public.reopen_child_event(p_occurrence uuid, p_expected_version int, p_reason text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_occ public.child_event_occurrences;
  v_owner uuid;
  v_reason text := app.clean_text(p_reason, 'reason', 1, 300);
begin
  perform app.require_user();
  select * into v_occ from public.child_event_occurrences o where o.id = p_occurrence for update;
  if not found or not app.is_member(v_occ.workspace_id) then
    perform app.fail(404, 'not_found');
  end if;
  v_owner := app.require_owner(v_occ.workspace_id);
  if v_occ.row_version is distinct from p_expected_version then
    perform app.fail(409, 'stale_version', 'This changed just now. Reload and try again.');
  end if;
  if v_occ.status not in ('done', 'acknowledged') then
    perform app.fail(409, 'invalid_transition', 'Only a finished item can be reopened');
  end if;
  update public.child_event_occurrences set status = 'scheduled', completed_by_membership = null, completed_at = null,
    row_version = row_version + 1, updated_at = now()
  where id = p_occurrence;
  perform app.audit(v_occ.workspace_id, v_owner, 'kids.event_reopened', 'child_event_occurrence', p_occurrence, v_occ.row_version + 1,
    jsonb_build_object('reason', v_reason));
  return jsonb_build_object('status', 'scheduled', 'row_version', v_occ.row_version + 1);
end;
$$;

create function public.kids_summary(p_workspace uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_today date;
begin
  perform app.require_owner(p_workspace);
  v_today := app.local_today(p_workspace);
  return jsonb_build_object(
    'children', (select count(*) from public.children c where c.workspace_id = p_workspace and c.archived_at is null),
    'events_today', (select count(*) from public.child_event_occurrences o where o.workspace_id = p_workspace and o.local_date = v_today and o.status <> 'cancelled'),
    'events_open_today', (select count(*) from public.child_event_occurrences o where o.workspace_id = p_workspace and o.local_date = v_today and o.status = 'scheduled')
  );
end;
$$;

do $$
declare
  v_fn regprocedure;
begin
  foreach v_fn in array array[
    'public.save_child(uuid, uuid, int, text, text, text)'::regprocedure,
    'public.archive_child(uuid, int)'::regprocedure,
    'public.save_child_record(uuid, uuid, int, text, text, text, time, uuid[])'::regprocedure,
    'public.archive_child_record(uuid, int)'::regprocedure,
    'public.save_child_event(uuid, uuid, int, text, text, text, text, date, int[], time, uuid, uuid, uuid)'::regprocedure,
    'public.archive_child_event(uuid, int)'::regprocedure,
    'public.complete_child_event(uuid, int, text)'::regprocedure,
    'public.reopen_child_event(uuid, int, text)'::regprocedure,
    'public.kids_summary(uuid)'::regprocedure
  ]
  loop
    execute format('revoke all on function %s from public, anon', v_fn);
    execute format('grant execute on function %s to authenticated', v_fn);
  end loop;
end;
$$;

revoke all on all functions in schema app from public, anon;
grant execute on all functions in schema app to authenticated, service_role;
