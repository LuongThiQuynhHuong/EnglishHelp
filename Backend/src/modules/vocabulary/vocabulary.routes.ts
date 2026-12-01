import { Router } from 'express';

import type { VocabularyController } from './vocabulary.controller.js';

/** /api/v1/vocabularies — contract in Backend/AI/Features/vocabulary.md. */
export function createVocabularyRouter(controller: VocabularyController): Router {
  const router = Router();
  router.get('/', controller.list);
  router.post('/', controller.create);
  router.get('/:id', controller.get);
  router.patch('/:id', controller.update);
  router.delete('/:id', controller.remove);
  return router;
}
