import { useQuery } from '@tanstack/react-query';
import { Redirect, router } from 'expo-router';
import { useState } from 'react';

import { INVITE_REASON } from '@/domain/errors';
import { formatPhMobile } from '@/domain/phone';
import { Gate } from '@/features/gate';
import { acceptInvitation, asApiError, previewInvitation } from '@/lib/api';
import { useSession } from '@/lib/session';
import { Banner, Button, Card, ErrorState, LoadingRows, Screen, Text } from '@/ui/core';
import { Field } from '@/ui/forms';

function Confirm({ token }: { token: string }) {
  const { state, pendingName, setPendingInvite, setPendingName, refresh, signOut } = useSession();
  const known = state.status === 'noHousehold' ? state : null;
  const [name, setName] = useState(pendingName || known?.profile?.display_name || '');
  const [nameError, setNameError] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [refused, setRefused] = useState<string | null>(null);
  const [joining, setJoining] = useState(false);

  const preview = useQuery({ queryKey: ['invite-preview', token], queryFn: () => previewInvitation(token), staleTime: 0, gcTime: 0 });

  const scanAgain = () => {
    setPendingInvite(null);
    router.replace('/join');
  };

  const join = async () => {
    const clean = name.trim().replace(/\s+/g, ' ');
    if (clean.length < 1 || clean.length > 80) {
      setNameError('Enter your name, up to 80 characters.');
      return;
    }
    setNameError(null);
    setFailure(null);
    setJoining(true);
    try {
      const result = await acceptInvitation(token, clean);
      if (!result.ok) {
        setRefused(INVITE_REASON[result.reason] ?? INVITE_REASON.not_found);
        return;
      }
      setPendingInvite(null);
      setPendingName('');
      await refresh();
      router.replace('/');
    } catch (e) {
      setFailure(asApiError(e).app.message);
    } finally {
      setJoining(false);
    }
  };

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

  const status = preview.data.status;
  if (status === 'already_member') {
    // The code belongs to a household this number is already in: just go there.
    void refresh();
    return <Redirect href="/" />;
  }

  const blocked = refused ?? (status === 'valid' ? null : (INVITE_REASON[status] ?? INVITE_REASON.not_found));
  if (blocked) {
    return (
      <Screen
        title="This code cannot be used"
        footer={
          <>
            <Button label="Scan a new QR code" icon="qrcode-scan" onPress={scanAgain} />
            <Button label="Sign out" variant="quiet" onPress={() => void signOut()} />
          </>
        }>
        <Banner message={blocked} />
        <Text variant="body" tone="muted">
          Your number {formatPhMobile(known?.phone)} is still verified. You will not need a new text code to scan again.
        </Text>
      </Screen>
    );
  }

  return (
    <Screen
      title="Join this household?"
      footer={
        <>
          <Button label={`Join ${preview.data.household_name ?? 'household'}`} busyLabel={joining ? 'Joining…' : null} onPress={() => void join()} />
          <Button label="This is the wrong household" variant="quiet" onPress={scanAgain} />
        </>
      }>
      <Card>
        <Text variant="utility" tone="muted">
          Household
        </Text>
        <Text variant="title">{preview.data.household_name}</Text>
        <Text variant="small" tone="muted">
          You will see only the chores assigned to you. The owner will see your name and mobile number {formatPhMobile(known?.phone)}.
        </Text>
      </Card>
      <Field
        label="Your name"
        hint="What the household calls you, like Ate Lorna."
        value={name}
        onChangeText={setName}
        error={nameError}
        autoCapitalize="words"
        maxLength={80}
      />
      {failure ? <Banner message={failure} actionLabel="Try again" onAction={() => void join()} /> : null}
    </Screen>
  );
}

export default function JoinConfirm() {
  const { pendingInvite } = useSession();
  return <Gate allow={['noHousehold']}>{pendingInvite ? <Confirm token={pendingInvite} /> : <Redirect href="/" />}</Gate>;
}
