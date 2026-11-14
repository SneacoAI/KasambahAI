import { router } from 'expo-router';
import { View } from 'react-native';

import { Gate } from '@/features/gate';
import { isLocalStack } from '@/lib/supabase';
import { theme } from '@/theme';
import { Banner, Button, Screen, Text } from '@/ui/core';

const { space } = theme;

export default function Welcome() {
  return (
    <Gate allow={['signedOut']}>
      <Screen
        footer={
          <>
            <Button label="Scan a household QR code" icon="qrcode-scan" onPress={() => router.push('/join')} accessibilityHint="For helpers joining a household" />
            <Button label="Sign in or start a household" variant="secondary" onPress={() => router.push('/phone')} />
          </>
        }>
        <View style={{ paddingTop: space[8], gap: space[5] }}>
          <Text variant="utility" tone="muted">
            KasambahAI
          </Text>
          <View>
            <Text variant="display">Magandang araw.</Text>
            <Text variant="display" tone="primary">
              One calm place for the house.
            </Text>
          </View>
          <Text variant="body" tone="muted">
            Who does what today, by when, with a photo when it is done. No more asking twice.
          </Text>
          <View style={{ gap: space[2] }}>
            <Text variant="bodyStrong">Joining as a helper?</Text>
            <Text variant="body" tone="muted">
              Ask the owner to show their QR code, then scan it. Kung may QR code na ang may-ari, i-scan ito.
            </Text>
          </View>
          {isLocalStack ? (
            <Banner
              tone="info"
              message="Local test stack. No text message is sent: sign in with a test number and its fixed code from supabase/config.toml."
            />
          ) : null}
        </View>
      </Screen>
    </Gate>
  );
}
