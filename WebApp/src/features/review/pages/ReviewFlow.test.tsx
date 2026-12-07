import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { apiError, healthy, mockApi, ok, route, type MockRequest } from '@/test/mockApi.ts';
import { currentLocation, renderApp } from '@/test/renderApp.tsx';

import type {
  ReviewOptions,
  ReviewQuestion,
  ReviewResult,
  ReviewResultItem,
  SubmittedAnswer,
} from '../types.ts';

const ID = {
  apple: '0193b1c2-0000-7000-8000-00000000000a',
  bank: '0193b1c2-0000-7000-8000-00000000000b',
  cat: '0193b1c2-0000-7000-8000-00000000000c',
};
type WordKey = keyof typeof ID;
const KEYS = Object.keys(ID) as WordKey[];

const words: Record<WordKey, { word: string; vi: string; en: string }> = {
  apple: { word: 'apple', vi: 'quả táo', en: 'a round fruit' },
  bank: { word: 'bank', vi: 'ngân hàng', en: 'a place that keeps money' },
  cat: { word: 'cat', vi: 'con mèo', en: 'a small furry pet' },
};

const questions: ReviewQuestion[] = KEYS.map((key) => ({
  id: ID[key],
  vietnameseMeaning: words[key].vi,
  englishMeaning: words[key].en,
  wordClass: 'noun',
  image: null,
  isNew: key === 'cat',
}));

const options: ReviewOptions = {
  groupSize: 30,
  totalWords: 15,
  eligible: { random: 15, newest: 15, mostMistaken: 2 },
  groups: [
    { index: 1, size: 15, from: '2026-11-01T00:00:00.000Z', to: '2026-11-20T00:00:00.000Z' },
  ],
};

const optionsRoute = route('GET', '/review/options', ok(options));
const selectionRoute = route(
  'POST',
  '/review/selections',
  ok({ mode: 'random', items: questions }),
);

/** A fake scorer (case-insensitive, like the backend), so the results match the answers. */
function scored(request: MockRequest): ReviewResult {
  const body = request.body as { submissionId: string; answers: SubmittedAnswer[] };
  const items: ReviewResultItem[] = body.answers.map(({ vocabularyId, answer }) => {
    const key = KEYS.find((candidate) => ID[candidate] === vocabularyId);
    const word = key === undefined ? undefined : words[key];
    const status =
      answer === null
        ? 'skipped'
        : answer.trim().toLowerCase() === word?.word
          ? 'correct'
          : 'incorrect';
    return {
      vocabularyId,
      word: word?.word ?? '?',
      vietnameseMeaning: word?.vi ?? '',
      englishMeaning: word?.en ?? '',
      wordClass: 'noun',
      ipa: '/ipa/',
      image: null,
      submittedAnswer: answer,
      status,
    };
  });
  const count = (status: string) => items.filter((item) => item.status === status).length;
  return {
    submissionId: body.submissionId,
    submittedAt: '2026-12-02T10:00:00.000Z',
    totalQuestions: items.length,
    correctCount: count('correct'),
    incorrectCount: count('incorrect'),
    skippedCount: count('skipped'),
    percentage: Math.round((count('correct') / items.length) * 1000) / 10,
    items,
    removedVocabularyIds: [],
  };
}

const submissionRoute = route('POST', '/review/submissions', (request) => ({
  status: 201,
  body: { data: scored(request), meta: { replayed: false } },
}));

const submissions = (calls: MockRequest[]) =>
  calls.filter((call) => call.path === '/review/submissions');

/** From the setup page: choose Random (10 words) and start. */
async function startRandomSession() {
  const user = userEvent.setup();
  await user.click(await screen.findByRole('radio', { name: /Random/ }));
  await user.click(screen.getByRole('button', { name: /Start review/ }));
  await screen.findByText('Question 1 of 3');
  return user;
}

const answerBox = () => screen.getByRole('textbox', { name: 'Type the English word' });
// The button's accessible name also contains its icon's label.
const submitButton = () => screen.getByRole('button', { name: /Submit$/ });

async function confirmInDialog(user: ReturnType<typeof userEvent.setup>, button: string) {
  // Closed antd modals can linger in the DOM during their exit animation: use the newest.
  const dialog = (await screen.findAllByRole('dialog')).at(-1);
  if (dialog === undefined) throw new Error('No dialog open');
  await user.click(within(dialog).getByRole('button', { name: button }));
}

/** The antd Card whose title is `title` (fails the test clearly if there is none). */
function cardTitled(title: string): HTMLElement {
  const card = screen.getByText(title).closest<HTMLElement>('.ant-card');
  if (card === null) throw new Error(`No card titled "${title}"`);
  return card;
}

