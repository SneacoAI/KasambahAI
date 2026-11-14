-- Expenses and reimbursements (Phase 1: submit, review, record payment).
--
-- Rules carried by this migration:
--   * Money is integer centavos (bigint). Nothing here stores or computes a float.
--   * A submitted revision, a decision and a settlement are append-only.
--   * A helper sees only their own claims. Household totals are owner-only.
--   * Approving and recording payment are owner-only, version-checked and idempotent.
--   * "Paid" is a record that the owner settled it. No payment is made by this system.

create type public.expense_status as enum (
  'pending', 'needs_correction', 'declined', 'approved', 'paid', 'voided'
);
create type public.expense_kind as enum ('reimbursement', 'household');
create type public.expense_decision as enum ('approve', 'request_correction', 'decline', 'void');
create type public.settlement_kind as enum ('payment', 'reversal');

create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete restrict,
  submitter_membership_id uuid not null references public.memberships (id) on delete restrict,
  kind public.expense_kind not null,
  status public.expense_status not null default 'pending',
  current_revision_id uuid,
  decision_reason text,
  row_version int not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index expenses_workspace_idx on public.expenses (workspace_id, status, created_at desc);
create index expenses_submitter_idx on public.expenses (submitter_membership_id, created_at desc);

create table public.expense_revisions (
  id uuid primary key default gen_random_uuid(),
  expense_id uuid not null references public.expenses (id) on delete restrict,
  workspace_id uuid not null references public.workspaces (id) on delete restrict,
  revision_no int not null,
  amount_centavos bigint not null check (amount_centavos > 0 and amount_centavos <= 10000000000),
  purchase_date date not null,
  category text not null check (category in (
    'groceries', 'market', 'utilities', 'transport', 'household', 'kids', 'medicine', 'other'
  )),
  description text not null,
  merchant text,
  no_receipt_reason text,
  author_membership_id uuid not null references public.memberships (id) on delete restrict,
  idempotency_key uuid not null,
  created_at timestamptz not null default now(),
  unique (expense_id, revision_no),
  unique (expense_id, idempotency_key)
);
alter table public.expenses
  add constraint expenses_current_revision_fk
  foreign key (current_revision_id) references public.expense_revisions (id) on delete restrict;

create table public.expense_revision_receipts (
  revision_id uuid not null references public.expense_revisions (id) on delete restrict,
  attachment_id uuid not null references public.attachments (id) on delete restrict,
  primary key (revision_id, attachment_id)
);

create table public.expense_decisions (
  id uuid primary key default gen_random_uuid(),
  expense_id uuid not null references public.expenses (id) on delete restrict,
  revision_id uuid not null references public.expense_revisions (id) on delete restrict,
  decision public.expense_decision not null,
  reason text not null default '',
  decided_by_membership uuid not null references public.memberships (id) on delete restrict,
  created_at timestamptz not null default now()
);
create index expense_decisions_expense_idx on public.expense_decisions (expense_id, created_at desc);

create table public.expense_settlements (
  id uuid primary key default gen_random_uuid(),
  expense_id uuid not null references public.expenses (id) on delete restrict,
  workspace_id uuid not null references public.workspaces (id) on delete restrict,
  kind public.settlement_kind not null,
  amount_centavos bigint not null check (amount_centavos > 0),
  paid_on date not null,
  method text not null check (method in ('cash', 'gcash', 'bank', 'other')),
  reference text,
  recorded_by_membership uuid not null references public.memberships (id) on delete restrict,
  idempotency_key uuid,
  created_at timestamptz not null default now()
);
-- One full settlement per accepted expense, and at most one reversal of it.
create unique index expense_settlements_one_payment on public.expense_settlements (expense_id) where kind = 'payment';
create unique index expense_settlements_one_reversal on public.expense_settlements (expense_id) where kind = 'reversal';

create trigger expense_revisions_append_only before update or delete on public.expense_revisions
  for each row execute function app.forbid_mutation();
create trigger expense_decisions_append_only before update or delete on public.expense_decisions
  for each row execute function app.forbid_mutation();
create trigger expense_settlements_append_only before update or delete on public.expense_settlements
  for each row execute function app.forbid_mutation();
create trigger expense_receipts_append_only before update or delete on public.expense_revision_receipts
  for each row execute function app.forbid_mutation();

-- ---------------------------------------------------------------------------
-- Who may see an expense: the owner, or the member who submitted it.
-- ---------------------------------------------------------------------------
create function app.can_see_expense(p_expense uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.expenses e
    where e.id = p_expense
      and (app.is_owner(e.workspace_id) or e.submitter_membership_id = app.membership_id(e.workspace_id))
  );
$$;

