import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { apiError, healthy, mockApi, ok, route } from '@/test/mockApi.ts';
import { currentLocation, renderApp } from '@/test/renderApp.tsx';

import type { StatisticsOverview } from '../api/statisticsApi.ts';

const BANK_ID = '0193b1c2-0000-7000-8000-00000000000b';

const overview: StatisticsOverview = {
  totalWords: 4,
  reviewedWords: 3,
  unreviewedWords: 1,
  mostMistaken: [
    { id: BANK_ID, word: 'bank', incorrectCount: 3, lastReviewedAt: '2026-11-30T10:00:00.000Z' },
    {
      id: '0193b1c2-0000-7000-8000-00000000000d',
      word: 'river',
      incorrectCount: 1,
      lastReviewedAt: '2026-11-30T10:00:00.000Z',
    },
  ],
  recentlyAdded: [
    {
      id: '0193b1c2-0000-7000-8000-00000000000c',
      word: 'cat',
      createdAt: '2026-11-29T10:00:00.000Z',
    },
  ],
};

const overviewRoute = (data: StatisticsOverview) => route('GET', '/statistics/overview', ok(data));

const statisticValue = (title: string) =>
  screen.getByText(title).closest('.ant-statistic')?.querySelector('.ant-statistic-content')
    ?.textContent;

/** The antd Card whose title is `title` (fails the test clearly if there is none). */
function cardTitled(title: string): HTMLElement {
  const card = screen.getByText(title).closest<HTMLElement>('.ant-card');
  if (card === null) throw new Error(`No card titled "${title}"`);
  return card;
}

describe('Home dashboard', () => {
  it('shows the totals, the trouble words and the recently added words', async () => {
    mockApi(healthy, overviewRoute(overview));
    renderApp('/');

    await screen.findByText('Total words');
    expect(statisticValue('Total words')).toBe('4');
    expect(statisticValue('Reviewed')).toBe('3');
    expect(statisticValue('Not reviewed yet (New)')).toBe('1');

    const mistaken = cardTitled('Most mistaken');
    const bankLink = within(mistaken).getByRole('link', { name: 'bank' });
    expect(bankLink).toHaveProperty('href', expect.stringContaining(`/vocabulary/${BANK_ID}`));
    expect(within(mistaken).getByText('3 mistakes')).toBeTruthy();
    expect(within(mistaken).getByText('1 mistake')).toBeTruthy();

    const recent = cardTitled('Recently added');
    expect(within(recent).getByRole('link', { name: 'cat' })).toBeTruthy();
  });

  it('starts a random review straight away with Quick Start', async () => {
    const { calls } = mockApi(
      healthy,
      overviewRoute(overview),
      route(
        'POST',
        '/review/selections',
        ok({
          mode: 'random',
          items: [
            {
              id: BANK_ID,
              vietnameseMeaning: 'ngân hàng',
              englishMeaning: 'keeps money',
              wordClass: 'noun',
              image: null,
              isNew: false,
            },
          ],
        }),
      ),
    );
    renderApp('/');

    expect(await screen.findByText('Review 4 random words right now.')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: /Start review/ }));

    expect(await screen.findByText('Question 1 of 1')).toBeTruthy();
    expect(calls.find((call) => call.path === '/review/selections')?.body).toEqual({
      mode: 'random',
      quantity: 4,
    });
    await waitFor(() => {
      expect(currentLocation.pathname).toBe('/review/session');
    });
  });

  it('shows the empty state and disables Quick Start when there are no words', async () => {
    mockApi(
      healthy,
      overviewRoute({
        totalWords: 0,
        reviewedWords: 0,
        unreviewedWords: 0,
        mostMistaken: [],
        recentlyAdded: [],
      }),
    );
    renderApp('/');

    expect(await screen.findByText('No words yet')).toBeTruthy();
    expect(screen.getByText('Add a word first to start reviewing.')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Start review/ })).toHaveProperty('disabled', true);
  });

  it('shows a localized error with Retry when statistics cannot load', async () => {
    let failing = true;
    mockApi(
      healthy,
      (request) =>
        request.path === '/statistics/overview' && failing
          ? apiError(503, 'DATABASE_UNAVAILABLE')
          : undefined,
      overviewRoute(overview),
    );
    renderApp('/');

    expect(
      await screen.findByText('The database is not available. Make sure PostgreSQL is running.'),
    ).toBeTruthy();
    failing = false;
    await userEvent.click(screen.getByRole('button', { name: /Retry/ }));

    expect(await screen.findByText('Total words')).toBeTruthy();
  });
});
