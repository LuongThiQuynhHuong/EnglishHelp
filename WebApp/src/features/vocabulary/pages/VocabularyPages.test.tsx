import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { vocabularyFixture } from '@/test/fixtures.ts';
import { apiError, healthy, mockApi, ok, route } from '@/test/mockApi.ts';
import { currentLocation, renderApp } from '@/test/renderApp.tsx';

const apple = vocabularyFixture();
const bank = vocabularyFixture({
  id: '0193b1c2-0000-7000-8000-000000000002',
  word: 'bank',
  vietnameseMeaning: 'ngân hàng',
  wordClass: null,
  ipa: null,
  reviewCount: 3,
  correctCount: 1,
  incorrectCount: 2,
  lastReviewedAt: '2026-11-30T10:00:00.000Z',
});

/** Opens the antd Select and picks an option by its (English) label. */
async function chooseWordClass(label: string): Promise<void> {
  await userEvent.click(screen.getByLabelText('Word class'));
  await userEvent.click(await screen.findByTitle(label));
}

const listOf = (...items: (typeof apple)[]) =>
  route('GET', '/vocabularies', ok(items, { page: 1, pageSize: 20, total: items.length }));

describe('Vocabulary list', () => {
  it('shows words newest-first with a New badge for never-reviewed words', async () => {
    const { calls } = mockApi(healthy, listOf(apple, bank));
    renderApp('/vocabulary');

    const appleRow = (await screen.findByText('apple')).closest('tr');
    const bankRow = screen.getByText('bank').closest('tr');

    expect(appleRow && within(appleRow).getByText('New')).toBeTruthy();
    expect(bankRow && within(bankRow).queryByText('New')).toBeNull();
    expect(bankRow && within(bankRow).getByText('1 / 2')).toBeTruthy();
    // Word class tag and IPA under the word; a legacy word without them shows neither.
    expect(appleRow && within(appleRow).getByText('Noun')).toBeTruthy();
    expect(appleRow && within(appleRow).getByText('/ˈæp.əl/')).toBeTruthy();
    expect(bankRow && within(bankRow).queryByText('Noun')).toBeNull();

    const listCall = calls.find((call) => call.path === '/vocabularies');
    expect(Object.fromEntries(listCall?.query ?? [])).toMatchObject({
      page: '1',
      pageSize: '20',
      sortBy: 'createdAt',
      sortOrder: 'desc',
    });
  });

  it('shows an empty state that leads to adding the first word', async () => {
    mockApi(healthy, listOf());
    renderApp('/vocabulary');

    expect(await screen.findByText('No words yet')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Add your first word' }));

    expect(await screen.findByRole('heading', { level: 2, name: 'Add a word' })).toBeTruthy();
  });

  it('shows a localized error with Retry when loading fails, and recovers', async () => {
    let failing = true;
    mockApi(
      healthy,
      (request) =>
        request.path === '/vocabularies' && failing ? apiError(500, 'INTERNAL_ERROR') : undefined,
      listOf(apple),
    );
    renderApp('/vocabulary');

    expect(
      await screen.findByText('Something went wrong on the server. Please try again.'),
    ).toBeTruthy();

    failing = false;
    await userEvent.click(screen.getByRole('button', { name: /Retry/ }));

    expect(await screen.findByText('apple')).toBeTruthy();
  });
});

describe('Create word', () => {
  it('shows translated "required" errors and does not submit an empty form', async () => {
    const { calls } = mockApi(healthy);
    renderApp('/vocabulary/create');

    await userEvent.click(await screen.findByRole('button', { name: 'Save' }));

    await waitFor(() => {
      // word, word class, Vietnamese meaning, English meaning (IPA is optional).
      expect(screen.getAllByText('This field is required.')).toHaveLength(4);
    });
    expect(calls.some((call) => call.method === 'POST')).toBe(false);
  });

  it('creates the word and opens its detail page', async () => {
    const created = vocabularyFixture({ word: 'look after', vietnameseMeaning: 'chăm sóc' });
    const { calls } = mockApi(
      healthy,
      route('POST', '/vocabularies', { status: 201, body: { data: created } }),
      route('GET', `/vocabularies/${created.id}`, ok(created)),
    );
    renderApp('/vocabulary/create');

    await userEvent.type(await screen.findByLabelText('English word'), 'look after');
    await chooseWordClass('Phrasal verb');
    await userEvent.type(screen.getByLabelText('IPA (pronunciation)'), '/lʊk ˈɑːftə/');
    await userEvent.type(screen.getByLabelText('Vietnamese meaning'), 'chăm sóc');
    await userEvent.type(screen.getByLabelText('English meaning'), 'to take care of');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByRole('heading', { level: 2, name: 'look after' })).toBeTruthy();
    expect(currentLocation.pathname).toBe(`/vocabulary/${created.id}`);
    expect(calls.find((call) => call.method === 'POST')?.body).toEqual({
      word: 'look after',
      wordClass: 'phrasal_verb',
      ipa: '/lʊk ˈɑːftə/',
      vietnameseMeaning: 'chăm sóc',
      englishMeaning: 'to take care of',
    });
  });

  it('shows backend validation errors next to the field', async () => {
    mockApi(
      healthy,
      route(
        'POST',
        '/vocabularies',
        apiError(400, 'VALIDATION_FAILED', {
          issues: [{ location: 'body', path: 'word', code: 'custom' }],
        }),
      ),
    );
    renderApp('/vocabulary/create');

    await userEvent.type(await screen.findByLabelText('English word'), 'x');
    await chooseWordClass('Noun');
    await userEvent.type(screen.getByLabelText('Vietnamese meaning'), 'y');
    await userEvent.type(screen.getByLabelText('English meaning'), 'z');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByText('This value is not valid.')).toBeTruthy();
  });
});

