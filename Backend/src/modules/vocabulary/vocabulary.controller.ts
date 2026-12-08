import type { RequestHandler } from 'express';

import { IMAGE_UPLOAD_FIELD } from '../../config/constants.js';
import { missingFileError } from '../../middleware/fileUpload.js';
import { getUserId } from '../../shared/http/currentUser.js';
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
  setImage: RequestHandler;
  removeImage: RequestHandler;
}

/** HTTP only: validated input → service → DTO in the response envelope. */
export function createVocabularyController(service: VocabularyService): VocabularyController {
  return {
    list: withValidation({ query: listVocabularyQuerySchema }, async ({ query }, req, res) => {
      const { items, meta } = await service.list(getUserId(res), query);
      const imageBaseUrl = getImageBaseUrl(req);
      sendData(
        res,
        items.map((item) => toVocabularyDto(item, imageBaseUrl)),
        { meta: { ...meta } },
      );
    }),

    get: withValidation({ params: vocabularyIdParamsSchema }, async ({ params }, req, res) => {
      const record = await service.get(getUserId(res), params.id);
      sendData(res, toVocabularyDto(record, getImageBaseUrl(req)));
    }),

    create: withValidation({ body: createVocabularyBodySchema }, async ({ body }, req, res) => {
      const record = await service.create(getUserId(res), body);
      sendData(res, toVocabularyDto(record, getImageBaseUrl(req)), { status: 201 });
    }),

    update: withValidation(
      { params: vocabularyIdParamsSchema, body: updateVocabularyBodySchema },
      async ({ params, body }, req, res) => {
        const record = await service.update(getUserId(res), params.id, body);
        sendData(res, toVocabularyDto(record, getImageBaseUrl(req)));
      },
    ),

    remove: withValidation({ params: vocabularyIdParamsSchema }, async ({ params }, _req, res) => {
      await service.delete(getUserId(res), params.id);
      res.status(204).end();
    }),

    // Runs after the multipart middleware has put the file in memory (req.file).
    setImage: withValidation({ params: vocabularyIdParamsSchema }, async ({ params }, req, res) => {
      const file = req.file;
      if (file === undefined) throw missingFileError(IMAGE_UPLOAD_FIELD);
      const record = await service.setImage(getUserId(res), params.id, {
        data: file.buffer,
        mimeType: file.mimetype,
        fileName: file.originalname,
      });
      sendData(res, toVocabularyDto(record, getImageBaseUrl(req)));
    }),

    removeImage: withValidation(
      { params: vocabularyIdParamsSchema },
      async ({ params }, req, res) => {
        const record = await service.removeImage(getUserId(res), params.id);
        sendData(res, toVocabularyDto(record, getImageBaseUrl(req)));
      },
    ),
  };
}
