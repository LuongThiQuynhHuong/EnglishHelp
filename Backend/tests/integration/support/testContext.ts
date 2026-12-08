import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import type { Express } from 'express';
import request from 'supertest';

import { createApp } from '../../../src/app.js';
import { createLogger } from '../../../src/lib/logger.js';
import { createPrismaClient, type PrismaClient } from '../../../src/lib/prisma.js';
import type { GoogleIdentity, GoogleVerifier } from '../../../src/modules/auth/googleVerifier.js';
import { createLocalImageStorage } from '../../../src/modules/images/localImageStorage.js';
import { AppError } from '../../../src/shared/errors/AppError.js';

/** The browser origin the test app allows via CORS. */
export const TEST_ALLOWED_ORIGIN = 'http://localhost:5173';

/** Small upload limits so "too large" can be tested without megabytes of data. */
export const TEST_IMAGE_MAX_BYTES = 64 * 1024;
export const TEST_BACKUP_MAX_BYTES = 1024 * 1024;

/** Session settings of the test app; tests read the cookie by this name. */
export const TEST_SESSION_COOKIE_NAME = 'eh_test_session';
export const TEST_SESSION_TTL_DAYS = 30;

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
 * A Google credential for tests: the identity it stands for, as JSON. The fake verifier below
 * reads it back, so tests choose who "Google" says is signing in without any network or keys.
 * (Verifying real tokens is covered by googleVerifier.test.ts.)
 */
export function googleCredential(identity: Partial<GoogleIdentity> = {}): string {
  const full: GoogleIdentity = {
    sub: 'google-sub-ann',
    email: 'ann@example.test',
    emailVerified: true,
    ...identity,
  };
  return JSON.stringify(full);
}

export const TEST_GOOGLE_FORGED_CREDENTIAL = 'forged-token';

const fakeGoogleVerifier: GoogleVerifier = {
  verify(credential) {
    try {
      return Promise.resolve(JSON.parse(credential) as GoogleIdentity);
    } catch {
      return Promise.reject(new AppError('GOOGLE_TOKEN_INVALID'));
    }
  },
};

export interface TestContextOptions {
  /** Default true. False builds the app as if GOOGLE_CLIENT_ID were not set. */
  googleEnabled?: boolean;
}

/**
 * The real app wired to the test database (DATABASE_URL is set to the test database by
 * vitest.integration.config.ts) and a fresh temporary image folder. One per test file.
 */
export function createTestContext(
  databaseUrl = requireDatabaseUrl(),
  { googleEnabled = true }: TestContextOptions = {},
): TestContext {
  const prisma = createPrismaClient(databaseUrl);
  const imageDir = mkdtempSync(join(tmpdir(), 'englishhelper-images-'));
  const app = createApp({
    config: {
      corsOrigins: [TEST_ALLOWED_ORIGIN],
      imageMaxBytes: TEST_IMAGE_MAX_BYTES,
      backupMaxBytes: TEST_BACKUP_MAX_BYTES,
      sessionTtlDays: TEST_SESSION_TTL_DAYS,
      sessionCookieName: TEST_SESSION_COOKIE_NAME,
      secureCookies: false,
    },
    logger: createLogger('test'),
    prisma,
    imageStorage: createLocalImageStorage(imageDir),
    googleVerifier: googleEnabled ? fakeGoogleVerifier : null,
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
 * Restores the empty, freshly-migrated state: no accounts, sessions, vocabulary, submissions or
 * settings (settings rows are created per user on first use). CASCADE also empties every table
 * that references `users`, including rows that have no owner.
 * Raw SQL is fine here: tests are not bound by the "only repositories call Prisma" rule.
 */
export async function resetDatabase(prisma: PrismaClient): Promise<void> {
  await prisma.$executeRaw`TRUNCATE TABLE users CASCADE`;
}

/** supertest agent that keeps cookies between requests, like a browser tab. */
export type TestAgent = ReturnType<typeof request.agent>;

export interface TestUser {
  id: string;
  email: string;
  password: string;
  /** Signed in: sends the session cookie on every request. */
  agent: TestAgent;
}

export const TEST_PASSWORD = 'correct horse battery staple';

/**
 * Registers an account through the real API and returns an agent that is signed in as it.
 * Note the FIRST account of an empty database adopts rows that have no owner, so create the user
 * before inserting rows directly, and give those rows `userId: user.id`.
 */
export async function signIn(
  app: Express,
  email = 'ann@example.test',
  password = TEST_PASSWORD,
): Promise<TestUser> {
  const agent = request.agent(app);
  const response = await agent.post('/api/v1/auth/register').send({ email, password }).expect(201);
  const { id } = (response.body as { data: { id: string } }).data;
  return { id, email, password, agent };
}

function requireDatabaseUrl(): string {
  const url = process.env.DATABASE_URL;
  if (url === undefined || !new URL(url).pathname.endsWith('_test')) {
    throw new Error('DATABASE_URL must point at the *_test database during integration tests.');
  }
  return url;
}
