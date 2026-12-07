import { z } from 'zod';

import {
  SEARCH_QUERY_MAX_LENGTH,
  VOCABULARY_LIMITS,
  VOCABULARY_SORT_FIELDS,
  WORD_CLASSES,
} from '../../config/constants.js';
import { paginationQueryShape } from '../../shared/http/pagination.js';

/**
 * Request schemas for /vocabularies (contract: Backend/AI/Features/vocabulary.md).
 * Text is trimmed BEFORE length checks, so "   " fails the "required" (min 1) rule.
 * Unknown keys are stripped (z.object default), so clients can never set review counters here.
 */
const word = z.string().trim().min(1).max(VOCABULARY_LIMITS.wordMax);
const vietnameseMeaning = z.string().trim().min(1).max(VOCABULARY_LIMITS.vietnameseMeaningMax);
const englishMeaning = z.string().trim().min(1).max(VOCABULARY_LIMITS.englishMeaningMax);

/** The text fields and their rules, shared with backup import (same rules everywhere). */
export const vocabularyTextFields = { word, vietnameseMeaning, englishMeaning };

/** Word class is required on create/update: a fixed list, never free text. */
export const wordClass = z.enum(WORD_CLASSES);

/**
 * IPA is optional. A blank value means "none" and is stored as null, so PATCH `{ "ipa": "" }`
 * (or null) clears it.
 */
export const ipa = z
  .string()
  .trim()
  .max(VOCABULARY_LIMITS.ipaMax)
  .nullish()
  .transform((value) => (value === undefined || value === null || value === '' ? null : value));

export const vocabularyIdParamsSchema = z.object({ id: z.uuid() });

export const createVocabularyBodySchema = z.object({ ...vocabularyTextFields, wordClass, ipa });

export const updateVocabularyBodySchema = z
  .object({
    ...vocabularyTextFields,
    wordClass,
    // Unlike create, an absent `ipa` must stay absent (not become null) or PATCH would clear it.
    ipa: z
      .string()
      .trim()
      .max(VOCABULARY_LIMITS.ipaMax)
      .nullable()
      .transform((value) => (value === '' ? null : value)),
  })
  .partial()
  // `partial()` omits absent keys from the output (JSON cannot carry `undefined`).
  .refine((value) => Object.keys(value).length > 0, {
    error: 'Provide at least one of: word, vietnameseMeaning, englishMeaning, wordClass, ipa',
  });

export const listVocabularyQuerySchema = z.object({
  // Whitespace-only search means "no search".
  q: z
    .string()
    .trim()
    .max(SEARCH_QUERY_MAX_LENGTH)
    .optional()
    .transform((value) => (value === '' ? undefined : value)),
  ...paginationQueryShape,
  sortBy: z.enum(VOCABULARY_SORT_FIELDS).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

export type CreateVocabularyInput = z.output<typeof createVocabularyBodySchema>;
export type UpdateVocabularyInput = z.output<typeof updateVocabularyBodySchema>;
export type ListVocabularyQuery = z.output<typeof listVocabularyQuerySchema>;
