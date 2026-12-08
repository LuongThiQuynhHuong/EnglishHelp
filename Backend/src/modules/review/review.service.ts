import type { ReviewQuantityMode } from '../../config/constants.js';
import type { Logger } from '../../lib/logger.js';
import { AppError } from '../../shared/errors/AppError.js';
import type { VocabularyRecord } from '../vocabulary/vocabulary.repository.js';
import type { SettingsRepository } from '../settings/settings.repository.js';

import type { ReviewRepository } from './review.repository.js';
import {
  storedReviewResultSchema,
  type SelectionBody,
  type SubmissionBody,
} from './review.schemas.js';
import { scoreSubmission, type ReviewResult } from './scoring.js';
import {
  buildGroups,
  countEligible,
  selectWords,
  type RandomSource,
  type ReviewGroup,
} from './selection.js';

export interface ReviewOptions {
  groupSize: number;
  totalWords: number;
  eligible: Record<ReviewQuantityMode, number>;
  groups: ReviewGroupSummary[];
}

/** A group without its word ids (ids would let a client infer which words are in it). */
export interface ReviewGroupSummary extends Omit<ReviewGroup, 'ids'> {
  size: number;
}

export interface ReviewSelection {
  mode: SelectionBody['mode'];
  /** Selected words in session order. The HTTP layer hides `word`. */
  items: VocabularyRecord[];
}

export interface ReviewSubmissionResult {
  /** true when this submissionId was already recorded and its stored result is returned. */
  replayed: boolean;
  result: ReviewResult;
}

/** Every operation acts on the given user's words and settings only (first parameter). */
export interface ReviewService {
  getOptions(userId: string): Promise<ReviewOptions>;
  select(userId: string, request: SelectionBody): Promise<ReviewSelection>;
  submit(userId: string, submission: SubmissionBody): Promise<ReviewSubmissionResult>;
}

interface ReviewServiceDeps {
  repository: ReviewRepository;
  settings: Pick<SettingsRepository, 'get'>;
  /** Injected clock and RNG keep the service deterministic in tests. */
  now: () => Date;
  random: RandomSource;
  logger: Pick<Logger, 'error'>;
}

/**
 * Review orchestration: loads data, delegates every decision to the pure modules
 * (selection.ts, scoring.ts), and lets the repository persist a submission exactly once.
 */
export function createReviewService({
  repository,
  settings,
  now,
  random,
  logger,
}: ReviewServiceDeps): ReviewService {
  return {
    async getOptions(userId) {
      const [{ reviewGroupSize }, candidates] = await Promise.all([
        settings.get(userId),
        repository.listCandidates(userId),
      ]);
      return {
        groupSize: reviewGroupSize,
        totalWords: candidates.length,
        eligible: countEligible(candidates),
        groups: buildGroups(candidates, reviewGroupSize).map(({ index, ids, from, to }) => ({
          index,
          size: ids.length,
          from,
          to,
        })),
      };
    },

    async select(userId, request) {
      const [{ reviewGroupSize }, candidates] = await Promise.all([
        settings.get(userId),
        repository.listCandidates(userId),
      ]);
      const selection = selectWords(candidates, request, { groupSize: reviewGroupSize, random });
      if (!selection.ok) {
        const { code, details } = selection.error;
        throw new AppError(code, `Selection rejected: ${code}`, details);
      }

      // A word deleted between the two queries is simply left out of the session.
      const records = new Map(
        (await repository.findByIds(userId, selection.ids)).map((record) => [record.id, record]),
      );
      const items = selection.ids.flatMap((id) => records.get(id) ?? []);
      return { mode: request.mode, items };
    },

    async submit(userId, { submissionId, answers }) {
      const submittedAt = now();
      const outcome = await repository.recordSubmission({
        userId,
        submissionId,
        vocabularyIds: answers.map((answer) => answer.vocabularyId),
        now: submittedAt,
        score: (words) => scoreSubmission({ submissionId, answers, words, now: submittedAt }),
      });
      if (!outcome.replayed) return { replayed: false, result: outcome.scored.result };

      const parsed = storedReviewResultSchema.safeParse(outcome.storedResult);
      if (!parsed.success) {
        logger.error(
          { submissionId, issues: parsed.error.issues },
          'Stored review result is corrupt',
        );
        throw new AppError('INTERNAL_ERROR', 'Stored review result is unreadable');
      }
      return { replayed: true, result: parsed.data };
    },
  };
}
