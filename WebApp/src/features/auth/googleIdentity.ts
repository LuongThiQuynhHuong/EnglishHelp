import { GOOGLE_BUTTON_WIDTH, GOOGLE_IDENTITY_SCRIPT_URL } from '@/config/constants.ts';
import type { Language } from '@/config/constants.ts';

/**
 * Google Identity Services (GIS), loaded from Google at runtime. Only the small part of its API
 * this app uses is typed here: the script has no npm package in the dependency list on purpose
 * (AI/Rules/dependencies.md). The button gives the browser an ID token ("credential"); the
 * backend verifies it (Backend/AI/Features/auth.md).
 */
interface GoogleCredentialResponse {
  credential?: string;
}

interface GoogleButtonOptions {
  type: 'standard';
  theme: 'outline';
  size: 'large';
  text: 'continue_with';
  shape: 'rectangular';
  /** Pixels, within GOOGLE_BUTTON_WIDTH. */
  width: number;
  /** Language of the button text. */
  locale: Language;
}

interface GoogleIdentityApi {
  accounts: {
    id: {
      initialize(config: {
        client_id: string;
        callback: (response: GoogleCredentialResponse) => void;
      }): void;
      renderButton(parent: HTMLElement, options: GoogleButtonOptions): void;
    };
  };
}

declare global {
  interface Window {
    google?: GoogleIdentityApi;
  }
}

/** Marks the script element this module added, so a reload removes only its own. */
const SCRIPT_MARKER = 'data-google-identity';

/** The script this module loaded, and the language it was loaded for. */
let loaded: { language: Language; promise: Promise<GoogleIdentityApi> } | undefined;

/**
 * Loads Google's script in `language` (`?hl=`, as Google documents for the button text). Google
 * reads the language when the script runs, so asking for another language removes the script and
 * loads a fresh copy; the same language reuses the one already loaded. A failed load is
 * forgotten, so the next attempt can retry. A `window.google` this module did not load (already
 * on the page) is used as it is.
 */
export function loadGoogleIdentity(language: Language): Promise<GoogleIdentityApi> {
  if (window.google !== undefined && loaded === undefined) return Promise.resolve(window.google);
  if (loaded?.language === language) return loaded.promise;

  document.querySelector(`script[${SCRIPT_MARKER}]`)?.remove();
  delete window.google;

  const promise = new Promise<GoogleIdentityApi>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = `${GOOGLE_IDENTITY_SCRIPT_URL}?hl=${language}`;
    script.async = true;
    script.setAttribute(SCRIPT_MARKER, '');
    const fail = (): void => {
      script.remove();
      if (loaded?.promise === promise) loaded = undefined;
      reject(new Error('Google Identity Services could not be loaded'));
    };
    script.onload = () => {
      if (window.google === undefined) fail();
      else resolve(window.google);
    };
    script.onerror = fail;
    document.head.append(script);
  });
  loaded = { language, promise };
  return promise;
}

// GIS keeps ONE global callback per page ("initialize" again only replaces it and logs a
// warning), while the login and register pages each mount their own button. So initialize once
// per client and route the credential to whichever button is mounted now.
let initializedFor: { api: GoogleIdentityApi; clientId: string } | undefined;
let activeHandler: ((credential: string) => void) | null = null;

export interface RenderGoogleButtonOptions {
  clientId: string;
  container: HTMLElement;
  language: Language;
  onCredential: (credential: string) => void;
  /**
   * Aborted when the caller no longer wants the button (React unmounts and remounts effects in
   * development). Loading Google's script is asynchronous, so without this a cancelled call
   * would still draw its button when the script arrives.
   */
  signal?: AbortSignal;
}

/**
 * Draws Google's button inside `container` and sends its credential to `onCredential`.
 * Resolves to a teardown that removes the button and stops delivering credentials; call it when
 * the page unmounts or the language changes. Rejects when Google's script cannot be loaded.
 * If `signal` is aborted before the script is ready, nothing is drawn and the teardown does
 * nothing.
 */
export async function renderGoogleButton({
  clientId,
  container,
  language,
  onCredential,
  signal,
}: RenderGoogleButtonOptions): Promise<() => void> {
  const api = await loadGoogleIdentity(language);
  if (signal?.aborted === true) return () => undefined;

  if (initializedFor?.api !== api || initializedFor.clientId !== clientId) {
    api.accounts.id.initialize({
      client_id: clientId,
      callback: ({ credential }) => {
        if (credential !== undefined && credential !== '') activeHandler?.(credential);
      },
    });
    initializedFor = { api, clientId };
  }

  activeHandler = onCredential;
  // Each button gets its own element, so a teardown removes only what its own call drew: a late
  // teardown of an earlier call must never wipe the button a newer call has drawn.
  const holder = document.createElement('div');
  container.append(holder);
  api.accounts.id.renderButton(holder, {
    type: 'standard',
    theme: 'outline',
    size: 'large',
    text: 'continue_with',
    shape: 'rectangular',
    width: Math.min(
      Math.max(container.clientWidth, GOOGLE_BUTTON_WIDTH.min),
      GOOGLE_BUTTON_WIDTH.max,
    ),
    locale: language,
  });

  return () => {
    if (activeHandler === onCredential) activeHandler = null;
    holder.remove();
  };
}
