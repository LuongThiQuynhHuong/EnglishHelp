# State and Data

## Kinds of state
| Kind | Where | Example |
|---|---|---|
| Server state | TanStack Query (`@tanstack/react-query` v5) via feature hooks | words, statistics, settings, review options, current user |
| Review session | `ReviewSessionProvider` (`useReducer` over the copied `reviewSessionReducer`) in the `(app)` layout | questions, answers, current index, submit state, result |
| Screen state | `useState` in the screen or component | open dialogs, pending file, selected mode |
| Form state | `react-hook-form` + Zod (`zodFormResolver`) | vocabulary form, auth forms, group size |
| UI preference | AsyncStorage (one key) | last language, for the first frame only |

There is no global store (no Redux/Zustand): the backend is the source of truth, and the query cache is its local copy.

## Query client (`providers/QueryProvider.tsx`)
- One `QueryClient` per mounted app (tests get a fresh one per render).
- Retries: one automatic retry for **network** failures only (`shared/api/queryRetry.ts`); API errors are shown at once with Retry. Mutations never retry (a review submission must not be sent twice by the library; the server deduplicates by `submissionId` anyway).
- Refetch on return to the app: `focusManager` follows React Native's `AppState`, so stale queries refresh when the app comes back to the foreground.
- Keys live in `shared/api/queryKeys.ts`, general to specific, so `QUERY_KEYS.vocabulary.all` invalidates every list and detail.

## Invalidation
| After | Refreshed |
|---|---|
| Create / edit / delete a word, image change, review submission, backup import | `useInvalidateUserData()`: vocabulary lists and details, statistics overview, review options |
| Group size saved | review options (groups are recalculated) |
| Language or group size saved | the settings cache is replaced with the server's answer |
| Sign in, sign out, expired session | `clearUserData`: every query except `health` and the session query is removed, then the session query is set |

`clearUserData` keeps the session query on purpose: removing it would detach the `AuthProvider`'s observer from the cache, and the new user would never reach the screen (found by the sign-in journey test, 2026-12-09).

## Review session
- `ReviewSessionProvider` sits in the `(app)` layout, above the tabs, so setup, session and results share one state.
- The session screen guards leaving with `usePreventRemove` (Back button, swipe, header back) and a confirmation dialog. After "Leave", the guard is switched off first and the blocked action is dispatched in an effect: dispatching it while the guard is still on blocks it again.
- Each screen drops the state it owns when it is removed unfinished (`useResetOnLeave`): a session left without submitting, or results that were closed, so a later Quick Start never finds an old session.
- Quick Start passes its request as route params (`toStartParams` / `readStartParams`, validated with Zod).

## On-device storage
Only `STORAGE_KEYS.languageHint` (AsyncStorage). **Nothing else is stored on the phone by the app**: no vocabulary, statistics, settings, tokens or user data. The session cookie lives in the platform's cookie store, managed by the networking stack ([networking-and-auth.md](networking-and-auth.md)). The backup export file is written to the cache folder only to hand it to the share sheet; it is overwritten by the next export.

## Errors
- Query errors render `ErrorState` (localized message + Retry) in the screen.
- Mutation errors render a `FormError` in forms, a dialog for imports, or a snackbar for one-tap actions.
- A 401 on any request outside `/auth/*` calls the unauthorized handler: the cache is cleared and the route guard shows the sign-in screen.
- The backend being unreachable at start shows `BackendStatusGate`'s screen with the server address the app is using, so a wrong `EXPO_PUBLIC_API_BASE_URL` is visible.
