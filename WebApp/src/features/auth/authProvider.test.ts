import { QueryClient } from '@tanstack/react-query';
import { describe, expect, it } from 'vitest';

import { i18n } from '@/i18n/index.ts';
import { QUERY_KEYS } from '@/shared/api/queryKeys.ts';
import { apiError, mockApi, ok, route, TEST_USER } from '@/test/mockApi.ts';

import { clearUserData, createAuthProvider } from './authProvider.ts';

const credentials = { email: 'ann@example.test', password: 'correct horse battery' };

/** A cache holding one account's data plus the backend health check. */
function seededClient() {
  const queryClient = new QueryClient();
  queryClient.setQueryData(QUERY_KEYS.health, { status: 'ok' });
  queryClient.setQueryData(QUERY_KEYS.settings, { language: 'vi' });
  queryClient.setQueryData(QUERY_KEYS.statisticsOverview, { totalWords: 12 });
  queryClient.setQueryData(['data', 'default', 'vocabularies', 'getList', {}], { data: ['apple'] });
  return queryClient;
}

function isCleared(queryClient: QueryClient): boolean {
  return (
    queryClient.getQueryData(QUERY_KEYS.settings) === undefined &&
    queryClient.getQueryData(QUERY_KEYS.statisticsOverview) === undefined &&
    queryClient.getQueryData(['data', 'default', 'vocabularies', 'getList', {}]) === undefined
  );
}

describe('clearUserData', () => {
  it("drops every account's data and keeps only the backend health check", () => {
    const queryClient = seededClient();

    clearUserData(queryClient);

    expect(isCleared(queryClient)).toBe(true);
    expect(queryClient.getQueryData(QUERY_KEYS.health)).toEqual({ status: 'ok' });
  });
});

