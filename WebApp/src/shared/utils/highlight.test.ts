import { describe, expect, it } from 'vitest';

import { splitHighlights } from './highlight.ts';

describe('splitHighlights', () => {
  it('marks a case-insensitive match and keeps original casing', () => {
    expect(splitHighlights('Ngân hàng', 'NGÂN')).toEqual([
      { text: 'Ngân', match: true },
      { text: ' hàng', match: false },
    ]);
  });

  it('marks every occurrence', () => {
    expect(splitHighlights('banana', 'an')).toEqual([
      { text: 'b', match: false },
      { text: 'an', match: true },
      { text: 'an', match: true },
      { text: 'a', match: false },
    ]);
  });

  it('returns the whole text unmarked when nothing matches or the query is blank', () => {
    expect(splitHighlights('apple', 'xyz')).toEqual([{ text: 'apple', match: false }]);
    expect(splitHighlights('apple', '   ')).toEqual([{ text: 'apple', match: false }]);
  });

  it('trims the query like the backend does', () => {
    expect(splitHighlights('look after', ' after ')).toEqual([
      { text: 'look ', match: false },
      { text: 'after', match: true },
    ]);
  });
});