describe('Review setup', () => {
  it('lists the modes with their counts and disables presets above the eligible count', async () => {
    mockApi(
      healthy,
      route(
        'GET',
        '/review/options',
        ok({ ...options, eligible: { random: 15, newest: 15, mostMistaken: 0 } }),
      ),
    );
    renderApp('/review');
    const user = userEvent.setup();

    expect(await screen.findByRole('radio', { name: /By group/ })).toHaveProperty('checked', true);
    expect(screen.getByRole('radio', { name: /Most mistaken/ })).toHaveProperty('disabled', true);
    expect(screen.getByText('No mistakes and no New words. Great job!')).toBeTruthy();

    await user.click(screen.getByRole('radio', { name: /Random/ }));

    expect(screen.getByRole('radio', { name: '10' })).toHaveProperty('checked', true);
    expect(screen.getByRole('radio', { name: '20' })).toHaveProperty('disabled', true);
    expect(screen.getByRole('radio', { name: '30' })).toHaveProperty('disabled', true);
  });

  it('starts the chosen mode and quantity, then opens the session', async () => {
    const { calls } = mockApi(healthy, optionsRoute, selectionRoute);
    renderApp('/review');

    await startRandomSession();

    const selection = calls.find((call) => call.path === '/review/selections');
    expect(selection?.body).toEqual({ mode: 'random', quantity: 10 });
    await waitFor(() => {
      expect(currentLocation.pathname).toBe('/review/session');
    });
  });

  it('starts a group session with the selected group', async () => {
    const { calls } = mockApi(healthy, optionsRoute, selectionRoute);
    renderApp('/review');

    await userEvent.click(await screen.findByRole('button', { name: /Start review/ }));

    await screen.findByText('Question 1 of 3');
    expect(calls.find((call) => call.path === '/review/selections')?.body).toEqual({
      mode: 'group',
      groupIndex: 1,
    });
  });

  it('shows the backend reason when the selection is rejected', async () => {
    mockApi(
      healthy,
      optionsRoute,
      route(
        'POST',
        '/review/selections',
        apiError(422, 'REVIEW_QUANTITY_EXCEEDS_AVAILABLE', { available: 4 }),
      ),
    );
    renderApp('/review');

    await userEvent.click(await screen.findByRole('button', { name: /Start review/ }));

    expect(
      await screen.findByText(
        'Only 4 words are available for this choice. Choose a smaller number.',
      ),
    ).toBeTruthy();
  });

  it('shows an empty state when there are no words', async () => {
    mockApi(
      healthy,
      route(
        'GET',
        '/review/options',
        ok({
          groupSize: 30,
          totalWords: 0,
          eligible: { random: 0, newest: 0, mostMistaken: 0 },
          groups: [],
        }),
      ),
    );
    renderApp('/review');

    expect(await screen.findByText('Nothing to review yet')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Add your first word/ })).toBeTruthy();
  });
});

