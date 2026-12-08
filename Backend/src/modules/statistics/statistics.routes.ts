import { Router } from 'express';

import { getUserId } from '../../shared/http/currentUser.js';
import { sendData } from '../../shared/http/response.js';

import type { StatisticsService } from './statistics.service.js';

/** /api/v1/statistics — contract in Backend/AI/Features/statistics.md. */
export function createStatisticsRouter(service: StatisticsService): Router {
  const router = Router();
  router.get('/overview', async (_req, res) => {
    const overview = await service.overview(getUserId(res));
    sendData(res, {
      totalWords: overview.totalWords,
      reviewedWords: overview.reviewedWords,
      unreviewedWords: overview.unreviewedWords,
      mostMistaken: overview.mostMistaken.map((word) => ({
        ...word,
        lastReviewedAt: word.lastReviewedAt?.toISOString() ?? null,
      })),
      recentlyAdded: overview.recentlyAdded.map((word) => ({
        ...word,
        createdAt: word.createdAt.toISOString(),
      })),
    });
  });
  return router;
}
