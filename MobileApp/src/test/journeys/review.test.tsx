import { act, fireEvent, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import { QUICK_START_QUANTITY } from '@/config/constants';
import type { ReviewResult, ReviewSelection } from '@/features/review/types';
import { i18n } from '@/i18n';

import { lastOf } from '../lastOf';
import { EMPTY_OVERVIEW, makeReviewOptions, makeVocabulary, SETTINGS } from '../fixtures';
import { mockApi, ok, route, type MockHandler } from '../mockApi';
import { renderApp } from '../renderApp';

const t = i18n.t.bind(i18n);

const APPLE = makeVocabulary();
const BOOK = makeVocabulary({
  id: '0193b1c2-0000-7000-8000-000000000002',
  word: 'book',
  vietnameseMeaning: 'quyển sách',
  englishMeaning: 'a set of printed pages',
});

const SELECTION: ReviewSelection = {
  mode: 'random',
  items: [APPLE, BOOK].map((word) => ({
    id: word.id,
    vietnameseMeaning: word.vietnameseMeaning,
    englishMeaning: word.englishMeaning,
    wordClass: word.wordClass,
    image: null,
    isNew: true,
  })),
};

const RESULT: ReviewResult = {
  submissionId: '0193b1c2-0000-7000-8000-0000000000ff',
  submittedAt: '2026-12-09T08:00:00.000Z',
  totalQuestions: 2,
  correctCount: 1,
  incorrectCount: 0,
  skippedCount: 1,
  percentage: 50,
  items: [
    { ...resultItem(APPLE), submittedAnswer: 'apple', status: 'correct' },
    { ...resultItem(BOOK), submittedAnswer: null, status: 'skipped' },
  ],
  removedVocabularyIds: [],
};

function resultItem(word: typeof APPLE) {
  const { id, word: text, vietnameseMeaning, englishMeaning, wordClass, ipa, image } = word;
  return { vocabularyId: id, word: text, vietnameseMeaning, englishMeaning, wordClass, ipa, image };
}

function reviewBackend(): MockHandler[] {
  return [
    route('GET', '/review/options', ok(makeReviewOptions(2))),
    route('POST', '/review/selections', ok(SELECTION)),
    route('POST', '/review/submissions', ok(RESULT)),
    route('GET', '/statistics/overview', ok({ ...EMPTY_OVERVIEW, totalWords: 2 })),
    route('GET', '/settings', ok(SETTINGS)),
  ];
}

async function startRandomReview() {
  await renderApp('/review');
  await fireEvent.press(await screen.findByText(t('review.setup.modes.random.label')));
  await fireEvent.press(screen.getByText(t('review.setup.start')));
  await screen.findByText(t('review.session.progress', { current: 1, total: 2 }));
}

describe('review', () => {
  it('runs a review from setup to results', async () => {
    const { calls } = mockApi(...reviewBackend());
    await startRandomReview();

    await fireEvent.changeText(screen.getByLabelText(t('review.session.answerLabel')), 'apple');
    await fireEvent.press(screen.getByText(t('review.session.next')));
    await screen.findByText(t('review.session.progress', { current: 2, total: 2 }));
    await fireEvent.press(screen.getByText(t('review.session.submit')));
    await screen.findByText(t('review.session.confirmSubmit.unanswered', { count: 1 }));
    await fireEvent.press(lastOf(screen.getAllByText(t('review.session.confirmSubmit.ok'))));

    expect(await screen.findByText(t('review.results.skippedTitle'))).toBeOnTheScreen();
    expect(screen.getByLabelText(`${t('review.results.correct')}: 1`)).toBeOnTheScreen();
    expect(calls.find((call) => call.path === '/review/selections')?.body).toMatchObject({
      mode: 'random',
    });
    expect(calls.find((call) => call.path === '/review/submissions')?.body).toMatchObject({
      answers: [
        { vocabularyId: APPLE.id, answer: 'apple' },
        { vocabularyId: BOOK.id, answer: null },
      ],
    });
  });

  it('asks before leaving a review that was not submitted', async () => {
    const { calls } = mockApi(...reviewBackend());
    await startRandomReview();

    await act(() => {
      router.back();
    });
    expect(await screen.findByText(t('review.session.leave.title'))).toBeOnTheScreen();
    await fireEvent.press(screen.getByText(t('review.session.leave.ok')));

    expect(await screen.findByText(t('review.setup.start'))).toBeOnTheScreen();
    expect(calls.some((call) => call.path === '/review/submissions')).toBe(false);
  });

  it('stays in the review when the person chooses to stay', async () => {
    mockApi(...reviewBackend());
    await startRandomReview();
    await fireEvent.changeText(screen.getByLabelText(t('review.session.answerLabel')), 'apple');

    await act(() => {
      router.back();
    });
    await fireEvent.press(await screen.findByText(t('review.session.leave.cancel')));

    expect(
      screen.getByText(t('review.session.progress', { current: 1, total: 2 })),
    ).toBeOnTheScreen();
    expect(screen.getByDisplayValue('apple')).toBeOnTheScreen();
  });

  it('starts a random review from the Home Quick Start card', async () => {
    const { calls } = mockApi(...reviewBackend());
    await renderApp('/');

    await fireEvent.press(await screen.findByText(t('home.quickStart.button')));

    expect(
      await screen.findByText(t('review.session.progress', { current: 1, total: 2 })),
    ).toBeOnTheScreen();
    expect(calls.find((call) => call.path === '/review/selections')?.body).toMatchObject({
      mode: 'random',
      // Quick Start asks for at most QUICK_START_QUANTITY words, never more than exist.
      quantity: Math.min(QUICK_START_QUANTITY, 2),
    });
  });
});
