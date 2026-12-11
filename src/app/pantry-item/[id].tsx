import * as Crypto from 'expo-crypto';
import { useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { View } from 'react-native';

import { formatInstantTime, instantLocalDate, relativeDay } from '@/domain/dates';
import { shortName } from '@/domain/greeting';
import { formatQuantity, PANTRY_CATEGORIES, PANTRY_CATEGORY_LABEL, type PantryCategory, parseQuantity, QUANTITY_MESSAGE, STOCK_LABEL, stockState, toMilli } from '@/domain/quantity';
import { useMembers, useRefreshHousehold } from '@/features/chores/data';
import { MemberGate } from '@/features/gate';
import { canUpdateItem, STOCK_ICON, STOCK_TONE, usePantry } from '@/features/pantry/PantryScreen';
import { adjustPantryItem, type AdjustReason, archivePantryItem, asApiError, fetchPantryItem, listPantryAdjustments, type PantryItem, savePantryItem, saveShoppingLine, setPantryGrant } from '@/lib/api';
import { useMember } from '@/lib/session';
import { theme } from '@/theme';
import { Badge, Banner, Button, Card, Chip, ErrorState, LinkButton, LoadingRows, Screen, SectionLabel, Text } from '@/ui/core';
import { Field, Sheet } from '@/ui/forms';

const { space } = theme;
const REASONS: { value: AdjustReason; label: string }[] = [
  { value: 'used', label: 'Used' },
  { value: 'restock', label: 'Restocked' },
  { value: 'spoiled', label: 'Spoiled or thrown' },
  { value: 'correction', label: 'Recount' },
];
const REASON_LABEL: Record<string, string> = { initial: 'Added to the pantry', used: 'Used', restock: 'Restocked', spoiled: 'Spoiled or thrown', correction: 'Recounted' };
type Access = 'none' | 'view' | 'update';
const ACCESS_LABEL: Record<Access, string> = { none: 'Not shared', view: 'Can see', update: 'Can update' };

function ItemDetail({ item, onChanged }: { item: PantryItem; onChanged: () => Promise<unknown> }) {
  const { workspaceId, isOwner, membershipId, today, timezone } = useMember();
  const members = useMembers();
  const { grants, lines } = usePantry();
  const history = useQuery({ queryKey: ['pantry', 'history', item.id, item.row_version], queryFn: () => listPantryAdjustments(item.id) });
  const mayUpdate = canUpdateItem(item, isOwner, membershipId, grants.data ?? []);
  const state = stockState(item.quantity, item.low_threshold);
  const onList = (lines.data ?? []).some((l) => l.pantry_item_id === item.id && l.status === 'open');

  const [sheet, setSheet] = useState<'adjust' | 'edit' | 'archive' | null>(null);
  const [quantity, setQuantity] = useState('');
  const [reason, setReason] = useState<AdjustReason>('used');
  const [note, setNote] = useState('');
  const [name, setName] = useState(item.name);
  const [category, setCategory] = useState<PantryCategory>(item.category);
  const [threshold, setThreshold] = useState(formatQuantity(item.low_threshold, null));
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const key = useRef(Crypto.randomUUID());

  const run = async (label: string, work: () => Promise<unknown>, done?: string) => {
    setFailure(null);
    setNotice(null);
    setBusy(label);
    try {
      await work();
      key.current = Crypto.randomUUID();
      setSheet(null);
      await onChanged();
      if (done) setNotice(done);
      return true;
    } catch (e) {
      const error = asApiError(e).app;
      if (error.kind !== 'network') key.current = Crypto.randomUUID();
      if (error.kind === 'conflict' || error.kind === 'not_found') void onChanged();
      if (sheet && error.kind === 'validation') setFieldError(error.message);
      else {
        setSheet(null);
        setFailure(error.message);
      }
      return false;
    } finally {
      setBusy(null);
    }
  };

  const adjust = () => {
    const parsed = parseQuantity(quantity, item.unit);
    if (!parsed.ok) return setFieldError(QUANTITY_MESSAGE[parsed.problem]);
    const now = toMilli(item.quantity) ?? 0;
    if (parsed.milli === now) return setFieldError('That is what the app already shows. Enter what is on the shelf now.');
    if ((reason === 'used' || reason === 'spoiled') && parsed.milli > now) return setFieldError('Using or throwing away cannot raise the quantity. Choose Restocked or Recount.');
    if (reason === 'restock' && parsed.milli < now) return setFieldError('Restocking cannot lower the quantity. Choose Used or Recount.');
    setFieldError(null);
    void run('Saving…', () => adjustPantryItem(item, parsed.text, reason, note.trim(), key.current));
  };

  const edit = () => {
    const clean = name.trim().replace(/\s+/g, ' ');
    const low = parseQuantity(threshold || '0', item.unit);
    if (clean.length < 1 || clean.length > 80) return setFieldError('Enter a name of up to 80 characters.');
    if (!low.ok) return setFieldError(QUANTITY_MESSAGE[low.problem]);
    setFieldError(null);
    void run('Saving…', () => savePantryItem(workspaceId, { name: clean, category, unit: item.unit, quantity: item.quantity, lowThreshold: low.text }, key.current, item));
  };

  const accessFor = (memberId: string): Access => {
    const g = (grants.data ?? []).find((x) => x.membership_id === memberId && x.item_id === item.id);
    return g ? (g.can_update ? 'update' : 'view') : 'none';
  };
  const categoryAccess = (memberId: string) => (grants.data ?? []).find((x) => x.membership_id === memberId && x.category === item.category);
  const helpers = (members.data ?? []).filter((m) => m.role === 'helper' && m.status === 'active');
  const when = (iso: string) => `${relativeDay(instantLocalDate(iso, timezone), today)} ${formatInstantTime(iso, timezone)}`;

  return (
    <Screen
      title={item.name}
      back
      onRefresh={onChanged}
      footer={
        mayUpdate ? (
          <Button
            label="Update the quantity"
            icon="pencil-outline"
            onPress={() => {
              setQuantity('');
              setReason('used');
              setNote('');
              setFieldError(null);
              setSheet('adjust');
            }}
          />
        ) : undefined
      }>
      <View style={{ gap: space[2] }}>
        <Text variant="figure">{formatQuantity(item.quantity, item.unit)}</Text>
        <Badge label={STOCK_LABEL[state]} tone={STOCK_TONE[state]} icon={state === 'in' ? 'check-circle-outline' : STOCK_ICON[state]} />
        <Text variant="small" tone="muted">
          {PANTRY_CATEGORY_LABEL[item.category]} · counts as low at {formatQuantity(item.low_threshold, item.unit)} or less
        </Text>
      </View>
      {failure ? <Banner message={failure} /> : null}
      {notice ? <Banner tone="done" message={notice} /> : null}
      {!mayUpdate ? <Banner tone="info" message="You can see this item but not change it. Ask the owner to allow updates." /> : null}

      {onList ? (
        <Banner tone="info" message="This is already on the shopping list." />
      ) : (
        <Button
          label="Add to the shopping list"
          variant="secondary"
          icon="cart-outline"
          busyLabel={busy === 'Adding…' ? busy : null}
          onPress={() => void run('Adding…', () => saveShoppingLine(workspaceId, { itemId: item.id, label: item.name, quantity: null, assignee: null, note: '' }), 'Added to the shopping list.')}
        />
      )}

      {isOwner ? (
        <View style={{ gap: space[3] }}>
          <SectionLabel>Who can see this item</SectionLabel>
          {helpers.length === 0 ? (
            <Text variant="body" tone="muted">
              No helpers yet. Pantry items stay private to you until you share them.
            </Text>
          ) : (
            helpers.map((h) => {
              const inherited = categoryAccess(h.membership_id);
              const current = accessFor(h.membership_id);
              return (
                <View key={h.membership_id} style={{ gap: space[2] }}>
                  <Text variant="bodyStrong">{shortName(h.display_name) || 'Helper'}</Text>
                  {inherited ? (
                    <Text variant="small" tone="muted">
                      Already {inherited.can_update ? 'can update' : 'can see'} everything in {PANTRY_CATEGORY_LABEL[item.category]}.
                    </Text>
                  ) : null}
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }} accessibilityRole="radiogroup" accessibilityLabel={`Access for ${h.display_name ?? 'helper'}`}>
                    {(['none', 'view', 'update'] as Access[]).map((a) => (
                      <Chip key={a} label={ACCESS_LABEL[a]} selected={current === a} onPress={() => (current === a ? undefined : void run('Sharing…', () => setPantryGrant(workspaceId, h.membership_id, { itemId: item.id }, a)))} />
                    ))}
                  </View>
                </View>
              );
            })
          )}
        </View>
      ) : null}

      <View style={{ gap: space[2] }}>
        <SectionLabel>History</SectionLabel>
        {history.isPending ? (
          <LoadingRows rows={2} label="Loading history" />
        ) : (
          <Card>
            {(history.data ?? []).map((a) => (
              <View key={a.id} style={{ gap: 2 }}>
                <Text variant="smallStrong">
                  {REASON_LABEL[a.reason]}: {formatQuantity(a.quantity_before, null)} → {formatQuantity(a.quantity_after, item.unit)}
                </Text>
                {a.note ? <Text variant="small">“{a.note}”</Text> : null}
                <Text variant="small" tone="muted">
                  {[isOwner ? shortName(members.byId.get(a.actor_membership_id)?.display_name) : a.actor_membership_id === membershipId ? 'You' : null, when(a.created_at)].filter(Boolean).join(' · ')}
                </Text>
              </View>
            ))}
          </Card>
        )}
      </View>

      {isOwner ? (
        <View style={{ gap: space[1] }}>
          <SectionLabel>Owner actions</SectionLabel>
          <LinkButton
            label="Change name, group or low level"
            icon="pencil-outline"
            onPress={() => {
              setFieldError(null);
              setSheet('edit');
            }}
          />
          <LinkButton label="Archive this item" icon="archive-outline" tone="danger" onPress={() => setSheet('archive')} />
        </View>
      ) : null}

      <Sheet visible={sheet === 'adjust'} title="What is on the shelf now?" onClose={() => (busy ? undefined : setSheet(null))} footer={<Button label="Save the new quantity" busyLabel={sheet === 'adjust' ? busy : null} onPress={adjust} />}>
        <Text variant="body" tone="muted">
          The app shows {formatQuantity(item.quantity, item.unit)}. Enter the amount that is there now, not how much was used.
        </Text>
        <Field label={`Quantity now (${item.unit})`} value={quantity} onChangeText={setQuantity} error={fieldError} keyboardType="decimal-pad" maxLength={10} autoFocus />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }} accessibilityRole="radiogroup" accessibilityLabel="Why it changed">
          {REASONS.map((r) => (
            <Chip key={r.value} label={r.label} selected={reason === r.value} onPress={() => setReason(r.value)} />
          ))}
        </View>
        <Field label="Note" value={note} onChangeText={setNote} optional maxLength={200} />
      </Sheet>

      <Sheet visible={sheet === 'edit'} title="Change this item" onClose={() => (busy ? undefined : setSheet(null))} footer={<Button label="Save changes" busyLabel={sheet === 'edit' ? busy : null} onPress={edit} />}>
        <Field label="Name" value={name} onChangeText={setName} error={fieldError} maxLength={80} />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }} accessibilityRole="radiogroup" accessibilityLabel="Group">
          {PANTRY_CATEGORIES.map((c) => (
            <Chip key={c} label={PANTRY_CATEGORY_LABEL[c]} selected={category === c} onPress={() => setCategory(c)} />
          ))}
        </View>
        <Field label={`Counts as low at (${item.unit})`} hint="The unit cannot be changed after an item is added." value={threshold} onChangeText={setThreshold} keyboardType="decimal-pad" maxLength={10} />
      </Sheet>

      <Sheet
        visible={sheet === 'archive'}
        title={`Archive ${item.name}?`}
        onClose={() => (busy ? undefined : setSheet(null))}
        footer={
          <Button
            label="Archive item"
            variant="danger"
            busyLabel={sheet === 'archive' ? busy : null}
            onPress={() =>
              void run('Archiving…', () => archivePantryItem(item)).then((ok) => {
                if (ok) router.replace('/');
              })
            }
          />
        }>
        <Text variant="body">It leaves the pantry and the open shopping list, and helpers lose access to it. Its history is kept.</Text>
      </Sheet>
    </Screen>
  );
}

function ItemRoute({ id }: { id: string }) {
  const refresh = useRefreshHousehold();
  const item = useQuery({ queryKey: ['pantry', 'item', id], queryFn: () => fetchPantryItem(id), refetchInterval: 30_000 });
  const onChanged = async () => {
    await Promise.all([item.refetch(), refresh()]);
  };
  if (item.isPending) {
    return (
      <Screen title="Pantry item" back>
        <LoadingRows rows={3} label="Loading the item" />
      </Screen>
    );
  }
  if (!item.data) {
    const error = item.isError ? asApiError(item.error).app : null;
    return (
      <Screen title="Pantry item" back>
        <ErrorState permission={!error || error.kind !== 'network'} message={error?.message ?? 'This item is not shared with you, or it was archived.'} onRetry={error ? () => void item.refetch() : undefined} />
      </Screen>
    );
  }
  return <ItemDetail key={`${id}:${item.data.row_version}`} item={item.data} onChanged={onChanged} />;
}

export default function PantryItemRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <MemberGate>{typeof id === 'string' ? <ItemRoute id={id} /> : null}</MemberGate>;
}
