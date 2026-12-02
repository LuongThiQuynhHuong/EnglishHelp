import { createContext, useContext, type Dispatch } from 'react';

import type { ReviewSessionAction, ReviewSessionState } from './reviewSessionReducer.ts';

export interface ReviewSessionContextValue {
  state: ReviewSessionState;
  dispatch: Dispatch<ReviewSessionAction>;
}

export const ReviewSessionContext = createContext<ReviewSessionContextValue | null>(null);

/** The current review session. Only usable inside the /review/* routes. */
export function useReviewSession(): ReviewSessionContextValue {
  const value = useContext(ReviewSessionContext);
  if (value === null) {
    throw new Error('useReviewSession must be used inside <ReviewSessionProvider> (/review/*)');
  }
  return value;
}
