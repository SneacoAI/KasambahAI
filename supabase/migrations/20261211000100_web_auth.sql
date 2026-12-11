-- Email owners and server-issued QR helper sessions. Legacy phone identities retain
-- their records, but do not confer email ownership or QR access.
alter table public.profiles add column contact_phone text
  check (contact_phone ~ '^\+639[0-9]{9}$');

update public.profiles p
set contact_phone = '+' || u.phone
from auth.users u
where u.id = p.user_id and u.phone_confirmed_at is not null and u.phone ~ '^639[0-9]{9}$';

revoke select on public.profiles from authenticated;
grant select (user_id, display_name, job_label, locale, created_at, updated_at)
  on public.profiles to authenticated;

alter table public.invitations
  add column kind text not null default 'join' check (kind in ('join', 'rebind')),
  add column target_membership_id uuid,
  add column claiming_at timestamptz,
  add column claim_nonce uuid,
  add foreign key (workspace_id, target_membership_id) references public.memberships (workspace_id, id),
  add check ((kind = 'rebind') = (target_membership_id is not null)),
  add check ((claiming_at is null) = (claim_nonce is null)),
  add check (kind = 'join' or claiming_at is null),
  add check (kind = 'join' or result_membership_id is null or result_membership_id = target_membership_id);

-- Old QR codes were issued for a different enrollment flow.
update public.invitations set revoked_at = now()
where redeemed_at is null and revoked_at is null and expires_at > now();

grant select (kind, target_membership_id) on public.invitations to authenticated;
revoke all on function public.preview_invitation(text), public.accept_invitation(text, text)
  from public, anon, authenticated, service_role;

-- Only the session issued through QR can exercise a helper membership. A helper
-- cannot gain a second authorized session through Auth account settings or refresh
-- an old JWT into access after a deactivation and restore.
create table app.helper_access (
  membership_id uuid primary key references public.memberships(id),
  session_id uuid,
  operation_nonce uuid,
  operation_until timestamptz,
  operator_id uuid,
  revocation_pending boolean not null default false,
  check ((operation_nonce is null) = (operation_until is null))
);
revoke all on app.helper_access from public, anon, authenticated, service_role;

create function app.owner_email_identity(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from auth.users u
    where u.id = p_user and u.deleted_at is null
      and (u.banned_until is null or u.banned_until <= now())
      and not coalesce(u.is_anonymous, false)
      and u.email is not null and u.email_confirmed_at is not null
      and lower(u.email) not like '%@internal.kasambahai.invalid'
      and coalesce(u.raw_app_meta_data->>'actor_type', 'owner_email') = 'owner_email'
  );
$$;
revoke all on function app.owner_email_identity(uuid) from public, anon, authenticated, service_role;

create function app.qr_identity(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from auth.users u
    where u.id = p_user and u.deleted_at is null
      and (u.banned_until is null or u.banned_until <= now())
      and not coalesce(u.is_anonymous, false)
      and u.email_confirmed_at is not null
      and lower(u.email) ~ '^helper-[0-9a-f-]{36}@internal\.kasambahai\.invalid$'
      and u.raw_app_meta_data->>'actor_type' = 'helper_qr'
  );
$$;
revoke all on function app.qr_identity(uuid) from public, anon, authenticated, service_role;

create function app.has_helper_session(p_membership uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from app.helper_access a
    join auth.sessions s on s.id = a.session_id
    where a.membership_id = p_membership and s.user_id = auth.uid()
      and a.session_id = nullif(auth.jwt()->>'session_id', '')::uuid
  );
$$;
revoke all on function app.has_helper_session(uuid) from public, anon, authenticated, service_role;

create or replace function app.require_user()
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
  if app.owner_email_identity(v_user) then
    return v_user;
  end if;
  if exists (select 1 from auth.users u where u.id = v_user and u.raw_app_meta_data->>'actor_type' = 'helper_qr')
    and exists (select 1 from public.memberships m where m.user_id = v_user and m.role = 'helper') then
    if not app.qr_identity(v_user) or not exists (
      select 1 from public.memberships m
      where m.user_id = v_user and m.role = 'helper' and m.status = 'active' and app.has_helper_session(m.id)
    ) then
      perform app.fail(404, 'not_found');
    end if;
    return v_user;
  end if;
  perform app.fail(403, 'email_not_verified');
  return null;
