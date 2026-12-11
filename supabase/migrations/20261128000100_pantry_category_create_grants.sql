alter table public.pantry_grants
  add column can_create boolean not null default false,
  add constraint pantry_grants_create_requires_category check (not can_create or category is not null);

-- A null create flag lets the legacy RPC preserve an existing category setting.
create function app.write_pantry_category_grant(
  p_workspace uuid, p_membership uuid, p_category text,
  p_can_update boolean, p_can_create boolean, p_granted boolean
)
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_owner uuid := app.require_owner(p_workspace);
  v_granted boolean := coalesce(p_granted, false);
  v_can_update boolean := v_granted and coalesce(p_can_update, false);
  v_can_create boolean := false;
begin
  if p_category is null or p_category not in ('rice_grains', 'fresh', 'canned', 'condiments', 'snacks', 'drinks', 'cleaning', 'toiletries', 'other') then
    perform app.fail(400, 'invalid_category');
  end if;

  -- Serialize category grant changes with helper creation and membership status changes.
  perform 1 from public.memberships m
  where m.id = p_membership and m.workspace_id = p_workspace and m.status = 'active' and m.role = 'helper'
  for no key update;
  if not found then
    perform app.fail(400, 'assignee_not_available', 'Choose an active helper of this household');
  end if;

  if v_granted then
    insert into public.pantry_grants as g (workspace_id, membership_id, category, can_update, can_create)
    values (p_workspace, p_membership, p_category, v_can_update, coalesce(p_can_create, false))
    on conflict (membership_id, category) where category is not null
    do update set can_update = excluded.can_update, can_create = coalesce(p_can_create, g.can_create)
    returning g.can_create into v_can_create;
  else
    delete from public.pantry_grants g
    where g.workspace_id = p_workspace and g.membership_id = p_membership and g.category = p_category;
  end if;

  perform app.audit(p_workspace, v_owner, case when v_granted then 'pantry.shared' else 'pantry.unshared' end,
    'membership', p_membership, null,
    jsonb_build_object('category', p_category, 'granted', v_granted, 'can_update', v_can_update, 'can_create', v_can_create));
  return jsonb_build_object('granted', v_granted, 'can_update', v_can_update, 'can_create', v_can_create);
end;
$$;

revoke all on function app.write_pantry_category_grant(uuid, uuid, text, boolean, boolean, boolean) from public, anon, authenticated;

create function public.set_pantry_category_grant(
  p_workspace uuid, p_membership uuid, p_category text,
  p_can_update boolean, p_can_create boolean, p_granted boolean
)
returns jsonb
language sql
security definer
set search_path = ''
as $$
  select app.write_pantry_category_grant(
    p_workspace, p_membership, p_category, p_can_update, coalesce(p_can_create, false), p_granted
  );
$$;

revoke all on function public.set_pantry_category_grant(uuid, uuid, text, boolean, boolean, boolean) from public, anon;
grant execute on function public.set_pantry_category_grant(uuid, uuid, text, boolean, boolean, boolean) to authenticated;

