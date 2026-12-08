import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { GOOGLE_BUTTON_WIDTH, GOOGLE_IDENTITY_SCRIPT_URL } from '@/config/constants.ts';

import type * as GoogleIdentity from './googleIdentity.ts';

type GoogleIdentityModule = typeof GoogleIdentity;

// The module remembers the loaded script and the client it initialized. Every test gets a fresh
// copy, so one test's state cannot leak into the next (a real page never loses window.google).
let loadGoogleIdentity: GoogleIdentityModule['loadGoogleIdentity'];
let renderGoogleButton: GoogleIdentityModule['renderGoogleButton'];

beforeEach(async () => {
  vi.resetModules();
  ({ loadGoogleIdentity, renderGoogleButton } = await import('./googleIdentity.ts'));
});

type GoogleId = NonNullable<Window['google']>['accounts']['id'];

/** A fake `window.google`; `signIn` plays Google calling back after the user picks an account. */
function installGoogleStub() {
  const initialize = vi.fn<GoogleId['initialize']>();
  const renderButton = vi.fn<GoogleId['renderButton']>((parent) => {
    const button = document.createElement('button');
    button.textContent = 'Google button';
    parent.append(button);
  });
  const api = { accounts: { id: { initialize, renderButton } } };
  window.google = api;
  const signIn = (credential?: string): void => {
    const config = initialize.mock.calls.at(-1)?.[0];
    if (config === undefined) throw new Error('initialize was not called');
    config.callback(credential === undefined ? {} : { credential });
  };
  return { api, initialize, renderButton, signIn };
}

function scriptTags(): HTMLScriptElement[] {
  return [...document.querySelectorAll<HTMLScriptElement>('script')].filter((script) =>
    script.src.startsWith(GOOGLE_IDENTITY_SCRIPT_URL),
  );
}

afterEach(() => {
  delete window.google;
  for (const script of scriptTags()) script.remove();
});

describe('loadGoogleIdentity', () => {
  it('uses the script that is already on the page without adding another', async () => {
    const { api } = installGoogleStub();

    await expect(loadGoogleIdentity('en')).resolves.toBe(api);
    expect(scriptTags()).toHaveLength(0);
  });

  it("adds Google's script once for simultaneous callers and resolves when it loads", async () => {
    const first = loadGoogleIdentity('en');
    const second = loadGoogleIdentity('en');
    expect(scriptTags()).toHaveLength(1);

    const { api } = installGoogleStub();
    scriptTags()[0]?.dispatchEvent(new Event('load'));

    await expect(first).resolves.toBe(api);
    await expect(second).resolves.toBe(api);
  });

  it('rejects when the script fails to load, removes it, and lets the next call retry', async () => {
    const failed = loadGoogleIdentity('en');
    scriptTags()[0]?.dispatchEvent(new Event('error'));

    await expect(failed).rejects.toThrow();
    expect(scriptTags()).toHaveLength(0);

    const retry = loadGoogleIdentity('en');
    expect(scriptTags()).toHaveLength(1);
    const { api } = installGoogleStub();
    scriptTags()[0]?.dispatchEvent(new Event('load'));
    await expect(retry).resolves.toBe(api);
  });

  it('asks Google for the button language with ?hl= on the script address', async () => {
    const pending = loadGoogleIdentity('vi');

    expect(scriptTags()[0]?.src).toBe(`${GOOGLE_IDENTITY_SCRIPT_URL}?hl=vi`);

    const { api } = installGoogleStub();
    scriptTags()[0]?.dispatchEvent(new Event('load'));
    await expect(pending).resolves.toBe(api);
  });

  it('reuses the loaded script for the same language and loads a fresh one for another', async () => {
    const first = loadGoogleIdentity('en');
    const { api: english } = installGoogleStub();
    scriptTags()[0]?.dispatchEvent(new Event('load'));
    await expect(first).resolves.toBe(english);

    await expect(loadGoogleIdentity('en')).resolves.toBe(english);
    expect(scriptTags()).toHaveLength(1);

    const second = loadGoogleIdentity('vi');
    // The old copy is gone, and Google's object with it, so a fresh one must be loaded.
    expect(window.google).toBeUndefined();
    expect(scriptTags()).toHaveLength(1);
    expect(scriptTags()[0]?.src).toBe(`${GOOGLE_IDENTITY_SCRIPT_URL}?hl=vi`);
    const { api: vietnamese } = installGoogleStub();
    scriptTags()[0]?.dispatchEvent(new Event('load'));
    await expect(second).resolves.toBe(vietnamese);
    expect(vietnamese).not.toBe(english);
  });

  it('initializes the freshly loaded Google object after a language switch', async () => {
    const container = document.createElement('div');
    const draw = (language: 'en' | 'vi') =>
      renderGoogleButton({ clientId: 'client-a', container, language, onCredential: vi.fn() });

    const firstDraw = draw('en');
    const english = installGoogleStub();
    scriptTags()[0]?.dispatchEvent(new Event('load'));
    await firstDraw;

    const secondDraw = draw('vi');
    const vietnamese = installGoogleStub();
    scriptTags()[0]?.dispatchEvent(new Event('load'));
    await secondDraw;

    expect(english.initialize).toHaveBeenCalledTimes(1);
    expect(vietnamese.initialize).toHaveBeenCalledTimes(1);
    expect(vietnamese.renderButton).toHaveBeenCalledTimes(1);
  });

  it('rejects when the script loads but defines no google object', async () => {
    const pending = loadGoogleIdentity('en');
    scriptTags()[0]?.dispatchEvent(new Event('load'));

    await expect(pending).rejects.toThrow();
  });
});

