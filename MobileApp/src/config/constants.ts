/**
 * Application-wide constants. Business limits that the backend enforces are mirrored here only
 * for fast client-side feedback; the backend stays authoritative. Routes live in `routes.ts`,
 * storage keys in `storageKeys.ts`, visual values in `src/theme/tokens.ts`.
 */

/** Languages with a complete translation set (keep in sync with Backend SUPPORTED_LANGUAGES). */
export const SUPPORTED_LANGUAGES = ['en', 'vi'] as const;
export type Language = (typeof SUPPORTED_LANGUAGES)[number];
export const DEFAULT_LANGUAGE: Language = 'en';

/**
 * Account limits, mirrored from the backend (Backend/src/config/constants.ts) for instant form
 * feedback. The backend re-validates and stays authoritative.
 */
export const AUTH_LIMITS = {
  emailMax: 254,
  passwordMin: 8,
  passwordMax: 128,
} as const;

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

/** Vocabulary list sort options accepted by `GET /vocabularies` (Backend/AI/Features/vocabulary.md). */
export const VOCABULARY_SORT_FIELDS = [
  'createdAt',
  'updatedAt',
  'word',
  'incorrectCount',
  'lastReviewedAt',
] as const;
export type VocabularySortField = (typeof VOCABULARY_SORT_FIELDS)[number];
export const SORT_ORDERS = ['asc', 'desc'] as const;
export type SortOrder = (typeof SORT_ORDERS)[number];
export const DEFAULT_VOCABULARY_SORT = { field: 'createdAt', order: 'desc' } as const satisfies {
  field: VocabularySortField;
  order: SortOrder;
};

/**
 * Image upload limits, mirrored from the backend (IMAGE_TYPES, IMAGE_MAX_BYTES) for instant
 * feedback before uploading. The backend re-validates MIME type, extension and file signature.
 */
export const IMAGE_UPLOAD = {
  field: 'image',
  maxBytes: 5 * 1024 * 1024,
  acceptedTypes: ['image/jpeg', 'image/png', 'image/webp', 'image/gif'],
  /**
   * File extension sent for each type. The backend requires MIME type, extension and file
   * signature to agree, so the upload name is derived from the MIME type, never taken as given.
   */
  extensions: { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif' },
  /** Base name of the uploaded file (the backend stores images under its own random key). */
  uploadBaseName: 'image',
  /** JPEG quality of camera photos (0–1); keeps them well under the size limit. */
  cameraQuality: 0.8,
  /** Camera photos are JPEG; used when the picker reports no MIME type for one. */
  cameraMimeType: 'image/jpeg',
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

/** Rows loaded per page in the vocabulary list and search results (infinite scroll). */
export const DEFAULT_PAGE_SIZE = 20;

/** Search: wait this long after the last keystroke before querying the API. */
export const SEARCH_DEBOUNCE_MS = 300;
export const SEARCH_QUERY_MAX_LENGTH = 100;

/** Quantity presets on the review setup screen; any other number is a custom quantity. */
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
  mimeType: 'application/json',
  /**
   * File types offered by the document picker. Any file can be chosen: the MIME type a file
   * provider reports for a `.json` file is not consistent, so filtering could hide a valid
   * backup. The backend parses and validates the content.
   */
  pickerTypes: '*/*',
} as const;

/** Bytes per megabyte, for showing upload limits in MB. */
export const BYTES_PER_MB = 1024 * 1024;

/** Header with the number of exported words (Backend/AI/Features/backup.md). */
export const BACKUP_RECORD_COUNT_HEADER = 'X-Backup-Record-Count';

/** Used when the export response has no `Content-Disposition` file name. */
export const BACKUP_FALLBACK_FILE_NAME = 'english-helper-backup.json';

/** How long a snackbar message stays visible. */
export const SNACKBAR_DURATION_MS = 4000;

/**
 * How long an ordinary API request waits for the response headers before it fails as "cannot
 * reach the server" (user decision, 2026-12-09). React Native's network client has no timeout,
 * so a server that never answers (closed port behind a firewall, wrong LAN address, emulator)
 * would otherwise leave the request waiting forever. Uploads and the backup export have none: a
 * large backup can legitimately take longer.
 */
export const REQUEST_TIMEOUT_MS = 15_000;