alter table public.expenses enable row level security;
alter table public.expense_revisions enable row level security;
alter table public.expense_revision_receipts enable row level security;
alter table public.expense_decisions enable row level security;
alter table public.expense_settlements enable row level security;

grant select on public.expenses, public.expense_revisions, public.expense_revision_receipts,
  public.expense_decisions, public.expense_settlements to authenticated;

create policy expenses_read on public.expenses for select to authenticated
  using ((select app.is_owner(workspace_id)) or submitter_membership_id = (select app.membership_id(workspace_id)));
create policy expense_revisions_read on public.expense_revisions for select to authenticated
  using ((select app.can_see_expense(expense_id)));
create policy expense_receipts_read on public.expense_revision_receipts for select to authenticated
  using (exists (select 1 from public.expense_revisions r where r.id = revision_id and app.can_see_expense(r.expense_id)));
create policy expense_decisions_read on public.expense_decisions for select to authenticated
  using ((select app.can_see_expense(expense_id)));
create policy expense_settlements_read on public.expense_settlements for select to authenticated
  using ((select app.can_see_expense(expense_id)));

-- ---------------------------------------------------------------------------
-- Receipts are private uploads. Any active member may upload one for their own claim;
-- the uploader and the owner can read it (see app.can_read_attachment).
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
  elsif p_purpose = 'receipt' then
    if p_parent is not null or not app.is_member(p_workspace) then
      perform app.fail(403, 'upload_not_allowed');
    end if;
    return;
  end if;
  perform app.fail(403, 'upload_not_allowed');
end;
$$;

-- ---------------------------------------------------------------------------
-- Commands
-- ---------------------------------------------------------------------------

