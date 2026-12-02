import type { ReviewMode, ReviewQuantityMode } from '../../config/constants.js';

/**
 * Review word selection (Backend/AI/Features/review.md → Selection modes). Pure: the service
 * passes in every candidate (a few small columns per word) plus the group size and an RNG, and
 * gets back the chosen ids in session order. No database, clock or global randomness here.
 *
 * Why select in memory instead of in SQL: a personal vocabulary is at most a few thousand words,
 * and keeping the rules in plain TypeScript makes tiers, tie-breaking and shuffling directly
 * unit-testable. If the vocabulary ever grows large, only the service's data loading changes.
 */

/** The fields selection needs. A subset of the Vocabulary row. */
export interface ReviewCandidate {
  id: string;
  createdAt: Date;
  reviewCount: number;
  incorrectCount: number;
  lastReviewedAt: Date | null;
}

/** Returns a number in [0, 1), like Math.random. Injected so tests are deterministic. */
export type RandomSource = () => number;

export type SelectionRequest =
  { mode: 'group'; groupIndex: number } | { mode: ReviewQuantityMode; quantity: number };

export type SelectionFailure =
  | { code: 'REVIEW_NO_WORDS_AVAILABLE'; details: { mode: ReviewMode } }
  | { code: 'REVIEW_QUANTITY_EXCEEDS_AVAILABLE'; details: { available: number } }
  | { code: 'REVIEW_GROUP_NOT_FOUND'; details: { groupCount: number } };

export type SelectionResult = { ok: true; ids: string[] } | { ok: false; error: SelectionFailure };

/** A group as reported by GET /review/options (1-based index; `from`/`to` = createdAt range). */
export interface ReviewGroup {
  index: number;
  ids: string[];
  from: Date;
  to: Date;
}

/** "New" = never reviewed. Derived, never stored. New words never count as mistakes. */
export function isNeverReviewed(candidate: Pick<ReviewCandidate, 'reviewCount'>): boolean {
  return candidate.reviewCount === 0;
}

// ---------------------------------------------------------------------------------------------
// Ordering. `id` is always the final tie-breaker, so equal timestamps still give one stable
// order. Lowercase UUID strings compare like PostgreSQL compares uuid values (byte order).
// ---------------------------------------------------------------------------------------------

function compareIds(a: string, b: string): number {
  if (a === b) return 0;
  return a < b ? -1 : 1;
}

/** `createdAt ASC, id ASC`: group order, and tier-2 (New) order. */
export function compareOldestFirst(a: ReviewCandidate, b: ReviewCandidate): number {
  return a.createdAt.getTime() - b.createdAt.getTime() || compareIds(a.id, b.id);
}

/** `createdAt DESC, id DESC`. */
function compareNewestFirst(a: ReviewCandidate, b: ReviewCandidate): number {
  return compareOldestFirst(b, a);
}

/** Tier 1: `incorrectCount DESC, lastReviewedAt ASC, createdAt ASC, id ASC`. */
function compareMostMistaken(a: ReviewCandidate, b: ReviewCandidate): number {
  return (
    b.incorrectCount - a.incorrectCount ||
    // A mistaken word was always reviewed, so lastReviewedAt is set (DB CHECK); 0 is a fallback.
    (a.lastReviewedAt?.getTime() ?? 0) - (b.lastReviewedAt?.getTime() ?? 0) ||
    compareOldestFirst(a, b)
  );
}

// ---------------------------------------------------------------------------------------------
// Groups
// ---------------------------------------------------------------------------------------------

/**
 * Splits all words, oldest first, into consecutive groups of `groupSize` (the last may be
 * smaller). Recomputed on every request and never stored: a new word joins the last group, and
 * deleting a word shifts later words forward by one.
 */
export function buildGroups(
  candidates: readonly ReviewCandidate[],
  groupSize: number,
): ReviewGroup[] {
  const ordered = [...candidates].sort(compareOldestFirst);
  const groups: ReviewGroup[] = [];
  for (let start = 0; start < ordered.length; start += groupSize) {
    const members = ordered.slice(start, start + groupSize);
    const first = members[0];
    const last = members.at(-1);
    if (first === undefined || last === undefined) break;
    groups.push({
      index: groups.length + 1,
      ids: members.map((member) => member.id),
      from: first.createdAt,
      to: last.createdAt,
    });
  }
  return groups;
}

