import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { defineConfig } from 'prisma/config';

/**
 * Prisma 7 CLI configuration (migrate, generate, seed, studio).
 *
 * Prisma 7 no longer reads `.env` on its own. We load it with Node's built-in loader, which
 * never overrides variables that are already set. That matters: the integration-test setup
 * runs `prisma migrate deploy` with DATABASE_URL pointing at the TEST database, and that value
 * must win over the development URL in `.env`.
 *
 * `datasource.url` may be undefined: `prisma generate` does not need a database, so a fresh
 * clone can install (postinstall runs generate) before `.env` exists.
 */
const envFile = fileURLToPath(new URL('.env', import.meta.url));
if (existsSync(envFile)) {
  process.loadEnvFile(envFile);
}

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx prisma/seed.ts',
  },
  datasource: {
    url: process.env.DATABASE_URL,
  },
});
