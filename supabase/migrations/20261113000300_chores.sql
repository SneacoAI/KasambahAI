-- Chores: stable task identity, immutable schedule versions, one occurrence per task and
-- local date, immutable submissions, optional owner review, problems and owner actions.
--
-- See docs/WORKFLOWS.md for the state diagram. Statuses:
--   pending, blocked, needs_review, completed, redo_requested, skipped
-- "Overdue" is derived from due_at for unresolved states; it is never stored.
-- Chore activity is never used for attendance, pay or deductions.

create type public.recurrence_kind as enum ('once', 'daily', 'weekly', 'monthly');
create type public.occurrence_status as enum ('pending', 'blocked', 'needs_review', 'completed', 'redo_requested', 'skipped');
create type public.review_decision as enum ('approve', 'redo');

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete restrict,
  title text not null check (char_length(title) between 1 and 120),
  instructions text not null default '' check (char_length(instructions) <= 2000),
  current_version_id uuid,
  archived_at timestamptz,
  row_version int not null default 1,
  created_by_membership uuid not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (workspace_id, id),
  foreign key (workspace_id, created_by_membership) references public.memberships (workspace_id, id)
);
create index tasks_workspace_idx on public.tasks (workspace_id, archived_at);

create table public.schedule_versions (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  task_id uuid not null,
  version_no int not null,
  title text not null check (char_length(title) between 1 and 120),
  instructions text not null default '' check (char_length(instructions) <= 2000),
  assignee_membership_id uuid not null,
  recurrence public.recurrence_kind not null,
  once_date date,
  weekdays smallint[],            -- ISO weekdays, 1 = Monday ... 7 = Sunday
  month_day smallint,             -- 1-31; clamps to the last day of shorter months
  due_local_time time not null,
  timezone text not null,
  effective_from date not null,
  effective_to date,
  photo_required boolean not null default true,
  review_required boolean not null default false,
  created_by_membership uuid not null,
  created_at timestamptz not null default now(),
  unique (task_id, version_no),
  unique (workspace_id, id),
  foreign key (workspace_id, task_id) references public.tasks (workspace_id, id),
  foreign key (workspace_id, assignee_membership_id) references public.memberships (workspace_id, id),
  check (
    (recurrence = 'once' and once_date is not null and weekdays is null and month_day is null)
    or (recurrence = 'daily' and once_date is null and weekdays is null and month_day is null)
    or (recurrence = 'weekly' and once_date is null and month_day is null
        and weekdays is not null and cardinality(weekdays) between 1 and 7
        and weekdays <@ array[1, 2, 3, 4, 5, 6, 7]::smallint[])
    or (recurrence = 'monthly' and once_date is null and weekdays is null and month_day between 1 and 31)
  )
);
create index schedule_versions_task_idx on public.schedule_versions (task_id, version_no desc);

create table public.schedule_version_references (
  schedule_version_id uuid not null references public.schedule_versions (id) on delete cascade,
  attachment_id uuid not null,
  workspace_id uuid not null,
  primary key (schedule_version_id, attachment_id),
  foreign key (workspace_id, schedule_version_id) references public.schedule_versions (workspace_id, id),
  foreign key (workspace_id, attachment_id) references public.attachments (workspace_id, id)
);

create table public.occurrences (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  task_id uuid not null,
  schedule_version_id uuid not null,
  local_date date not null,
  due_local_time time not null,
  due_at timestamptz not null,
  assignee_membership_id uuid not null,
  status public.occurrence_status not null default 'pending',
  row_version int not null default 1,
  current_submission_id uuid,
  -- Snapshot of what was asked, so later edits never rewrite history.
  title text not null,
  instructions text not null default '',
  photo_required boolean not null,
  review_required boolean not null,
  skip_reason text,
  redo_reason text,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (task_id, local_date),
  unique (workspace_id, id),
  foreign key (workspace_id, task_id) references public.tasks (workspace_id, id),
  foreign key (workspace_id, schedule_version_id) references public.schedule_versions (workspace_id, id),
  foreign key (workspace_id, assignee_membership_id) references public.memberships (workspace_id, id),
  check ((status = 'completed') = (completed_at is not null))
);
create index occurrences_workspace_date_idx on public.occurrences (workspace_id, local_date, status);
create index occurrences_assignee_idx on public.occurrences (assignee_membership_id, local_date, status);

create table public.occurrence_references (
  occurrence_id uuid not null references public.occurrences (id) on delete cascade,
  attachment_id uuid not null,
  workspace_id uuid not null,
  primary key (occurrence_id, attachment_id),
  foreign key (workspace_id, attachment_id) references public.attachments (workspace_id, id)
);
create index occurrence_references_attachment_idx on public.occurrence_references (attachment_id);

create table public.submissions (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  occurrence_id uuid not null,
  author_membership_id uuid not null,
  submitted_at timestamptz not null default now(),   -- server time: authoritative
  client_captured_at timestamptz,                    -- device-reported, untrusted
  note text not null default '' check (char_length(note) <= 500),
  resulting_status public.occurrence_status not null,
  idempotency_key uuid not null,
  unique (occurrence_id, idempotency_key),
  unique (occurrence_id, id),
  unique (workspace_id, id),
  foreign key (workspace_id, occurrence_id) references public.occurrences (workspace_id, id),
  foreign key (workspace_id, author_membership_id) references public.memberships (workspace_id, id)
);
create index submissions_author_idx on public.submissions (author_membership_id, submitted_at desc);

-- The current submission must belong to the same occurrence.
alter table public.occurrences
  add constraint occurrences_current_submission_fk
  foreign key (id, current_submission_id) references public.submissions (occurrence_id, id);

create table public.submission_attachments (
  submission_id uuid not null references public.submissions (id),
  attachment_id uuid not null unique,
  workspace_id uuid not null,
  primary key (submission_id, attachment_id),
  foreign key (workspace_id, attachment_id) references public.attachments (workspace_id, id)
);

