import { useQuery } from '@tanstack/react-query';
import { Redirect, router } from 'expo-router';
import { useState } from 'react';

import { INVITE_REASON } from '@/domain/errors';
import { normalizePhMobile } from '@/domain/phone';
import { Gate } from '@/features/gate';
import { asApiError, previewInvitation, redeemInvitation, type HelperDetails } from '@/lib/api';
import { queryClient, useSession } from '@/lib/session';
import { supabase } from '@/lib/supabase';
import { Banner, Button, Card, ErrorState, LoadingRows, Screen, Text } from '@/ui/core';
import { Field } from '@/ui/forms';

type FieldErrors = { name?: string; job?: string; phone?: string };
const FIELD_FOR_CODE: Record<string, keyof FieldErrors> = { invalid_display_name: 'name', invalid_job_label: 'job', invalid_contact_phone: 'phone' };

function Confirm({ token }: { token: string }) {
  const { state, setPendingInvite, refresh } = useSession();
  const [name, setName] = useState('');
  const [job, setJob] = useState('');
  const [phone, setPhone] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [refused, setRefused] = useState<string | null>(null);
  const [stranded, setStranded] = useState<string | null>(null);
  const [joining, setJoining] = useState(false);

  const preview = useQuery({ queryKey: ['invite-preview', token], queryFn: () => previewInvitation(token), staleTime: 0, gcTime: 0, retry: false });
  const signedInAs = state.status === 'noHousehold' && state.actorType === 'owner_email' ? state.email : null;

  const scanAgain = () => {
    setPendingInvite(null);
    router.replace('/join');
  };

  /** Checks the form here first so a typo never reaches the server, where a used-up code cannot be undone. */
  const validDetails = (): HelperDetails | null => {
    const cleanName = name.trim().replace(/\s+/g, ' ');
    const cleanJob = job.trim().replace(/\s+/g, ' ');
    const parsedPhone = phone.trim() === '' ? null : normalizePhMobile(phone);
    const next: FieldErrors = {};
    if (cleanName.length < 1 || cleanName.length > 80) next.name = 'Enter your name, up to 80 characters.';
    if (cleanJob.length > 60) next.job = 'Keep the role in the house to 60 characters or fewer.';
    if (parsedPhone && !parsedPhone.ok) next.phone = 'Enter a Philippine mobile number like 0917 123 4567, or leave it blank.';
    setErrors(next);
    if (next.name || next.job || next.phone) return null;
    return { display_name: cleanName, job_label: cleanJob || null, contact_phone: parsedPhone?.ok ? parsedPhone.e164 : null };
  };

  const join = async (kind: 'join' | 'rebind') => {
    const details = kind === 'join' ? validDetails() : undefined;
    if (details === null) return;
    setFailure(null);
    setJoining(true);
    try {
      const result = await redeemInvitation(token, details);
      if (!result.ok) {
        setRefused(INVITE_REASON[result.reason] ?? INVITE_REASON.not_found);
        return;
      }
      // A new person is signing in on this browser: nothing cached for the last one may show.
      queryClient.clear();
      if (state.status !== 'signedOut') await supabase.auth.signOut({ scope: 'local' }).catch(() => undefined);
      const { error } = await supabase.auth.setSession({ access_token: result.session.access_token, refresh_token: result.session.refresh_token });
      if (error) {
        setStranded(asApiError({ code: 'session_issue_failed' }).app.message);
        return;
      }
      setPendingInvite(null);
      await refresh();
      router.replace('/');
    } catch (e) {
      const app = asApiError(e).app;
      const field = FIELD_FOR_CODE[app.code];
      if (field) setErrors({ [field]: app.message });
      else if (app.code === 'session_issue_failed') setStranded(app.message);
      else setFailure(app.message);
    } finally {
      setJoining(false);
    }
  };

  if (stranded) {
    return (
      <Screen title="Almost there" footer={<Button label="Scan a new QR code" icon="qrcode-scan" onPress={scanAgain} />}>
        <Banner tone="waiting" message={stranded} />
        <Text variant="body" tone="muted">
          Ask the owner to open Helpers and tap Reconnect device next to your name, then scan the new QR code.
        </Text>
      </Screen>
    );
  }

  if (preview.isPending) {
    return (
      <Screen title="Join a household">
        <LoadingRows rows={2} label="Checking the QR code" />
      </Screen>
    );
  }
  if (preview.isError) {
    return (
      <Screen title="Join a household">
        <ErrorState message={asApiError(preview.error).app.message} onRetry={() => void preview.refetch()} />
        <Button label="Scan a different code" variant="quiet" onPress={scanAgain} />
      </Screen>
    );
  }

  const { status, kind, household_name: household } = preview.data;
  const blocked = refused ?? (status === 'valid' ? null : (INVITE_REASON[status] ?? INVITE_REASON.not_found));
  if (blocked) {
    return (
      <Screen title="This code cannot be used" footer={<Button label="Scan a new QR code" icon="qrcode-scan" onPress={scanAgain} />}>
        <Banner message={blocked} />
      </Screen>
    );
  }

  const switching = signedInAs ? (
    <Banner tone="info" message={`This browser is signed in as ${signedInAs}. Continuing signs that account out here and signs you in as a helper.`} />
  ) : null;

  if (kind === 'rebind') {
    return (
      <Screen
        title="Reconnect this phone?"
        footer={
          <>
            <Button label="Reconnect my session" busyLabel={joining ? 'Reconnecting…' : null} onPress={() => void join('rebind')} />
            <Button label="This is the wrong household" variant="quiet" onPress={scanAgain} />
          </>
        }>
        <Card>
          <Text variant="utility" tone="muted">
            Household
          </Text>
          <Text variant="title">{household}</Text>
          <Text variant="small" tone="muted">
            This brings back your own tasks and history on this phone. Any other phone or browser you used is signed out.
          </Text>
        </Card>
        {switching}
        {failure ? <Banner message={failure} actionLabel="Try again" onAction={() => void join('rebind')} /> : null}
      </Screen>
    );
  }

  return (
    <Screen
      title="Join this household?"
      footer={
        <>
          <Button label={`Join ${household ?? 'household'}`} busyLabel={joining ? 'Joining…' : null} onPress={() => void join('join')} />
          <Button label="This is the wrong household" variant="quiet" onPress={scanAgain} />
        </>
      }>
      <Card>
        <Text variant="utility" tone="muted">
          Household
        </Text>
        <Text variant="title">{household}</Text>
        <Text variant="small" tone="muted">
          You will see only the chores assigned to you. The owner sees the details you enter here. No email or password needed.
        </Text>
      </Card>
      {switching}
      <Field
        label="Your name"
        hint="What the household calls you, like Ate Lorna."
        value={name}
        onChangeText={setName}
        error={errors.name}
        autoCapitalize="words"
        autoComplete="name"
        maxLength={80}
      />
      <Field label="Role in the house" hint="Like Yaya, Cook or Driver." value={job} onChangeText={setJob} error={errors.job} optional autoCapitalize="words" maxLength={60} />
      <Field
        label="Mobile number"
        hint="Only so the owner can reach you, like 0917 123 4567. It is not used to sign in."
        value={phone}
        onChangeText={setPhone}
        error={errors.phone}
        optional
        keyboardType="phone-pad"
        inputMode="tel"
        autoComplete="tel"
        textContentType="telephoneNumber"
        maxLength={20}
      />
      {failure ? <Banner message={failure} actionLabel="Try again" onAction={() => void join('join')} /> : null}
    </Screen>
  );
}

export default function JoinConfirm() {
  const { pendingInvite } = useSession();
  return <Gate allow={['signedOut', 'noHousehold']}>{pendingInvite ? <Confirm token={pendingInvite} /> : <Redirect href="/" />}</Gate>;
}
