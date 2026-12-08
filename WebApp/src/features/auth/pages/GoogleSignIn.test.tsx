import { act, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { GOOGLE_IDENTITY_SCRIPT_URL } from '@/config/constants.ts';
import { i18n } from '@/i18n/index.ts';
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

// The client ID comes from the build environment; tests switch it per case.
const mockEnv = vi.hoisted(() => ({
  VITE_API_BASE_URL: 'http://localhost:3000/api/v1',
  VITE_GOOGLE_CLIENT_ID: undefined as string | undefined,
}));
vi.mock('@/config/env.ts', () => ({ env: mockEnv }));

const CLIENT_ID = 'test-client.apps.googleusercontent.com';
const GOOGLE_BUTTON_LABEL = 'Google button';

type GoogleId = NonNullable<Window['google']>['accounts']['id'];

/** A fake `window.google`: the button is a plain element, `pickAccount` is Google calling back. */
function installGoogleStub() {
  const initialize = vi.fn<GoogleId['initialize']>();
  const renderButton = vi.fn<GoogleId['renderButton']>((parent) => {
    const button = document.createElement('div');
    button.textContent = GOOGLE_BUTTON_LABEL;
    parent.append(button);
  });
  window.google = { accounts: { id: { initialize, renderButton } } };
  const pickAccount = (credential: string): void => {
    const config = initialize.mock.calls.at(-1)?.[0];
    if (config === undefined) throw new Error('initialize was not called');
    act(() => {
      config.callback({ credential });
    });
  };
  return { initialize, renderButton, pickAccount };
}

/** GET /auth/me follows `signedIn`, which POST /auth/google switches on (the cookie session). */
function session(googleResponse: MockHandler) {
  const state = { signedIn: false };
  const handlers: MockHandler[] = [
    route('GET', '/auth/me', () =>
      state.signedIn ? ok(TEST_USER) : apiError(401, 'UNAUTHENTICATED'),
    ),
    (request) => {
      const response = googleResponse(request);
      if (
        response !== undefined &&
        typeof response !== 'string' &&
        (response.status ?? 200) < 300
      ) {
        state.signedIn = true;
      }
      return response;
    },
  ];
  return handlers;
}

const googleOk: MockHandler = (request) =>
  request.method === 'POST' && request.path === '/auth/google' ? ok(TEST_USER) : undefined;

const emptyVocabulary = route('GET', '/vocabularies', ok([], { page: 1, pageSize: 20, total: 0 }));

beforeEach(() => {
  mockEnv.VITE_GOOGLE_CLIENT_ID = CLIENT_ID;
});

afterEach(() => {
  delete window.google;
  for (const script of document.querySelectorAll(`script[src^="${GOOGLE_IDENTITY_SCRIPT_URL}"]`)) {
    script.remove();
  }
});

describe.each([
  ['/login', 'Sign in'],
  ['/register', 'Create account'],
])('Continue with Google on %s', (path, heading) => {
  it("shows Google's button, set up with the client ID and the page language", async () => {
    const { initialize, renderButton } = installGoogleStub();
    mockApi(healthy, ...session(googleOk));
    renderApp(path);

    expect(await screen.findByText(GOOGLE_BUTTON_LABEL)).toBeTruthy();
    expect(screen.getByRole('heading', { level: 2, name: heading })).toBeTruthy();
    expect(screen.getByText('or')).toBeTruthy();
    expect(initialize).toHaveBeenCalledTimes(1);
    expect(initialize.mock.calls[0]?.[0].client_id).toBe(CLIENT_ID);
    expect(renderButton).toHaveBeenCalledWith(
      expect.any(HTMLElement),
      expect.objectContaining({ locale: 'en' }),
    );
  });

  it('still shows the button under React StrictMode, which runs effects twice in development', async () => {
    const { pickAccount } = installGoogleStub();
    mockApi(healthy, ...session(googleOk), emptyVocabulary);
    renderApp(path, { strict: true });

    expect(await screen.findByText(GOOGLE_BUTTON_LABEL)).toBeTruthy();
    // Let the first (cancelled) run finish too: it must not wipe the button of the second run.
    await act(async () => {
      await Promise.resolve();
    });
    expect(screen.getAllByText(GOOGLE_BUTTON_LABEL)).toHaveLength(1);

    pickAccount('google-id-token');
    expect(await screen.findByRole('menu')).toBeTruthy();
  });

  it('signs in with the credential Google returns and opens the app', async () => {
    const { pickAccount } = installGoogleStub();
    const { calls } = mockApi(healthy, ...session(googleOk), emptyVocabulary);
    renderApp(path);
    await screen.findByText(GOOGLE_BUTTON_LABEL);

    pickAccount('google-id-token');

    expect(await screen.findByRole('menu')).toBeTruthy();
    expect(currentLocation.pathname).toBe('/');
    const googleCalls = calls.filter((call) => call.path === '/auth/google');
    expect(googleCalls).toHaveLength(1);
    expect(googleCalls[0]?.body).toEqual({ credential: 'google-id-token' });
    expect(googleCalls[0]?.credentials).toBe('include');
    // Only the Google endpoint was used: no password endpoint is touched.
    expect(calls.map((call) => call.path)).not.toContain('/auth/login');
    expect(calls.map((call) => call.path)).not.toContain('/auth/register');
  });

  it('says so in words when Google sign-in fails, and stays on the page', async () => {
    const { pickAccount } = installGoogleStub();
    mockApi(
      healthy,
      route('POST', '/auth/google', apiError(403, 'GOOGLE_EMAIL_UNVERIFIED')),
      ...session(googleOk),
    );
    renderApp(path);
    await screen.findByText(GOOGLE_BUTTON_LABEL);

    pickAccount('google-id-token');

    expect(
      await screen.findByText(
        'Google has not verified this email address, so it cannot be used to sign in.',
      ),
    ).toBeTruthy();
    expect(screen.getByText('Could not sign in')).toBeTruthy();
    expect(currentLocation.pathname).toBe(path);
    expect(screen.getByText(GOOGLE_BUTTON_LABEL)).toBeTruthy();
  });

  it('draws the button again in the new language when the visitor switches language', async () => {
    const { renderButton } = installGoogleStub();
    mockApi(healthy, ...session(googleOk));
    renderApp(path);
    await screen.findByText(GOOGLE_BUTTON_LABEL);

    await act(async () => {
      await i18n.changeLanguage('vi');
    });

    await waitFor(() => {
      expect(renderButton).toHaveBeenLastCalledWith(
        expect.any(HTMLElement),
        expect.objectContaining({ locale: 'vi' }),
      );
    });
    expect(screen.getByText('hoặc')).toBeTruthy();
    // Redrawn, not duplicated.
    expect(screen.getAllByText(GOOGLE_BUTTON_LABEL)).toHaveLength(1);
  });

  it("shows no Google button and never loads Google's script without a client ID", async () => {
    mockEnv.VITE_GOOGLE_CLIENT_ID = undefined;
    const { renderButton } = installGoogleStub();
    mockApi(healthy, ...session(googleOk));
    renderApp(path);

    expect(await screen.findByRole('heading', { level: 2, name: heading })).toBeTruthy();
    expect(screen.queryByText(GOOGLE_BUTTON_LABEL)).toBeNull();
    expect(screen.queryByText('or')).toBeNull();
    expect(renderButton).not.toHaveBeenCalled();
    expect(document.querySelector(`script[src^="${GOOGLE_IDENTITY_SCRIPT_URL}"]`)).toBeNull();
  });

  it("tells the visitor when Google's script cannot be loaded, and the form still works", async () => {
    // No stub: the script is requested, and the test makes it fail.
    mockApi(healthy, ...session(googleOk));
    renderApp(path);

    const script = await waitFor(() => {
      const found = document.querySelector(`script[src^="${GOOGLE_IDENTITY_SCRIPT_URL}"]`);
      if (found === null) throw new Error('script not requested yet');
      return found;
    });
    act(() => {
      script.dispatchEvent(new Event('error'));
    });

    expect(
      await screen.findByText(
        'Google sign-in could not be loaded. Check your connection and reload the page.',
      ),
    ).toBeTruthy();
    expect(screen.getByLabelText('Email')).toBeTruthy();
  });
});
