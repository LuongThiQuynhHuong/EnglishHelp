import { useMutation } from '@tanstack/react-query';

import { useInvalidateUserData } from '@/shared/hooks/useInvalidateUserData';

import { createVocabulary, deleteVocabulary, updateVocabulary } from '../api/vocabularyApi';
import { deleteVocabularyImage, uploadVocabularyImage } from '../api/vocabularyImageApi';
import type { ImageChange, Vocabulary, VocabularyFormValues } from '../types';

export interface SaveVocabularyInput {
  values: VocabularyFormValues;
  image: ImageChange;
}

export interface SaveVocabularyResult {
  word: Vocabulary;
  /** Set when the text was saved but the image step failed. */
  imageError?: unknown;
}

/**
 * Saves a word in two steps: the TEXT first (create or update), then the image change.
 *
 * Why after, not together: the image belongs to an existing word (no orphan files on the
 * backend), and the text stays plain JSON. If the image step fails the word is already saved, so
 * the result says exactly that instead of failing the whole save.
 * A failed text save rejects (the form shows the error); nothing was changed then.
 */
export function useSaveVocabulary(id?: string) {
  const invalidate = useInvalidateUserData();
  return useMutation({
    mutationFn: async ({ values, image }: SaveVocabularyInput): Promise<SaveVocabularyResult> => {
      const word =
        id === undefined ? await createVocabulary(values) : await updateVocabulary(id, values);
      try {
        if (image.type === 'set') return { word: await uploadVocabularyImage(word.id, image.file) };
        if (image.type === 'remove') return { word: await deleteVocabularyImage(word.id) };
        return { word };
      } catch (imageError) {
        return { word, imageError };
      }
    },
    onSettled: invalidate,
  });
}

export function useDeleteVocabulary() {
  const invalidate = useInvalidateUserData();
  return useMutation({
    mutationFn: (id: string) => deleteVocabulary(id),
    onSuccess: invalidate,
  });
}
