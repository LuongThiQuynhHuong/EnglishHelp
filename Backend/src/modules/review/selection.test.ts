import { describe, expect, it } from 'vitest';

import {
  buildGroups,
  countEligible,
  sampleWithoutReplacement,
  selectWords,
  type RandomSource,
  type ReviewCandidate,
} from './selection.js';

const BASE = Date.parse('2026-01-01T00:00:00.000Z');
const MINUTE = 60_000;

/** id "w01"… sorts like its number; createdAt defaults to `minute` minutes after BASE. */
function word(
  minute: number,
  overrides: Partial<Omit<ReviewCandidate, 'lastReviewedAt'>> & {
    reviewedAtMinute?: number;
  } = {},
): ReviewCandidate {
  const { reviewedAtMinute, ...rest } = overrides;
  const reviewCount = rest.reviewCount ?? (reviewedAtMinute === undefined ? 0 : 1);
  return {
    id: `w${String(minute).padStart(2, '0')}`,
    createdAt: new Date(BASE + minute * MINUTE),
    incorrectCount: 0,
    reviewCount,
    lastReviewedAt:
      reviewedAtMinute === undefined ? null : new Date(BASE + reviewedAtMinute * MINUTE),
    ...rest,
  };
}

/** Deterministic RNG (mulberry32), so "random" tests are reproducible. */
function seeded(seed: number): RandomSource {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

const notRandom: RandomSource = () => 0;
const words = (count: number) => Array.from({ length: count }, (_, index) => word(index + 1));
const ids = (candidates: ReviewCandidate[]) => candidates.map((candidate) => candidate.id);

describe('buildGroups', () => {
  it('splits words oldest first into groups of the configured size; the last may be smaller', () => {
    const groups = buildGroups(words(7), 3);

    expect(groups.map((group) => group.ids)).toEqual([
      ['w01', 'w02', 'w03'],
      ['w04', 'w05', 'w06'],
      ['w07'],
    ]);
    expect(groups.map((group) => group.index)).toEqual([1, 2, 3]);
  });

  it('orders by createdAt, not by input order, with id breaking ties', () => {
    const sameTime = [word(5, { id: 'b' }), word(5, { id: 'a' }), word(1, { id: 'z' })];

    expect(buildGroups(sameTime, 5)[0]?.ids).toEqual(['z', 'a', 'b']);
  });

  it('reports each group’s createdAt range', () => {
    const [first] = buildGroups(words(4), 2);

    expect(first?.from).toEqual(new Date(BASE + MINUTE));
    expect(first?.to).toEqual(new Date(BASE + 2 * MINUTE));
  });

  it('returns no groups for an empty vocabulary', () => {
    expect(buildGroups([], 30)).toEqual([]);
  });

  it('puts a newly added word in the last group and leaves earlier groups unchanged', () => {
    const before = buildGroups(words(4), 3);
    const after = buildGroups([...words(4), word(99)], 3);

    expect(after[0]?.ids).toEqual(before[0]?.ids);
    expect(after[1]?.ids).toEqual(['w04', 'w99']);
  });

  it('shifts later words forward by one when a word is deleted', () => {
    const remaining = words(7).filter((candidate) => candidate.id !== 'w02');

    expect(buildGroups(remaining, 3).map((group) => group.ids)).toEqual([
      ['w01', 'w03', 'w04'],
      ['w05', 'w06', 'w07'],
    ]);
  });
});

describe('selectWords: group', () => {
  it('returns the requested group (1-based)', () => {
    expect(
      selectWords(words(5), { mode: 'group', groupIndex: 2 }, { groupSize: 2, random: notRandom }),
    ).toEqual({
      ok: true,
      ids: ['w03', 'w04'],
    });
  });

  it('rejects a group index past the last group, reporting the group count', () => {
    expect(
      selectWords(words(5), { mode: 'group', groupIndex: 4 }, { groupSize: 2, random: notRandom }),
    ).toEqual({ ok: false, error: { code: 'REVIEW_GROUP_NOT_FOUND', details: { groupCount: 3 } } });
  });

  it('reports no words when the vocabulary is empty', () => {
    expect(
      selectWords([], { mode: 'group', groupIndex: 1 }, { groupSize: 2, random: notRandom }),
    ).toEqual({
      ok: false,
      error: { code: 'REVIEW_NO_WORDS_AVAILABLE', details: { mode: 'group' } },
    });
  });
});

describe('selectWords: random', () => {
  const options = { groupSize: 30, random: seeded(42) };

  it('returns exactly N distinct ids, all from the vocabulary', () => {
    const result = selectWords(words(20), { mode: 'random', quantity: 10 }, options);

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.ids).toHaveLength(10);
    expect(new Set(result.ids).size).toBe(10);
    expect(result.ids.every((id) => ids(words(20)).includes(id))).toBe(true);
  });

  it('is deterministic for a given RNG seed', () => {
    const first = selectWords(
      words(20),
      { mode: 'random', quantity: 5 },
      { groupSize: 30, random: seeded(7) },
    );
    const second = selectWords(
      words(20),
      { mode: 'random', quantity: 5 },
      { groupSize: 30, random: seeded(7) },
    );

    expect(first).toEqual(second);
  });

  it('returns every word, without duplicates, when N equals the available count', () => {
    const result = selectWords(words(8), { mode: 'random', quantity: 8 }, options);

    expect(result.ok && [...result.ids].sort()).toEqual(ids(words(8)));
  });

  it('rejects N above the available count, reporting how many are available', () => {
    expect(selectWords(words(3), { mode: 'random', quantity: 4 }, options)).toEqual({
      ok: false,
      error: { code: 'REVIEW_QUANTITY_EXCEEDS_AVAILABLE', details: { available: 3 } },
    });
  });

  it('reports no words when the vocabulary is empty', () => {
    expect(selectWords([], { mode: 'random', quantity: 1 }, options)).toMatchObject({
      ok: false,
      error: { code: 'REVIEW_NO_WORDS_AVAILABLE' },
    });
  });
});