// ---------------------------------------------------------------------------------------------
// Quantity modes: one strategy per mode. A future mode (e.g. spaced repetition) adds one entry
// here and one value to REVIEW_QUANTITY_MODES.
// ---------------------------------------------------------------------------------------------

interface QuantityStrategy {
  /** Which words this mode may return. */
  isEligible: (candidate: ReviewCandidate) => boolean;
  /** Picks `quantity` ids from the eligible words, in session order. */
  pick: (eligible: ReviewCandidate[], quantity: number, random: RandomSource) => string[];
}

const QUANTITY_STRATEGIES: Record<ReviewQuantityMode, QuantityStrategy> = {
  random: {
    isEligible: () => true,
    pick: (eligible, quantity, random) =>
      sampleWithoutReplacement(
        eligible.map((candidate) => candidate.id),
        quantity,
        random,
      ),
  },

  newest: {
    isEligible: () => true,
    pick: (eligible, quantity) => takeIds([...eligible].sort(compareNewestFirst), quantity),
  },

  // Tier 1: words with at least one mistake. Tier 2: New words. Reviewed words that were never
  // answered incorrectly are not eligible. Every tier-1 word ranks above every tier-2 word.
  mostMistaken: {
    isEligible: (candidate) => candidate.incorrectCount > 0 || isNeverReviewed(candidate),
    pick: (eligible, quantity) => {
      const mistaken = eligible.filter((c) => c.incorrectCount > 0).sort(compareMostMistaken);
      const fresh = eligible.filter((c) => c.incorrectCount === 0).sort(compareOldestFirst);
      return takeIds([...mistaken, ...fresh], quantity);
    },
  },
};

/** Eligible word count per quantity mode, for GET /review/options. */
export function countEligible(
  candidates: readonly ReviewCandidate[],
): Record<ReviewQuantityMode, number> {
  const count = (mode: ReviewQuantityMode) =>
    candidates.filter(QUANTITY_STRATEGIES[mode].isEligible).length;
  return { random: count('random'), mostMistaken: count('mostMistaken'), newest: count('newest') };
}

/** Applies the rules of the requested mode. Failures carry the API error code and details. */
export function selectWords(
  candidates: readonly ReviewCandidate[],
  request: SelectionRequest,
  options: { groupSize: number; random: RandomSource },
): SelectionResult {
  if (request.mode === 'group') {
    const groups = buildGroups(candidates, options.groupSize);
    if (groups.length === 0) return noWords('group');
    const group = groups[request.groupIndex - 1];
    if (group === undefined) {
      return {
        ok: false,
        error: { code: 'REVIEW_GROUP_NOT_FOUND', details: { groupCount: groups.length } },
      };
    }
    return { ok: true, ids: group.ids };
  }

  const strategy = QUANTITY_STRATEGIES[request.mode];
  const eligible = candidates.filter(strategy.isEligible);
  if (eligible.length === 0) return noWords(request.mode);
  if (request.quantity > eligible.length) {
    return {
      ok: false,
      error: { code: 'REVIEW_QUANTITY_EXCEEDS_AVAILABLE', details: { available: eligible.length } },
    };
  }
  return { ok: true, ids: strategy.pick(eligible, request.quantity, options.random) };
}

function noWords(mode: ReviewMode): SelectionResult {
  return { ok: false, error: { code: 'REVIEW_NO_WORDS_AVAILABLE', details: { mode } } };
}

function takeIds(ordered: readonly ReviewCandidate[], quantity: number): string[] {
  return ordered.slice(0, quantity).map((candidate) => candidate.id);
}

/**
 * Partial Fisher–Yates shuffle: uniformly random, and each id appears at most once because ids
 * are swapped, never copied. Only the first `quantity` positions are shuffled.
 */
export function sampleWithoutReplacement(
  ids: readonly string[],
  quantity: number,
  random: RandomSource,
): string[] {
  const pool = [...ids];
  const count = Math.min(quantity, pool.length);
  for (let i = 0; i < count; i += 1) {
    const remaining = pool.length - i;
    // Clamp in case a custom RNG returns exactly 1.
    const j = i + Math.min(Math.floor(random() * remaining), remaining - 1);
    const current = pool[i];
    const chosen = pool[j];
    if (current === undefined || chosen === undefined) break;
    pool[i] = chosen;
    pool[j] = current;
  }
  return pool.slice(0, count);
}
