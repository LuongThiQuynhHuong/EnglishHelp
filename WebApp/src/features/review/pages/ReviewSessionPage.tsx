import { ArrowLeftOutlined, ArrowRightOutlined, SendOutlined } from '@ant-design/icons';
import { Alert, App, Button, Card, Flex, Input, Spin, type InputRef } from 'antd';
import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, Navigate, useLocation } from 'react-router';

import { REVIEW_ROUTES } from '@/config/constants.ts';
import { getErrorMessage } from '@/shared/api/errorMessages.ts';
import { ErrorState } from '@/shared/components/ErrorState.tsx';
import { Page } from '@/shared/components/Page.tsx';
import { dimensions, spacing } from '@/theme/tokens.ts';

import { QuestionCard } from '../components/QuestionCard.tsx';
import { QuestionNavigator } from '../components/QuestionNavigator.tsx';
import { SessionProgress } from '../components/SessionProgress.tsx';
import { useLeaveReviewGuard } from '../hooks/useLeaveReviewGuard.ts';
import { useStartReview } from '../hooks/useStartReview.ts';
import { useSubmitReview } from '../hooks/useSubmitReview.ts';
import { readStartRequest } from '../startRequest.ts';
import { useReviewSession } from '../state/ReviewSessionContext.ts';
import {
  countQuestionStatuses,
  getQuestionStatus,
  type ActiveSession,
} from '../state/reviewSessionReducer.ts';
import type { SelectionRequest } from '../types.ts';

/**
 * /review/session. With an active session it shows the questions; with a start request in the
 * router state (Home Quick Start) it starts one; otherwise there is nothing to show here and it
 * returns to the setup page (e.g. after a reload, which ends a session by design).
 */
export function ReviewSessionPage() {
  const { state } = useReviewSession();
  const location = useLocation();

  if (state.status === 'active') return <ActiveSessionView session={state} />;
  if (state.status === 'completed') return <Navigate to={REVIEW_ROUTES.results} replace />;

  const startRequest = readStartRequest(location.state);
  if (startRequest !== undefined) return <QuickStart request={startRequest} />;
  return <Navigate to={REVIEW_ROUTES.setup} replace />;
}

/** Starts the requested session once (the ref survives StrictMode's double effect run). */
function QuickStart({ request }: { request: SelectionRequest }) {
  const { t } = useTranslation();
  const start = useStartReview();
  const started = useRef(false);
  const { mutate } = start;

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    mutate(request);
  }, [mutate, request]);

  return (
    <Page title={t('review.session.title')}>
      {start.isError ? (
        <Flex vertical gap={spacing.md}>
          <ErrorState
            title={t('review.session.startFailed')}
            error={start.error}
            onRetry={() => {
              start.mutate(request);
            }}
            retrying={start.isPending}
          />
          <Link to={REVIEW_ROUTES.setup}>
            <ArrowLeftOutlined /> {t('review.session.backToSetup')}
          </Link>
        </Flex>
      ) : (
        <Flex justify="center" style={{ padding: spacing.xl }}>
          <Spin tip={t('review.session.starting')}>
            <div style={{ padding: spacing.xl }} />
          </Spin>
        </Flex>
      )}
    </Page>
  );
}

function ActiveSessionView({ session }: { session: ActiveSession }) {
  const { t } = useTranslation();
  const { modal } = App.useApp();
  const { dispatch } = useReviewSession();
  const submit = useSubmitReview();
  const inputRef = useRef<InputRef>(null);

  const { items, currentIndex } = session;
  const question = items[currentIndex];
  const submitting = session.submit.state === 'submitting';
  const counts = countQuestionStatuses(session);
  const isFirst = currentIndex === 0;
  const isLast = currentIndex === items.length - 1;

  useLeaveReviewGuard(true);

  // Keep the cursor in the answer box after moving to another question.
  useEffect(() => {
    inputRef.current?.focus();
  }, [currentIndex]);

  if (question === undefined) return null;

  const confirmSubmit = () => {
    if (counts.answered === items.length) {
      void submit();
      return;
    }
    modal.confirm({
      title: t('review.session.confirmSubmit.title'),
      content: t('review.session.confirmSubmit.unanswered', {
        count: items.length - counts.answered,
      }),
      okText: t('review.session.confirmSubmit.ok'),
      cancelText: t('review.session.confirmSubmit.cancel'),
      onOk: () => void submit(),
    });
  };

  return (
    <Page title={t('review.session.title')}>
      <Flex vertical gap={spacing.lg}>
        <SessionProgress current={currentIndex + 1} total={items.length} counts={counts} />

        <Card>
          <QuestionCard question={question}>
            <Input
              ref={inputRef}
              size="large"
              aria-label={t('review.session.answerLabel')}
              placeholder={t('review.session.answerPlaceholder')}
              value={session.answers[question.id] ?? ''}
              disabled={submitting}
              autoFocus
              autoComplete="off"
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
              onChange={(event) => {
                dispatch({ type: 'answer', vocabularyId: question.id, value: event.target.value });
              }}
              onPressEnter={() => {
                dispatch({ type: 'next' });
              }}
              style={{ maxWidth: dimensions.answerInputMaxWidth }}
            />
            <Flex wrap gap={spacing.xs}>
              <Button
                icon={<ArrowLeftOutlined />}
                disabled={isFirst || submitting}
                onClick={() => {
                  dispatch({ type: 'previous' });
                }}
              >
                {t('review.session.previous')}
              </Button>
              <Button
                disabled={submitting}
                onClick={() => {
                  dispatch({ type: 'skip' });
                }}
              >
                {t('review.session.skip')}
              </Button>
              <Button
                icon={<ArrowRightOutlined />}
                iconPosition="end"
                disabled={isLast || submitting}
                onClick={() => {
                  dispatch({ type: 'next' });
                }}
              >
                {t('review.session.next')}
              </Button>
              <Button
                type="primary"
                icon={<SendOutlined />}
                loading={submitting}
                disabled={submitting}
                onClick={confirmSubmit}
              >
                {t('review.session.submit')}
              </Button>
            </Flex>
          </QuestionCard>
        </Card>

        {session.submit.state === 'failed' && (
          <Alert
            type="error"
            showIcon
            message={t('review.session.submitFailed')}
            description={getErrorMessage(session.submit.error)}
            action={<Button onClick={() => void submit()}>{t('common.retry')}</Button>}
          />
        )}

        <QuestionNavigator
          statuses={items.map((item) => getQuestionStatus(session, item.id))}
          currentIndex={currentIndex}
          disabled={submitting}
          onSelect={(index) => {
            dispatch({ type: 'goTo', index });
          }}
        />
      </Flex>
    </Page>
  );
}
