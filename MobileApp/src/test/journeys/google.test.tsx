import { fireEvent, screen } from '@testing-library/react-native';

import { googleSignIn, GoogleSignInError } from '@/features/auth/google/googleSignIn';
import { i18n } from '@/i18n';

import { EMPTY_OVERVIEW, SETTINGS } from '../fixtures';
import {
  apiError,
  mockApi,
  ok,
  route,
  TEST_USER,
  type MockHandler,
  type MockResponse,
} from '../mockApi';
import { renderApp } from '../renderApp';

const t = i18n.t.bind(i18n);
const ID_TOKEN = 'google-id-token';

// The native library cannot run in Jest; the service around it has its own unit tests
// (googleSignIn.test.ts). Here it stands in for Google's account picker.
// The fake is created inside the factory: the factory runs during the imports, before any
// variable of this file is assigned.
jest.mock('@/features/auth/google/googleSignIn', () => ({
  ...jest.requireActual<object>('@/features/auth/google/googleSignIn'),
  googleSignIn: { available: true, requestIdToken: jest.fn() },
}));
const mockGoogle = googleSignIn as { available: boolean; requestIdToken: jest.Mock };

/** A backend whose session starts once POST /auth/google answers with `googleResponse` = ok(…). */
function backend(googleResponse: MockResponse): MockHandler[] {
  let signedIn = false;
  return [
    route('GET', '/auth/me', () => (signedIn ? ok(TEST_USER) : apiError(401, 'UNAUTHENTICATED'))),
    route('POST', '/auth/google', () => {
      signedIn = typeof googleResponse === 'object' && googleResponse.status === undefined;
      return googleResponse;
    }),
    route('GET', '/statistics/overview', ok(EMPTY_OVERVIEW)),
    route('GET', '/settings', ok(SETTINGS)),
  ];
}

// By its text: Paper puts the icon glyph into the button's accessible name.
const googleButton = () => screen.getByText(t('auth.google.continue'));

beforeEach(() => {
  mockGoogle.available = true;
  mockGoogle.requestIdToken.mockReset();
});

describe('Sign in with Google', () => {
  it('signs in with the ID token from the sign-in screen and opens Home', async () => {
    mockGoogle.requestIdToken.mockResolvedValue({ kind: 'token', idToken: ID_TOKEN });
    const { calls } = mockApi(...backend(ok(TEST_USER)));
    await renderApp();

    await screen.findByRole('header', { name: t('auth.login.title') });
    await fireEvent.press(googleButton());

    expect(await screen.findByText(t('vocabulary.empty.title'))).toBeOnTheScreen();
    expect(calls.find((call) => call.path === '/auth/google')?.body).toEqual({
      credential: ID_TOKEN,
    });
  });

  it('is offered on the register screen too', async () => {
    mockApi(...backend(ok(TEST_USER)));
    await renderApp('/register');

    await screen.findByRole('header', { name: t('auth.register.title') });
    expect(googleButton()).toBeOnTheScreen();
  });

  it('is hidden when Google sign-in is not available (no client ID, or Expo Go)', async () => {
    mockGoogle.available = false;
    mockApi(...backend(ok(TEST_USER)));
    await renderApp();

    await screen.findByRole('header', { name: t('auth.login.title') });
    expect(screen.queryByText(t('auth.google.continue'))).toBeNull();
  });

  it('stays on the sign-in screen without a message when the account picker is closed', async () => {
    mockGoogle.requestIdToken.mockResolvedValue({ kind: 'cancelled' });
    const { calls } = mockApi(...backend(ok(TEST_USER)));
    await renderApp();

    await screen.findByRole('header', { name: t('auth.login.title') });
    await fireEvent.press(googleButton());

    expect(await screen.findByRole('header', { name: t('auth.login.title') })).toBeOnTheScreen();
    expect(screen.queryByText(t('auth.google.failedTitle'))).toBeNull();
    expect(calls.some((call) => call.path === '/auth/google')).toBe(false);
  });

  it.each([
    ['Play services are missing', 'playServices', 'auth.google.playServices'],
    ['Google fails', 'failed', 'auth.google.failed'],
  ] as const)('explains when %s, without calling the server', async (_name, reason, key) => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    mockGoogle.requestIdToken.mockRejectedValue(new GoogleSignInError(reason, 'CODE'));
    const { calls } = mockApi(...backend(ok(TEST_USER)));
    await renderApp();

    await screen.findByRole('header', { name: t('auth.login.title') });
    await fireEvent.press(googleButton());

    expect(await screen.findByText(t(key))).toBeOnTheScreen();
    expect(calls.some((call) => call.path === '/auth/google')).toBe(false);
    expect(warn).toHaveBeenCalledWith('Google sign-in failed', { reason, code: 'CODE' });
    warn.mockRestore();
  });

  it('shows the server error when the backend rejects the token', async () => {
    mockGoogle.requestIdToken.mockResolvedValue({ kind: 'token', idToken: ID_TOKEN });
    mockApi(...backend(apiError(401, 'GOOGLE_TOKEN_INVALID')));
    await renderApp();

    await screen.findByRole('header', { name: t('auth.login.title') });
    await fireEvent.press(googleButton());

    expect(await screen.findByText(t('errors.GOOGLE_TOKEN_INVALID'))).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: t('auth.login.title') })).toBeOnTheScreen();
  });
});
