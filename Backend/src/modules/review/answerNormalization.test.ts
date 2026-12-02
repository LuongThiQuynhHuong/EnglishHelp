import { describe, expect, it } from 'vitest';

import { isCorrectAnswer, isSkippedAnswer, normalizeAnswer } from './answerNormalization.js';

describe('normalizeAnswer', () => {
  it.each([
    ['trims surrounding whitespace', '  apple \n', 'apple'],
    ['lower-cases', 'ApPLE', 'apple'],
    ['collapses runs of internal spaces', 'look   after', 'look after'],
    ['collapses tabs and newlines inside', 'look\t\nafter', 'look after'],
    ['collapses non-breaking spaces', 'look after', 'look after'],
    ['composes decomposed accents (NFC)', 'café', 'café'],
    ['lower-cases without locale surprises', 'I', 'i'],
  ])('%s', (_name, input, expected) => {
    expect(normalizeAnswer(input)).toBe(expected);
  });
});

describe('isSkippedAnswer', () => {
  it.each([null, '', '   ', '\t\n'])('treats %j as skipped', (answer) => {
    expect(isSkippedAnswer(answer)).toBe(true);
  });

  it('treats any visible text as answered', () => {
    expect(isSkippedAnswer(' a ')).toBe(false);
  });
});

describe('isCorrectAnswer', () => {
  it.each([
    ['exact', 'apple', 'apple'],
    ['different case and spacing', '  APPLE ', 'apple'],
    ['phrase with extra internal spaces', 'look  after', 'look after'],
    ['decomposed vs composed accents', 'café', 'café'],
    ['a stored word with odd spacing', 'look after', ' Look  After '],
  ])('accepts %s', (_name, answer, word) => {
    expect(isCorrectAnswer(answer, word)).toBe(true);
  });

  it.each([
    ['a different word', 'apples', 'apple'],
    ['a missing space', 'lookafter', 'look after'],
    ['a skipped answer', null, 'apple'],
    ['a blank answer', '   ', 'apple'],
  ])('rejects %s', (_name, answer, word) => {
    expect(isCorrectAnswer(answer, word)).toBe(false);
  });
});
