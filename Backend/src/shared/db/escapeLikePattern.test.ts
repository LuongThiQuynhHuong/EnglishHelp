import { describe, expect, it } from 'vitest';

import { escapeLikePattern } from './escapeLikePattern.js';

describe('escapeLikePattern', () => {
  it.each([
    ['plain text', 'plain text'],
    ['50%', '50\\%'],
    ['a_b', 'a\\_b'],
    ['back\\slash', 'back\\\\slash'],
    ['%_\\', '\\%\\_\\\\'],
    ['ngân hàng', 'ngân hàng'],
  ])('escapes %j as %j', (input, expected) => {
    expect(escapeLikePattern(input)).toBe(expected);
  });
});
