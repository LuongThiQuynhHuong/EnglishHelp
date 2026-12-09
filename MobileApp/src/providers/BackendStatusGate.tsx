import { useQuery } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

import { env } from '@/config/env';
import { apiRequest } from '@/shared/api/httpClient';
import { QUERY_KEYS } from '@/shared/api/queryKeys';
import { ErrorState } from '@/shared/components/ErrorState';
import { LoadingState } from '@/shared/components/LoadingState';
import { colors, spacing } from '@/theme/tokens';

/**
 * Blocks the app until the backend AND its database answer `GET /health`.
 *
 * Why: core features need the backend (spec: no silent fallback to other storage). Instead of
 * every screen failing on its own, the user gets one clear, localized screen with Retry and the
 * server address the app is using, which is the usual culprit on a phone (wrong LAN IP, no
 * `adb reverse`). Once the backend is up, screens handle later failures themselves.
 */
export function BackendStatusGate({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const health = useQuery({
    queryKey: QUERY_KEYS.health,
    queryFn: ({ signal }) => apiRequest('/health', { signal }),
    // Retry is the user's decision (button); no automatic retries or background refetches.
    retry: false,
    staleTime: Infinity,
  });

  if (health.isPending) {
    return <LoadingState message={t('errors.backendUnavailable.connecting')} />;
  }

  if (health.isError) {
    return (
      <SafeAreaView style={styles.root}>
        <View style={styles.content}>
          <ErrorState
            title={t('errors.backendUnavailable.title')}
            error={health.error}
            onRetry={() => void health.refetch()}
            retrying={health.isFetching}
          />
          <Text style={styles.hint}>{t('errors.backendUnavailable.hint')}</Text>
          <Text style={styles.hint} selectable>
            {t('errors.backendUnavailable.serverAddress', { url: env.EXPO_PUBLIC_API_BASE_URL })}
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  return children;
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  content: { flex: 1, justifyContent: 'center', padding: spacing.lg, gap: spacing.md },
  hint: { color: colors.textSecondary, textAlign: 'center' },
});
