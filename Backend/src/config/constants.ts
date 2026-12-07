/**
 * Business and technical constants. Anything that would otherwise be a magic number lives here.
 * Values that also appear in a DB CHECK constraint are marked; change both together.
 */

/** Every REST endpoint lives under this prefix (Backend/AI/Rules/api.md). */
export const API_PREFIX = '/api/v1';

/** Max JSON request body. Uploads and imports use their own multipart limits. */
export const JSON_BODY_LIMIT = '1mb';

/** /health gives up on the database after this long and reports it as down. */
export const HEALTH_DB_TIMEOUT_MS = 2_000;

/** Max wait for a new PostgreSQL connection, so requests fail fast when the DB is down. */
export const DB_CONNECT_TIMEOUT_MS = 5_000;

/** Graceful shutdown: force-exit if in-flight requests have not finished by then. */
export const SHUTDOWN_TIMEOUT_MS = 10_000;

/** Vocabulary text limits (characters, after trimming). Match the varchar sizes in schema.prisma. */
export const VOCABULARY_LIMITS = {
  wordMax: 100,
  vietnameseMeaningMax: 500,
  englishMeaningMax: 1000,
  wordClassMax: 20,
  ipaMax: 100,
} as const;

/**
 * Word classes (parts of speech) a vocabulary may have; stored as these keys. The WebApp mirrors
 * the list and translates each key. wordClassMax above must fit the longest key.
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

/** Narrows a stored string: rows written by a newer/older app may hold a value not in the list. */
export function toWordClass(value: string | null): WordClass | null {
  return WORD_CLASSES.find((wordClass) => wordClass === value) ?? null;
}

/** Max length of the `q` search term. */
export const SEARCH_QUERY_MAX_LENGTH = 100;

/** List pagination (1-based pages). */
export const DEFAULT_PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 100;

/** Fields GET /vocabularies may sort by; `id` is always appended as the tie-breaker. */
export const VOCABULARY_SORT_FIELDS = [
  'createdAt',
  'updatedAt',
  'word',
  'incorrectCount',
  'lastReviewedAt',
] as const;

/**
 * Allowed image formats: stored extension → Content-Type. SVG is deliberately absent (it can
 * contain scripts). An upload must agree on MIME type, file extension AND file signature.
 */
export const IMAGE_TYPES = {
  jpg: 'image/jpeg',
  png: 'image/png',
  gif: 'image/gif',
  webp: 'image/webp',
} as const;
export type ImageExtension = keyof typeof IMAGE_TYPES;

/** Multipart field name for image uploads (PUT /vocabularies/:id/image). */
export const IMAGE_UPLOAD_FIELD = 'image';

/** Default per-image upload limit (IMAGE_MAX_BYTES), and the most the env may raise it to. */
export const DEFAULT_IMAGE_MAX_BYTES = 5 * 1024 * 1024;
export const IMAGE_MAX_BYTES_LIMIT = 20 * 1024 * 1024;

/** Image keys are never reused for different content, so browsers may cache them forever. */
export const IMAGE_CACHE_CONTROL = 'public, max-age=31536000, immutable';

/** Languages the backend accepts in settings (WebApp has the matching translations). */
export const SUPPORTED_LANGUAGES = ['en', 'vi'] as const;

/** Review group size bounds and default. Also enforced by app_settings CHECK constraint. */
export const REVIEW_GROUP_SIZE_MIN = 5;
export const REVIEW_GROUP_SIZE_MAX = 200;
export const DEFAULT_REVIEW_GROUP_SIZE = 30;

/**
 * Most questions in one review session (selection quantity and submission answers). Equal to the
 * largest group, so every group fits in one session.
 */
export const REVIEW_MAX_QUESTIONS = REVIEW_GROUP_SIZE_MAX;

/** Selection modes. `group` takes a group index; the others take a quantity. */
export const REVIEW_QUANTITY_MODES = ['random', 'mostMistaken', 'newest'] as const;
export type ReviewQuantityMode = (typeof REVIEW_QUANTITY_MODES)[number];
export type ReviewMode = 'group' | ReviewQuantityMode;

/** Length of the Home dashboard lists (most mistaken, recently added). */
export const DASHBOARD_LIST_LIMIT = 5;

/** Language used when the stored value is not (or no longer) supported. */
export const DEFAULT_LANGUAGE = 'en';
export type SupportedLanguage = (typeof SUPPORTED_LANGUAGES)[number];

/** PostgreSQL `integer` maximum; review counters in an import may not exceed it. */
export const INT32_MAX = 2_147_483_647;

/** Backup file format (Backend/AI/Features/backup.md). Older versions get an upgrader. */
export const BACKUP_FORMAT_VERSION = 1;

/** Multipart field name for the import file (POST /backup/import). */
export const BACKUP_UPLOAD_FIELD = 'file';

/** Default import file limit (BACKUP_MAX_BYTES), and the most the env may raise it to. */
export const DEFAULT_BACKUP_MAX_BYTES = 100 * 1024 * 1024;
export const BACKUP_MAX_BYTES_LIMIT = 1024 * 1024 * 1024;

/** Exported file name: `<prefix>-YYYYMMDD-HHmmss.json` (UTC). */
export const BACKUP_FILE_NAME_PREFIX = 'english-helper-backup';

/** Response header with the number of exported words (the WebApp shows it after download). */
export const BACKUP_RECORD_COUNT_HEADER = 'X-Backup-Record-Count';

/** The import report lists at most this many issues; its counts are always exact. */
export const IMPORT_ISSUES_LIMIT = 100;

/** Longest allowed image file name inside a backup record. */
export const BACKUP_IMAGE_FILE_NAME_MAX = 255;

/** A large import inserts thousands of rows in one transaction; Prisma's default is 5 s. */
export const IMPORT_TRANSACTION_TIMEOUT_MS = 120_000;
