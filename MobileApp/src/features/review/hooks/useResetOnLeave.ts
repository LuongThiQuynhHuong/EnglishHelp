import { useEffect, useRef } from 'react';

import { useReviewSession } from '../state/ReviewSessionProvider';
import type { ReviewSessionState } from '../state/reviewSessionReducer';

/**
 * Drops the review state when this screen is removed while the state still has `status`: the
 * session screen left without submitting, or the results screen closed. Moving on (session →
 * results, results → "Review again") changes the status first, so it survives.
 * Without this a later Quick Start would find the old session or result.
 */
export function useResetOnLeave(status: ReviewSessionState['status']): void {
  const { state, dispatch } = useReviewSession();
  // The status at the last commit, read by the unmount cleanup below.
  const current = useRef(state.status);
  useEffect(() => {
    current.current = state.status;
  });

  useEffect(
    () => () => {
      if (current.current === status) dispatch({ type: 'reset' });
    },
    [dispatch, status],
  );
}
