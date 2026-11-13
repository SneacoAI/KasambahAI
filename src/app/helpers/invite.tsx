import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';

import { buildJoinLink, formatCountdown, secondsLeft } from '@/domain/invite';
import { useMembers, useRefreshHousehold } from '@/features/chores/data';
import { MemberGate } from '@/features/gate';
import { asApiError, createInvitation, fetchInvitation, type Invitation, revokeInvitation } from '@/lib/api';
import { useMember } from '@/lib/session';
import { color, theme } from '@/theme';
import { Banner, Button, Card, ErrorState, LoadingRows, Screen, Text } from '@/ui/core';

const { space, radius } = theme;

function InviteScreen() {
  const { workspaceId, householdName } = useMember();
  const refresh = useRefreshHousehold();
  const members = useMembers();
  const [invitation, setInvitation] = useState<Invitation | null>(null);
  const [creating, setCreating] = useState(true);
  const [failure, setFailure] = useState<string | null>(null);
  const [left, setLeft] = useState(0);
  const [cancelled, setCancelled] = useState(false);
  const [showCode, setShowCode] = useState(false);
  const started = useRef(false);

  // The token exists only in this screen's memory. The server keeps a hash, so a code
  // cannot be shown again later; a fresh one is made instead.
  const create = useCallback(async () => {
    setCreating(true);
    setFailure(null);
    setCancelled(false);
    setShowCode(false);
    try {
      const next = await createInvitation(workspaceId);
      setInvitation(next);
      setLeft(secondsLeft(next.expires_at));
    } catch (e) {
      setInvitation(null);
      setFailure(asApiError(e).app.message);
    } finally {
      setCreating(false);
    }
  }, [workspaceId]);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void create();
  }, [create]);

  useEffect(() => {
    if (!invitation) return;
    const timer = setInterval(() => setLeft(secondsLeft(invitation.expires_at)), 1000);
    return () => clearInterval(timer);
  }, [invitation]);

  // Ask the server every few seconds whether the code was used: the helper's phone and
  // this one are not connected to each other in any other way.
  const status = useQuery({
    queryKey: ['invitation', invitation?.invitation_id],
    queryFn: () => fetchInvitation(invitation!.invitation_id),
    enabled: Boolean(invitation) && !cancelled,
    refetchInterval: (query) => (query.state.data?.redeemed_at || query.state.data?.revoked_at ? false : 5000),
    staleTime: 0,
  });
  const redeemed = Boolean(status.data?.redeemed_at);
  const joinedId = status.data?.result_membership_id ?? null;
  const expired = Boolean(invitation) && left <= 0 && !redeemed;

  useEffect(() => {
    if (redeemed) void refresh();
  }, [redeemed, refresh]);

  const joined = joinedId ? members.byId.get(joinedId) : undefined;

  const cancel = async () => {
    if (!invitation) return;
    setFailure(null);
    try {
      await revokeInvitation(invitation.invitation_id);
      setCancelled(true);
    } catch (e) {
      setFailure(asApiError(e).app.message);
    }
  };

  if (creating) {
    return (
      <Screen title="Add a helper" back>
        <LoadingRows rows={2} label="Making a QR code" />
      </Screen>
    );
  }

  if (!invitation) {
    return (
      <Screen title="Add a helper" back>
        <ErrorState message={failure ?? 'The QR code could not be made.'} onRetry={() => void create()} />
      </Screen>
    );
  }

  if (redeemed) {
    return (
      <Screen
        title="Helper joined"
        back
        footer={
          <>
            <Button label="Give them a chore" icon="plus" onPress={() => router.replace('/chore/new')} />
            <Button label="Add another helper" variant="secondary" onPress={() => void create()} />
            <Button label="Go to Helpers" variant="quiet" onPress={() => router.replace('/helpers')} />
          </>
        }>
        <Banner tone="done" message={`${joined?.display_name ?? 'Your helper'} joined ${householdName}. They are on your Helpers list and can open their own tasks now.`} />
        <Text variant="body" tone="muted">
          This QR code is used up and cannot add anyone else.
        </Text>
      </Screen>
    );
  }

  const dead = expired || cancelled;
  return (
    <Screen
      title="Add a helper"
      back
      footer={
        dead ? (
          <Button label="Make a new QR code" icon="qrcode" onPress={() => void create()} />
        ) : (
          <Button label="Cancel this QR code" variant="danger" onPress={() => void cancel()} />
        )
      }>
      <Text variant="body" tone="muted">
        Ask your helper to open KasambahAI on their phone, tap Scan a household QR code, and point it here.
      </Text>

      <Card style={{ alignItems: 'center', gap: space[4] }}>
        <View style={[styles.qr, dead && { opacity: 0.12 }]} accessible accessibilityLabel={dead ? 'QR code, no longer valid' : `QR code to join ${householdName}`}>
          <QRCode value={buildJoinLink(invitation.token)} size={232} color={color.ink} backgroundColor={color.surface} ecl="M" />
        </View>
        {dead ? (
          <Text variant="title" center>
            {cancelled ? 'This QR code was cancelled' : 'This QR code expired'}
          </Text>
        ) : (
          <View style={{ alignItems: 'center' }} accessibilityLiveRegion="none">
            <Text variant="utility" tone="muted">
              Works for
            </Text>
            <Text variant="figure" tone={left <= 60 ? 'danger' : 'primary'}>
              {formatCountdown(left)}
            </Text>
            <Text variant="small" tone="muted" center>
              One helper, one time. Waiting for them to scan…
            </Text>
          </View>
        )}
      </Card>

      {failure ? <Banner message={failure} /> : null}
      {status.isError ? <Banner tone="waiting" message="Could not check whether the code was used. It will keep trying." /> : null}

      {!dead ? (
        showCode ? (
          <Card>
            <Text variant="utility" tone="muted">
              Household code
            </Text>
            <Text variant="small" selectable style={{ fontFamily: theme.fonts.bodyMedium }}>
              {invitation.token}
            </Text>
            <Text variant="small" tone="muted">
              Only for a helper whose camera cannot read the QR. Anyone with this code can join until it expires, so share it only with them.
            </Text>
          </Card>
        ) : (
          <Button label="Camera not working? Show the code" variant="quiet" compact onPress={() => setShowCode(true)} />
        )
      ) : null}

      <Text variant="small" tone="muted">
        The QR code holds no names or numbers. Your helper verifies their own mobile number before they can join, and joins without waiting for your approval.
      </Text>
    </Screen>
  );
}

export default function InviteRoute() {
  return (
    <MemberGate ownerOnly>
      <InviteScreen />
    </MemberGate>
  );
}

const styles = StyleSheet.create({
  qr: { padding: space[3], backgroundColor: color.surface, borderRadius: radius.sm },
});
