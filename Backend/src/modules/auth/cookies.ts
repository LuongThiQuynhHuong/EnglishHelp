/**
 * Minimal Cookie header handling (RFC 6265), enough for one session cookie. Written by hand
 * because adding cookie-parser for ~20 lines would be a dependency without a reason.
 */

/** Parses a `Cookie` request header. The first occurrence of a name wins. */
export function parseCookieHeader(header: string | undefined): Map<string, string> {
  const cookies = new Map<string, string>();
  if (header === undefined) return cookies;

  for (const part of header.split(';')) {
    const separator = part.indexOf('=');
    if (separator === -1) continue;
    const name = part.slice(0, separator).trim();
    if (name === '' || cookies.has(name)) continue;
    cookies.set(name, decodeValue(part.slice(separator + 1).trim()));
  }
  return cookies;
}

export interface CookieOptions {
  /** Seconds until the browser drops the cookie; 0 removes it immediately. */
  maxAgeSeconds: number;
  path: string;
  secure: boolean;
}

/** A `Set-Cookie` value: always HttpOnly (scripts cannot read it) and SameSite=Lax (CSRF). */
export function serializeCookie(name: string, value: string, options: CookieOptions): string {
  const parts = [
    `${name}=${encodeURIComponent(value)}`,
    `Max-Age=${String(Math.max(0, Math.floor(options.maxAgeSeconds)))}`,
    `Path=${options.path}`,
    'HttpOnly',
    'SameSite=Lax',
  ];
  if (options.secure) parts.push('Secure');
  return parts.join('; ');
}

function decodeValue(value: string): string {
  const unquoted = value.startsWith('"') && value.endsWith('"') ? value.slice(1, -1) : value;
  try {
    return decodeURIComponent(unquoted);
  } catch {
    // Not percent-encoded by us; it will not match any token.
    return unquoted;
  }
}
