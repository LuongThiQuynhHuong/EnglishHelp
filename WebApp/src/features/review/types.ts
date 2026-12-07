import type { WordClass } from '@/config/constants.ts';

/**
 * Review API shapes (contract: Backend/AI/Features/review.md). Dates are ISO strings.
 * A question deliberately has no `word`: the API never sends it before submission.
 */

export const REVIEW_MODES = ['group', 'random', 'mostMistaken', 'newest'] as const;
export type ReviewMode = (typeof REVIEW_MODES)[number];
export type ReviewQuantityMode = Exclude<ReviewMode, 'group'>;

export type SelectionRequest =
  { mode: 'group'; groupIndex: number } | { mode: ReviewQuantityMode; quantity: number };

export interface ReviewGroup {
  index: number;
  size: number;
  from: string;
  to: string;
}

export interface ReviewOptions {
  groupSize: number;
  totalWords: number;
  eligible: Record<ReviewQuantityMode, number>;
  groups: ReviewGroup[];
}

export interface ReviewQuestion {
  id: string;
  vietnameseMeaning: string;
  englishMeaning: string;
  /** A clue that narrows the answer. IPA is never sent: it would give the word away. */
  wordClass: WordClass | null;
  image: string | null;
  isNew: boolean;
}

export interface ReviewSelection {
  mode: ReviewMode;
  items: ReviewQuestion[];
}

export interface SubmittedAnswer {
  vocabularyId: string;
  /** null = skipped / unanswered. */
  answer: string | null;
}

export type ReviewItemStatus = 'correct' | 'incorrect' | 'skipped';

export interface ReviewResultItem {
  vocabularyId: string;
  word: string;
  vietnameseMeaning: string;
  englishMeaning: string;
  wordClass: WordClass | null;
  ipa: string | null;
  image: string | null;
  submittedAnswer: string | null;
  status: ReviewItemStatus;
}

export interface ReviewResult {
  submissionId: string;
  submittedAt: string;
  totalQuestions: number;
  correctCount: number;
  incorrectCount: number;
  skippedCount: number;
  /** 0–100, one decimal. */
  percentage: number;
  items: ReviewResultItem[];
  /** Words deleted during the session: not scored. */
  removedVocabularyIds: string[];
}