create or replace function public.set_pantry_grant(
  p_workspace uuid, p_membership uuid, p_item uuid, p_category text, p_can_update boolean, p_granted boolean
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_owner uuid;
begin
  if p_item is null and p_category is not null then
    return app.write_pantry_category_grant(p_workspace, p_membership, p_category, p_can_update, null, p_granted) - 'can_create';
  end if;

  v_owner := app.require_owner(p_workspace);
  if p_item is null or p_category is not null then
    perform app.fail(400, 'invalid_grant', 'Share one item or one category');
  end if;
  if not exists (
    select 1 from public.memberships m
    where m.id = p_membership and m.workspace_id = p_workspace and m.status = 'active' and m.role = 'helper'
  ) then
    perform app.fail(400, 'assignee_not_available', 'Choose an active helper of this household');
  end if;
  if not exists (
    select 1 from public.pantry_items i where i.id = p_item and i.workspace_id = p_workspace and i.archived_at is null
  ) then
    perform app.fail(404, 'not_found');
  end if;

  delete from public.pantry_grants g
  where g.membership_id = p_membership and g.workspace_id = p_workspace and g.item_id = p_item;
  if coalesce(p_granted, false) then
    insert into public.pantry_grants (workspace_id, membership_id, item_id, can_update)
    values (p_workspace, p_membership, p_item, coalesce(p_can_update, false));
  end if;
  perform app.audit(p_workspace, v_owner, case when coalesce(p_granted, false) then 'pantry.shared' else 'pantry.unshared' end,
    'membership', p_membership);
  return jsonb_build_object('granted', coalesce(p_granted, false), 'can_update', coalesce(p_granted, false) and coalesce(p_can_update, false));
end;
$$;

create or replace function public.save_pantry_item(
  p_workspace uuid, p_item uuid, p_expected_version int, p_name text, p_category text,
  p_unit text, p_quantity numeric, p_low_threshold numeric, p_idempotency_key uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := app.require_user();
  v_actor uuid;
  v_role public.member_role;
  v_name text;
  v_item public.pantry_items;
  v_id uuid;
  v_hash text;
  v_replay jsonb;
  v_result jsonb;
begin
  if p_item is not null then
    v_actor := app.require_owner(p_workspace);
  else
    select m.id, m.role into v_actor, v_role from public.memberships m
    where m.workspace_id = p_workspace and m.user_id = v_user and m.status = 'active'
    for share;
    if not found then
      perform app.fail(404, 'not_found');
    end if;
    if v_role = 'helper' and not exists (
      select 1 from public.pantry_grants g
      where g.workspace_id = p_workspace and g.membership_id = v_actor and g.category = p_category and g.can_create
    ) then
      perform app.fail(403, 'no_create_permission');
    end if;
  end if;

  v_name := app.clean_text(p_name, 'name', 1, 80);
  if p_category is null or p_category not in ('rice_grains', 'fresh', 'canned', 'condiments', 'snacks', 'drinks', 'cleaning', 'toiletries', 'other') then
    perform app.fail(400, 'invalid_category');
  end if;

  if p_item is null then
    if p_unit is null or p_unit not in ('pc', 'pack', 'bottle', 'can', 'box', 'sack', 'kg', 'g', 'L', 'mL') then
      perform app.fail(400, 'invalid_unit', 'Choose a unit');
    end if;
    perform app.check_quantity(p_quantity, p_unit, true);
    perform app.check_quantity(coalesce(p_low_threshold, 0), p_unit, true);
    v_hash := md5(concat_ws('|', p_workspace, v_name, p_category, p_unit, p_quantity, p_low_threshold));
    v_replay := app.idem_begin(v_user, 'save_pantry_item', p_idempotency_key, v_hash);
    if v_replay is not null then
      if v_role = 'helper' then
        v_id := (v_replay ->> 'item_id')::uuid;
        -- Hold the item's current category and archive state through the visibility check.
        perform 1 from public.pantry_items i
        where i.id = v_id and i.workspace_id = p_workspace and i.archived_at is null
        for share;
        if not found or not app.can_see_item(v_id) then
          perform app.fail(404, 'not_found');
        end if;
      end if;
      return v_replay || jsonb_build_object('replayed', true);
    end if;
    insert into public.pantry_items (workspace_id, name, category, unit, quantity, low_threshold, created_by_membership)
    values (p_workspace, v_name, p_category, p_unit, p_quantity, coalesce(p_low_threshold, 0), v_actor)
    on conflict (workspace_id, lower(name)) where archived_at is null do nothing
    returning id into v_id;
    if not found then
      if v_role = 'helper' then
        perform app.fail(409, 'pantry_save_conflict');
      end if;
      perform app.fail(409, 'item_exists', 'An item with this name is already in the pantry');
    end if;
    insert into public.pantry_adjustments (item_id, workspace_id, actor_membership_id, quantity_before, quantity_after, reason, idempotency_key)
    values (v_id, p_workspace, v_actor, 0, p_quantity, 'initial', p_idempotency_key);
    perform app.audit(p_workspace, v_actor, 'pantry.item_added', 'pantry_item', v_id, 1, jsonb_build_object('name', v_name));
    v_result := jsonb_build_object('item_id', v_id, 'row_version', 1);
    perform app.idem_finish(p_workspace, v_user, 'save_pantry_item', p_idempotency_key, v_hash, v_result);
    return v_result || jsonb_build_object('replayed', false);
  end if;

  select * into v_item from public.pantry_items i where i.id = p_item and i.workspace_id = p_workspace for update;
  if not found or v_item.archived_at is not null then
    perform app.fail(404, 'not_found');
  end if;
  if v_item.row_version is distinct from p_expected_version then
    perform app.fail(409, 'stale_version', 'This item changed. Reload and try again.');
  end if;
  if p_unit is not null and p_unit <> v_item.unit then
    perform app.fail(409, 'unit_locked', 'The unit cannot be changed. Archive this item and add it again with the new unit.');
  end if;
  perform app.check_quantity(coalesce(p_low_threshold, 0), v_item.unit, true);
  if exists (select 1 from public.pantry_items i where i.workspace_id = p_workspace and lower(i.name) = lower(v_name) and i.archived_at is null and i.id <> p_item) then
    perform app.fail(409, 'item_exists', 'An item with this name is already in the pantry');
  end if;
  update public.pantry_items set name = v_name, category = p_category, low_threshold = coalesce(p_low_threshold, 0),
    row_version = row_version + 1, updated_at = now()
  where id = p_item;
  perform app.audit(p_workspace, v_actor, 'pantry.item_changed', 'pantry_item', p_item, v_item.row_version + 1, jsonb_build_object('name', v_name));
  return jsonb_build_object('item_id', p_item, 'row_version', v_item.row_version + 1, 'replayed', false);
end;
$$;
