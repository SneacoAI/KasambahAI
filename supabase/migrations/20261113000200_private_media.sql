-- Private household media: completion photos, reference photos, receipts, item and
-- profile images. One private bucket; a file can only be written to a path the server
-- issued, and can only be read through its parent record's permission.
--
-- Flow (docs/WORKFLOWS.md "Upload/save integrity"):
--   1. create_upload_intent  -> pending attachment row + object path
--   2. client uploads to exactly that path (storage policy checks the intent)
--   3. finalize-attachment edge function reads the real bytes and marks it verified
--   4. the business command links verified attachments inside its own transaction

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('household-media', 'household-media', false, 8388608, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create table public.attachments (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete restrict,
  uploader_membership_id uuid not null,
  uploader_user_id uuid not null references auth.users (id),
  purpose text not null check (purpose in (
    'chore_reference', 'chore_completion', 'chore_issue',
    'receipt', 'pantry_item', 'child_profile', 'child_note', 'profile_avatar'
  )),
  -- The record this upload was requested for (for example the chore occurrence being completed).
  parent_id uuid,
  object_path text not null unique,
  declared_mime text not null check (declared_mime in ('image/jpeg', 'image/png', 'image/webp')),
  declared_size int not null check (declared_size between 1 and 8388608),
  status text not null default 'pending' check (status in ('pending', 'verified', 'rejected')),
  verified_mime text,
  verified_size int,
  reject_reason text,
  verified_at timestamptz,
  linked_at timestamptz,
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  unique (workspace_id, id),
  foreign key (workspace_id, uploader_membership_id) references public.memberships (workspace_id, id)
);
create index attachments_uploader_idx on public.attachments (uploader_user_id, created_at desc);
create index attachments_unlinked_idx on public.attachments (created_at) where linked_at is null;

alter table public.attachments enable row level security;
revoke all on public.attachments from anon, authenticated;
-- Paths are not secrets (a path alone never authorises a read) but clients only need status.
grant select (id, workspace_id, purpose, parent_id, object_path, declared_mime, status, reject_reason, created_at)
  on public.attachments to authenticated;

-- Module migrations replace these two functions to add their own purposes and read rules.
create function app.authorize_upload(p_workspace uuid, p_membership uuid, p_purpose text, p_parent uuid)
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if p_purpose = 'profile_avatar' then
    return;
  end if;
  perform app.fail(403, 'upload_not_allowed');
end;
$$;

create function app.can_read_attachment(p_attachment uuid)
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
      and (a.uploader_user_id = auth.uid() or app.is_owner(a.workspace_id))
  );
$$;

create policy attachments_read on public.attachments for select to authenticated
  using ((select app.can_read_attachment(id)));

