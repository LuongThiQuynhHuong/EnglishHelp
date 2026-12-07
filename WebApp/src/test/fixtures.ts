import type { Vocabulary } from '@/features/vocabulary/types.ts';

/** Builds a vocabulary as the API returns it; override any field per test. */
export function vocabularyFixture(overrides: Partial<Vocabulary> = {}): Vocabulary {
  return {
    id: '0193b1c2-0000-7000-8000-000000000001',
    word: 'apple',
    vietnameseMeaning: 'quả táo',
    englishMeaning: 'a round fruit',
    wordClass: 'noun',
    ipa: '/ˈæp.əl/',
    image: null,
    createdAt: '2026-11-20T08:00:00.000Z',
    updatedAt: '2026-11-20T08:00:00.000Z',
    reviewCount: 0,
    correctCount: 0,
    incorrectCount: 0,
    lastReviewedAt: null,
    ...overrides,
  };
}
