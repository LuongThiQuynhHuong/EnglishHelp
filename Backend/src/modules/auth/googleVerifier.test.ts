import { createSign, generateKeyPairSync, type KeyObject } from 'node:crypto';

import { describe, expect, it, vi } from 'vitest';

import {
  GOOGLE_CLOCK_SKEW_SECONDS,
  GOOGLE_JWKS_FALLBACK_TTL_MS,
  GOOGLE_JWKS_MIN_REFETCH_MS,
  GOOGLE_JWKS_URL,
} from '../../config/constants.js';
import { AppError } from '../../shared/errors/AppError.js';

import { createGoogleVerifier } from './googleVerifier.js';

const CLIENT_ID = 'test-client.apps.googleusercontent.com';
const NOW = new Date('2026-12-08T10:00:00.000Z');
const NOW_SECONDS = Math.floor(NOW.getTime() / 1000);
const ISSUER = 'https://accounts.google.com';
const KEY_ID = 'key-1';
const KEY_LIFETIME_SECONDS = 3600;

interface TestKey {
  kid: string;
  privateKey: KeyObject;
  jwk: { kid: string; kty: string; n: string; e: string };
}

function createTestKey(kid: string): TestKey {
  const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const { n, e } = publicKey.export({ format: 'jwk' });
  return { kid, privateKey, jwk: { kid, kty: 'RSA', n: n ?? '', e: e ?? '' } };
}

const encode = (value: object): string => Buffer.from(JSON.stringify(value)).toString('base64url');

/** Builds a signed ID token; every part can be overridden to create one specific defect. */
function signToken(
  key: TestKey,
  options: {
    header?: Record<string, unknown>;
    claims?: Record<string, unknown>;
    signWith?: KeyObject;
  } = {},
): string {
  const header = encode({ alg: 'RS256', kid: key.kid, typ: 'JWT', ...options.header });
  const payload = encode({
    iss: ISSUER,
    aud: CLIENT_ID,
    sub: 'google-sub-1',
    email: 'ann@example.test',
    email_verified: true,
    iat: NOW_SECONDS - 10,
    exp: NOW_SECONDS + 3000,
    ...options.claims,
  });
  const signature = createSign('RSA-SHA256')
    .update(`${header}.${payload}`)
    .sign(options.signWith ?? key.privateKey)
    .toString('base64url');
  return `${header}.${payload}.${signature}`;
}

function jwksResponse(
  keys: TestKey[],
  cacheControl = `public, max-age=${String(KEY_LIFETIME_SECONDS)}`,
) {
  return new Response(JSON.stringify({ keys: keys.map((key) => key.jwk) }), {
    status: 200,
    headers: { 'cache-control': cacheControl },
  });
}

function setup(key: TestKey = createTestKey(KEY_ID)) {
  const clock = { current: NOW };
  const fetchImpl = vi.fn(() => Promise.resolve(jwksResponse([key])));
  const logger = { warn: vi.fn() };
  const verifier = createGoogleVerifier({
    clientId: CLIENT_ID,
    fetchImpl: fetchImpl,
    now: () => clock.current,
    logger: logger as never,
  });
  return { verifier, fetchImpl, clock, logger, key };
}

async function rejection(promise: Promise<unknown>): Promise<unknown> {
  return promise.then(
    () => null,
    (caught: unknown) => caught,
  );
}

async function expectInvalid(promise: Promise<unknown>): Promise<void> {
  const error = await rejection(promise);
  expect(error).toBeInstanceOf(AppError);
  expect((error as AppError).code).toBe('GOOGLE_TOKEN_INVALID');
}

