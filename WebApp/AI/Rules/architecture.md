# WebApp Architecture

## Responsibilities
The WebApp is a **thin client** for the Backend REST API. It renders data, collects input, gives validation feedback, and holds **transient** state only: UI state and the in-progress review session. PostgreSQL behind the API is the only data store. The WebApp never persists vocabulary, statistics or settings in the browser, and it never switches to another storage when the API is unavailable. Who is signed in is decided by the backend: the session is an HttpOnly cookie that scripts cannot read ([auth.md](../Features/auth.md), [state-and-data.md](state-and-data.md#session-and-browser-storage)).

## Layers
```text
pages/        route-level screens: compose components, call feature hooks, no fetch calls
components/   presentational + small interactive pieces; props in, events out
hooks/        feature hooks: wrap Refine hooks / TanStack Query / reducers, expose typed data + actions
api/          feature API services: typed functions over the shared httpClient (one per endpoint)
shared/api/   httpClient (fetch wrapper, envelope parsing, ApiError), error-code → i18n-key mapping, 401 notifier
app/          Refine wiring: dataProvider, i18nProvider, resources, routes (sign-in wall) + layout, BackendStatusGate, SettingsLanguageSync
```
Data flow: **UI → hooks/state → API services → REST API**. Components never call `fetch`, never build API URLs, and never contain business rules such as scoring or selection. Those live on the backend.

## Refine usage
- **Resources:** `vocabularies` is a full CRUD resource (list/create/edit/show) driven by a **custom data provider** (`app/dataProvider.ts`). The provider translates Refine's `getList/getOne/create/update/deleteOne` into our endpoints ([Backend api.md](../../../Backend/AI/Rules/api.md)) and maps pagination, sorting and `q` search. We do not use `@refinedev/simple-rest`, because its json-server conventions (`_start`, `x-total-count`) would leak into the API design.
- **Menu-only resources:** `home` (`/`), `review` (`/review`), `search` (`/search`) and `settings` (`/settings`) are registered with only a `list` route, so Refine's layout renders the navigation.
- **Non-CRUD calls** (review, statistics, settings, backup) go through feature `api/` services wrapped in feature hooks using Refine `useCustom` / `useCustomMutation`, or TanStack Query directly (bundled with Refine), for caching, loading and error states.
- **Auth provider:** `features/auth/authProvider.ts` (`createAuthProvider(queryClient)`) implements `login`, `register`, `logout`, `check`, `getIdentity` and a no-op `onError` over the cookie session. Refine uses it for `<Authenticated>` (route guard), `useLogin` / `useRegister` / `useLogout` / `useGetIdentity`, and adds a **Log out** item to the sider menu. Behavior: [auth.md](../Features/auth.md).
- **Not used now:** Refine's access-control and audit-log providers (there are no roles, and no audit log is required).

## Provider tree
```text
main.tsx      import '@/i18n/index.ts'   (synchronous i18next init, before React renders)
App.tsx       createBrowserRouter([{ path: '*', element: <AppShell/> }]) → <RouterProvider>   (data router: needed by useBlocker)
app/AppShell.tsx   creates the TanStack QueryClient (so the auth provider can clear it)
                <ConfigProvider theme={antdTheme} locale={ANTD_LOCALES[language]}>   tokens + antd locale
                  <AntdApp>                                                          message/notification/modal context
                    <Refine dataProvider authProvider routerProvider i18nProvider notificationProvider resources options>
                      <BackendStatusGate>   GET /health (public); full-page localized error + Retry until it answers
                        <UnauthorizedRedirect/>   the single handler for a 401 on a protected request
                        <AppRoutes/>
                          SignedOutArea   /login, /register (own page frame, no menu); already signed in → Home
                          SignedInArea    <Authenticated redirectOnFail=/login>
                                            <SettingsLanguageSync/>   GET /settings → the stored language wins
                                            <AppLayout/>   ThemedLayout: sider, drawer below lg; phone header; Suspense; all other routes
                      <UnsavedChangesNotifier/>
```
- `AppShell` holds everything except the router, so tests render it inside a memory data router (`createMemoryRouter`) at any path. Pages are still declared with `<Routes>` in `AppRoutes`; the data router exists for `useBlocker` (leave-review confirmation, including the Back button).
- `useRefineI18nProvider()` (`app/i18nProvider.ts`) is rebuilt on language change, so Refine's own texts re-render.
- `useAppResources()` (`app/resources.tsx`) defines the menu with translated `meta.label`s. Refine deep-compares the `resources` prop, so labels switch language immediately.
- **`options.disableTelemetry: true` is mandatory.** Refine telemetry calls an external service, and the app must work offline and send nothing anywhere.
- `options.reactQuery.clientConfig` hands Refine the `QueryClient` that `AppShell` created, with the retry policy from `app/queryRetry.ts` (one automatic retry for network failures only; API errors show immediately). Non-CRUD hooks (`useQuery`) share it. `AppShell` owns the client, not Refine, because signing in and out must clear its cache (`clearUserData` in `authProvider.ts`); one client per mounted app, so tests never share cached data.
- Page title: the shared `Page` component sets `document.title` (`common.documentTitle`) and keeps it in sync after language changes. Refine's `DocumentTitleHandler` is not used.

## Routes
| Path | Page | Feature doc |
|---|---|---|
| `/login` · `/register` | Sign in · Create account (signed-out only, outside the layout and the menu) | [auth](../Features/auth.md) |
| `/` | Home dashboard | [home](../Features/home.md) |
| `/vocabulary` · `/vocabulary/create` · `/vocabulary/:id` · `/vocabulary/:id/edit` | List · Create · Detail · Edit | [vocabulary](../Features/vocabulary.md) |
| `/review` → `/review/session` → `/review/results` | Setup → Session → Results (one `ReviewLayout` route holds the session provider) | [review](../Features/review.md) |
| `/search` | Search | [search](../Features/search.md) |
| `/settings` | Settings + account + import/export | [settings](../Features/settings.md), [import-export](../Features/import-export.md) |

Every route except `/login` and `/register` is behind the sign-in wall (`SignedInArea` in `AppRoutes.tsx`). Route constants: `ROUTES`, `AUTH_ROUTES` (`config/constants.ts`).

Main navigation order: **Home, Vocabulary, Review, Search, Settings**. Refine adds **Log out** after them in the menu because an auth provider exists; it is an action, not a page, and the order of the five pages is unchanged. Explain any significant navigation change to the user **before** implementing it.

## Folder structure
```text
WebApp/src/
├── main.tsx · App.tsx
├── app/            AppShell, AppRoutes (sign-in wall), AppLayout, lazyPage, resources, i18nProvider, dataProvider, BackendStatusGate, SettingsLanguageSync, queryRetry
├── config/         env.ts (Zod-validated import.meta.env), constants.ts (routes, limits, page size, debounce)
├── theme/          tokens.ts, antdTheme.ts, contrast.ts
├── i18n/           index.ts, resources.ts, languages.ts, locales/<lang>/<area>.json
├── shared/
│   ├── api/        ApiError, httpClient (apiRequest), errorMessages (code/issue → translated text), queryKeys (non-CRUD TanStack keys), unauthorized (401 notifier)
│   ├── components/ Page, EmptyState, ErrorState, ConfirmDelete, NewBadge, HighlightedText, VocabularyImage, NotFoundPage
│   ├── forms/      zodRule (Zod schema → antd Form rule)
│   ├── hooks/      useDebouncedValue
│   └── utils/      formatDate, highlight, isNewWord, saveFile
├── features/
│   ├── auth/        authProvider.ts, schemas.ts, api/authApi, pages/ (LoginPage, RegisterPage), components/ (AuthPageFrame, LanguageSwitch, UnauthorizedRedirect)
│   ├── home/        pages/HomePage, api/statisticsApi
│   ├── vocabulary/  pages/, components/ (form, image picker), hooks/, api/ (image upload), types.ts
│   ├── search/
│   ├── dictionary/  dictionaryLinks.ts (+ test), DictionaryLinkButtons.tsx
│   ├── review/      pages/, components/, hooks/, api/, state/ (reducer, context, provider), setupRules, startRequest
│   └── settings/    pages/SettingsPage, components/ (LanguageCard, ReviewSettingsCard, BackupCard, ImportResultModal, AccountCard), hooks/useSettings, api/ (settings, backup)
└── test/           setup.ts, mockApi.ts (fake backend), renderApp.tsx, fixtures.ts
```
A feature only creates the subfolders it needs. Imports from outside the current feature use the `@/` alias for `src/` (`@/shared/components/Page.tsx`).


## API availability and errors
- `BackendStatusGate` calls `/health` at startup (no automatic retries). While it waits, it shows "Connecting…". On failure it shows a full-page localized error (network vs. `DATABASE_UNAVAILABLE`), a start-the-backend hint, and **Retry**.
- Every data view handles loading, empty and error states. `ErrorState` shows the localized message and a Retry that refetches.
- `apiRequest` and `apiDownload` (`shared/api/httpClient.ts`, for file responses such as the backup export) are the only `fetch` callers. Both send `credentials: 'include'` so the browser attaches the session cookie to the cross-origin API; a 401 outside `/auth/` signs the user out ([state-and-data.md](state-and-data.md#session-and-browser-storage)). A `FormData` body is sent as multipart (the browser sets the boundary); anything else is sent as JSON. Every failure becomes an `ApiError`: `kind: 'network'` (no response), `'api'` (error envelope with `code`, `status`, `details`) or `'invalid-response'`. `shared/api/errorMessages.ts` turns it into text (see [i18n.md](i18n.md#backend-error-codes)).
- The data provider wraps failures in `DataProviderError` (a real `Error` implementing Refine's `HttpError`): translated `message`, `statusCode` (0 = unreachable), field `errors`, and the original `apiError`.

## Bundling and code splitting
- **Pages are lazy:** every route page is loaded with `lazyPage(() => import('…'), 'PageName')` (`app/lazyPage.ts`, `React.lazy` for named exports). The `Suspense` boundary sits inside `AppLayout`, so the menu stays visible while a page's chunk loads. The review layout (session provider), `NotFoundPage` and the login and register pages stay eager (a signed-out visitor needs them at once).
- **Vendor chunks** (`vite.config.ts` → `build.rolldownOptions.output.codeSplitting.groups`): `react` (react, react-dom, react-router, scheduler), `antd` (antd, @ant-design, rc-*, dayjs), `refine` (@refinedev, @tanstack), `vendor` (everything else). Libraries change rarely, so browsers keep them cached across app updates.
- Result (Phase 9): app entry ≈ 17 KB, pages 1–7 KB each; `antd` ≈ 1.06 MB (326 KB gzipped), `refine` ≈ 343 KB, `react` ≈ 313 KB, `vendor` ≈ 143 KB. `chunkSizeWarningLimit` is 1200 KB, so the warning only fires if a chunk grows beyond the expected Ant Design size.
- `main.tsx` imports `antd/dist/reset.css` (Ant Design's CSS reset: no body margin, `box-sizing: border-box`).

## Configuration
`src/config/env.ts` validates `import.meta.env` with Zod at startup: `VITE_API_BASE_URL` must be an http(s) URL (default `http://localhost:3000/api/v1`; a trailing slash is removed). The optional HTTPS dev-server cert paths `DEV_HTTPS_CERT_PATH` / `DEV_HTTPS_KEY_PATH` deliberately have **no** `VITE_` prefix: they are read only in `vite.config.ts` (Node side), and Vite never exposes non-`VITE_` variables to browser code. Both or neither must be set. See [Backend local-setup.md](../../../Backend/AI/Rules/local-setup.md#optional-https).

## Key decisions
| # | Decision | Why |
|---|---|---|
| W1 | Custom Refine data provider | Keeps the REST API clean and client-agnostic |
| W2 | Feature folders + shared layer | Discoverable; features stay independent |
| W3 | Review session in a route-scoped `useReducer` context, not global state | Transient by spec; survives Session ↔ Results navigation, is cleared when leaving review |
| W4 | No Redux/Zustand | Server state = Refine/TanStack Query; the only complex client state is the review reducer |
| W5 | Ant Design `Form` + Zod via a small rule adapter | One form system (Refine's antd `useForm`) with typed schemas; no second form library |
| W6 | Refine `authProvider` over a cookie session; `<Authenticated>` guards one `SignedInArea` route group (2026-12-07) | Uses Refine's own mechanism instead of a second auth layer; the HttpOnly cookie keeps the token away from scripts, so `check` asks `GET /auth/me` |
| W7 | `/login` and `/register` live outside `AppLayout` and the main navigation (2026-12-07) | A signed-out visitor sees no menu and no private data; the five-item navigation order is unchanged |
| W8 | `AppShell` creates the TanStack `QueryClient` and passes it to Refine (2026-12-07) | Sign-in and sign-out must clear every cached query, or the next account would briefly see the previous one's data |
| W9 | One central 401 handler (`UnauthorizedRedirect`), not per-hook `onError` (2026-12-07) | Most requests bypass Refine's data hooks, so only `httpClient` sees every 401 |
