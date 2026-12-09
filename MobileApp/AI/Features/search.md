# Feature: Search

**Status:** ✅ Done (Phase 13, 2026-12-08). Behavior matches the [WebApp search](../../../WebApp/AI/Features/search.md); API: `GET /vocabularies?q=` ([Backend vocabulary.md](../../../Backend/AI/Features/vocabulary.md)).

## Screen (`features/search/screens/SearchScreen.tsx`, tab `/search`)
- Paper `Searchbar` (accessibility label `search.label`; its icons get `search.searchIcon` and `search.clear` instead of Paper's English defaults "search" and "clear"), at most `SEARCH_QUERY_MAX_LENGTH` characters.
- The query is sent `SEARCH_DEBOUNCE_MS` (300 ms) after the last keystroke; an empty query sends nothing and shows the prompt.
- Results: count header, rows sorted by word A–Z with the matches highlighted (`HighlightedText`, `shared/utils/highlight.ts`), infinite scroll, a row opens the word.
- No results: `EmptyState` naming the query.

## Tests
`vocabulary.test.tsx` → "searches after typing and shows the matches"; `highlight.test.ts`.
