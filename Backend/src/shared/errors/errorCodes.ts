/**
 * Every error code the API can return, with its HTTP status. This is the code-side copy of the
 * table in Backend/AI/Rules/api.md; add new codes to BOTH. Clients translate codes, so a code
 * must never change meaning once released.
 */
export const ERROR_STATUS = {
  VALIDATION_FAILED: 400,
  MALFORMED_JSON: 400,
  ROUTE_NOT_FOUND: 404,
  VOCABULARY_NOT_FOUND: 404,
  IMAGE_NOT_FOUND: 404,
  PAYLOAD_TOO_LARGE: 413,
  IMAGE_TOO_LARGE: 413,
  IMAGE_INVALID_TYPE: 415,
  REVIEW_NO_WORDS_AVAILABLE: 422,
  REVIEW_QUANTITY_EXCEEDS_AVAILABLE: 422,
  REVIEW_GROUP_NOT_FOUND: 422,
  IMPORT_MALFORMED_JSON: 400,
  IMPORT_UNSUPPORTED_VERSION: 400,
  IMPORT_INVALID_STRUCTURE: 400,
  INTERNAL_ERROR: 500,
  DATABASE_UNAVAILABLE: 503,
} as const satisfies Record<string, number>;

export type ErrorCode = keyof typeof ERROR_STATUS;
