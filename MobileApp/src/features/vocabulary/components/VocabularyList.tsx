import { router } from 'expo-router';
import type { ReactElement } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { ActivityIndicator } from 'react-native-paper';
import { useTranslation } from 'react-i18next';

import { VOCABULARY_ROUTES } from '@/config/routes';
import { ErrorState } from '@/shared/components/ErrorState';
import { LoadingState } from '@/shared/components/LoadingState';
import { spacing } from '@/theme/tokens';

import type { useVocabularyList } from '../hooks/useVocabularyQueries';
import { VocabularyListItem } from './VocabularyListItem';

interface VocabularyListProps {
  query: ReturnType<typeof useVocabularyList>;
  /** Shown when the query succeeded with no rows. */
  empty: ReactElement;
  /** Shown above the rows (e.g. the result count). */
  header?: ReactElement;
  highlight?: string;
}

/**
 * Infinite-scroll list of words shared by the Vocabulary and Search screens: loading, error with
 * Retry, empty state, pull to refresh, and the next page when the end comes into view.
 */
export function VocabularyList({ query, empty, header, highlight }: VocabularyListProps) {
  const { t } = useTranslation();

  if (query.isError && query.data === undefined) {
    return (
      <ErrorState
        error={query.error}
        onRetry={() => void query.refetch()}
        retrying={query.isFetching}
      />
    );
  }
  if (query.isPending) return <LoadingState message={t('common.loading')} />;

  const items = query.data.pages.flatMap((page) => page.items);
  if (items.length === 0) return empty;

  return (
    <FlatList
      data={items}
      keyExtractor={(item) => item.id}
      renderItem={({ item }) => (
        <VocabularyListItem
          vocabulary={item}
          highlight={highlight}
          onPress={() => {
            router.push(VOCABULARY_ROUTES.detail(item.id));
          }}
        />
      )}
      ItemSeparatorComponent={Separator}
      ListHeaderComponent={header}
      ListFooterComponent={
        query.isFetchingNextPage ? (
          <ActivityIndicator accessibilityLabel={t('vocabulary.loadMore')} style={styles.footer} />
        ) : undefined
      }
      onEndReached={() => {
        if (query.hasNextPage && !query.isFetchingNextPage) void query.fetchNextPage();
      }}
      refreshControl={
        <RefreshControl
          refreshing={query.isRefetching && !query.isFetchingNextPage}
          onRefresh={() => void query.refetch()}
        />
      }
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    />
  );
}

function Separator() {
  return <View style={styles.separator} />;
}

const styles = StyleSheet.create({
  content: { paddingBottom: spacing.xxl },
  separator: { height: spacing.xs },
  footer: { padding: spacing.md },
});
