import { createPublicKey, verify, type JsonWebKey, type KeyObject } from 'node:crypto';

import {
  GOOGLE_CLOCK_SKEW_SECONDS,
  GOOGLE_ID_TOKEN_ISSUERS,
  GOOGLE_JWKS_FALLBACK_TTL_MS,
  GOOGLE_JWKS_MIN_REFETCH_MS,
  GOOGLE_JWKS_TIMEOUT_MS,
  GOOGLE_JWKS_URL,
  GOOGLE_SUB_MAX_LENGTH,
} from '../../config/constants.js';
import type { Logger } from '../../lib/logger.js';
import { AppError } from '../../shared/errors/AppError.js';

/** What a valid Google ID token tells us about the person. The email is still raw (untrimmed). */
export interface GoogleIdentity {
  /** Google's stable account id; never changes, unlike the email. */
  sub: string;
  email: string;
  emailVerified: boolean;
}

export interface GoogleVerifier {
  /** Throws AppError GOOGLE_TOKEN_INVALID for any token that is not valid for this app. */
  verify(credential: string): Promise<GoogleIdentity>;
}

export interface GoogleVerifierDeps {
  /** The OAuth Web client ID; a token is only valid for this audience. */
  clientId: string;
  /** Injected so tests never touch the network. */
  fetchImpl: typeof fetch;
  now: () => Date;
  logger: Logger;
}

interface KeyCache {
  keys: Map<string, KeyObject>;
  fetchedAt: number;
  expiresAt: number;
}

const SIGNING_ALGORITHM = 'RS256';
const MS_PER_SECOND = 1000;

/**
 * Verifies a Google ID token with Node's standard library (no auth package; see
 * Backend/AI/Rules/dependencies.md). The checks follow Google's documentation: RS256 signature
 * against Google's published keys, then issuer, audience, expiry and a non-empty subject.
 *
 * Anything wrong with the TOKEN is GOOGLE_TOKEN_INVALID (the reason is logged, never returned,
 * so a caller cannot probe which check failed). A failure to fetch Google's keys is not the
 * caller's fault: it propagates as a plain error and becomes a 500, never a pass.
 */
