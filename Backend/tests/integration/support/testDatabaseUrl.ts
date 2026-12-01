import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseEnv } from 'node:util';

const ENV_FILE = fileURLToPath(new URL('../../../.env', import.meta.url));

/**
 * The integration-test database URL: TEST_DATABASE_URL from the shell, else from Backend/.env.
 *
 * Safety: tests TRUNCATE tables, so the database name MUST end in `_test`. This guard is what
 * keeps a misconfigured run from wiping development data.
 */
export function resolveTestDatabaseUrl(): string {
  const fromFile = existsSync(ENV_FILE)
    ? (parseEnv(readFileSync(ENV_FILE, 'utf8')) as Record<string, string | undefined>)
        .TEST_DATABASE_URL
    : undefined;
  const url = process.env.TEST_DATABASE_URL ?? fromFile;

  if (url === undefined || url === '') {
    throw new Error(
      'TEST_DATABASE_URL is not set. Add it to Backend/.env (see .env.example) before running integration tests.',
    );
  }
  if (!new URL(url).pathname.endsWith('_test')) {
    throw new Error(
      `Refusing to run integration tests: database name in "${url}" must end in _test.`,
    );
  }
  return url;
}
