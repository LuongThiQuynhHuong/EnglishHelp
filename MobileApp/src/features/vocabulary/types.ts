import type { SortOrder, VocabularySortField, WordClass } from '@/config/constants';

/** Vocabulary as returned by the API (contract: Backend/AI/Features/vocabulary.md). */
export interface Vocabulary {
  id: string;
  word: string;
  vietnameseMeaning: string;
  englishMeaning: string;
  /** Null for words saved before word classes existed; the edit form then requires one. */
  wordClass: WordClass | null;
  /** International Phonetic Alphabet pronunciation, free text; null when not entered. */
  ipa: string | null;
  /** Absolute image URL, or null. */
  image: string | null;
  createdAt: string;
  updatedAt: string;
  reviewCount: number;
  correctCount: number;
  incorrectCount: number;
  lastReviewedAt: string | null;
}

/** Query of `GET /vocabularies` without the page (pages are loaded by infinite scroll). */
export interface VocabularyListQuery {
  q?: string;
  sortBy: VocabularySortField;
  sortOrder: SortOrder;
}

/** A picked image file, as React Native's FormData expects a file part. */
export interface PickedImage {
  uri: string;
  name: string;
  type: string;
  /** Size in bytes when the picker reports it; checked against IMAGE_UPLOAD.maxBytes. */
  size?: number;
}

/**
 * What the user did with the image in the form. Images are not part of the JSON body: they are
 * saved by separate requests after the text (PUT / DELETE /vocabularies/:id/image).
 */
export type ImageChange =
  { type: 'keep' } | { type: 'set'; file: PickedImage } | { type: 'remove' };

/** The editable fields (create and edit forms). */
export type VocabularyFormValues = Pick<
  Vocabulary,
  'word' | 'vietnameseMeaning' | 'englishMeaning'
> & {
  /** Required in the form (unlike `Vocabulary.wordClass`, which is null on legacy rows). */
  wordClass: WordClass;
  ipa?: string | null;
};
