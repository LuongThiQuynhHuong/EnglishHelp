import { z } from 'zod';

import { REVIEW_MAX_QUESTIONS } from '@/config/constants.ts';

import type { SelectionRequest } from './types.ts';

/**
 * Starting a session from OUTSIDE /review (the Home Quick Start): the caller navigates to the
 * session route with the selection request in router state, and the session page starts it.
 * That keeps the session provider scoped to /review/* and Home decoupled from it.
 * Router state is untrusted (history entries survive reloads), so it is validated.
 */
const selectionRequestSchema = z.discriminatedUnion('mode', [
  z.object({ mode: z.literal('group'), groupIndex: z.int().min(1) }),
  z.object({
    mode: z.enum(['random', 'mostMistaken', 'newest']),
    quantity: z.int().min(1).max(REVIEW_MAX_QUESTIONS),
  }),
]);

const startStateSchema = z.object({ startReview: selectionRequestSchema });

export function toStartState(request: SelectionRequest): { startReview: SelectionRequest } {
  return { startReview: request };
}

export function readStartRequest(locationState: unknown): SelectionRequest | undefined {
  const parsed = startStateSchema.safeParse(locationState);
  return parsed.success ? parsed.data.startReview : undefined;
}
