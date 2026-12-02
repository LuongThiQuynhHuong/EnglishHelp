import { describe, expect, it } from 'vitest';

import { duplicateKey, findDuplicates } from './duplicateDetection.js';

const candidate = (id: string, word: string, vietnameseMeaning = 'nghĩa') => ({
  id,
  word,
  vietnameseMeaning,
});

const noneStored = { ids: new Set<string>(), keys: new Set<string>() };

describe('duplicateKey', () => {
  it('ignores case, surrounding and repeated spaces, and accent encoding', () => {
    expect(duplicateKey('  Bank ', 'Ngân   hàng')).toBe(duplicateKey('bank', 'ngân hàng'));
    expect(duplicateKey('cafe\u0301', 'x')).toBe(duplicateKey('café', 'x'));
  });

  it('keeps the same word with a different meaning distinct', () => {
    expect(duplicateKey('bank', 'ngân hàng')).not.toBe(duplicateKey('bank', 'bờ sông'));
  });
});

describe('findDuplicates', () => {
  it('flags an id that already exists in the database', () => {
    const result = findDuplicates([candidate('a', 'apple')], {
      ids: new Set(['a']),
      keys: new Set(),
    });

    expect(result.duplicates.map((d) => d.reason)).toEqual(['DUPLICATE_ID']);
    expect(result.unique).toEqual([]);
  });

  it('flags a word + meaning that already exists in the database', () => {
    const result = findDuplicates([candidate('new', ' BANK ', 'Ngân hàng')], {
      ids: new Set(),
      keys: new Set([duplicateKey('bank', 'ngân hàng')]),
    });

    expect(result.duplicates.map((d) => d.reason)).toEqual(['DUPLICATE_WORD']);
  });

  it('keeps the first occurrence in the file and flags later ones (by id and by word)', () => {
    const first = candidate('a', 'apple');
    const sameId = candidate('a', 'pear');
    const sameWord = candidate('b', 'Apple');

    const result = findDuplicates([first, sameId, sameWord], noneStored);

    expect(result.unique).toEqual([first]);
    expect(result.duplicates).toEqual([
      { candidate: sameId, reason: 'DUPLICATE_ID' },
      { candidate: sameWord, reason: 'DUPLICATE_WORD' },
    ]);
  });

  it('allows the same word with another meaning (user decision)', () => {
    const result = findDuplicates(
      [candidate('a', 'bank', 'ngân hàng'), candidate('b', 'bank', 'bờ sông')],
      noneStored,
    );

    expect(result.unique).toHaveLength(2);
  });

  it('does not modify the sets it was given', () => {
    const stored = { ids: new Set<string>(), keys: new Set<string>() };
    findDuplicates([candidate('a', 'apple')], stored);

    expect([stored.ids.size, stored.keys.size]).toEqual([0, 0]);
  });
});
