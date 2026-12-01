/**
 * Application-wide constants. Business limits that the backend enforces are mirrored here only
 * for fast client-side feedback; the backend stays authoritative.
 */

/** Languages with a complete translation set (keep in sync with Backend SUPPORTED_LANGUAGES). */
export const SUPPORTED_LANGUAGES = ['en', 'vi'] as const;
export type Language = (typeof SUPPORTED_LANGUAGES)[number];
export const DEFAULT_LANGUAGE: Language = 'en';

/**
 * localStorage key for the last-used language. It is a startup HINT only (avoids an English
 * flash for Vietnamese users before /settings loads); the backend value always wins.
 */
export const LANGUAGE_HINT_STORAGE_KEY = 'englishHelper.languageHint';

/** Top-level routes, in main-navigation order. */
export const ROUTES = {
  home: '/',
  vocabulary: '/vocabulary',
  review: '/review',
  search: '/search',
  settings: '/settings',
} as const;

/** Vocabulary sub-routes (route patterns and link builders kept side by side). */
export const VOCABULARY_ROUTES = {
  list: ROUTES.vocabulary,
  create: `${ROUTES.vocabulary}/create`,
  showPattern: `${ROUTES.vocabulary}/:id`,
  editPattern: `${ROUTES.vocabulary}/:id/edit`,
  show: (id: string) => `${ROUTES.vocabulary}/${encodeURIComponent(id)}`,
  edit: (id: string) => `${ROUTES.vocabulary}/${encodeURIComponent(id)}/edit`,
} as const;

/** Refine resource name; equals the API path segment (/api/v1/vocabularies). */
export const VOCABULARY_RESOURCE = 'vocabularies';

/**
 * Vocabulary text limits, mirrored from the backend (Backend/src/config/constants.ts) for
 * instant form feedback. The backend re-validates and stays authoritative.
 */
export const VOCABULARY_LIMITS = {
  wordMax: 100,
  vietnameseMeaningMax: 500,
  englishMeaningMax: 1000,
} as const;

/** Rows per page in the vocabulary table and search results. */
export const DEFAULT_PAGE_SIZE = 20;

/** Search: wait this long after the last keystroke before querying the API. */
export const SEARCH_DEBOUNCE_MS = 300;
export const SEARCH_QUERY_MAX_LENGTH = 100;
