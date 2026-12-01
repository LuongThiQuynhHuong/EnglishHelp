import { parseEnv } from './envSchema.js';

export type { Env } from './envSchema.js';

/**
 * Single source of truth for runtime configuration.
 *
 * Why: every setting is read from `process.env` once, validated (see `envSchema.ts`), and
 * exported as a typed, frozen object. A bad `.env` makes the process fail fast at startup with
 * a clear message, instead of failing later inside a request. Other modules import `env`; they
 * never read `process.env` directly.
 */
function loadEnv() {
  const result = parseEnv(process.env);
  if (!result.ok) {
    // The logger depends on env, so plain stderr is the only safe channel at this point.
    // eslint-disable-next-line no-console
    console.error(`Invalid environment configuration:\n${result.message}`);
    process.exit(1);
  }
  return result.env;
}

export const env = loadEnv();
