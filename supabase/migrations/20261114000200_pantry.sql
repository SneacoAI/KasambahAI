-- Pantry and shopping list (Phase 1: manual quantities, explicit units, explicit sharing).
--
-- Rules carried by this migration:
--   * Quantities are exact decimals (three places) with an explicit unit. No unit conversion.
--   * A quantity can never go below zero. Every change records before, after, who and why.
--   * A helper sees an item only through a grant on that item or its category.
--   * Marking a shopping line purchased and restocking the item is one transaction;
--     repeating it cannot add the stock twice.

create table public.pantry_items (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete restrict,
  name text not null,
  category text not null check (category in (
    'rice_grains', 'fresh', 'canned', 'condiments', 'snacks', 'drinks', 'cleaning', 'toiletries', 'other'
  )),
  unit text not null check (unit in ('pc', 'pack', 'bottle', 'can', 'box', 'sack', 'kg', 'g', 'L', 'mL')),
  quantity numeric(12, 3) not null check (quantity >= 0),
  low_threshold numeric(12, 3) not null default 0 check (low_threshold >= 0),
  archived_at timestamptz,
  row_version int not null default 1,
  created_by_membership uuid not null references public.memberships (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index pantry_items_name_idx on public.pantry_items (workspace_id, lower(name)) where archived_at is null;

create table public.pantry_grants (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete restrict,
  membership_id uuid not null references public.memberships (id) on delete cascade,
  item_id uuid references public.pantry_items (id) on delete cascade,
  category text,
  can_update boolean not null default false,
  created_at timestamptz not null default now(),
  check ((item_id is null) <> (category is null))
);
create unique index pantry_grants_item_idx on public.pantry_grants (membership_id, item_id) where item_id is not null;
create unique index pantry_grants_category_idx on public.pantry_grants (membership_id, category) where category is not null;

create table public.shopping_lines (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete restrict,
  pantry_item_id uuid references public.pantry_items (id) on delete restrict,
  label text not null,
  requested_quantity numeric(12, 3) check (requested_quantity is null or requested_quantity > 0),
  unit text,
  assigned_membership_id uuid references public.memberships (id) on delete set null,
  note text not null default '',
  status text not null default 'open' check (status in ('open', 'purchased', 'removed')),
  purchased_quantity numeric(12, 3),
  purchased_at timestamptz,
  purchased_by_membership uuid references public.memberships (id) on delete set null,
  restocked boolean not null default false,
  purchase_key uuid,
  row_version int not null default 1,
  created_by_membership uuid not null references public.memberships (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- A low item is put on the list once, however many times the button is tapped.
create unique index shopping_lines_one_open_per_item on public.shopping_lines (pantry_item_id) where status = 'open' and pantry_item_id is not null;
create index shopping_lines_workspace_idx on public.shopping_lines (workspace_id, status, created_at desc);

create table public.pantry_adjustments (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.pantry_items (id) on delete restrict,
  workspace_id uuid not null references public.workspaces (id) on delete restrict,
  actor_membership_id uuid not null references public.memberships (id) on delete restrict,
  quantity_before numeric(12, 3) not null,
  quantity_after numeric(12, 3) not null check (quantity_after >= 0),
  reason text not null check (reason in ('initial', 'used', 'restock', 'correction', 'spoiled')),
  note text not null default '',
  shopping_line_id uuid references public.shopping_lines (id) on delete restrict,
  idempotency_key uuid not null,
  created_at timestamptz not null default now(),
  unique (item_id, idempotency_key)
);
create index pantry_adjustments_item_idx on public.pantry_adjustments (item_id, created_at desc);
create trigger pantry_adjustments_append_only before update or delete on public.pantry_adjustments
  for each row execute function app.forbid_mutation();

-- ---------------------------------------------------------------------------
-- Access
-- ---------------------------------------------------------------------------
create function app.can_see_item(p_item uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.pantry_items i
    where i.id = p_item and (
      app.is_owner(i.workspace_id)
      or exists (
        select 1 from public.pantry_grants g
        where g.membership_id = app.membership_id(i.workspace_id)
          and (g.item_id = i.id or g.category = i.category)
      )
    )
  );
$$;

create function app.can_update_item(p_item uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.pantry_items i
    where i.id = p_item and (
      app.is_owner(i.workspace_id)
      or exists (
        select 1 from public.pantry_grants g
        where g.membership_id = app.membership_id(i.workspace_id)
          and (g.item_id = i.id or g.category = i.category) and g.can_update
      )
    )
  );
$$;

create function app.can_see_line(p_line uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.shopping_lines l
    where l.id = p_line and app.is_member(l.workspace_id) and (
      app.is_owner(l.workspace_id)
      or l.assigned_membership_id = app.membership_id(l.workspace_id)
      or l.created_by_membership = app.membership_id(l.workspace_id)
      or (l.pantry_item_id is not null and app.can_see_item(l.pantry_item_id))
    )
  );
$$;

-- Units counted in whole numbers. Weight and volume may carry decimals.
create function app.whole_unit(p_unit text)
returns boolean
language sql
immutable
set search_path = ''
as $$ select p_unit in ('pc', 'pack', 'bottle', 'can', 'box', 'sack'); $$;

create function app.check_quantity(p_quantity numeric, p_unit text, p_allow_zero boolean)
returns void
language plpgsql
immutable
set search_path = ''
as $$
begin
  if p_quantity is null or p_quantity < 0 or p_quantity > 999999 or (not p_allow_zero and p_quantity = 0) then
    perform app.fail(400, 'invalid_quantity', 'Enter a quantity that is not below zero');
  end if;
  if p_quantity <> round(p_quantity, 3) then
    perform app.fail(400, 'invalid_quantity', 'Use at most three decimal places');
  end if;
  if app.whole_unit(p_unit) and p_quantity <> trunc(p_quantity) then
    perform app.fail(400, 'whole_units_only', 'This unit is counted in whole numbers');
  end if;
end;
$$;

alter table public.pantry_items enable row level security;
alter table public.pantry_grants enable row level security;
alter table public.pantry_adjustments enable row level security;
alter table public.shopping_lines enable row level security;
grant select on public.pantry_items, public.pantry_grants, public.pantry_adjustments, public.shopping_lines to authenticated;

create policy pantry_items_read on public.pantry_items for select to authenticated
  using ((select app.is_member(workspace_id)) and app.can_see_item(id));
create policy pantry_grants_read on public.pantry_grants for select to authenticated
  using ((select app.is_owner(workspace_id)) or membership_id = (select app.membership_id(workspace_id)));
create policy pantry_adjustments_read on public.pantry_adjustments for select to authenticated
  using ((select app.is_member(workspace_id)) and app.can_see_item(item_id));
create policy shopping_lines_read on public.shopping_lines for select to authenticated
  using (app.can_see_line(id));

-- ---------------------------------------------------------------------------
-- Commands
-- ---------------------------------------------------------------------------

-- Owner creates an item (p_item null) or changes its name, category or low-stock level.
-- The unit is fixed once chosen: changing it would silently reinterpret the quantity.
create function public.save_pantry_item(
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
  v_owner uuid := app.require_owner(p_workspace);
  v_name text := app.clean_text(p_name, 'name', 1, 80);
  v_item public.pantry_items;
  v_id uuid;
  v_hash text;
  v_replay jsonb;
  v_result jsonb;
begin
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
      return v_replay || jsonb_build_object('replayed', true);
    end if;
    if exists (select 1 from public.pantry_items i where i.workspace_id = p_workspace and lower(i.name) = lower(v_name) and i.archived_at is null) then
      perform app.fail(409, 'item_exists', 'An item with this name is already in the pantry');
    end if;
    insert into public.pantry_items (workspace_id, name, category, unit, quantity, low_threshold, created_by_membership)
    values (p_workspace, v_name, p_category, p_unit, p_quantity, coalesce(p_low_threshold, 0), v_owner)
    returning id into v_id;
    insert into public.pantry_adjustments (item_id, workspace_id, actor_membership_id, quantity_before, quantity_after, reason, idempotency_key)
    values (v_id, p_workspace, v_owner, 0, p_quantity, 'initial', p_idempotency_key);
    perform app.audit(p_workspace, v_owner, 'pantry.item_added', 'pantry_item', v_id, 1, jsonb_build_object('name', v_name));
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
  perform app.audit(p_workspace, v_owner, 'pantry.item_changed', 'pantry_item', p_item, v_item.row_version + 1, jsonb_build_object('name', v_name));
  return jsonb_build_object('item_id', p_item, 'row_version', v_item.row_version + 1, 'replayed', false);
end;
$$;

-- Sets the quantity to what is actually on the shelf now.
create function public.adjust_pantry_item(
  p_item uuid, p_expected_version int, p_new_quantity numeric, p_reason text, p_note text, p_idempotency_key uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_item public.pantry_items;
  v_member uuid;
  v_note text := app.clean_text(p_note, 'note', 0, 200);
  v_done public.pantry_adjustments;
begin
  perform app.require_user();
  if p_idempotency_key is null then
    perform app.fail(400, 'idempotency_key_required');
  end if;
  select * into v_item from public.pantry_items i where i.id = p_item for update;
  if not found or v_item.archived_at is not null or not app.is_member(v_item.workspace_id) or not app.can_see_item(p_item) then
    perform app.fail(404, 'not_found');
  end if;
  v_member := app.membership_id(v_item.workspace_id);
  select * into v_done from public.pantry_adjustments a where a.item_id = p_item and a.idempotency_key = p_idempotency_key;
  if found then
    return jsonb_build_object('quantity', v_item.quantity::text, 'row_version', v_item.row_version, 'replayed', true);
  end if;
  if not app.can_update_item(p_item) then
    perform app.fail(403, 'no_update_permission', 'You can see this item but not change it');
  end if;
  if v_item.row_version is distinct from p_expected_version then
    perform app.fail(409, 'stale_version', 'Someone changed this item just now. Reload and try again.');
  end if;
  if p_reason is null or p_reason not in ('used', 'restock', 'correction', 'spoiled') then
    perform app.fail(400, 'invalid_reason');
  end if;
  perform app.check_quantity(p_new_quantity, v_item.unit, true);
  if p_new_quantity = v_item.quantity then
    perform app.fail(400, 'no_change', 'The quantity is already that');
  end if;
  if p_reason in ('used', 'spoiled') and p_new_quantity > v_item.quantity then
    perform app.fail(400, 'invalid_quantity', 'Using or discarding cannot raise the quantity');
  end if;
  if p_reason = 'restock' and p_new_quantity < v_item.quantity then
    perform app.fail(400, 'invalid_quantity', 'Restocking cannot lower the quantity');
  end if;

  insert into public.pantry_adjustments (item_id, workspace_id, actor_membership_id, quantity_before, quantity_after, reason, note, idempotency_key)
  values (p_item, v_item.workspace_id, v_member, v_item.quantity, p_new_quantity, p_reason, v_note, p_idempotency_key);
  update public.pantry_items set quantity = p_new_quantity, row_version = row_version + 1, updated_at = now() where id = p_item;
  perform app.audit(v_item.workspace_id, v_member, 'pantry.adjusted', 'pantry_item', p_item, v_item.row_version + 1,
    jsonb_build_object('name', v_item.name));
  if p_new_quantity <= v_item.low_threshold and v_item.quantity > v_item.low_threshold then
    perform app.notify_owners(v_item.workspace_id, 'pantry_low', 'A pantry item is running low', 'pantry_item', p_item,
      'pantry-low:' || p_item::text || ':' || (v_item.row_version + 1)::text);
  end if;
  return jsonb_build_object('quantity', p_new_quantity::numeric(12, 3)::text, 'row_version', v_item.row_version + 1, 'replayed', false);
end;
$$;

create function public.archive_pantry_item(p_item uuid, p_expected_version int)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_item public.pantry_items;
  v_owner uuid;
begin
  perform app.require_user();
  select * into v_item from public.pantry_items i where i.id = p_item for update;
  if not found or not app.is_member(v_item.workspace_id) or not app.can_see_item(p_item) then
    perform app.fail(404, 'not_found');
  end if;
  v_owner := app.require_owner(v_item.workspace_id);
  if v_item.archived_at is not null then
    return jsonb_build_object('archived', true, 'replayed', true);
  end if;
  if v_item.row_version is distinct from p_expected_version then
    perform app.fail(409, 'stale_version', 'This item changed. Reload and try again.');
  end if;
  update public.pantry_items set archived_at = now(), row_version = row_version + 1, updated_at = now() where id = p_item;
  update public.shopping_lines set status = 'removed', row_version = row_version + 1, updated_at = now()
  where pantry_item_id = p_item and status = 'open';
  delete from public.pantry_grants where item_id = p_item;
  perform app.audit(v_item.workspace_id, v_owner, 'pantry.item_archived', 'pantry_item', p_item, v_item.row_version + 1,
    jsonb_build_object('name', v_item.name));
  return jsonb_build_object('archived', true, 'replayed', false);
end;
$$;

-- Owner shares one item or one category with a helper, to view or to view and update.
create function public.set_pantry_grant(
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
  perform app.require_user();
  v_owner := app.require_owner(p_workspace);
  if (p_item is null) = (p_category is null) then
    perform app.fail(400, 'invalid_grant', 'Share one item or one category');
  end if;
  if not exists (
    select 1 from public.memberships m
    where m.id = p_membership and m.workspace_id = p_workspace and m.status = 'active' and m.role = 'helper'
  ) then
    perform app.fail(400, 'assignee_not_available', 'Choose an active helper of this household');
  end if;
  if p_item is not null and not exists (
    select 1 from public.pantry_items i where i.id = p_item and i.workspace_id = p_workspace and i.archived_at is null
  ) then
    perform app.fail(404, 'not_found');
  end if;
  if p_category is not null and p_category not in ('rice_grains', 'fresh', 'canned', 'condiments', 'snacks', 'drinks', 'cleaning', 'toiletries', 'other') then
    perform app.fail(400, 'invalid_category');
  end if;

  delete from public.pantry_grants g
  where g.membership_id = p_membership and g.workspace_id = p_workspace
    and ((p_item is not null and g.item_id = p_item) or (p_category is not null and g.category = p_category));
  if coalesce(p_granted, false) then
    insert into public.pantry_grants (workspace_id, membership_id, item_id, category, can_update)
    values (p_workspace, p_membership, p_item, p_category, coalesce(p_can_update, false));
  end if;
  perform app.audit(p_workspace, v_owner, case when coalesce(p_granted, false) then 'pantry.shared' else 'pantry.unshared' end,
    'membership', p_membership);
  return jsonb_build_object('granted', coalesce(p_granted, false), 'can_update', coalesce(p_granted, false) and coalesce(p_can_update, false));
end;
$$;

-- Adds a line (p_line null) or edits an open one. A line for a pantry item that is already
-- on the open list returns that line instead of adding a second one.
create function public.save_shopping_line(
  p_workspace uuid, p_line uuid, p_expected_version int, p_item uuid, p_label text,
  p_quantity numeric, p_unit text, p_assignee uuid, p_note text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_member uuid;
  v_owner boolean;
  v_note text := app.clean_text(p_note, 'note', 0, 200);
  v_item public.pantry_items;
  v_line public.shopping_lines;
  v_label text;
  v_unit text;
  v_id uuid;
begin
  perform app.require_user();
  v_member := app.require_member(p_workspace);
  v_owner := app.is_owner(p_workspace);

  if p_line is not null then
    select * into v_line from public.shopping_lines l where l.id = p_line and l.workspace_id = p_workspace for update;
    if not found or not app.can_see_line(p_line) then
      perform app.fail(404, 'not_found');
    end if;
    if not v_owner and v_line.created_by_membership <> v_member then
      perform app.fail(403, 'owner_only', 'Only the owner or the person who added this can change it');
    end if;
    if v_line.row_version is distinct from p_expected_version then
      perform app.fail(409, 'stale_version', 'This line changed. Reload and try again.');
    end if;
    if v_line.status <> 'open' then
      perform app.fail(409, 'invalid_transition', 'Only an open line can be changed');
    end if;
    p_item := v_line.pantry_item_id;
  end if;

  if p_item is not null then
    select * into v_item from public.pantry_items i where i.id = p_item and i.workspace_id = p_workspace;
    if not found or v_item.archived_at is not null or not app.can_see_item(p_item) then
      perform app.fail(404, 'not_found');
    end if;
    v_label := v_item.name;
    v_unit := v_item.unit;
  else
    v_label := app.clean_text(p_label, 'label', 1, 80);
    v_unit := nullif(app.clean_text(p_unit, 'unit', 0, 12), '');
  end if;
  if p_quantity is not null then
    perform app.check_quantity(p_quantity, coalesce(v_unit, 'kg'), false);
  end if;
  if p_assignee is not null then
    if not v_owner then
      perform app.fail(403, 'owner_only', 'Only the owner can assign a shopping line');
    end if;
    perform app.require_active_assignee(p_workspace, p_assignee);
  end if;

  if p_line is not null then
    update public.shopping_lines set label = v_label, requested_quantity = p_quantity, unit = v_unit,
      assigned_membership_id = case when v_owner then p_assignee else assigned_membership_id end,
      note = v_note, row_version = row_version + 1, updated_at = now()
    where id = p_line;
    return jsonb_build_object('line_id', p_line, 'row_version', v_line.row_version + 1, 'existing', false);
  end if;

  if p_item is not null then
    select l.id into v_id from public.shopping_lines l where l.pantry_item_id = p_item and l.status = 'open';
    if found then
      return jsonb_build_object('line_id', v_id, 'existing', true);
    end if;
  end if;
  insert into public.shopping_lines (workspace_id, pantry_item_id, label, requested_quantity, unit, assigned_membership_id, note, created_by_membership)
  values (p_workspace, p_item, v_label, p_quantity, v_unit, p_assignee, v_note, v_member)
  returning id into v_id;
  if p_assignee is not null then
    perform app.notify_member(p_workspace, p_assignee, 'shopping_assigned', 'You have something to buy', 'shopping_line', v_id, 'shopping:' || v_id::text);
  end if;
  return jsonb_build_object('line_id', v_id, 'row_version', 1, 'existing', false);
end;
$$;

-- Marks a line purchased. With p_restock the linked pantry item goes up by the purchased
-- quantity in the same transaction. Repeating the call changes nothing.
create function public.purchase_shopping_line(
  p_line uuid, p_expected_version int, p_quantity numeric, p_restock boolean, p_idempotency_key uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_line public.shopping_lines;
  v_item public.pantry_items;
  v_member uuid;
  v_after numeric;
begin
  perform app.require_user();
  if p_idempotency_key is null then
    perform app.fail(400, 'idempotency_key_required');
  end if;
  select * into v_line from public.shopping_lines l where l.id = p_line for update;
  if not found or not app.can_see_line(p_line) then
    perform app.fail(404, 'not_found');
  end if;
  v_member := app.membership_id(v_line.workspace_id);
  if v_line.status = 'purchased' and v_line.purchase_key = p_idempotency_key then
    return jsonb_build_object('status', 'purchased', 'restocked', v_line.restocked, 'row_version', v_line.row_version, 'replayed', true);
  end if;
  if v_line.row_version is distinct from p_expected_version then
    perform app.fail(409, 'stale_version', 'This line changed. Reload and try again.');
  end if;
  if v_line.status <> 'open' then
    perform app.fail(409, 'invalid_transition', 'This line is no longer open');
  end if;
  perform app.check_quantity(p_quantity, coalesce(v_line.unit, 'kg'), false);

  if coalesce(p_restock, false) then
    if v_line.pantry_item_id is null then
      perform app.fail(400, 'no_linked_item', 'This line is not linked to a pantry item');
    end if;
    select * into v_item from public.pantry_items i where i.id = v_line.pantry_item_id for update;
    if not found or v_item.archived_at is not null then
      perform app.fail(404, 'not_found');
    end if;
    if not app.can_update_item(v_item.id) then
      perform app.fail(403, 'no_update_permission', 'You can mark this purchased, but not change the pantry quantity');
    end if;
    -- The line takes its unit from the item when it is created; refuse if they ever differ.
    if v_line.unit is distinct from v_item.unit then
      perform app.fail(409, 'unit_mismatch', 'The line and the pantry item use different units');
    end if;
    v_after := v_item.quantity + p_quantity;
    perform app.check_quantity(v_after, v_item.unit, true);
    insert into public.pantry_adjustments (item_id, workspace_id, actor_membership_id, quantity_before, quantity_after, reason, shopping_line_id, idempotency_key)
    values (v_item.id, v_item.workspace_id, v_member, v_item.quantity, v_after, 'restock', p_line, p_idempotency_key);
    update public.pantry_items set quantity = v_after, row_version = row_version + 1, updated_at = now() where id = v_item.id;
  end if;

  update public.shopping_lines set status = 'purchased', purchased_quantity = p_quantity, purchased_at = now(),
    purchased_by_membership = v_member, restocked = coalesce(p_restock, false), purchase_key = p_idempotency_key,
    row_version = row_version + 1, updated_at = now()
  where id = p_line;
  perform app.audit(v_line.workspace_id, v_member, 'shopping.purchased', 'shopping_line', p_line, v_line.row_version + 1,
    jsonb_build_object('name', v_line.label));
  perform app.notify_owners(v_line.workspace_id, 'shopping_purchased', 'Something on the shopping list was bought',
    'shopping_line', p_line, 'purchased:' || p_line::text);
  return jsonb_build_object('status', 'purchased', 'restocked', coalesce(p_restock, false),
    'row_version', v_line.row_version + 1, 'replayed', false);
end;
$$;

create function public.remove_shopping_line(p_line uuid, p_expected_version int)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_line public.shopping_lines;
  v_member uuid;
begin
  perform app.require_user();
  select * into v_line from public.shopping_lines l where l.id = p_line for update;
  if not found or not app.can_see_line(p_line) then
    perform app.fail(404, 'not_found');
  end if;
  v_member := app.membership_id(v_line.workspace_id);
  if not app.is_owner(v_line.workspace_id) and v_line.created_by_membership <> v_member then
    perform app.fail(403, 'owner_only', 'Only the owner or the person who added this can remove it');
  end if;
  if v_line.status = 'removed' then
    return jsonb_build_object('status', 'removed', 'replayed', true);
  end if;
  if v_line.row_version is distinct from p_expected_version then
    perform app.fail(409, 'stale_version', 'This line changed. Reload and try again.');
  end if;
  if v_line.status <> 'open' then
    perform app.fail(409, 'invalid_transition', 'A purchased line stays in the history');
  end if;
  update public.shopping_lines set status = 'removed', row_version = row_version + 1, updated_at = now() where id = p_line;
  return jsonb_build_object('status', 'removed', 'replayed', false);
end;
$$;

-- Owner's counts for Home. Low stock = at or below the item's own threshold, including zero.
create function public.pantry_summary(p_workspace uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform app.require_owner(p_workspace);
  return jsonb_build_object(
    'items', (select count(*) from public.pantry_items i where i.workspace_id = p_workspace and i.archived_at is null),
    'low_stock', (select count(*) from public.pantry_items i where i.workspace_id = p_workspace and i.archived_at is null and i.quantity <= i.low_threshold),
    'shopping_open', (select count(*) from public.shopping_lines l where l.workspace_id = p_workspace and l.status = 'open')
  );
end;
$$;

do $$
declare
  v_fn regprocedure;
begin
  foreach v_fn in array array[
    'public.save_pantry_item(uuid, uuid, int, text, text, text, numeric, numeric, uuid)'::regprocedure,
    'public.adjust_pantry_item(uuid, int, numeric, text, text, uuid)'::regprocedure,
    'public.archive_pantry_item(uuid, int)'::regprocedure,
    'public.set_pantry_grant(uuid, uuid, uuid, text, boolean, boolean)'::regprocedure,
    'public.save_shopping_line(uuid, uuid, int, uuid, text, numeric, text, uuid, text)'::regprocedure,
    'public.purchase_shopping_line(uuid, int, numeric, boolean, uuid)'::regprocedure,
    'public.remove_shopping_line(uuid, int)'::regprocedure,
    'public.pantry_summary(uuid)'::regprocedure
  ]
  loop
    execute format('revoke all on function %s from public, anon', v_fn);
    execute format('grant execute on function %s to authenticated', v_fn);
  end loop;
end;
$$;

revoke all on all functions in schema app from public, anon;
grant execute on all functions in schema app to authenticated, service_role;