create table public.task_reviews (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  occurrence_id uuid not null,
  submission_id uuid not null,
  reviewer_membership_id uuid not null,
  decision public.review_decision not null,
  comment text not null default '' check (char_length(comment) <= 500),
  decided_at timestamptz not null default now(),
  foreign key (occurrence_id, submission_id) references public.submissions (occurrence_id, id),
  foreign key (workspace_id, reviewer_membership_id) references public.memberships (workspace_id, id),
  check (decision <> 'redo' or char_length(btrim(comment)) > 0)
);
create index task_reviews_occurrence_idx on public.task_reviews (occurrence_id, decided_at desc);

create table public.issues (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  occurrence_id uuid not null,
  author_membership_id uuid not null,
  reason text not null check (char_length(reason) between 1 and 500),
  attachment_id uuid,
  idempotency_key uuid not null,
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  resolved_by_membership uuid,
  resolution_note text,
  unique (occurrence_id, idempotency_key),
  foreign key (workspace_id, occurrence_id) references public.occurrences (workspace_id, id),
  foreign key (workspace_id, author_membership_id) references public.memberships (workspace_id, id),
  foreign key (workspace_id, attachment_id) references public.attachments (workspace_id, id)
);
create index issues_occurrence_idx on public.issues (occurrence_id, created_at desc);

create trigger submissions_append_only before update or delete on public.submissions
  for each row execute function app.forbid_mutation();
create trigger submission_attachments_append_only before update or delete on public.submission_attachments
  for each row execute function app.forbid_mutation();
create trigger task_reviews_append_only before update or delete on public.task_reviews
  for each row execute function app.forbid_mutation();
create trigger schedule_versions_no_delete before delete on public.schedule_versions
  for each row execute function app.forbid_mutation();

-- ---------------------------------------------------------------------------
-- Read access
-- ---------------------------------------------------------------------------
alter table public.tasks enable row level security;
alter table public.schedule_versions enable row level security;
alter table public.schedule_version_references enable row level security;
alter table public.occurrences enable row level security;
alter table public.occurrence_references enable row level security;
alter table public.submissions enable row level security;
alter table public.submission_attachments enable row level security;
alter table public.task_reviews enable row level security;
alter table public.issues enable row level security;

revoke all on public.tasks, public.schedule_versions, public.schedule_version_references,
  public.occurrences, public.occurrence_references, public.submissions,
  public.submission_attachments, public.task_reviews, public.issues
  from anon, authenticated;
grant select on public.tasks, public.schedule_versions, public.schedule_version_references,
  public.occurrences, public.occurrence_references, public.submissions,
  public.submission_attachments, public.task_reviews, public.issues
  to authenticated;

-- Definitions and schedules are the owner's. Helpers work from occurrence snapshots.
create policy tasks_owner_read on public.tasks for select to authenticated
  using ((select app.is_owner(workspace_id)));
create policy schedule_versions_owner_read on public.schedule_versions for select to authenticated
  using ((select app.is_owner(workspace_id)));
create policy schedule_version_references_owner_read on public.schedule_version_references for select to authenticated
  using ((select app.is_owner(workspace_id)));

-- A helper sees an occurrence only while it is assigned to them.
create policy occurrences_read on public.occurrences for select to authenticated
  using (
    (select app.is_owner(workspace_id))
    or assignee_membership_id = (select app.membership_id(workspace_id))
  );
create policy occurrence_references_read on public.occurrence_references for select to authenticated
  using (exists (select 1 from public.occurrences o where o.id = occurrence_id));

-- A helper keeps their own attempts, and never inherits a previous assignee's history.
create policy submissions_read on public.submissions for select to authenticated
  using (
    (select app.is_owner(workspace_id))
    or author_membership_id = (select app.membership_id(workspace_id))
  );
create policy submission_attachments_read on public.submission_attachments for select to authenticated
  using (exists (select 1 from public.submissions s where s.id = submission_id));
create policy task_reviews_read on public.task_reviews for select to authenticated
  using (
    (select app.is_owner(workspace_id))
    or exists (select 1 from public.submissions s where s.id = submission_id)
  );
create policy issues_read on public.issues for select to authenticated
  using (
    (select app.is_owner(workspace_id))
    or author_membership_id = (select app.membership_id(workspace_id))
  );

-- ---------------------------------------------------------------------------
-- Media rules for chores (replaces the base versions from the media migration)
-- ---------------------------------------------------------------------------
create or replace function app.authorize_upload(p_workspace uuid, p_membership uuid, p_purpose text, p_parent uuid)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if p_purpose = 'profile_avatar' then
    return;
  elsif p_purpose = 'chore_reference' then
    if not app.is_owner(p_workspace) then
      perform app.fail(403, 'owner_only');
    end if;
    return;
  elsif p_purpose in ('chore_completion', 'chore_issue') then
    if p_parent is null or not exists (
      select 1 from public.occurrences o
      where o.id = p_parent and o.workspace_id = p_workspace
        and o.assignee_membership_id = p_membership
        and o.status in ('pending', 'blocked', 'redo_requested')
    ) then
      perform app.fail(403, 'upload_not_allowed', 'This chore is not open for you');
    end if;
    return;
  end if;
  perform app.fail(403, 'upload_not_allowed');
end;
$$;

create or replace function app.can_read_attachment(p_attachment uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.attachments a
    where a.id = p_attachment
      and app.is_member(a.workspace_id)
      and (
        a.uploader_user_id = auth.uid()
        or app.is_owner(a.workspace_id)
        -- Reference photos of a chore currently assigned to the caller.
        or exists (
          select 1
          from public.occurrence_references r
          join public.occurrences o on o.id = r.occurrence_id
          where r.attachment_id = a.id
            and o.assignee_membership_id = app.membership_id(o.workspace_id)
        )
      )
  );
$$;

