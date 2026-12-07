import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { vocabularyFixture } from '@/test/fixtures.ts';
import { healthy, mockApi, ok, route, type MockRequest } from '@/test/mockApi.ts';
import { currentLocation, renderApp } from '@/test/renderApp.tsx';

const bank = vocabularyFixture({
  word: 'bank',
  vietnameseMeaning: 'Ngân hàng',
  englishMeaning: 'keeps money',
  wordClass: 'noun',
  ipa: '/bæŋk/',
});

/** Fake search: returns `bank` for any term contained in it, nothing otherwise. */
const searchRoute = route('GET', '/vocabularies', (request: MockRequest) => {
  const q = request.query.get('q') ?? '';
  const hit = [bank.word, bank.vietnameseMeaning, bank.englishMeaning, bank.ipa ?? ''].some(
    (field) => field.toLowerCase().includes(q.toLowerCase()),
  );
  const items = hit ? [bank] : [];
  return ok(items, { page: 1, pageSize: 20, total: items.length });
});

describe('Search page', () => {
  it('prompts for a search term and sends no request until one is typed', async () => {
    const { calls } = mockApi(healthy, searchRoute);
    renderApp('/search');

    expect(await screen.findByText('Search your vocabulary')).toBeTruthy();
    expect(calls.some((call) => call.path === '/vocabularies')).toBe(false);
  });

  it('searches after typing (one debounced request), highlights matches and syncs the URL', async () => {
    const { calls } = mockApi(healthy, searchRoute);
    renderApp('/search');

    await userEvent.type(
      await screen.findByRole('searchbox', { name: 'Search vocabulary' }),
      'ngân',
    );

    expect(await screen.findByText('Results: 1')).toBeTruthy();
    const marked = document.querySelectorAll('mark');
    expect([...marked].map((mark) => mark.textContent)).toEqual(['Ngân']);
    // React Router commits navigations as transitions, so the URL may settle just after render.
    await waitFor(() => {
      expect(currentLocation.search).toBe('?q=ng%C3%A2n');
    });

    const searchCalls = calls.filter((call) => call.path === '/vocabularies');
    expect(searchCalls.map((call) => call.query.get('q'))).toEqual(['ngân']);
  });

  it('shows the IPA and word class of each result and highlights an IPA match', async () => {
    mockApi(healthy, searchRoute);
    renderApp('/search?q=bæŋ');

    expect(await screen.findByText('Noun')).toBeTruthy();
    expect([...document.querySelectorAll('mark')].map((mark) => mark.textContent)).toEqual(['bæŋ']);
  });

  it('says so when nothing matches', async () => {
    mockApi(healthy, searchRoute);
    renderApp('/search');

    await userEvent.type(
      await screen.findByRole('searchbox', { name: 'Search vocabulary' }),
      'zebra',
    );

    expect(await screen.findByText('No results for “zebra”')).toBeTruthy();
  });

  it('runs the search from the URL on load', async () => {
    const { calls } = mockApi(healthy, searchRoute);
    renderApp('/search?q=money');

    expect(await screen.findByRole('link', { name: 'bank' })).toBeTruthy();
    await waitFor(() => {
      expect(calls.find((call) => call.path === '/vocabularies')?.query.get('q')).toBe('money');
    });
  });
});
