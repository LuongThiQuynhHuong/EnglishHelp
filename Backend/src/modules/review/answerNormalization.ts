/**
 * Answer checking rules (Backend/AI/Features/review.md → Answer normalization). Pure.
 *
 * NFC first, so a Vietnamese keyboard that types decomposed accents ("e" + combining mark)
 * still matches a word stored in composed form. Internal runs of whitespace (spaces, tabs,
 * non-breaking spaces) collapse to one space, so "look  after" matches "look after".
 * Lower-casing uses the English locale explicitly, so the result never depends on the server's
 * locale (e.g. Turkish dotless i).
 */
export function normalizeAnswer(value: string): string {
  return value.normalize('NFC').trim().replace(/\s+/g, ' ').toLocaleLowerCase('en');
}

/** `null`, `""` and whitespace-only answers mean the question was skipped. */
export function isSkippedAnswer(answer: string | null): boolean {
  return answer === null || answer.trim() === '';
}

/** Correct iff the normalized answer equals the normalized word. Skipped answers are never correct. */
export function isCorrectAnswer(answer: string | null, word: string): boolean {
  if (answer === null || isSkippedAnswer(answer)) return false;
  return normalizeAnswer(answer) === normalizeAnswer(word);
}
