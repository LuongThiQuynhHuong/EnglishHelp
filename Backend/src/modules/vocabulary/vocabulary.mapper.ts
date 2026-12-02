import { toImageUrl } from '../../shared/http/requestUrl.js';

import type { VocabularyRecord } from './vocabulary.repository.js';

/** The API representation of a vocabulary (Backend/AI/Features/vocabulary.md). */
export interface VocabularyDto {
  id: string;
  word: string;
  vietnameseMeaning: string;
  englishMeaning: string;
  /** Absolute URL of the image, or null. The storage key itself stays internal. */
  image: string | null;
  createdAt: string;
  updatedAt: string;
  reviewCount: number;
  correctCount: number;
  incorrectCount: number;
  lastReviewedAt: string | null;
}

export function toVocabularyDto(record: VocabularyRecord, imageBaseUrl: string): VocabularyDto {
  return {
    id: record.id,
    word: record.word,
    vietnameseMeaning: record.vietnameseMeaning,
    englishMeaning: record.englishMeaning,
    image: toImageUrl(imageBaseUrl, record.imageKey),
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
    reviewCount: record.reviewCount,
    correctCount: record.correctCount,
    incorrectCount: record.incorrectCount,
    lastReviewedAt: record.lastReviewedAt?.toISOString() ?? null,
  };
}
