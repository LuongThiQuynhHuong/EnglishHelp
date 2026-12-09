import { useCallback, useRef } from 'react';

import { useInvalidateUserData } from '@/shared/hooks/useInvalidateUserData';

import { submitReview } from '../api/reviewApi';
import { toSubmittedAnswers } from '../state/reviewSessionReducer';
import { useReviewSession } from '../state/ReviewSessionProvider';

/**
 * Submits the active session once. A ref guards against a double tap that lands before React
 * re-renders the disabled button; the backend's submissionId idempotency is the second line of
 * defense. A failed submit keeps the session (and its submissionId), so Retry is safe.
 * The session screen opens the results when the state becomes `completed`.
 */
export function useSubmitReview(): () => Promise<void> {
  const { state, dispatch } = useReviewSession();
  const invalidate = useInvalidateUserData();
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
      void invalidate();
    } catch (error) {
      dispatch({ type: 'submitFailed', error });
    } finally {
      inFlight.current = false;
    }
  }, [state, dispatch, invalidate]);
}
