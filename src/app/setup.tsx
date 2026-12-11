import { Redirect, router } from 'expo-router';
import { useState } from 'react';

import { Gate } from '@/features/gate';
import { asApiError, createWorkspace } from '@/lib/api';
import { useSession } from '@/lib/session';
import { Banner, Button, Screen, Text } from '@/ui/core';
import { Field } from '@/ui/forms';

function SetupForm() {
  const { state, refresh, signOut } = useSession();
  const known = state.status === 'noHousehold' && state.actorType === 'owner_email' ? state : null;
  const [household, setHousehold] = useState('');
  const [name, setName] = useState(known?.profile?.display_name ?? '');
  const [errors, setErrors] = useState<{ household?: string; name?: string }>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const create = async () => {
    const h = household.trim().replace(/\s+/g, ' ');
    const n = name.trim().replace(/\s+/g, ' ');
    const next: typeof errors = {};
    if (h.length < 1 || h.length > 80) next.household = 'Enter a household name, up to 80 characters.';
    if (n.length < 1 || n.length > 80) next.name = 'Enter your name, up to 80 characters.';
    setErrors(next);
    setFailure(null);
    if (next.household || next.name) return;

    setSaving(true);
    try {
      await createWorkspace(h, n);
      await refresh();
      router.replace('/');
    } catch (e) {
      setFailure(asApiError(e).app.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen
      title="Start your household"
      footer={
        <>
          <Button label="Create household" busyLabel={saving ? 'Creating household…' : null} onPress={() => void create()} />
          <Button label="Sign out" variant="quiet" onPress={() => void signOut()} />
        </>
      }>
      <Text variant="body" tone="muted">
        {known?.email ? `${known.email} is confirmed. ` : ''}You will be the owner: you add chores and invite helpers with a QR code.
      </Text>
      <Field
        label="Household name"
        hint="Helpers see this when they join, like Santos Home."
        value={household}
        onChangeText={setHousehold}
        error={errors.household}
        autoCapitalize="words"
        maxLength={80}
      />
      <Field label="Your name" value={name} onChangeText={setName} error={errors.name} autoCapitalize="words" autoComplete="name" maxLength={80} />
      {failure ? <Banner message={failure} actionLabel="Try again" onAction={() => void create()} /> : null}
      <Text variant="small" tone="muted">
        Helpers do not need an owner account. If you are a helper, sign out and scan the owner&apos;s QR code with your phone camera.
      </Text>
    </Screen>
  );
}

export default function Setup() {
  const { state } = useSession();
  return (
    <Gate allow={['noHousehold']}>
      {/* Navigation only: the server refuses create_workspace for any helper session too. */}
      {state.status === 'noHousehold' && state.actorType !== 'owner_email' ? <Redirect href="/" /> : <SetupForm />}
    </Gate>
  );
}