describe('Review session', () => {
  it('redirects to the setup page when there is no session (e.g. after a reload)', async () => {
    mockApi(healthy, optionsRoute);
    renderApp('/review/session');

    await waitFor(() => {
      expect(currentLocation.pathname).toBe('/review');
    });
  });

  it('shows the clues and progress but never the English word', async () => {
    mockApi(healthy, optionsRoute, selectionRoute);
    renderApp('/review');
    await startRandomSession();

    expect(screen.getByText('quả táo')).toBeTruthy();
    expect(screen.getByText('a round fruit')).toBeTruthy();
    // The word class is a clue; the IPA is never part of a question (it would give the word away).
    expect(screen.getByText('Noun')).toBeTruthy();
    expect(screen.queryByText('/ipa/')).toBeNull();
    expect(screen.queryByText('apple')).toBeNull();
    expect(screen.getByText('0 answered · 0 skipped')).toBeTruthy();
  });

  it('answers, skips, revisits a skipped question, confirms and shows the results', async () => {
    const { calls } = mockApi(healthy, optionsRoute, selectionRoute, submissionRoute);
    renderApp('/review');
    const user = await startRandomSession();

    await user.type(answerBox(), ' Apple {Enter}');
    expect(await screen.findByText('Question 2 of 3')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Skip' }));
    expect(await screen.findByText('Question 3 of 3')).toBeTruthy();
    expect(screen.getByText('New')).toBeTruthy(); // cat is a New word
    expect(screen.getByText('1 answered · 1 skipped')).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Question 2: skipped' }));
    expect(await screen.findByText('Question 2 of 3')).toBeTruthy();
    await user.type(answerBox(), 'bunk');

    await user.click(submitButton());
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/1 question is not answered/)).toBeTruthy();
    expect(submissions(calls)).toHaveLength(0);
    await user.click(within(dialog).getByRole('button', { name: 'Submit' }));

    expect(await screen.findByRole('heading', { level: 2, name: 'Results' })).toBeTruthy();
    expect(submissions(calls)[0]?.body).toMatchObject({
      answers: [
        { vocabularyId: ID.apple, answer: ' Apple ' },
        { vocabularyId: ID.bank, answer: 'bunk' },
        { vocabularyId: ID.cat, answer: null },
      ],
    });

    const incorrect = cardTitled('Incorrect answers');
    expect(within(incorrect).getByRole('link', { name: 'bank' })).toHaveProperty(
      'href',
      expect.stringContaining(`/vocabulary/${ID.bank}`),
    );
    expect(screen.getByText('Your answer: bunk')).toBeTruthy();
    // The results reveal the word, so both the word class and the IPA are shown.
    expect(within(incorrect).getByText('Noun')).toBeTruthy();
    expect(within(incorrect).getByText('/ipa/')).toBeTruthy();
    const skipped = cardTitled('Skipped questions');
    expect(within(skipped).getByText('cat')).toBeTruthy();
    // Statistic renders the integer and decimal parts in separate elements.
    expect(screen.getByText('Score').closest('.ant-statistic')?.textContent).toContain('33.3%');
    await waitFor(() => {
      expect(currentLocation.pathname).toBe('/review/results');
    });
  });

  it('sends one submission for a double click', async () => {
    const { calls } = mockApi(healthy, optionsRoute, selectionRoute, submissionRoute);
    renderApp('/review');
    const user = await startRandomSession();
    for (const [index, word] of ['apple', 'bank', 'cat'].entries()) {
      await user.click(
        screen.getByRole('button', { name: new RegExp(`^Question ${String(index + 1)}:`) }),
      );
      await user.type(answerBox(), word);
    }

    await user.dblClick(submitButton());

    expect(await screen.findByText('Every answer was correct. Well done!')).toBeTruthy();
    expect(submissions(calls)).toHaveLength(1);
  });

  it('keeps the session after a failed submit and retries with the same submissionId', async () => {
    let failing = true;
    const { calls } = mockApi(
      healthy,
      optionsRoute,
      selectionRoute,
      (request) =>
        request.path === '/review/submissions' && failing ? 'network-error' : undefined,
      submissionRoute,
    );
    renderApp('/review');
    const user = await startRandomSession();
    await user.type(answerBox(), 'apple');
    await user.click(submitButton());
    await confirmInDialog(user, 'Submit');

    expect(
      await screen.findByText(
        'Your answers have not been submitted yet. You can safely try again.',
      ),
    ).toBeTruthy();
    expect(answerBox()).toHaveProperty('value', 'apple');

    failing = false;
    await user.click(screen.getByRole('button', { name: /Retry/ }));

    expect(await screen.findByRole('heading', { level: 2, name: 'Results' })).toBeTruthy();
    const [first, second] = submissions(calls).map(
      (call) => (call.body as { submissionId: string }).submissionId,
    );
    expect(first).toBeDefined();
    expect(second).toBe(first);
  });

  it('asks before leaving through the menu, and stays when the user cancels', async () => {
    mockApi(
      healthy,
      optionsRoute,
      selectionRoute,
      route('GET', '/statistics/overview', apiError(500, 'INTERNAL_ERROR')),
    );
    renderApp('/review');
    const user = await startRandomSession();
    const homeLink = () => within(screen.getByRole('menu')).getByRole('link', { name: /Home/ });

    await user.click(homeLink());
    await confirmInDialog(user, 'Stay');

    expect(currentLocation.pathname).toBe('/review/session');
    expect(screen.getByText('Question 1 of 3')).toBeTruthy();

    await user.click(homeLink());
    await confirmInDialog(user, 'Leave');

    await waitFor(() => {
      expect(currentLocation.pathname).toBe('/');
    });
  });

  it('asks before leaving with the browser Back button', async () => {
    mockApi(healthy, optionsRoute, selectionRoute);
    const { router } = renderApp('/review');
    await startRandomSession();

    await router.navigate(-1);

    expect(await screen.findByRole('dialog', { name: 'Leave this review?' })).toBeTruthy();
    expect(currentLocation.pathname).toBe('/review/session');
  });

  it('does not show the left session again after leaving to the setup page', async () => {
    mockApi(healthy, optionsRoute, selectionRoute);
    const { router } = renderApp('/review');
    const user = await startRandomSession();

    await router.navigate(-1);
    await confirmInDialog(user, 'Leave');
    await screen.findByRole('button', { name: /Start review/ });
    await router.navigate('/review/session');

    await waitFor(() => {
      expect(currentLocation.pathname).toBe('/review');
    });
  });
});

describe('Review results', () => {
  it('starts a new session with the same settings on "Review again"', async () => {
    const { calls } = mockApi(healthy, optionsRoute, selectionRoute, submissionRoute);
    renderApp('/review');
    const user = await startRandomSession();
    await user.click(submitButton());
    await confirmInDialog(user, 'Submit');
    await screen.findByRole('heading', { level: 2, name: 'Results' });

    await user.click(screen.getByRole('button', { name: /Review again/ }));

    expect(await screen.findByText('Question 1 of 3')).toBeTruthy();
    const selections = calls.filter((call) => call.path === '/review/selections');
    expect(selections.map((call) => call.body)).toEqual([
      { mode: 'random', quantity: 10 },
      { mode: 'random', quantity: 10 },
    ]);
  });
});
