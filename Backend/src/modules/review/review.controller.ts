import type { RequestHandler } from 'express';

import { getUserId } from '../../shared/http/currentUser.js';
import { sendData } from '../../shared/http/response.js';
import { getImageBaseUrl } from '../../shared/http/requestUrl.js';
import { withValidation } from '../../shared/http/validation.js';

import { toReviewOptionsDto, toReviewQuestionDto, toReviewResultDto } from './review.mapper.js';
import { selectionBodySchema, submissionBodySchema } from './review.schemas.js';
import type { ReviewService } from './review.service.js';

export interface ReviewController {
  options: RequestHandler;
  select: RequestHandler;
  submit: RequestHandler;
}

/** HTTP only: validated input → service → DTO in the response envelope. */
export function createReviewController(service: ReviewService): ReviewController {
  return {
    options: async (_req, res) => {
      sendData(res, toReviewOptionsDto(await service.getOptions(getUserId(res))));
    },

    select: withValidation({ body: selectionBodySchema }, async ({ body }, req, res) => {
      const { mode, items } = await service.select(getUserId(res), body);
      const imageBaseUrl = getImageBaseUrl(req);
      sendData(res, { mode, items: items.map((item) => toReviewQuestionDto(item, imageBaseUrl)) });
    }),

    // 201 the first time; 200 + meta.replayed for a repeated submissionId (nothing re-counted).
    submit: withValidation({ body: submissionBodySchema }, async ({ body }, req, res) => {
      const { replayed, result } = await service.submit(getUserId(res), body);
      sendData(res, toReviewResultDto(result, getImageBaseUrl(req)), {
        status: replayed ? 200 : 201,
        meta: { replayed },
      });
    }),
  };
}
