import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import {
  apiError,
  healthy,
  mockApi,
  ok,
  route,
  TEST_USER,
  type MockHandler,
} from '@/test/mockApi.ts';
import { currentLocation, renderApp } from '@/test/renderApp.tsx';

const emptyVocabulary = route('GET', '/vocabularies', ok([], { page: 1, pageSize: 20, total: 0 }));
const settings = route(
  'GET',
  '/settings',
  ok({ language: 'en', reviewGroupSize: 30, updatedAt: '2026-12-01T00:00:00.000Z' }),
);

/**
 * A fake session: GET /auth/me follows `signedIn`, which login and register switch on and logout
 * switches off, like the real cookie session.
 */
function session(initiallySignedIn: boolean) {
  const state = { signedIn: initiallySignedIn };
  const handlers: MockHandler[] = [
    route('GET', '/auth/me', () =>
      state.signedIn ? ok(TEST_USER) : apiError(401, 'UNAUTHENTICATED'),
    ),
    route('POST', '/auth/login', () => {
      state.signedIn = true;
      return ok(TEST_USER);
    }),
    route('POST', '/auth/register', () => {
      state.signedIn = true;
      return { status: 201, body: { data: TEST_USER } };
    }),
    route('POST', '/auth/logout', () => {
      state.signedIn = false;
      return { status: 204 };
    }),
  ];
  return { state, handlers };
}

const user = userEvent.setup();

/** Menu items carry an icon label in their accessible name, so match on the visible text. */
async function clickMenuItem(label: string) {
  const menu = await screen.findByRole('menu');
  const item = within(menu)
    .getAllByRole('menuitem')
    .find((candidate) => candidate.textContent.trim() === label);
  if (item === undefined) throw new Error(`No menu item "${label}"`);
  // Navigation items hold a link (the click handler is on it); Log out is the item itself.
  await user.click(within(item).queryByRole('link') ?? item);
}

async function fillCredentials(email: string, password: string) {
  await user.type(await screen.findByLabelText('Email'), email);
  await user.type(screen.getByLabelText('Password'), password);
}

describe('sign-in wall', () => {
  it('sends a signed-out visitor to the login page and loads no private data', async () => {
    const { handlers } = session(false);
    const { calls } = mockApi(healthy, ...handlers, emptyVocabulary);
    renderApp('/vocabulary');

    expect(await screen.findByRole('heading', { level: 2, name: 'Sign in' })).toBeTruthy();
    expect(currentLocation.pathname).toBe('/login');
    expect(currentLocation.search).toBe('?to=%2Fvocabulary');
    expect(calls.map((call) => call.path)).not.toContain('/vocabularies');
    expect(calls.map((call) => call.path)).not.toContain('/settings');
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('shows the app instead of the login page to a visitor who is already signed in', async () => {
    mockApi(healthy, ...session(true).handlers, emptyVocabulary);
    renderApp('/login');

    expect(await screen.findByRole('menu')).toBeTruthy();
    await waitFor(() => {
      expect(currentLocation.pathname).toBe('/');
    });
  });

  it('sends every request with the session cookie', async () => {
    const { calls } = mockApi(healthy, ...session(true).handlers, emptyVocabulary);
    renderApp('/vocabulary');
    await screen.findByRole('heading', { level: 2, name: 'Vocabulary' });

    const protectedCalls = calls.filter((call) => call.path === '/vocabularies');
    expect(protectedCalls.length).toBeGreaterThan(0);
    expect(calls.every((call) => call.credentials === 'include')).toBe(true);
  });
});

describe('login page', () => {
  it('signs in and returns to the page the visitor asked for', async () => {
    const { handlers } = session(false);
    const { calls } = mockApi(healthy, ...handlers, emptyVocabulary);
    renderApp('/vocabulary');

    await fillCredentials('ann@example.test', 'correct horse battery');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByRole('heading', { level: 2, name: 'Vocabulary' })).toBeTruthy();
    expect(currentLocation.pathname).toBe('/vocabulary');
    expect(calls.find((call) => call.path === '/auth/login')?.body).toEqual({
      email: 'ann@example.test',
      password: 'correct horse battery',
    });
  });

  it('goes to Home when the visitor opened the login page directly', async () => {
    mockApi(healthy, ...session(false).handlers, emptyVocabulary);
    renderApp('/login');

    await fillCredentials('ann@example.test', 'correct horse battery');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByRole('menu')).toBeTruthy();
    expect(currentLocation.pathname).toBe('/');
  });

  it('tells the visitor when the email or password is wrong and stays on the page', async () => {
    const { handlers } = session(false);
    mockApi(
      healthy,
      route('POST', '/auth/login', apiError(401, 'INVALID_CREDENTIALS')),
      ...handlers,
    );
    renderApp('/login');

    await fillCredentials('ann@example.test', 'wrong password');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByText('The email or password is incorrect.')).toBeTruthy();
    expect(screen.getByText('Could not sign in')).toBeTruthy();
    expect(currentLocation.pathname).toBe('/login');
  });

  it('asks for both fields before sending anything', async () => {
    const { calls } = mockApi(healthy, ...session(false).handlers);
    renderApp('/login');

    await user.click(await screen.findByRole('button', { name: 'Sign in' }));

    expect(await screen.findAllByText('This field is required.')).toHaveLength(2);
    expect(calls.filter((call) => call.path === '/auth/login')).toHaveLength(0);
  });

  it('rejects an email that is not an email', async () => {
    const { calls } = mockApi(healthy, ...session(false).handlers);
    renderApp('/login');

    await fillCredentials('not-an-email', 'whatever');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByText('This value is not valid.')).toBeTruthy();
    expect(calls.filter((call) => call.path === '/auth/login')).toHaveLength(0);
  });

  it('can switch language before signing in, and links to registration', async () => {
    mockApi(healthy, ...session(false).handlers);
    renderApp('/login');

    await user.click(await screen.findByRole('combobox', { name: 'Language' }));
    await user.click(await screen.findByText('Vietnamese'));

    expect(await screen.findByRole('heading', { level: 2, name: 'Đăng nhập' })).toBeTruthy();
    await user.click(screen.getByRole('link', { name: 'Tạo tài khoản' }));
    expect(currentLocation.pathname).toBe('/register');
  });
});

