import { beforeEach, describe, expect, it } from 'vitest';

import { LANGUAGE_HINT_STORAGE_KEY } from '@/config/constants.ts';

import { readLanguageHint, toSupportedLanguage, writeLanguageHint } from './languages.ts';

describe('toSupportedLanguage', () => {
  it.each([
    ['en', 'en'],
    ['vi', 'vi'],
    ['en-US', 'en'],
    ['vi-VN', 'vi'],
    ['fr', 'en'],
    [undefined, 'en'],
  ])('maps %s to %s', (input, expected) => {
    expect(toSupportedLanguage(input)).toBe(expected);
  });
});

describe('language hint', () => {
  // Clear BEFORE each case: any language change (including the global test cleanup) writes
  // the hint, so storage is not guaranteed to be empty at the start of a test.
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('round-trips a supported language', () => {
    writeLanguageHint('vi');
    expect(readLanguageHint()).toBe('vi');
  });

  it('ignores unsupported or tampered values', () => {
    window.localStorage.setItem(LANGUAGE_HINT_STORAGE_KEY, 'xx');
    expect(readLanguageHint()).toBeUndefined();
  });

  it('returns undefined when nothing is stored', () => {
    expect(readLanguageHint()).toBeUndefined();
  });
});
