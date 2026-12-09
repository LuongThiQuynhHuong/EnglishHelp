import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, FAB, Menu } from 'react-native-paper';
import { useTranslation } from 'react-i18next';

import { ROUTES } from '@/config/routes';
import { EmptyState } from '@/shared/components/EmptyState';
import { Screen } from '@/shared/components/Screen';
import { spacing } from '@/theme/tokens';

import { VocabularyList } from '../components/VocabularyList';
import { useVocabularyList } from '../hooks/useVocabularyQueries';
import { VOCABULARY_SORT_OPTIONS, type VocabularySortOption } from '../sortOptions';

const [DEFAULT_SORT] = VOCABULARY_SORT_OPTIONS;

/**
 * Browse all words, newest first by default: server-side sorting, pages loaded while scrolling.
 * Searching lives on the Search tab.
 */
export function VocabularyListScreen() {
  const { t } = useTranslation();
  const [sort, setSort] = useState<VocabularySortOption>(DEFAULT_SORT);
  const [menuOpen, setMenuOpen] = useState(false);
  const query = useVocabularyList({ sortBy: sort.field, sortOrder: sort.order });
  const addWord = () => {
    router.push(ROUTES.vocabularyCreate);
  };

  return (
    <Screen variant="fixed">
      <View style={styles.toolbar}>
        <Menu
          visible={menuOpen}
          onDismiss={() => {
            setMenuOpen(false);
          }}
          anchor={
            <Button
              icon="sort"
              onPress={() => {
                setMenuOpen(true);
              }}
              accessibilityLabel={`${t('vocabulary.sort.label')}: ${t(sort.labelKey)}`}
            >
              {t(sort.labelKey)}
            </Button>
          }
        >
          {VOCABULARY_SORT_OPTIONS.map((option) => (
            <Menu.Item
              key={option.labelKey}
              title={t(option.labelKey)}
              leadingIcon={option.labelKey === sort.labelKey ? 'check' : undefined}
              onPress={() => {
                setSort(option);
                setMenuOpen(false);
              }}
            />
          ))}
        </Menu>
      </View>
      <VocabularyList
        query={query}
        empty={
          <EmptyState
            title={t('vocabulary.empty.title')}
            description={t('vocabulary.empty.description')}
            action={
              <Button mode="contained" onPress={addWord}>
                {t('vocabulary.empty.action')}
              </Button>
            }
          />
        }
      />
      <FAB icon="plus" label={t('vocabulary.addWord')} style={styles.fab} onPress={addWord} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  toolbar: { flexDirection: 'row', justifyContent: 'flex-end', marginBottom: spacing.xs },
  fab: { position: 'absolute', right: spacing.md, bottom: spacing.md },
});
