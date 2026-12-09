import type { Settings } from '@/features/settings/api/settingsApi';
import type { StatisticsOverview } from '@/features/home/api/statisticsApi';
import type { ReviewOptions } from '@/features/review/types';
import type { Vocabulary } from '@/features/vocabulary/types';

/** API payloads for screen tests, typed against the app's own contract types. */

export const SETTINGS: Settings = {
  language: 'en',
  reviewGroupSize: 20,
  updatedAt: '2026-12-01T08:00:00.000Z',
};

export const EMPTY_OVERVIEW: StatisticsOverview = {
  totalWords: 0,
  reviewedWords: 0,
  unreviewedWords: 0,
  mostMistaken: [],
  recentlyAdded: [],
};

const CREATED_AT = '2026-12-01T08:00:00.000Z';

export function makeVocabulary(overrides: Partial<Vocabulary> = {}): Vocabulary {
  return {
    id: '0193b1c2-0000-7000-8000-000000000001',
    word: 'apple',
    vietnameseMeaning: 'quả táo',
    englishMeaning: 'a round fruit',
    wordClass: 'noun',
    ipa: null,
    image: null,
    createdAt: CREATED_AT,
    updatedAt: CREATED_AT,
    reviewCount: 0,
    correctCount: 0,
    incorrectCount: 0,
    lastReviewedAt: null,
    ...overrides,
  };
}

export function makeReviewOptions(totalWords: number): ReviewOptions {
  return {
    groupSize: SETTINGS.reviewGroupSize,
    totalWords,
    eligible: { random: totalWords, mostMistaken: 0, newest: totalWords },
    groups: [],
  };
}
