import { z } from 'zod';

import { AUTH_LIMITS } from '@/config/constants';
import { i18n } from '@/i18n';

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

/** Sign-in form. */
export const loginFormSchema = z.object({
  email: emailSchema,
  password: existingPasswordSchema,
});
export type LoginFormValues = z.infer<typeof loginFormSchema>;

/**
 * Register form. The mismatch message is a function so it is translated when validation runs
 * (it follows a language change on the same screen).
 */
export const registerFormSchema = z
  .object({
    email: emailSchema,
    password: newPasswordSchema,
    confirmPassword: z.string(),
  })
  .refine((values) => values.password === values.confirmPassword, {
    path: ['confirmPassword'],
    error: () => i18n.t('auth.register.passwordMismatch'),
  });
export type RegisterFormValues = z.infer<typeof registerFormSchema>;
