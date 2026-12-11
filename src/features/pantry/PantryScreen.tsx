import * as Crypto from 'expo-crypto';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { shortName } from '@/domain/greeting';
import { formatQuantity, PANTRY_CATEGORIES, PANTRY_CATEGORY_LABEL, type PantryCategory, parseQuantity, QUANTITY_MESSAGE, STOCK_LABEL, stockState, type StockState } from '@/domain/quantity';
import { useMembers, useRefreshHousehold } from '@/features/chores/data';
import { asApiError, listPantryGrants, listPantryItems, listShoppingLines, type PantryGrant, type PantryItem, purchaseShoppingLine, removeShoppingLine, saveShoppingLine, type ShoppingLine } from '@/lib/api';
import { useMember } from '@/lib/session';
import { color, theme } from '@/theme';
import { CategoryMark } from '@/ui/art';
import { Badge, type BadgeTone, Banner, Button, ChipRow, EmptyState, ErrorState, Icon, type IconName, LinkButton, LoadingRows, Screen, SectionLabel, styles as core, Text } from '@/ui/core';
import { Field, Sheet } from '@/ui/forms';
import { Tappable } from '@/ui/motion';

const { space, radius, border } = theme;

export const STOCK_TONE: Record<StockState, BadgeTone> = { out: 'danger', low: 'waiting', in: 'done' };
/** Status icons follow the app's rule: alert for what needs action, a downward arrow for running low. */
export const STOCK_ICON: Record<StockState, IconName | undefined> = { out: 'alert-outline', low: 'arrow-down-circle-outline', in: undefined };

export function usePantry() {
  const { workspaceId } = useMember();
  const items = useQuery({ queryKey: ['pantry', 'items', workspaceId], queryFn: () => listPantryItems(workspaceId), refetchInterval: 30_000 });
  const lines = useQuery({ queryKey: ['pantry', 'lines', workspaceId], queryFn: () => listShoppingLines(workspaceId), refetchInterval: 30_000 });
  const grants = useQuery({ queryKey: ['pantry', 'grants', workspaceId], queryFn: () => listPantryGrants(workspaceId), refetchInterval: 60_000 });
  return { items, lines, grants };
}

/** The owner may change anything; a helper only what was shared with "can update". The server checks again. */
export function canUpdateItem(item: Pick<PantryItem, 'id' | 'category'>, isOwner: boolean, membershipId: string, grants: PantryGrant[]): boolean {
  return isOwner || grants.some((g) => g.membership_id === membershipId && g.can_update && (g.item_id === item.id || g.category === item.category));
}

/**
 * Groups a helper may add new items to: only category grants with "can add". Adding never
 * implies changing amounts later; that still needs can_update. The server checks again.
 */
export function creatableCategories(membershipId: string, grants: PantryGrant[]): PantryCategory[] {
  return PANTRY_CATEGORIES.filter((c) => grants.some((g) => g.membership_id === membershipId && g.item_id === null && g.category === c && g.can_create));
}

type View2 = 'stock' | 'shopping';
type StockFilter = 'all' | 'in' | 'low';

