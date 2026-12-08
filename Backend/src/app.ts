import { randomUUID } from 'node:crypto';

import cors from 'cors';
import express, { Router, type Express } from 'express';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';

import {
  API_PREFIX,
  BACKUP_RECORD_COUNT_HEADER,
  BACKUP_UPLOAD_FIELD,
  HEALTH_DB_TIMEOUT_MS,
  IMAGE_UPLOAD_FIELD,
  JSON_BODY_LIMIT,
} from './config/constants.js';
import type { Logger } from './lib/logger.js';
import type { PrismaClient } from './lib/prisma.js';
import { errorHandler } from './middleware/errorHandler.js';
import { createFileUploadMiddleware } from './middleware/fileUpload.js';
import { notFoundHandler } from './middleware/notFound.js';
import { createOriginCheck } from './middleware/originCheck.js';
import { createRequireAuth } from './middleware/requireAuth.js';
import { createAuthController } from './modules/auth/auth.controller.js';
import { createAuthRepository } from './modules/auth/auth.repository.js';
import { createAuthRouter } from './modules/auth/auth.routes.js';
import { createAuthService } from './modules/auth/auth.service.js';
import type { GoogleVerifier } from './modules/auth/googleVerifier.js';
import { createSessionCookie } from './modules/auth/sessionCookie.js';
import { createBackupRepository } from './modules/backup/backup.repository.js';
import { createBackupRouter } from './modules/backup/backup.routes.js';
import { createBackupService } from './modules/backup/backup.service.js';
import { createHealthRepository } from './modules/health/health.repository.js';
import { createHealthRouter } from './modules/health/health.routes.js';
import { createHealthService } from './modules/health/health.service.js';
import type { ImageStorage } from './modules/images/imageStorage.js';
import { createImagesRouter } from './modules/images/images.routes.js';
import { createReviewController } from './modules/review/review.controller.js';
import { createReviewRepository } from './modules/review/review.repository.js';
import { createReviewRouter } from './modules/review/review.routes.js';
import { createReviewService } from './modules/review/review.service.js';
import { createSettingsRepository } from './modules/settings/settings.repository.js';
import { createSettingsRouter } from './modules/settings/settings.routes.js';
import { createStatisticsRepository } from './modules/statistics/statistics.repository.js';
import { createStatisticsRouter } from './modules/statistics/statistics.routes.js';
import { createStatisticsService } from './modules/statistics/statistics.service.js';
import { createVocabularyController } from './modules/vocabulary/vocabulary.controller.js';
import { createVocabularyRepository } from './modules/vocabulary/vocabulary.repository.js';
import { createVocabularyRouter } from './modules/vocabulary/vocabulary.routes.js';
import { createVocabularyService } from './modules/vocabulary/vocabulary.service.js';

export interface AppConfig {
  /** Exact browser origins allowed by CORS (from CORS_ORIGINS). */
  corsOrigins: readonly string[];
  /** Per-image upload limit in bytes (from IMAGE_MAX_BYTES). */
  imageMaxBytes: number;
  /** Import file limit in bytes (from BACKUP_MAX_BYTES). */
  backupMaxBytes: number;
  /** Login session lifetime in days (from SESSION_TTL_DAYS). */
  sessionTtlDays: number;
  /** Name of the HttpOnly session cookie (from SESSION_COOKIE_NAME). */
  sessionCookieName: string;
  /** Mark the session cookie Secure (HTTPS or production); browsers drop it on plain HTTP. */
  secureCookies: boolean;
}

export interface AppDependencies {
  config: AppConfig;
  logger: Logger;
  prisma: PrismaClient;
  imageStorage: ImageStorage;
  /** Verifies Google ID tokens; null switches "Sign in with Google" off (GOOGLE_NOT_CONFIGURED). */
  googleVerifier: GoogleVerifier | null;
}

/**
 * Builds the Express application WITHOUT listening on a port.
 *
 * Why a factory: everything the app needs is passed in (config, logger, database client, image
 * storage), so integration tests mount the real app in-process with a test database and a
 * temporary image folder, and nothing here reads `process.env`. `server.ts` is the composition
 * root that creates the real dependencies.
 *
 * Middleware order matters: security headers and CORS first, then request logging (so every
 * request gets an id), body parsing, routes, 404, and finally the central error handler.
 * Inside the API router: origin check, then public routes (health, auth), then `requireAuth`
 * in front of everything that touches a user's data.
 */
