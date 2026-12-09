import { useTranslation } from 'react-i18next';

import { ErrorState } from '@/shared/components/ErrorState';
import { LoadingState } from '@/shared/components/LoadingState';
import { Screen } from '@/shared/components/Screen';

import { AccountCard } from '../components/AccountCard';
import { BackupCard } from '../components/BackupCard';
import { LanguageCard } from '../components/LanguageCard';
import { ReviewSettingsCard } from '../components/ReviewSettingsCard';
import { useSettings } from '../hooks/useSettings';

/** Settings: language, review group size, JSON backup, account. Everything persists on the backend. */
export function SettingsScreen() {
  const { t } = useTranslation();
  const query = useSettings();

  if (query.isError) {
    return (
      <Screen>
        <ErrorState
          error={query.error}
          onRetry={() => void query.refetch()}
          retrying={query.isFetching}
        />
      </Screen>
    );
  }
  if (query.isPending) return <LoadingState message={t('common.loading')} />;

  return (
    <Screen>
      <LanguageCard language={query.data.language} />
      {/* Keyed by the saved value so the form starts again from what the server stored. */}
      <ReviewSettingsCard
        key={query.data.reviewGroupSize}
        reviewGroupSize={query.data.reviewGroupSize}
      />
      <BackupCard />
      <AccountCard />
    </Screen>
  );
}