describe('auth provider', () => {
  describe('login', () => {
    it("signs in, clears the previous account's data and goes Home", async () => {
      const queryClient = seededClient();
      const { calls } = mockApi(route('POST', '/auth/login', ok(TEST_USER)));

      const result = await createAuthProvider(queryClient).login(credentials);

      expect(result).toEqual({ success: true, redirectTo: '/' });
      expect(calls[0]?.body).toEqual(credentials);
      expect(isCleared(queryClient)).toBe(true);
    });

    it('reports a translated failure and keeps the cache when the credentials are wrong', async () => {
      const queryClient = seededClient();
      mockApi(route('POST', '/auth/login', apiError(401, 'INVALID_CREDENTIALS')));

      const result = await createAuthProvider(queryClient).login(credentials);

      expect(result).toEqual({
        success: false,
        error: { name: 'Could not sign in', message: 'The email or password is incorrect.' },
      });
      expect(isCleared(queryClient)).toBe(false);
    });
  });

  describe('login with Google', () => {
    it("sends only the credential, clears the previous account's data and goes Home", async () => {
      const queryClient = seededClient();
      const { calls } = mockApi(route('POST', '/auth/google', ok(TEST_USER)));

      const result = await createAuthProvider(queryClient).login({ credential: 'id-token' });

      expect(result).toEqual({ success: true, redirectTo: '/' });
      expect(calls).toHaveLength(1);
      expect(calls[0]).toMatchObject({
        method: 'POST',
        path: '/auth/google',
        body: { credential: 'id-token' },
      });
      expect(isCleared(queryClient)).toBe(true);
    });

    it.each([
      ['GOOGLE_TOKEN_INVALID', 401, 'Google sign-in failed. Please try again.'],
      [
        'GOOGLE_EMAIL_UNVERIFIED',
        403,
        'Google has not verified this email address, so it cannot be used to sign in.',
      ],
      ['GOOGLE_NOT_CONFIGURED', 503, 'Sign in with Google is not set up on the server.'],
      ['EMAIL_TAKEN', 409, 'An account with this email already exists.'],
    ])('reports %s in words and keeps the cache', async (code, status, message) => {
      const queryClient = seededClient();
      mockApi(route('POST', '/auth/google', apiError(status, code)));

      const result = await createAuthProvider(queryClient).login({ credential: 'id-token' });

      expect(result).toEqual({
        success: false,
        error: { name: 'Could not sign in', message },
      });
      expect(isCleared(queryClient)).toBe(false);
    });

    it('does not call the password endpoint', async () => {
      const { calls } = mockApi(route('POST', '/auth/google', ok(TEST_USER)));

      await createAuthProvider(new QueryClient()).login({ credential: 'id-token' });

      expect(calls.map((call) => call.path)).toEqual(['/auth/google']);
    });
  });

  describe('register', () => {
    it('creates the account, saves the current UI language and clears the cache', async () => {
      const queryClient = seededClient();
      await i18n.changeLanguage('vi');
      const { calls } = mockApi(
        route('POST', '/auth/register', { status: 201, body: { data: TEST_USER } }),
        route('PATCH', '/settings', ok({ language: 'vi' })),
      );

      const result = await createAuthProvider(queryClient).register(credentials);

      expect(result).toEqual({ success: true, redirectTo: '/' });
      expect(calls.map((call) => `${call.method} ${call.path}`)).toEqual([
        'POST /auth/register',
        'PATCH /settings',
      ]);
      expect(calls[1]?.body).toEqual({ language: 'vi' });
      expect(isCleared(queryClient)).toBe(true);
    });

    it('still succeeds when saving the language fails', async () => {
      const queryClient = seededClient();
      mockApi(
        route('POST', '/auth/register', { status: 201, body: { data: TEST_USER } }),
        route('PATCH', '/settings', apiError(500, 'INTERNAL_ERROR')),
      );

      const result = await createAuthProvider(queryClient).register(credentials);

      expect(result).toMatchObject({ success: true });
    });

    it('reports EMAIL_TAKEN in words and leaves the cache alone', async () => {
      const queryClient = seededClient();
      mockApi(route('POST', '/auth/register', apiError(409, 'EMAIL_TAKEN')));

      const result = await createAuthProvider(queryClient).register(credentials);

      expect(result).toEqual({
        success: false,
        error: {
          name: 'Could not create the account',
          message: 'An account with this email already exists.',
        },
      });
      expect(isCleared(queryClient)).toBe(false);
    });
  });

  describe('logout', () => {
    it('ends the session, clears the data and goes to the login page', async () => {
      const queryClient = seededClient();
      const { calls } = mockApi(route('POST', '/auth/logout', { status: 204 }));

      const result = await createAuthProvider(queryClient).logout({});

      expect(result).toEqual({ success: true, redirectTo: '/login' });
      expect(calls.map((call) => `${call.method} ${call.path}`)).toEqual(['POST /auth/logout']);
      expect(isCleared(queryClient)).toBe(true);
      expect(queryClient.getQueryData(QUERY_KEYS.health)).toBeDefined();
    });

    it('clears the data even when the server cannot be reached', async () => {
      const queryClient = seededClient();
      mockApi(() => 'network-error');

      const result = await createAuthProvider(queryClient).logout({});

      expect(result).toMatchObject({ success: true, redirectTo: '/login' });
      expect(isCleared(queryClient)).toBe(true);
    });
  });

  describe('check', () => {
    it('is authenticated when the server knows the session', async () => {
      mockApi(route('GET', '/auth/me', ok(TEST_USER)));

      expect(await createAuthProvider(new QueryClient()).check()).toEqual({
        authenticated: true,
      });
    });

    it('is not authenticated, with the login page as the way out, on 401', async () => {
      mockApi(route('GET', '/auth/me', apiError(401, 'UNAUTHENTICATED')));

      expect(await createAuthProvider(new QueryClient()).check()).toEqual({
        authenticated: false,
        redirectTo: '/login',
      });
    });

    it('is not authenticated when the server cannot be reached', async () => {
      mockApi(() => 'network-error');

      expect(await createAuthProvider(new QueryClient()).check()).toMatchObject({
        authenticated: false,
      });
    });
  });

  it('getIdentity returns the signed-in user', async () => {
    mockApi(route('GET', '/auth/me', ok(TEST_USER)));

    expect(await createAuthProvider(new QueryClient()).getIdentity()).toEqual(TEST_USER);
  });
});
