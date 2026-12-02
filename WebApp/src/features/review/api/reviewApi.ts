import { apiRequest } from '@/shared/api/httpClient.ts';

import type {
  ReviewOptions,
  ReviewResult,
  ReviewSelection,
  SelectionRequest,
  SubmittedAnswer,
} from '../types.ts';

/** Review endpoints (Backend/AI/Features/review.md). One function per endpoint. */

export async function getReviewOptions(signal?: AbortSignal): Promise<ReviewOptions> {
  return (await apiRequest<ReviewOptions>('/review/options', { signal })).data;
}

export async function createReviewSelection(request: SelectionRequest): Promise<ReviewSelection> {
  return (
    await apiRequest<ReviewSelection>('/review/selections', { method: 'POST', body: request })
  ).data;
}

/**
 * Idempotent: resending the same `submissionId` returns the stored result without counting
 * again, which is what makes Retry after a failed submit safe.
 */
export async function submitReview(submission: {
  submissionId: string;
  answers: SubmittedAnswer[];
}): Promise<ReviewResult> {
  return (
    await apiRequest<ReviewResult>('/review/submissions', { method: 'POST', body: submission })
  ).data;
}
