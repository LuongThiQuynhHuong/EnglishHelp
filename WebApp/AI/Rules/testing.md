# WebApp Testing

Tooling: **Vitest** with `jsdom`, **@testing-library/react** and **@testing-library/user-event**. Business rules live on the backend and are tested there ([Backend testing](../../../Backend/AI/Rules/testing.md)). WebApp tests cover client logic and critical UI behavior.

## Setup (`vite.config.ts` → `test`, `src/test/setup.ts`)
- `npm test` runs `src/**/*.test.{ts,tsx}` in jsdom. Assertions use Vitest's built-in `expect` (no jest-dom).
- The setup initializes i18n, polyfills `window.matchMedia` as a **1280px desktop** viewport (so Refine's sider renders inline, not as a drawer), and after each test cleans up the DOM, clears `localStorage` and resets the language to English.
- `server.deps.inline: [/@refinedev\//]` makes Refine go through Vite's resolver. Without it, Node loads a second copy of `react-router`, and Refine's hooks fail with "useLocation() may be used only in the context of a <Router>".
- `unstubGlobals: true` restores `fetch` after each test.
- `testTimeout: 15_000`: full-app page tests type into forms key by key, and the first one in a file pays for loading antd/Refine. Under parallel load that can exceed the 5 s default.
- `configure({ asyncUtilTimeout: 5_000 })` in `setup.ts`: `findBy*`/`waitFor` wait up to 5 s, because pages are lazy-loaded and the first render in a file also imports the page module (over 1 s under full parallel load).
- `URL.createObjectURL` is stubbed (`blob:test/<file name>`), because jsdom lacks it and the image picker uses it for previews.
- File uploads: `userEvent.setup({ applyAccept: false })` + `user.upload(input, file)`. Disabling `applyAccept` proves the picker's own validation, since users can bypass `accept` in the file dialog. Multipart bodies are captured as `call.form` in `mockApi`.
- Tests that need a clean `localStorage` clear it in `beforeEach`, because any language change writes the startup hint.

## Fake backend for page tests (`src/test/`)
Page tests render the **whole app**: real providers, `BackendStatusGate`, data provider, `httpClient` and Refine hooks. Only `fetch` is replaced:
```tsx
const { calls } = mockApi(
  healthy,                                                   // GET /health → 200
  route('GET', '/vocabularies', ok([word], { total: 1 })),   // success envelope
  route('POST', '/vocabularies', apiError(400, 'VALIDATION_FAILED', { issues })),
  () => 'network-error',                                     // simulate a stopped backend
);
const { router } = renderApp('/vocabulary');                 // memory data router + AppShell
await screen.findByText('apple');
expect(calls[1]?.query.get('sortBy')).toBe('createdAt');     // assert what was sent
expect(currentLocation.pathname).toBe('/vocabulary/…');      // assert navigation
```
- Handlers are tried in order; unmatched requests get `404 ROUTE_NOT_FOUND`. Every signed-in page also requests `GET /settings` (language sync); tests that do not mock it simply keep the startup language.
- **Signed in by default:** after the test's own handlers, `mockApi` answers `GET /auth/me` with the exported `TEST_USER` and `POST /auth/logout` with 204, so page tests run as a signed-in user without setup (`healthy` is still needed first). For a signed-out visitor, put `route('GET', '/auth/me', apiError(401, 'UNAUTHENTICATED'))` before the rest; `features/auth/pages/AuthFlow.test.tsx` has a small `session(signedIn)` helper that flips the state on login and logout.
- Each `MockRequest` records `credentials`; assert `call.credentials === 'include'` to prove the cookie is sent (`AuthFlow.test.tsx`, `httpClient.test.ts`).
- A response may set extra `headers` (e.g. `Content-Disposition` for downloads).
- `vocabularyFixture(overrides)` builds API-shaped words.
- Navigation is a React transition, so assert URLs inside `waitFor`.
- `router.navigate(-1)` simulates the browser Back button (used for the leave-review guard).
- antd dialogs in jsdom: a closed modal stays in the DOM (the exit animation never finishes), so use the newest of `findAllByRole('dialog')` and assert on effects rather than disappearance. A confirm renders its title twice, and all dialogs share the `aria-labelledby` id `test-id`, so accessible names are only reliable when a single dialog was ever opened; otherwise find the dialog through its title text (`closest('[role="dialog"]')`).
- File inputs: `userEvent.setup({ applyAccept: false })` + `user.upload(...)`; spy on `HTMLAnchorElement.prototype.click` to observe downloads.
- antd `Statistic` splits decimals into separate elements: assert on the statistic's `textContent`.
- Icon buttons include the icon's label in their accessible name ("send Submit"), so match with `/Submit$/`.
- Set `DEBUG_PRINT_LIMIT=0` when running tests to keep failure output short (testing-library otherwise prints the whole DOM).

## Current coverage
`theme/contrast.test.ts` (WCAG pairs) · `i18n/resources.test.ts` (key/variable parity) · `i18n/languages.test.ts` · `app/i18nProvider.test.ts` · `app/queryRetry.test.ts` · `app/dataProvider.test.ts` · `shared/api/httpClient.test.ts` · `shared/api/errorMessages.test.ts` · `shared/utils/highlight.test.ts` · `app/AppShell.test.tsx` (menu order then Log out, every route, Vietnamese switch, 404, backend unreachable + Retry, database down) · `features/auth/authProvider.test.ts` · `features/auth/pages/AuthFlow.test.tsx` (sign-in wall, login, register, log out, 401) · `features/vocabulary/pages/VocabularyPages.test.tsx` · `features/vocabulary/pages/VocabularyImages.test.tsx` · `features/vocabulary/imageFile.test.ts` · `features/dictionary/dictionaryLinks.test.ts` · `features/search/pages/SearchPage.test.tsx` · `features/review/state/reviewSessionReducer.test.ts` · `features/review/setupRules.test.ts` · `features/review/pages/ReviewFlow.test.tsx` · `features/home/pages/HomePage.test.tsx` · `features/settings/pages/SettingsPage.test.tsx`.

## What to test
| Area | Tests |
|---|---|
| `dictionaryLinks.ts` | ✅ Correct Oxford/Cambridge URLs; encoding of spaces, apostrophes, `&=#` and non-ASCII |
| Review session reducer | ✅ Every transition: navigation bounds, change answer, skip then revisit, submit lifecycle, reset, `submissionId` stable across retries |
| `httpClient` / `errorMessages` | Envelope parsing; network failure → `ApiError{kind:'network'}`; code → translation key mapping; unknown code fallback |
| Data provider | Refine params (pagination, sorters, filters/`q`) → query string; response → `{ data, total }` |
| i18n resources | `vi` has exactly the same keys and interpolation variables as `en`; no empty values |
| Theme | Every documented color pair meets its WCAG threshold |
| Auth | ✅ Auth provider methods and cache clearing; sign-in wall and `?to=` return; login/register validation and server errors; log out; a 401 signs out once; cookie sent on every request ([auth.md](../Features/auth.md#tests)) |
| Critical components | ✅ Review session (word hidden until results, progress, skip/revisit, leave guard), delete confirmation, `ErrorState` Retry, `BackendStatusGate` error screen |

Mock HTTP at the `httpClient` / `fetch` boundary (`vi.fn()`). Do not add mock-server libraries without a documented reason.

## Rules
- Test behavior through the UI (roles, labels, text from translations), not implementation details.
- Keep tests deterministic: inject IDs/time where needed; no real network.
- Update tests whenever the behavior they cover changes.

## Manual end-to-end checklist
Run before closing Phases 4, 7, 8, 9 and 10, and record the results in the phase summary. Setup: PostgreSQL running, Backend `npm run dev`, WebApp `npm run dev`.

**Phase 9 record (2026-12-02):** run against the production build (`vite preview`) and the built backend in headless Chrome:
- ✅ 1 Connectivity: Home, Vocabulary, Review, Search and Settings render real data; no console errors or warnings.
- ✅ 3 Backend stopped: the localized "not available" screen with Retry appears (recovery after restart not clicked in this run).
- ✅ 11 Responsive (375px, mobile emulation): no horizontal scroll on Home, Vocabulary, Review setup, Review session and Settings; the menu-button overlap found here was fixed (see [ui-theme.md](ui-theme.md#layout-and-navigation)).
- ✅ 7 (partly) Review: a session starts from setup; the English words are not in the page; Skip works. Submitting and double-click protection are covered by `ReviewFlow.test.tsx` and the backend integration tests, not by this browser run.
- Covered by automated tests rather than the browser: 10 Export/import (`backup.int.test.ts`, `journey.int.test.ts`, `SettingsPage.test.tsx`).
- Still to run by hand: 2, 4, 5, 6, 8, 9, 12, plus the interactive parts of 7 and 10.

**Phase 10 record (2026-12-07):** accounts are covered by unit, WebApp page and backend integration tests only. Not yet run in a real browser: 13 and 14 (and 1 on the sign-in wall).

1. **Connectivity:** open `http://localhost:5173`. Since Phase 10 a first visit lands on the sign-in page: register or sign in (see 13). Home loads without console errors; the Network tab shows `/api/v1/health` returning `200`.
2. **CRUD:** create a word with an image → it appears in the list and detail → edit it → delete it with confirmation → it is gone.
3. **Backend stopped:** stop the Backend (Ctrl+C) and reload or navigate. A localized error with **Retry** appears, and no data is shown from anywhere else. Start the Backend, click Retry, and the app recovers.
4. **Database stopped:** `docker compose stop`. `/health` returns 503 and the UI shows the error. `docker compose start` + Retry recovers it.
5. **Persistence after restart:** restart the Backend **and** the database. Words, images, statistics and settings are unchanged.
6. **No internet:** disconnect the network adapter. All core flows still work (CRUD, search, review, settings, import/export). Only the Oxford/Cambridge links fail to load in the new tab.
7. **Review:** run each mode. The English word stays hidden until submission. Skip, revisit, submit. Statistics update once. A double-click on Submit does not double-count.
8. **Images:** upload, replace and remove an image. `Backend/storage/images` holds exactly one file per word that has an image.
9. **Language:** switch to Vietnamese, reload, and it persists. Restart the backend and it still persists.
10. **Export/import:** export → delete all words → import → everything is restored (including images and statistics). Import the same file again: all records are reported as duplicates. A malformed file shows an error and changes nothing.
11. **Responsive:** check at phone width (≈ 375px): navigation drawer, forms, review session.
12. *(Optional HTTPS)*: with mkcert certificates configured, `https://localhost:5173` reaches `https://localhost:3000` with no mixed-content or CORS errors.

13. **Accounts:** the full two-account flow is in [auth.md](../Features/auth.md#manual-verification): register, sign in/out, private data per account, session expiry.
14. **Images with cookies:** a word's image loads in the list/detail/review (cross-origin `<img>` with the session cookie); in a signed-out tab the same image URL is refused.

**Future:** these checks can be automated with Playwright when the manual effort becomes a burden. It is not added now, to avoid the extra dependency and browser downloads.
