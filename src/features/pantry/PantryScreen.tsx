import * as Crypto from 'expo-crypto';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { shortName } from '@/domain/greeting';
import { formatQuantity, PANTRY_CATEGORY_LABEL, parseQuantity, QUANTITY_MESSAGE, STOCK_LABEL, stockState, type StockState } from '@/domain/quantity';
import { useMembers, useRefreshHousehold } from '@/features/chores/data';
import { asApiError, listPantryGrants, listPantryItems, listShoppingLines, type PantryGrant, type PantryItem, purchaseShoppingLine, removeShoppingLine, saveShoppingLine, type ShoppingLine } from '@/lib/api';
import { useMember } from '@/lib/session';
import { color, theme } from '@/theme';
import { Badge, type BadgeTone, Banner, Button, ChipRow, EmptyState, ErrorState, Icon, LinkButton, LoadingRows, Screen, SectionLabel, styles as core, Text } from '@/ui/core';
import { Field, Sheet } from '@/ui/forms';

const { space, radius } = theme;

export const STOCK_TONE: Record<StockState, BadgeTone> = { out: 'danger', low: 'waiting', in: 'done' };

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

  const run = async (label: string, work: () => Promise<unknown>) => {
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
    setBuying(null);
    if (!ok) buyKey.current = Crypto.randomUUID();
  };

  return (
    <Screen
      title="Pantry"
      onRefresh={refresh}
      edges={['top']}
      tabbed
      right={isOwner && view === 'stock' ? <Button label="Add" icon="plus" compact onPress={() => router.push('/pantry-item/new')} accessibilityHint="Add a pantry item" /> : undefined}>
      <ChipRow
        label="Pantry or shopping list"
        value={view}
        onChange={setView}
        options={[
          { value: 'stock', label: 'On the shelf' },
          { value: 'shopping', label: 'To buy', count: open.length },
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
            icon="package-variant-closed"
            title={isOwner ? 'Nothing in the pantry yet' : 'Wala pang naka-share.'}
            body={isOwner ? 'Add what the house keeps in stock, with how much there is and when it counts as low.' : 'The owner has not shared any pantry items with you yet.'}
            actionLabel={isOwner ? 'Add an item' : undefined}
            onAction={() => router.push('/pantry-item/new')}
          />
        ) : (
          <>
            <Field label="Search" value={search} onChangeText={setSearch} placeholder="Bigas, sabon…" autoCapitalize="none" returnKeyType="search" />
            <ChipRow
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
                {shown.map((i) => {
                  const state = stockState(i.quantity, i.low_threshold);
                  return (
                    <Pressable
                      key={i.id}
                      accessibilityRole="button"
                      accessibilityLabel={`${i.name}, ${formatQuantity(i.quantity, i.unit)}, ${STOCK_LABEL[state]}`}
                      onPress={() => router.push({ pathname: '/pantry-item/[id]', params: { id: i.id } })}
                      style={({ pressed, focused }: { pressed: boolean; focused?: boolean }) => [styles.row, pressed && { transform: [{ scale: 0.98 }], backgroundColor: color.line }, focused && core.focus]}>
                      <View style={{ flex: 1, gap: 2 }}>
                        <Text variant="bodyStrong">{i.name}</Text>
                        <Text variant="small" tone="muted">
                          {PANTRY_CATEGORY_LABEL[i.category]}
                        </Text>
                        {state !== 'in' ? (
                          <View style={{ marginTop: space[1] }}>
                            <Badge label={STOCK_LABEL[state]} tone={STOCK_TONE[state]} icon={state === 'out' ? 'alert' : undefined} />
                          </View>
                        ) : null}
                      </View>
                      <Text variant="title">{formatQuantity(i.quantity, i.unit)}</Text>
                      <Icon name="chevron-right" tint={color.inkMuted} />
                    </Pressable>
                  );
                })}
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
          ) : open.length === 0 ? (
            <EmptyState icon="cart-outline" title="Nothing to buy" body="Low items can be added from the shelf with one tap, or type something above." />
          ) : (
            <View style={{ gap: space[2] }}>
              {open.map((l) => {
                const who = l.assigned_membership_id === membershipId ? 'For you' : isOwner && l.assigned_membership_id ? `For ${shortName(members.byId.get(l.assigned_membership_id)?.display_name) || 'a helper'}` : null;
                const mayRemove = isOwner || l.created_by_membership === membershipId;
                return (
                  <View key={l.id} style={styles.line}>
                    <View style={{ gap: 2 }}>
                      <Text variant="bodyStrong">
                        {l.label}
                        {l.requested_quantity ? ` · ${formatQuantity(l.requested_quantity, l.unit)}` : ''}
                      </Text>
                      <Text variant="small" tone="muted">
                        {[who, l.pantry_item_id ? 'From the pantry' : 'Not a pantry item', l.note].filter(Boolean).join(' · ')}
                      </Text>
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
              {done.map((l) => (
                <Text key={l.id} variant="small" tone="muted">
                  {l.label} · {formatQuantity(l.purchased_quantity, l.unit)} · {l.restocked ? 'added to the pantry' : 'not added to the pantry'}
                </Text>
              ))}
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
              <Button label="Yes, and add it to the pantry" icon="package-variant-closed-plus" busyLabel={busy === 'Restocking…' ? busy : null} onPress={() => void buy(true)} />
              <Button label="Mark as bought only" variant="secondary" busyLabel={busy === 'Saving…' ? busy : null} onPress={() => void buy(false)} />
            </>
          ) : (
            <Button label="Mark as bought" icon="check" busyLabel={busy === 'Saving…' ? busy : null} onPress={() => void buy(false)} />
          )
        }>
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

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space[3], paddingVertical: space[3], paddingHorizontal: space[4], minHeight: 68, backgroundColor: color.sunken, borderRadius: radius.md },
  line: { gap: space[3], padding: space[4], backgroundColor: color.sunken, borderRadius: radius.md },
});
