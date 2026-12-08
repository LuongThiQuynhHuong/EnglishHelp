import { Router } from 'express';

import {
  DEFAULT_LANGUAGE,
  SUPPORTED_LANGUAGES,
  type SupportedLanguage,
} from '../../config/constants.js';
import { getUserId } from '../../shared/http/currentUser.js';
import { sendData } from '../../shared/http/response.js';
import { withValidation } from '../../shared/http/validation.js';

import type { SettingsRecord, SettingsRepository } from './settings.repository.js';
import { updateSettingsBodySchema } from './settings.schemas.js';

export interface SettingsDto {
  language: SupportedLanguage;
  reviewGroupSize: number;
  updatedAt: string;
}

/**
 * The column is free text; a language removed from SUPPORTED_LANGUAGES later must not reach
 * clients that cannot display it.
 */
export function toSettingsDto(record: SettingsRecord): SettingsDto {
  const supported = (SUPPORTED_LANGUAGES as readonly string[]).includes(record.language);
  return {
    language: supported ? (record.language as SupportedLanguage) : DEFAULT_LANGUAGE,
    reviewGroupSize: record.reviewGroupSize,
    updatedAt: record.updatedAt.toISOString(),
  };
}

/**
 * /api/v1/settings. There are no business rules beyond validation, so the handlers call the
 * repository directly (no separate controller or service; it would only forward calls).
 */
export function createSettingsRouter(repository: SettingsRepository): Router {
  const router = Router();

  router.get('/', async (_req, res) => {
    sendData(res, toSettingsDto(await repository.get(getUserId(res))));
  });

  router.patch(
    '/',
    withValidation({ body: updateSettingsBodySchema }, async ({ body }, _req, res) => {
      sendData(res, toSettingsDto(await repository.update(getUserId(res), body)));
    }),
  );

  return router;
}
