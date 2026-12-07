import { z } from 'zod';

import {
  REVIEW_MAX_QUESTIONS,
  REVIEW_QUANTITY_MODES,
  VOCABULARY_LIMITS,
  WORD_CLASSES,
} from '../../config/constants.js';

/**
 * Request schemas for /review (contract: Backend/AI/Features/review.md), plus the schema of the
 * result stored in ReviewSubmission.result. That JSON is read back for replays, so it is
 * validated like any other untrusted input instead of being cast.
 */

// Lower-cased so "ABC…" and "abc…" are the same id for duplicate checks and map lookups
// (PostgreSQL returns uuids in lower case).
const uuid = z.uuid().transform((value) => value.toLowerCase());

export const selectionBodySchema = z.discriminatedUnion('mode', [
  z.object({ mode: z.literal('group'), groupIndex: z.int().min(1) }),
  z.object({
    mode: z.enum(REVIEW_QUANTITY_MODES),
    quantity: z.int().min(1).max(REVIEW_MAX_QUESTIONS),
  }),
]);

const answerSchema = z.object({
  vocabularyId: uuid,
  // Same limit as a word: a longer answer cannot be correct.
  answer: z.string().max(VOCABULARY_LIMITS.wordMax).nullable(),
});

export const submissionBodySchema = z.object({
  submissionId: uuid,
  answers: z
    .array(answerSchema)
    .min(1)
    .max(REVIEW_MAX_QUESTIONS)
    .superRefine((answers, context) => {
      const seen = new Set<string>();
      answers.forEach(({ vocabularyId }, index) => {
        if (seen.has(vocabularyId)) {
          context.addIssue({
            code: 'custom',
            path: [index, 'vocabularyId'],
            message: 'Each vocabularyId may appear only once',
          });
        }
        seen.add(vocabularyId);
      });
    }),
});

export const storedReviewResultSchema = z.object({
  submissionId: z.string(),
  submittedAt: z.string(),
  totalQuestions: z.number(),
  correctCount: z.number(),
  incorrectCount: z.number(),
  skippedCount: z.number(),
  percentage: z.number(),
  items: z.array(
    z.object({
      vocabularyId: z.string(),
      word: z.string(),
      vietnameseMeaning: z.string(),
      englishMeaning: z.string(),
      // Results stored before these fields existed lack them: replay them as null.
      wordClass: z
        .enum(WORD_CLASSES)
        .nullish()
        .transform((value) => value ?? null),
      ipa: z
        .string()
        .nullish()
        .transform((value) => value ?? null),
      imageKey: z.string().nullable(),
      submittedAnswer: z.string().nullable(),
      status: z.enum(['correct', 'incorrect', 'skipped']),
    }),
  ),
  removedVocabularyIds: z.array(z.string()),
});

export type SelectionBody = z.output<typeof selectionBodySchema>;
export type SubmissionBody = z.output<typeof submissionBodySchema>;
