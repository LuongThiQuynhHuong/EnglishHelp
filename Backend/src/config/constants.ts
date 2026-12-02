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
} as const;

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
