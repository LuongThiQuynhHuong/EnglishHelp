import type { RequestHandler } from 'express';

import { sendData } from '../../shared/http/response.js';
import { getImageBaseUrl } from '../../shared/http/requestUrl.js';
import { withValidation } from '../../shared/http/validation.js';

import { toVocabularyDto } from './vocabulary.mapper.js';
import {
  createVocabularyBodySchema,
  listVocabularyQuerySchema,
  updateVocabularyBodySchema,
  vocabularyIdParamsSchema,
} from './vocabulary.schemas.js';
import type { VocabularyService } from './vocabulary.service.js';

export interface VocabularyController {
  list: RequestHandler;
  get: RequestHandler;
  create: RequestHandler;
  update: RequestHandler;
  remove: RequestHandler;
}

/** HTTP only: validated input → service → DTO in the response envelope. */
export function createVocabularyController(service: VocabularyService): VocabularyController {
  return {
    list: withValidation({ query: listVocabularyQuerySchema }, async ({ query }, req, res) => {
      const { items, meta } = await service.list(query);
      const imageBaseUrl = getImageBaseUrl(req);
      sendData(
        res,
        items.map((item) => toVocabularyDto(item, imageBaseUrl)),
        { meta: { ...meta } },
      );
    }),

    get: withValidation({ params: vocabularyIdParamsSchema }, async ({ params }, req, res) => {
      const record = await service.get(params.id);
      sendData(res, toVocabularyDto(record, getImageBaseUrl(req)));
    }),

    create: withValidation({ body: createVocabularyBodySchema }, async ({ body }, req, res) => {
      const record = await service.create(body);
      sendData(res, toVocabularyDto(record, getImageBaseUrl(req)), { status: 201 });
    }),

    update: withValidation(
      { params: vocabularyIdParamsSchema, body: updateVocabularyBodySchema },
      async ({ params, body }, req, res) => {
        const record = await service.update(params.id, body);
        sendData(res, toVocabularyDto(record, getImageBaseUrl(req)));
      },
    ),

    remove: withValidation({ params: vocabularyIdParamsSchema }, async ({ params }, _req, res) => {
      await service.delete(params.id);
      res.status(204).end();
    }),
  };
}
