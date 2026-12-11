import { useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';

import { buildJoinLink, formatCountdown, secondsLeft } from '@/domain/invite';
import { useMembers, useRefreshHousehold } from '@/features/chores/data';
import { MemberGate } from '@/features/gate';
import { asApiError, createInvitation, createRebindInvitation, fetchInvitation, type Invitation, revokeInvitation } from '@/lib/api';
import { useMember } from '@/lib/session';
import { appOrigin } from '@/lib/supabase';
import { color, theme } from '@/theme';
import { Art } from '@/ui/art';
import { Banner, Button, Card, ErrorState, LoadingRows, Screen, Text } from '@/ui/core';

const { space, radius } = theme;

/** Join mode adds a new helper. Rebind mode (Reconnect device) signs one existing helper back in on a new or cleared browser. */
function InviteScreen({ rebindFor }: { rebindFor: string | null }) {
  const { workspaceId, householdName } = useMember();
  const refresh = useRefreshHousehold();
  const members = useMembers();
  const target = rebindFor ? members.byId.get(rebindFor) : undefined;
  const targetName = target?.display_name ?? 'your helper';
  const title = rebindFor ? 'Reconnect device' : 'Add a helper';
  const [copied, setCopied] = useState(false);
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
      const next = rebindFor ? await createRebindInvitation(rebindFor) : await createInvitation(workspaceId);
      setInvitation(next);
      setLeft(secondsLeft(next.expires_at));
    } catch (e) {
      setInvitation(null);
      setFailure(asApiError(e).app.message);
    } finally {
      setCreating(false);
    }
  }, [workspaceId, rebindFor]);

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

  // Leaving while a code is still open cancels it, so nobody can use it after the owner looks away.
  const open = useRef<string | null>(null);
  useEffect(() => {
    open.current = invitation && !redeemed && !cancelled && !expired ? invitation.invitation_id : null;
  }, [invitation, redeemed, cancelled, expired]);
  useEffect(
    () => () => {
      if (open.current) void revokeInvitation(open.current).catch(() => undefined);
    },
    [],
  );

  const link = invitation ? buildJoinLink(appOrigin(), invitation.token) : '';
  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      setShowCode(true);
    }
  };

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
      <Screen title={title} back>
        <LoadingRows rows={2} label="Making a QR code" />
      </Screen>
    );
  }

  if (!invitation) {
    return (
      <Screen title={title} back>
        <ErrorState message={failure ?? 'The QR code could not be made.'} onRetry={() => void create()} />
      </Screen>
    );
  }

  if (redeemed && rebindFor) {
    return (
      <Screen title="Device reconnected" back footer={<Button label="Go to Helpers" onPress={() => router.replace('/helpers')} />}>
        <Banner tone="done" message={`${targetName} is signed in again on the device that scanned the code. Any other browser they used was signed out.`} />
        <Text variant="body" tone="muted">
          This QR code is used up.
        </Text>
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
        <View style={{ alignItems: 'center', paddingTop: space[2] }}>
          <Art slot="joined" width={168} />
        </View>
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
      title={title}
      back
      footer={
        dead ? (
          <Button label="Make a new QR code" icon="qrcode" onPress={() => void create()} />
        ) : (
          <Button label="Cancel this QR code" variant="danger" onPress={() => void cancel()} />
        )
      }>
      <Text variant="body" tone="muted">
        {rebindFor
          ? `Ask ${targetName} to point their phone camera at this code and open the link. Their tasks and history come back on that phone, and any other browser they used is signed out.`
          : 'Ask your helper to point their phone camera at this code and open the link. They enter their name, and that is it: no app to install, no email or password.'}
      </Text>

      <Card style={styles.qrCard}>
        <View style={styles.qrBand}>
          <Text variant="smallStrong" style={{ color: color.onHeroMuted }}>
            {rebindFor ? `Reconnect ${targetName}` : 'Scan to join'}
          </Text>
          <Text variant="title" accessibilityRole="none" numberOfLines={2} style={{ color: color.onHero }}>
            {householdName}
          </Text>
        </View>
        <View style={[styles.qr, dead && { opacity: 0.12 }]} accessible accessibilityLabel={dead ? 'QR code, no longer valid' : rebindFor ? `QR code to reconnect ${targetName}` : `QR code to join ${householdName}`}>
          <QRCode value={link} size={232} color={color.ink} backgroundColor={color.surface} ecl="M" />
        </View>
        {dead ? (
          <Text variant="title" center style={{ paddingBottom: space[4], paddingHorizontal: space[4] }}>
            {cancelled ? 'This QR code was cancelled' : 'This QR code expired'}
          </Text>
        ) : (
          <View style={{ alignItems: 'center', paddingBottom: space[4], paddingHorizontal: space[4] }} accessibilityLiveRegion="none">
            <Text variant="utility" tone="muted">
              Works for
            </Text>
            <Text variant="figure" tone={left <= 60 ? 'danger' : 'primary'}>
              {formatCountdown(left)}
            </Text>
            <Text variant="small" tone="muted" center>
              {rebindFor ? 'One time, for this helper only. Waiting for them to scan…' : 'One helper, one time. Waiting for them to scan…'}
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
              Only for a helper whose camera cannot read the QR. They open KasambahAI, tap Scan a household QR code, and type this in. Anyone with this code can use it until it expires, so share it only with them.
            </Text>
          </Card>
        ) : (
          <View style={{ gap: space[1] }}>
            <Button label="Camera not working? Show the code" variant="quiet" compact onPress={() => setShowCode(true)} />
            <Button label={copied ? 'Link copied' : 'Copy the link'} variant="quiet" compact icon={copied ? 'check' : 'content-copy'} onPress={() => void copyLink()} />
          </View>
        )
      ) : null}

      <Text variant="small" tone="muted">
        {rebindFor
          ? 'The QR code holds no names or numbers. It works only for this helper, and leaving this screen cancels it.'
          : 'The QR code holds no names or numbers. Your helper joins without waiting for your approval, and leaving this screen cancels the code.'}
      </Text>
    </Screen>
  );
}

export default function InviteRoute() {
  const params = useLocalSearchParams<{ mode?: string; membershipId?: string }>();
  const rebindFor = params.mode === 'rebind' && typeof params.membershipId === 'string' && params.membershipId ? params.membershipId : null;
  return (
    <MemberGate ownerOnly>
      <InviteScreen key={rebindFor ?? 'join'} rebindFor={rebindFor} />
    </MemberGate>
  );
}

const styles = StyleSheet.create({
  qrCard: { alignItems: 'center', gap: space[4], padding: 0, overflow: 'hidden', borderRadius: radius.lg },
  qrBand: { alignSelf: 'stretch', backgroundColor: color.hero, paddingHorizontal: space[5], paddingVertical: space[4], gap: 2 },
  qr: { padding: space[3], backgroundColor: color.surface, borderRadius: radius.sm },
});
