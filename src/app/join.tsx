import { CameraView, useCameraPermissions } from 'expo-camera';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Linking, Platform, StyleSheet, View } from 'react-native';

import { INVITE_REASON } from '@/domain/errors';
import { parseJoinPayload } from '@/domain/invite';
import { Gate } from '@/features/gate';
import { useSession } from '@/lib/session';
import { color, theme } from '@/theme';
import { Banner, Button, Screen, Text } from '@/ui/core';
import { Field } from '@/ui/forms';

const { space, radius } = theme;
const canScan = Platform.OS !== 'web';

function JoinScreen() {
  const { state, setPendingInvite } = useSession();
  const params = useLocalSearchParams<{ t?: string }>();
  const [permission, requestPermission] = useCameraPermissions();
  const [code, setCode] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const handled = useRef(false);

  /**
   * Scanning is only the invitation. It never signs anyone in: the person still has to
   * verify their own number, and the server checks the code again when they join.
   */
  const proceed = useCallback(
    (token: string) => {
      if (handled.current) return;
      handled.current = true;
      setPendingInvite(token);
      router.replace(state.status === 'signedOut' ? '/phone' : '/join-confirm');
    },
    [setPendingInvite, state.status],
  );
  const accept = (payload: string | null | undefined) => {
    const token = parseJoinPayload(payload);
    if (token) proceed(token);
    else setProblem(INVITE_REASON.not_found);
  };

  // Opened from a kasambahai://join?t=... link.
  const linked = typeof params.t === 'string' && params.t ? params.t : null;
  const linkToken = parseJoinPayload(linked);
  useEffect(() => {
    if (linkToken) proceed(linkToken);
  }, [linkToken, proceed]);
  const shownProblem = problem ?? (linked && !linkToken ? INVITE_REASON.not_found : null);

  const denied = permission && !permission.granted && !permission.canAskAgain;

  return (
    <Screen title="Join a household" back>
      <Text variant="body" tone="muted">
        Ask the owner to open Helpers, then Add a helper. Point this phone at the QR code on their screen.
      </Text>

      {canScan ? (
        permission?.granted ? (
          <View style={styles.camera} accessibilityLabel="Camera, looking for a QR code">
            <CameraView
              style={StyleSheet.absoluteFill}
              facing="back"
              barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
              onBarcodeScanned={({ data }) => accept(data)}
            />
          </View>
        ) : denied ? (
          <Banner
            tone="waiting"
            message="The camera is turned off for KasambahAI. Allow it in Settings, or type the code below instead."
            actionLabel="Open Settings"
            onAction={() => void Linking.openSettings()}
          />
        ) : (
          <View style={{ gap: space[2] }}>
            <Text variant="small" tone="muted">
              The camera is used only to read the QR code. Nothing is recorded.
            </Text>
            <Button label="Turn on the camera" icon="camera-outline" onPress={() => void requestPermission()} />
          </View>
        )
      ) : (
        <Banner tone="info" message="Scanning needs the phone app. In a browser, paste the code shown under the owner's QR." />
      )}

      {shownProblem ? <Banner message={shownProblem} /> : null}

      <Field
        label="Household code"
        hint="Shown under the owner's QR code. Use this if the camera cannot read it."
        value={code}
        onChangeText={(t) => {
          setCode(t);
          setProblem(null);
        }}
        autoCapitalize="none"
        autoCorrect={false}
        optional={canScan}
      />
      <Button label="Continue with this code" variant="secondary" disabled={code.trim() === ''} onPress={() => accept(code)} />
    </Screen>
  );
}

export default function Join() {
  return (
    <Gate allow={['signedOut', 'noHousehold']}>
      <JoinScreen />
    </Gate>
  );
}

const styles = StyleSheet.create({
  camera: { width: '100%', aspectRatio: 1, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: color.ink },
});
