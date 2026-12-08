import { z } from 'zod';

import {
  EMAIL_MAX_LENGTH,
  GOOGLE_CREDENTIAL_MAX_LENGTH,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
} from '../../config/constants.js';

/** Stored and compared trimmed and lowercase, so "Ann@Mail.com " and "ann@mail.com" are one account. */
export const emailSchema = z.string().trim().toLowerCase().pipe(z.email().max(EMAIL_MAX_LENGTH));

/** POST /auth/register. The password is not trimmed: spaces are part of it. */
export const registerBodySchema = z.object({
  email: emailSchema,
  password: z.string().min(PASSWORD_MIN_LENGTH).max(PASSWORD_MAX_LENGTH),
});

/**
 * POST /auth/login. Only the upper bound is checked, so the response never reveals the password
 * policy, and an old shorter password could still log in if the policy tightens.
 */
export const loginBodySchema = z.object({
  email: emailSchema,
  password: z.string().min(1).max(PASSWORD_MAX_LENGTH),
});

/** POST /auth/google. The credential is the ID token Google's button gives the browser. */
export const googleBodySchema = z.object({
  credential: z.string().min(1).max(GOOGLE_CREDENTIAL_MAX_LENGTH),
});

export type RegisterInput = z.output<typeof registerBodySchema>;
export type LoginInput = z.output<typeof loginBodySchema>;
export type GoogleInput = z.output<typeof googleBodySchema>;
