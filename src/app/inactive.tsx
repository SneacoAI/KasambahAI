import { router } from 'expo-router';

import { Gate } from '@/features/gate';
import { useSession } from '@/lib/session';
import { Banner, Button, Screen, Text } from '@/ui/core';

/**
 * Shown once after the server ended this browser's helper session: the owner turned access off,
 * or the helper reconnected on another phone. The dead session is already gone from this browser.
 */
function AccessEndedScreen() {
  const { clearAccessEnded } = useSession();
  const leave = (href: '/join' | '/welcome') => {
    clearAccessEnded();
    router.replace(href);
  };
  return (
    <Screen
      title="Access ended on this phone"
      footer={
        <>
          <Button label="Scan a household QR code" icon="qrcode-scan" onPress={() => leave('/join')} />
          <Button label="Back to start" variant="quiet" onPress={() => leave('/welcome')} />
        </>
      }>
      <Banner tone="waiting" message="The owner turned off your access, or you reconnected on another phone. This phone cannot see the household's chores or photos now." />
      <Text variant="body" tone="muted">
        If this is a mistake, ask the owner to open Helpers, restore your access, and show you a Reconnect QR code. Scan it with your phone camera. Your past work is kept.
      </Text>
    </Screen>
  );
}

export default function Inactive() {
  return (
    <Gate allow={['signedOut']}>
      <AccessEndedScreen />
    </Gate>
  );
}
