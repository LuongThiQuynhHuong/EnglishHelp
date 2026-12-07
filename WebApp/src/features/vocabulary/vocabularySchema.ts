import { z } from 'zod';

import { VOCABULARY_LIMITS, WORD_CLASSES } from '@/config/constants.ts';

/**
 * Client-side mirror of the backend create/update rules (text fields and word class
 * required, IPA optional; trimmed and length-limited). It only gives instant feedback; the
 * backend re-validates.
 */
export const vocabularyFormSchema = z.object({
  word: z.string().trim().min(1).max(VOCABULARY_LIMITS.wordMax),
  vietnameseMeaning: z.string().trim().min(1).max(VOCABULARY_LIMITS.vietnameseMeaningMax),
  englishMeaning: z.string().trim().min(1).max(VOCABULARY_LIMITS.englishMeaningMax),
  // The string step makes an unselected Select (undefined/null) report `invalid_type`, which
  // translates to "required"; a bare enum would report `invalid_value` ("not valid").
  wordClass: z.string().pipe(z.enum(WORD_CLASSES)),
  // nullish: the edit form is pre-filled with the API's `null` for a word without IPA.
  ipa: z.string().trim().max(VOCABULARY_LIMITS.ipaMax).nullish(),
});
