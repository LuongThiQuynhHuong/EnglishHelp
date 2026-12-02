import { REVIEW_MAX_QUESTIONS, REVIEW_QUANTITY_PRESETS } from '@/config/constants.ts';

import { REVIEW_MODES, type ReviewMode, type ReviewOptions } from './types.ts';

/**
 * Review setup rules for instant feedback. The backend re-validates (`1 ≤ N ≤ eligible`,
 * `N ≤ 200`, group exists) and stays authoritative.
 */

/** Words (or, for `group`, groups) a mode can offer; 0 disables the mode. */
export function availableFor(options: ReviewOptions, mode: ReviewMode): number {
  return mode === 'group' ? options.groups.length : options.eligible[mode];
}

/** The first mode, in menu order, that has something to offer. */
export function firstAvailableMode(options: ReviewOptions): ReviewMode | undefined {
  return REVIEW_MODES.find((mode) => availableFor(options, mode) > 0);
}

/** Largest quantity a mode allows: its eligible words, capped at the session maximum. */
export function maxQuantity(eligible: number): number {
  return Math.min(eligible, REVIEW_MAX_QUESTIONS);
}

/** Preselected quantity: the first preset, or everything when fewer words are available. */
export function defaultQuantity(max: number): number {
  return Math.min(REVIEW_QUANTITY_PRESETS[0], max);
}

/** True when `value` is a whole number in 1…max. */
export function isValidQuantity(value: number | null, max: number): value is number {
  return value !== null && Number.isInteger(value) && value >= 1 && value <= max;
}
