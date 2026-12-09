import { zodResolver } from '@hookform/resolvers/zod';
import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';
import type { z } from 'zod';

import { getFieldErrors, translateValidationIssue } from '@/shared/api/errorMessages';

/**
 * react-hook-form resolver for a Zod object schema whose messages are the same translated
 * `validation.*` texts the backend's errors get (both use Zod issue codes). The message is built
 * at validation time, so it follows the current language.
 */
export function zodFormResolver<T extends z.ZodType<FieldValues, FieldValues>>(schema: T) {
  return zodResolver(schema, {
    error: (issue) =>
      translateValidationIssue({
        code: issue.code,
        params: issue,
      }),
  });
}

/**
 * Shows backend field errors (VALIDATION_FAILED `details.issues`) next to the matching inputs.
 * Returns true when at least one field error was shown, so the caller can skip a generic message.
 */
export function applyServerFieldErrors<T extends FieldValues>(
  error: unknown,
  fields: readonly Path<T>[],
  setError: UseFormSetError<T>,
): boolean {
  const fieldErrors = getFieldErrors(error);
  let shown = false;
  for (const field of fields) {
    const [message] = fieldErrors[field] ?? [];
    if (message !== undefined) {
      setError(field, { type: 'server', message });
      shown = true;
    }
  }
  return shown;
}
