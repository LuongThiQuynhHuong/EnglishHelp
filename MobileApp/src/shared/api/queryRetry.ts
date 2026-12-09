import { ApiError } from './ApiError';

/** Automatic retries for a failed query, network failures only (MobileApp/AI/Rules/state-and-data.md). */
export const MAX_AUTOMATIC_RETRIES = 1;

/**
 * TanStack Query's default (3 retries with backoff) would keep the user staring at a spinner for
 * seconds before an error appears. A dropped connection deserves one quick retry; an API error
 * (404, 422, 500, 503) will not fix itself in milliseconds, so it is shown at once and the user
 * decides when to press Retry.
 */
export function shouldRetryQuery(failureCount: number, error: unknown): boolean {
  return (
    failureCount < MAX_AUTOMATIC_RETRIES && error instanceof ApiError && error.kind === 'network'
  );
}
