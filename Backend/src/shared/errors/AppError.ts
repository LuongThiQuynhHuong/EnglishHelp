import { ERROR_STATUS, type ErrorCode } from './errorCodes.js';

/** Machine-readable extra information returned in `error.details` (must be JSON-serializable). */
export type ErrorDetails = Record<string, unknown>;

/**
 * The only error type that services and middleware throw on purpose. The HTTP status is
 * derived from the code, so a code always maps to the same status. `message` is for developers
 * and logs; clients translate `code`.
 */
export class AppError extends Error {
  readonly status: number;

  constructor(
    readonly code: ErrorCode,
    message: string = code,
    readonly details?: ErrorDetails,
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.name = 'AppError';
    this.status = ERROR_STATUS[code];
  }
}
