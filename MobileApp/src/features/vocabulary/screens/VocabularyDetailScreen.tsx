import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Card, Text } from 'react-native-paper';
import { useTranslation } from 'react-i18next';

import { VOCABULARY_ROUTES } from '@/config/routes';
import { DictionaryLinkButtons } from '@/features/dictionary/DictionaryLinkButtons';
import { useSnackbar } from '@/providers/SnackbarProvider';
import { getErrorMessage } from '@/shared/api/errorMessages';
import { ConfirmDialog } from '@/shared/components/ConfirmDialog';
import { ErrorState } from '@/shared/components/ErrorState';
import { LoadingState } from '@/shared/components/LoadingState';
import { NewBadge } from '@/shared/components/NewBadge';
import { Screen } from '@/shared/components/Screen';
import { VocabularyImage } from '@/shared/components/VocabularyImage';
import { WordClassTag } from '@/shared/components/WordClassTag';
import { formatDate, formatDateTime } from '@/shared/utils/formatDate';
import { isNewWord } from '@/shared/utils/isNewWord';
import { colors, dimensions, spacing } from '@/theme/tokens';

import { useDeleteVocabulary } from '../hooks/useVocabularyMutations';
import { useVocabulary } from '../hooks/useVocabularyQueries';

/** Word detail: image, all fields, review statistics, dictionary links; Edit and Delete. */
export function VocabularyDetailScreen() {
  const { t, i18n } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const showSnackbar = useSnackbar();
  const query = useVocabulary(id);
  const deletion = useDeleteVocabulary();
  const [confirmingDelete, setConfirmingDelete] = useState(false);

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

  const vocabulary = query.data;

  const handleDelete = () => {
    deletion.mutate(vocabulary.id, {
      onSuccess: () => {
        setConfirmingDelete(false);
        showSnackbar(t('vocabulary.notifications.deleted', { word: vocabulary.word }));
        router.back();
      },
      onError: (error) => {
        setConfirmingDelete(false);
        showSnackbar(`${t('vocabulary.deleteFailed')}: ${getErrorMessage(error)}`, 'error');
      },
    });
  };

  return (
    <Screen>
      <Stack.Screen options={{ title: vocabulary.word }} />
      <View style={styles.actions}>
        <Button
          mode="contained-tonal"
          icon="pencil-outline"
          onPress={() => {
            router.push(VOCABULARY_ROUTES.edit(vocabulary.id));
          }}
        >
          {t('common.edit')}
        </Button>
        <Button
          mode="outlined"
          icon="delete-outline"
          textColor={colors.error}
          onPress={() => {
            setConfirmingDelete(true);
          }}
        >
          {t('common.delete')}
        </Button>
      </View>

      <Card>
        <Card.Content style={styles.content}>
          {vocabulary.image !== null && (
            <VocabularyImage
              uri={vocabulary.image}
              alt={t('vocabulary.image.alt', { word: vocabulary.word })}
              style={styles.image}
            />
          )}
          <Text variant="headlineSmall">{vocabulary.word}</Text>
          {vocabulary.wordClass !== null && <WordClassTag wordClass={vocabulary.wordClass} />}
          {vocabulary.ipa !== null && (
            <Field label={t('vocabulary.fields.ipa')}>{vocabulary.ipa}</Field>
          )}
          <Field label={t('vocabulary.fields.vietnameseMeaning')}>
            {vocabulary.vietnameseMeaning}
          </Field>
          <Field label={t('vocabulary.fields.englishMeaning')}>{vocabulary.englishMeaning}</Field>
          <Field label={t('vocabulary.fields.createdAt')}>
            {formatDate(vocabulary.createdAt, i18n.language)}
          </Field>
        </Card.Content>
      </Card>

      <Card>
        <Card.Title
          title={t('vocabulary.statistics')}
          right={() => (isNewWord(vocabulary) ? <NewBadge /> : null)}
          rightStyle={styles.badge}
        />
        <Card.Content style={styles.statistics}>
          <Field label={t('vocabulary.fields.reviewCount')}>{String(vocabulary.reviewCount)}</Field>
          <Field label={t('vocabulary.fields.correctCount')}>
            {String(vocabulary.correctCount)}
          </Field>
          <Field label={t('vocabulary.fields.incorrectCount')}>
            {String(vocabulary.incorrectCount)}
          </Field>
          <Field label={t('vocabulary.fields.lastReviewedAt')}>
            {vocabulary.lastReviewedAt === null
              ? t('vocabulary.neverReviewed')
              : formatDateTime(vocabulary.lastReviewedAt, i18n.language)}
          </Field>
        </Card.Content>
      </Card>

      <Card>
        <Card.Title title={t('dictionary.title')} />
        <Card.Content>
          <DictionaryLinkButtons word={vocabulary.word} />
        </Card.Content>
      </Card>

      <ConfirmDialog
        visible={confirmingDelete}
        title={t('vocabulary.deleteConfirm.title', { word: vocabulary.word })}
        description={t('vocabulary.deleteConfirm.description')}
        confirmLabel={t('common.delete')}
        destructive
        loading={deletion.isPending}
        onConfirm={handleDelete}
        onDismiss={() => {
          setConfirmingDelete(false);
        }}
      />
    </Screen>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={styles.field}>
      <Text variant="labelMedium" style={styles.label}>
        {label}
      </Text>
      <Text variant="bodyLarge" selectable>
        {children}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', gap: spacing.xs, justifyContent: 'flex-end' },
  content: { gap: spacing.sm },
  image: { height: dimensions.imageDetailHeight },
  statistics: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  field: { gap: spacing.xxs, minWidth: dimensions.statMinWidth },
  label: { color: colors.textSecondary },
  badge: { paddingRight: spacing.md },
});
