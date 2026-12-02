import { describe, expect, it } from 'vitest';

import {
  availableFor,
  defaultQuantity,
  firstAvailableMode,
  isValidQuantity,
  maxQuantity,
} from './setupRules.ts';
import { readStartRequest, toStartState } from './startRequest.ts';
import { createSubmissionId } from './state/submissionId.ts';
import type { ReviewOptions } from './types.ts';

const options = (overrides: Partial<ReviewOptions> = {}): ReviewOptions => ({
  groupSize: 30,
  totalWords: 12,
  eligible: { random: 12, newest: 12, mostMistaken: 0 },
  groups: [{ index: 1, size: 12, from: '2026-01-01', to: '2026-01-02' }],
  ...overrides,
});

describe('review setup rules', () => {
  it('reports groups for group mode and eligible words for the others', () => {
    expect(availableFor(options(), 'group')).toBe(1);
    expect(availableFor(options(), 'mostMistaken')).toBe(0);
  });

  it('picks the first mode that has words, in menu order', () => {
    expect(firstAvailableMode(options())).toBe('group');
    expect(
      firstAvailableMode(
        options({ groups: [], eligible: { random: 0, newest: 0, mostMistaken: 0 } }),
      ),
    ).toBeUndefined();
  });

  it('caps the quantity at the eligible count and the session maximum', () => {
    expect(maxQuantity(7)).toBe(7);
    expect(maxQuantity(5000)).toBe(200);
  });

  it('defaults to the first preset, or all words when fewer are available', () => {
    expect(defaultQuantity(50)).toBe(10);
    expect(defaultQuantity(4)).toBe(4);
  });

  it.each([
    [5, 10, true],
    [10, 10, true],
    [11, 10, false],
    [0, 10, false],
    [2.5, 10, false],
    [null, 10, false],
  ])('isValidQuantity(%j, max %i) → %j', (value, max, expected) => {
    expect(isValidQuantity(value, max)).toBe(expected);
  });
});

describe('start request in router state', () => {
  it('round-trips a valid request', () => {
    const request = { mode: 'random', quantity: 10 } as const;

    expect(readStartRequest(toStartState(request))).toEqual(request);
  });

  it.each([null, undefined, {}, { startReview: { mode: 'random', quantity: 0 } }, 'x'])(
    'ignores invalid state %j',
    (state) => {
      expect(readStartRequest(state)).toBeUndefined();
    },
  );
});

describe('createSubmissionId', () => {
  const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

  it('creates distinct v4 UUIDs', () => {
    const first = createSubmissionId();

    expect(first).toMatch(UUID_V4);
    expect(createSubmissionId()).not.toBe(first);
  });

  it('falls back to getRandomValues outside secure contexts (no randomUUID)', () => {
    const original = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(crypto), 'randomUUID');
    const target = crypto as unknown as { randomUUID?: unknown };
    Object.defineProperty(crypto, 'randomUUID', { value: undefined, configurable: true });
    try {
      expect(target.randomUUID).toBeUndefined();
      expect(createSubmissionId()).toMatch(UUID_V4);
    } finally {
      // Remove the own property so the prototype's real implementation shows through again.
      Reflect.deleteProperty(crypto, 'randomUUID');
      expect(original).toBeDefined();
    }
  });
});
