/** "New" = never reviewed. Derived from the counters, never stored (Backend vocabulary.md). */
export function isNewWord(word: { reviewCount: number }): boolean {
  return word.reviewCount === 0;
}
