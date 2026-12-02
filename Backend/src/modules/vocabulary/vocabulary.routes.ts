import { Router, type RequestHandler } from 'express';

import type { VocabularyController } from './vocabulary.controller.js';

/**
 * /api/v1/vocabularies — contracts in Backend/AI/Features/vocabulary.md and images.md.
 * `imageUpload` (multipart parser) runs only on the image route; every other route is JSON.
 */
export function createVocabularyRouter(
  controller: VocabularyController,
  imageUpload: RequestHandler,
): Router {
  const router = Router();
  router.get('/', controller.list);
  router.post('/', controller.create);
  router.get('/:id', controller.get);
  router.patch('/:id', controller.update);
  router.delete('/:id', controller.remove);
  router.put('/:id/image', imageUpload, controller.setImage);
  router.delete('/:id/image', controller.removeImage);
  return router;
}
