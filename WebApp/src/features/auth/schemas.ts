import { z } from 'zod';

import { AUTH_LIMITS } from '@/config/constants.ts';

/**
 * Client-side field rules (same Zod issue codes the backend reports, so messages match).
 * `min(1)` first: an empty field reads "required", not "invalid email".
 */
export const emailSchema = z.string().trim().min(1).max(AUTH_LIMITS.emailMax).pipe(z.email());

/** Registration enforces the policy; login only needs "not empty", like the backend. */
export const newPasswordSchema = z
  .string()
  .min(AUTH_LIMITS.passwordMin)
  .max(AUTH_LIMITS.passwordMax);
export const existingPasswordSchema = z.string().min(1).max(AUTH_LIMITS.passwordMax);