describe('register page', () => {
  it('creates the account, saves the chosen language and lands on Home signed in', async () => {
    const { handlers } = session(false);
    const { calls } = mockApi(
      healthy,
      route('PATCH', '/settings', (request) =>
        ok({
          language: 'en',
          reviewGroupSize: 30,
          updatedAt: '2026-12-01T00:00:00.000Z',
          ...(request.body as object),
        }),
      ),
      ...handlers,
      settings,
      emptyVocabulary,
    );
    renderApp('/register');

    await user.type(await screen.findByLabelText('Email'), 'ann@example.test');
    await user.type(screen.getByLabelText('Password'), 'correct horse battery');
    await user.type(screen.getByLabelText('Confirm password'), 'correct horse battery');
    await user.click(screen.getByRole('button', { name: 'Create account' }));

    expect(await screen.findByRole('menu')).toBeTruthy();
    expect(currentLocation.pathname).toBe('/');
    expect(calls.find((call) => call.path === '/auth/register')?.body).toEqual({
      email: 'ann@example.test',
      password: 'correct horse battery',
    });
    expect(
      calls.find((call) => call.method === 'PATCH' && call.path === '/settings')?.body,
    ).toEqual({
      language: 'en',
    });
  });

  it('checks the password length and that both passwords match before sending', async () => {
    const { calls } = mockApi(healthy, ...session(false).handlers);
    renderApp('/register');

    await user.type(await screen.findByLabelText('Email'), 'ann@example.test');
    await user.type(screen.getByLabelText('Password'), 'short');
    await user.type(screen.getByLabelText('Confirm password'), 'different');
    await user.click(screen.getByRole('button', { name: 'Create account' }));

    expect(await screen.findByText('Must be at least 8 characters.')).toBeTruthy();
    expect(screen.getByText('The passwords do not match.')).toBeTruthy();
    expect(calls.filter((call) => call.path === '/auth/register')).toHaveLength(0);
  });

  it('tells the visitor when the email is already registered', async () => {
    const { handlers } = session(false);
    mockApi(healthy, route('POST', '/auth/register', apiError(409, 'EMAIL_TAKEN')), ...handlers);
    renderApp('/register');

    await user.type(await screen.findByLabelText('Email'), 'ann@example.test');
    await user.type(screen.getByLabelText('Password'), 'correct horse battery');
    await user.type(screen.getByLabelText('Confirm password'), 'correct horse battery');
    await user.click(screen.getByRole('button', { name: 'Create account' }));

    expect(await screen.findByText('An account with this email already exists.')).toBeTruthy();
    expect(currentLocation.pathname).toBe('/register');
  });
});

describe('signing out', () => {
  it('Log out in the menu ends the session and shows the login page', async () => {
    const { handlers, state } = session(true);
    const { calls } = mockApi(healthy, ...handlers, settings, emptyVocabulary);
    renderApp('/vocabulary');

    await clickMenuItem('Log out');

    expect(await screen.findByRole('heading', { level: 2, name: 'Sign in' })).toBeTruthy();
    expect(calls.filter((call) => call.path === '/auth/logout')).toHaveLength(1);
    expect(state.signedIn).toBe(false);
    expect(currentLocation.pathname).toBe('/login');
  });

  it('shows who is signed in on the Settings page, with a Log out button', async () => {
    const { handlers } = session(true);
    mockApi(healthy, ...handlers, settings);
    renderApp('/settings');

    expect(await screen.findByText(TEST_USER.email)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: /Log out/ }));

    expect(await screen.findByRole('heading', { level: 2, name: 'Sign in' })).toBeTruthy();
  });

  it('a 401 on any protected request signs out and shows the login page', async () => {
    const { handlers, state } = session(true);
    const { calls } = mockApi(
      healthy,
      route('GET', '/settings', () => {
        state.signedIn = false; // the server ended the session
        return apiError(401, 'UNAUTHENTICATED');
      }),
      ...handlers,
    );
    renderApp('/settings');

    expect(await screen.findByRole('heading', { level: 2, name: 'Sign in' })).toBeTruthy();
    expect(currentLocation.pathname).toBe('/login');
    expect(calls.filter((call) => call.path === '/auth/logout')).toHaveLength(1);
  });
});