export function createApp(dependencies: AppDependencies): Express {
  const { config, logger } = dependencies;
  const app = express();
  app.disable('x-powered-by');

  app.use(helmet());
  app.use(
    cors({
      // Exact-match allowlist; other origins simply get no CORS headers, so browsers block them.
      origin: [...config.corsOrigins],
      // The session cookie travels with cross-origin requests from the WebApp (browsers refuse
      // credentials with a wildcard origin, so the exact allowlist above is required).
      credentials: true,
      methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE'],
      // Readable by the WebApp for the backup download (file name, record count).
      exposedHeaders: ['Content-Disposition', BACKUP_RECORD_COUNT_HEADER],
      maxAge: 600,
    }),
  );
  app.use(
    pinoHttp({
      logger,
      genReqId: (_req, res) => {
        const id = randomUUID();
        res.setHeader('X-Request-Id', id);
        return id;
      },
      customLogLevel: (_req, res, error) => {
        if (error !== undefined || res.statusCode >= 500) return 'error';
        if (res.statusCode >= 400) return 'warn';
        return 'info';
      },
      // Keep log lines short and free of headers/bodies.
      serializers: {
        req: (req: { id: unknown; method: unknown; url: unknown }) => ({
          id: req.id,
          method: req.method,
          url: req.url,
        }),
        res: (res: { statusCode: unknown }) => ({ statusCode: res.statusCode }),
      },
    }),
  );
  app.use(express.json({ limit: JSON_BODY_LIMIT }));

  app.use(API_PREFIX, createApiRouter(dependencies));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

/** All /api/v1 routes. Each feature module contributes one router. */
function createApiRouter({
  config,
  logger,
  prisma,
  imageStorage,
  googleVerifier,
}: AppDependencies): Router {
  const router = Router();

  // CSRF defense in depth; runs before anything else, including login.
  router.use(createOriginCheck(config.corsOrigins));

  const healthService = createHealthService({
    repository: createHealthRepository(prisma),
    timeoutMs: HEALTH_DB_TIMEOUT_MS,
  });
  router.use('/health', createHealthRouter(healthService));

  const sessionCookie = createSessionCookie({
    name: config.sessionCookieName,
    secure: config.secureCookies,
    now: () => new Date(),
  });
  const authService = createAuthService({
    repository: createAuthRepository(prisma),
    googleVerifier,
    sessionTtlDays: config.sessionTtlDays,
    now: () => new Date(),
    logger,
  });
  const requireAuth = createRequireAuth(authService, sessionCookie);
  router.use(
    '/auth',
    createAuthRouter(createAuthController(authService, sessionCookie), requireAuth),
  );

  // Everything below belongs to a signed-in user.
  router.use(requireAuth);

  const vocabularyRepository = createVocabularyRepository(prisma);
  const vocabularyService = createVocabularyService({
    repository: vocabularyRepository,
    imageStorage,
    maxImageBytes: config.imageMaxBytes,
    logger,
  });
  router.use(
    '/vocabularies',
    createVocabularyRouter(
      createVocabularyController(vocabularyService),
      createFileUploadMiddleware({
        field: IMAGE_UPLOAD_FIELD,
        maxBytes: config.imageMaxBytes,
        tooLargeCode: 'IMAGE_TOO_LARGE',
      }),
    ),
  );

  router.use(
    '/images',
    createImagesRouter(imageStorage, (userId, imageKey) =>
      vocabularyRepository.ownsImage(userId, imageKey),
    ),
  );

  const settingsRepository = createSettingsRepository(prisma);
  router.use('/settings', createSettingsRouter(settingsRepository));

  const reviewService = createReviewService({
    repository: createReviewRepository(prisma),
    settings: settingsRepository,
    now: () => new Date(),
    random: Math.random,
    logger,
  });
  router.use('/review', createReviewRouter(createReviewController(reviewService)));

  router.use(
    '/statistics',
    createStatisticsRouter(createStatisticsService(createStatisticsRepository(prisma))),
  );

  const backupService = createBackupService({
    repository: createBackupRepository(prisma),
    imageStorage,
    maxImageBytes: config.imageMaxBytes,
    now: () => new Date(),
    logger,
  });
  router.use(
    '/backup',
    createBackupRouter(
      backupService,
      createFileUploadMiddleware({
        field: BACKUP_UPLOAD_FIELD,
        maxBytes: config.backupMaxBytes,
        tooLargeCode: 'PAYLOAD_TOO_LARGE',
      }),
    ),
  );

  return router;
}
