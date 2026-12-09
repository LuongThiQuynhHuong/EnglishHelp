import {
  Redirect,
  router,
  useLocalSearchParams,
  useNavigation,
  usePreventRemove,
  type NavigationAction,
} from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, TextInput } from 'react-native-paper';
import { useTranslation } from 'react-i18next';

import { ROUTES } from '@/config/routes';
import { getErrorMessage } from '@/shared/api/errorMessages';
import { ConfirmDialog } from '@/shared/components/ConfirmDialog';
import { ErrorState } from '@/shared/components/ErrorState';
import { FormError } from '@/shared/components/FormError';
import { LoadingState } from '@/shared/components/LoadingState';
import { Screen } from '@/shared/components/Screen';
import { spacing } from '@/theme/tokens';

import { QuestionCard } from '../components/QuestionCard';
import { QuestionNavigator } from '../components/QuestionNavigator';
import { SessionProgress } from '../components/SessionProgress';
import { useResetOnLeave } from '../hooks/useResetOnLeave';
import { useStartReview } from '../hooks/useStartReview';
import { useSubmitReview } from '../hooks/useSubmitReview';
import { readStartParams } from '../startRequest';
import { useReviewSession } from '../state/ReviewSessionProvider';
import {
  countQuestionStatuses,
  getQuestionStatus,
  type ActiveSession,
} from '../state/reviewSessionReducer';
import type { SelectionRequest } from '../types';

/**
 * The review session. With an active session it shows the questions; with a start request in the
 * route params (Home Quick Start) it starts one; otherwise there is nothing to show and it goes to
 * the setup tab. When the submit succeeds it opens the results.
 */
export function ReviewSessionScreen() {
  const { state } = useReviewSession();
  const params = useLocalSearchParams();
  useResetOnLeave('active');

  // After the re-render that ended the session, so the leave guard is already off.
  useEffect(() => {
    if (state.status === 'completed') router.replace(ROUTES.reviewResults);
  }, [state.status]);

  if (state.status === 'active') return <ActiveSessionView session={state} />;
  if (state.status === 'completed') return <LoadingState />;

  const startRequest = readStartParams(params);
  if (startRequest !== undefined) return <QuickStart request={startRequest} />;
  return <Redirect href={ROUTES.review} />;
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

  if (!start.isError) return <LoadingState message={t('review.session.starting')} />;
  return (
    <Screen>
      <ErrorState
        title={t('review.session.startFailed')}
        error={start.error}
        onRetry={() => {
          start.mutate(request);
        }}
        retrying={start.isPending}
      />
      <Button
        icon="arrow-left"
        onPress={() => {
          router.replace(ROUTES.review);
        }}
      >
        {t('review.session.backToSetup')}
      </Button>
    </Screen>
  );
}

