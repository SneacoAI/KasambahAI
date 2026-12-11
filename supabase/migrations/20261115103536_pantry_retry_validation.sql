-- Validate retry payloads and current permissions before reporting success.

create or replace function public.adjust_pantry_item(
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
  if not app.can_update_item(p_item) then
    perform app.fail(403, 'no_update_permission', 'You can see this item but not change it');
  end if;
  select * into v_done from public.pantry_adjustments a where a.item_id = p_item and a.idempotency_key = p_idempotency_key;
  if found then
    if v_done.actor_membership_id is distinct from v_member
      or v_done.quantity_after is distinct from p_new_quantity
      or v_done.reason is distinct from p_reason
      or v_done.note is distinct from v_note
      or v_done.shopping_line_id is not null then
      perform app.fail(409, 'idempotency_key_reused');
    end if;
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

create or replace function public.purchase_shopping_line(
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
    if v_line.purchased_by_membership is distinct from v_member
      or v_line.purchased_quantity is distinct from p_quantity
      or v_line.restocked is distinct from coalesce(p_restock, false) then
      perform app.fail(409, 'idempotency_key_reused');
    end if;
    if v_line.restocked and not app.can_update_item(v_line.pantry_item_id) then
      perform app.fail(403, 'no_update_permission');
    end if;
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
