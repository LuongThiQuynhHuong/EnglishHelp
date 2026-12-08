import type { Request, Response } from 'express';
import { describe, expect, it, vi } from 'vitest';

import type { AuthService } from '../modules/auth/auth.service.js';
import type { SessionCookie } from '../modules/auth/sessionCookie.js';
import { AppError } from '../shared/errors/AppError.js';
import { getCurrentUser } from '../shared/http/currentUser.js';

import { createRequireAuth } from './requireAuth.js';

const COOKIE_NAME = 'eh_session';
const USER = { id: 'user-1', email: 'ann@example.test' };

function setup(authenticate: AuthService['authenticate']) {
  // Mocks are kept in variables (not read back from the objects) so assertions use no unbound methods.
  const setCookie = vi.fn();
  const clearCookie = vi.fn();
  const authenticateMock = vi.fn(authenticate);
  const cookie: SessionCookie = { name: COOKIE_NAME, set: setCookie, clear: clearCookie };
  const service = { authenticate: authenticateMock } as unknown as AuthService;
  const middleware = createRequireAuth(service, cookie);
  const run = async (cookieHeader: string | undefined) => {
    const req = {
      headers: cookieHeader === undefined ? {} : { cookie: cookieHeader },
    } as unknown as Request;
    const res = { locals: {} } as unknown as Response;
    const next = vi.fn();
    await middleware(req, res, next);
    return { res, next };
  };
  return { setCookie, clearCookie, authenticateMock, run };
}

function firstError(next: ReturnType<typeof vi.fn>): AppError {
  const error = next.mock.calls[0]?.[0] as unknown;
  expect(error).toBeInstanceOf(AppError);
  return error as AppError;
}

describe('requireAuth', () => {
  it('rejects a request without the cookie with 401 and does not look anything up', async () => {
    const { run, authenticateMock, clearCookie } = setup(() => Promise.resolve(null));

    const { next } = await run('other=1');

    expect(firstError(next)).toMatchObject({ code: 'UNAUTHENTICATED', status: 401 });
    expect(authenticateMock).not.toHaveBeenCalled();
    expect(clearCookie).not.toHaveBeenCalled();
  });

  it('rejects an unknown or expired token with 401 and clears the stale cookie', async () => {
    const { run, clearCookie } = setup(() => Promise.resolve(null));

    const { next } = await run(`${COOKIE_NAME}=stale-token`);

    expect(firstError(next).code).toBe('UNAUTHENTICATED');
    expect(clearCookie).toHaveBeenCalledTimes(1);
  });

  it('exposes the user to handlers and continues when the session is valid', async () => {
    const { run, authenticateMock, setCookie } = setup(() =>
      Promise.resolve({ user: USER, refreshedUntil: null }),
    );

    const { res, next } = await run(`a=1; ${COOKIE_NAME}=good-token`);

    expect(next).toHaveBeenCalledWith();
    expect(authenticateMock).toHaveBeenCalledWith('good-token');
    expect(getCurrentUser(res)).toEqual(USER);
    expect(setCookie).not.toHaveBeenCalled();
  });

  it('re-sends the cookie with the new expiry when the session was extended', async () => {
    const refreshedUntil = new Date('2027-01-06T00:00:00.000Z');
    const { run, setCookie } = setup(() => Promise.resolve({ user: USER, refreshedUntil }));

    const { res, next } = await run(`${COOKIE_NAME}=good-token`);

    expect(next).toHaveBeenCalledWith();
    expect(setCookie).toHaveBeenCalledWith(res, 'good-token', refreshedUntil);
  });
});

describe('getCurrentUser', () => {
  it('throws a plain Error (a wiring bug) when no user was set', () => {
    expect(() => getCurrentUser({ locals: {} } as unknown as Response)).toThrow(/requireAuth/);
  });
});
