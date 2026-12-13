import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { formatPhMobile, normalizePhMobile } from '@/domain/phone';
import { normalizeOwnerEmail, requestOwnerEmailChange } from '@/features/auth/email';
import { useRefreshHousehold } from '@/features/chores/data';
import { MemberGate } from '@/features/gate';
import { asApiError, updateProfile } from '@/lib/api';
import { useMember, useSession } from '@/lib/session';
import { color, theme } from '@/theme';
import { Badge, Banner, Button, Card, Screen, SectionLabel, Text } from '@/ui/core';
import { Field, Sheet } from '@/ui/forms';
import { LinkRow } from '@/ui/parts';

const { space } = theme;

/** Owners only: both the current and the new address must confirm before the sign-in email changes. */
function ChangeEmail() {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const send = async () => {
    const parsed = normalizeOwnerEmail(email);
    setFailure(null);
    if (!parsed.ok) {
      setError(parsed.reason === 'empty' ? 'Enter the new email address.' : 'Enter a valid email address, like name@example.com.');
      return;
    }
    setError(null);
    setSending(true);
    try {
      await requestOwnerEmailChange(parsed.email);
      setSentTo(parsed.email);
      setOpen(false);
      setEmail('');
    } catch (e) {
      setFailure(asApiError(e).app.message);
    } finally {
      setSending(false);
    }
  };

  return (
    <View style={{ gap: space[2] }}>
      {sentTo ? (
        <Banner tone="info" message={`Confirmation links were sent to your current email and to ${sentTo}. Open both to finish. Until then, keep signing in with your current email.`} />
      ) : null}
      {open ? (
        <>
          <Field
            label="New email"
            value={email}
            onChangeText={setEmail}
            error={error}
            keyboardType="email-address"
            inputMode="email"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            maxLength={254}
            returnKeyType="send"
            onSubmitEditing={() => void send()}
          />
          {failure ? <Banner message={failure} /> : null}
          <Button label="Send confirmation links" variant="secondary" busyLabel={sending ? 'Sending…' : null} onPress={() => void send()} />
          <Button label="Keep my current email" variant="quiet" compact onPress={() => setOpen(false)} />
        </>
      ) : (
        <Button label="Change email" variant="quiet" compact icon="email-edit-outline" onPress={() => setOpen(true)} />
      )}
    </View>
  );
}

function AccountScreen() {
  const { profile, email, contactPhone, householdName, isOwner } = useMember();
  const { refresh, signOut } = useSession();
  const refreshHousehold = useRefreshHousehold();
  const [name, setName] = useState(profile?.display_name ?? '');
  const [job, setJob] = useState(profile?.job_label ?? '');
  const [phone, setPhone] = useState(formatPhMobile(contactPhone));
  const [errors, setErrors] = useState<{ name?: string; job?: string; phone?: string }>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);

  const dirty =
    name.trim() !== (profile?.display_name ?? '') || job.trim() !== (profile?.job_label ?? '') || phone.trim() !== formatPhMobile(contactPhone);

  const save = async () => {
    const clean = name.trim().replace(/\s+/g, ' ');
    const cleanJob = job.trim().replace(/\s+/g, ' ');
    const parsedPhone = phone.trim() === '' ? null : normalizePhMobile(phone);
    const next: typeof errors = {};
    if (clean.length < 1 || clean.length > 80) next.name = 'Enter your name, up to 80 characters.';
    if (cleanJob.length > 60) next.job = 'Keep the role in the house to 60 characters or fewer.';
    if (parsedPhone && !parsedPhone.ok) next.phone = 'Enter a Philippine mobile number like 0917 123 4567, or leave it blank.';
    setErrors(next);
    if (next.name || next.job || next.phone) return;
    setFailure(null);
    setSaved(false);
    setSaving(true);
    try {
      await updateProfile(clean, cleanJob || null, parsedPhone?.ok ? parsedPhone.e164 : null);
      await Promise.all([refresh(), refreshHousehold()]);
      setSaved(true);
    } catch (e) {
      setFailure(asApiError(e).app.message);
    } finally {
      setSaving(false);
    }
  };

  const leave = () => {
    setLeaving(true);
    void signOut().finally(() => router.replace('/'));
  };

  return (
    <Screen title="Your account" back>
      <Card>
        <Text variant="utility" tone="muted">
          Household
        </Text>
        <Text variant="title">{householdName}</Text>
        <Badge label={isOwner ? 'Owner' : 'Helper'} tone="info" />
        {isOwner ? (
          <View style={{ gap: 2, marginTop: space[1] }}>
            <Text variant="utility" tone="muted">
              Sign-in email
            </Text>
            <Text variant="body" selectable>
              {email ?? 'Not available'}
            </Text>
            <Text variant="small" tone="muted">
              Sign-in codes are sent here.
            </Text>
            <ChangeEmail />
          </View>
        ) : (
          <View style={{ gap: 2, marginTop: space[1] }}>
            <Text variant="utility" tone="muted">
              How you sign in
            </Text>
            <Text variant="body">QR-linked browser session</Text>
            <Text variant="small" tone="muted">
              This browser joined with the owner&apos;s QR code. No email or password is needed.
            </Text>
          </View>
        )}
      </Card>

      {isOwner ? (
        <View style={{ gap: space[2] }}>
          <SectionLabel>Household</SectionLabel>
          <LinkRow icon="account-group-outline" tint={color.helpers} ink={color.helpersInk} title="Helpers" detail="Add a helper with a QR code, or turn off access." onPress={() => router.push('/helpers')} />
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
          error={errors.name}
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
          error={errors.job}
          optional
          autoCapitalize="words"
          maxLength={60}
        />
        <Field
          label="Mobile number"
          hint={isOwner ? 'Kept on your profile. Helpers cannot see it, and it is not used to sign in.' : 'So the owner can reach you. Not used to sign in.'}
          value={phone}
          onChangeText={(t) => {
            setPhone(t);
            setSaved(false);
          }}
          error={errors.phone}
          optional
          keyboardType="phone-pad"
          inputMode="tel"
          autoComplete="tel"
          maxLength={20}
        />
        {failure ? <Banner message={failure} actionLabel="Try again" onAction={() => void save()} /> : null}
        {saved ? <Banner tone="done" message="Saved." /> : null}
        <Button label="Save changes" variant="secondary" disabled={!dirty} busyLabel={saving ? 'Saving…' : null} onPress={() => void save()} />
      </View>

      <View style={{ gap: space[2] }}>
        <SectionLabel>This browser</SectionLabel>
        <Text variant="small" tone="muted">
          {isOwner
            ? 'Signing out removes this household from this browser. Nothing is deleted; sign in again with an emailed code.'
            : 'Tip: add KasambahAI to your home screen so this browser keeps you signed in. Signing out here means the owner must show you a Reconnect QR code to get back in.'}
        </Text>
        <Button label="Sign out" variant="quiet" icon="logout" busyLabel={leaving ? 'Signing out…' : null} onPress={() => (isOwner ? leave() : setConfirmLeave(true))} />
      </View>

      <Sheet
        visible={confirmLeave}
        title="Sign out of this browser?"
        onClose={() => (leaving ? undefined : setConfirmLeave(false))}
        footer={<Button label="Sign out" variant="danger" busyLabel={leaving ? 'Signing out…' : null} onPress={leave} />}>
        <Text variant="body" style={{ color: color.ink }}>
          You do not have a password. To get back in, the owner must open Helpers, tap Reconnect device next to your name, and show you the new QR code.
        </Text>
      </Sheet>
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
