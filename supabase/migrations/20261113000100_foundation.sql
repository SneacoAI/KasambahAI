-- KasambahAI foundation: private helper schema, identity, memberships, QR invitations,
-- audit trail, in-app notifications and idempotency records.
--
-- Rules enforced here (see docs/SECURITY_PRIVACY.md, docs/QR_ONBOARDING.md):
--   * API roles can only SELECT through RLS. Every write goes through a command
--     function that derives the actor from the verified session.
--   * Roles, workspace and actor are never accepted from the client.
--   * QR invitations store only a token hash, expire, and are single use.

create schema if not exists app;
revoke all on schema app from public;
grant usage on schema app to authenticated, service_role;

-- Nothing created in public is reachable by API roles unless granted explicitly below.
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke all on functions from anon, authenticated;
alter default privileges in schema app revoke all on functions from public;

-- ---------------------------------------------------------------------------
-- Errors: PTxxx SQLSTATEs are mapped by the Data API to HTTP status xxx.
-- message carries a stable machine code; the client owns the wording.
-- ---------------------------------------------------------------------------
create function app.fail(p_status int, p_code text, p_detail text default null)
returns void
language plpgsql
set search_path = ''
as $$
begin
  raise exception using
    errcode = 'PT' || p_status::text,
    message = p_code,
    detail = coalesce(p_detail, '');
end;
$$;

create function app.clean_text(p_value text, p_field text, p_min int, p_max int)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  v text := btrim(regexp_replace(coalesce(p_value, ''), '\s+', ' ', 'g'));
begin
  if char_length(v) < p_min or char_length(v) > p_max then
    perform app.fail(400, 'invalid_' || p_field, p_field || ' must be ' || p_min || '-' || p_max || ' characters');
  end if;
  return v;
end;
$$;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------
create type public.member_role as enum ('owner', 'helper');
create type public.member_status as enum ('active', 'inactive');

create table public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 80),
  job_label text check (job_label is null or char_length(job_label) between 1 and 60),
  locale text not null default 'en' check (locale in ('en', 'fil')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  timezone text not null default 'Asia/Manila',
  created_by uuid not null references auth.users (id),
  created_at timestamptz not null default now()
);

create table public.memberships (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete restrict,
  user_id uuid not null references auth.users (id) on delete restrict,
  role public.member_role not null,
  status public.member_status not null default 'active',
  joined_via_invitation uuid,
  created_at timestamptz not null default now(),
  deactivated_at timestamptz,
  unique (workspace_id, user_id),
  unique (workspace_id, id)
);
create index memberships_user_idx on public.memberships (user_id, status);

create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete restrict,
  issuer_membership_id uuid not null,
  token_hash bytea not null unique,
  expires_at timestamptz not null,
  revoked_at timestamptz,
  redeemed_at timestamptz,
  redeemed_by uuid references auth.users (id),
  result_membership_id uuid,
  created_at timestamptz not null default now(),
  foreign key (workspace_id, issuer_membership_id) references public.memberships (workspace_id, id),
  foreign key (workspace_id, result_membership_id) references public.memberships (workspace_id, id),
  check ((redeemed_at is null) = (redeemed_by is null)),
  check ((redeemed_at is null) = (result_membership_id is null))
);
create index invitations_workspace_idx on public.invitations (workspace_id, created_at desc);

alter table public.memberships
  add constraint memberships_invitation_fk
  foreign key (joined_via_invitation) references public.invitations (id);

-- Failed token lookups, used to throttle guessing. Never stores the token itself.
create table public.invitation_attempts (
  id bigint generated always as identity primary key,
  user_id uuid not null,
  attempted_at timestamptz not null default now()
);
create index invitation_attempts_user_idx on public.invitation_attempts (user_id, attempted_at desc);

create table public.audit_events (
  id bigint generated always as identity primary key,
  workspace_id uuid not null references public.workspaces (id) on delete restrict,
  actor_membership_id uuid,
  action text not null,
  object_type text not null,
  object_id uuid,
  object_version int,
  -- Safe, minimal metadata only: no phone numbers, tokens, file paths or note bodies.
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index audit_events_workspace_idx on public.audit_events (workspace_id, created_at desc, id desc);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete restrict,
  recipient_user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null,
  -- Generic wording only. Private details stay behind the authenticated source record.
  summary text not null check (char_length(summary) <= 160),
  source_type text not null,
  source_id uuid,
  dedupe_key text not null,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  unique (recipient_user_id, dedupe_key)
);
create index notifications_recipient_idx on public.notifications (recipient_user_id, created_at desc);

