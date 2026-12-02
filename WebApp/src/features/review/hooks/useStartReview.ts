import { useMutation } from '@tanstack/react-query';
import { useLocation, useNavigate } from 'react-router';

import { REVIEW_ROUTES } from '@/config/constants.ts';
import { ApiError } from '@/shared/api/ApiError.ts';

import { createReviewSelection } from '../api/reviewApi.ts';
import { useReviewSession } from '../state/ReviewSessionContext.ts';
import { createSubmissionId } from '../state/submissionId.ts';
import type { SelectionRequest } from '../types.ts';

/**
 * Selects words on the backend, starts a new session with a fresh submissionId, and opens the
 * session page. Used by Setup ("Start"), Results ("Review again") and Quick Start.
 */
export function useStartReview() {
  const { dispatch } = useReviewSession();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  return useMutation({
    mutationFn: async (request: SelectionRequest) => {
      const selection = await createReviewSelection(request);
      // Possible only if every selected word was deleted in between; treat it like the
      // backend's "nothing to review" answer.
      if (selection.items.length === 0) {
        throw new ApiError({
          kind: 'api',
          status: 422,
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
      // Already on the session page (Quick Start): replace, which also drops the start request
      // from history so a reload does not silently start another session.
      void navigate(REVIEW_ROUTES.session, { replace: pathname === REVIEW_ROUTES.session });
    },
  });
}
