import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet } from 'react-native';
import { Button, Card } from 'react-native-paper';
import { useTranslation } from 'react-i18next';

import { ROUTES } from '@/config/routes';
import { getErrorMessage } from '@/shared/api/errorMessages';
import { EmptyState } from '@/shared/components/EmptyState';
import { ErrorState } from '@/shared/components/ErrorState';
import { FormError } from '@/shared/components/FormError';
import { LoadingState } from '@/shared/components/LoadingState';
import { Screen } from '@/shared/components/Screen';
import { spacing } from '@/theme/tokens';

import { GroupPicker } from '../components/GroupPicker';
import { ModePicker } from '../components/ModePicker';
import { QuantityPicker } from '../components/QuantityPicker';
import { useReviewOptions } from '../hooks/useReviewOptions';
import { useStartReview } from '../hooks/useStartReview';
import {
  availableFor,
  defaultQuantity,
  firstAvailableMode,
  isValidQuantity,
  maxQuantity,
} from '../setupRules';
import type { ReviewMode, ReviewOptions, SelectionRequest } from '../types';

/** Review setup (Review tab): load the options, choose a mode and a group or quantity, start. */
export function ReviewSetupScreen() {
  const { t } = useTranslation();
  const query = useReviewOptions();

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

  const mode = firstAvailableMode(query.data);
  return (
    <Screen>
      {mode === undefined ? (
        <EmptyState
          title={t('review.setup.empty.title')}
          description={t('review.setup.empty.description')}
          action={
            <Button
              mode="contained"
              icon="plus"
              onPress={() => {
                router.push(ROUTES.vocabularyCreate);
              }}
            >
              {t('vocabulary.empty.action')}
            </Button>
          }
        />
      ) : (
        // Keyed by the options' identity so the form starts fresh when the counts change.
        <SetupForm
          key={query.dataUpdatedAt}
          options={query.data}
          initialMode={mode}
          onSelectionRejected={() => void query.refetch()}
        />
      )}
    </Screen>
  );
}

interface SetupFormProps {
  options: ReviewOptions;
  initialMode: ReviewMode;
  /** The backend refused the selection (data changed meanwhile): reload the counts. */
  onSelectionRejected: () => void;
}

function SetupForm({ options, initialMode, onSelectionRejected }: SetupFormProps) {
  const { t } = useTranslation();
  const start = useStartReview();
  const [mode, setMode] = useState<ReviewMode>(initialMode);
  const [groupIndex, setGroupIndex] = useState(1);
  const max = maxQuantity(mode === 'group' ? 0 : availableFor(options, mode));
  const [quantity, setQuantity] = useState<number | null>(defaultQuantity(max));

  const changeMode = (next: ReviewMode) => {
    setMode(next);
    if (next !== 'group') setQuantity(defaultQuantity(maxQuantity(availableFor(options, next))));
  };

  const request: SelectionRequest | undefined =
    mode === 'group'
      ? { mode, groupIndex }
      : isValidQuantity(quantity, max)
        ? { mode, quantity }
        : undefined;

  return (
    <Card>
      <Card.Content style={styles.content}>
        <ModePicker options={options} value={mode} onChange={changeMode} />
        {mode === 'group' ? (
          <GroupPicker groups={options.groups} value={groupIndex} onChange={setGroupIndex} />
        ) : (
          <QuantityPicker value={quantity} max={max} onChange={setQuantity} />
        )}
        {start.isError && (
          <FormError
            title={t('review.session.startFailed')}
            message={getErrorMessage(start.error)}
          />
        )}
        <Button
          mode="contained"
          icon="play-circle-outline"
          disabled={request === undefined || start.isPending}
          loading={start.isPending}
          onPress={() => {
            if (request === undefined) return;
            start.mutate(request, {
              onSuccess: () => {
                router.push(ROUTES.reviewSession);
              },
              onError: onSelectionRejected,
            });
          }}
        >
          {t('review.setup.start')}
        </Button>
      </Card.Content>
    </Card>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.lg },
});
