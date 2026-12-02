import { Router } from 'express';

import type { ReviewController } from './review.controller.js';

/** /api/v1/review — contracts in Backend/AI/Features/review.md. */
export function createReviewRouter(controller: ReviewController): Router {
  const router = Router();
  router.get('/options', controller.options);
  router.post('/selections', controller.select);
  router.post('/submissions', controller.submit);
  return router;
}
