import '@/i18n/index.ts';

import { cleanup, configure } from '@testing-library/react';
import { afterEach } from 'vitest';

import { DEFAULT_LANGUAGE } from '@/config/constants.ts';
import { i18n } from '@/i18n/index.ts';

/**
 * `findBy*` / `waitFor` wait up to 5 s instead of 1 s. Pages are lazy-loaded (src/app/lazyPage.ts),
 * so the first render in a test file also imports the page module; under full parallel load
 * that alone can take over a second. Passing tests are not slowed down by a longer limit.
 */
configure({ asyncUtilTimeout: 5_000 });

/** Viewport width the tests pretend to have: desktop, so the sider menu is rendered inline. */
const TEST_VIEWPORT_WIDTH = 1280;

/**
 * jsdom has no `matchMedia`; Ant Design's Grid breakpoints (used by Refine's sider to decide
 * desktop vs. drawer) need it. This evaluates simple min/max-width queries against a fixed
 * desktop width.
 */
function matchesQuery(query: string): boolean {
  const min = /min-width:\s*(\d+)px/.exec(query)?.[1];
  const max = /max-width:\s*(\d+)px/.exec(query)?.[1];
  return (
    (min === undefined || TEST_VIEWPORT_WIDTH >= Number(min)) &&
    (max === undefined || TEST_VIEWPORT_WIDTH <= Number(max))
  );
}

Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: (query: string): MediaQueryList =>
    ({
      matches: matchesQuery(query),
      media: query,
      onchange: null,
      // Deprecated, but still part of MediaQueryList and called by older library code paths.
      // eslint-disable-next-line @typescript-eslint/no-deprecated
      addListener: () => undefined,
      // eslint-disable-next-line @typescript-eslint/no-deprecated
      removeListener: () => undefined,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      dispatchEvent: () => false,
    }) satisfies MediaQueryList,
});

// jsdom has no object URLs; the image picker uses them for local previews.
Object.defineProperty(URL, 'createObjectURL', {
  writable: true,
  value: (blob: Blob) => `blob:test/${blob instanceof File ? blob.name : 'blob'}`,
});
Object.defineProperty(URL, 'revokeObjectURL', { writable: true, value: () => undefined });

afterEach(async () => {
  cleanup();
  window.localStorage.clear();
  await i18n.changeLanguage(DEFAULT_LANGUAGE);
});
