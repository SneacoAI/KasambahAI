-- Missing versions must not bypass concurrency checks; retries must match payment details.

create or replace function public.update_task(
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
  if v_task.row_version is distinct from p_expected_version then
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

create or replace function public.archive_task(p_task uuid, p_expected_version int)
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
  if v_task.row_version is distinct from p_expected_version then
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

create or replace function public.submit_occurrence(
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
  if v_occ.row_version is distinct from p_expected_version then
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

create or replace function public.report_issue(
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
  if v_occ.row_version is distinct from p_expected_version then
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

create or replace function public.review_occurrence(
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
  if v_occ.row_version is distinct from p_expected_version then
    perform app.fail(409, 'stale_version', 'This chore changed. Reload and try again.');
  end if;
  if v_occ.current_submission_id is null or v_occ.current_submission_id is distinct from p_submission then
    perform app.fail(409, 'not_current_submission', 'A newer submission exists. Reload and review that one.');
  end if;
  if char_length(v_comment) > 500 then
    perform app.fail(400, 'invalid_comment', 'Comments must be 500 characters or fewer');
  end if;

  if p_decision is null then
    perform app.fail(400, 'unknown_action');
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

create or replace function public.occurrence_action(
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
  if v_occ.row_version is distinct from p_expected_version then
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

create or replace function public.settle_expense(
  p_expense uuid,
  p_expected_version int,
  p_paid_on date,
  p_method text,
  p_reference text,
  p_idempotency_key uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_exp public.expenses;
  v_owner uuid;
  v_reference text := nullif(app.clean_text(p_reference, 'reference', 0, 80), '');
  v_existing public.expense_settlements;
  v_amount bigint;
  v_today date;
begin
  perform app.require_user();
  if p_idempotency_key is null then
    perform app.fail(400, 'idempotency_key_required');
  end if;
  select * into v_exp from public.expenses e where e.id = p_expense for update;
  if not found or app.membership_id(v_exp.workspace_id) is null or not app.can_see_expense(p_expense) then
    perform app.fail(404, 'not_found');
  end if;
  if not app.is_owner(v_exp.workspace_id) then
    perform app.fail(403, 'owner_only');
  end if;
  v_owner := app.membership_id(v_exp.workspace_id);

  select * into v_existing from public.expense_settlements s where s.expense_id = p_expense and s.kind = 'payment';
  if found then
    if v_existing.idempotency_key = p_idempotency_key then
      if v_existing.recorded_by_membership is distinct from v_owner
        or v_existing.paid_on is distinct from p_paid_on
        or v_existing.method is distinct from p_method
        or v_existing.reference is distinct from v_reference then
        perform app.fail(409, 'idempotency_key_reused');
      end if;
      return jsonb_build_object('status', v_exp.status, 'row_version', v_exp.row_version,
        'settlement_id', v_existing.id, 'replayed', true);
    end if;
    perform app.fail(409, 'already_paid', 'A payment is already recorded for this expense');
  end if;

  if v_exp.row_version is distinct from p_expected_version then
    perform app.fail(409, 'stale_version', 'This expense changed. Reload and try again.');
  end if;
  if v_exp.status <> 'approved' then
    perform app.fail(409, 'invalid_transition', 'Only an approved expense can be marked paid');
  end if;
  v_today := app.local_today(v_exp.workspace_id);
  if p_paid_on is null or p_paid_on > v_today or p_paid_on < v_today - 366 then
    perform app.fail(400, 'invalid_paid_on', 'Choose a payment date that is not in the future');
  end if;
  if p_method is null or p_method not in ('cash', 'gcash', 'bank', 'other') then
    perform app.fail(400, 'invalid_method');
  end if;

  select r.amount_centavos into v_amount from public.expense_revisions r where r.id = v_exp.current_revision_id;
  insert into public.expense_settlements (expense_id, workspace_id, kind, amount_centavos, paid_on, method, reference,
    recorded_by_membership, idempotency_key)
  values (p_expense, v_exp.workspace_id, 'payment', v_amount, p_paid_on, p_method, v_reference, v_owner, p_idempotency_key)
  returning * into v_existing;
  update public.expenses set status = 'paid', row_version = row_version + 1, updated_at = now() where id = p_expense;

  perform app.audit(v_exp.workspace_id, v_owner, 'expense.paid', 'expense', p_expense, v_exp.row_version + 1);
  perform app.notify_member(v_exp.workspace_id, v_exp.submitter_membership_id, 'expense_paid',
    'An expense was marked paid', 'expense', p_expense, 'expense-paid:' || p_expense::text);

  return jsonb_build_object('status', 'paid', 'row_version', v_exp.row_version + 1,
    'settlement_id', v_existing.id, 'replayed', false);
end;
$$;

create or replace function public.review_expense(
  p_expense uuid,
  p_revision uuid,
  p_expected_version int,
  p_decision public.expense_decision,
  p_reason text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_exp public.expenses;
  v_owner uuid;
  v_reason text := app.clean_text(p_reason, 'reason', 0, 300);
  v_status public.expense_status;
begin
  perform app.require_user();
  select * into v_exp from public.expenses e where e.id = p_expense for update;
  if not found or app.membership_id(v_exp.workspace_id) is null or not app.can_see_expense(p_expense) then
    perform app.fail(404, 'not_found');
  end if;
  if not app.is_owner(v_exp.workspace_id) then
    perform app.fail(403, 'owner_only');
  end if;
  v_owner := app.membership_id(v_exp.workspace_id);
  if p_decision is null or p_decision not in ('approve', 'request_correction', 'decline') then
    perform app.fail(400, 'unknown_action');
  end if;
  v_status := case p_decision when 'approve' then 'approved' when 'request_correction' then 'needs_correction' else 'declined' end;

  -- The same decision on the same revision again changes nothing and is not an error.
  if v_exp.status = v_status and v_exp.current_revision_id = p_revision and exists (
    select 1 from public.expense_decisions d
    where d.expense_id = p_expense and d.revision_id = p_revision and d.decision = p_decision
  ) then
    return jsonb_build_object('status', v_exp.status, 'row_version', v_exp.row_version, 'replayed', true);
  end if;

  if v_exp.current_revision_id is distinct from p_revision then
    perform app.fail(409, 'not_current_revision', 'A newer version of this expense arrived. Reload and review that one.');
  end if;
  if v_exp.row_version is distinct from p_expected_version then
    perform app.fail(409, 'stale_version', 'This expense changed. Reload and try again.');
  end if;
  if v_exp.status <> 'pending' then
    perform app.fail(409, 'invalid_transition', 'This expense is not waiting for review');
  end if;
  if p_decision <> 'approve' and v_reason = '' then
    perform app.fail(400, 'reason_required', 'Say what needs to change, or why it is declined');
  end if;

  insert into public.expense_decisions (expense_id, revision_id, decision, reason, decided_by_membership)
  values (p_expense, p_revision, p_decision, v_reason, v_owner);
  update public.expenses set status = v_status, decision_reason = nullif(v_reason, ''),
    row_version = row_version + 1, updated_at = now()
  where id = p_expense;

  perform app.audit(v_exp.workspace_id, v_owner, 'expense.' || p_decision::text, 'expense', p_expense, v_exp.row_version + 1);
  perform app.notify_member(v_exp.workspace_id, v_exp.submitter_membership_id,
    'expense_' || v_status::text,
    case v_status when 'approved' then 'Your expense was approved'
      when 'needs_correction' then 'An expense needs a correction' else 'An expense was declined' end,
    'expense', p_expense, 'expense-decision:' || p_expense::text || ':' || (v_exp.row_version + 1)::text);

  return jsonb_build_object('status', v_status, 'row_version', v_exp.row_version + 1, 'replayed', false);
end;
$$;
