/**
 * Vocabulary as returned by the API (contract: Backend/AI/Features/vocabulary.md).
 * A `type` (not an `interface`) so it satisfies Refine's `BaseRecord` index signature.
 */
// eslint-disable-next-line @typescript-eslint/consistent-type-definitions -- see above
export type Vocabulary = {
  id: string;
  word: string;
  vietnameseMeaning: string;
  englishMeaning: string;
  /** Absolute image URL, or null. */
  image: string | null;
  createdAt: string;
  updatedAt: string;
  reviewCount: number;
  correctCount: number;
  incorrectCount: number;
  lastReviewedAt: string | null;
};

/** The editable fields (create and edit forms). */
export type VocabularyFormValues = Pick<
  Vocabulary,
  'word' | 'vietnameseMeaning' | 'englishMeaning'
>;