describe('google verifier', () => {
  it('returns the identity of a valid token', async () => {
    const { verifier, key } = setup();

    const identity = await verifier.verify(signToken(key));

    expect(identity).toEqual({
      sub: 'google-sub-1',
      email: 'ann@example.test',
      emailVerified: true,
    });
  });

  it('accepts the other documented issuer spelling and a string "true" for email_verified', async () => {
    const { verifier, key } = setup();

    const identity = await verifier.verify(
      signToken(key, {
        claims: { iss: 'accounts.google.com', email_verified: 'true' },
      }),
    );

    expect(identity.emailVerified).toBe(true);
  });

  it.each([[false], ['yes'], [undefined]])(
    'reports email_verified=%s as not verified',
    async (value) => {
      const { verifier, key } = setup();

      const identity = await verifier.verify(signToken(key, { claims: { email_verified: value } }));

      expect(identity.emailVerified).toBe(false);
    },
  );

  describe('rejects with GOOGLE_TOKEN_INVALID', () => {
    it('a token signed with a different key', async () => {
      const { verifier, key } = setup();
      const attacker = createTestKey(KEY_ID);

      await expectInvalid(verifier.verify(signToken(key, { signWith: attacker.privateKey })));
    });

    it('a token whose payload was changed after signing', async () => {
      const { verifier, key } = setup();
      const [header, , signature] = signToken(key).split('.');
      const forged = encode({
        iss: ISSUER,
        aud: CLIENT_ID,
        sub: 'someone-else',
        email: 'victim@example.test',
        email_verified: true,
        iat: NOW_SECONDS,
        exp: NOW_SECONDS + 3000,
      });

      await expectInvalid(verifier.verify(`${header ?? ''}.${forged}.${signature ?? ''}`));
    });

    it('a token for another client (wrong audience)', async () => {
      const { verifier, key } = setup();

      await expectInvalid(verifier.verify(signToken(key, { claims: { aud: 'other-client' } })));
    });

    it('a token from another issuer', async () => {
      const { verifier, key } = setup();

      await expectInvalid(
        verifier.verify(signToken(key, { claims: { iss: 'https://evil.example' } })),
      );
    });

    it('an expired token, but tolerates the allowed clock skew', async () => {
      const { verifier, key } = setup();

      await expectInvalid(
        verifier.verify(
          signToken(key, { claims: { exp: NOW_SECONDS - GOOGLE_CLOCK_SKEW_SECONDS - 1 } }),
        ),
      );
      await expect(
        verifier.verify(
          signToken(key, { claims: { exp: NOW_SECONDS - GOOGLE_CLOCK_SKEW_SECONDS } }),
        ),
      ).resolves.toMatchObject({ sub: 'google-sub-1' });
    });

    it('a token issued in the future', async () => {
      const { verifier, key } = setup();

      await expectInvalid(
        verifier.verify(
          signToken(key, {
            claims: { iat: NOW_SECONDS + GOOGLE_CLOCK_SKEW_SECONDS + 1 },
          }),
        ),
      );
    });

    it.each([['none'], ['HS256'], ['RS512']])('the algorithm %s', async (alg) => {
      const { verifier, key } = setup();

      await expectInvalid(verifier.verify(signToken(key, { header: { alg } })));
    });

    it.each([
      ['a missing sub', { sub: undefined }],
      ['an empty sub', { sub: '' }],
      ['a too long sub', { sub: 'x'.repeat(256) }],
      ['a missing email', { email: undefined }],
      ['a blank email', { email: '  ' }],
      ['a numeric exp', { exp: '9999999999' }],
    ])('a token with %s', async (_label, claims) => {
      const { verifier, key } = setup();

      await expectInvalid(verifier.verify(signToken(key, { claims })));
    });

    it.each([[''], ['abc'], ['a.b'], ['a.b.c.d'], ['!!!.???.***']])(
      'the malformed token "%s"',
      async (token) => {
        const { verifier } = setup();

        await expectInvalid(verifier.verify(token));
      },
    );

    it('a token without a key id, or with one Google does not publish', async () => {
      const { verifier, key } = setup();

      await expectInvalid(verifier.verify(signToken(key, { header: { kid: undefined } })));
      await expectInvalid(verifier.verify(signToken(key, { header: { kid: 'other' } })));
    });

    it('and logs only the reason, never the token', async () => {
      const { verifier, key, logger } = setup();
      const token = signToken(key, { claims: { aud: 'other-client' } });

      await rejection(verifier.verify(token));

      expect(logger.warn).toHaveBeenCalledWith({ reason: 'wrong audience' }, expect.any(String));
      expect(JSON.stringify(logger.warn.mock.calls)).not.toContain(token);
    });
  });

  describe('Google keys', () => {
    it('are fetched from Google once and reused until max-age passes', async () => {
      const { verifier, key, fetchImpl, clock } = setup();
      const token = (): string => signToken(key, { claims: { exp: NOW_SECONDS + 99_999 } });

      await verifier.verify(token());
      await verifier.verify(token());
      expect(fetchImpl).toHaveBeenCalledTimes(1);
      expect(fetchImpl).toHaveBeenCalledWith(GOOGLE_JWKS_URL, expect.anything());

      clock.current = new Date(NOW.getTime() + KEY_LIFETIME_SECONDS * 1000 + 1);
      await verifier.verify(token());
      expect(fetchImpl).toHaveBeenCalledTimes(2);
    });

    it('use a fallback lifetime when the response has no max-age', async () => {
      const key = createTestKey(KEY_ID);
      const fetchImpl = vi.fn(() => Promise.resolve(jwksResponse([key], 'no-cache')));
      const clock = { current: NOW };
      const verifier = createGoogleVerifier({
        clientId: CLIENT_ID,
        fetchImpl: fetchImpl,
        now: () => clock.current,
        logger: { warn: vi.fn() } as never,
      });
      const token = signToken(key, { claims: { exp: NOW_SECONDS + 99_999 } });

      await verifier.verify(token);
      clock.current = new Date(NOW.getTime() + GOOGLE_JWKS_FALLBACK_TTL_MS - 1);
      await verifier.verify(token);
      expect(fetchImpl).toHaveBeenCalledTimes(1);

      clock.current = new Date(NOW.getTime() + GOOGLE_JWKS_FALLBACK_TTL_MS + 1);
      await verifier.verify(token);
      expect(fetchImpl).toHaveBeenCalledTimes(2);
    });

    it('are refetched once when Google rotates to a new key id, but not on every forged id', async () => {
      const oldKey = createTestKey('old');
      const newKey = createTestKey('new');
      let published = [oldKey];
      const fetchImpl = vi.fn(() => Promise.resolve(jwksResponse(published)));
      const clock = { current: NOW };
      const verifier = createGoogleVerifier({
        clientId: CLIENT_ID,
        fetchImpl: fetchImpl,
        now: () => clock.current,
        logger: { warn: vi.fn() } as never,
      });
      await verifier.verify(signToken(oldKey));

      // Forged ids right after the fetch do not cause more requests.
      await rejection(verifier.verify(signToken(oldKey, { header: { kid: 'forged-1' } })));
      await rejection(verifier.verify(signToken(oldKey, { header: { kid: 'forged-2' } })));
      expect(fetchImpl).toHaveBeenCalledTimes(1);

      // After the minimum interval, an unknown id triggers one refetch that finds the new key.
      published = [oldKey, newKey];
      clock.current = new Date(NOW.getTime() + GOOGLE_JWKS_MIN_REFETCH_MS);
      await expect(verifier.verify(signToken(newKey))).resolves.toMatchObject({
        sub: 'google-sub-1',
      });
      expect(fetchImpl).toHaveBeenCalledTimes(2);
    });

    it('are fetched once for simultaneous sign-ins', async () => {
      const { verifier, key, fetchImpl } = setup();
      const token = signToken(key);

      await Promise.all([verifier.verify(token), verifier.verify(token), verifier.verify(token)]);

      expect(fetchImpl).toHaveBeenCalledTimes(1);
    });

    it('failing to load is a plain error (not a token problem) and never lets a token pass', async () => {
      const key = createTestKey(KEY_ID);
      const fetchImpl = vi.fn(() => Promise.resolve(new Response('down', { status: 503 })));
      const verifier = createGoogleVerifier({
        clientId: CLIENT_ID,
        fetchImpl: fetchImpl,
        now: () => NOW,
        logger: { warn: vi.fn() } as never,
      });

      const error = await rejection(verifier.verify(signToken(key)));

      expect(error).toBeInstanceOf(Error);
      expect(error).not.toBeInstanceOf(AppError);
    });

    it('ignore a malformed key and keep the good ones', async () => {
      const good = createTestKey(KEY_ID);
      const body = {
        keys: [
          { kid: 'bad', kty: 'RSA', n: '!', e: '!' },
          { kid: 'ec', kty: 'EC' },
          'junk',
          good.jwk,
        ],
      };
      const verifier = createGoogleVerifier({
        clientId: CLIENT_ID,
        fetchImpl: () => Promise.resolve(new Response(JSON.stringify(body))),
        now: () => NOW,
        logger: { warn: vi.fn() } as never,
      });

      await expect(verifier.verify(signToken(good))).resolves.toMatchObject({
        sub: 'google-sub-1',
      });
    });
  });
});
