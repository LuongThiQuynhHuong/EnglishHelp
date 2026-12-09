import { SplashScreen, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';

import { useAuth } from '@/features/auth/hooks/useAuth';
// Importing @/i18n also initializes i18next before the first render.
import { restoreLanguageHint } from '@/i18n';
import { AppProviders } from '@/providers/AppProviders';
import { ErrorState } from '@/shared/components/ErrorState';
import { LoadingState } from '@/shared/components/LoadingState';
import { Screen } from '@/shared/components/Screen';

// Keep the native splash screen until the stored language is applied, so the first screen is
// never shown in the wrong language.
void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [languageReady, setLanguageReady] = useState(false);

  useEffect(() => {
    void restoreLanguageHint().finally(() => {
      setLanguageReady(true);
      void SplashScreen.hideAsync();
    });
  }, []);

  if (!languageReady) return null;

  return (
    <AppProviders>
      <StatusBar style="dark" />
      <RootNavigator />
    </AppProviders>
  );
}

/**
 * Route guard: signed-out people can only reach (auth), signed-in people only (app). When the
 * session state changes, Expo Router moves to the first screen of the group that became
 * available, so sign-in, sign-out and an expired session need no manual navigation.
 */
function RootNavigator() {
  const { status, error, retry } = useAuth();

  if (status === 'loading') return <LoadingState />;
  if (status === 'error') {
    return (
      <Screen edges={['top', 'bottom']}>
        <ErrorState error={error} onRetry={retry} />
      </Screen>
    );
  }

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={status === 'signedIn'}>
        <Stack.Screen name="(app)" />
      </Stack.Protected>
      <Stack.Protected guard={status === 'signedOut'}>
        <Stack.Screen name="(auth)" />
      </Stack.Protected>
    </Stack>
  );
}
