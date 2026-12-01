import { z } from 'zod';

import { VOCABULARY_LIMITS } from '@/config/constants.ts';

/**
 * Client-side mirror of the backend create/update rules (all fields required, trimmed,
 * length-limited). It only gives instant feedback; the backend re-validates.
 */
export const vocabularyFormSchema = z.object({
  word: z.string().trim().min(1).max(VOCABULARY_LIMITS.wordMax),
  vietnameseMeaning: z.string().trim().min(1).max(VOCABULARY_LIMITS.vietnameseMeaningMax),
  englishMeaning: z.string().trim().min(1).max(VOCABULARY_LIMITS.englishMeaningMax),
});
