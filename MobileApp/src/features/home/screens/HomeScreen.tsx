import { router } from 'expo-router';
import { RefreshControl, StyleSheet, View } from 'react-native';
import { Button, Card, List, Text } from 'react-native-paper';
import { useTranslation } from 'react-i18next';

import { QUICK_START_QUANTITY } from '@/config/constants';
import { ROUTES, VOCABULARY_ROUTES } from '@/config/routes';
import { toStartParams } from '@/features/review/startRequest';
import { EmptyState } from '@/shared/components/EmptyState';
import { ErrorState } from '@/shared/components/ErrorState';
import { LoadingState } from '@/shared/components/LoadingState';
import { Screen } from '@/shared/components/Screen';
import { StatTile } from '@/shared/components/StatTile';
import { formatDate } from '@/shared/utils/formatDate';
import { colors, spacing } from '@/theme/tokens';

import type { StatisticsOverview } from '../api/statisticsApi';
import { useStatisticsOverview } from '../hooks/useStatisticsOverview';

/** Home dashboard (MobileApp/AI/Features/home.md): totals, Quick Start, two short word lists. */
export function HomeScreen() {
  const { t } = useTranslation();
  const query = useStatisticsOverview();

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
    <Screen
      refreshControl={
        <RefreshControl refreshing={query.isRefetching} onRefresh={() => void query.refetch()} />
      }
    >
      {query.data.totalWords === 0 ? (
        <>
          <Card>
            <EmptyState
              title={t('vocabulary.empty.title')}
              description={t('vocabulary.empty.description')}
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
          </Card>
          <QuickStartCard totalWords={0} />
        </>
      ) : (
        <Dashboard overview={query.data} />
      )}
    </Screen>
  );
}

function Dashboard({ overview }: { overview: StatisticsOverview }) {
  const { t, i18n } = useTranslation();

  return (
    <>
      <View style={styles.tiles}>
        <StatTile
          label={t('home.totals.total')}
          value={String(overview.totalWords)}
          icon="book-open-variant"
        />
        <StatTile
          label={t('home.totals.reviewed')}
          value={String(overview.reviewedWords)}
          icon="check-circle-outline"
        />
        <StatTile
          label={t('home.totals.unreviewed')}
          value={String(overview.unreviewedWords)}
          icon="star-outline"
        />
      </View>
      <QuickStartCard totalWords={overview.totalWords} />
      <WordListCard
        title={t('home.mostMistaken.title')}
        emptyText={t('home.mostMistaken.empty')}
        items={overview.mostMistaken.map((item) => ({
          id: item.id,
          word: item.word,
          detail: t('home.mostMistaken.mistakes', { count: item.incorrectCount }),
        }))}
      />
      <WordListCard
        title={t('home.recentlyAdded.title')}
        emptyText={t('vocabulary.empty.title')}
        items={overview.recentlyAdded.map((item) => ({
          id: item.id,
          word: item.word,
          detail: formatDate(item.createdAt, i18n.language),
        }))}
      />
    </>
  );
}

/**
 * Starts a random session straight away: the session screen receives the request as route
 * params and starts it (features/review/startRequest.ts), skipping the setup screen.
 */
function QuickStartCard({ totalWords }: { totalWords: number }) {
  const { t } = useTranslation();
  const quantity = Math.min(QUICK_START_QUANTITY, totalWords);
  const disabled = quantity === 0;

  return (
    <Card>
      <Card.Title title={t('home.quickStart.title')} titleVariant="titleMedium" />
      <Card.Content style={styles.quickStart}>
        <Text style={styles.secondary}>
          {disabled
            ? t('home.quickStart.disabledHint')
            : t('home.quickStart.description', { count: quantity })}
        </Text>
        <Button
          mode="contained"
          icon="play-circle-outline"
          disabled={disabled}
          onPress={() => {
            router.push({
              pathname: ROUTES.reviewSession,
              params: toStartParams({ mode: 'random', quantity }),
            });
          }}
        >
          {t('home.quickStart.button')}
        </Button>
      </Card.Content>
    </Card>
  );
}

interface WordListItem {
  id: string;
  word: string;
  detail: string;
}

function WordListCard({
  title,
  emptyText,
  items,
}: {
  title: string;
  emptyText: string;
  items: WordListItem[];
}) {
  return (
    <Card>
      <Card.Title title={title} titleVariant="titleMedium" />
      {items.length === 0 ? (
        <Card.Content>
          <Text style={styles.secondary}>{emptyText}</Text>
        </Card.Content>
      ) : (
        items.map((item) => (
          <List.Item
            key={item.id}
            title={item.word}
            right={() => <Text style={[styles.secondary, styles.detail]}>{item.detail}</Text>}
            onPress={() => {
              router.push(VOCABULARY_ROUTES.detail(item.id));
            }}
          />
        ))
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  quickStart: { gap: spacing.sm },
  secondary: { color: colors.textSecondary },
  detail: { alignSelf: 'center' },
});
