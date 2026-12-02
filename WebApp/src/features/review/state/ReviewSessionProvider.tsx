import { useMemo, useReducer, type ReactNode } from 'react';
import { Outlet } from 'react-router';

import { ReviewSessionContext } from './ReviewSessionContext.ts';
import { initialReviewSessionState, reviewSessionReducer } from './reviewSessionReducer.ts';

/**
 * Holds the review session for the /review/* routes only (architecture decision W3). It is
 * mounted by the /review layout route, so the session survives Setup → Session → Results and
 * is dropped as soon as the user leaves /review. A page reload loses it by design (transient).
 */
export function ReviewSessionProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reviewSessionReducer, initialReviewSessionState);
  const value = useMemo(() => ({ state, dispatch }), [state]);
  return <ReviewSessionContext value={value}>{children}</ReviewSessionContext>;
}

/** Layout route element for /review/*. */
export function ReviewLayout() {
  return (
    <ReviewSessionProvider>
      <Outlet />
    </ReviewSessionProvider>
  );
}
