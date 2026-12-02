import { App } from 'antd';
import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useBlocker } from 'react-router';

import { REVIEW_ROUTES } from '@/config/constants.ts';

/**
 * Asks before leaving an unsubmitted session: menu links and the browser Back button
 * (`useBlocker`, which needs the data router created in App.tsx), and reload/close
 * (`beforeunload`, where the browser shows its own generic text).
 *
 * Moving between the session and its results is never blocked: those navigations happen right
 * after a state change, before this hook sees the new state. A session left for the setup page
 * is cleared by that page (see ReviewSetupPage), not here: resetting while the blocked
 * navigation is still pending would make the session page redirect and win the race.
 */
export function useLeaveReviewGuard(active: boolean): void {
  const { t } = useTranslation();
  const { modal } = App.useApp();
  // `blocker` is a new object on every render; without this the dialog would open repeatedly.
  const confirming = useRef(false);

  const blocker = useBlocker(
    ({ nextLocation }) =>
      active &&
      nextLocation.pathname !== REVIEW_ROUTES.session &&
      nextLocation.pathname !== REVIEW_ROUTES.results,
  );

  useEffect(() => {
    if (blocker.state !== 'blocked' || confirming.current) return;
    confirming.current = true;
    modal.confirm({
      title: t('review.session.leave.title'),
      content: t('review.session.leave.content'),
      okText: t('review.session.leave.ok'),
      cancelText: t('review.session.leave.cancel'),
      okButtonProps: { danger: true },
      onOk: () => {
        confirming.current = false;
        blocker.proceed();
      },
      onCancel: () => {
        confirming.current = false;
        blocker.reset();
      },
    });
  }, [blocker, modal, t]);

  useEffect(() => {
    if (!active) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => {
      window.removeEventListener('beforeunload', warn);
    };
  }, [active]);
}
