import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';

import { INVITE_REASON } from '@/domain/errors';
import { parseJoinPayload } from '@/domain/invite';
import { Gate } from '@/features/gate';
import { QrScanner } from '@/features/join/QrScanner';
import { useSession } from '@/lib/session';
import { theme } from '@/theme';
import { Banner, Button, Screen, SectionLabel, Text } from '@/ui/core';
import { Field } from '@/ui/forms';

type Arrival = { token: string | null; malformed: boolean };

/** Reads ?t= from a QR link opened by the phone camera. Read once; the address bar is wiped right after. */
function readArrival(): Arrival {
  const raw = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('t') : null;
  const token = parseJoinPayload(raw);
  return { token, malformed: Boolean(raw) && !token };
}

/** Someone already inside a household on this browser opened a QR link. Nothing changes unless they choose to. */
function SignedInGuard({ token }: { token: string | null }) {
  const { state, setPendingInvite, signOut } = useSession();
  const household = state.status === 'member' ? state.membership.workspace.name : 'a household';
  return (
    <Screen
      title="Already signed in"
      footer={
        <>
          <Button label="Go to my household" onPress={() => router.replace('/')} />
          {token ? (
            <Button
              label="Sign out and use this QR code"
              variant="quiet"
              onPress={() =>
                void signOut().then(() => {
                  setPendingInvite(token);
                  router.replace('/join-confirm');
                })
              }
            />
          ) : null}
        </>
      }>
      <Banner tone="info" message={`This browser is signed in to ${household}. Scanning a QR code here would sign that account out.`} />
      <Text variant="body" tone="muted">
        To join with this phone, sign out first. Nothing in your household changes.
      </Text>
    </Screen>
  );
}

function JoinScreen({ arrival }: { arrival: Arrival }) {
  const { state, setPendingInvite } = useSession();
  const [code, setCode] = useState('');
  const [problem, setProblem] = useState<string | null>(arrival.malformed ? INVITE_REASON.not_found : null);
  const handled = useRef(false);

  /** Scanning is only the invitation. The server checks the code again before anyone joins. */
  const proceed = useCallback(
    (token: string) => {
      if (handled.current) return;
      handled.current = true;
      setPendingInvite(token);
      router.replace('/join-confirm');
    },
    [setPendingInvite],
  );

  const arrived = state.status !== 'member' ? arrival.token : null;
  useEffect(() => {
    if (arrived) proceed(arrived);
  }, [arrived, proceed]);

  if (state.status === 'member') return <SignedInGuard token={arrival.token} />;

  const accept = () => {
    const token = parseJoinPayload(code);
    if (token) proceed(token);
    else setProblem(INVITE_REASON.not_found);
  };

  return (
    <Screen title="Join a household" back>
      <Text variant="body" tone="muted">
        Ask the owner to open Helpers, then Add a helper. Tap Scan QR code and point your camera at the QR code on their screen.
      </Text>
      <Text variant="body" tone="muted">
        I-tap ang Scan QR code at itapat ang camera sa QR code sa phone ng may-ari.
      </Text>

      <QrScanner onToken={proceed} />

      {/* The fallback reads as one group: its label sits closer to the field than to the scan button above. */}
      <View style={{ gap: theme.space[3] }}>
        <SectionLabel>Or type the code</SectionLabel>
        {problem ? <Banner message={problem} /> : null}
        <Field
          label="Household code"
          hint="Camera not working? Type or paste the code shown under the owner's QR code."
          value={code}
          onChangeText={(t) => {
            setCode(t);
            setProblem(null);
          }}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="off"
          returnKeyType="go"
          onSubmitEditing={accept}
        />
      </View>
      <Button label="Continue with this code" variant="secondary" disabled={code.trim() === ''} onPress={accept} />
    </Screen>
  );
}

export default function Join() {
  const [arrival] = useState(readArrival);
  useEffect(() => {
    // The QR token is a bearer capability: take it out of the address bar and history at once.
    if (typeof window !== 'undefined' && window.location.search) window.history.replaceState({}, '', '/join');
  }, []);
  // 'error' is allowed so a scanned code is saved before the start screen shows the problem: a session
  // that could not load must never cost the helper their Reconnect QR code.
  return (
    <Gate allow={['signedOut', 'noHousehold', 'error', 'member']}>
      <JoinScreen arrival={arrival} />
    </Gate>
  );
}
