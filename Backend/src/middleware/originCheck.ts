import type { RequestHandler } from 'express';

import { AppError } from '../shared/errors/AppError.js';

/** Methods that cannot change anything are never checked. */
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * CSRF defense in depth for the cookie session: a state-changing request that carries an `Origin`
 * header must come from an allowed origin. Browsers always send `Origin` on cross-origin and on
 * non-GET same-origin requests, so a page on another site cannot forge one; requests without the
 * header (curl, server-to-server, tests) are not browser-driven CSRF and pass. SameSite=Lax on the
 * cookie is the first line; this also covers multipart uploads, which CORS preflight does not.
 */
export function createOriginCheck(allowedOrigins: readonly string[]): RequestHandler {
  const allowed = new Set(allowedOrigins);
  return (req, _res, next) => {
    const origin = req.headers.origin;
    if (SAFE_METHODS.has(req.method) || origin === undefined || allowed.has(origin)) {
      next();
      return;
    }
    next(new AppError('ORIGIN_NOT_ALLOWED', 'Request origin is not allowed'));
  };
}
