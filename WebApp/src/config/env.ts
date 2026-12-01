import { z } from 'zod';

/**
 * Browser-side configuration from `import.meta.env` (only VITE_* variables exist there).
 * Validated once at startup; other modules import `env` instead of reading import.meta.env.
 */
const envSchema = z.object({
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