export function PantryScreen() {
  const { workspaceId, isOwner, membershipId } = useMember();
  const { items, lines, grants } = usePantry();
  const members = useMembers();
  const refresh = useRefreshHousehold();
  const [view, setView] = useState<View2>('stock');
  const [filter, setFilter] = useState<StockFilter>('all');
  const [search, setSearch] = useState('');
  const [newLine, setNewLine] = useState('');
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [buying, setBuying] = useState<ShoppingLine | null>(null);
  const [bought, setBought] = useState('');
  const [boughtError, setBoughtError] = useState<string | null>(null);
  const buyKey = useRef(Crypto.randomUUID());
  const inFlight = useRef(false);

  const all = useMemo(() => items.data ?? [], [items.data]);
  const open = (lines.data ?? []).filter((l) => l.status === 'open');
  const done = (lines.data ?? []).filter((l) => l.status === 'purchased').slice(0, 8);
  const shown = all.filter((i) => {
    const state = stockState(i.quantity, i.low_threshold);
    if (filter === 'in' && state !== 'in') return false;
    if (filter === 'low' && state === 'in') return false;
    return search.trim() === '' || i.name.toLowerCase().includes(search.trim().toLowerCase());
  });
  const lowCount = all.filter((i) => stockState(i.quantity, i.low_threshold) !== 'in').length;
  const linked = buying?.pantry_item_id ? all.find((i) => i.id === buying.pantry_item_id) : undefined;
  const mayRestock = Boolean(linked) && canUpdateItem(linked!, isOwner, membershipId, grants.data ?? []);
  // Fail closed: a helper sees Add only while their current grants were read successfully.
  const addable = isOwner || grants.isError ? [] : creatableCategories(membershipId, grants.data ?? []);
  const mayAdd = isOwner || addable.length > 0;

  const run = async (label: string, work: () => Promise<unknown>) => {
    if (inFlight.current) return false;
    inFlight.current = true;
    setFailure(null);
    setBusy(label);
    try {
      await work();
      await refresh();
      return true;
    } catch (e) {
      const error = asApiError(e).app;
      if (error.kind === 'conflict' || error.kind === 'not_found') void refresh();
      setFailure(error.message);
      return false;
    } finally {
      inFlight.current = false;
      setBusy(null);
    }
  };

  const addLine = async () => {
    const label = newLine.trim();
    if (label === '') return setFailure('Say what to buy first.');
    if (await run('Adding…', () => saveShoppingLine(workspaceId, { itemId: null, label, quantity: null, assignee: null, note: '' }))) setNewLine('');
  };

  const startBuying = (line: ShoppingLine) => {
    buyKey.current = Crypto.randomUUID();
    setBought(line.requested_quantity ? formatQuantity(line.requested_quantity, null) : '');
    setBoughtError(null);
    setBuying(line);
  };

  const buy = async (restock: boolean) => {
    if (!buying) return;
    const parsed = parseQuantity(bought, buying.unit, false);
    if (!parsed.ok) return setBoughtError(parsed.problem === 'required' ? 'Enter how much was bought.' : QUANTITY_MESSAGE[parsed.problem]);
    setBoughtError(null);
    const line = buying;
    const ok = await run(restock ? 'Restocking…' : 'Saving…', () => purchaseShoppingLine(line, parsed.text, restock, buyKey.current));
    // A lost response may already have committed. Keep the details and command
    // key so a retry can recover that result instead of becoming a new purchase.
    if (ok) setBuying(null);
  };

  return (
    <Screen
      title="Pantry"
      onRefresh={refresh}
      edges={['top']}
      tabbed
      right={mayAdd && view === 'stock' ? <Button label="Add" variant="tint" icon="plus" compact onPress={() => router.push('/pantry-item/new')} accessibilityHint="Add a pantry item" /> : undefined}>
      <ChipRow
        bleed
        label="Pantry or shopping list"
        value={view}
        onChange={setView}
        options={[
          { value: 'stock', label: 'On the shelf', icon: 'package-variant' },
          { value: 'shopping', label: 'To buy', icon: 'cart-outline', count: open.length },
        ]}
      />
      {failure ? <Banner message={failure} /> : null}

      {view === 'stock' ? (
        items.isPending ? (
          <LoadingRows rows={4} label="Loading the pantry" />
        ) : items.isError && all.length === 0 ? (
          <ErrorState message={asApiError(items.error).app.message} onRetry={() => void items.refetch()} />
        ) : all.length === 0 ? (
          <EmptyState
            art="pantry"
            title={isOwner ? 'Nothing in the pantry yet' : 'Wala pang naka-share.'}
            body={
              isOwner
                ? 'Add what the house keeps in stock, with how much there is and when it counts as low.'
                : mayAdd
                  ? `Nothing is in your shared groups yet. You can add items in ${addable.map((c) => PANTRY_CATEGORY_LABEL[c]).join(', ')}.`
                  : 'The owner has not shared any pantry items with you yet.'
            }
            actionLabel={mayAdd ? 'Add an item' : undefined}
            onAction={() => router.push('/pantry-item/new')}
          />
        ) : (
          <>
            <Field label="Search" value={search} onChangeText={setSearch} placeholder="Bigas, sabon…" autoCapitalize="none" returnKeyType="search" />
            <ChipRow
              bleed
              label="Filter by stock"
              value={filter}
              onChange={setFilter}
              options={[
                { value: 'all', label: 'All' },
                { value: 'in', label: 'In stock' },
                { value: 'low', label: 'Low stock', count: lowCount },
              ]}
            />
            {shown.length === 0 ? (
              <EmptyState icon="magnify" title="Nothing matches" body="Try another word or filter." />
            ) : (
              <View style={{ gap: space[2] }}>
                {shown.map((i) => (
                  <StockRow key={i.id} item={i} onPress={() => router.push({ pathname: '/pantry-item/[id]', params: { id: i.id } })} />
                ))}
              </View>
            )}
          </>
        )
      ) : (
        <>
          <View style={{ gap: space[2] }}>
            <Field label="Add to the list" hint="Anything to buy, like Kandila or Yelo." value={newLine} onChangeText={setNewLine} maxLength={80} returnKeyType="done" onSubmitEditing={() => void addLine()} />
            <Button label="Add to the list" variant="secondary" compact icon="plus" busyLabel={busy === 'Adding…' ? busy : null} onPress={() => void addLine()} />
          </View>
          {lines.isPending ? (
            <LoadingRows rows={3} label="Loading the shopping list" />
          ) : lines.isError ? (
            <ErrorState message={asApiError(lines.error).app.message} onRetry={() => void lines.refetch()} />
          ) : open.length === 0 ? (
            <EmptyState art="pantry" title="Nothing to buy" body="Low items can be added from the shelf with one tap, or type something above." />
          ) : (
            <View style={{ gap: space[2] }}>
              {open.map((l) => {
                const who = l.assigned_membership_id === membershipId ? 'For you' : isOwner && l.assigned_membership_id ? `For ${shortName(members.byId.get(l.assigned_membership_id)?.display_name) || 'a helper'}` : null;
                const mayRemove = isOwner || l.created_by_membership === membershipId;
                return (
                  <View key={l.id} style={styles.line}>
                    <View style={{ flexDirection: 'row', gap: space[3], alignItems: 'center' }}>
                      <View style={styles.cartTile}>
                        <Icon name="cart-outline" size={22} tint={color.pantryInk} />
                      </View>
                      <View style={{ flex: 1, gap: 2 }}>
                        <Text variant="bodyStrong">
                          {l.label}
                          {l.requested_quantity ? ` · ${formatQuantity(l.requested_quantity, l.unit)}` : ''}
                        </Text>
                        <Text variant="small" tone="muted">
                          {[who, l.pantry_item_id ? 'From the pantry' : 'Not a pantry item', l.note].filter(Boolean).join(' · ')}
                        </Text>
                      </View>
                    </View>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[3], flexWrap: 'wrap' }}>
                      <Button label="Bought" icon="check" compact onPress={() => startBuying(l)} />
                      {mayRemove ? <LinkButton label="Remove" tone="danger" onPress={() => void run('Removing…', () => removeShoppingLine(l))} /> : null}
                    </View>
                  </View>
                );
              })}
            </View>
          )}
          {done.length > 0 ? (
            <View style={{ gap: space[2] }}>
              <SectionLabel>Bought lately</SectionLabel>
              <View style={styles.bought}>
                {done.map((l, index) => (
                  <View key={l.id} style={[styles.boughtRow, index > 0 && styles.boughtDivider]}>
                    <Icon name="check" size={18} tint={color.success} />
                    <Text variant="small" tone="muted" style={{ flex: 1 }}>
                      {l.label} · {formatQuantity(l.purchased_quantity, l.unit)} · {l.restocked ? 'added to the pantry' : 'not added to the pantry'}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          ) : null}
        </>
      )}
      {!isOwner ? (
        <Text variant="small" tone="muted">
          You see only the items the owner shared with you and the shopping meant for you.
        </Text>
      ) : null}

      <Sheet
        visible={Boolean(buying)}
        title={buying ? `Bought ${buying.label}?` : ''}
        onClose={() => (busy ? undefined : setBuying(null))}
        footer={
          mayRestock ? (
            <>
              <Button label="Yes, and add it to the pantry" icon="package-variant-plus" disabled={Boolean(busy)} busyLabel={busy === 'Restocking…' ? busy : null} onPress={() => void buy(true)} />
              <Button label="Mark as bought only" variant="secondary" disabled={Boolean(busy)} busyLabel={busy === 'Saving…' ? busy : null} onPress={() => void buy(false)} />
            </>
          ) : (
            <Button label="Mark as bought" icon="check" disabled={Boolean(busy)} busyLabel={busy === 'Saving…' ? busy : null} onPress={() => void buy(false)} />
          )
        }>
        {failure ? <Banner message={failure} /> : null}
        <Text variant="body" tone="muted">
          {mayRestock && linked
            ? `The pantry has ${formatQuantity(linked.quantity, linked.unit)} of ${linked.name} now. Adding it raises that by what you bought, once.`
            : linked
              ? 'You can mark this bought. Only someone allowed to update the pantry can add it to the shelf count.'
              : 'This line is not a pantry item, so the pantry is not changed.'}
        </Text>
        <Field label={`How much was bought${buying?.unit ? ` (${buying.unit})` : ''}`} value={bought} onChangeText={setBought} error={boughtError} keyboardType="decimal-pad" maxLength={10} />
      </Sheet>
    </Screen>
  );
}

/**
 * One item on the shelf. Two lines on one grid: the name with its status at the top right,
 * then the group with the amount right-aligned under that status. In stock shows no badge.
 */
export function StockRow({ item, onPress }: { item: Pick<PantryItem, 'name' | 'category' | 'quantity' | 'unit' | 'low_threshold'>; onPress: () => void }) {
  const state = stockState(item.quantity, item.low_threshold);
  return (
    <Tappable
      accessibilityRole="button"
      accessibilityLabel={`${item.name}, ${formatQuantity(item.quantity, item.unit)}, ${STOCK_LABEL[state]}`}
      onPress={onPress}
      style={({ pressed, focused }: { pressed: boolean; focused?: boolean }) => [styles.row, pressed && { backgroundColor: color.sunken }, focused && core.focus]}>
      <View style={[styles.mark, state === 'out' && { backgroundColor: color.dangerTint }, state === 'low' && { backgroundColor: color.waitingTint }]}>
        <CategoryMark category={item.category} size={30} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <View style={styles.rowLine}>
          <Text variant="bodyStrong" style={styles.rowLead}>
            {item.name}
          </Text>
          {state !== 'in' ? (
            <View style={styles.rowEnd}>
              <Badge label={STOCK_LABEL[state]} tone={STOCK_TONE[state]} icon={STOCK_ICON[state]} />
            </View>
          ) : null}
        </View>
        <View style={styles.rowLine}>
          <Text variant="small" tone="muted" style={styles.rowLead}>
            {PANTRY_CATEGORY_LABEL[item.category]}
          </Text>
          <Text variant="title" accessibilityRole="none" style={[styles.rowEnd, styles.qty]}>
            {formatQuantity(item.quantity, item.unit)}
          </Text>
        </View>
      </View>
      <Icon name="chevron-right" tint={color.inkMuted} />
    </Tappable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space[3], paddingVertical: space[3], paddingLeft: space[3], paddingRight: space[2], minHeight: 72, backgroundColor: color.surface, borderWidth: border.hairline, borderColor: color.line, borderRadius: radius.md },
  // The shelf group's mark on its leaf tint; a low or empty item's tile takes the status tint, and the badge says it in words.
  mark: { width: 44, height: 44, borderRadius: radius.sm + 2, backgroundColor: color.pantry, alignItems: 'center', justifyContent: 'center' },
  // A long name wraps beside its status. Once the name would be squeezed under about ten
  // characters (a narrow phone, large text, browser zoom) the status or the amount moves under
  // it, still at the right edge.
  rowLine: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', columnGap: space[2], rowGap: space[1] },
  rowLead: { flexGrow: 1, flexShrink: 1, flexBasis: 0, minWidth: 96 },
  rowEnd: { flexShrink: 0, maxWidth: '100%', marginLeft: 'auto' },
  qty: { textAlign: 'right' },
  line: { gap: space[3], padding: space[4], paddingLeft: space[3], backgroundColor: color.surface, borderWidth: border.hairline, borderColor: color.line, borderRadius: radius.md },
  cartTile: { width: 44, height: 44, borderRadius: radius.sm + 2, backgroundColor: color.pantry, alignItems: 'center', justifyContent: 'center' },
  bought: { backgroundColor: color.surface, borderWidth: border.hairline, borderColor: color.line, borderRadius: radius.md, paddingHorizontal: space[4] },
  boughtRow: { flexDirection: 'row', alignItems: 'flex-start', gap: space[2], paddingVertical: space[3] },
  boughtDivider: { borderTopWidth: border.hairline, borderTopColor: color.line },
});
