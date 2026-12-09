import { createContext, use, useMemo, useReducer, type Dispatch, type ReactNode } from 'react';

import {
  initialReviewSessionState,
  reviewSessionReducer,
  type ReviewSessionAction,
  type ReviewSessionState,
} from './reviewSessionReducer';

export interface ReviewSessionContextValue {
  state: ReviewSessionState;
  dispatch: Dispatch<ReviewSessionAction>;
}

const ReviewSessionContext = createContext<ReviewSessionContextValue | null>(null);

/**
 * Holds the review session while signed in (mounted by src/app/(app)/_layout.tsx), so it survives
 * Setup → Session → Results. Signing out unmounts it, which drops the session. It is transient by
 * spec: closing the app loses an unsubmitted session.
 */
export function ReviewSessionProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reviewSessionReducer, initialReviewSessionState);
  const value = useMemo(() => ({ state, dispatch }), [state]);
  return <ReviewSessionContext value={value}>{children}</ReviewSessionContext>;
}

export function useReviewSession(): ReviewSessionContextValue {
  const value = use(ReviewSessionContext);
  if (value === null)
    throw new Error('useReviewSession must be used inside <ReviewSessionProvider>');
  return value;
}
