import { EncodeSansCondensed_600SemiBold, EncodeSansCondensed_800ExtraBold } from '@expo-google-fonts/encode-sans-condensed';
import { HankenGrotesk_400Regular, HankenGrotesk_500Medium, HankenGrotesk_700Bold } from '@expo-google-fonts/hanken-grotesk';
import { QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { queryClient, SessionProvider, useAppFocusRefetch } from '@/lib/session';
import { isConfigured } from '@/lib/supabase';
import { color } from '@/theme';
import { ErrorState, Screen } from '@/ui/core';

void SplashScreen.preventAutoHideAsync().catch(() => undefined);

export default function RootLayout() {
  const [fontsReady, fontError] = useFonts({
    EncodeSansCondensed_600SemiBold,
    EncodeSansCondensed_800ExtraBold,
    HankenGrotesk_400Regular,
    HankenGrotesk_500Medium,
    HankenGrotesk_700Bold,
  });
  useAppFocusRefetch();

  // If the fonts fail the app still opens in the system face; it must never hang on a splash.
  const ready = fontsReady || Boolean(fontError);
  useEffect(() => {
    if (ready) void SplashScreen.hideAsync().catch(() => undefined);
  }, [ready]);
  if (!ready) return null;

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      {isConfigured ? (
        <QueryClientProvider client={queryClient}>
          <SessionProvider>
            <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color.paper }, animation: 'fade', animationDuration: 200 }} />
          </SessionProvider>
        </QueryClientProvider>
      ) : (
        <Screen title="KasambahAI">
          <ErrorState message="This build has no server address. Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY, then rebuild." />
        </Screen>
      )}
    </SafeAreaProvider>
  );
}
