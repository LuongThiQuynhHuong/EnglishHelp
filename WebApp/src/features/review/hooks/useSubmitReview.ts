import { useInvalidate } from '@refinedev/core';
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useRef } from 'react';
import { useNavigate } from 'react-router';

import { REVIEW_ROUTES, VOCABULARY_RESOURCE } from '@/config/constants.ts';
import { QUERY_KEYS } from '@/shared/api/queryKeys.ts';

import { submitReview } from '../api/reviewApi.ts';
import { useReviewSession } from '../state/ReviewSessionContext.ts';
import { toSubmittedAnswers } from '../state/reviewSessionReducer.ts';

/**
 * Submits the active session once. A ref guards against a double click that lands before React
 * re-renders the disabled button; the backend's submissionId idempotency is the second line of
 * defense. A failed submit keeps the session (and its submissionId), so Retry is safe.
 */
export function useSubmitReview(): () => Promise<void> {
  const { state, dispatch } = useReviewSession();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const invalidate = useInvalidate();
  const inFlight = useRef(false);

  return useCallback(async () => {
    if (state.status !== 'active' || inFlight.current) return;
    inFlight.current = true;
    dispatch({ type: 'submitStarted' });
    try {
      const result = await submitReview({
        submissionId: state.submissionId,
        answers: toSubmittedAnswers(state),
      });
      dispatch({ type: 'submitSucceeded', result });
      // Statistics changed: refresh everything that shows them.
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.statisticsOverview });
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.reviewOptions });
      void invalidate({ resource: VOCABULARY_RESOURCE, invalidates: ['list', 'detail'] });
      // Replace: Back from Results must not return to a finished session.
      void navigate(REVIEW_ROUTES.results, { replace: true });
    } catch (error) {
      dispatch({ type: 'submitFailed', error });
    } finally {
      inFlight.current = false;
    }
  }, [state, dispatch, navigate, queryClient, invalidate]);
}
