import type { SortOrder, VocabularySortField } from '@/config/constants';

/**
 * Sort choices offered in the vocabulary list, in menu order. Each is a field + order the API
 * accepts (`sortBy`, `sortOrder`) and its translation key (also its unique id).
 */
export const VOCABULARY_SORT_OPTIONS = [
  { field: 'createdAt', order: 'desc', labelKey: 'vocabulary.sort.createdAt_desc' },
  { field: 'createdAt', order: 'asc', labelKey: 'vocabulary.sort.createdAt_asc' },
  { field: 'word', order: 'asc', labelKey: 'vocabulary.sort.word_asc' },
  { field: 'word', order: 'desc', labelKey: 'vocabulary.sort.word_desc' },
  { field: 'incorrectCount', order: 'desc', labelKey: 'vocabulary.sort.incorrectCount_desc' },
  { field: 'lastReviewedAt', order: 'desc', labelKey: 'vocabulary.sort.lastReviewedAt_desc' },
] as const satisfies readonly { field: VocabularySortField; order: SortOrder; labelKey: string }[];

export type VocabularySortOption = (typeof VOCABULARY_SORT_OPTIONS)[number];
