import { DICTIONARIES } from '@/config/constants.ts';

export type DictionaryId = keyof typeof DICTIONARIES;

/** Every supported dictionary, in display order. */
export const DICTIONARY_IDS = Object.keys(DICTIONARIES) as DictionaryId[];

/**
 * The single place that builds dictionary URLs (spec: centralize URLs and URL generation).
 * The word is trimmed and URL-encoded, so spaces, apostrophes and non-ASCII text are safe.
 * Links are opened in the browser; nothing is fetched or scraped.
 */
export function buildDictionaryUrl(dictionary: DictionaryId, word: string): string {
  return `${DICTIONARIES[dictionary].searchUrl}${encodeURIComponent(word.trim())}`;
}
