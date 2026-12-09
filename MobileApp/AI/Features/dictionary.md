# Feature: Dictionary Lookup (Oxford / Cambridge)

**Status:** ✅ Done (Phase 13, 2026-12-08). Same links as the [WebApp](../../../WebApp/AI/Features/dictionary.md): `dictionaryLinks.ts` is a copy (search URLs in `DICTIONARIES`, word URL-encoded).

## UI (`features/dictionary/DictionaryLinkButtons.tsx`)
Two buttons on the word detail screen. They open the phone's browser with `Linking.openURL`; if no app can open the link, a snackbar shows `dictionary.openFailed`. Each button's accessibility label adds that the link opens in the browser (`dictionary.opensInBrowser`).

## Tests
`dictionaryLinks.test.ts`.
