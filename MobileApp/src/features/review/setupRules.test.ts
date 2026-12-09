import {
  availableFor,
  defaultQuantity,
  firstAvailableMode,
  isValidQuantity,
  maxQuantity,
} from './setupRules';
import type { ReviewOptions } from './types';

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
