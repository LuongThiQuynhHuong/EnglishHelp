import { useState } from 'react';
import { useForm, type DefaultValues, type FieldValues, type Path } from 'react-hook-form';
import type { z } from 'zod';

import { getErrorMessage } from '@/shared/api/errorMessages';
import { applyServerFieldErrors, zodFormResolver } from '@/shared/forms/zodFormResolver';

/**
 * Shared behaviour of the sign-in and register forms: Zod validation with translated messages,
 * one request at a time, backend field errors shown under their inputs and any other failure
 * shown above the button.
 */
export function useAuthForm<T extends FieldValues>(
  schema: z.ZodType<T, T>,
  defaultValues: DefaultValues<T>,
  fields: readonly Path<T>[],
  submit: (values: T) => Promise<void>,
) {
  const form = useForm<T>({ resolver: zodFormResolver(schema), defaultValues });
  const [failure, setFailure] = useState<string | null>(null);

  const onSubmit = form.handleSubmit(async (values) => {
    setFailure(null);
    try {
      await submit(values);
    } catch (error) {
      if (!applyServerFieldErrors(error, fields, form.setError)) setFailure(getErrorMessage(error));
    }
  });

  return { form, failure, onSubmit, submitting: form.formState.isSubmitting };
}
