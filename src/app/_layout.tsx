import { HankenGrotesk_400Regular, HankenGrotesk_500Medium, HankenGrotesk_600SemiBold, HankenGrotesk_700Bold, HankenGrotesk_800ExtraBold } from '@expo-google-fonts/hanken-grotesk';
import { QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { queryClient, SessionProvider, useAppFocusRefetch } from '@/lib/session';
import { isConfigured } from '@/lib/supabase';
import { color } from '@/theme';
import { ErrorState, Screen, useReducedMotion } from '@/ui/core';

export default function RootLayout() {
  const [fontsReady, fontError] = useFonts({
    HankenGrotesk_400Regular,
    HankenGrotesk_500Medium,
    HankenGrotesk_600SemiBold,
    HankenGrotesk_700Bold,
    HankenGrotesk_800ExtraBold,
  });
  useAppFocusRefetch();
  const reduced = useReducedMotion();

  // If the fonts fail the app still opens in the system face; it must never hang on a blank page.
  if (!fontsReady && !fontError) return null;

  return (
    <SafeAreaProvider>
      {isConfigured ? (
        <QueryClientProvider client={queryClient}>
          <SessionProvider>
            <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: color.canvas }, animation: reduced ? 'none' : 'fade', animationDuration: 200 }} />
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