export function createGoogleVerifier({
  clientId,
  fetchImpl,
  now,
  logger,
}: GoogleVerifierDeps): GoogleVerifier {
  let cache: KeyCache | undefined;
  let inFlight: Promise<void> | undefined;

  function reject(reason: string): never {
    // The token and its claims are deliberately not logged: they identify a person.
    logger.warn({ reason }, 'Google ID token rejected');
    throw new AppError('GOOGLE_TOKEN_INVALID', 'The Google sign-in token is not valid');
  }

  async function loadKeys(): Promise<void> {
    const response = await fetchImpl(GOOGLE_JWKS_URL, {
      signal: AbortSignal.timeout(GOOGLE_JWKS_TIMEOUT_MS),
    });
    if (!response.ok) {
      throw new Error(`Google key request failed with status ${String(response.status)}`);
    }
    const body: unknown = await response.json();
    const keys = new Map<string, KeyObject>();
    for (const entry of readKeyList(body)) {
      try {
        keys.set(entry.kid, createPublicKey({ key: entry.jwk, format: 'jwk' }));
      } catch {
        // One malformed key must not break sign-in with the others.
      }
    }
    const fetchedAt = now().getTime();
    cache = {
      keys,
      fetchedAt,
      expiresAt: fetchedAt + keyLifetimeMs(response.headers.get('cache-control')),
    };
  }

  /** Concurrent sign-ins share one key request. */
  function refreshKeys(): Promise<void> {
    inFlight ??= loadKeys().finally(() => {
      inFlight = undefined;
    });
    return inFlight;
  }

  async function findKey(kid: string): Promise<KeyObject | undefined> {
    const current = now().getTime();
    if (cache !== undefined && current < cache.expiresAt) {
      const hit = cache.keys.get(kid);
      if (hit !== undefined) return hit;
      // Unknown kid: Google may have rotated keys, but forged tokens must not cause a fetch each.
      if (current - cache.fetchedAt < GOOGLE_JWKS_MIN_REFETCH_MS) return undefined;
    }
    await refreshKeys();
    return cache?.keys.get(kid);
  }

  return {
    async verify(credential) {
      const parts = credential.split('.');
      const [encodedHeader, encodedPayload, encodedSignature] = parts;
      if (
        parts.length !== 3 ||
        encodedHeader === undefined ||
        encodedPayload === undefined ||
        encodedSignature === undefined
      ) {
        return reject('not a three-part token');
      }

      const header = decodeJsonObject(encodedHeader);
      if (header === null) return reject('unreadable header');
      // Pin the algorithm: accepting "none" or a symmetric alg would let anyone forge a token.
      if (header.alg !== SIGNING_ALGORITHM) return reject('unexpected algorithm');
      if (typeof header.kid !== 'string') return reject('missing key id');

      const key = await findKey(header.kid);
      if (key === undefined) return reject('unknown signing key');

      const signedData = Buffer.from(`${encodedHeader}.${encodedPayload}`, 'utf8');
      const signature = Buffer.from(encodedSignature, 'base64url');
      if (!verify('RSA-SHA256', signedData, key, signature)) return reject('bad signature');

      const claims = decodeJsonObject(encodedPayload);
      if (claims === null) return reject('unreadable payload');

      if (typeof claims.iss !== 'string' || !GOOGLE_ID_TOKEN_ISSUERS.includes(claims.iss)) {
        return reject('wrong issuer');
      }
      if (claims.aud !== clientId) return reject('wrong audience');

      const nowSeconds = Math.floor(now().getTime() / MS_PER_SECOND);
      if (typeof claims.exp !== 'number' || claims.exp + GOOGLE_CLOCK_SKEW_SECONDS < nowSeconds) {
        return reject('expired');
      }
      if (typeof claims.iat !== 'number' || claims.iat - GOOGLE_CLOCK_SKEW_SECONDS > nowSeconds) {
        return reject('issued in the future');
      }

      if (
        typeof claims.sub !== 'string' ||
        claims.sub === '' ||
        claims.sub.length > GOOGLE_SUB_MAX_LENGTH
      ) {
        return reject('missing subject');
      }
      if (typeof claims.email !== 'string' || claims.email.trim() === '') {
        return reject('missing email');
      }

      return {
        sub: claims.sub,
        email: claims.email,
        // Google documents a boolean, but string "true" has been seen: accept both, nothing else.
        emailVerified: claims.email_verified === true || claims.email_verified === 'true',
      };
    },
  };
}

function decodeJsonObject(encoded: string): Record<string, unknown> | null {
  try {
    const value: unknown = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    return typeof value === 'object' && value !== null && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

interface KeyListEntry {
  kid: string;
  jwk: JsonWebKey;
}

/** The RSA keys of a JWKS document, ignoring anything that is not a usable RSA public key. */
function readKeyList(body: unknown): KeyListEntry[] {
  if (typeof body !== 'object' || body === null || !('keys' in body) || !Array.isArray(body.keys)) {
    throw new Error('Google key response has no keys list');
  }
  const entries: KeyListEntry[] = [];
  for (const raw of body.keys as unknown[]) {
    if (typeof raw !== 'object' || raw === null) continue;
    const { kid, kty, n, e } = raw as Record<string, unknown>;
    if (
      typeof kid === 'string' &&
      kty === 'RSA' &&
      typeof n === 'string' &&
      typeof e === 'string'
    ) {
      entries.push({ kid, jwk: { kty, n, e } });
    }
  }
  return entries;
}

/** Cache lifetime from `Cache-Control: max-age=N`, or the fallback when it is absent. */
function keyLifetimeMs(cacheControl: string | null): number {
  const match = cacheControl === null ? null : /max-age=(\d+)/i.exec(cacheControl);
  if (match?.[1] === undefined) return GOOGLE_JWKS_FALLBACK_TTL_MS;
  return Number(match[1]) * MS_PER_SECOND;
}
