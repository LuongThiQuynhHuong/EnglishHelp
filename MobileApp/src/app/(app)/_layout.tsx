import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { ReviewSessionProvider } from '@/features/review/state/ReviewSessionProvider';
import { SettingsLanguageSync } from '@/providers/SettingsLanguageSync';

/** Opening the signed-in group (e.g. after sign-in) shows the tabs first. */
export const unstable_settings = { anchor: '(tabs)' };

/**
 * Signed-in screens: the tab bar plus the full-screen steps pushed over it (word create, detail
 * and edit; the review session and its results). The review session state lives here, above
 * the tabs, so the setup, session and results screens share it.
 */
export default function AppLayout() {
  const { t } = useTranslation();

  return (
    <ReviewSessionProvider>
      <SettingsLanguageSync />
      <Stack screenOptions={{ headerBackButtonDisplayMode: 'minimal' }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="vocabulary/create" options={{ title: t('vocabulary.createTitle') }} />
        {/* Detail and edit set their title to the word once it has loaded. */}
        <Stack.Screen name="vocabulary/[id]/index" options={{ title: '' }} />
        <Stack.Screen name="vocabulary/[id]/edit" options={{ title: '' }} />
        <Stack.Screen name="review-session" options={{ title: t('review.session.title') }} />
        <Stack.Screen name="review-results" options={{ title: t('review.results.title') }} />
      </Stack>
    </ReviewSessionProvider>
  );
}