end;
$$;

create function app.require_owner_account()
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
  if exists (select 1 from auth.users u where u.id = v_user and u.raw_app_meta_data->>'actor_type' = 'helper_qr') then
    perform app.fail(403, 'owner_account_required');
  end if;
  if not app.owner_email_identity(v_user) then
    perform app.fail(403, 'email_not_verified');
  end if;
  return v_user;
end;
$$;
revoke all on function app.require_owner_account() from public, anon, authenticated, service_role;

create or replace function app.membership_id(p_workspace uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select m.id from public.memberships m
  where m.workspace_id = p_workspace and m.user_id = auth.uid() and m.status = 'active'
    and case m.role
      when 'owner' then app.owner_email_identity(m.user_id)
      when 'helper' then app.qr_identity(m.user_id) and app.has_helper_session(m.id)
    end;
$$;

create or replace function app.is_member(p_workspace uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select app.membership_id(p_workspace) is not null;
$$;

create or replace function app.is_owner(p_workspace uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select app.owner_email_identity(auth.uid()) and exists (
    select 1 from public.memberships m where m.workspace_id = p_workspace
      and m.user_id = auth.uid() and m.status = 'active' and m.role = 'owner'
  );
$$;

create or replace function app.require_owner(p_workspace uuid)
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
  perform app.require_owner_account();
  return v_membership;
end;
$$;

create or replace function app.can_see_profile(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (p_user = auth.uid() and app.owner_email_identity(p_user)) or exists (
    select 1 from public.memberships mine
    join public.memberships theirs on theirs.workspace_id = mine.workspace_id
    where mine.user_id = auth.uid() and mine.id = app.membership_id(mine.workspace_id)
      and theirs.user_id = p_user
      and (mine.role = 'owner' or theirs.role = 'owner' or p_user = mine.user_id)
  );
$$;

alter policy memberships_read on public.memberships using (
  (user_id = (select auth.uid()) and (select app.is_member(workspace_id)))
  or (select app.is_owner(workspace_id))
  or (role = 'owner' and (select app.is_member(workspace_id)))
);

create function app.contact_phone(p_value text)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_phone text := nullif(btrim(p_value), '');
begin
  if v_phone is not null and v_phone !~ '^\+639[0-9]{9}$' then
    perform app.fail(400, 'invalid_contact_phone');
  end if;
  return v_phone;
end;
$$;
revoke all on function app.contact_phone(text) from public, anon, authenticated, service_role;

drop function public.update_profile(text, text);
create function public.update_profile(p_display_name text, p_job_label text default null, p_contact_phone text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := app.require_user();
  v_display text := app.clean_text(p_display_name, 'display_name', 1, 80);
  v_job text := nullif(btrim(regexp_replace(p_job_label, '\s+', ' ', 'g')), '');
  v_phone text := app.contact_phone(p_contact_phone);
begin
  if v_job is not null then
    v_job := app.clean_text(v_job, 'job_label', 1, 60);
  end if;
  insert into public.profiles (user_id, display_name, job_label, contact_phone)
  values (v_user, v_display, v_job, v_phone)
  on conflict (user_id) do update set display_name = excluded.display_name,
    job_label = excluded.job_label, contact_phone = excluded.contact_phone, updated_at = now();
  return jsonb_build_object('display_name', v_display, 'job_label', v_job, 'contact_phone', v_phone);
end;
$$;

create function public.get_my_profile()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_user uuid := app.require_user();
begin
  return (select jsonb_build_object('user_id', p.user_id, 'display_name', p.display_name,
    'job_label', p.job_label, 'contact_phone', p.contact_phone)
    from public.profiles p where p.user_id = v_user);
end;
$$;

revoke all on function public.update_profile(text, text, text), public.get_my_profile() from public, anon, authenticated;
grant execute on function public.update_profile(text, text, text), public.get_my_profile() to authenticated;

-- All invitation creation in a household serializes on its workspace row.
create function app.issue_invitation(p_workspace uuid, p_owner uuid, p_target uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_token text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  v_id uuid;
  v_expires timestamptz := clock_timestamp() + interval '10 minutes';
  v_kind text := case when p_target is null then 'join' else 'rebind' end;
begin
  if p_target is not null then
    update public.invitations set revoked_at = now()
    where target_membership_id = p_target and redeemed_at is null
      and revoked_at is null and expires_at > now();
  end if;

  if (select count(*) from public.invitations i where i.workspace_id = p_workspace
      and i.redeemed_at is null and i.revoked_at is null and i.expires_at > now()) >= 5 then
    perform app.fail(429, 'too_many_open_invitations');
  end if;

  insert into public.invitations (workspace_id, issuer_membership_id, token_hash, expires_at, kind, target_membership_id)
  values (p_workspace, p_owner, sha256(convert_to(v_token, 'UTF8')), v_expires, v_kind, p_target)
  returning id into v_id;
  perform app.audit(p_workspace, p_owner,
    case when p_target is null then 'invitation.created' else 'invitation.rebind_created' end,
    'invitation', v_id);
  return jsonb_build_object('invitation_id', v_id, 'token', v_token, 'expires_at', v_expires,
    'kind', v_kind, 'target_membership_id', p_target);
end;
$$;
revoke all on function app.issue_invitation(uuid, uuid, uuid) from public, anon, authenticated, service_role;

create or replace function public.create_invitation(p_workspace uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner uuid := app.require_owner(p_workspace);
begin
  perform 1 from public.workspaces w where w.id = p_workspace for no key update;
  v_owner := app.require_owner(p_workspace);
  return app.issue_invitation(p_workspace, v_owner, null);
end;
$$;

create function public.create_rebind_invitation(p_membership uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_workspace uuid;
  v_target public.memberships;
  v_owner uuid;
begin
  perform app.require_user();
  select m.workspace_id into v_workspace from public.memberships m where m.id = p_membership;
  v_owner := app.require_owner(v_workspace);
  perform 1 from public.workspaces w where w.id = v_workspace for no key update;
  v_owner := app.require_owner(v_workspace);
  select * into v_target from public.memberships m where m.id = p_membership for no key update;
  if v_target.role <> 'helper' then
    perform app.fail(400, 'invalid_target');
  end if;
  if v_target.status <> 'active' then
    perform app.fail(409, 'helper_inactive');
  end if;
  if not app.qr_identity(v_target.user_id) then
    perform app.fail(409, 'invalid_target');
  end if;
  return app.issue_invitation(v_workspace, v_owner, p_membership);
end;
$$;
revoke all on function public.create_rebind_invitation(uuid) from public, anon, authenticated;
grant execute on function public.create_rebind_invitation(uuid) to authenticated;

create or replace function app.invitation_state(p_inv public.invitations)
returns text
language sql
security definer
set search_path = ''
as $$
  select case
    when p_inv.id is null then 'not_found'
    when p_inv.redeemed_at is not null then 'used'
    when p_inv.revoked_at is not null then 'revoked'
    when p_inv.expires_at <= clock_timestamp() then 'expired'
    when not exists (
      select 1 from public.memberships m
      where m.id = p_inv.issuer_membership_id and m.status = 'active' and m.role = 'owner'
        and app.owner_email_identity(m.user_id)
    ) then 'revoked'
    when p_inv.kind = 'rebind' and not exists (
      select 1 from public.memberships m
      where m.id = p_inv.target_membership_id and m.status = 'active' and m.role = 'helper'
        and app.qr_identity(m.user_id)
    ) then 'revoked'
    else 'valid'
  end;
$$;

create table public.invitation_rate_limits (
  bucket text not null,
  subject_hash bytea not null,
  window_start timestamptz not null,
  attempts int not null check (attempts > 0),
  primary key (bucket, subject_hash)
);
create index invitation_rate_limits_window_idx on public.invitation_rate_limits(window_start);
alter table public.invitation_rate_limits enable row level security;
revoke all on public.invitation_rate_limits from public, anon, authenticated, service_role;

-- Each upsert serializes increments for the same subject. Exhausted buckets stop
-- growing, and all buckets are pruned without keeping raw IPs or QR tokens.
create function public.internal_check_rate_limit(p_bucket text, p_subject text, p_charge boolean)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_limit int := case p_bucket
    when 'preview_ip' then 30
    when 'preview_failed_ip' then 10
    when 'redeem_ip' then 10
    when 'redeem_failed_token' then 5
  end;
  v_subject bytea := sha256(convert_to(p_subject, 'UTF8'));
  v_now timestamptz := clock_timestamp();
  v_attempts int;
begin
  if v_limit is null or p_subject is null then
    perform app.fail(400, 'invalid_request');
  end if;
  if not p_charge then
    return not exists (select 1 from public.invitation_rate_limits r where r.bucket = p_bucket
      and r.subject_hash = v_subject and r.window_start > v_now - interval '10 minutes' and r.attempts >= v_limit);
  end if;

  delete from public.invitation_rate_limits where window_start < v_now - interval '1 hour';
  insert into public.invitation_rate_limits as r (bucket, subject_hash, window_start, attempts)
  values (p_bucket, v_subject, v_now, 1)
  on conflict (bucket, subject_hash) do update set
    window_start = case when r.window_start <= v_now - interval '10 minutes' then v_now else r.window_start end,
    attempts = case when r.window_start <= v_now - interval '10 minutes' then 1 else r.attempts + 1 end
  where r.window_start <= v_now - interval '10 minutes' or r.attempts < v_limit
  returning attempts into v_attempts;
  return found;
end;
$$;

create function public.internal_preview_invitation(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_inv public.invitations;
  v_status text;
  v_name text;
begin
  select * into v_inv from public.invitations i where i.token_hash = sha256(convert_to(p_token, 'UTF8'));
  v_status := app.invitation_state(v_inv);
  if v_status = 'valid' then
    select name into v_name from public.workspaces w where w.id = v_inv.workspace_id;
  end if;
  return jsonb_build_object('status', v_status, 'household_name', v_name,
    'kind', case when v_status = 'valid' then v_inv.kind end,
    'expires_at', case when v_status = 'valid' then v_inv.expires_at end);
end;
$$;

create function public.internal_claim_join_invitation(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_inv public.invitations;
  v_status text;
  v_nonce uuid := gen_random_uuid();
begin
  select * into v_inv from public.invitations i where i.token_hash = sha256(convert_to(p_token, 'UTF8')) for update;
  v_status := app.invitation_state(v_inv);
  if v_status <> 'valid' then
    return jsonb_build_object('ok', false, 'reason', v_status);
  end if;
  if v_inv.kind <> 'join' or v_inv.claiming_at > clock_timestamp() - interval '30 seconds' then
    return jsonb_build_object('ok', false, 'reason', 'used');
  end if;
  update public.invitations set claiming_at = clock_timestamp(), claim_nonce = v_nonce where id = v_inv.id;
  return jsonb_build_object('ok', true, 'invitation_id', v_inv.id, 'claim_nonce', v_nonce);
end;
$$;

create function public.internal_release_join_claim(p_invitation_id uuid, p_claim_nonce uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.invitations set claiming_at = null, claim_nonce = null
  where id = p_invitation_id and claim_nonce = p_claim_nonce and redeemed_at is null;
$$;

create function public.internal_complete_join_invitation(
  p_invitation_id uuid, p_claim_nonce uuid, p_user_id uuid, p_display_name text, p_job_label text, p_contact_phone text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_inv public.invitations;
  v_status text;
  v_member uuid;
  v_display text := app.clean_text(p_display_name, 'display_name', 1, 80);
  v_job text := nullif(btrim(regexp_replace(p_job_label, '\s+', ' ', 'g')), '');
  v_phone text := app.contact_phone(p_contact_phone);
begin
  if v_job is not null then
    v_job := app.clean_text(v_job, 'job_label', 1, 60);
  end if;
  select * into v_inv from public.invitations i where i.id = p_invitation_id for update;
  -- A committed claim can be recovered if its RPC response was lost in transit.
  if v_inv.kind = 'join' and v_inv.redeemed_by = p_user_id and exists (
    select 1 from app.helper_access a
    where a.membership_id = v_inv.result_membership_id and a.operation_nonce = p_claim_nonce
  ) then
    return jsonb_build_object('ok', true, 'workspace_id', v_inv.workspace_id, 'membership_id', v_inv.result_membership_id);
  end if;
  v_status := app.invitation_state(v_inv);
  if v_status <> 'valid' then
    return jsonb_build_object('ok', false, 'reason', v_status);
  end if;
  if v_inv.kind <> 'join' or p_claim_nonce is null or v_inv.claim_nonce is distinct from p_claim_nonce
    or v_inv.claiming_at <= clock_timestamp() - interval '30 seconds' then
    return jsonb_build_object('ok', false, 'reason', 'used');
  end if;
  if not app.qr_identity(p_user_id) or not exists (
    select 1 from auth.users u where u.id = p_user_id
      and u.email = 'helper-' || p_claim_nonce::text || '@internal.kasambahai.invalid'
  ) or exists (select 1 from public.memberships m where m.user_id = p_user_id) then
    perform app.fail(409, 'invalid_target');
  end if;

  insert into public.profiles (user_id, display_name, job_label, contact_phone)
  values (p_user_id, v_display, v_job, v_phone);
  insert into public.memberships (workspace_id, user_id, role, joined_via_invitation)
  values (v_inv.workspace_id, p_user_id, 'helper', v_inv.id)
  returning id into v_member;
  insert into app.helper_access (membership_id, operation_nonce, operation_until)
  values (v_member, p_claim_nonce, clock_timestamp() + interval '2 minutes');
  update public.invitations set redeemed_at = now(), redeemed_by = p_user_id, result_membership_id = v_member,
    claiming_at = null, claim_nonce = null where id = v_inv.id;

  perform app.audit(v_inv.workspace_id, v_member, 'member.joined', 'membership', v_member);
  perform app.notify_owners(v_inv.workspace_id, 'member_joined', 'A helper joined your household',
    'membership', v_member, 'member_joined:' || v_member::text);
  return jsonb_build_object('ok', true, 'workspace_id', v_inv.workspace_id, 'membership_id', v_member);
end;
$$;

create function public.internal_redeem_rebind_invitation(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_inv public.invitations;
  v_member public.memberships;
  v_status text;
  v_email text;
  v_nonce uuid := gen_random_uuid();
begin
  select * into v_inv from public.invitations i where i.token_hash = sha256(convert_to(p_token, 'UTF8'));
  if not found or v_inv.kind <> 'rebind' then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;
  -- Match the membership -> invitation order used by creation and deactivation.
  select * into v_member from public.memberships m where m.id = v_inv.target_membership_id for no key update;
  select * into v_inv from public.invitations i where i.id = v_inv.id for update;
  v_status := app.invitation_state(v_inv);
  if v_status <> 'valid' then
    return jsonb_build_object('ok', false, 'reason', v_status);
  end if;

  update app.helper_access set operation_nonce = v_nonce, operation_until = clock_timestamp() + interval '2 minutes',
    operator_id = null
  where membership_id = v_member.id and (operation_until is null or operation_until <= clock_timestamp());
  if not found then
    perform app.fail(503, 'temporarily_unavailable');
  end if;

  select u.email into v_email from auth.users u where u.id = v_member.user_id;
  update public.invitations set redeemed_at = now(), redeemed_by = v_member.user_id,
    result_membership_id = v_member.id where id = v_inv.id;
  perform app.audit(v_inv.workspace_id, v_member.id, 'member.reconnected', 'membership', v_member.id);
  return jsonb_build_object('ok', true, 'workspace_id', v_inv.workspace_id, 'membership_id', v_member.id,
    'user_id', v_member.user_id, 'internal_email', v_email, 'operation_nonce', v_nonce);
end;
$$;

-- The service receives Auth identifiers only after binding the verified caller to
-- the target household's active owner. A private lease prevents a rebind or another
-- status request from racing Auth changes for the same member.
create function public.internal_begin_helper_operation(p_actor uuid, p_membership uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_member public.memberships;
  v_user auth.users;
  v_access app.helper_access;
  v_nonce uuid := gen_random_uuid();
begin
  if not app.owner_email_identity(p_actor) then
    perform app.fail(403, 'owner_account_required');
  end if;
  select * into v_member from public.memberships m where m.id = p_membership;
  if not found or not exists (
    select 1 from public.memberships m
    where m.workspace_id = v_member.workspace_id and m.user_id = p_actor
      and m.role = 'owner' and m.status = 'active'
  ) then
    perform app.fail(404, 'not_found');
  end if;
  if v_member.role <> 'helper' then
    return jsonb_build_object('managed', false);
  end if;

  select * into v_user from auth.users u where u.id = v_member.user_id
    and u.deleted_at is null and not coalesce(u.is_anonymous, false)
    and u.email_confirmed_at is not null and lower(u.email) ~ '^helper-[0-9a-f-]{36}@internal\.kasambahai\.invalid$'
    and u.raw_app_meta_data->>'actor_type' = 'helper_qr';
  if not found then
    return jsonb_build_object('managed', false);
  end if;
  update app.helper_access set operation_nonce = v_nonce, operator_id = p_actor,
    operation_until = clock_timestamp() + interval '2 minutes'
  where membership_id = v_member.id and (operation_until is null or operation_until <= clock_timestamp())
  returning * into v_access;
  if not found then
    perform app.fail(503, 'temporarily_unavailable');
  end if;
  return jsonb_build_object('managed', true, 'operation_nonce', v_nonce, 'user_id', v_user.id,
    'internal_email', v_user.email, 'revocation_pending', v_access.revocation_pending,
    'banned', coalesce(v_user.banned_until > now(), false));
end;
$$;

create function public.internal_finish_helper_operation(
  p_membership uuid, p_nonce uuid, p_session uuid default null
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  update app.helper_access a set
    session_id = coalesce(p_session, a.session_id),
    operation_nonce = null, operation_until = null, operator_id = null
  where a.membership_id = p_membership and a.operation_nonce = p_nonce and a.operation_until > clock_timestamp()
    and (p_session is null or (a.operator_id is null and exists (
      select 1 from public.memberships m join auth.sessions s on s.user_id = m.user_id
      where m.id = p_membership and m.status = 'active' and m.role = 'helper'
        and app.qr_identity(m.user_id) and s.id = p_session
    )));
  return found;
end;
$$;

create or replace function public.set_member_status(p_membership uuid, p_active boolean)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_workspace uuid;
  v_member public.memberships;
  v_access app.helper_access;
  v_owner uuid;
  v_unresolved int;
begin
  perform app.require_user();
  if p_active is null then
    perform app.fail(400, 'invalid_request');
  end if;
  select m.workspace_id into v_workspace from public.memberships m where m.id = p_membership;
  if not app.is_member(v_workspace) then
    perform app.fail(404, 'not_found');
  end if;
  v_owner := app.require_owner(v_workspace);
  perform 1 from public.workspaces w where w.id = v_workspace for no key update;
  v_owner := app.require_owner(v_workspace);
  select * into v_member from public.memberships m where m.id = p_membership for no key update;

  select * into v_access from app.helper_access a where a.membership_id = p_membership for update;
  if found and (
    v_access.operator_id is distinct from auth.uid()
    or v_access.operation_until is null or v_access.operation_until <= clock_timestamp()
    or v_access.operation_nonce::text is distinct from
      current_setting('request.headers', true)::jsonb->>'x-kasambahai-operation'
  ) then
    perform app.fail(403, 'owner_only');
  end if;
  if p_active and v_access.revocation_pending then
    perform app.fail(503, 'temporarily_unavailable');
  end if;

  if not p_active and v_member.role = 'owner' and (
    select count(*) from public.memberships m
    where m.workspace_id = v_workspace and m.role = 'owner' and m.status = 'active'
      and app.owner_email_identity(m.user_id)
  ) <= 1 then
    perform app.fail(409, 'final_owner', 'A household must keep one active owner');
  end if;
  if p_active and exists (
    select 1 from public.memberships m where m.user_id = v_member.user_id and m.status = 'active' and m.id <> v_member.id
  ) then
    perform app.fail(409, 'already_in_household');
  end if;

  if (v_member.status = 'active') <> p_active then
    update public.memberships set
      status = case when p_active then 'active' else 'inactive' end::public.member_status,
      deactivated_at = case when p_active then null else now() end
    where id = p_membership;
    perform app.audit(v_workspace, v_owner, case when p_active then 'member.restored' else 'member.deactivated' end,
      'membership', p_membership);
  end if;
  if not p_active then
    update public.invitations set revoked_at = now()
    where redeemed_at is null and revoked_at is null and expires_at > now()
      and (target_membership_id = p_membership or issuer_membership_id = p_membership);
    if v_member.status = 'active' then
      update app.helper_access set session_id = null, revocation_pending = true where membership_id = p_membership;
    end if;
  end if;

  -- History and authorship are kept. Open work is reported without reassigning it.
  select count(*) into v_unresolved from public.occurrences o
  where o.assignee_membership_id = p_membership
    and o.status in ('pending', 'blocked', 'needs_review', 'redo_requested');
  return jsonb_build_object('membership_id', p_membership, 'active', p_active,
    'unresolved_assignments', v_unresolved);
end;
$$;

-- Keep the lease held until the restore has committed using the owner's JWT.
create function public.internal_record_helper_revocation(p_membership uuid, p_nonce uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  update app.helper_access set revocation_pending = false
  where membership_id = p_membership and operation_nonce = p_nonce and operator_id is not null
    and operation_until > clock_timestamp() and session_id is null;
  return found;
end;
$$;

revoke all on function
  public.internal_check_rate_limit(text, text, boolean),
  public.internal_preview_invitation(text),
  public.internal_claim_join_invitation(text),
  public.internal_release_join_claim(uuid, uuid),
  public.internal_complete_join_invitation(uuid, uuid, uuid, text, text, text),
  public.internal_redeem_rebind_invitation(text),
  public.internal_begin_helper_operation(uuid, uuid),
  public.internal_finish_helper_operation(uuid, uuid, uuid),
  public.internal_record_helper_revocation(uuid, uuid)
from public, anon, authenticated;
grant execute on function
  public.internal_check_rate_limit(text, text, boolean),
  public.internal_preview_invitation(text),
  public.internal_claim_join_invitation(text),
  public.internal_release_join_claim(uuid, uuid),
  public.internal_complete_join_invitation(uuid, uuid, uuid, text, text, text),
  public.internal_redeem_rebind_invitation(text),
  public.internal_begin_helper_operation(uuid, uuid),
  public.internal_finish_helper_operation(uuid, uuid, uuid),
  public.internal_record_helper_revocation(uuid, uuid)
to service_role;

create or replace function public.create_workspace(p_household_name text, p_display_name text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := app.require_owner_account();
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

create or replace function public.list_members(p_workspace uuid)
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
    case when v_owner or m.user_id = auth.uid() then p.contact_phone end,
    m.created_at, m.deactivated_at
  from public.memberships m
  left join public.profiles p on p.user_id = m.user_id
  where m.workspace_id = p_workspace
    and (v_owner or m.id = v_me or (m.role = 'owner' and m.status = 'active'))
  order by (m.role = 'owner') desc, m.created_at;
end;
$$;

-- Recheck authorization and expiry in the final write transaction, including when
-- a helper was deactivated or reconnected while the Edge Function read the bytes.
drop function public.internal_finalize_attachment(uuid, boolean, text, int, text);
create function public.internal_finalize_attachment(
  p_attachment uuid, p_ok boolean, p_mime text, p_size int, p_reason text, p_session uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_att public.attachments;
  v_member public.memberships;
begin
  select * into v_att from public.attachments a where a.id = p_attachment;
  if not found then
    perform app.fail(404, 'not_found');
  end if;

  select * into v_member from public.memberships m
  where m.id = v_att.uploader_membership_id and m.user_id = v_att.uploader_user_id
    and m.workspace_id = v_att.workspace_id and m.status = 'active'
  for share;
  if not found or not exists (select 1 from auth.sessions s where s.id = p_session and s.user_id = v_member.user_id)
    or (v_member.role = 'owner' and not app.owner_email_identity(v_member.user_id))
    or (v_member.role = 'helper' and (
      not app.qr_identity(v_member.user_id) or not exists (
        select 1 from app.helper_access a where a.membership_id = v_member.id and a.session_id = p_session
      )
    )) then
    perform app.fail(404, 'not_found');
  end if;

  select * into v_att from public.attachments a where a.id = p_attachment for update;
  if not found then
    perform app.fail(404, 'not_found');
  end if;
  if v_att.status = 'pending' then
    if v_att.expires_at <= clock_timestamp() then
      update public.attachments set status = 'rejected', reject_reason = 'upload_expired' where id = p_attachment;
    elsif p_ok then
      update public.attachments set status = 'verified', verified_mime = p_mime,
        verified_size = p_size, verified_at = now() where id = p_attachment;
    else
      update public.attachments set status = 'rejected', reject_reason = left(coalesce(p_reason, 'rejected'), 80)
      where id = p_attachment;
    end if;
  end if;
  select * into v_att from public.attachments a where a.id = p_attachment;
  return jsonb_build_object('attachment_id', v_att.id, 'status', v_att.status, 'reason', v_att.reject_reason);
end;
$$;
revoke all on function public.internal_finalize_attachment(uuid, boolean, text, int, text, uuid)
  from public, anon, authenticated;
grant execute on function public.internal_finalize_attachment(uuid, boolean, text, int, text, uuid)
  to service_role;
