import { z } from 'zod';

/**
 * Browser-side configuration from `import.meta.env` (only VITE_* variables exist there).
 * Validated once at startup; other modules import `env` instead of reading import.meta.env.
 */
/** `KEY=` in a .env file yields "", which should mean "not set". */
const optionalNonEmpty = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
  z.string().trim().min(1).optional(),
);

const envSchema = z.object({
  // Public OAuth client ID (not a secret). Unset = no "Continue with Google" button.
  VITE_GOOGLE_CLIENT_ID: optionalNonEmpty,
  VITE_API_BASE_URL: z
    .url({ protocol: /^https?$/ })
    .default('http://localhost:3000/api/v1')
    // A trailing slash would produce "//vocabularies" when paths are appended.
    .transform((url) => url.replace(/\/+$/, '')),
});

function loadEnv() {
  const result = envSchema.safeParse(import.meta.env);
  if (!result.success) {
    throw new Error(`Invalid WebApp environment (.env.local):\n${z.prettifyError(result.error)}`);
  }
  return Object.freeze(result.data);
}

export const env = loadEnv();