create table public.idempotency_records (
  actor_user_id uuid not null,
  operation text not null,
  key uuid not null,
  workspace_id uuid not null,
  request_hash text not null,
  result jsonb not null,
  created_at timestamptz not null default now(),
  primary key (actor_user_id, operation, key)
);

-- Audit and history tables are append-only, including for the table owner's command functions.
create function app.forbid_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception using errcode = 'PT409', message = 'history_is_append_only', detail = tg_table_name;
end;
$$;

create trigger audit_events_append_only
  before update or delete on public.audit_events
  for each row execute function app.forbid_mutation();

-- ---------------------------------------------------------------------------
-- Session helpers (security definer so RLS policies can use them without recursion)
-- ---------------------------------------------------------------------------
create function app.require_user()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    perform app.fail(401, 'not_signed_in');
  end if;
  if not exists (
    select 1 from auth.users u
    where u.id = v_user and u.phone is not null and u.phone_confirmed_at is not null
  ) then
    perform app.fail(403, 'phone_not_verified');
  end if;
  return v_user;
end;
$$;

create function app.membership_id(p_workspace uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select m.id from public.memberships m
  where m.workspace_id = p_workspace and m.user_id = auth.uid() and m.status = 'active';
$$;

create function app.is_member(p_workspace uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.memberships m
    where m.workspace_id = p_workspace and m.user_id = auth.uid() and m.status = 'active'
  );
$$;

create function app.is_owner(p_workspace uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.memberships m
    where m.workspace_id = p_workspace and m.user_id = auth.uid()
      and m.status = 'active' and m.role = 'owner'
  );
$$;

-- A profile is visible to its owner, to household owners of that person, and
-- (owner profiles only) to that household's active members. Helpers never see each other.
create function app.can_see_profile(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_user = auth.uid() or exists (
    select 1
    from public.memberships mine
    join public.memberships theirs on theirs.workspace_id = mine.workspace_id
    where mine.user_id = auth.uid() and mine.status = 'active'
      and theirs.user_id = p_user
      and (mine.role = 'owner' or theirs.role = 'owner')
  );
$$;

create function app.require_member(p_workspace uuid)
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_membership uuid;
begin
  perform app.require_user();
  v_membership := app.membership_id(p_workspace);
  if v_membership is null then
    -- Same answer for "no such household" and "not a member": do not reveal existence.
    perform app.fail(404, 'not_found');
  end if;
  return v_membership;
end;
$$;

create function app.require_owner(p_workspace uuid)
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_membership uuid := app.require_member(p_workspace);
begin
  if not app.is_owner(p_workspace) then
    perform app.fail(403, 'owner_only');
  end if;
  return v_membership;
end;
$$;

create function app.local_today(p_workspace uuid)
returns date
language sql
stable
security definer
set search_path = ''
as $$
  select (now() at time zone w.timezone)::date from public.workspaces w where w.id = p_workspace;
$$;

create function app.audit(
  p_workspace uuid, p_actor uuid, p_action text, p_object_type text,
  p_object_id uuid, p_version int default null, p_metadata jsonb default '{}'::jsonb
)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.audit_events (workspace_id, actor_membership_id, action, object_type, object_id, object_version, metadata)
  values (p_workspace, p_actor, p_action, p_object_type, p_object_id, p_version, coalesce(p_metadata, '{}'::jsonb));
$$;

create function app.notify(
  p_workspace uuid, p_recipient uuid, p_kind text, p_summary text,
  p_source_type text, p_source_id uuid, p_dedupe text
)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.notifications (workspace_id, recipient_user_id, kind, summary, source_type, source_id, dedupe_key)
  values (p_workspace, p_recipient, p_kind, p_summary, p_source_type, p_source_id, p_dedupe)
  on conflict (recipient_user_id, dedupe_key) do nothing;
$$;

create function app.notify_owners(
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
  on conflict (recipient_user_id, dedupe_key) do nothing;
$$;

-- Idempotency: same key + same request returns the stored result; a different request conflicts.
create function app.idem_begin(p_user uuid, p_operation text, p_key uuid, p_request_hash text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.idempotency_records;
begin
  if p_key is null then
    perform app.fail(400, 'idempotency_key_required');
  end if;
  -- Serialise retries of the same command so two cannot both run the body.
  perform pg_advisory_xact_lock(hashtextextended(p_user::text || ':' || p_operation || ':' || p_key::text, 7));
  select * into v_row from public.idempotency_records r
  where r.actor_user_id = p_user and r.operation = p_operation and r.key = p_key;
  if not found then
    return null;
  end if;
  if v_row.request_hash <> p_request_hash then
    perform app.fail(409, 'idempotency_key_reused', 'This key was already used for a different request');
  end if;
  return v_row.result;
end;
$$;

create function app.idem_finish(
  p_workspace uuid, p_user uuid, p_operation text, p_key uuid, p_request_hash text, p_result jsonb
)
returns jsonb
language sql
security definer
set search_path = ''
as $$
  insert into public.idempotency_records (actor_user_id, operation, key, workspace_id, request_hash, result)
  values (p_user, p_operation, p_key, p_workspace, p_request_hash, p_result)
  returning result;
$$;

-- ---------------------------------------------------------------------------
-- Row level security: read-only projections. No write policies exist on purpose.
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.workspaces enable row level security;
alter table public.memberships enable row level security;
alter table public.invitations enable row level security;
alter table public.invitation_attempts enable row level security;
alter table public.audit_events enable row level security;
alter table public.notifications enable row level security;
alter table public.idempotency_records enable row level security;

revoke all on all tables in schema public from anon, authenticated;

grant select on public.profiles, public.workspaces, public.memberships, public.audit_events, public.notifications
  to authenticated;
-- The token hash is never exposed, even to the issuing owner.
grant select (id, workspace_id, issuer_membership_id, expires_at, revoked_at, redeemed_at, result_membership_id, created_at)
  on public.invitations to authenticated;

create policy profiles_read on public.profiles for select to authenticated
  using ((select app.can_see_profile(user_id)));

create policy workspaces_read on public.workspaces for select to authenticated
  using ((select app.is_member(id)));

create policy memberships_read on public.memberships for select to authenticated
  using (
    user_id = (select auth.uid())
    or (select app.is_owner(workspace_id))
    or (role = 'owner' and (select app.is_member(workspace_id)))
  );

create policy invitations_owner_read on public.invitations for select to authenticated
  using ((select app.is_owner(workspace_id)));

-- Household activity is owner-only. Helpers get their own scoped views elsewhere.
create policy audit_owner_read on public.audit_events for select to authenticated
  using ((select app.is_owner(workspace_id)));

-- An inbox belongs to its recipient only; an owner cannot read a helper's inbox.
create policy notifications_recipient_read on public.notifications for select to authenticated
  using (recipient_user_id = (select auth.uid()) and (select app.is_member(workspace_id)));

-- ---------------------------------------------------------------------------
-- Commands
-- ---------------------------------------------------------------------------
create function public.create_workspace(p_household_name text, p_display_name text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := app.require_user();
  v_name text := app.clean_text(p_household_name, 'household_name', 1, 80);
  v_display text := app.clean_text(p_display_name, 'display_name', 1, 80);
  v_workspace uuid;
  v_membership uuid;
begin
  perform pg_advisory_xact_lock(hashtextextended(v_user::text, 11));

  select m.workspace_id, m.id into v_workspace, v_membership
  from public.memberships m
  where m.user_id = v_user and m.role = 'owner' and m.status = 'active'
  limit 1;
  if found then
    return jsonb_build_object('workspace_id', v_workspace, 'membership_id', v_membership, 'created', false);
  end if;

  -- Phase 1 is one household per person.
  if exists (select 1 from public.memberships m where m.user_id = v_user) then
    perform app.fail(409, 'already_in_household');
  end if;

  insert into public.profiles (user_id, display_name) values (v_user, v_display)
  on conflict (user_id) do update set display_name = excluded.display_name, updated_at = now();

  insert into public.workspaces (name, created_by) values (v_name, v_user) returning id into v_workspace;
  insert into public.memberships (workspace_id, user_id, role) values (v_workspace, v_user, 'owner')
  returning id into v_membership;

  perform app.audit(v_workspace, v_membership, 'workspace.created', 'workspace', v_workspace);
  return jsonb_build_object('workspace_id', v_workspace, 'membership_id', v_membership, 'created', true);
end;
$$;

create function public.update_profile(p_display_name text, p_job_label text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := app.require_user();
  v_display text := app.clean_text(p_display_name, 'display_name', 1, 80);
  v_job text := nullif(btrim(coalesce(p_job_label, '')), '');
begin
  if v_job is not null then
    v_job := app.clean_text(v_job, 'job_label', 1, 60);
  end if;
  insert into public.profiles (user_id, display_name, job_label) values (v_user, v_display, v_job)
  on conflict (user_id) do update
    set display_name = excluded.display_name, job_label = excluded.job_label, updated_at = now();
  return jsonb_build_object('display_name', v_display, 'job_label', v_job);
end;
$$;

create function public.create_invitation(p_workspace uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner uuid := app.require_owner(p_workspace);
  v_token text;
  v_id uuid;
  v_expires timestamptz := now() + interval '10 minutes';
begin
  if (
    select count(*) from public.invitations i
    where i.workspace_id = p_workspace and i.redeemed_at is null and i.revoked_at is null and i.expires_at > now()
  ) >= 5 then
    perform app.fail(429, 'too_many_open_invitations', 'Revoke an unused QR code or wait for it to expire');
  end if;

  -- 244 bits from the server CSPRNG. Only the SHA-256 hash is stored.
  v_token := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  insert into public.invitations (workspace_id, issuer_membership_id, token_hash, expires_at)
  values (p_workspace, v_owner, sha256(convert_to(v_token, 'UTF8')), v_expires)
  returning id into v_id;

  perform app.audit(p_workspace, v_owner, 'invitation.created', 'invitation', v_id);
  return jsonb_build_object('invitation_id', v_id, 'token', v_token, 'expires_at', v_expires);
end;
$$;

create function public.revoke_invitation(p_invitation uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_inv public.invitations;
  v_owner uuid;
begin
  perform app.require_user();
  select * into v_inv from public.invitations i where i.id = p_invitation for update;
  if not found or not app.is_owner(v_inv.workspace_id) then
    perform app.fail(404, 'not_found');
  end if;
  v_owner := app.membership_id(v_inv.workspace_id);
  if v_inv.redeemed_at is not null then
    perform app.fail(409, 'invitation_already_used');
  end if;
  if v_inv.revoked_at is null then
    update public.invitations set revoked_at = now() where id = p_invitation;
    perform app.audit(v_inv.workspace_id, v_owner, 'invitation.revoked', 'invitation', p_invitation);
  end if;
  return jsonb_build_object('invitation_id', p_invitation, 'revoked', true);
end;
$$;

create function app.invite_rate_check(p_user uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (
    select count(*) from public.invitation_attempts a
    where a.user_id = p_user and a.attempted_at > now() - interval '10 minutes'
  ) >= 10 then
    perform app.fail(429, 'too_many_attempts', 'Wait ten minutes before trying another code');
  end if;
end;
$$;

create function app.invitation_state(p_inv public.invitations)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when p_inv.redeemed_at is not null then 'used'
    when p_inv.revoked_at is not null then 'revoked'
    when p_inv.expires_at <= now() then 'expired'
    when not exists (
      select 1 from public.memberships m
      where m.id = p_inv.issuer_membership_id and m.status = 'active' and m.role = 'owner'
    ) then 'revoked'
    else 'valid'
  end;
$$;

-- Looking at an invitation never consumes it and reveals only the household name.
create function public.preview_invitation(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := app.require_user();
  v_inv public.invitations;
  v_state text;
  v_member public.memberships;
  v_name text;
begin
  perform app.invite_rate_check(v_user);
  select * into v_inv from public.invitations i
  where i.token_hash = sha256(convert_to(coalesce(p_token, ''), 'UTF8'));
  if not found then
    insert into public.invitation_attempts (user_id) values (v_user);
    return jsonb_build_object('status', 'not_found');
  end if;

  select * into v_member from public.memberships m
  where m.workspace_id = v_inv.workspace_id and m.user_id = v_user;
  v_state := app.invitation_state(v_inv);

  if found and v_member.status = 'active' then
    v_state := 'already_member';
  elsif found then
    v_state := 'inactive_member';
  elsif v_inv.redeemed_by = v_user then
    v_state := 'already_member';
  end if;

  if v_state in ('valid', 'already_member') then
    select w.name into v_name from public.workspaces w where w.id = v_inv.workspace_id;
  end if;
  return jsonb_build_object('status', v_state, 'household_name', v_name, 'expires_at',
    case when v_state = 'valid' then v_inv.expires_at end);
end;
$$;

-- Joining: membership, token consumption, audit event and owner notification commit together.
-- Invitation-state failures are returned (not raised) so the failed attempt can be recorded.
create function public.accept_invitation(p_token text, p_display_name text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := app.require_user();
  v_display text := app.clean_text(p_display_name, 'display_name', 1, 80);
  v_inv public.invitations;
  v_member public.memberships;
  v_state text;
  v_membership uuid;
begin
  perform app.invite_rate_check(v_user);
  select * into v_inv from public.invitations i
  where i.token_hash = sha256(convert_to(coalesce(p_token, ''), 'UTF8'))
  for update;
  if not found then
    insert into public.invitation_attempts (user_id) values (v_user);
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;

  select * into v_member from public.memberships m
  where m.workspace_id = v_inv.workspace_id and m.user_id = v_user;
  if found then
    if v_member.status = 'active' then
      -- Returning redeemer or existing member: same membership, nothing consumed.
      return jsonb_build_object('ok', true, 'workspace_id', v_inv.workspace_id,
        'membership_id', v_member.id, 'already_member', true);
    end if;
    -- A deactivated helper cannot restore their own access with a QR code.
    return jsonb_build_object('ok', false, 'reason', 'inactive_member');
  end if;

  v_state := app.invitation_state(v_inv);
  if v_state <> 'valid' then
    return jsonb_build_object('ok', false, 'reason', v_state);
  end if;

  if exists (select 1 from public.memberships m where m.user_id = v_user and m.status = 'active') then
    return jsonb_build_object('ok', false, 'reason', 'already_in_household');
  end if;

  insert into public.profiles (user_id, display_name) values (v_user, v_display)
  on conflict (user_id) do update set display_name = excluded.display_name, updated_at = now();

  -- The role is fixed here. Nothing the client sends can change it.
  insert into public.memberships (workspace_id, user_id, role, joined_via_invitation)
  values (v_inv.workspace_id, v_user, 'helper', v_inv.id)
  returning id into v_membership;

  update public.invitations
  set redeemed_at = now(), redeemed_by = v_user, result_membership_id = v_membership
  where id = v_inv.id;

  perform app.audit(v_inv.workspace_id, v_membership, 'member.joined', 'membership', v_membership,
    null, jsonb_build_object('name', v_display));
  perform app.notify_owners(v_inv.workspace_id, 'member_joined', 'A helper joined your household',
    'membership', v_membership, 'member_joined:' || v_membership::text);

  return jsonb_build_object('ok', true, 'workspace_id', v_inv.workspace_id,
    'membership_id', v_membership, 'already_member', false);
end;
$$;

-- Owner sees every member with the verified phone from Auth (the only phone on record).
-- A helper sees themself and the owner's name, never other helpers or anyone else's number.
create function public.list_members(p_workspace uuid)
returns table (
  membership_id uuid, user_id uuid, role public.member_role, status public.member_status,
  display_name text, job_label text, phone text, joined_at timestamptz, deactivated_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_me uuid := app.require_member(p_workspace);
  v_owner boolean := app.is_owner(p_workspace);
begin
  return query
  select m.id, m.user_id, m.role, m.status, p.display_name, p.job_label,
    case when v_owner or m.user_id = auth.uid() then '+' || u.phone end,
    m.created_at, m.deactivated_at
  from public.memberships m
  left join public.profiles p on p.user_id = m.user_id
  left join auth.users u on u.id = m.user_id
  where m.workspace_id = p_workspace
    and (v_owner or m.id = v_me or (m.role = 'owner' and m.status = 'active'))
  order by (m.role = 'owner') desc, m.created_at;
end;
$$;

create function public.mark_notifications_read(p_workspace uuid, p_ids uuid[] default null)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count int;
begin
  perform app.require_member(p_workspace);
  update public.notifications n set read_at = now()
  where n.workspace_id = p_workspace and n.recipient_user_id = auth.uid() and n.read_at is null
    and (p_ids is null or n.id = any (p_ids));
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

-- Function privileges: command functions are callable by signed-in users only.
revoke all on all functions in schema public from public, anon, authenticated;
revoke all on all functions in schema app from public, anon;
grant execute on all functions in schema app to authenticated, service_role;
grant execute on function
  public.create_workspace(text, text),
  public.update_profile(text, text),
  public.create_invitation(uuid),
  public.revoke_invitation(uuid),
  public.preview_invitation(text),
  public.accept_invitation(text, text),
  public.list_members(uuid),
  public.mark_notifications_read(uuid, uuid[])
to authenticated;
