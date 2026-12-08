import { readFileSync } from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import type { Express } from 'express';

import { createApp } from './app.js';
import { API_PREFIX, HEALTH_DB_TIMEOUT_MS, SHUTDOWN_TIMEOUT_MS } from './config/constants.js';
import { env, type Env } from './config/env.js';
import { createLogger, type Logger } from './lib/logger.js';
import { createPrismaClient } from './lib/prisma.js';
import { createHealthRepository } from './modules/health/health.repository.js';
import { createGoogleVerifier } from './modules/auth/googleVerifier.js';
import { createHealthService } from './modules/health/health.service.js';
import { createLocalImageStorage } from './modules/images/localImageStorage.js';

/**
 * Composition root and process entry point: the only module that reads `env` and creates the
 * real dependencies (logger, database client, image storage), then starts HTTP(S) and handles
 * shutdown.
 */

/** The Backend folder (parent of src/ in dev, of dist/ when built): base for relative paths. */
const BACKEND_ROOT = fileURLToPath(new URL('..', import.meta.url));

const logger = createLogger(env.NODE_ENV);
const prisma = createPrismaClient(env.DATABASE_URL);
const imageStorage = createLocalImageStorage(resolve(BACKEND_ROOT, env.IMAGE_STORAGE_DIR));
const app = createApp({
  config: {
    corsOrigins: env.CORS_ORIGINS,
    imageMaxBytes: env.IMAGE_MAX_BYTES,
    backupMaxBytes: env.BACKUP_MAX_BYTES,
    sessionTtlDays: env.SESSION_TTL_DAYS,
    sessionCookieName: env.SESSION_COOKIE_NAME,
    // Secure cookies need HTTPS: on plain-HTTP localhost development the browser would drop them.
    secureCookies:
      env.NODE_ENV === 'production' ||
      (env.HTTPS_CERT_PATH !== undefined && env.HTTPS_KEY_PATH !== undefined),
  },
  logger,
  prisma,
  imageStorage,
  googleVerifier:
    env.GOOGLE_CLIENT_ID === undefined
      ? null
      : createGoogleVerifier({
          clientId: env.GOOGLE_CLIENT_ID,
          fetchImpl: fetch,
          now: () => new Date(),
          logger,
        }),
});

const { server, protocol } = createHttpServer(app, env, logger);

server.on('error', (error) => {
  logger.fatal({ err: error }, 'HTTP server failed to start');
  process.exit(1);
});

server.listen(env.PORT, env.HOST, () => {
  const baseUrl = `${protocol}://${env.HOST}:${String(env.PORT)}`;
  logger.info(
    `English Helper API listening on ${baseUrl} (health: ${baseUrl}${API_PREFIX}/health)`,
  );
  void reportDatabaseStatus();
});

/** Plain HTTP by default; HTTPS when both certificate paths are configured. */
function createHttpServer(
  expressApp: Express,
  config: Env,
  log: Logger,
): { server: http.Server; protocol: 'http' | 'https' } {
  if (config.HTTPS_CERT_PATH === undefined || config.HTTPS_KEY_PATH === undefined) {
    return { server: http.createServer(expressApp), protocol: 'http' };
  }
  try {
    const credentials = {
      cert: readFileSync(config.HTTPS_CERT_PATH),
      key: readFileSync(config.HTTPS_KEY_PATH),
    };
    return { server: https.createServer(credentials, expressApp), protocol: 'https' };
  } catch (error) {
    log.fatal(
      { err: error },
      'Cannot read HTTPS_CERT_PATH / HTTPS_KEY_PATH. Fix the paths or remove both to use HTTP.',
    );
    process.exit(1);
  }
}

/**
 * The API starts even when PostgreSQL is down (clients then get 503 + Retry), but the
 * developer should see the problem immediately in the console.
 */
async function reportDatabaseStatus(): Promise<void> {
  const healthService = createHealthService({
    repository: createHealthRepository(prisma),
    timeoutMs: HEALTH_DB_TIMEOUT_MS,
  });
  const report = await healthService.check();
  if (report.database === 'up') {
    logger.info('Database connection OK');
  } else {
    logger.warn(
      'Database is unreachable. Is PostgreSQL running (`npm run db:up`) and DATABASE_URL correct?',
    );
  }
}

// Graceful shutdown: stop accepting connections, let in-flight requests finish, close the DB
// pool, then exit. A timer forces exit if something hangs.
let shuttingDown = false;

function shutdown(signal: NodeJS.Signals): void {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info(`${signal} received, shutting down`);

  setTimeout(() => {
    logger.error('Shutdown timed out, forcing exit');
    process.exit(1);
  }, SHUTDOWN_TIMEOUT_MS).unref();

  server.close(() => {
    prisma.$disconnect().then(
      () => process.exit(0),
      (error: unknown) => {
        logger.error({ err: error }, 'Error while disconnecting from the database');
        process.exit(1);
      },
    );
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
