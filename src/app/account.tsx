import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { formatPhMobile } from '@/domain/phone';
import { useRefreshHousehold } from '@/features/chores/data';
import { MemberGate } from '@/features/gate';
import { asApiError, updateProfile } from '@/lib/api';
import { useMember, useSession } from '@/lib/session';
import { color, theme } from '@/theme';
import { Badge, Banner, Button, Card, Screen, SectionLabel, Text } from '@/ui/core';
import { Field } from '@/ui/forms';
import { LinkRow } from '@/ui/parts';

const { space } = theme;

function AccountScreen() {
  const { profile, phone, householdName, isOwner } = useMember();
  const { refresh, signOut } = useSession();
  const refreshHousehold = useRefreshHousehold();
  const [name, setName] = useState(profile?.display_name ?? '');
  const [job, setJob] = useState(profile?.job_label ?? '');
  const [nameError, setNameError] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [leaving, setLeaving] = useState(false);

  const dirty = name.trim() !== (profile?.display_name ?? '') || job.trim() !== (profile?.job_label ?? '');

  const save = async () => {
    const clean = name.trim().replace(/\s+/g, ' ');
    if (clean.length < 1 || clean.length > 80) {
      setNameError('Enter your name, up to 80 characters.');
      return;
    }
    setNameError(null);
    setFailure(null);
    setSaved(false);
    setSaving(true);
    try {
      await updateProfile(clean, job.trim() || null);
      await Promise.all([refresh(), refreshHousehold()]);
      setSaved(true);
    } catch (e) {
      setFailure(asApiError(e).app.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen title="Your account" back>
      <Card>
        <Text variant="utility" tone="muted">
          Household
        </Text>
        <Text variant="title">{householdName}</Text>
        <Badge label={isOwner ? 'Owner' : 'Helper'} tone="info" />
        <View style={{ gap: 2, marginTop: space[1] }}>
          <Text variant="utility" tone="muted">
            Verified mobile number
          </Text>
          <Text variant="body">{formatPhMobile(phone) || 'Not available'}</Text>
          <Text variant="small" tone="muted">
            This is how you sign in. It cannot be changed here.
          </Text>
        </View>
      </Card>

      {isOwner ? (
        <View style={{ gap: space[2] }}>
          <SectionLabel>Household</SectionLabel>
          <LinkRow icon="account-group-outline" tint={color.kids} ink={color.kidsInk} title="Helpers" detail="Add a helper with a QR code, or turn off access." onPress={() => router.push('/helpers')} />
        </View>
      ) : null}

      <View style={{ gap: space[3] }}>
        <SectionLabel>Your details</SectionLabel>
        <Field
          label="Your name"
          hint="What the household calls you."
          value={name}
          onChangeText={(t) => {
            setName(t);
            setSaved(false);
          }}
          error={nameError}
          autoCapitalize="words"
          maxLength={80}
        />
        <Field
          label="Role in the house"
          hint="Like Yaya, Cook or Driver."
          value={job}
          onChangeText={(t) => {
            setJob(t);
            setSaved(false);
          }}
          optional
          autoCapitalize="words"
          maxLength={40}
        />
        {failure ? <Banner message={failure} actionLabel="Try again" onAction={() => void save()} /> : null}
        {saved ? <Banner tone="done" message="Saved." /> : null}
        <Button label="Save changes" variant="secondary" disabled={!dirty} busyLabel={saving ? 'Saving…' : null} onPress={() => void save()} />
      </View>

      <View style={{ gap: space[2] }}>
        <SectionLabel>This phone</SectionLabel>
        <Text variant="small" tone="muted">
          Signing out removes this household from this phone. Nothing is deleted; sign in again with your mobile number.
        </Text>
        <Button
          label="Sign out"
          variant="quiet"
          icon="logout"
          busyLabel={leaving ? 'Signing out…' : null}
          onPress={() => {
            setLeaving(true);
            void signOut().finally(() => router.replace('/'));
          }}
        />
      </View>
    </Screen>
  );
}

export default function AccountRoute() {
  return (
    <MemberGate>
      <AccountScreen />
    </MemberGate>
  );
}
