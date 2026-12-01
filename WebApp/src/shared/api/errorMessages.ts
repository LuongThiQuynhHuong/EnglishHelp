import { i18n, translateDynamic } from '@/i18n/index.ts';

import { ApiError, type ApiValidationIssue } from './ApiError.ts';

/**
 * Turns any error into a translated, user-facing message.
 *
 * Backend codes map to `errors.<CODE>` (WebApp/AI/Rules/i18n.md). Unknown codes fall back to
 * `errors.UNKNOWN`, so a new backend code never shows raw text to the user.
 */
export function getErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.kind === 'network') return translateDynamic('errors.NETWORK_UNAVAILABLE');
    if (error.kind === 'invalid-response') return translateDynamic('errors.INVALID_RESPONSE');
    if (error.code !== undefined && i18n.exists(`errors.${error.code}`)) {
      return translateDynamic(`errors.${error.code}`, error.details);
    }
  }
  return translateDynamic('errors.UNKNOWN');
}

/** Minimal shape shared by backend issues and client-side Zod issues. */
export interface IssueLike {
  code: string;
  params?: Record<string, unknown>;
}

/**
 * Translates one validation issue (backend `details.issues[]` or a client-side Zod issue; both
 * use Zod's codes and params) into a `validation.*` message.
 */
export function translateValidationIssue({ code, params = {} }: IssueLike): string {
  const origin = params.origin;
  // A missing value (invalid_type) or an empty string after trimming (too_small, minimum 1)
  // both mean "required" to the user.
  if (
    code === 'invalid_type' ||
    (code === 'too_small' && origin === 'string' && params.minimum === 1)
  ) {
    return translateDynamic('validation.required');
  }
  if (code === 'too_big' && origin === 'string') {
    return translateDynamic('validation.tooLong', { maximum: params.maximum });
  }
  if (code === 'too_small' && origin === 'string') {
    return translateDynamic('validation.tooShort', { minimum: params.minimum });
  }
  if (code === 'too_big')
    return translateDynamic('validation.numberTooBig', { maximum: params.maximum });
  if (code === 'too_small') {
    return translateDynamic('validation.numberTooSmall', { minimum: params.minimum });
  }
  return translateDynamic('validation.invalid');
}

/** Body-field errors keyed by field path, for showing next to form inputs. */
export function getFieldErrors(error: unknown): Record<string, string[]> {
  if (!(error instanceof ApiError)) return {};
  const fieldErrors: Record<string, string[]> = {};
  for (const issue of error.issues) {
    if (!isBodyFieldIssue(issue)) continue;
    (fieldErrors[issue.path] ??= []).push(translateValidationIssue(issue));
  }
  return fieldErrors;
}

function isBodyFieldIssue(issue: ApiValidationIssue): boolean {
  return issue.location === 'body' && issue.path !== '';
}
