import * as Crypto from 'expo-crypto';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { View } from 'react-native';

import { isWholeUnit, PANTRY_CATEGORIES, PANTRY_CATEGORY_LABEL, type PantryCategory, parseQuantity, QUANTITY_MESSAGE, type Unit, UNIT_LABEL, UNITS } from '@/domain/quantity';
import { useRefreshHousehold } from '@/features/chores/data';
import { MemberGate } from '@/features/gate';
import { asApiError, savePantryItem } from '@/lib/api';
import { useMember } from '@/lib/session';
import { theme } from '@/theme';
import { Banner, Button, Chip, Screen, Text } from '@/ui/core';
import { Field, FormSection } from '@/ui/forms';

const { space } = theme;
type Errors = Partial<Record<'name' | 'category' | 'unit' | 'quantity' | 'threshold', string>>;

function NewItem() {
  const { workspaceId } = useMember();
  const refresh = useRefreshHousehold();
  const [name, setName] = useState('');
  const [category, setCategory] = useState<PantryCategory | null>(null);
  const [unit, setUnit] = useState<Unit | null>(null);
  const [quantity, setQuantity] = useState('');
  const [threshold, setThreshold] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const key = useRef(Crypto.randomUUID());

  const save = async () => {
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

    setSaving(true);
    try {
      const made = await savePantryItem(workspaceId, { name: clean, category, unit, quantity: q.text, lowThreshold: t.text }, key.current);
      await refresh();
      router.replace({ pathname: '/pantry-item/[id]', params: { id: made.item_id } });
    } catch (e) {
      const error = asApiError(e).app;
      if (error.kind !== 'network') key.current = Crypto.randomUUID();
      setFailure(error.message);
    } finally {
      setSaving(false);
    }
  };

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
          {PANTRY_CATEGORIES.map((c) => (
            <Chip key={c} label={PANTRY_CATEGORY_LABEL[c]} selected={category === c} onPress={() => setCategory(c)} />
          ))}
        </View>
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
        New items are private to you. Share an item with a helper from its own screen.
      </Text>
    </Screen>
  );
}

export default function NewPantryItemRoute() {
  return (
    <MemberGate ownerOnly>
      <NewItem />
    </MemberGate>
  );
}
