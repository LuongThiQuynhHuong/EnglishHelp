import { describe, expect, it } from 'vitest';

import { buildDictionaryUrl } from './dictionaryLinks.ts';

describe('buildDictionaryUrl', () => {
  it.each([
    ['oxford', 'apple', 'https://www.oxfordlearnersdictionaries.com/search/english/?q=apple'],
    [
      'cambridge',
      'apple',
      'https://dictionary.cambridge.org/search/direct/?datasetsearch=english&q=apple',
    ],
  ] as const)('builds the %s search URL', (dictionary, word, expected) => {
    expect(buildDictionaryUrl(dictionary, word)).toBe(expected);
  });

  it.each([
    ['a phrase with spaces', 'look after', 'look%20after'],
    ['leading/trailing whitespace', '  apple  ', 'apple'],
    ['an apostrophe', "o'clock", "o'clock"],
    ['characters that would break the query', 'a&b=c#d', 'a%26b%3Dc%23d'],
    ['non-ASCII text', 'café', 'caf%C3%A9'],
  ])('encodes %s', (_name, word, encoded) => {
    expect(buildDictionaryUrl('oxford', word)).toBe(
      `https://www.oxfordlearnersdictionaries.com/search/english/?q=${encoded}`,
    );
  });
});
