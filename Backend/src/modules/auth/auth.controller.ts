import type { Request, RequestHandler } from 'express';

import { getCurrentUser } from '../../shared/http/currentUser.js';
import { sendData } from '../../shared/http/response.js';
import { withValidation } from '../../shared/http/validation.js';

import type { AuthService } from './auth.service.js';
import { googleBodySchema, loginBodySchema, registerBodySchema } from './auth.schemas.js';
import { parseCookieHeader } from './cookies.js';
import type { SessionCookie } from './sessionCookie.js';

export interface AuthController {
  register: RequestHandler;
  login: RequestHandler;
  google: RequestHandler;
  logout: RequestHandler;
  me: RequestHandler;
}

export function createAuthController(service: AuthService, cookie: SessionCookie): AuthController {
  const readToken = (req: Request): string | undefined =>
    parseCookieHeader(req.headers.cookie).get(cookie.name);

  return {
    register: withValidation({ body: registerBodySchema }, async ({ body }, _req, res) => {
      const session = await service.register(body);
      cookie.set(res, session.token, session.expiresAt);
      sendData(res, session.user, { status: 201 });
    }),

    login: withValidation({ body: loginBodySchema }, async ({ body }, _req, res) => {
      const session = await service.login(body);
      cookie.set(res, session.token, session.expiresAt);
      sendData(res, session.user);
    }),

    // Register and login in one: the first Google sign-in creates the account.
    google: withValidation({ body: googleBodySchema }, async ({ body }, _req, res) => {
      const session = await service.loginWithGoogle(body);
      cookie.set(res, session.token, session.expiresAt);
      sendData(res, session.user);
    }),

    // Always succeeds: logging out twice, or with a stale cookie, is not an error.
    async logout(req, res) {
      const token = readToken(req);
      if (token !== undefined) await service.logout(token);
      cookie.clear(res);
      res.status(204).end();
    },

    // Mounted behind requireAuth, which has already resolved the user.
    me(_req, res) {
      sendData(res, getCurrentUser(res));
    },
  };
}
