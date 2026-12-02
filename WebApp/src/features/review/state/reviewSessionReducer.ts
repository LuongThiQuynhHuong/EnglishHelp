import type { ReviewQuestion, ReviewResult, SelectionRequest, SubmittedAnswer } from '../types.ts';

/**
 * The in-progress review session (WebApp/AI/Rules/state-and-data.md → Review session reducer).
 *
 * Pure and framework-free, so every transition is unit-tested. Answers live here until the one
 * final submit; nothing is sent while the user navigates, answers, skips or revisits.
 */

export type SubmitState =
  { state: 'idle' } | { state: 'submitting' } | { state: 'failed'; error: unknown };

export interface ActiveSession {
  status: 'active';
  /** What was requested, so "Review again" can start an equivalent new session. */
  request: SelectionRequest;
  /** Created once at start; reused for every retry so the backend never counts twice. */
  submissionId: string;
  items: readonly ReviewQuestion[];
  currentIndex: number;
  /** Typed answers by vocabulary id (raw text; blank means not answered). */
  answers: Readonly<Record<string, string>>;
  /** Questions the user explicitly skipped (and has not answered since). */
  skipped: Readonly<Record<string, true>>;
  submit: SubmitState;
}

export type ReviewSessionState =
  | { status: 'idle' }
  | ActiveSession
  | { status: 'completed'; request: SelectionRequest; result: ReviewResult };

export type ReviewSessionAction =
  | {
      type: 'start';
      request: SelectionRequest;
      items: readonly ReviewQuestion[];
      submissionId: string;
    }
  | { type: 'answer'; vocabularyId: string; value: string }
  | { type: 'goTo'; index: number }
  | { type: 'next' }
  | { type: 'previous' }
  | { type: 'skip' }
  | { type: 'submitStarted' }
  | { type: 'submitFailed'; error: unknown }
  | { type: 'submitSucceeded'; result: ReviewResult }
  | { type: 'reset' };

export const initialReviewSessionState: ReviewSessionState = { status: 'idle' };

export function reviewSessionReducer(
  state: ReviewSessionState,
  action: ReviewSessionAction,
): ReviewSessionState {
  switch (action.type) {
    case 'start':
      if (action.items.length === 0) return state;
      return {
        status: 'active',
        request: action.request,
        submissionId: action.submissionId,
        items: action.items,
        currentIndex: 0,
        answers: {},
        skipped: {},
        submit: { state: 'idle' },
      };

    case 'reset':
      return initialReviewSessionState;

    case 'submitSucceeded':
      if (state.status !== 'active') return state;
      return { status: 'completed', request: state.request, result: action.result };

    case 'submitFailed':
      if (state.status !== 'active') return state;
      return { ...state, submit: { state: 'failed', error: action.error } };

    case 'submitStarted':
      if (state.status !== 'active' || state.submit.state === 'submitting') return state;
      return { ...state, submit: { state: 'submitting' } };

    default:
      // Every remaining action edits the session; all are frozen while a submit is in flight,
      // so the answers sent are exactly the answers shown.
      if (state.status !== 'active' || state.submit.state === 'submitting') return state;
      return editSession(state, action);
  }
}

type EditAction = Extract<
  ReviewSessionAction,
  { type: 'answer' | 'goTo' | 'next' | 'previous' | 'skip' }
>;

function editSession(session: ActiveSession, action: EditAction): ActiveSession {
  switch (action.type) {
    case 'answer': {
      // Typing something turns a skipped question into an answered one.
      const skipped =
        action.value.trim() === ''
          ? session.skipped
          : withoutKey(session.skipped, action.vocabularyId);
      return {
        ...session,
        answers: { ...session.answers, [action.vocabularyId]: action.value },
        skipped,
      };
    }
    case 'goTo':
      return { ...session, currentIndex: clampIndex(session, action.index) };
    case 'next':
      return { ...session, currentIndex: clampIndex(session, session.currentIndex + 1) };
    case 'previous':
      return { ...session, currentIndex: clampIndex(session, session.currentIndex - 1) };
    case 'skip': {
      const current = session.items[session.currentIndex];
      if (current === undefined) return session;
      return {
        ...session,
        answers: withoutKey(session.answers, current.id),
        skipped: { ...session.skipped, [current.id]: true },
        currentIndex: clampIndex(session, session.currentIndex + 1),
      };
    }
  }
}

function withoutKey<T>(record: Readonly<Record<string, T>>, key: string): Record<string, T> {
  return Object.fromEntries(Object.entries(record).filter(([entryKey]) => entryKey !== key));
}

function clampIndex(session: ActiveSession, index: number): number {
  return Math.min(Math.max(index, 0), session.items.length - 1);
}

// -------------------------------------------------------------------------------------------
// Selectors
// -------------------------------------------------------------------------------------------

export type QuestionStatus = 'answered' | 'skipped' | 'unanswered';

export function getQuestionStatus(session: ActiveSession, vocabularyId: string): QuestionStatus {
  if ((session.answers[vocabularyId] ?? '').trim() !== '') return 'answered';
  return session.skipped[vocabularyId] ? 'skipped' : 'unanswered';
}

export function countQuestionStatuses(session: ActiveSession): Record<QuestionStatus, number> {
  const counts: Record<QuestionStatus, number> = { answered: 0, skipped: 0, unanswered: 0 };
  for (const item of session.items) counts[getQuestionStatus(session, item.id)] += 1;
  return counts;
}

/** The submit payload in session order. Blank and skipped answers are sent as null. */
export function toSubmittedAnswers(session: ActiveSession): SubmittedAnswer[] {
  return session.items.map((item) => {
    const answer = session.answers[item.id] ?? '';
    return { vocabularyId: item.id, answer: answer.trim() === '' ? null : answer };
  });
}
