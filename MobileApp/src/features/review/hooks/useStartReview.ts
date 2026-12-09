import { useMutation } from '@tanstack/react-query';

import { ApiError } from '@/shared/api/ApiError';

import { createReviewSelection } from '../api/reviewApi';
import { useReviewSession } from '../state/ReviewSessionProvider';
import { createSubmissionId } from '../state/submissionId';
import type { SelectionRequest } from '../types';

const HTTP_UNPROCESSABLE = 422;

/**
 * Selects words on the backend and starts a new session with a fresh submissionId. The caller
 * decides where to go next (Setup opens the session screen; the session screen itself re-renders
 * for Quick Start), so this hook knows nothing about navigation.
 */
export function useStartReview() {
  const { dispatch } = useReviewSession();

  return useMutation({
    mutationFn: async (request: SelectionRequest) => {
      const selection = await createReviewSelection(request);
      // Possible only if every selected word was deleted in between; treat it like the backend's
      // "nothing to review" answer.
      if (selection.items.length === 0) {
        throw new ApiError({
          kind: 'api',
          status: HTTP_UNPROCESSABLE,
          code: 'REVIEW_NO_WORDS_AVAILABLE',
          message: 'Selection returned no words',
        });
      }
      return selection;
    },
    onSuccess: (selection, request) => {
      dispatch({
        type: 'start',
        request,
        items: selection.items,
        submissionId: createSubmissionId(),
      });
    },
  });
}
