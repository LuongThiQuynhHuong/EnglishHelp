import { z } from 'zod';

import {
  BACKUP_MAX_BYTES_LIMIT,
  DEFAULT_BACKUP_MAX_BYTES,
  DEFAULT_IMAGE_MAX_BYTES,
  DEFAULT_SESSION_COOKIE_NAME,
  DEFAULT_SESSION_TTL_DAYS,
  IMAGE_MAX_BYTES_LIMIT,
  SESSION_TTL_DAYS_MAX,
} from './constants.js';

/**
 * Environment schema, kept pure (no `process.env` access, no exiting), so it can be unit-tested.
 * `env.ts` applies it to the real process environment at startup.
 */

/** `KEY=` in a .env file yields "", which should mean "not set". */
const optionalNonEmpty = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
  z.string().trim().min(1).optional(),
);

/** One browser origin: scheme://host[:port], no path, no trailing slash (CORS compares exactly). */
const origin = z.url({ protocol: /^https?$/ }).refine((value) => new URL(value).origin === value, {
  error: 'Must be an origin like http://localhost:5173 (no path or trailing slash)',
});

export const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    // Loopback by default: the API is meant for local use, so it must not be reachable from
    // other machines unless the developer opts in deliberately.
    HOST: z.string().trim().min(1).default('127.0.0.1'),
    PORT: z.coerce.number().int().min(1).max(65_535).default(3000),
    DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
    CORS_ORIGINS: z
      .string()
      .default('http://localhost:5173')
      .transform((value) =>
        value
          .split(',')
          .map((entry) => entry.trim())
          .filter((entry) => entry !== ''),
      )
      .pipe(z.array(origin).min(1)),
    HTTPS_CERT_PATH: optionalNonEmpty,
    HTTPS_KEY_PATH: optionalNonEmpty,
    // Relative paths are resolved against the Backend folder (see server.ts).
    IMAGE_STORAGE_DIR: z.string().trim().min(1).default('storage/images'),
    IMAGE_MAX_BYTES: z.coerce
      .number()
      .int()
      .min(1)
      .max(IMAGE_MAX_BYTES_LIMIT)
      .default(DEFAULT_IMAGE_MAX_BYTES),
    // The whole import file is held in memory while it is validated (local, single user).
    BACKUP_MAX_BYTES: z.coerce
      .number()
      .int()
      .min(1)
      .max(BACKUP_MAX_BYTES_LIMIT)
      .default(DEFAULT_BACKUP_MAX_BYTES),
    // Login session lifetime in days, and the name of the HttpOnly session cookie.
    SESSION_TTL_DAYS: z.coerce
      .number()
      .int()
      .min(1)
      .max(SESSION_TTL_DAYS_MAX)
      .default(DEFAULT_SESSION_TTL_DAYS),
    SESSION_COOKIE_NAME: z
      .string()
      .trim()
      // RFC 6265 cookie-name token characters only.
      .regex(/^[A-Za-z0-9_-]+$/)
      .default(DEFAULT_SESSION_COOKIE_NAME),
    // OAuth Web client ID from Google Cloud. Unset = "Sign in with Google" is switched off
    // (the endpoint answers GOOGLE_NOT_CONFIGURED). It is public, not a secret.
    GOOGLE_CLIENT_ID: optionalNonEmpty,
  })
  .superRefine((value, ctx) => {
    // A certificate without its key (or vice versa) is always a mistake.
    if ((value.HTTPS_CERT_PATH === undefined) !== (value.HTTPS_KEY_PATH === undefined)) {
      ctx.addIssue({
        code: 'custom',
        path: ['HTTPS_CERT_PATH'],
        message: 'Set both HTTPS_CERT_PATH and HTTPS_KEY_PATH, or neither',
      });
    }
  });

export type Env = z.infer<typeof envSchema>;

export type EnvParseResult = { ok: true; env: Env } | { ok: false; message: string };

export function parseEnv(source: Record<string, string | undefined>): EnvParseResult {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    return { ok: false, message: z.prettifyError(result.error) };
  }
  return { ok: true, env: Object.freeze(result.data) };
}
