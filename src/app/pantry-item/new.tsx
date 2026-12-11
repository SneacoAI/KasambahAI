import * as Crypto from 'expo-crypto';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { View } from 'react-native';

import { isWholeUnit, PANTRY_CATEGORIES, PANTRY_CATEGORY_LABEL, type PantryCategory, parseQuantity, QUANTITY_MESSAGE, type Unit, UNIT_LABEL, UNITS } from '@/domain/quantity';
import { useRefreshHousehold } from '@/features/chores/data';
import { MemberGate } from '@/features/gate';
import { creatableCategories } from '@/features/pantry/PantryScreen';
import { asApiError, listPantryGrants, savePantryItem } from '@/lib/api';
import { useMember } from '@/lib/session';
import { theme } from '@/theme';
import { Banner, Button, Chip, EmptyState, ErrorState, LoadingRows, Screen, Text } from '@/ui/core';
import { Field, FormSection } from '@/ui/forms';

const { space } = theme;
type Errors = Partial<Record<'name' | 'category' | 'unit' | 'quantity' | 'threshold', string>>;

const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));

function NewItem() {
  const { workspaceId, isOwner, membershipId } = useMember();
  const refresh = useRefreshHousehold();
  // A helper's groups come from a fresh read on every visit, so a revoked or stale
  // permission (an old link, a second device) never offers a group the server would refuse.
  const grants = useQuery({ queryKey: ['pantry', 'grants', workspaceId], queryFn: () => listPantryGrants(workspaceId), enabled: !isOwner, refetchOnMount: 'always' });
  const checking = !isOwner && (grants.isPending || (grants.isFetching && !grants.isFetchedAfterMount));
  const allowed = isOwner ? [...PANTRY_CATEGORIES] : grants.isError ? [] : creatableCategories(membershipId, grants.data ?? []);
  const [name, setName] = useState('');
  const [picked, setCategory] = useState<PantryCategory | null>(null);
  // A group that is no longer allowed drops out; with only one allowed, it is chosen.
  const category = picked && allowed.includes(picked) ? picked : allowed.length === 1 ? allowed[0] : null;
  const [unit, setUnit] = useState<Unit | null>(null);
  const [quantity, setQuantity] = useState('');
  const [threshold, setThreshold] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const key = useRef(Crypto.randomUUID());
  const inFlight = useRef(false);

  const save = async () => {
    if (inFlight.current) return;
    const clean = name.trim().replace(/\s+/g, ' ');
    const q = parseQuantity(quantity, unit);
    const t = parseQuantity(threshold.trim() === '' ? '0' : threshold, unit);
    const next: Errors = {};
    if (clean.length < 1 || clean.length > 80) next.name = 'Enter a name of up to 80 characters.';
    if (!category) next.category = 'Choose a group.';
    if (!unit) next.unit = 'Choose how it is counted.';
    if (!q.ok) next.quantity = QUANTITY_MESSAGE[q.problem];
    if (!t.ok) next.threshold = QUANTITY_MESSAGE[t.problem];
    setErrors(next);
    const first = Object.values(next)[0];
    setFailure(first ? `Not saved yet. ${first}` : null);
    if (first || !category || !unit || !q.ok || !t.ok) return;

    inFlight.current = true;
    setSaving(true);
    try {
      const made = await savePantryItem(workspaceId, { name: clean, category, unit, quantity: q.text, lowThreshold: t.text }, key.current);
      await refresh();
      router.replace({ pathname: '/pantry-item/[id]', params: { id: made.item_id } });
    } catch (e) {
      const error = asApiError(e).app;
      // An uncertain network failure may have saved: keep the key and every value so
      // "Try again" returns the same item instead of adding a second one.
      if (error.kind !== 'network') key.current = Crypto.randomUUID();
      setFailure(error.message);
      // The owner may have just changed this helper's groups: read them again.
      if (!isOwner && (error.kind === 'permission' || error.kind === 'not_found')) void grants.refetch();
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  };

  if (checking) {
    return (
      <Screen title="Add a pantry item" back>
        <LoadingRows rows={3} label="Checking which groups you can add to" />
      </Screen>
    );
  }
  if (!isOwner && grants.isError) {
    return (
      <Screen title="Add a pantry item" back>
        <ErrorState message={`Your pantry permissions could not be checked, so nothing can be added yet. ${asApiError(grants.error).app.message}`} onRetry={() => void grants.refetch()} />
      </Screen>
    );
  }
  if (allowed.length === 0) {
    return (
      <Screen title="Add a pantry item" back>
        <EmptyState
          icon="lock-outline"
          title="You cannot add pantry items now"
          body="The owner has not allowed you to add items to any group, or that permission was removed. Ask the owner to turn on Can add items for a group in Helpers."
          actionLabel="Back to the pantry"
          onAction={leave}
        />
        <Button label="Check again" variant="secondary" icon="refresh" busyLabel={grants.isFetching ? 'Checking…' : null} onPress={() => void grants.refetch()} />
      </Screen>
    );
  }

  return (
    <Screen
      title="Add a pantry item"
      back
      footer={
        <>
          {failure ? <Banner message={failure} actionLabel={failure.startsWith('Not saved yet.') ? undefined : 'Try again'} onAction={() => void save()} /> : null}
          <Button label="Add to the pantry" busyLabel={saving ? 'Saving…' : null} onPress={() => void save()} />
        </>
      }>
      <FormSection title="The item">
        <Field label="Name" hint="Like Bigas, Mantika or Sabong panlaba." value={name} onChangeText={setName} error={errors.name} maxLength={80} autoCapitalize="sentences" />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }} accessibilityRole="radiogroup" accessibilityLabel="Group">
          {allowed.map((c) => (
            <Chip key={c} label={PANTRY_CATEGORY_LABEL[c]} selected={category === c} onPress={() => setCategory(c)} />
          ))}
        </View>
        {!isOwner ? (
          <Text variant="small" tone="muted">
            Only the groups the owner lets you add to are shown.
          </Text>
        ) : null}
        {errors.category ? (
          <Text variant="small" tone="danger" accessibilityRole="alert">
            {errors.category}
          </Text>
        ) : null}
      </FormSection>

      <FormSection title="How it is counted">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[2] }} accessibilityRole="radiogroup" accessibilityLabel="Unit">
          {UNITS.map((u) => (
            <Chip key={u} label={UNIT_LABEL[u]} selected={unit === u} onPress={() => setUnit(u)} />
          ))}
        </View>
        {errors.unit ? (
          <Text variant="small" tone="danger" accessibilityRole="alert">
            {errors.unit}
          </Text>
        ) : null}
        <Text variant="small" tone="muted">
          The unit cannot be changed later, and units are never converted: 0.5 kg and 500 g would be two different items.
        </Text>
        <Field
          label={`How much is there now${unit ? ` (${unit})` : ''}`}
          hint={unit && isWholeUnit(unit) ? 'Whole numbers only.' : 'Up to three decimals, like 2.5.'}
          value={quantity}
          onChangeText={setQuantity}
          error={errors.quantity}
          keyboardType="decimal-pad"
          maxLength={10}
        />
        <Field
          label={`Counts as low at${unit ? ` (${unit})` : ''}`}
          hint="At this amount or less it is shown as low stock."
          value={threshold}
          onChangeText={setThreshold}
          error={errors.threshold}
          optional
          keyboardType="decimal-pad"
          maxLength={10}
        />
      </FormSection>
      <Text variant="small" tone="muted">
        {isOwner
          ? 'Helpers with access to this group can see new items in it. You can also share an individual item from its own screen.'
          : 'The owner sees every item you add. Changing its amount later needs Can update from the owner.'}
      </Text>
    </Screen>
  );
}

export default function NewPantryItemRoute() {
  return (
    <MemberGate>
      <NewItem />
    </MemberGate>
  );
}
