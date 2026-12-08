import { createHash, randomBytes } from 'node:crypto';

import { SESSION_TOKEN_BYTES } from '../../config/constants.js';

/**
 * Session tokens are random and opaque. The browser keeps the token; the database keeps only its
 * SHA-256 hash, so reading the database does not reveal a usable session. A fast hash is enough
 * here (unlike passwords) because the token already has 256 bits of entropy.
 */

export function generateSessionToken(): string {
  return randomBytes(SESSION_TOKEN_BYTES).toString('base64url');
}

export function hashSessionToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}
