/**
 * TanStack Query keys for non-CRUD server state, in one place so a feature can invalidate
 * another feature's data (e.g. a review submission refreshes the Home statistics).
 * Vocabulary CRUD queries are keyed by Refine and invalidated with `useInvalidate`.
 */
export const QUERY_KEYS = {
  /** GET /health, owned by BackendStatusGate; the only query that survives sign-out. */
  health: ['health'],
  reviewOptions: ['review', 'options'],
  statisticsOverview: ['statistics', 'overview'],
  settings: ['settings'],
} as const;
