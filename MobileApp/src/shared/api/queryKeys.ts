import type { VocabularyListQuery } from '@/features/vocabulary/types';

/**
 * TanStack Query keys, in one place so a feature can invalidate another feature's data (e.g. a
 * review submission refreshes the Home statistics). Keys are arrays from general to specific, so
 * invalidating `QUERY_KEYS.vocabulary.all` also refreshes every list and detail.
 */
export const QUERY_KEYS = {
  /** GET /health, owned by BackendStatusGate; survives sign-out (see clearUserData). */
  health: ['health'],
  me: ['auth', 'me'],
  reviewOptions: ['review', 'options'],
  statisticsOverview: ['statistics', 'overview'],
  settings: ['settings'],
  vocabulary: {
    all: ['vocabularies'],
    lists: () => [...QUERY_KEYS.vocabulary.all, 'list'] as const,
    list: (query: VocabularyListQuery) => [...QUERY_KEYS.vocabulary.lists(), query] as const,
    detail: (id: string) => [...QUERY_KEYS.vocabulary.all, 'detail', id] as const,
  },
} as const;
