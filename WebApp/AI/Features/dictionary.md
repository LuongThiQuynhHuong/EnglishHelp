# Feature: Dictionary Lookup (Oxford / Cambridge)

**Status:** ✅ Implemented (Phase 5)

Code: `src/features/dictionary/dictionaryLinks.ts` (URL builder + test), `src/features/dictionary/DictionaryLinkButtons.tsx`, base URLs in `DICTIONARIES` (`src/config/constants.ts`).

## Requirements
Provide Oxford Learner's Dictionaries and Cambridge Dictionary links for a word. Centralize the URLs and URL generation in one reusable service. Open the URL in the browser; **never scrape**.

## Service — `dictionaryLinks.ts`
```ts
export type DictionaryId = 'oxford' | 'cambridge';           // keys of DICTIONARIES
export const DICTIONARY_IDS: DictionaryId[];                 // display order
export function buildDictionaryUrl(dictionary: DictionaryId, word: string): string;
```
| Dictionary | URL pattern |
|---|---|
| Oxford Learner's | `https://www.oxfordlearnersdictionaries.com/search/english/?q={word}` |
| Cambridge | `https://dictionary.cambridge.org/search/direct/?datasetsearch=english&q={word}` |

- The word is trimmed and passed through `encodeURIComponent` (spaces → `%20`; `&`, `=`, `#` and non-ASCII are encoded). The search endpoints resolve phrases and inflected forms to the right entry.
- Adding a dictionary = one entry in `DICTIONARIES` plus a `dictionary.<id>` translation in both languages. The buttons render from `DICTIONARY_IDS`.

## UI
`DictionaryLinkButtons` renders one button-link per dictionary:
- `target="_blank"` with `rel="noopener noreferrer"`, so the opened site gets no handle on our window and no referrer URL;
- an external-link icon, and an `aria-label` that adds "(opens in a new tab)".

It appears in a "Look it up" card on the vocabulary detail page. These links need internet access; every other feature works offline.

## Tests
`dictionaryLinks.test.ts`: both URL patterns; encoding of phrases, surrounding whitespace, apostrophes, `&`/`=`/`#`, and non-ASCII. `VocabularyImages.test.tsx` checks the rendered hrefs, `target` and `rel` on the detail page.
