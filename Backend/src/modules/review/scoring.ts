import { toWordClass, type WordClass } from '../../config/constants.js';

import { isCorrectAnswer, isSkippedAnswer } from './answerNormalization.js';

/**
 * Review scoring (Backend/AI/Features/review.md → Scoring). Pure: given the submitted answers
 * and the words that still exist, it decides each item's status, the totals, and which words
 * get which counter change. The repository applies the changes; nothing here touches the DB.
 */

export interface SubmittedAnswer {
  vocabularyId: string;
  answer: string | null;
}

/** The fields of a word that scoring and the result need. */
export interface ScoredWord {
  id: string;
  word: string;
  vietnameseMeaning: string;
  englishMeaning: string;
  wordClass: string | null;
  ipa: string | null;
  imageKey: string | null;
}

export type ReviewItemStatus = 'correct' | 'incorrect' | 'skipped';

// `type` (not `interface`) so these are assignable to Prisma's JSON input type: the result is
// stored as-is in ReviewSubmission.result and replayed for duplicate submissions.
// eslint-disable-next-line @typescript-eslint/consistent-type-definitions -- Prisma JSON input requires an index signature, which interfaces lack
export type ReviewResultItem = {
  vocabularyId: string;
  word: string;
  vietnameseMeaning: string;
  englishMeaning: string;
  /** Safe to reveal here: the result is only built after the answers are submitted. */
  wordClass: WordClass | null;
  ipa: string | null;
  /** Storage key; the HTTP layer turns it into a URL for the request's origin. */
  imageKey: string | null;
  /** Trimmed answer, or null when skipped. */
  submittedAnswer: string | null;
  status: ReviewItemStatus;
};

// eslint-disable-next-line @typescript-eslint/consistent-type-definitions -- Prisma JSON input requires an index signature, which interfaces lack
export type ReviewResult = {
  submissionId: string;
  submittedAt: string;
  totalQuestions: number;
  correctCount: number;
  incorrectCount: number;
  skippedCount: number;
  percentage: number;
  items: ReviewResultItem[];
  removedVocabularyIds: string[];
};

export interface ScoredSubmission {
  result: ReviewResult;
  /** Words answered correctly: reviewCount +1, correctCount +1, lastReviewedAt = now. */
  correctIds: string[];
  /** Words answered incorrectly: reviewCount +1, incorrectCount +1, lastReviewedAt = now. */
  incorrectIds: string[];
}

/**
 * Scores one submission. Items keep the submitted (session) order. Answers for words that no
 * longer exist are left out of every total and listed in `removedVocabularyIds`. Skipped items
 * count in `totalQuestions` but change no statistics.
 */
export function scoreSubmission(input: {
  submissionId: string;
  answers: readonly SubmittedAnswer[];
  words: readonly ScoredWord[];
  now: Date;
}): ScoredSubmission {
  const wordsById = new Map(input.words.map((word) => [word.id, word]));
  const items: ReviewResultItem[] = [];
  const removedVocabularyIds: string[] = [];
  const correctIds: string[] = [];
  const incorrectIds: string[] = [];

  for (const { vocabularyId, answer } of input.answers) {
    const word = wordsById.get(vocabularyId);
    if (word === undefined) {
      removedVocabularyIds.push(vocabularyId);
      continue;
    }
    const status = scoreAnswer(answer, word.word);
    if (status === 'correct') correctIds.push(word.id);
    if (status === 'incorrect') incorrectIds.push(word.id);
    items.push({
      vocabularyId: word.id,
      word: word.word,
      vietnameseMeaning: word.vietnameseMeaning,
      englishMeaning: word.englishMeaning,
      wordClass: toWordClass(word.wordClass),
      ipa: word.ipa,
      imageKey: word.imageKey,
      submittedAnswer: status === 'skipped' || answer === null ? null : answer.trim(),
      status,
    });
  }

  const totalQuestions = items.length;
  return {
    result: {
      submissionId: input.submissionId,
      submittedAt: input.now.toISOString(),
      totalQuestions,
      correctCount: correctIds.length,
      incorrectCount: incorrectIds.length,
      skippedCount: totalQuestions - correctIds.length - incorrectIds.length,
      percentage: calculatePercentage(correctIds.length, totalQuestions),
      items,
      removedVocabularyIds,
    },
    correctIds,
    incorrectIds,
  };
}

export function scoreAnswer(answer: string | null, word: string): ReviewItemStatus {
  if (isSkippedAnswer(answer)) return 'skipped';
  return isCorrectAnswer(answer, word) ? 'correct' : 'incorrect';
}

/** correct ÷ total × 100, rounded to one decimal; 0 when there are no questions. */
export function calculatePercentage(correct: number, total: number): number {
  if (total === 0) return 0;
  return Math.round((correct / total) * 1000) / 10;
}
