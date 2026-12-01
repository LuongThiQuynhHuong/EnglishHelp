import { ApiError } from '@/shared/api/ApiError.ts';

/** Automatic retries for a failed query, network failures only (WebApp/AI/Rules/state-and-data.md). */
export const MAX_AUTOMATIC_RETRIES = 1;

/**
 * TanStack Query's default (3 retries with backoff) would keep the user staring at a spinner for
 * seconds before an error appears. A dropped connection deserves one quick retry; an API error
 * (404, 422, 500, 503) will not fix itself in milliseconds, so it is shown at once and the user
 * decides when to press Retry.
 */
export function shouldRetryQuery(failureCount: number, error: unknown): boolean {
  return failureCount < MAX_AUTOMATIC_RETRIES && isNetworkFailure(error);
}

function isNetworkFailure(error: unknown): boolean {
  if (error instanceof ApiError) return error.kind === 'network';
  // Refine HttpErrors from our data provider carry the original ApiError.
  if (typeof error === 'object' && error !== null && 'apiError' in error) {
    return error.apiError instanceof ApiError && error.apiError.kind === 'network';
  }
  return false;
}
