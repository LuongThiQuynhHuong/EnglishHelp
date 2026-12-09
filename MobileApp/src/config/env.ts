import { z } from 'zod';

/**
 * Build-time configuration from `.env` (only EXPO_PUBLIC_* variables are inlined into the bundle).
 * Validated once at startup; other modules import `env` instead of reading process.env.
 *
 * Expo inlines `process.env.EXPO_PUBLIC_X` only when written out literally like below, so the
 * variables are listed one by one instead of passing `process.env` to the schema.
 */

/** `KEY=` in a .env file yields "", which should mean "not set". */
const optionalNonEmpty = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
  z.string().trim().min(1).optional(),
);

const envSchema = z.object({
  // Public OAuth Web client ID (not a secret). Unset = no "Continue with Google" button.
  EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID: optionalNonEmpty,
  EXPO_PUBLIC_API_BASE_URL: z
    .url({ protocol: /^https?$/ })
    .default('http://localhost:3000/api/v1')
    // A trailing slash would produce "//vocabularies" when paths are appended.
    .transform((url) => url.replace(/\/+$/, '')),
});

export type Env = z.infer<typeof envSchema>;

export function parseEnv(raw: Record<string, string | undefined>): Env {
  const result = envSchema.safeParse(raw);
  if (!result.success) {
    throw new Error(`Invalid MobileApp environment (.env):\n${z.prettifyError(result.error)}`);
  }
  return Object.freeze(result.data);
}

export const env = parseEnv({
  EXPO_PUBLIC_API_BASE_URL: process.env.EXPO_PUBLIC_API_BASE_URL,
  EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
});
