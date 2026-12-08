import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { i18n } from '@/i18n/index.ts';
import { apiError, healthy, mockApi, ok, route } from '@/test/mockApi.ts';
import { renderApp } from '@/test/renderApp.tsx';

const emptyVocabulary = route('GET', '/vocabularies', ok([], { page: 1, pageSize: 20, total: 0 }));

async function menuLabels(): Promise<string[]> {
  const menu = await screen.findByRole('menu');
  return within(menu)
    .getAllByRole('menuitem')
    .map((item) => item.textContent.trim());
}

describe('AppShell', () => {
  it('shows the five main navigation items in the required order, then Log out', async () => {
    mockApi(healthy, emptyVocabulary);
    renderApp('/');

    // "Log out" is not a page: Refine adds it after the navigation items for a signed-in user.
    expect(await menuLabels()).toEqual([
      'Home',
      'Vocabulary',
      'Review',
      'Search',
      'Settings',
      'Log out',
    ]);
  });

  it.each([
    ['/', 'Home'],
    ['/vocabulary', 'Vocabulary'],
    ['/review', 'Review'],
    ['/search', 'Search'],
    ['/settings', 'Settings'],
  ])('renders the page for %s with its heading and tab title', async (path, title) => {
    mockApi(healthy, emptyVocabulary);
    renderApp(path);

    expect(await screen.findByRole('heading', { level: 2, name: title })).toBeTruthy();
    expect(document.title).toBe(`${title} · English Helper`);
  });

  it('switches navigation and page text to Vietnamese when the language changes', async () => {
    mockApi(healthy, emptyVocabulary);
    renderApp('/search');
    await screen.findByRole('menu');

    await act(() => i18n.changeLanguage('vi'));

    expect(await menuLabels()).toEqual([
      'Trang chủ',
      'Từ vựng',
      'Ôn tập',
      'Tìm kiếm',
      'Cài đặt',
      'Đăng xuất',
    ]);
    expect(screen.getByRole('heading', { level: 2, name: 'Tìm kiếm' })).toBeTruthy();
    expect(document.documentElement.lang).toBe('vi');
  });

  it('shows a translated 404 page for unknown routes', async () => {
    mockApi(healthy);
    renderApp('/does-not-exist');

    expect(await screen.findByText('Sorry, the page you visited does not exist.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Back to Home' })).toBeTruthy();
  });
});

describe('BackendStatusGate', () => {
  it('blocks the app with a localized error and Retry when the backend is unreachable', async () => {
    let backendUp = false;
    mockApi(() => (backendUp ? undefined : 'network-error'), healthy, emptyVocabulary);
    renderApp('/vocabulary');

    expect(await screen.findByText('English Helper is not available')).toBeTruthy();
    expect(screen.getByText(/Cannot reach the English Helper server/)).toBeTruthy();
    expect(screen.queryByRole('menu')).toBeNull();

    backendUp = true;
    await userEvent.click(screen.getByRole('button', { name: /Retry/ }));

    expect(await screen.findByRole('heading', { level: 2, name: 'Vocabulary' })).toBeTruthy();
  });

  it('explains when the backend runs but the database is down', async () => {
    mockApi(route('GET', '/health', apiError(503, 'DATABASE_UNAVAILABLE')));
    renderApp('/');

    expect(
      await screen.findByText('The database is not available. Make sure PostgreSQL is running.'),
    ).toBeTruthy();
  });
});
