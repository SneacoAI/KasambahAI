-- A retry must refer to the same submission or issue details.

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
    if v_existing.author_membership_id is distinct from v_member
      or v_existing.note is distinct from v_note
      or v_existing.client_captured_at is distinct from p_client_captured_at
      or (select coalesce(array_agg(a.attachment_id order by a.attachment_id), '{}'::uuid[])
          from public.submission_attachments a where a.submission_id = v_existing.id)
         is distinct from (select coalesce(array_agg(distinct a order by a), '{}'::uuid[]) from unnest(p_attachment_ids) a) then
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
    if v_existing.author_membership_id is distinct from v_member
      or v_existing.reason is distinct from v_reason
      or v_existing.attachment_id is distinct from p_attachment_id then
      perform app.fail(409, 'idempotency_key_reused');
    end if;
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
