import { describe, expect, it } from 'vitest';

import type { ReviewQuestion, ReviewResult, SelectionRequest } from '../types.ts';

import {
  countQuestionStatuses,
  getQuestionStatus,
  initialReviewSessionState,
  reviewSessionReducer,
  toSubmittedAnswers,
  type ActiveSession,
  type ReviewSessionAction,
  type ReviewSessionState,
} from './reviewSessionReducer.ts';

const question = (id: string): ReviewQuestion => ({
  id,
  vietnameseMeaning: `vi ${id}`,
  englishMeaning: `en ${id}`,
  wordClass: null,
  image: null,
  isNew: false,
});

const request: SelectionRequest = { mode: 'random', quantity: 3 };
const items = [question('a'), question('b'), question('c')];
const result: ReviewResult = {
  submissionId: 'sub-1',
  submittedAt: '2026-12-02T00:00:00.000Z',
  totalQuestions: 3,
  correctCount: 1,
  incorrectCount: 1,
  skippedCount: 1,
  percentage: 33.3,
  items: [],
  removedVocabularyIds: [],
};

function run(...actions: ReviewSessionAction[]): ReviewSessionState {
  return actions.reduce(reviewSessionReducer, initialReviewSessionState);
}

function active(...actions: ReviewSessionAction[]): ActiveSession {
  const state = run({ type: 'start', request, items, submissionId: 'sub-1' }, ...actions);
  if (state.status !== 'active') throw new Error(`expected active, got ${state.status}`);
  return state;
}

describe('reviewSessionReducer', () => {
  describe('start / reset', () => {
    it('starts at the first question with no answers and the given submissionId', () => {
      expect(active()).toEqual({
        status: 'active',
        request,
        submissionId: 'sub-1',
        items,
        currentIndex: 0,
        answers: {},
        skipped: {},
        submit: { state: 'idle' },
      });
    });

    it('ignores a start without questions', () => {
      expect(run({ type: 'start', request, items: [], submissionId: 'x' })).toEqual({
        status: 'idle',
      });
    });

    it('starting again replaces the old session (new id, answers cleared)', () => {
      const state = run(
        { type: 'start', request, items, submissionId: 'old' },
        { type: 'answer', vocabularyId: 'a', value: 'x' },
        { type: 'start', request, items, submissionId: 'new' },
      );

      expect(state).toMatchObject({ submissionId: 'new', answers: {}, currentIndex: 0 });
    });

    it('reset returns to idle from any state', () => {
      expect(reviewSessionReducer(active(), { type: 'reset' })).toEqual({ status: 'idle' });
    });
  });

  describe('navigation', () => {
    it('moves next and previous within bounds', () => {
      expect(active({ type: 'next' }).currentIndex).toBe(1);
      expect(active({ type: 'next' }, { type: 'next' }, { type: 'next' }).currentIndex).toBe(2);
      expect(active({ type: 'previous' }).currentIndex).toBe(0);
    });

    it('jumps to any question, clamping out-of-range indexes', () => {
      expect(active({ type: 'goTo', index: 2 }).currentIndex).toBe(2);
      expect(active({ type: 'goTo', index: 99 }).currentIndex).toBe(2);
      expect(active({ type: 'goTo', index: -1 }).currentIndex).toBe(0);
    });

    it('does nothing when there is no active session', () => {
      expect(run({ type: 'next' })).toEqual({ status: 'idle' });
    });
  });

  describe('answers and skipping', () => {
    it('stores and changes an answer at any time', () => {
      const state = active(
        { type: 'answer', vocabularyId: 'a', value: 'aple' },
        { type: 'next' },
        { type: 'goTo', index: 0 },
        { type: 'answer', vocabularyId: 'a', value: 'apple' },
      );

      expect(state.answers).toEqual({ a: 'apple' });
      expect(getQuestionStatus(state, 'a')).toBe('answered');
    });

    it('skip clears the current answer, marks it skipped and moves on', () => {
      const state = active({ type: 'answer', vocabularyId: 'a', value: 'apple' }, { type: 'skip' });

      expect(state.answers).toEqual({});
      expect(state.currentIndex).toBe(1);
      expect(getQuestionStatus(state, 'a')).toBe('skipped');
    });

    it('stays on the last question when skipping it', () => {
      expect(active({ type: 'goTo', index: 2 }, { type: 'skip' }).currentIndex).toBe(2);
    });

    it('lets a skipped question be revisited and answered', () => {
      const state = active(
        { type: 'skip' },
        { type: 'goTo', index: 0 },
        { type: 'answer', vocabularyId: 'a', value: 'apple' },
      );

      expect(getQuestionStatus(state, 'a')).toBe('answered');
      expect(state.skipped).toEqual({});
    });

    it('keeps a question skipped while only whitespace is typed', () => {
      const state = active(
        { type: 'skip' },
        { type: 'goTo', index: 0 },
        { type: 'answer', vocabularyId: 'a', value: '  ' },
      );

      expect(getQuestionStatus(state, 'a')).toBe('skipped');
    });

    it('counts answered, skipped and unanswered questions', () => {
      const state = active(
        { type: 'answer', vocabularyId: 'a', value: 'x' },
        { type: 'next' },
        {
          type: 'skip',
        },
      );

      expect(countQuestionStatuses(state)).toEqual({ answered: 1, skipped: 1, unanswered: 1 });
    });
  });

  describe('submit lifecycle', () => {
    it('freezes answers and navigation while submitting', () => {
      const submitting = active(
        { type: 'answer', vocabularyId: 'a', value: 'x' },
        {
          type: 'submitStarted',
        },
      );

      for (const action of [
        { type: 'answer', vocabularyId: 'a', value: 'changed' },
        { type: 'next' },
        { type: 'skip' },
        { type: 'goTo', index: 2 },
        { type: 'submitStarted' },
      ] satisfies ReviewSessionAction[]) {
        expect(reviewSessionReducer(submitting, action)).toBe(submitting);
      }
    });

    it('keeps the session and its submissionId after a failure, so Retry reuses the id', () => {
      const error = new Error('offline');
      const failed = active({ type: 'submitStarted' }, { type: 'submitFailed', error });

      expect(failed.submit).toEqual({ state: 'failed', error });
      expect(failed.submissionId).toBe('sub-1');
      expect(reviewSessionReducer(failed, { type: 'submitStarted' })).toMatchObject({
        submissionId: 'sub-1',
        submit: { state: 'submitting' },
      });
    });

    it('allows editing again after a failure', () => {
      const state = active(
        { type: 'submitStarted' },
        { type: 'submitFailed', error: new Error('x') },
        { type: 'answer', vocabularyId: 'b', value: 'bank' },
      );

      expect(state.answers).toEqual({ b: 'bank' });
    });

    it('completes with the result and the original request (for "Review again")', () => {
      const state = reviewSessionReducer(active({ type: 'submitStarted' }), {
        type: 'submitSucceeded',
        result,
      });

      expect(state).toEqual({ status: 'completed', request, result });
    });
  });

  describe('toSubmittedAnswers', () => {
    it('sends every question in session order, with blank and skipped answers as null', () => {
      const state = active(
        { type: 'answer', vocabularyId: 'a', value: ' Apple ' },
        { type: 'answer', vocabularyId: 'b', value: '   ' },
        { type: 'goTo', index: 2 },
        { type: 'skip' },
      );

      expect(toSubmittedAnswers(state)).toEqual([
        { vocabularyId: 'a', answer: ' Apple ' },
        { vocabularyId: 'b', answer: null },
        { vocabularyId: 'c', answer: null },
      ]);
    });
  });
});
