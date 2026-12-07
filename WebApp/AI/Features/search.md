# Feature: Search

**Status:** ✅ Implemented (Phase 4) · API: `GET /vocabularies?q=` in [Backend vocabulary](../../../Backend/AI/Features/vocabulary.md#get-vocabularies)

Code: `src/features/search/pages/SearchPage.tsx`, `src/shared/components/HighlightedText.tsx`, `src/shared/utils/highlight.ts`, `src/shared/hooks/useDebouncedValue.ts`.

## Requirements
Search by English word, Vietnamese meaning, English meaning, IPA **or** word class, in one input, case-insensitively. The backend does the matching (word class by its English key, e.g. `noun`; a Vietnamese label such as "danh từ" does not match).

## Behavior
- One search input (autofocus, `maxLength` 100). The term is debounced (`SEARCH_DEBOUNCE_MS = 300`), so typing sends one request. A blank term sends nothing and shows the prompt.
- The settled term is written to the URL (`/search?q=bank`) with `replace` (typing does not flood history). Opening a URL with `?q=` runs that search. Going Back from a word to the search remounts the page from the URL.
  - Implementation note: React Router recreates `setSearchParams` after every URL change, so the URL-writing effect is guarded by a "last written term" ref. Without it, the effect rewrites the URL in a loop. React Router commits navigations as transitions, so the URL can settle a moment after the results render.
- Results are sorted by word, 20 per page. Pagination appears only when needed, and a new term starts again at page 1 (derived state, no effect).
- Each result: the word (link to detail) + `NewBadge` + word class tag, then the IPA (when present) and both meanings. Matches in the word, IPA and meanings are wrapped in `<mark>` (case-insensitive, the same rule as the backend).
- States: prompt (nothing typed) · loading · "Results: N" · "No results for “term”" · `ErrorState` with Retry.
- The search runs on the backend (same endpoint as the list). There is no client-side filtering.

## Notes
- Accent-insensitive matching (e.g. "nha" finding "nhà") is **not** included. The backend could add it later with PostgreSQL `unaccent`.

## Tests (`SearchPage.test.tsx`, `highlight.test.ts`)
Prompt with no request; one debounced request with highlight + URL sync; IPA and word class shown, IPA match highlighted; no-results message; search from URL on load; highlight splitting (case, repeats, blank, trimming).