describe('Word detail', () => {
  it('shows meanings and review statistics', async () => {
    mockApi(healthy, route('GET', `/vocabularies/${bank.id}`, ok(bank)));
    renderApp(`/vocabulary/${bank.id}`);

    expect(await screen.findByRole('heading', { level: 2, name: 'bank' })).toBeTruthy();
    expect(screen.getByText('ngân hàng')).toBeTruthy();
    expect(screen.getByText('Times reviewed')).toBeTruthy();
    expect(screen.queryByText('New')).toBeNull();
  });

  it('shows the word class and IPA when present', async () => {
    mockApi(healthy, route('GET', `/vocabularies/${apple.id}`, ok(apple)));
    renderApp(`/vocabulary/${apple.id}`);

    expect(await screen.findByText('Noun')).toBeTruthy();
    expect(screen.getByText('/ˈæp.əl/')).toBeTruthy();
  });

  it('marks a never-reviewed word as New and shows "Never" as last reviewed', async () => {
    mockApi(healthy, route('GET', `/vocabularies/${apple.id}`, ok(apple)));
    renderApp(`/vocabulary/${apple.id}`);

    expect(await screen.findByText('Never')).toBeTruthy();
    expect(screen.getByText('New')).toBeTruthy();
  });

  it('deletes only after confirmation, then returns to the list', async () => {
    const { calls } = mockApi(
      healthy,
      route('GET', `/vocabularies/${apple.id}`, ok(apple)),
      route('DELETE', `/vocabularies/${apple.id}`, { status: 204 }),
      listOf(),
    );
    renderApp(`/vocabulary/${apple.id}`);

    await userEvent.click(await screen.findByRole('button', { name: /Delete/ }));
    expect(await screen.findByText('Delete “apple”?')).toBeTruthy();
    expect(calls.some((call) => call.method === 'DELETE')).toBe(false);

    const popover = screen.getByRole('tooltip');
    await userEvent.click(within(popover).getByRole('button', { name: 'Delete' }));

    await waitFor(() => {
      expect(currentLocation.pathname).toBe('/vocabulary');
    });
    expect(calls.filter((call) => call.method === 'DELETE')).toHaveLength(1);
  });

  it('explains a missing word with a localized message', async () => {
    mockApi(
      healthy,
      route('GET', `/vocabularies/${apple.id}`, apiError(404, 'VOCABULARY_NOT_FOUND')),
    );
    renderApp(`/vocabulary/${apple.id}`);

    expect(
      await screen.findByText('This word no longer exists. It may have been deleted.'),
    ).toBeTruthy();
  });
});

describe('Edit word', () => {
  it('loads current values and saves changes with PATCH', async () => {
    const updated = { ...apple, englishMeaning: 'a sweet fruit' };
    let current = apple;
    const { calls } = mockApi(
      healthy,
      route('GET', `/vocabularies/${apple.id}`, () => ok(current)),
      route('PATCH', `/vocabularies/${apple.id}`, () => {
        current = updated;
        return ok(updated);
      }),
    );
    renderApp(`/vocabulary/${apple.id}/edit`);

    const englishMeaning = await screen.findByDisplayValue('a round fruit');
    await userEvent.clear(englishMeaning);
    await userEvent.type(englishMeaning, 'a sweet fruit');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => {
      expect(currentLocation.pathname).toBe(`/vocabulary/${apple.id}`);
    });
    expect(await screen.findByRole('heading', { level: 2, name: 'apple' })).toBeTruthy();
    expect(screen.getByText('a sweet fruit')).toBeTruthy();
    expect(calls.find((call) => call.method === 'PATCH')?.body).toMatchObject({
      englishMeaning: 'a sweet fruit',
    });
  });

  it('pre-fills word class and IPA, and sends them back on save', async () => {
    const { calls } = mockApi(
      healthy,
      route('GET', `/vocabularies/${apple.id}`, ok(apple)),
      route('PATCH', `/vocabularies/${apple.id}`, ok(apple)),
    );
    renderApp(`/vocabulary/${apple.id}/edit`);

    expect(await screen.findByDisplayValue('/ˈæp.əl/')).toBeTruthy();
    expect(screen.getByTitle('Noun')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => {
      expect(calls.some((call) => call.method === 'PATCH')).toBe(true);
    });
    expect(calls.find((call) => call.method === 'PATCH')?.body).toMatchObject({
      wordClass: 'noun',
      ipa: '/ˈæp.əl/',
    });
  });

  it('forces a word class on a word saved before word classes existed', async () => {
    const { calls } = mockApi(healthy, route('GET', `/vocabularies/${bank.id}`, ok(bank)));
    renderApp(`/vocabulary/${bank.id}/edit`);

    await screen.findByDisplayValue('bank');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    // Only the word class is missing: IPA stays optional even though the API sent null.
    await waitFor(() => {
      expect(screen.getAllByText('This field is required.')).toHaveLength(1);
    });
    expect(calls.some((call) => call.method === 'PATCH')).toBe(false);
  });
});
