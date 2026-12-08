import { useQuery } from '@tanstack/react-query';
import { Flex, Spin, Typography } from 'antd';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { apiRequest } from '@/shared/api/httpClient.ts';
import { QUERY_KEYS } from '@/shared/api/queryKeys.ts';
import { ErrorState } from '@/shared/components/ErrorState.tsx';
import { spacing } from '@/theme/tokens.ts';

/**
 * Blocks the app until the backend AND its database answer `GET /health`.
 *
 * Why: core features need the backend (spec: no silent fallback to other storage). Instead of
 * every page failing on its own, the user gets one clear, localized screen with Retry. Once the
 * backend is up, pages handle later failures themselves (ErrorState + Retry).
 */
export function BackendStatusGate({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const health = useQuery({
    queryKey: QUERY_KEYS.health,
    queryFn: ({ signal }) => apiRequest('/health', { signal }),
    // Retry is the user's decision (button); no automatic retries or background refetches.
    retry: false,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });

  if (health.isPending) {
    return (
      <Flex
        vertical
        align="center"
        justify="center"
        gap={spacing.md}
        style={{ minHeight: '100vh' }}
      >
        <Spin size="large" />
        <Typography.Text type="secondary">
          {t('errors.backendUnavailable.connecting')}
        </Typography.Text>
      </Flex>
    );
  }

  if (health.isError) {
    return (
      <Flex vertical align="center" justify="center" style={{ minHeight: '100vh' }}>
        <ErrorState
          title={t('errors.backendUnavailable.title')}
          error={health.error}
          onRetry={() => void health.refetch()}
          retrying={health.isFetching}
        />
        <Typography.Text type="secondary">{t('errors.backendUnavailable.hint')}</Typography.Text>
      </Flex>
    );
  }

  return children;
}
