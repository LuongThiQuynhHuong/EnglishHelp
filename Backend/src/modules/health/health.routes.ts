import { Router } from 'express';

import { AppError } from '../../shared/errors/AppError.js';
import { sendData } from '../../shared/http/response.js';

import type { HealthService } from './health.service.js';

/**
 * GET /health → 200 { data: { status: 'ok', database: 'up', time } }
 *             → 503 { error: { code: 'DATABASE_UNAVAILABLE', details: { report } } }
 * Too small for a separate controller file; the handler only maps the report to HTTP.
 */
export function createHealthRouter(healthService: HealthService): Router {
  const router = Router();

  router.get('/', async (_req, res) => {
    const report = await healthService.check();
    if (report.database === 'down') {
      throw new AppError('DATABASE_UNAVAILABLE', 'Database is unavailable', { ...report });
    }
    sendData(res, report);
  });

  return router;
}
