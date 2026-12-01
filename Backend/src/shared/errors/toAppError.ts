import { AppError } from './AppError.js';
import { isDatabaseUnavailableError } from './databaseErrors.js';

/**
 * Normalizes anything thrown during a request into an AppError, so the error handler has a
 * single shape to send. Unknown errors become a generic 500 whose message reveals nothing
 * about internals; the original error is kept as `cause` for logging.
 */
export function toAppError(error: unknown): AppError {
  if (error instanceof AppError) return error;

  // express.json() (body-parser) marks its errors with a `type`.
  const bodyParserType = getBodyParserType(error);
  if (bodyParserType === 'entity.too.large') {
    return new AppError('PAYLOAD_TOO_LARGE', 'Request body is too large', undefined, {
      cause: error,
    });
  }
  if (bodyParserType === 'entity.parse.failed') {
    return new AppError('MALFORMED_JSON', 'Request body is not valid JSON', undefined, {
      cause: error,
    });
  }

  if (isDatabaseUnavailableError(error)) {
    return new AppError('DATABASE_UNAVAILABLE', 'Database is unavailable', undefined, {
      cause: error,
    });
  }

  return new AppError('INTERNAL_ERROR', 'Internal server error', undefined, { cause: error });
}

function getBodyParserType(error: unknown): unknown {
  return typeof error === 'object' && error !== null && 'type' in error ? error.type : undefined;
}
