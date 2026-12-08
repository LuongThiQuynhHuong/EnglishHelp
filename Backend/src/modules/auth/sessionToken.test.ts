import { describe, expect, it } from 'vitest';

import { generateSessionToken, hashSessionToken } from './sessionToken.js';

describe('session tokens', () => {
  it('generates distinct url-safe tokens with 256 bits of randomness', () => {
    const tokens = new Set(Array.from({ length: 50 }, () => generateSessionToken()));

    expect(tokens.size).toBe(50);
    for (const token of tokens) {
      expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/); // 32 bytes as unpadded base64url
    }
  });

  it('hashes deterministically to a 64-character hex SHA-256 that differs from the token', () => {
    const token = generateSessionToken();

    expect(hashSessionToken(token)).toBe(hashSessionToken(token));
    expect(hashSessionToken(token)).toMatch(/^[0-9a-f]{64}$/);
    expect(hashSessionToken(token)).not.toBe(token);
    expect(hashSessionToken(`${token}x`)).not.toBe(hashSessionToken(token));
  });

  it('matches the known SHA-256 of "abc"', () => {
    expect(hashSessionToken('abc')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
  });
});
