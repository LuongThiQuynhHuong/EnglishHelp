# MobileApp Architecture

## Responsibilities
The MobileApp is a **thin client** for the Backend REST API, like the WebApp. It renders data, collects input, gives validation feedback, and holds **transient** state only: UI state and the in-progress review session. PostgreSQL behind the API is the only data store. The app never stores vocabulary, statistics or settings on the phone, and it never switches to another storage when the API is unavailable: it shows a localized error with Retry. Who is signed in is decided by the backend, through an HttpOnly cookie kept by the phone's native networking stack ([networking-and-auth.md](networking-and-auth.md)).

Stack: Expo SDK 58 (React Native 0.88, React 19.3) + Expo Router, TypeScript strict. Android is built and tested on this Windows machine; the code is platform-neutral, but **iOS has not been built or run** (it needs macOS).

## Layers
```text
src/app/                 Expo Router routes ONLY: layouts + one-line re-exports of feature screens
src/features/<feature>/  screens/ components/ hooks/ api/ state/ + types.ts, schemas, pure rules
src/shared/api/          httpClient (fetch + cookie), ApiError, errorMessages, queryKeys, queryRetry, 401 notifier
src/shared/components/   building blocks used by two or more features (Screen, ErrorState, ConfirmDialog, …)
src/shared/{hooks,forms,utils}/   useDebouncedValue, useInvalidateUserData, zodFormResolver, shareTextFile, …
src/providers/           app-wide providers (theme, query client, snackbar, backend gate, auth, language sync)
src/config/              env (zod-validated), constants, routes, storage keys
src/theme/               tokens, Paper theme, contrast helper
src/i18n/                i18next setup, locales/{en,vi}
src/test/                Jest setup, fake API, fixtures, full-app journeys
```
Data flow: **screen → feature hook (TanStack Query) → feature api → httpClient → REST API**. Screens never call `fetch`, never build URLs, and never contain business rules (selection, scoring, duplicate detection: those live on the backend). Pure client rules (the review session reducer, form schemas, image checks) are plain functions with unit tests.

The WebApp and MobileApp are independent projects ([AGENTS.md](../../../AGENTS.md#repository-layout)). Shared logic is **copied**, not imported (review reducer, schemas, error mapping, highlight, dictionary links, locale files); the WebApp's Refine layer has no mobile counterpart.

## Provider tree
```text
src/app/_layout.tsx    import '@/i18n' (synchronous init) · splash screen kept until restoreLanguageHint() resolves
  AppProviders
    SafeAreaProvider
      PaperProvider (paperTheme)
        QueryProvider            one QueryClient per mounted app; retry policy from shared/api/queryRetry.ts
          SnackbarProvider       app-wide snackbar; survives navigation
            BackendStatusGate    GET /health until it answers; localized error + server address + Retry
              AuthProvider       GET /auth/me → status; sign-in/out; 401 handler
                RootNavigator    Stack.Protected: (app) when signedIn, (auth) when signedOut
                  (app)/_layout  ReviewSessionProvider + SettingsLanguageSync + Stack
```

## Routes (`src/app/`)
| Route file | Path | Screen | Feature doc |
|---|---|---|---|
| `(auth)/login.tsx` · `(auth)/register.tsx` | `/login` · `/register` | Sign in · Create account | [auth](../Features/auth.md) |
| `(app)/(tabs)/index.tsx` | `/` | Home dashboard | [home](../Features/home.md) |
| `(app)/(tabs)/vocabulary.tsx` | `/vocabulary` | Vocabulary list | [vocabulary](../Features/vocabulary.md) |
| `(app)/(tabs)/review.tsx` | `/review` | Review setup | [review](../Features/review.md) |
| `(app)/(tabs)/search.tsx` | `/search` | Search | [search](../Features/search.md) |
| `(app)/(tabs)/settings.tsx` | `/settings` | Settings, backup, account | [settings](../Features/settings.md), [import-export](../Features/import-export.md) |
| `(app)/vocabulary/create.tsx` · `[id]/index.tsx` · `[id]/edit.tsx` | `/vocabulary/create` · `/vocabulary/:id` · `/vocabulary/:id/edit` | Create · Detail · Edit (pushed over the tabs) | [vocabulary](../Features/vocabulary.md) |
| `(app)/review-session.tsx` · `(app)/review-results.tsx` | `/review-session` · `/review-results` | Session · Results (pushed over the tabs) | [review](../Features/review.md) |

- Paths are constants in `config/routes.ts` (`ROUTES`, `VOCABULARY_ROUTES`); typed routes (`experiments.typedRoutes`) make a wrong path a compile error.
- Tab order is the WebApp menu's: **Home, Vocabulary, Review, Search, Settings**. Log out is on the Settings screen (a phone has no sider menu). Explain any significant navigation change to the user before implementing it.
- Route guard: `Stack.Protected` in the root layout. Signing in, signing out and an expired session (401) switch groups with no manual navigation; `unstable_settings.anchor` makes each group open on its first screen (`login`, `(tabs)`).
- Route files contain no logic: `export { HomeScreen as default } from '@/features/home/screens/HomeScreen';`. Layouts set navigator options (titles from `t()`).

## Native configuration
`app.config.ts` is the only place native behavior is configured (config plugins); `android/` and `ios/` are generated by `expo prebuild` / `expo run:android` and git-ignored. Plugins: `expo-router`, `expo-asset`, `expo-localization`, `expo-sharing`, `expo-build-properties` (cleartext HTTP, see [networking-and-auth.md](networking-and-auth.md#plain-http-in-development)).
