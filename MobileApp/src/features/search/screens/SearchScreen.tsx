import { useState } from 'react';
import { StyleSheet } from 'react-native';
import { Searchbar, Text } from 'react-native-paper';
import { useTranslation } from 'react-i18next';

import { SEARCH_DEBOUNCE_MS, SEARCH_QUERY_MAX_LENGTH } from '@/config/constants';
import { VocabularyList } from '@/features/vocabulary/components/VocabularyList';
import { useVocabularyList } from '@/features/vocabulary/hooks/useVocabularyQueries';
import { EmptyState } from '@/shared/components/EmptyState';
import { Screen } from '@/shared/components/Screen';
import { useDebouncedValue } from '@/shared/hooks/useDebouncedValue';
import { colors, spacing } from '@/theme/tokens';

/**
 * Search by English word, Vietnamese meaning, English meaning, IPA or word class (one input,
 * case-insensitive, done by the backend). Input is debounced so typing sends one request; results
 * are alphabetical and the matching text is highlighted.
 */
export function SearchScreen() {
  const { t } = useTranslation();
  const [input, setInput] = useState('');
  const term = useDebouncedValue(input.trim(), SEARCH_DEBOUNCE_MS);
  const query = useVocabularyList(
    { q: term, sortBy: 'word', sortOrder: 'asc' },
    { enabled: term !== '' },
  );
  const total = query.data?.pages[0]?.total ?? 0;

  return (
    <Screen variant="fixed">
      <Searchbar
        value={input}
        onChangeText={setInput}
        placeholder={t('search.placeholder')}
        accessibilityLabel={t('search.label')}
        searchAccessibilityLabel={t('search.searchIcon')}
        clearAccessibilityLabel={t('search.clear')}
        maxLength={SEARCH_QUERY_MAX_LENGTH}
        autoCapitalize="none"
        autoCorrect={false}
        style={styles.searchbar}
      />
      {term === '' ? (
        <EmptyState
          icon="magnify"
          title={t('search.prompt.title')}
          description={t('search.prompt.description')}
        />
      ) : (
        <VocabularyList
          query={query}
          highlight={term}
          header={
            <Text variant="labelLarge" style={styles.count} accessibilityLiveRegion="polite">
              {t('search.results', { count: total })}
            </Text>
          }
          empty={
            <EmptyState
              icon="magnify-close"
              title={t('search.noResults.title', { query: term })}
              description={t('search.noResults.description')}
            />
          }
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  searchbar: { marginBottom: spacing.sm },
  count: { color: colors.textSecondary, marginBottom: spacing.xs },
});
