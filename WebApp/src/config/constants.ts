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

/** Pages for signed-out visitors; they are outside the main navigation and the app layout. */
export const AUTH_ROUTES = {
  login: '/login',
  register: '/register',
} as const;

/**
 * Account limits, mirrored from the backend (Backend/src/config/constants.ts) for instant form
 * feedback. The backend re-validates and stays authoritative.
 */
export const AUTH_LIMITS = {
  emailMax: 254,
  passwordMin: 8,
  passwordMax: 128,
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
  ipaMax: 100,
} as const;

/**
 * Word classes (parts of speech), mirrored from the backend WORD_CLASSES. The API stores and
 * returns these snake_case keys; the labels are translations (`vocabulary.wordClass.<key>`).
 */
export const WORD_CLASSES = [
  'noun',
  'verb',
  'adjective',
  'adverb',
  'pronoun',
  'preposition',
  'conjunction',
  'interjection',
  'determiner',
  'phrasal_verb',
  'idiom',
] as const;
export type WordClass = (typeof WORD_CLASSES)[number];

/**
 * Image upload limits, mirrored from the backend (IMAGE_TYPES, IMAGE_MAX_BYTES) for instant
 * feedback before uploading. The backend re-validates MIME type, extension and file signature.
 */
export const IMAGE_UPLOAD = {
  field: 'image',
  maxBytes: 5 * 1024 * 1024,
  acceptedTypes: ['image/jpeg', 'image/png', 'image/webp', 'image/gif'],
} as const;

/**
 * Dictionary search URLs; the encoded word is appended. Using the sites' search endpoints means
 * phrases ("look after") and inflected forms are resolved by the dictionary itself.
 */
export const DICTIONARIES = {
  oxford: { searchUrl: 'https://www.oxfordlearnersdictionaries.com/search/english/?q=' },
  cambridge: {
    searchUrl: 'https://dictionary.cambridge.org/search/direct/?datasetsearch=english&q=',
  },
} as const;

/** Rows per page in the vocabulary table and search results. */
export const DEFAULT_PAGE_SIZE = 20;

/** Search: wait this long after the last keystroke before querying the API. */
export const SEARCH_DEBOUNCE_MS = 300;
export const SEARCH_QUERY_MAX_LENGTH = 100;

/** Review flow routes (WebApp/AI/Features/review.md). All share one session provider. */
export const REVIEW_ROUTES = {
  setup: ROUTES.review,
  session: `${ROUTES.review}/session`,
  results: `${ROUTES.review}/results`,
} as const;

/** Quantity presets on the review setup page; any other number is a custom quantity. */
export const REVIEW_QUANTITY_PRESETS = [10, 20, 30] as const;

/** Most questions in one session, mirrored from the backend REVIEW_MAX_QUESTIONS. */
export const REVIEW_MAX_QUESTIONS = 200;

/** Home "Quick Start Review": a random session of up to this many words. */
export const QUICK_START_QUANTITY = 10;

/** Review group size bounds, mirrored from the backend (REVIEW_GROUP_SIZE_MIN/MAX). */
export const REVIEW_GROUP_SIZE = { min: 5, max: 200 } as const;

/**
 * Backup import upload, mirrored from the backend (BACKUP_UPLOAD_FIELD, BACKUP_MAX_BYTES) so a
 * file that is too large is refused before uploading it. The backend validates everything else.
 */
export const BACKUP_UPLOAD = {
  field: 'file',
  maxBytes: 100 * 1024 * 1024,
  accept: '.json,application/json',
} as const;

/** Header with the number of exported words (exposed via CORS by the backend). */
export const BACKUP_RECORD_COUNT_HEADER = 'X-Backup-Record-Count';

/**
 * Sign in with Google (AI/Features/auth.md). Google's own script renders the button; it is loaded
 * from Google at runtime, so no auth package is added to the bundle.
 */
export const GOOGLE_IDENTITY_SCRIPT_URL = 'https://accounts.google.com/gsi/client';

/** Width limits of Google's button in px, as documented by Google (the button refuses others). */
export const GOOGLE_BUTTON_WIDTH = { min: 200, max: 400 } as const;
