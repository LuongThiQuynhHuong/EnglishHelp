import { Flex, Skeleton } from 'antd';
import { useTranslation } from 'react-i18next';

import { ErrorState } from '@/shared/components/ErrorState.tsx';
import { Page } from '@/shared/components/Page.tsx';
import { spacing } from '@/theme/tokens.ts';

import { AccountCard } from '../components/AccountCard.tsx';
import { BackupCard } from '../components/BackupCard.tsx';
import { LanguageCard } from '../components/LanguageCard.tsx';
import { ReviewSettingsCard } from '../components/ReviewSettingsCard.tsx';
import { useSettings } from '../hooks/useSettings.ts';

/** Settings: language, review group size, JSON backup. Everything persists on the backend. */
export function SettingsPage() {
  const { t } = useTranslation();
  const query = useSettings();
  const title = t('navigation.settings');

  if (query.isError) {
    return (
      <Page title={title}>
        <ErrorState
          error={query.error}
          onRetry={() => void query.refetch()}
          retrying={query.isFetching}
        />
      </Page>
    );
  }

  if (query.data === undefined) {
    return (
      <Page title={title}>
        <Skeleton active />
      </Page>
    );
  }

  return (
    <Page title={title}>
      <Flex vertical gap={spacing.lg}>
        <LanguageCard language={query.data.language} />
        <ReviewSettingsCard reviewGroupSize={query.data.reviewGroupSize} />
        <BackupCard />
        <AccountCard />
      </Flex>
    </Page>
  );
}
