import { normalizeAnswer } from '../review/answerNormalization.js';

/**
 * Import duplicate rule (Backend/AI/Features/backup.md → Step 3, user decision 2026-12-01).
 * Pure: the service passes in what already exists; nothing here reads the database.
 *
 * A record is a duplicate when its id already exists (in the database or earlier in the
 * file), or when its normalized word + Vietnamese meaning matches an existing word or an
 * earlier record of the file. "Normalized" is the review-answer normalization (NFC, trim,
 * collapsed whitespace, case-insensitive), so "Bank " / "ngân  hàng" equals "bank" / "Ngân hàng".
 */

export type DuplicateReason = 'DUPLICATE_ID' | 'DUPLICATE_WORD';

/** Identity of a word for duplicate purposes. Two words with different meanings may coexist. */
export function duplicateKey(word: string, vietnameseMeaning: string): string {
  // U+0000 cannot appear in either text (PostgreSQL rejects it), so it is a safe separator.
  return `${normalizeAnswer(word)}\u0000${normalizeAnswer(vietnameseMeaning)}`;
}

export interface ExistingVocabulary {
  ids: ReadonlySet<string>;
  /** `duplicateKey` of every word already stored. */
  keys: ReadonlySet<string>;
}

interface Candidate {
  id: string;
  word: string;
  vietnameseMeaning: string;
}

/**
 * Splits candidates (already valid, in file order) into the ones to import and the duplicates.
 * The first occurrence in the file wins; later ones are reported.
 */
export function findDuplicates<T extends Candidate>(
  candidates: readonly T[],
  existing: ExistingVocabulary,
): { unique: T[]; duplicates: { candidate: T; reason: DuplicateReason }[] } {
  const seenIds = new Set(existing.ids);
  const seenKeys = new Set(existing.keys);
  const unique: T[] = [];
  const duplicates: { candidate: T; reason: DuplicateReason }[] = [];

  for (const candidate of candidates) {
    const key = duplicateKey(candidate.word, candidate.vietnameseMeaning);
    if (seenIds.has(candidate.id)) {
      duplicates.push({ candidate, reason: 'DUPLICATE_ID' });
    } else if (seenKeys.has(key)) {
      duplicates.push({ candidate, reason: 'DUPLICATE_WORD' });
    } else {
      unique.push(candidate);
      seenIds.add(candidate.id);
      seenKeys.add(key);
    }
  }
  return { unique, duplicates };
}
