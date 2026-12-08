import type { Response } from 'express';

import { API_PREFIX } from '../../config/constants.js';

import { serializeCookie } from './cookies.js';

/** Writes and clears the session cookie. One instance is shared by the auth routes and middleware. */
export interface SessionCookie {
  readonly name: string;
  set(res: Response, token: string, expiresAt: Date): void;
  clear(res: Response): void;
}

export function createSessionCookie(options: {
  name: string;
  secure: boolean;
  now: () => Date;
}): SessionCookie {
  // Path-scoped to the API: the cookie is not sent for anything else on the host.
  const common = { path: API_PREFIX, secure: options.secure };
  return {
    name: options.name,
    set(res, token, expiresAt) {
      // Rounded (not floored): the clock moves a few ms between creating the session and
      // writing the cookie, and a 30-day session should say 30 days.
      const maxAgeSeconds = Math.round((expiresAt.getTime() - options.now().getTime()) / 1000);
      res.append('Set-Cookie', serializeCookie(options.name, token, { ...common, maxAgeSeconds }));
    },
    clear(res) {
      res.append('Set-Cookie', serializeCookie(options.name, '', { ...common, maxAgeSeconds: 0 }));
    },
  };
}
