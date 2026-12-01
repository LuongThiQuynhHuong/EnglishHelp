import type { Express } from 'express';

import { createApp } from '../../../src/app.js';
import { DEFAULT_REVIEW_GROUP_SIZE } from '../../../src/config/constants.js';
import { createLogger } from '../../../src/lib/logger.js';
import { createPrismaClient, type PrismaClient } from '../../../src/lib/prisma.js';

/** The browser origin the test app allows via CORS. */
export const TEST_ALLOWED_ORIGIN = 'http://localhost:5173';

export interface TestContext {
  app: Express;
  prisma: PrismaClient;
}

/**
 * The real app wired to the test database (DATABASE_URL is set to the test database by
 * vitest.integration.config.ts). Create one per test file and disconnect it in afterAll.
 */
export function createTestContext(databaseUrl = requireDatabaseUrl()): TestContext {
  const prisma = createPrismaClient(databaseUrl);
  const app = createApp({
    config: { corsOrigins: [TEST_ALLOWED_ORIGIN] },
    logger: createLogger('test'),
    prisma,
  });
  return { app, prisma };
}

/**
 * Restores the empty, freshly-migrated state: no vocabulary, no submissions, default settings.
 * Raw SQL is fine here: tests are not bound by the "only repositories call Prisma" rule.
 */
export async function resetDatabase(prisma: PrismaClient): Promise<void> {
  await prisma.$executeRaw`TRUNCATE TABLE vocabularies, review_submissions`;
  await prisma.appSettings.upsert({
    where: { id: 1 },
    create: { id: 1 },
    update: { language: 'en', reviewGroupSize: DEFAULT_REVIEW_GROUP_SIZE },
  });
}

function requireDatabaseUrl(): string {
  const url = process.env.DATABASE_URL;
  if (url === undefined || !new URL(url).pathname.endsWith('_test')) {
    throw new Error('DATABASE_URL must point at the *_test database during integration tests.');
  }
  return url;
}
