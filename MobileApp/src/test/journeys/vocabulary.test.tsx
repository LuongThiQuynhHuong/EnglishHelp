import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { i18n } from '@/i18n';

import { lastOf } from '../lastOf';
import { EMPTY_OVERVIEW, makeVocabulary, SETTINGS } from '../fixtures';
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

/** A backend with a word list that create/delete really change. */
function vocabularyBackend(initial = [APPLE, BOOK]): MockHandler[] {
  let words = [...initial];
  const byId = (path: string) => words.find((word) => path.endsWith(word.id));
  return [
    route('GET', '/vocabularies', (request) => {
      const q = request.query.get('q')?.toLowerCase();
      const items = q === undefined ? words : words.filter((word) => word.word.includes(q));
      return ok(items, { page: 1, pageSize: 20, total: items.length });
    }),
    route('GET', /^\/vocabularies\/[^/]+$/, (request) => ok(byId(request.path))),
    route('POST', '/vocabularies', (request) => {
      const created = makeVocabulary({
        ...(request.body as object),
        id: '0193b1c2-0000-7000-8000-000000000003',
      });
      words = [created, ...words];
      return { status: 201, body: { data: created } };
    }),
    route('DELETE', /^\/vocabularies\/[^/]+$/, (request) => {
      words = words.filter((word) => !request.path.endsWith(word.id));
      return { status: 204 };
    }),
    route('GET', '/statistics/overview', () => ok({ ...EMPTY_OVERVIEW, totalWords: words.length })),
    route('GET', '/settings', ok(SETTINGS)),
  ];
}

describe('vocabulary', () => {
  it('lists the words and opens one', async () => {
    mockApi(...vocabularyBackend());
    await renderApp('/vocabulary');

    await fireEvent.press(await screen.findByText(BOOK.word));

    expect(await screen.findByText(BOOK.englishMeaning)).toBeOnTheScreen();
    expect(screen.getByText(t('vocabulary.statistics'))).toBeOnTheScreen();
  });

  it('adds a word and shows it', async () => {
    const { calls } = mockApi(...vocabularyBackend());
    await renderApp('/vocabulary/create');

    await fireEvent.changeText(
      await screen.findByLabelText(t('vocabulary.fields.word')),
      '  look after ',
    );
    await fireEvent.changeText(
      screen.getByLabelText(t('vocabulary.fields.vietnameseMeaning')),
      'chăm sóc',
    );
    await fireEvent.changeText(
      screen.getByLabelText(t('vocabulary.fields.englishMeaning')),
      'to take care of somebody',
    );
    await fireEvent.press(screen.getByText(t('vocabulary.wordClass.phrasal_verb')));
    await fireEvent.press(screen.getByText(t('common.save')));

    expect(
      await screen.findByText(t('vocabulary.notifications.created', { word: 'look after' })),
    ).toBeOnTheScreen();
    expect(calls.find((call) => call.method === 'POST')?.body).toMatchObject({
      word: 'look after',
      vietnameseMeaning: 'chăm sóc',
      wordClass: 'phrasal_verb',
    });
  });

  it('asks for the required fields before sending anything', async () => {
    const { calls } = mockApi(...vocabularyBackend());
    await renderApp('/vocabulary/create');

    await fireEvent.press(await screen.findByText(t('common.save')));

    expect(await screen.findAllByText(t('validation.required'))).not.toHaveLength(0);
    expect(calls.some((call) => call.method === 'POST')).toBe(false);
  });

  it('deletes a word after confirmation and returns to the list', async () => {
    const { calls } = mockApi(...vocabularyBackend());
    await renderApp('/vocabulary');

    await fireEvent.press(await screen.findByText(APPLE.word));
    await fireEvent.press(await screen.findByText(t('common.delete')));
    await screen.findByText(t('vocabulary.deleteConfirm.title', { word: APPLE.word }));
    await fireEvent.press(lastOf(screen.getAllByText(t('common.delete'))));

    expect(
      await screen.findByText(t('vocabulary.notifications.deleted', { word: APPLE.word })),
    ).toBeOnTheScreen();
    expect(calls.some((call) => call.method === 'DELETE')).toBe(true);
    await waitFor(() => {
      expect(screen.queryByText(APPLE.englishMeaning)).toBeNull();
    });
  });

  it('searches after typing and shows the matches', async () => {
    const { calls } = mockApi(...vocabularyBackend());
    await renderApp('/search');

    await fireEvent.changeText(await screen.findByLabelText(t('search.label')), 'boo');

    expect(await screen.findByText(t('search.results', { count: 1 }))).toBeOnTheScreen();
    expect(screen.getByText(BOOK.word)).toBeOnTheScreen();
    expect(screen.queryByText(APPLE.word)).toBeNull();
    expect(calls.find((call) => call.query.get('q') === 'boo')).toBeDefined();
    // Paper's own icon labels ('search', 'clear') are replaced with translated ones.
    expect(screen.getByLabelText(t('search.searchIcon'))).toBeOnTheScreen();
    expect(screen.getByLabelText(t('search.clear'))).toBeOnTheScreen();
  });
});
