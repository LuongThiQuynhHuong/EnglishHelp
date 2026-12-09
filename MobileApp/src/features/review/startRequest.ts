import { z } from 'zod';

import { REVIEW_MAX_QUESTIONS } from '@/config/constants';

import type { SelectionRequest } from './types';

/**
 * Starting a session from OUTSIDE the review setup (the Home Quick Start): the caller opens the
 * session screen with the selection request as route params, and the session screen starts it.
 * Route params are strings and can come from a deep link, so they are parsed and validated.
 */
const selectionRequestSchema = z.discriminatedUnion('mode', [
  z.object({ mode: z.literal('group'), groupIndex: z.coerce.number().int().min(1) }),
  z.object({
    mode: z.enum(['random', 'mostMistaken', 'newest']),
    quantity: z.coerce.number().int().min(1).max(REVIEW_MAX_QUESTIONS),
  }),
]);

/** Route params for a selection request (`/review-session?mode=random&quantity=10`). */
export function toStartParams(request: SelectionRequest): Record<string, string> {
  return request.mode === 'group'
    ? { mode: request.mode, groupIndex: String(request.groupIndex) }
    : { mode: request.mode, quantity: String(request.quantity) };
}

/** The request in the route params, or undefined when there is none or it is invalid. */
export function readStartParams(
  params: Record<string, string | string[] | undefined>,
): SelectionRequest | undefined {
  const parsed = selectionRequestSchema.safeParse(params);
  return parsed.success ? parsed.data : undefined;
}