-- ---------------------------------------------------------------------------
-- Recurrence and generation
-- ---------------------------------------------------------------------------
create function app.schedule_matches(p_version public.schedule_versions, p_date date)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select p_date >= p_version.effective_from
    and (p_version.effective_to is null or p_date <= p_version.effective_to)
    and case p_version.recurrence
      when 'once' then p_date = p_version.once_date
      when 'daily' then true
      when 'weekly' then extract(isodow from p_date)::smallint = any (p_version.weekdays)
      when 'monthly' then extract(day from p_date)::int = least(
        p_version.month_day::int,
        extract(day from (date_trunc('month', p_date) + interval '1 month - 1 day'))::int)
    end;
$$;

create function app.generate_occurrences(p_task uuid, p_from date, p_to date)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_version public.schedule_versions;
  v_date date;
  v_new uuid;
  v_count int := 0;
begin
  if exists (select 1 from public.tasks t where t.id = p_task and t.archived_at is not null) then
    return 0;
  end if;
  for v_version in
    select * from public.schedule_versions sv where sv.task_id = p_task order by sv.version_no
  loop
    for v_date in
      select d::date from generate_series(
        greatest(p_from, v_version.effective_from),
        least(p_to, coalesce(v_version.effective_to, p_to)),
        interval '1 day') d
    loop
      continue when not app.schedule_matches(v_version, v_date);
      insert into public.occurrences (
        workspace_id, task_id, schedule_version_id, local_date, due_local_time, due_at,
        assignee_membership_id, title, instructions, photo_required, review_required
      ) values (
        v_version.workspace_id, p_task, v_version.id, v_date, v_version.due_local_time,
        (v_date + v_version.due_local_time) at time zone v_version.timezone,
        v_version.assignee_membership_id, v_version.title, v_version.instructions,
        v_version.photo_required, v_version.review_required
      )
      on conflict (task_id, local_date) do nothing
      returning id into v_new;
      if v_new is not null then
        insert into public.occurrence_references (occurrence_id, attachment_id, workspace_id)
        select v_new, r.attachment_id, r.workspace_id
        from public.schedule_version_references r where r.schedule_version_id = v_version.id;
        v_count := v_count + 1;
      end if;
      v_new := null;
    end loop;
  end loop;
  return v_count;
end;
$$;

-- Hourly job: keep a 14-day horizon for every active task. Safe to re-run at any time.
create function app.extend_occurrences()
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_task record;
  v_total int := 0;
begin
  for v_task in
    select t.id, (now() at time zone w.timezone)::date as today
    from public.tasks t join public.workspaces w on w.id = t.workspace_id
    where t.archived_at is null
  loop
    v_total := v_total + app.generate_occurrences(v_task.id, v_task.today, v_task.today + 14);
  end loop;
  return v_total;
end;
$$;

do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('kasambahai-extend-occurrences', '7 * * * *', 'select app.extend_occurrences()');
  end if;
end;
$$;

create function app.notify_member(
  p_workspace uuid, p_membership uuid, p_kind text, p_summary text,
  p_source_type text, p_source_id uuid, p_dedupe text
)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.notifications (workspace_id, recipient_user_id, kind, summary, source_type, source_id, dedupe_key)
  select p_workspace, m.user_id, p_kind, p_summary, p_source_type, p_source_id, p_dedupe
  from public.memberships m
  where m.id = p_membership and m.workspace_id = p_workspace and m.status = 'active'
    and m.user_id is distinct from auth.uid()
  on conflict (recipient_user_id, dedupe_key) do nothing;
$$;

-- Owners are not notified about their own actions.
create or replace function app.notify_owners(
  p_workspace uuid, p_kind text, p_summary text, p_source_type text, p_source_id uuid, p_dedupe text
)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.notifications (workspace_id, recipient_user_id, kind, summary, source_type, source_id, dedupe_key)
  select p_workspace, m.user_id, p_kind, p_summary, p_source_type, p_source_id, p_dedupe
  from public.memberships m
  where m.workspace_id = p_workspace and m.role = 'owner' and m.status = 'active'
    and m.user_id is distinct from auth.uid()
  on conflict (recipient_user_id, dedupe_key) do nothing;
$$;

create function app.require_active_assignee(p_workspace uuid, p_assignee uuid)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if p_assignee is null or not exists (
    select 1 from public.memberships m
    where m.id = p_assignee and m.workspace_id = p_workspace and m.status = 'active'
  ) then
    perform app.fail(422, 'assignee_not_available', 'Choose an active member of this household');
  end if;
end;
$$;

