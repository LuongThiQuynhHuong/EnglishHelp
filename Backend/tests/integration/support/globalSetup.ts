import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import { resolveTestDatabaseUrl } from './testDatabaseUrl.js';

const PRISMA_CLI = fileURLToPath(
  new URL('../../../node_modules/prisma/build/index.js', import.meta.url),
);

/**
 * Runs once before all integration tests: applies the committed migrations to the test
 * database (`prisma migrate deploy` never generates or resets anything).
 * DATABASE_URL is passed explicitly; prisma.config.ts does not override variables already set.
 */
export default function setup(): void {
  const databaseUrl = resolveTestDatabaseUrl();
  try {
    execFileSync(process.execPath, [PRISMA_CLI, 'migrate', 'deploy'], {
      env: { ...process.env, DATABASE_URL: databaseUrl },
      stdio: 'pipe',
    });
  } catch (error) {
    const output = (error as { stdout?: Buffer; stderr?: Buffer }).stderr?.toString() ?? '';
    throw new Error(
      `Applying migrations to the test database failed. Is PostgreSQL running (npm run db:up)?\n${output}`,
      { cause: error },
    );
  }
}
