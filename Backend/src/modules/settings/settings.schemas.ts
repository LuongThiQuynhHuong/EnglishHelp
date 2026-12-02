import { z } from 'zod';

import {
  REVIEW_GROUP_SIZE_MAX,
  REVIEW_GROUP_SIZE_MIN,
  SUPPORTED_LANGUAGES,
} from '../../config/constants.js';

/** PATCH /settings: any subset of the fields, at least one (Backend/AI/Features/settings.md). */
export const updateSettingsBodySchema = z
  .object({
    language: z.enum(SUPPORTED_LANGUAGES).optional(),
    reviewGroupSize: z.int().min(REVIEW_GROUP_SIZE_MIN).max(REVIEW_GROUP_SIZE_MAX).optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    error: 'Provide at least one of: language, reviewGroupSize',
  });

export type UpdateSettingsInput = z.output<typeof updateSettingsBodySchema>;