create function public.create_upload_intent(
  p_workspace uuid, p_purpose text, p_mime text, p_byte_size int, p_parent_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_member uuid := app.require_member(p_workspace);
  v_id uuid := gen_random_uuid();
  v_ext text;
  v_path text;
begin
  v_ext := case p_mime when 'image/jpeg' then 'jpg' when 'image/png' then 'png' when 'image/webp' then 'webp' end;
  if v_ext is null then
    perform app.fail(415, 'unsupported_media_type', 'Use a JPEG, PNG or WebP photo');
  end if;
  if p_byte_size is null or p_byte_size < 1 then
    perform app.fail(400, 'invalid_size');
  end if;
  if p_byte_size > 8388608 then
    perform app.fail(413, 'file_too_large', 'Photos must be 8 MB or smaller');
  end if;

  perform app.authorize_upload(p_workspace, v_member, p_purpose, p_parent_id);

  if (
    select count(*) from public.attachments a
    where a.uploader_user_id = auth.uid() and a.created_at > now() - interval '1 hour'
  ) >= 60 then
    perform app.fail(429, 'too_many_uploads', 'Wait a while before adding more photos');
  end if;

  v_path := p_workspace::text || '/' || v_id::text || '.' || v_ext;
  insert into public.attachments (
    id, workspace_id, uploader_membership_id, uploader_user_id, purpose, parent_id,
    object_path, declared_mime, declared_size, expires_at
  ) values (
    v_id, p_workspace, v_member, auth.uid(), p_purpose, p_parent_id,
    v_path, p_mime, p_byte_size, now() + interval '1 hour'
  );
  return jsonb_build_object('attachment_id', v_id, 'bucket', 'household-media', 'object_path', v_path);
end;
$$;

-- Called only by the finalize-attachment edge function, with the service role, after it
-- has read the stored bytes. Never granted to signed-in users.
create function public.internal_finalize_attachment(
  p_attachment uuid, p_ok boolean, p_mime text, p_size int, p_reason text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_att public.attachments;
begin
  select * into v_att from public.attachments a where a.id = p_attachment for update;
  if not found then
    perform app.fail(404, 'not_found');
  end if;
  if v_att.status = 'pending' then
    if p_ok then
      update public.attachments
      set status = 'verified', verified_mime = p_mime, verified_size = p_size, verified_at = now()
      where id = p_attachment;
    else
      update public.attachments set status = 'rejected', reject_reason = left(coalesce(p_reason, 'rejected'), 80)
      where id = p_attachment;
    end if;
  end if;
  select * into v_att from public.attachments a where a.id = p_attachment;
  return jsonb_build_object('attachment_id', v_att.id, 'status', v_att.status, 'reason', v_att.reject_reason);
end;
$$;

-- Used inside business commands: every id must be a verified, unlinked upload made by the
-- caller, in this workspace, for this purpose and parent. Marks them linked.
create function app.claim_attachments(
  p_workspace uuid, p_ids uuid[], p_purpose text, p_parent uuid
)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ids uuid[] := coalesce(p_ids, '{}'::uuid[]);
  v_expected int := coalesce(cardinality(v_ids), 0);
  v_count int;
begin
  if v_expected = 0 then
    return 0;
  end if;
  if v_expected > 6 then
    perform app.fail(400, 'too_many_photos', 'Attach up to 6 photos');
  end if;
  if (select count(distinct x) from unnest(v_ids) x) <> v_expected then
    perform app.fail(400, 'duplicate_photos');
  end if;

  update public.attachments a set linked_at = now()
  where a.id = any (v_ids)
    and a.workspace_id = p_workspace
    and a.uploader_user_id = auth.uid()
    and a.purpose = p_purpose
    and a.parent_id is not distinct from p_parent
    and a.status = 'verified'
    and a.linked_at is null;
  get diagnostics v_count = row_count;
  if v_count <> v_expected then
    perform app.fail(422, 'photo_not_ready', 'A photo did not finish uploading. Add it again.');
  end if;
  return v_count;
end;
$$;

-- ---------------------------------------------------------------------------
-- Storage policies. No update or delete policy exists: stored photos are immutable
-- for clients, and upsert is impossible.
-- ---------------------------------------------------------------------------
create function app.can_upload_object(p_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.attachments a
    where a.object_path = p_name
      and a.status = 'pending'
      and a.expires_at > now()
      and a.uploader_user_id = auth.uid()
      and app.is_member(a.workspace_id)
  );
$$;

create function app.can_read_object(p_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.attachments a
    where a.object_path = p_name and app.can_read_attachment(a.id)
  );
$$;

create policy household_media_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'household-media' and (select app.can_upload_object(name)));

create policy household_media_select on storage.objects for select to authenticated
  using (bucket_id = 'household-media' and (select app.can_read_object(name)));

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
  public.mark_notifications_read(uuid, uuid[]),
  public.create_upload_intent(uuid, text, text, int, uuid)
to authenticated;
grant execute on function public.internal_finalize_attachment(uuid, boolean, text, int, text) to service_role;