create function app.check_schedule(
  p_recurrence public.recurrence_kind, p_once_date date, p_weekdays int[], p_month_day int,
  p_due_time time, p_earliest date
)
returns void
language plpgsql
immutable
set search_path = ''
as $$
begin
  if p_due_time is null then
    perform app.fail(400, 'invalid_due_time');
  end if;
  if p_recurrence = 'once' then
    if p_once_date is null then
      perform app.fail(400, 'invalid_schedule', 'Choose a date');
    end if;
    if p_once_date < p_earliest then
      perform app.fail(400, 'date_in_past', 'Choose today or a later date');
    end if;
  elsif p_recurrence = 'weekly' then
    if p_weekdays is null or cardinality(p_weekdays) = 0
       or exists (select 1 from unnest(p_weekdays) d where d not between 1 and 7) then
      perform app.fail(400, 'invalid_schedule', 'Choose at least one weekday');
    end if;
  elsif p_recurrence = 'monthly' then
    if p_month_day is null or p_month_day not between 1 and 31 then
      perform app.fail(400, 'invalid_schedule', 'Choose a day of the month from 1 to 31');
    end if;
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Owner commands: create, edit future schedule, archive
-- ---------------------------------------------------------------------------
create function public.create_task(
  p_workspace uuid,
  p_title text,
  p_instructions text,
  p_assignee uuid,
  p_recurrence public.recurrence_kind,
  p_due_time time,
  p_once_date date default null,
  p_weekdays int[] default null,
  p_month_day int default null,
  p_photo_required boolean default true,
  p_review_required boolean default false,
  p_reference_ids uuid[] default null,
  p_idempotency_key uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner uuid := app.require_owner(p_workspace);
  v_user uuid := auth.uid();
  v_title text := app.clean_text(p_title, 'title', 1, 120);
  v_instructions text := btrim(coalesce(p_instructions, ''));
  v_today date := app.local_today(p_workspace);
  v_tz text;
  v_hash text;
  v_stored jsonb;
  v_task uuid;
  v_version uuid;
  v_weekdays smallint[];
  v_created int;
  v_result jsonb;
begin
  v_hash := md5(concat_ws('|', p_workspace, v_title, v_instructions, p_assignee, p_recurrence, p_due_time,
    p_once_date, p_weekdays, p_month_day, p_photo_required, p_review_required, p_reference_ids));
  v_stored := app.idem_begin(v_user, 'task.create', p_idempotency_key, v_hash);
  if v_stored is not null then
    return v_stored;
  end if;

  if char_length(v_instructions) > 2000 then
    perform app.fail(400, 'invalid_instructions', 'Instructions must be 2000 characters or fewer');
  end if;
  perform app.require_active_assignee(p_workspace, p_assignee);
  perform app.check_schedule(p_recurrence, p_once_date, p_weekdays, p_month_day, p_due_time, v_today);
  select w.timezone into v_tz from public.workspaces w where w.id = p_workspace;
  if p_recurrence = 'weekly' then
    select array_agg(distinct d order by d)::smallint[] into v_weekdays from unnest(p_weekdays) d;
  end if;

  insert into public.tasks (workspace_id, title, instructions, created_by_membership)
  values (p_workspace, v_title, v_instructions, v_owner)
  returning id into v_task;

  insert into public.schedule_versions (
    workspace_id, task_id, version_no, title, instructions, assignee_membership_id, recurrence,
    once_date, weekdays, month_day, due_local_time, timezone, effective_from,
    photo_required, review_required, created_by_membership
  ) values (
    p_workspace, v_task, 1, v_title, v_instructions, p_assignee, p_recurrence,
    case when p_recurrence = 'once' then p_once_date end,
    v_weekdays,
    case when p_recurrence = 'monthly' then p_month_day end,
    p_due_time, v_tz, v_today,
    coalesce(p_photo_required, true), coalesce(p_review_required, false), v_owner
  ) returning id into v_version;

  update public.tasks set current_version_id = v_version where id = v_task;

  perform app.claim_attachments(p_workspace, p_reference_ids, 'chore_reference', null);
  insert into public.schedule_version_references (schedule_version_id, attachment_id, workspace_id)
  select v_version, x, p_workspace from unnest(coalesce(p_reference_ids, '{}'::uuid[])) x;

  v_created := app.generate_occurrences(v_task, v_today, v_today + 14);

  perform app.audit(p_workspace, v_owner, 'task.created', 'task', v_task, 1, jsonb_build_object('title', v_title));
  perform app.notify_member(p_workspace, p_assignee, 'chore_assigned', 'You have a new chore',
    'task', v_task, 'task_assigned:' || v_version::text);

  v_result := jsonb_build_object('task_id', v_task, 'schedule_version_id', v_version,
    'occurrences_created', v_created, 'row_version', 1);
  return app.idem_finish(p_workspace, v_user, 'task.create', p_idempotency_key, v_hash, v_result);
end;
$$;

-- Edits create a new schedule version from a future date (default: tomorrow). Completed,
-- reviewed, blocked and past occurrences are never rewritten.
create function public.update_task(
  p_task uuid,
  p_expected_version int,
  p_title text,
  p_instructions text,
  p_assignee uuid,
  p_recurrence public.recurrence_kind,
  p_due_time time,
  p_once_date date default null,
  p_weekdays int[] default null,
  p_month_day int default null,
  p_photo_required boolean default true,
  p_review_required boolean default false,
  p_new_reference_ids uuid[] default null,
  p_keep_references boolean default true,
  p_effective_from date default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_task public.tasks;
  v_owner uuid;
  v_title text := app.clean_text(p_title, 'title', 1, 120);
  v_instructions text := btrim(coalesce(p_instructions, ''));
  v_today date;
  v_from date;
  v_current public.schedule_versions;
  v_new public.schedule_versions;
  v_weekdays smallint[];
  v_occ public.occurrences;
  v_updated int := 0;
  v_skipped int := 0;
  v_created int;
begin
  perform app.require_user();
  select * into v_task from public.tasks t where t.id = p_task for update;
  if not found or not app.is_owner(v_task.workspace_id) then
    perform app.fail(404, 'not_found');
  end if;
  v_owner := app.membership_id(v_task.workspace_id);
  if v_task.archived_at is not null then
    perform app.fail(409, 'task_archived');
  end if;
  if v_task.row_version <> p_expected_version then
    perform app.fail(409, 'stale_version', 'This chore changed. Reload and try again.');
  end if;
  if char_length(v_instructions) > 2000 then
    perform app.fail(400, 'invalid_instructions', 'Instructions must be 2000 characters or fewer');
  end if;

  v_today := app.local_today(v_task.workspace_id);
  v_from := coalesce(p_effective_from, v_today + 1);
  if v_from < v_today then
    perform app.fail(400, 'date_in_past', 'Changes can start today or later');
  end if;
  perform app.require_active_assignee(v_task.workspace_id, p_assignee);
  perform app.check_schedule(p_recurrence, p_once_date, p_weekdays, p_month_day, p_due_time, v_from);
  if p_recurrence = 'weekly' then
    select array_agg(distinct d order by d)::smallint[] into v_weekdays from unnest(p_weekdays) d;
  end if;

  select * into v_current from public.schedule_versions sv
  where sv.task_id = p_task order by sv.version_no desc limit 1;

  update public.schedule_versions set effective_to = v_from - 1 where id = v_current.id;

  insert into public.schedule_versions (
    workspace_id, task_id, version_no, title, instructions, assignee_membership_id, recurrence,
    once_date, weekdays, month_day, due_local_time, timezone, effective_from,
    photo_required, review_required, created_by_membership
  ) values (
    v_task.workspace_id, p_task, v_current.version_no + 1, v_title, v_instructions, p_assignee, p_recurrence,
    case when p_recurrence = 'once' then p_once_date end,
    v_weekdays,
    case when p_recurrence = 'monthly' then p_month_day end,
    p_due_time, v_current.timezone, v_from,
    coalesce(p_photo_required, true), coalesce(p_review_required, false), v_owner
  ) returning * into v_new;

  if coalesce(p_keep_references, true) then
    insert into public.schedule_version_references (schedule_version_id, attachment_id, workspace_id)
    select v_new.id, r.attachment_id, r.workspace_id
    from public.schedule_version_references r where r.schedule_version_id = v_current.id;
  end if;
  perform app.claim_attachments(v_task.workspace_id, p_new_reference_ids, 'chore_reference', null);
  insert into public.schedule_version_references (schedule_version_id, attachment_id, workspace_id)
  select v_new.id, x, v_task.workspace_id from unnest(coalesce(p_new_reference_ids, '{}'::uuid[])) x;

  -- Only untouched future slots follow the new schedule.
  for v_occ in
    select * from public.occurrences o
    where o.task_id = p_task and o.local_date >= v_from and o.current_submission_id is null
      and (o.status = 'pending' or (o.status = 'skipped' and o.skip_reason = 'schedule_changed'))
    for update
  loop
    if app.schedule_matches(v_new, v_occ.local_date) then
      update public.occurrences set
        schedule_version_id = v_new.id,
        status = 'pending',
        skip_reason = null,
        title = v_new.title,
        instructions = v_new.instructions,
        due_local_time = v_new.due_local_time,
        due_at = (v_occ.local_date + v_new.due_local_time) at time zone v_new.timezone,
        assignee_membership_id = v_new.assignee_membership_id,
        photo_required = v_new.photo_required,
        review_required = v_new.review_required,
        row_version = row_version + 1,
        updated_at = now()
      where id = v_occ.id;
      delete from public.occurrence_references where occurrence_id = v_occ.id;
      insert into public.occurrence_references (occurrence_id, attachment_id, workspace_id)
      select v_occ.id, r.attachment_id, r.workspace_id
      from public.schedule_version_references r where r.schedule_version_id = v_new.id;
      v_updated := v_updated + 1;
    elsif v_occ.status = 'pending' then
      update public.occurrences set status = 'skipped', skip_reason = 'schedule_changed',
        row_version = row_version + 1, updated_at = now()
      where id = v_occ.id;
      v_skipped := v_skipped + 1;
    end if;
  end loop;

  update public.tasks set title = v_title, instructions = v_instructions, current_version_id = v_new.id,
    row_version = row_version + 1, updated_at = now()
  where id = p_task;

  v_created := app.generate_occurrences(p_task, v_from, v_today + 14);

  perform app.audit(v_task.workspace_id, v_owner, 'task.updated', 'task', p_task, v_task.row_version + 1,
    jsonb_build_object('title', v_title, 'effective_from', v_from));
  if p_assignee is distinct from v_current.assignee_membership_id then
    perform app.notify_member(v_task.workspace_id, p_assignee, 'chore_assigned', 'You have a new chore',
      'task', p_task, 'task_assigned:' || v_new.id::text);
  end if;

  return jsonb_build_object('task_id', p_task, 'schedule_version_id', v_new.id, 'effective_from', v_from,
    'row_version', v_task.row_version + 1, 'occurrences_updated', v_updated,
    'occurrences_skipped', v_skipped, 'occurrences_created', v_created);
end;
$$;

create function public.archive_task(p_task uuid, p_expected_version int)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_task public.tasks;
  v_owner uuid;
  v_today date;
  v_cancelled int;
begin
  perform app.require_user();
  select * into v_task from public.tasks t where t.id = p_task for update;
  if not found or not app.is_owner(v_task.workspace_id) then
    perform app.fail(404, 'not_found');
  end if;
  v_owner := app.membership_id(v_task.workspace_id);
  if v_task.archived_at is not null then
    return jsonb_build_object('task_id', p_task, 'archived', true, 'row_version', v_task.row_version);
  end if;
  if v_task.row_version <> p_expected_version then
    perform app.fail(409, 'stale_version', 'This chore changed. Reload and try again.');
  end if;
  v_today := app.local_today(v_task.workspace_id);

  update public.tasks set archived_at = now(), row_version = row_version + 1, updated_at = now() where id = p_task;
  update public.occurrences set status = 'skipped', skip_reason = 'task_archived',
    row_version = row_version + 1, updated_at = now()
  where task_id = p_task and local_date >= v_today and status = 'pending' and current_submission_id is null;
  get diagnostics v_cancelled = row_count;

  perform app.audit(v_task.workspace_id, v_owner, 'task.archived', 'task', p_task, v_task.row_version + 1,
    jsonb_build_object('title', v_task.title));
  return jsonb_build_object('task_id', p_task, 'archived', true, 'row_version', v_task.row_version + 1,
    'occurrences_cancelled', v_cancelled);
end;
$$;

-- ---------------------------------------------------------------------------
-- Helper commands: submit with photos, report a problem
-- ---------------------------------------------------------------------------
create function public.submit_occurrence(
  p_occurrence uuid,
  p_expected_version int,
  p_attachment_ids uuid[],
  p_note text default null,
  p_client_captured_at timestamptz default null,
  p_idempotency_key uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_occ public.occurrences;
  v_member uuid;
  v_existing public.submissions;
  v_note text := btrim(coalesce(p_note, ''));
  v_photos int;
  v_status public.occurrence_status;
  v_submission uuid;
begin
  perform app.require_user();
  if p_idempotency_key is null then
    perform app.fail(400, 'idempotency_key_required');
  end if;
  select * into v_occ from public.occurrences o where o.id = p_occurrence for update;
  if not found then
    perform app.fail(404, 'not_found');
  end if;
  v_member := app.membership_id(v_occ.workspace_id);
  if v_member is null then
    perform app.fail(404, 'not_found');
  end if;

  -- A retry after a lost response returns the original result and changes nothing.
  select * into v_existing from public.submissions s
  where s.occurrence_id = p_occurrence and s.idempotency_key = p_idempotency_key;
  if found then
    if v_existing.author_membership_id <> v_member then
      perform app.fail(409, 'idempotency_key_reused');
    end if;
    return jsonb_build_object('submission_id', v_existing.id, 'status', v_existing.resulting_status,
      'row_version', v_occ.row_version, 'replayed', true);
  end if;

  if v_occ.assignee_membership_id <> v_member then
    if app.is_owner(v_occ.workspace_id) then
      perform app.fail(403, 'not_assigned', 'Only the assigned person can submit this chore');
    end if;
    perform app.fail(404, 'not_found');
  end if;
  if v_occ.row_version <> p_expected_version then
    perform app.fail(409, 'stale_version', 'This chore changed. Reload and try again.');
  end if;
  if v_occ.status not in ('pending', 'blocked', 'redo_requested') then
    perform app.fail(409, 'invalid_transition', 'This chore is not waiting for a submission');
  end if;
  if char_length(v_note) > 500 then
    perform app.fail(400, 'invalid_note', 'Notes must be 500 characters or fewer');
  end if;

  v_photos := app.claim_attachments(v_occ.workspace_id, p_attachment_ids, 'chore_completion', p_occurrence);
  if v_occ.photo_required and v_photos = 0 then
    perform app.fail(422, 'photo_required', 'Add a photo of the finished chore');
  end if;

  v_status := case when v_occ.review_required then 'needs_review' else 'completed' end;

  insert into public.submissions (
    workspace_id, occurrence_id, author_membership_id, client_captured_at, note, resulting_status, idempotency_key
  ) values (
    v_occ.workspace_id, p_occurrence, v_member, p_client_captured_at, v_note, v_status, p_idempotency_key
  ) returning id into v_submission;

  insert into public.submission_attachments (submission_id, attachment_id, workspace_id)
  select v_submission, x, v_occ.workspace_id from unnest(coalesce(p_attachment_ids, '{}'::uuid[])) x;

  update public.occurrences set
    status = v_status,
    current_submission_id = v_submission,
    completed_at = case when v_status = 'completed' then now() end,
    redo_reason = null,
    row_version = row_version + 1,
    updated_at = now()
  where id = p_occurrence;

  update public.issues set resolved_at = now(), resolved_by_membership = v_member,
    resolution_note = 'Resolved by a new submission'
  where occurrence_id = p_occurrence and resolved_at is null;

  perform app.audit(v_occ.workspace_id, v_member, 'chore.submitted', 'occurrence', p_occurrence,
    v_occ.row_version + 1, jsonb_build_object('title', v_occ.title, 'status', v_status));
  if v_status = 'needs_review' then
    perform app.notify_owners(v_occ.workspace_id, 'chore_needs_review', 'A chore is waiting for your review',
      'occurrence', p_occurrence, 'submission:' || v_submission::text);
  else
    perform app.notify_owners(v_occ.workspace_id, 'chore_completed', 'A chore was completed',
      'occurrence', p_occurrence, 'submission:' || v_submission::text);
  end if;

  return jsonb_build_object('submission_id', v_submission, 'status', v_status,
    'row_version', v_occ.row_version + 1, 'replayed', false);
end;
$$;

create function public.report_issue(
  p_occurrence uuid,
  p_expected_version int,
  p_reason text,
  p_attachment_id uuid default null,
  p_idempotency_key uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_occ public.occurrences;
  v_member uuid;
  v_reason text := app.clean_text(p_reason, 'reason', 1, 500);
  v_existing public.issues;
  v_issue uuid;
begin
  perform app.require_user();
  if p_idempotency_key is null then
    perform app.fail(400, 'idempotency_key_required');
  end if;
  select * into v_occ from public.occurrences o where o.id = p_occurrence for update;
  if not found then
    perform app.fail(404, 'not_found');
  end if;
  v_member := app.membership_id(v_occ.workspace_id);
  if v_member is null or (v_occ.assignee_membership_id <> v_member and not app.is_owner(v_occ.workspace_id)) then
    perform app.fail(404, 'not_found');
  end if;

  select * into v_existing from public.issues i
  where i.occurrence_id = p_occurrence and i.idempotency_key = p_idempotency_key;
  if found then
    return jsonb_build_object('issue_id', v_existing.id, 'status', v_occ.status,
      'row_version', v_occ.row_version, 'replayed', true);
  end if;

  if v_occ.assignee_membership_id <> v_member then
    perform app.fail(403, 'not_assigned', 'Only the assigned person can report a problem');
  end if;
  if v_occ.row_version <> p_expected_version then
    perform app.fail(409, 'stale_version', 'This chore changed. Reload and try again.');
  end if;
  if v_occ.status not in ('pending', 'redo_requested') then
    perform app.fail(409, 'invalid_transition', 'A problem can be reported on an open chore only');
  end if;

  if p_attachment_id is not null then
    perform app.claim_attachments(v_occ.workspace_id, array[p_attachment_id], 'chore_issue', p_occurrence);
  end if;

  insert into public.issues (workspace_id, occurrence_id, author_membership_id, reason, attachment_id, idempotency_key)
  values (v_occ.workspace_id, p_occurrence, v_member, v_reason, p_attachment_id, p_idempotency_key)
  returning id into v_issue;

  update public.occurrences set status = 'blocked', row_version = row_version + 1, updated_at = now()
  where id = p_occurrence;

  perform app.audit(v_occ.workspace_id, v_member, 'chore.blocked', 'occurrence', p_occurrence,
    v_occ.row_version + 1, jsonb_build_object('title', v_occ.title));
  perform app.notify_owners(v_occ.workspace_id, 'chore_blocked', 'A problem was reported on a chore',
    'occurrence', p_occurrence, 'issue:' || v_issue::text);

  return jsonb_build_object('issue_id', v_issue, 'status', 'blocked',
    'row_version', v_occ.row_version + 1, 'replayed', false);
end;
$$;

-- ---------------------------------------------------------------------------
-- Owner commands on an occurrence: review, resolve, skip, restore, reassign
-- ---------------------------------------------------------------------------
create function public.review_occurrence(
  p_occurrence uuid,
  p_submission uuid,
  p_expected_version int,
  p_decision public.review_decision,
  p_comment text default null,
  p_new_due_at timestamptz default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_occ public.occurrences;
  v_owner uuid;
  v_comment text := btrim(coalesce(p_comment, ''));
  v_status public.occurrence_status;
begin
  perform app.require_user();
  select * into v_occ from public.occurrences o where o.id = p_occurrence for update;
  if not found or app.membership_id(v_occ.workspace_id) is null then
    perform app.fail(404, 'not_found');
  end if;
  if not app.is_owner(v_occ.workspace_id) then
    -- Helpers can never decide a review, including on their own work.
    perform app.fail(403, 'owner_only');
  end if;
  v_owner := app.membership_id(v_occ.workspace_id);
  if v_occ.row_version <> p_expected_version then
    perform app.fail(409, 'stale_version', 'This chore changed. Reload and try again.');
  end if;
  if v_occ.current_submission_id is null or v_occ.current_submission_id <> p_submission then
    perform app.fail(409, 'not_current_submission', 'A newer submission exists. Reload and review that one.');
  end if;
  if char_length(v_comment) > 500 then
    perform app.fail(400, 'invalid_comment', 'Comments must be 500 characters or fewer');
  end if;

  if p_decision = 'approve' then
    if v_occ.status <> 'needs_review' then
      perform app.fail(409, 'invalid_transition', 'This chore is not waiting for review');
    end if;
    v_status := 'completed';
  else
    if v_occ.status not in ('needs_review', 'completed') then
      perform app.fail(409, 'invalid_transition', 'A redo can be requested on submitted work only');
    end if;
    if v_comment = '' then
      perform app.fail(400, 'reason_required', 'Say what needs to be redone');
    end if;
    if p_new_due_at is not null and p_new_due_at <= now() then
      perform app.fail(400, 'date_in_past', 'Choose a later time for the redo');
    end if;
    v_status := 'redo_requested';
  end if;

  insert into public.task_reviews (workspace_id, occurrence_id, submission_id, reviewer_membership_id, decision, comment)
  values (v_occ.workspace_id, p_occurrence, p_submission, v_owner, p_decision, v_comment);

  update public.occurrences set
    status = v_status,
    completed_at = case when v_status = 'completed' then now() end,
    redo_reason = case when v_status = 'redo_requested' then v_comment end,
    due_at = case when v_status = 'redo_requested' then coalesce(p_new_due_at, due_at) else due_at end,
    row_version = row_version + 1,
    updated_at = now()
  where id = p_occurrence;

  perform app.audit(v_occ.workspace_id, v_owner,
    case when p_decision = 'approve' then 'chore.approved' else 'chore.redo_requested' end,
    'occurrence', p_occurrence, v_occ.row_version + 1, jsonb_build_object('title', v_occ.title));
  perform app.notify_member(v_occ.workspace_id, v_occ.assignee_membership_id,
    case when p_decision = 'approve' then 'chore_approved' else 'chore_redo' end,
    case when p_decision = 'approve' then 'Your chore was approved' else 'A chore needs to be redone' end,
    'occurrence', p_occurrence, 'review:' || p_submission::text || ':' || (v_occ.row_version + 1)::text);

  return jsonb_build_object('status', v_status, 'row_version', v_occ.row_version + 1);
end;
$$;

create function public.occurrence_action(
  p_occurrence uuid,
  p_expected_version int,
  p_action text,
  p_reason text default null,
  p_new_assignee uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_occ public.occurrences;
  v_owner uuid;
  v_reason text := btrim(coalesce(p_reason, ''));
  v_status public.occurrence_status;
  v_assignee uuid;
begin
  perform app.require_user();
  select * into v_occ from public.occurrences o where o.id = p_occurrence for update;
  if not found or app.membership_id(v_occ.workspace_id) is null then
    perform app.fail(404, 'not_found');
  end if;
  if not app.is_owner(v_occ.workspace_id) then
    perform app.fail(403, 'owner_only');
  end if;
  v_owner := app.membership_id(v_occ.workspace_id);
  if v_occ.row_version <> p_expected_version then
    perform app.fail(409, 'stale_version', 'This chore changed. Reload and try again.');
  end if;
  if char_length(v_reason) > 500 then
    perform app.fail(400, 'invalid_reason', 'Reasons must be 500 characters or fewer');
  end if;
  v_status := v_occ.status;
  v_assignee := v_occ.assignee_membership_id;

  if p_action = 'resolve' then
    if v_occ.status <> 'blocked' then
      perform app.fail(409, 'invalid_transition', 'This chore has no open problem');
    end if;
    v_status := 'pending';
    update public.issues set resolved_at = now(), resolved_by_membership = v_owner,
      resolution_note = nullif(v_reason, '')
    where occurrence_id = p_occurrence and resolved_at is null;
  elsif p_action = 'skip' then
    if v_occ.status not in ('pending', 'blocked', 'needs_review', 'redo_requested') then
      perform app.fail(409, 'invalid_transition', 'This chore cannot be skipped now');
    end if;
    if v_reason = '' then
      perform app.fail(400, 'reason_required', 'Say why this chore is skipped');
    end if;
    v_status := 'skipped';
  elsif p_action = 'restore' then
    if v_occ.status <> 'skipped' then
      perform app.fail(409, 'invalid_transition', 'Only a skipped chore can be restored');
    end if;
    if v_reason = '' then
      perform app.fail(400, 'reason_required', 'Say why this chore is restored');
    end if;
    v_status := case when v_occ.current_submission_id is null then 'pending' else 'redo_requested' end;
  elsif p_action = 'reassign' then
    if v_occ.status not in ('pending', 'blocked', 'redo_requested') then
      perform app.fail(409, 'invalid_transition', 'Decide the review before reassigning this chore');
    end if;
    if v_reason = '' then
      perform app.fail(400, 'reason_required', 'Say why this chore is reassigned');
    end if;
    perform app.require_active_assignee(v_occ.workspace_id, p_new_assignee);
    if p_new_assignee = v_occ.assignee_membership_id then
      perform app.fail(409, 'same_assignee', 'This person already has the chore');
    end if;
    v_assignee := p_new_assignee;
  else
    perform app.fail(400, 'unknown_action');
  end if;

  update public.occurrences set
    status = v_status,
    assignee_membership_id = v_assignee,
    skip_reason = case when p_action = 'skip' then v_reason when p_action = 'restore' then null else skip_reason end,
    redo_reason = case when p_action = 'restore' and v_status = 'redo_requested' then v_reason else redo_reason end,
    row_version = row_version + 1,
    updated_at = now()
  where id = p_occurrence;

  perform app.audit(v_occ.workspace_id, v_owner, 'chore.' || p_action, 'occurrence', p_occurrence,
    v_occ.row_version + 1, jsonb_build_object('title', v_occ.title));
  if p_action = 'reassign' then
    perform app.notify_member(v_occ.workspace_id, v_assignee, 'chore_assigned', 'You have a new chore',
      'occurrence', p_occurrence, 'reassign:' || p_occurrence::text || ':' || (v_occ.row_version + 1)::text);
  elsif p_action in ('resolve', 'restore') then
    perform app.notify_member(v_occ.workspace_id, v_assignee, 'chore_reopened', 'A chore is ready for you again',
      'occurrence', p_occurrence, p_action || ':' || p_occurrence::text || ':' || (v_occ.row_version + 1)::text);
  end if;

  return jsonb_build_object('status', v_status, 'assignee_membership_id', v_assignee,
    'row_version', v_occ.row_version + 1);
end;
$$;

-- ---------------------------------------------------------------------------
-- Member management (needs occurrences for the unresolved-work count)
-- ---------------------------------------------------------------------------
create function public.set_member_status(p_membership uuid, p_active boolean)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_member public.memberships;
  v_owner uuid;
  v_unresolved int;
begin
  perform app.require_user();
  select * into v_member from public.memberships m where m.id = p_membership for update;
  if not found or not app.is_owner(v_member.workspace_id) then
    perform app.fail(404, 'not_found');
  end if;
  v_owner := app.membership_id(v_member.workspace_id);

  if not p_active and v_member.role = 'owner' and (
    select count(*) from public.memberships m
    where m.workspace_id = v_member.workspace_id and m.role = 'owner' and m.status = 'active'
  ) <= 1 then
    perform app.fail(409, 'final_owner', 'A household must keep one active owner');
  end if;
  if p_active and exists (
    select 1 from public.memberships m
    where m.user_id = v_member.user_id and m.status = 'active' and m.id <> v_member.id
  ) then
    perform app.fail(409, 'already_in_household');
  end if;

  if (v_member.status = 'active') <> p_active then
    update public.memberships set
      status = case when p_active then 'active' else 'inactive' end::public.member_status,
      deactivated_at = case when p_active then null else now() end
    where id = p_membership;
    perform app.audit(v_member.workspace_id, v_owner,
      case when p_active then 'member.restored' else 'member.deactivated' end,
      'membership', p_membership);
  end if;

  -- History and authorship are kept. Open work is reported, never silently reassigned.
  select count(*) into v_unresolved from public.occurrences o
  where o.assignee_membership_id = p_membership
    and o.status in ('pending', 'blocked', 'needs_review', 'redo_requested');

  return jsonb_build_object('membership_id', p_membership, 'active', p_active,
    'unresolved_assignments', v_unresolved);
end;
$$;

-- One definition for the Home card, the badge and the Chores drill-down:
--   due today   = occurrences dated today (household-local) that are not skipped
--   completed   = of those, status completed (needs_review is NOT completed)
create function public.home_summary(p_workspace uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_today date;
  v_result jsonb;
begin
  perform app.require_owner(p_workspace);
  v_today := app.local_today(p_workspace);
  select jsonb_build_object(
    'today', v_today,
    'chores_due_today', count(*) filter (where o.local_date = v_today and o.status <> 'skipped'),
    'chores_completed_today', count(*) filter (where o.local_date = v_today and o.status = 'completed'),
    'chores_needs_review', count(*) filter (where o.status = 'needs_review'),
    'chores_blocked', count(*) filter (where o.status = 'blocked')
  ) into v_result
  from public.occurrences o where o.workspace_id = p_workspace;
  return v_result || jsonb_build_object(
    'unread_notifications', (
      select count(*) from public.notifications n
      where n.workspace_id = p_workspace and n.recipient_user_id = auth.uid() and n.read_at is null
    )
  );
end;
$$;

do $$
declare
  v_fn regprocedure;
begin
  foreach v_fn in array array[
    'public.create_task(uuid, text, text, uuid, public.recurrence_kind, time, date, int[], int, boolean, boolean, uuid[], uuid)'::regprocedure,
    'public.update_task(uuid, int, text, text, uuid, public.recurrence_kind, time, date, int[], int, boolean, boolean, uuid[], boolean, date)'::regprocedure,
    'public.archive_task(uuid, int)'::regprocedure,
    'public.submit_occurrence(uuid, int, uuid[], text, timestamptz, uuid)'::regprocedure,
    'public.report_issue(uuid, int, text, uuid, uuid)'::regprocedure,
    'public.review_occurrence(uuid, uuid, int, public.review_decision, text, timestamptz)'::regprocedure,
    'public.occurrence_action(uuid, int, text, text, uuid)'::regprocedure,
    'public.set_member_status(uuid, boolean)'::regprocedure,
    'public.home_summary(uuid)'::regprocedure
  ]
  loop
    execute format('revoke all on function %s from public, anon', v_fn);
    execute format('grant execute on function %s to authenticated', v_fn);
  end loop;
end;
$$;

revoke all on all functions in schema app from public, anon;
grant execute on all functions in schema app to authenticated, service_role;
