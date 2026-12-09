import { fireEvent, screen } from '@testing-library/react-native';

import { i18n } from '@/i18n';

import { EMPTY_OVERVIEW, SETTINGS } from '../fixtures';
import { apiError, mockApi, ok, route, TEST_USER, type MockHandler } from '../mockApi';
import { renderApp } from '../renderApp';

const t = i18n.t.bind(i18n);
const PASSWORD = 'correct horse battery';

/** A backend whose session follows the auth calls the test makes. */
function sessionBackend(initiallySignedIn: boolean): MockHandler[] {
  let signedIn = initiallySignedIn;
  return [
    route('GET', '/auth/me', () => (signedIn ? ok(TEST_USER) : apiError(401, 'UNAUTHENTICATED'))),
    route('POST', '/auth/login', (request) => {
      const { password } = request.body as { password: string };
      if (password !== PASSWORD) return apiError(401, 'INVALID_CREDENTIALS');
      signedIn = true;
      return ok(TEST_USER);
    }),
    route('POST', '/auth/register', () => {
      signedIn = true;
      return { status: 201, body: { data: TEST_USER } };
    }),
    route('POST', '/auth/logout', () => {
      signedIn = false;
      return { status: 204 };
    }),
    route('GET', '/statistics/overview', ok(EMPTY_OVERVIEW)),
    route('GET', '/settings', ok(SETTINGS)),
    route('PATCH', '/settings', (request) => ok({ ...SETTINGS, ...(request.body as object) })),
  ];
}

async function fillCredentials(password: string) {
  await fireEvent.changeText(screen.getByLabelText(t('auth.fields.email')), TEST_USER.email);
  await fireEvent.changeText(screen.getByLabelText(t('auth.fields.password')), password);
}

describe('accounts', () => {
  it('shows the sign-in screen to a signed-out visitor and Home after signing in', async () => {
    const { calls } = mockApi(...sessionBackend(false));
    await renderApp();

    expect(await screen.findByRole('header', { name: t('auth.login.title') })).toBeOnTheScreen();
    await fillCredentials(PASSWORD);
    await fireEvent.press(screen.getByRole('button', { name: t('auth.login.submit') }));

    expect(await screen.findByText(t('vocabulary.empty.title'))).toBeOnTheScreen();
    // The session is the native cookie jar's job: every request asks fetch to send it.
    expect(calls.every((call) => call.credentials === 'include')).toBe(true);
  });

  it('keeps the visitor on the sign-in screen with a message when the password is wrong', async () => {
    mockApi(...sessionBackend(false));
    await renderApp();

    await screen.findByRole('header', { name: t('auth.login.title') });
    await fillCredentials('wrong password');
    await fireEvent.press(screen.getByRole('button', { name: t('auth.login.submit') }));

    expect(await screen.findByText(t('errors.INVALID_CREDENTIALS'))).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: t('auth.login.title') })).toBeOnTheScreen();
  });

  it('creates an account, keeping the language chosen on the sign-in screen', async () => {
    const { calls } = mockApi(...sessionBackend(false));
    await renderApp();

    await screen.findByRole('header', { name: t('auth.login.title') });
    await fireEvent.press(screen.getByRole('button', { name: t('auth.login.create') }));
    await screen.findByRole('header', { name: t('auth.register.title') });

    await fillCredentials(PASSWORD);
    await fireEvent.changeText(screen.getByLabelText(t('auth.fields.confirmPassword')), PASSWORD);
    await fireEvent.press(screen.getByRole('button', { name: t('auth.register.submit') }));

    expect(await screen.findByText(t('vocabulary.empty.title'))).toBeOnTheScreen();
    expect(
      calls.find((call) => call.method === 'PATCH' && call.path === '/settings')?.body,
    ).toEqual({ language: 'en' });
  });

  it('asks to fix a confirmation that does not match before sending anything', async () => {
    const { calls } = mockApi(...sessionBackend(false));
    await renderApp('/register');

    await screen.findByRole('header', { name: t('auth.register.title') });
    await fillCredentials(PASSWORD);
    await fireEvent.changeText(
      screen.getByLabelText(t('auth.fields.confirmPassword')),
      'different',
    );
    await fireEvent.press(screen.getByRole('button', { name: t('auth.register.submit') }));

    expect(await screen.findByText(t('auth.register.passwordMismatch'))).toBeOnTheScreen();
    expect(calls.some((call) => call.path === '/auth/register')).toBe(false);
  });

  it('logs out from Settings and returns to the sign-in screen', async () => {
    mockApi(...sessionBackend(true));
    await renderApp('/settings');

    // Matched by its text: an icon button's computed name also holds the icon glyph.
    await fireEvent.press(await screen.findByText(t('settings.account.logout')));

    expect(await screen.findByRole('header', { name: t('auth.login.title') })).toBeOnTheScreen();
  });
});