describe('sampleWithoutReplacement', () => {
  it('never repeats an id, even with an RNG stuck at its extremes', () => {
    for (const random of [() => 0, () => 0.999_999, () => 1]) {
      const sample = sampleWithoutReplacement(['a', 'b', 'c', 'd'], 4, random);
      expect([...sample].sort()).toEqual(['a', 'b', 'c', 'd']);
    }
  });

  it('can pick any word for the first position (uniform choice)', () => {
    const firsts = new Set(
      [0, 0.26, 0.51, 0.76].map(
        (value) => sampleWithoutReplacement(['a', 'b', 'c', 'd'], 1, () => value)[0],
      ),
    );

    expect(firsts).toEqual(new Set(['a', 'b', 'c', 'd']));
  });

  it('does not modify its input', () => {
    const input = ['a', 'b', 'c'];
    sampleWithoutReplacement(input, 3, seeded(1));

    expect(input).toEqual(['a', 'b', 'c']);
  });
});

describe('selectWords: mostMistaken', () => {
  const options = { groupSize: 30, random: notRandom };
  const select = (candidates: ReviewCandidate[], quantity: number) =>
    selectWords(candidates, { mode: 'mostMistaken', quantity }, options);

  it('ranks by incorrectCount DESC, then lastReviewedAt ASC, createdAt ASC, id ASC', () => {
    const candidates = [
      word(1, { incorrectCount: 1, reviewCount: 3, reviewedAtMinute: 50 }),
      word(2, { incorrectCount: 3, reviewCount: 3, reviewedAtMinute: 50 }),
      word(3, { incorrectCount: 1, reviewCount: 1, reviewedAtMinute: 10 }), // older review first
      word(4, { incorrectCount: 1, reviewCount: 1, reviewedAtMinute: 50 }), // same review time as w01, created later
      word(5, {
        id: 'w01b',
        incorrectCount: 1,
        reviewCount: 1,
        reviewedAtMinute: 50,
        createdAt: new Date(BASE + MINUTE),
      }),
    ];

    expect(select(candidates, 5)).toEqual({ ok: true, ids: ['w02', 'w03', 'w01', 'w01b', 'w04'] });
  });

  it('lists never-reviewed (New) words after every mistaken word, oldest first', () => {
    const candidates = [
      word(1), // New
      word(2, { incorrectCount: 1, reviewCount: 1, reviewedAtMinute: 60 }),
      word(3), // New
      word(4, { incorrectCount: 2, reviewCount: 9, reviewedAtMinute: 60 }),
    ];

    expect(select(candidates, 4)).toEqual({ ok: true, ids: ['w04', 'w02', 'w01', 'w03'] });
  });

  it('excludes reviewed words that were never answered incorrectly', () => {
    const candidates = [word(1, { reviewCount: 5, reviewedAtMinute: 60 }), word(2)];

    expect(select(candidates, 1)).toEqual({ ok: true, ids: ['w02'] });
    expect(select(candidates, 2)).toEqual({
      ok: false,
      error: { code: 'REVIEW_QUANTITY_EXCEEDS_AVAILABLE', details: { available: 1 } },
    });
  });

  it('takes only the top N', () => {
    const candidates = [
      word(1, { incorrectCount: 1, reviewCount: 1, reviewedAtMinute: 60 }),
      word(2, { incorrectCount: 5, reviewCount: 5, reviewedAtMinute: 60 }),
      word(3),
    ];

    expect(select(candidates, 1)).toEqual({ ok: true, ids: ['w02'] });
  });

  it('reports no words when every word was reviewed without mistakes', () => {
    expect(select([word(1, { reviewCount: 2, reviewedAtMinute: 5 })], 1)).toEqual({
      ok: false,
      error: { code: 'REVIEW_NO_WORDS_AVAILABLE', details: { mode: 'mostMistaken' } },
    });
  });
});

describe('selectWords: newest', () => {
  const options = { groupSize: 30, random: notRandom };

  it('returns the N most recently created words, newest first, id DESC on ties', () => {
    const candidates = [...words(4), word(4, { id: 'w04b' })];

    expect(selectWords(candidates, { mode: 'newest', quantity: 3 }, options)).toEqual({
      ok: true,
      ids: ['w04b', 'w04', 'w03'],
    });
  });

  it('rejects N above the word count', () => {
    expect(selectWords(words(2), { mode: 'newest', quantity: 3 }, options)).toMatchObject({
      ok: false,
      error: { code: 'REVIEW_QUANTITY_EXCEEDS_AVAILABLE', details: { available: 2 } },
    });
  });
});

describe('countEligible', () => {
  it('counts every word for random/newest and only mistaken + New words for mostMistaken', () => {
    const candidates = [
      word(1),
      word(2, { reviewCount: 3, reviewedAtMinute: 9 }),
      word(3, { incorrectCount: 1, reviewCount: 1, reviewedAtMinute: 9 }),
    ];

    expect(countEligible(candidates)).toEqual({ random: 3, newest: 3, mostMistaken: 2 });
  });
});
