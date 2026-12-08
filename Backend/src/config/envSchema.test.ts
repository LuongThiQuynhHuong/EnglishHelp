import { describe, expect, it } from 'vitest';

import { parseEnv } from './envSchema.js';

const DATABASE_URL = 'postgresql://user:pass@localhost:5432/englishhelper';

describe('parseEnv', () => {
  it('applies loopback-only defaults when only DATABASE_URL is set', () => {
    const result = parseEnv({ DATABASE_URL });

    expect(result).toEqual({
      ok: true,
      env: {
        NODE_ENV: 'development',
        HOST: '127.0.0.1',
        PORT: 3000,
        DATABASE_URL,
        CORS_ORIGINS: ['http://localhost:5173'],
        IMAGE_STORAGE_DIR: 'storage/images',
        IMAGE_MAX_BYTES: 5 * 1024 * 1024,
        BACKUP_MAX_BYTES: 100 * 1024 * 1024,
        SESSION_TTL_DAYS: 30,
        SESSION_COOKIE_NAME: 'eh_session',
      },
    });
  });

  it('accepts a custom session lifetime and cookie name, and rejects invalid ones', () => {
    const result = parseEnv({ DATABASE_URL, SESSION_TTL_DAYS: '7', SESSION_COOKIE_NAME: 'my-app' });

    expect(result.ok && [result.env.SESSION_TTL_DAYS, result.env.SESSION_COOKIE_NAME]).toEqual([
      7,
      'my-app',
    ]);
    expect(parseEnv({ DATABASE_URL, SESSION_TTL_DAYS: '0' }).ok).toBe(false);
    expect(parseEnv({ DATABASE_URL, SESSION_TTL_DAYS: '366' }).ok).toBe(false);
    expect(parseEnv({ DATABASE_URL, SESSION_COOKIE_NAME: 'bad name;' }).ok).toBe(false);
  });

  it('accepts a custom backup size limit up to 1 GB', () => {
    const result = parseEnv({ DATABASE_URL, BACKUP_MAX_BYTES: '2097152' });

    expect(result.ok && result.env.BACKUP_MAX_BYTES).toBe(2097152);
    expect(parseEnv({ DATABASE_URL, BACKUP_MAX_BYTES: String(1025 * 1024 * 1024) }).ok).toBe(false);
  });

  it('accepts a custom image folder and size limit, but caps the limit', () => {
    const result = parseEnv({
      DATABASE_URL,
      IMAGE_STORAGE_DIR: 'D:/data/img',
      IMAGE_MAX_BYTES: '1048576',
    });

    expect(result.ok && [result.env.IMAGE_STORAGE_DIR, result.env.IMAGE_MAX_BYTES]).toEqual([
      'D:/data/img',
      1048576,
    ]);
    expect(parseEnv({ DATABASE_URL, IMAGE_MAX_BYTES: String(21 * 1024 * 1024) }).ok).toBe(false);
  });

  it('coerces PORT from a string', () => {
    const result = parseEnv({ DATABASE_URL, PORT: '4000' });

    expect(result.ok && result.env.PORT).toBe(4000);
  });

  it.each([['0'], ['65536'], ['3000.5'], ['abc']])('rejects invalid PORT %s', (port) => {
    const result = parseEnv({ DATABASE_URL, PORT: port });

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.message).toContain('PORT');
  });

  it('rejects an unknown NODE_ENV', () => {
    expect(parseEnv({ DATABASE_URL, NODE_ENV: 'staging' }).ok).toBe(false);
  });

  it('returns a frozen object so configuration cannot be mutated at runtime', () => {
    const result = parseEnv({ DATABASE_URL });

    expect(result.ok && Object.isFrozen(result.env)).toBe(true);
  });

  describe('DATABASE_URL', () => {
    it('is required', () => {
      const result = parseEnv({});

      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.message).toContain('DATABASE_URL');
    });

    it.each([['postgres://u:p@localhost/db'], ['postgresql://u:p@localhost:5432/db']])(
      'accepts %s',
      (url) => {
        expect(parseEnv({ DATABASE_URL: url }).ok).toBe(true);
      },
    );

    it('rejects non-PostgreSQL URLs', () => {
      expect(parseEnv({ DATABASE_URL: 'mysql://u:p@localhost/db' }).ok).toBe(false);
    });
  });

  describe('CORS_ORIGINS', () => {
    it('splits a comma-separated list and trims entries', () => {
      const result = parseEnv({
        DATABASE_URL,
        CORS_ORIGINS: 'http://localhost:5173, https://localhost:5173 ,',
      });

      expect(result.ok && result.env.CORS_ORIGINS).toEqual([
        'http://localhost:5173',
        'https://localhost:5173',
      ]);
    });

    it.each([['http://localhost:5173/'], ['http://localhost:5173/app'], ['localhost:5173'], ['']])(
      'rejects %j (not an exact origin, or empty)',
      (value) => {
        expect(parseEnv({ DATABASE_URL, CORS_ORIGINS: value }).ok).toBe(false);
      },
    );
  });

  describe('GOOGLE_CLIENT_ID', () => {
    it('is optional: unset or empty means Google sign-in is off', () => {
      const unset = parseEnv({ DATABASE_URL });
      const empty = parseEnv({ DATABASE_URL, GOOGLE_CLIENT_ID: '  ' });

      expect(unset.ok && unset.env.GOOGLE_CLIENT_ID).toBeUndefined();
      expect(empty.ok && empty.env.GOOGLE_CLIENT_ID).toBeUndefined();
    });

    it('is read trimmed when set', () => {
      const result = parseEnv({
        DATABASE_URL,
        GOOGLE_CLIENT_ID: ' abc.apps.googleusercontent.com ',
      });

      expect(result.ok && result.env.GOOGLE_CLIENT_ID).toBe('abc.apps.googleusercontent.com');
    });
  });

  describe('HTTPS certificate paths', () => {
    it('accepts both paths together', () => {
      const result = parseEnv({
        DATABASE_URL,
        HTTPS_CERT_PATH: 'certs/a.pem',
        HTTPS_KEY_PATH: 'certs/a-key.pem',
      });

      expect(result.ok && [result.env.HTTPS_CERT_PATH, result.env.HTTPS_KEY_PATH]).toEqual([
        'certs/a.pem',
        'certs/a-key.pem',
      ]);
    });

    it('rejects only one of the two', () => {
      const result = parseEnv({ DATABASE_URL, HTTPS_CERT_PATH: 'certs/a.pem' });

      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.message).toContain('both');
    });

    it('treats empty values (KEY= in .env) as not set', () => {
      const result = parseEnv({ DATABASE_URL, HTTPS_CERT_PATH: '', HTTPS_KEY_PATH: '  ' });

      expect(result.ok && result.env.HTTPS_CERT_PATH).toBeUndefined();
    });
  });
});
