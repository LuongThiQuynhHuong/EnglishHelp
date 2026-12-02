/**
 * TanStack Query keys for non-CRUD server state, in one place so a feature can invalidate
 * another feature's data (e.g. a review submission refreshes the Home statistics).
 * Vocabulary CRUD queries are keyed by Refine and invalidated with `useInvalidate`.
 */
export const QUERY_KEYS = {
  reviewOptions: ['review', 'options'],
  statisticsOverview: ['statistics', 'overview'],
  settings: ['settings'],
} as const;
