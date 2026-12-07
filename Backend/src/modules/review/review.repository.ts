import type { PrismaClient } from '../../lib/prisma.js';
import { isUniqueViolationError } from '../../shared/errors/databaseErrors.js';
import type { VocabularyRecord } from '../vocabulary/vocabulary.repository.js';

import type { ScoredSubmission, ScoredWord } from './scoring.js';
import type { ReviewCandidate } from './selection.js';

export type SubmissionOutcome<T extends ScoredSubmission> =
  | { replayed: false; scored: T }
  /** The submissionId was already recorded: its stored result (unvalidated JSON). */
  | { replayed: true; storedResult: unknown };

export interface ReviewRepository {
  /** Every word, with only the columns selection needs. */
  listCandidates(): Promise<ReviewCandidate[]>;
  /** The given words (any order; missing ids are simply absent). */
  findByIds(ids: readonly string[]): Promise<VocabularyRecord[]>;
  /**
   * Records a submission exactly once. Inside one transaction it locks the answered words,
   * lets `score` decide the outcome from their current state, stores the result under
   * `submissionId`, and applies the counter changes. If that id already exists (earlier retry,
   * or a concurrent request that committed first), nothing is changed and the stored result is
   * returned instead.
   */
  recordSubmission<T extends ScoredSubmission>(input: {
    submissionId: string;
    vocabularyIds: readonly string[];
    now: Date;
    score: (words: ScoredWord[]) => T;
  }): Promise<SubmissionOutcome<T>>;
}

export function createReviewRepository(prisma: PrismaClient): ReviewRepository {
  async function findStoredResult(submissionId: string): Promise<unknown> {
    const stored = await prisma.reviewSubmission.findUnique({
      where: { id: submissionId },
      select: { result: true },
    });
    return stored?.result ?? null;
  }

  return {
    listCandidates() {
      return prisma.vocabulary.findMany({
        select: {
          id: true,
          createdAt: true,
          reviewCount: true,
          incorrectCount: true,
          lastReviewedAt: true,
        },
      });
    },

    findByIds(ids) {
      return prisma.vocabulary.findMany({ where: { id: { in: [...ids] } } });
    },

    async recordSubmission({ submissionId, vocabularyIds, now, score }) {
      // Cheap path for the common duplicate: a client retrying after a lost response.
      const existing = await findStoredResult(submissionId);
      if (existing !== null) return { replayed: true, storedResult: existing };

      try {
        const scored = await prisma.$transaction(async (tx) => {
          // FOR UPDATE: a word cannot be deleted or re-scored by another submission between
          // reading it and updating its counters. ORDER BY id takes the locks in one global
          // order, so two submissions over the same words wait for each other, never deadlock.
          const words = await tx.$queryRaw<ScoredWord[]>`
            SELECT id::text AS "id", word, vietnamese_meaning AS "vietnameseMeaning",
                   english_meaning AS "englishMeaning", word_class AS "wordClass", ipa,
                   image_key AS "imageKey"
            FROM vocabularies
            WHERE id = ANY(${[...vocabularyIds]}::uuid[])
            ORDER BY id
            FOR UPDATE`;
          const outcome = score(words);
          const { result } = outcome;

          // A concurrent request with the same id fails HERE with a unique violation (after
          // the first one commits), which rolls this whole transaction back.
          await tx.reviewSubmission.create({
            data: {
              id: submissionId,
              submittedAt: now,
              totalQuestions: result.totalQuestions,
              correctCount: result.correctCount,
              incorrectCount: result.incorrectCount,
              skippedCount: result.skippedCount,
              result,
            },
          });

          // Relative increments (never read-modify-write). Raw SQL so `updated_at` keeps
          // meaning "content last edited": reviewing a word is not editing it.
          const answeredIds = [...outcome.correctIds, ...outcome.incorrectIds];
          if (answeredIds.length > 0) {
            await tx.$executeRaw`
              UPDATE vocabularies SET
                review_count = review_count + 1,
                correct_count = correct_count
                  + CASE WHEN id = ANY(${outcome.correctIds}::uuid[]) THEN 1 ELSE 0 END,
                incorrect_count = incorrect_count
                  + CASE WHEN id = ANY(${outcome.correctIds}::uuid[]) THEN 0 ELSE 1 END,
                last_reviewed_at = ${now}
              WHERE id = ANY(${answeredIds}::uuid[])`;
          }
          return outcome;
        });
        return { replayed: false, scored };
      } catch (error) {
        if (!isUniqueViolationError(error)) throw error;
        const stored = await findStoredResult(submissionId);
        // Unique violation but no row: some other constraint fired; do not hide it.
        if (stored === null) throw error;
        return { replayed: true, storedResult: stored };
      }
    },
  };
}
