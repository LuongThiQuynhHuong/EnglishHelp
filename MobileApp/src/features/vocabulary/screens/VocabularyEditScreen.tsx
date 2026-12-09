import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { useSnackbar } from '@/providers/SnackbarProvider';
import { getErrorMessage } from '@/shared/api/errorMessages';
import { ErrorState } from '@/shared/components/ErrorState';
import { LoadingState } from '@/shared/components/LoadingState';
import { Screen } from '@/shared/components/Screen';

import { VocabularyForm } from '../components/VocabularyForm';
import { useSaveVocabulary } from '../hooks/useVocabularyMutations';
import { useVocabulary } from '../hooks/useVocabularyQueries';

/** Edit a word's text and image; goes back to the detail screen after saving. */
export function VocabularyEditScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const showSnackbar = useSnackbar();
  const query = useVocabulary(id);
  const save = useSaveVocabulary(id);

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
  return (
    <Screen>
      <Stack.Screen options={{ title: t('vocabulary.editTitle', { word: vocabulary.word }) }} />
      <VocabularyForm
        initialValues={{
          word: vocabulary.word,
          vietnameseMeaning: vocabulary.vietnameseMeaning,
          englishMeaning: vocabulary.englishMeaning,
          // Legacy rows have no word class; the form then requires one (Backend vocabulary.md).
          ...(vocabulary.wordClass !== null && { wordClass: vocabulary.wordClass }),
          ipa: vocabulary.ipa ?? '',
        }}
        currentImageUrl={vocabulary.image}
        submitLabel={t('common.save')}
        failureTitle={t('vocabulary.saveFailed')}
        onSubmit={async (values, image) => {
          const { word, imageError } = await save.mutateAsync({ values, image });
          if (imageError === undefined) {
            showSnackbar(t('vocabulary.notifications.updated', { word: word.word }));
            router.back();
          } else {
            // Stay here: the text is saved, the image can be tried again right away.
            showSnackbar(
              t('vocabulary.image.saveFailed', {
                word: word.word,
                reason: getErrorMessage(imageError),
              }),
              'error',
            );
          }
        }}
      />
    </Screen>
  );
}
