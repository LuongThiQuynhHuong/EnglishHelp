import { describe, expect, it } from 'vitest';

import { parseCookieHeader, serializeCookie } from './cookies.js';

describe('parseCookieHeader', () => {
  it('returns an empty map without a header', () => {
    expect(parseCookieHeader(undefined).size).toBe(0);
    expect(parseCookieHeader('').size).toBe(0);
  });

  it('reads several cookies and trims spaces', () => {
    const cookies = parseCookieHeader('a=1; eh_session=abc-DEF_123 ;  theme=dark');

    expect(Object.fromEntries(cookies)).toEqual({
      a: '1',
      eh_session: 'abc-DEF_123',
      theme: 'dark',
    });
  });

  it('keeps the first value of a repeated name', () => {
    expect(parseCookieHeader('x=first; x=second').get('x')).toBe('first');
  });

  it('decodes percent-encoding and strips quotes, and survives invalid encoding', () => {
    const cookies = parseCookieHeader('a=%C3%A9; b="quoted"; c=%E0%A4%A');

    expect(cookies.get('a')).toBe('é');
    expect(cookies.get('b')).toBe('quoted');
    expect(cookies.get('c')).toBe('%E0%A4%A');
  });

  it('ignores parts without "=" or without a name, and keeps "=" inside values', () => {
    const cookies = parseCookieHeader('junk; =novalue; k=a=b');

    expect([...cookies.keys()]).toEqual(['k']);
    expect(cookies.get('k')).toBe('a=b');
  });
});

describe('serializeCookie', () => {
  it('is HttpOnly and SameSite=Lax with the given path and lifetime', () => {
    expect(
      serializeCookie('eh_session', 'tok', { maxAgeSeconds: 60, path: '/api/v1', secure: false }),
    ).toBe('eh_session=tok; Max-Age=60; Path=/api/v1; HttpOnly; SameSite=Lax');
  });

  it('adds Secure only when asked', () => {
    const secure = serializeCookie('n', 'v', { maxAgeSeconds: 1, path: '/', secure: true });

    expect(secure.endsWith('; Secure')).toBe(true);
  });

  it('encodes the value and never writes a negative or fractional Max-Age', () => {
    expect(
      serializeCookie('n', 'a b;c', { maxAgeSeconds: 10.9, path: '/', secure: false }),
    ).toContain('n=a%20b%3Bc; Max-Age=10;');
    expect(serializeCookie('n', '', { maxAgeSeconds: -5, path: '/', secure: false })).toContain(
      'Max-Age=0;',
    );
  });
});