describe('renderGoogleButton', () => {
  it('initializes Google with the client id once and draws the button in the container', async () => {
    const { initialize, renderButton } = installGoogleStub();
    const container = document.createElement('div');

    await renderGoogleButton({
      clientId: 'client-a',
      container,
      language: 'vi',
      onCredential: vi.fn(),
    });

    expect(initialize).toHaveBeenCalledTimes(1);
    expect(initialize.mock.calls[0]?.[0].client_id).toBe('client-a');
    // Drawn into its own element inside the container, so a teardown removes only that element.
    const [holder, options] = renderButton.mock.lastCall ?? [];
    expect(holder?.parentElement).toBe(container);
    expect(options).toMatchObject({ locale: 'vi', text: 'continue_with' });
    expect(container.textContent).toBe('Google button');
  });

  it("keeps the button inside Google's allowed width range", async () => {
    const { renderButton } = installGoogleStub();
    const container = document.createElement('div');
    const width = vi.spyOn(container, 'clientWidth', 'get');

    for (const [measured, expected] of [
      [0, GOOGLE_BUTTON_WIDTH.min],
      [300, 300],
      [900, GOOGLE_BUTTON_WIDTH.max],
    ] as const) {
      width.mockReturnValue(measured);
      await renderGoogleButton({
        clientId: 'client-a',
        container,
        language: 'en',
        onCredential: vi.fn(),
      });
      expect(renderButton.mock.lastCall?.[1].width).toBe(expected);
    }
  });

  it('does not initialize Google again for the same client, but does for a new one', async () => {
    const { initialize } = installGoogleStub();
    const container = document.createElement('div');
    const draw = (clientId: string) =>
      renderGoogleButton({ clientId, container, language: 'en', onCredential: vi.fn() });

    await draw('client-a');
    await draw('client-a');
    expect(initialize).toHaveBeenCalledTimes(1);

    await draw('client-b');
    expect(initialize).toHaveBeenCalledTimes(2);
  });

  it('initializes again when the Google object itself was replaced', async () => {
    installGoogleStub();
    const container = document.createElement('div');
    const draw = () =>
      renderGoogleButton({
        clientId: 'client-a',
        container,
        language: 'en',
        onCredential: vi.fn(),
      });
    await draw();

    const second = installGoogleStub();
    await draw();

    expect(second.initialize).toHaveBeenCalledTimes(1);
  });

  it('delivers the credential to the button that is on screen now, not an earlier one', async () => {
    const { signIn } = installGoogleStub();
    const container = document.createElement('div');
    const earlier = vi.fn();
    const current = vi.fn();

    await renderGoogleButton({
      clientId: 'client-a',
      container,
      language: 'en',
      onCredential: earlier,
    });
    await renderGoogleButton({
      clientId: 'client-a',
      container,
      language: 'en',
      onCredential: current,
    });
    signIn('token-1');

    expect(current).toHaveBeenCalledExactlyOnceWith('token-1');
    expect(earlier).not.toHaveBeenCalled();
  });

  it('ignores a callback without a credential', async () => {
    const { signIn } = installGoogleStub();
    const onCredential = vi.fn();
    await renderGoogleButton({
      clientId: 'client-a',
      container: document.createElement('div'),
      language: 'en',
      onCredential,
    });

    signIn(undefined);
    signIn('');

    expect(onCredential).not.toHaveBeenCalled();
  });

  it('removes the button and stops delivering credentials after the teardown', async () => {
    const { signIn } = installGoogleStub();
    const container = document.createElement('div');
    const onCredential = vi.fn();
    const teardown = await renderGoogleButton({
      clientId: 'client-a',
      container,
      language: 'en',
      onCredential,
    });

    teardown();
    signIn('token-1');

    expect(container.childElementCount).toBe(0);
    expect(onCredential).not.toHaveBeenCalled();
  });

  it('draws nothing when the call was cancelled before the Google script was ready', async () => {
    const { initialize, renderButton, signIn } = installGoogleStub();
    const container = document.createElement('div');
    const onCredential = vi.fn();
    const cancelled = new AbortController();

    const pending = renderGoogleButton({
      clientId: 'client-a',
      container,
      language: 'en',
      onCredential,
      signal: cancelled.signal,
    });
    cancelled.abort();
    const teardown = await pending;
    teardown();

    expect(renderButton).not.toHaveBeenCalled();
    expect(initialize).not.toHaveBeenCalled();
    expect(container.childElementCount).toBe(0);
    expect(signIn).toBeTypeOf('function');
  });

  it('a late teardown of an earlier call leaves the button of the newer call on screen', async () => {
    installGoogleStub();
    const container = document.createElement('div');
    const earlierTeardown = await renderGoogleButton({
      clientId: 'client-a',
      container,
      language: 'en',
      onCredential: vi.fn(),
    });
    await renderGoogleButton({
      clientId: 'client-a',
      container,
      language: 'en',
      onCredential: vi.fn(),
    });
    expect(container.textContent).toBe('Google buttonGoogle button');

    earlierTeardown();

    expect(container.textContent).toBe('Google button');
  });

  it('an old teardown does not switch off a newer button', async () => {
    const { signIn } = installGoogleStub();
    const container = document.createElement('div');
    const oldTeardown = await renderGoogleButton({
      clientId: 'client-a',
      container,
      language: 'en',
      onCredential: vi.fn(),
    });
    const current = vi.fn();
    await renderGoogleButton({
      clientId: 'client-a',
      container,
      language: 'vi',
      onCredential: current,
    });

    oldTeardown();
    signIn('token-2');

    expect(current).toHaveBeenCalledWith('token-2');
  });
});
