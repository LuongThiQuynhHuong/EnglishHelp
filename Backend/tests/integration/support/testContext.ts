import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import type { Express } from 'express';

import { createApp } from '../../../src/app.js';
import { DEFAULT_REVIEW_GROUP_SIZE } from '../../../src/config/constants.js';
import { createLogger } from '../../../src/lib/logger.js';
import { createPrismaClient, type PrismaClient } from '../../../src/lib/prisma.js';
import { createLocalImageStorage } from '../../../src/modules/images/localImageStorage.js';

/** The browser origin the test app allows via CORS. */
export const TEST_ALLOWED_ORIGIN = 'http://localhost:5173';

/** Small upload limits so "too large" can be tested without megabytes of data. */
export const TEST_IMAGE_MAX_BYTES = 64 * 1024;
export const TEST_BACKUP_MAX_BYTES = 1024 * 1024;

export interface TestContext {
  app: Express;
  prisma: PrismaClient;
  /** Temporary image folder for this context (deleted by `dispose`). */
  imageDir: string;
  /** File names currently in the image folder. */
  storedImages: () => string[];
  /** Deletes every file in the image folder (use with resetDatabase in beforeEach). */
  clearImages: () => void;
  /** Disconnects the database and deletes the temporary image folder. Call in afterAll. */
  dispose: () => Promise<void>;
}

/**
 * The real app wired to the test database (DATABASE_URL is set to the test database by
 * vitest.integration.config.ts) and a fresh temporary image folder. One per test file.
 */
export function createTestContext(databaseUrl = requireDatabaseUrl()): TestContext {
  const prisma = createPrismaClient(databaseUrl);
  const imageDir = mkdtempSync(join(tmpdir(), 'englishhelper-images-'));
  const app = createApp({
    config: {
      corsOrigins: [TEST_ALLOWED_ORIGIN],
      imageMaxBytes: TEST_IMAGE_MAX_BYTES,
      backupMaxBytes: TEST_BACKUP_MAX_BYTES,
    },
    logger: createLogger('test'),
    prisma,
    imageStorage: createLocalImageStorage(imageDir),
  });
  return {
    app,
    prisma,
    imageDir,
    storedImages: () => readdirSync(imageDir).sort(),
    clearImages: () => {
      for (const file of readdirSync(imageDir)) rmSync(join(imageDir, file), { force: true });
    },
    dispose: async () => {
      await prisma.$disconnect();
      rmSync(imageDir, { recursive: true, force: true });
    },
  };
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