-- Creates a claim (p_expense null) or sends a corrected revision of one the owner sent back.
create function public.submit_expense(
  p_workspace uuid,
  p_expense uuid,
  p_expected_version int,
  p_kind public.expense_kind,
  p_amount_centavos bigint,
  p_purchase_date date,
  p_category text,
  p_description text,
  p_merchant text,
  p_receipt_ids uuid[],
  p_no_receipt_reason text,
  p_idempotency_key uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := app.require_user();
  v_member uuid := app.require_member(p_workspace);
  v_owner boolean := app.is_owner(p_workspace);
  v_today date := app.local_today(p_workspace);
  v_description text := app.clean_text(p_description, 'description', 1, 300);
  v_merchant text := nullif(app.clean_text(p_merchant, 'merchant', 0, 120), '');
  v_reason text := nullif(app.clean_text(p_no_receipt_reason, 'reason', 0, 300), '');
  v_receipts uuid[] := coalesce(p_receipt_ids, '{}'::uuid[]);
  v_exp public.expenses;
  v_existing public.expense_revisions;
  v_expense uuid := p_expense;
  v_revision uuid;
  v_no int;
  v_hash text;
  v_replay jsonb;
  v_result jsonb;
begin
  if p_idempotency_key is null then
    perform app.fail(400, 'idempotency_key_required');
  end if;
  if p_amount_centavos is null or p_amount_centavos <= 0 or p_amount_centavos > 10000000000 then
    perform app.fail(400, 'invalid_amount', 'Enter an amount above zero');
  end if;
  if p_purchase_date is null or p_purchase_date > v_today or p_purchase_date < v_today - 366 then
    perform app.fail(400, 'invalid_purchase_date', 'Choose a purchase date within the last year, not in the future');
  end if;
  if p_category is null or p_category not in ('groceries', 'market', 'utilities', 'transport', 'household', 'kids', 'medicine', 'other') then
    perform app.fail(400, 'invalid_category');
  end if;
  if cardinality(v_receipts) > 4 then
    perform app.fail(400, 'too_many_photos', 'Attach up to 4 receipt photos');
  end if;
  if cardinality(v_receipts) = 0 and v_reason is null then
    perform app.fail(400, 'receipt_or_reason_required', 'Add a receipt photo, or say why there is none');
  end if;

  if p_expense is null then
    -- A helper can only claim a reimbursement for themselves.
    if not v_owner and p_kind is distinct from 'reimbursement' then
      perform app.fail(403, 'owner_only', 'Only the owner can record a household expense');
    end if;
    v_hash := md5(concat_ws('|', p_workspace, p_kind, p_amount_centavos, p_purchase_date, p_category, v_description,
      coalesce(v_merchant, ''), coalesce(v_reason, ''), array_to_string(v_receipts, ',')));
    v_replay := app.idem_begin(v_user, 'submit_expense', p_idempotency_key, v_hash);
    if v_replay is not null then
      return v_replay || jsonb_build_object('replayed', true);
    end if;

    insert into public.expenses (workspace_id, submitter_membership_id, kind, status)
    values (p_workspace, v_member, coalesce(p_kind, 'reimbursement'), 'pending')
    returning id into v_expense;
    v_no := 1;
  else
    select * into v_exp from public.expenses e where e.id = p_expense for update;
    if not found or v_exp.workspace_id <> p_workspace or not app.can_see_expense(p_expense) then
      perform app.fail(404, 'not_found');
    end if;
    select * into v_existing from public.expense_revisions r
    where r.expense_id = p_expense and r.idempotency_key = p_idempotency_key;
    if found then
      return jsonb_build_object('expense_id', p_expense, 'revision_id', v_existing.id, 'status', v_exp.status,
        'row_version', v_exp.row_version, 'replayed', true);
    end if;
    if v_exp.submitter_membership_id <> v_member then
      perform app.fail(403, 'not_submitter', 'Only the person who submitted this can correct it');
    end if;
    if v_exp.row_version is distinct from p_expected_version then
      perform app.fail(409, 'stale_version', 'This expense changed. Reload and try again.');
    end if;
    if v_exp.status <> 'needs_correction' then
      perform app.fail(409, 'invalid_transition', 'Only an expense sent back for correction can be resubmitted');
    end if;
    select coalesce(max(r.revision_no), 0) + 1 into v_no from public.expense_revisions r where r.expense_id = p_expense;
  end if;

  insert into public.expense_revisions (
    expense_id, workspace_id, revision_no, amount_centavos, purchase_date, category, description,
    merchant, no_receipt_reason, author_membership_id, idempotency_key
  ) values (
    v_expense, p_workspace, v_no, p_amount_centavos, p_purchase_date, p_category, v_description,
    v_merchant, v_reason, v_member, p_idempotency_key
  ) returning id into v_revision;

  perform app.claim_attachments(p_workspace, v_receipts, 'receipt', null);
  insert into public.expense_revision_receipts (revision_id, attachment_id)
  select v_revision, x from unnest(v_receipts) x;

  update public.expenses set
    status = 'pending',
    current_revision_id = v_revision,
    decision_reason = null,
    row_version = case when p_expense is null then 1 else row_version + 1 end,
    updated_at = now()
  where id = v_expense;

  perform app.audit(p_workspace, v_member, 'expense.submitted', 'expense', v_expense, v_no,
    jsonb_build_object('revision', v_no));
  -- Generic text: amounts and descriptions are read only after sign-in.
  perform app.notify_owners(p_workspace, 'expense_pending', 'An expense is waiting for your review',
    'expense', v_expense, 'expense:' || v_revision::text);

  v_result := jsonb_build_object('expense_id', v_expense, 'revision_id', v_revision, 'status', 'pending',
    'row_version', case when p_expense is null then 1 else v_exp.row_version + 1 end);
  if p_expense is null then
    perform app.idem_finish(p_workspace, v_user, 'submit_expense', p_idempotency_key, v_hash, v_result);
  end if;
  return v_result || jsonb_build_object('replayed', false);
end;
$$;

-- The owner accepts, sends back or declines the exact revision they looked at.
create function public.review_expense(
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
  if p_decision not in ('approve', 'request_correction', 'decline') then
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

-- Records that the owner settled an approved expense. One full settlement, once.
create function public.settle_expense(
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

-- Cancels an accepted expense. If it was already paid, the settlement is reversed, not erased.
create function public.void_expense(p_expense uuid, p_expected_version int, p_reason text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_exp public.expenses;
  v_owner uuid;
  v_reason text := app.clean_text(p_reason, 'reason', 0, 300);
  v_payment public.expense_settlements;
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
  if v_exp.status = 'voided' then
    return jsonb_build_object('status', 'voided', 'row_version', v_exp.row_version, 'replayed', true);
  end if;
  if v_exp.row_version is distinct from p_expected_version then
    perform app.fail(409, 'stale_version', 'This expense changed. Reload and try again.');
  end if;
  if v_exp.status not in ('approved', 'paid') then
    perform app.fail(409, 'invalid_transition', 'Only an approved or paid expense can be voided');
  end if;
  if v_reason = '' then
    perform app.fail(400, 'reason_required', 'Say why this expense is voided');
  end if;

  if v_exp.status = 'paid' then
    select * into v_payment from public.expense_settlements s where s.expense_id = p_expense and s.kind = 'payment';
    insert into public.expense_settlements (expense_id, workspace_id, kind, amount_centavos, paid_on, method, reference,
      recorded_by_membership)
    values (p_expense, v_exp.workspace_id, 'reversal', v_payment.amount_centavos, app.local_today(v_exp.workspace_id),
      v_payment.method, v_payment.reference, v_owner);
  end if;
  insert into public.expense_decisions (expense_id, revision_id, decision, reason, decided_by_membership)
  values (p_expense, v_exp.current_revision_id, 'void', v_reason, v_owner);
  update public.expenses set status = 'voided', decision_reason = v_reason,
    row_version = row_version + 1, updated_at = now()
  where id = p_expense;

  perform app.audit(v_exp.workspace_id, v_owner, 'expense.void', 'expense', p_expense, v_exp.row_version + 1);
  perform app.notify_member(v_exp.workspace_id, v_exp.submitter_membership_id, 'expense_voided',
    'An expense was voided', 'expense', p_expense, 'expense-void:' || p_expense::text);

  return jsonb_build_object('status', 'voided', 'row_version', v_exp.row_version + 1, 'replayed', false);
end;
$$;

-- Household totals. Owner only. Amounts are centavos sent as text so no client rounds them.
--   pending       = expenses currently pending
--   month spending = approved or paid, by purchase date inside the household-local month
--   comparison     = the same number of elapsed days in the previous month (clamped)
--   weeks          = date buckets inside the month; their sum equals the month total
create function public.expense_summary(p_workspace uuid, p_month date default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_today date;
  v_start date;
  v_end date;
  v_through date;
  v_prev_start date;
  v_prev_end date;
  v_prev_through date;
  v_result jsonb;
begin
  perform app.require_owner(p_workspace);
  v_today := app.local_today(p_workspace);
  v_start := date_trunc('month', coalesce(p_month, v_today))::date;
  v_end := (v_start + interval '1 month - 1 day')::date;
  v_through := least(v_end, greatest(v_today, v_start));
  v_prev_start := (v_start - interval '1 month')::date;
  v_prev_end := (v_start - 1);
  v_prev_through := least(v_prev_end, v_prev_start + (v_through - v_start));

  with accepted as (
    select r.amount_centavos, r.purchase_date
    from public.expenses e
    join public.expense_revisions r on r.id = e.current_revision_id
    where e.workspace_id = p_workspace and e.status in ('approved', 'paid')
  ), weeks as (
    select g.n,
      (v_start + (g.n * 7))::date as week_start,
      least(v_end, (v_start + (g.n * 7) + 6))::date as week_end
    from generate_series(0, 4) as g(n)
    where (v_start + (g.n * 7)) <= v_end
  )
  select jsonb_build_object(
    'month_start', v_start,
    'month_end', v_end,
    'compared_through', v_through,
    'pending_count', (select count(*) from public.expenses e where e.workspace_id = p_workspace and e.status = 'pending'),
    'pending_total', (select coalesce(sum(r.amount_centavos), 0)::text from public.expenses e
      join public.expense_revisions r on r.id = e.current_revision_id
      where e.workspace_id = p_workspace and e.status = 'pending'),
    'unpaid_count', (select count(*) from public.expenses e where e.workspace_id = p_workspace and e.status = 'approved'),
    'unpaid_total', (select coalesce(sum(r.amount_centavos), 0)::text from public.expenses e
      join public.expense_revisions r on r.id = e.current_revision_id
      where e.workspace_id = p_workspace and e.status = 'approved'),
    'month_total', (select coalesce(sum(a.amount_centavos), 0)::text from accepted a
      where a.purchase_date between v_start and v_end),
    'month_to_date_total', (select coalesce(sum(a.amount_centavos), 0)::text from accepted a
      where a.purchase_date between v_start and v_through),
    'previous_same_days_total', (select coalesce(sum(a.amount_centavos), 0)::text from accepted a
      where a.purchase_date between v_prev_start and v_prev_through),
    'previous_through', v_prev_through,
    'weeks', (select coalesce(jsonb_agg(jsonb_build_object(
        'start', w.week_start, 'end', w.week_end,
        'total', (select coalesce(sum(a.amount_centavos), 0)::text from accepted a
          where a.purchase_date between w.week_start and w.week_end)
      ) order by w.n), '[]'::jsonb) from weeks w)
  ) into v_result;
  return v_result;
end;
$$;

do $$
declare
  v_fn regprocedure;
begin
  foreach v_fn in array array[
    'public.submit_expense(uuid, uuid, int, public.expense_kind, bigint, date, text, text, text, uuid[], text, uuid)'::regprocedure,
    'public.review_expense(uuid, uuid, int, public.expense_decision, text)'::regprocedure,
    'public.settle_expense(uuid, int, date, text, text, uuid)'::regprocedure,
    'public.void_expense(uuid, int, text)'::regprocedure,
    'public.expense_summary(uuid, date)'::regprocedure
  ]
  loop
    execute format('revoke all on function %s from public, anon', v_fn);
    execute format('grant execute on function %s to authenticated', v_fn);
  end loop;
end;
$$;

revoke all on all functions in schema app from public, anon;
grant execute on all functions in schema app to authenticated, service_role;
