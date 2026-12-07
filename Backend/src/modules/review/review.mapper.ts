import { toWordClass, type WordClass } from '../../config/constants.js';
import { toImageUrl } from '../../shared/http/requestUrl.js';
import type { VocabularyRecord } from '../vocabulary/vocabulary.repository.js';

import type { ReviewResult, ReviewResultItem } from './scoring.js';
import { isNeverReviewed } from './selection.js';
import type { ReviewOptions } from './review.service.js';

/**
 * A question in a review session. There is deliberately NO `word` field: the English word stays
 * hidden until the session is submitted, by construction rather than by UI discipline.
 */
export interface ReviewQuestionDto {
  id: string;
  vietnameseMeaning: string;
  englishMeaning: string;
  /** A clue that does not give the word away. `ipa` is deliberately not sent (it would). */
  wordClass: WordClass | null;
  image: string | null;
  isNew: boolean;
}

export type ReviewResultItemDto = Omit<ReviewResultItem, 'imageKey'> & { image: string | null };
export type ReviewResultDto = Omit<ReviewResult, 'items'> & { items: ReviewResultItemDto[] };

export interface ReviewOptionsDto extends Omit<ReviewOptions, 'groups'> {
  groups: { index: number; size: number; from: string; to: string }[];
}

export function toReviewOptionsDto(options: ReviewOptions): ReviewOptionsDto {
  return {
    ...options,
    groups: options.groups.map((group) => ({
      ...group,
      from: group.from.toISOString(),
      to: group.to.toISOString(),
    })),
  };
}

export function toReviewQuestionDto(
  record: VocabularyRecord,
  imageBaseUrl: string,
): ReviewQuestionDto {
  return {
    id: record.id,
    vietnameseMeaning: record.vietnameseMeaning,
    englishMeaning: record.englishMeaning,
    wordClass: toWordClass(record.wordClass),
    image: toImageUrl(imageBaseUrl, record.imageKey),
    isNew: isNeverReviewed(record),
  };
}

/** The image URL is built per request, so a replayed result also works from another origin. */
export function toReviewResultDto(result: ReviewResult, imageBaseUrl: string): ReviewResultDto {
  return {
    ...result,
    items: result.items.map(({ imageKey, ...item }) => ({
      ...item,
      image: toImageUrl(imageBaseUrl, imageKey),
    })),
  };
}
