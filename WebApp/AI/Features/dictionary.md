# Feature: Dictionary Lookup (Oxford / Cambridge)

**Status:** Planned (Phase 5)

## Requirements
Provide Oxford Learner's Dictionaries and Cambridge Dictionary links for a word. Centralize the URLs and URL generation in one reusable service. Open the URL in the browser; **never scrape**.

## Service — `src/features/dictionary/dictionaryLinks.ts`
```ts
export type DictionaryId = 'oxford' | 'cambridge';
export function buildDictionaryUrl(dictionary: DictionaryId, word: string): string;
```
Base URLs live in `src/config/constants.ts`:
| Dictionary | URL pattern |
|---|---|
| Oxford Learner's | `https://www.oxfordlearnersdictionaries.com/search/english/?q={word}` |
| Cambridge | `https://dictionary.cambridge.org/search/direct/?datasetsearch=english&q={word}` |

- The word is trimmed and passed through `encodeURIComponent` (so spaces, apostrophes and non-ASCII are safe). The search endpoints handle multi-word phrases and redirect to the entry.
- Links open with `target="_blank" rel="noopener noreferrer"`.
- These links need internet access; every other feature works offline. Button labels and tooltips are translated.

## Placement
Vocabulary detail page actions (and optionally the review results list for incorrect answers).

## Tests
URL building for a simple word, a phrase with spaces, an apostrophe ("o'clock"), and leading/trailing whitespace.