function ActiveSessionView({ session }: { session: ActiveSession }) {
  const { t } = useTranslation();
  const navigation = useNavigation();
  const { dispatch } = useReviewSession();
  const submit = useSubmitReview();
  const [confirmingSubmit, setConfirmingSubmit] = useState(false);
  const [pendingLeave, setPendingLeave] = useState<NavigationAction | null>(null);
  const [confirmedLeave, setConfirmedLeave] = useState<NavigationAction | null>(null);

  const { items, currentIndex } = session;
  const question = items[currentIndex];
  const submitting = session.submit.state === 'submitting';
  const counts = countQuestionStatuses(session);
  const isFirst = currentIndex === 0;
  const isLast = currentIndex === items.length - 1;
  const unanswered = items.length - counts.answered;

  // Back button, swipe and header back: ask first, the answers are not submitted yet.
  usePreventRemove(confirmedLeave === null, ({ data }) => {
    setPendingLeave(data.action);
  });

  // Leaving is confirmed: the guard is switched off in this render, and the blocked action is
  // sent again once that has been committed. Sending it while the guard is still on would only
  // block it again and reopen the dialog.
  useEffect(() => {
    if (confirmedLeave !== null) navigation.dispatch(confirmedLeave);
  }, [confirmedLeave, navigation]);

  if (question === undefined) return null;

  const requestSubmit = () => {
    if (unanswered === 0) void submit();
    else setConfirmingSubmit(true);
  };

  return (
    <Screen edges={['bottom']}>
      <SessionProgress current={currentIndex + 1} total={items.length} counts={counts} />
      <QuestionCard question={question}>
        <TextInput
          // A new input per question: with autoFocus the cursor is back in the answer box after
          // moving to another question.
          key={question.id}
          mode="outlined"
          label={t('review.session.answerLabel')}
          // Paper draws the label as decoration only; screen readers need it as the field's name.
          accessibilityLabel={t('review.session.answerLabel')}
          placeholder={t('review.session.answerPlaceholder')}
          value={session.answers[question.id] ?? ''}
          disabled={submitting}
          autoFocus
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="off"
          spellCheck={false}
          returnKeyType="next"
          submitBehavior="submit"
          onChangeText={(value) => {
            dispatch({ type: 'answer', vocabularyId: question.id, value });
          }}
          onSubmitEditing={() => {
            dispatch({ type: 'next' });
          }}
        />
        <View style={styles.actions}>
          <Button
            mode="outlined"
            icon="arrow-left"
            disabled={isFirst || submitting}
            onPress={() => {
              dispatch({ type: 'previous' });
            }}
          >
            {t('review.session.previous')}
          </Button>
          <Button
            mode="outlined"
            disabled={submitting}
            onPress={() => {
              dispatch({ type: 'skip' });
            }}
          >
            {t('review.session.skip')}
          </Button>
          <Button
            mode="outlined"
            icon="arrow-right"
            contentStyle={styles.iconEnd}
            disabled={isLast || submitting}
            onPress={() => {
              dispatch({ type: 'next' });
            }}
          >
            {t('review.session.next')}
          </Button>
        </View>
        <Button
          mode="contained"
          icon="send"
          loading={submitting}
          disabled={submitting}
          onPress={requestSubmit}
        >
          {t('review.session.submit')}
        </Button>
      </QuestionCard>

      {session.submit.state === 'failed' && (
        <View style={styles.failure}>
          <FormError
            title={t('review.session.submitFailed')}
            message={getErrorMessage(session.submit.error)}
          />
          <Button mode="contained-tonal" icon="refresh" onPress={() => void submit()}>
            {t('common.retry')}
          </Button>
        </View>
      )}

      <QuestionNavigator
        statuses={items.map((item) => getQuestionStatus(session, item.id))}
        currentIndex={currentIndex}
        disabled={submitting}
        onSelect={(index) => {
          dispatch({ type: 'goTo', index });
        }}
      />

      <ConfirmDialog
        visible={confirmingSubmit}
        title={t('review.session.confirmSubmit.title')}
        description={t('review.session.confirmSubmit.unanswered', { count: unanswered })}
        confirmLabel={t('review.session.confirmSubmit.ok')}
        cancelLabel={t('review.session.confirmSubmit.cancel')}
        onConfirm={() => {
          setConfirmingSubmit(false);
          void submit();
        }}
        onDismiss={() => {
          setConfirmingSubmit(false);
        }}
      />
      <ConfirmDialog
        visible={pendingLeave !== null}
        title={t('review.session.leave.title')}
        description={t('review.session.leave.content')}
        confirmLabel={t('review.session.leave.ok')}
        cancelLabel={t('review.session.leave.cancel')}
        destructive
        onConfirm={() => {
          setConfirmedLeave(pendingLeave);
          setPendingLeave(null);
        }}
        onDismiss={() => {
          setPendingLeave(null);
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  iconEnd: { flexDirection: 'row-reverse' },
  failure: { gap: spacing.xs },
});
