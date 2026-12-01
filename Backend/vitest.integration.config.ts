import { defineConfig } from 'vitest/config';

import { resolveTestDatabaseUrl } from './tests/integration/support/testDatabaseUrl.js';

/**
 * Integration tests: the real Express app (in-process, via Supertest) against the real
 * PostgreSQL TEST database. Requires `npm run db:up`.
 *
 * Files run one after another because they share one database; each file resets the tables
 * it uses in `beforeEach`/`beforeAll`.
 */
export default defineConfig({
  test: {
    include: ['tests/integration/**/*.int.test.ts'],
    environment: 'node',
    globalSetup: ['./tests/integration/support/globalSetup.ts'],
    fileParallelism: false,
    env: {
      NODE_ENV: 'test',
      DATABASE_URL: resolveTestDatabaseUrl(),
    },
    testTimeout: 15_000,
    hookTimeout: 30_000,
  },
});
