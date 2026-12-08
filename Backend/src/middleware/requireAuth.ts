import type { RequestHandler } from 'express';

import { parseCookieHeader } from '../modules/auth/cookies.js';
import type { AuthService } from '../modules/auth/auth.service.js';
import type { SessionCookie } from '../modules/auth/sessionCookie.js';
import { AppError } from '../shared/errors/AppError.js';
import { setCurrentUser } from '../shared/http/currentUser.js';

/**
 * Resolves the session cookie to a user and exposes it to handlers (`getCurrentUser`). Without a
 * valid session the request fails with 401 UNAUTHENTICATED before any handler runs, and a stale
 * cookie is cleared so the browser stops sending it.
 */
export function createRequireAuth(authService: AuthService, cookie: SessionCookie): RequestHandler {
  return async (req, res, next) => {
    const token = parseCookieHeader(req.headers.cookie).get(cookie.name);
    const result = token === undefined ? null : await authService.authenticate(token);

    if (token === undefined || result === null) {
      if (token !== undefined) cookie.clear(res);
      next(new AppError('UNAUTHENTICATED', 'Sign in to continue'));
      return;
    }

    // Keep the browser's cookie in step with the extended session.
    if (result.refreshedUntil !== null) cookie.set(res, token, result.refreshedUntil);
    setCurrentUser(res, result.user);
    next();
  };
}
