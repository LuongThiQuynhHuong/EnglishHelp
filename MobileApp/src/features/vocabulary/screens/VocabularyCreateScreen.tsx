import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { VOCABULARY_ROUTES } from '@/config/routes';
import { useSnackbar } from '@/providers/SnackbarProvider';
import { getErrorMessage } from '@/shared/api/errorMessages';
import { Screen } from '@/shared/components/Screen';

import { VocabularyForm } from '../components/VocabularyForm';
import { useSaveVocabulary } from '../hooks/useVocabularyMutations';

/**
 * Add a word. After saving it opens the new word's detail (replacing this screen, so Back returns
 * to where the user came from). If only the image failed, the word is saved and the edit screen
 * opens with the reason, so the image can be tried again.
 */
export function VocabularyCreateScreen() {
  const { t } = useTranslation();
  const showSnackbar = useSnackbar();
  const save = useSaveVocabulary();

  return (
    <Screen>
      <VocabularyForm
        submitLabel={t('common.save')}
        failureTitle={t('vocabulary.saveFailed')}
        onSubmit={async (values, image) => {
          const { word, imageError } = await save.mutateAsync({ values, image });
          if (imageError === undefined) {
            showSnackbar(t('vocabulary.notifications.created', { word: word.word }));
            router.replace(VOCABULARY_ROUTES.detail(word.id));
          } else {
            showSnackbar(
              t('vocabulary.image.saveFailed', {
                word: word.word,
                reason: getErrorMessage(imageError),
              }),
              'error',
            );
            router.replace(VOCABULARY_ROUTES.edit(word.id));
          }
        }}
      />
    </Screen>
  );
}
