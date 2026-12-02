import { useInvalidate, useNotification } from '@refinedev/core';
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';

import { VOCABULARY_RESOURCE, VOCABULARY_ROUTES } from '@/config/constants.ts';
import { getErrorMessage } from '@/shared/api/errorMessages.ts';

import { deleteVocabularyImage, uploadVocabularyImage } from '../api/vocabularyImageApi.ts';
import type { ImageChange, Vocabulary } from '../types.ts';

/**
 * Runs after the word's TEXT was saved (Refine create/update succeeded):
 *   1. apply the image change (upload or remove),
 *   2. refresh cached word data (the image URL changed),
 *   3. open the word's detail page.
 *
 * Why after, not together: the image belongs to an existing word (no orphan files on the
 * backend), and text stays plain JSON. If the image step fails the word is already saved, so
 * the user is told exactly that and taken to the edit page to try the image again.
 */
export function useFinishVocabularySave() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const invalidate = useInvalidate();
  const { open } = useNotification();

  return useCallback(
    async (word: Vocabulary, change: ImageChange) => {
      try {
        if (change.type === 'set') await uploadVocabularyImage(word.id, change.file);
        if (change.type === 'remove') await deleteVocabularyImage(word.id);
        if (change.type !== 'keep') {
          await invalidate({
            resource: VOCABULARY_RESOURCE,
            invalidates: ['detail', 'list'],
            id: word.id,
          });
        }
        void navigate(VOCABULARY_ROUTES.show(word.id));
      } catch (error) {
        open?.({
          type: 'error',
          message: t('vocabulary.image.saveFailed', {
            word: word.word,
            reason: getErrorMessage(error),
          }),
        });
        void navigate(VOCABULARY_ROUTES.edit(word.id));
      }
    },
    [invalidate, navigate, open, t],
  );
}
