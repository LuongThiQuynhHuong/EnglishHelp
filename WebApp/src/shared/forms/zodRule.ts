import type { Rule } from 'antd/es/form';
import type { z } from 'zod';

import { translateValidationIssue } from '@/shared/api/errorMessages.ts';

/**
 * Adapts a Zod field schema to an Ant Design Form rule, so forms validate with the same schema
 * types we use everywhere and show the same translated `validation.*` messages as server-side
 * errors (both use Zod issue codes). The message is translated at validation time, so it
 * follows the current language.
 */
export function zodRule(schema: z.ZodType): Rule {
  return {
    validator: async (_rule, value: unknown) => {
      const result = await schema.safeParseAsync(value);
      if (!result.success) {
        const [issue] = result.error.issues;
        throw new Error(
          issue === undefined
            ? translateValidationIssue({ code: 'custom' })
            : translateValidationIssue({
                code: issue.code,
                params: issue as unknown as Record<string, unknown>,
              }),
        );
      }
    },
  };
}
