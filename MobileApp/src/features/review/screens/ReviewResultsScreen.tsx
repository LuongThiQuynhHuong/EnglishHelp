import { Redirect, router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { Button, Card, Icon, List, Text } from 'react-native-paper';
import { useTranslation } from 'react-i18next';

import { ROUTES, VOCABULARY_ROUTES } from '@/config/routes';
import { getErrorMessage } from '@/shared/api/errorMessages';
import { FormError } from '@/shared/components/FormError';
import { Screen } from '@/shared/components/Screen';
import { StatTile } from '@/shared/components/StatTile';
import { WordClassTag } from '@/shared/components/WordClassTag';
import { colors, dimensions, radius, spacing, typography } from '@/theme/tokens';

import { useResetOnLeave } from '../hooks/useResetOnLeave';
import { useStartReview } from '../hooks/useStartReview';
import { useReviewSession } from '../state/ReviewSessionProvider';
import type { ReviewResult, ReviewResultItem, SelectionRequest } from '../types';

/** One decimal, as the backend computes it. */
const PERCENTAGE_FRACTION_DIGITS = 1;

/** The backend's authoritative result of the session just submitted. */
export function ReviewResultsScreen() {
  const { state } = useReviewSession();
  useResetOnLeave('completed');

  if (state.status === 'completed')
    return <ResultsView result={state.result} request={state.request} />;
  // "Review again" just started a new session; otherwise there is no result to show.
  return <Redirect href={state.status === 'active' ? ROUTES.reviewSession : ROUTES.review} />;
}

function ResultsView({ result, request }: { result: ReviewResult; request: SelectionRequest }) {
  const { t, i18n } = useTranslation();
  const start = useStartReview();
  const incorrect = result.items.filter((item) => item.status === 'incorrect');
  const skipped = result.items.filter((item) => item.status === 'skipped');
  const removed = result.removedVocabularyIds.length;
  const score = new Intl.NumberFormat(i18n.language, {
    style: 'percent',
    minimumFractionDigits: PERCENTAGE_FRACTION_DIGITS,
    maximumFractionDigits: PERCENTAGE_FRACTION_DIGITS,
  }).format(result.percentage / 100);

  return (
    <Screen edges={['bottom']}>
      <View style={styles.tiles}>
        <StatTile
          label={t('review.results.score')}
          value={score}
          icon="trophy-outline"
          iconColor={colors.primaryText}
        />
        <StatTile label={t('review.results.total')} value={String(result.totalQuestions)} />
        <StatTile
          label={t('review.results.correct')}
          value={String(result.correctCount)}
          icon="check-circle-outline"
          iconColor={colors.success}
        />
        <StatTile
          label={t('review.results.incorrect')}
          value={String(result.incorrectCount)}
          icon="close-circle-outline"
          iconColor={colors.error}
        />
        <StatTile
          label={t('review.results.skipped')}
          value={String(result.skippedCount)}
          icon="minus-circle-outline"
        />
      </View>

      {removed > 0 && (
        <Notice
          icon="information-outline"
          color={colors.info}
          text={t('review.results.removed', { count: removed })}
        />
      )}
      {incorrect.length === 0 && skipped.length === 0 && result.totalQuestions > 0 && (
        <Notice icon="party-popper" color={colors.success} text={t('review.results.allCorrect')} />
      )}
      {incorrect.length > 0 && (
        <ResultList title={t('review.results.incorrectTitle')} items={incorrect} />
      )}
      {skipped.length > 0 && (
        <ResultList title={t('review.results.skippedTitle')} items={skipped} />
      )}

      {start.isError && (
        <FormError title={t('review.session.startFailed')} message={getErrorMessage(start.error)} />
      )}
      <Button
        mode="contained"
        icon="restart"
        loading={start.isPending}
        disabled={start.isPending}
        onPress={() => {
          start.mutate(request, {
            onSuccess: () => {
              router.replace(ROUTES.reviewSession);
            },
          });
        }}
      >
        {t('review.results.reviewAgain')}
      </Button>
      <Button
        mode="outlined"
        icon="arrow-left"
        onPress={() => {
          router.dismissTo(ROUTES.review);
        }}
      >
        {t('review.results.backToSetup')}
      </Button>
    </Screen>
  );
}

function Notice({ icon, color, text }: { icon: string; color: string; text: string }) {
  return (
    <View style={styles.notice} accessibilityRole="text">
      <Icon source={icon} size={dimensions.iconSize.md} color={color} />
      <Text style={styles.noticeText}>{text}</Text>
    </View>
  );
}

/** Incorrect or skipped items: the correct word (opens its detail) and the clues. */
function ResultList({ title, items }: { title: string; items: ReviewResultItem[] }) {
  const { t } = useTranslation();
  return (
    <Card>
      <Card.Title title={title} />
      {items.map((item) => (
        <List.Item
          key={item.vocabularyId}
          onPress={() => {
            router.push(VOCABULARY_ROUTES.detail(item.vocabularyId));
          }}
          left={(props) => (
            <List.Icon
              {...props}
              icon={item.status === 'incorrect' ? 'close-circle-outline' : 'minus-circle-outline'}
              color={item.status === 'incorrect' ? colors.error : colors.textSecondary}
            />
          )}
          title={item.word}
          titleStyle={styles.word}
          accessibilityLabel={`${item.word}, ${t(`review.status.${item.status}`)}`}
          description={() => (
            <View style={styles.description}>
              {item.wordClass !== null && <WordClassTag wordClass={item.wordClass} />}
              {item.ipa !== null && <Text style={styles.secondary}>{item.ipa}</Text>}
              {item.submittedAnswer !== null && (
                <Text>{t('review.results.yourAnswer', { answer: item.submittedAnswer })}</Text>
              )}
              <Text style={styles.secondary}>{item.vietnameseMeaning}</Text>
              <Text style={styles.secondary}>{item.englishMeaning}</Text>
            </View>
          )}
        />
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    padding: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.white,
  },
  noticeText: { flex: 1 },
  word: { fontWeight: typography.fontWeight.semibold },
  description: { gap: spacing.xxs, marginTop: spacing.xxs },
  secondary: { color: colors.textSecondary },
});
