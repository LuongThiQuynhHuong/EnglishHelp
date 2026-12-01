import type { NextFunction, Request, Response } from 'express';

import { toAppError } from '../shared/errors/toAppError.js';
import { sendError } from '../shared/http/response.js';

/**
 * Central error handler: the ONLY place that turns errors into HTTP responses.
 *
 * Server-side failures (5xx) are logged with the original error and request id; 4xx are
 * client mistakes and already appear in the request log line (pino-http logs them as warn).
 * Response bodies never contain stack traces, SQL or file paths.
 */
export function errorHandler(
  error: unknown,
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const appError = toAppError(error);

  if (appError.status >= 500) {
    req.log.error({ err: appError.cause ?? appError, code: appError.code }, appError.message);
  }

  // If streaming already started, Express must close the connection itself.
  if (res.headersSent) {
    next(error);
    return;
  }

  sendError(res, appError);
}
