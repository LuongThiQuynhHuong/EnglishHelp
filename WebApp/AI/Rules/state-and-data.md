# State and Data Fetching

## Kinds of state
| Kind | Where it lives | Examples |
|---|---|---|
| **Server state** | Backend, cached by Refine/TanStack Query; belongs to the signed-in account | Vocabulary lists and details, statistics, settings, review options |
| **Session** | HttpOnly cookie, kept by the browser; scripts cannot read it | Who is signed in (`GET /auth/me`) |
| **Review session state** | `ReviewSessionProvider` (`useReducer`), scoped to `/review/*` routes | Selected items, current index, answers, `submissionId`, submit status, result |
| **UI state** | Component `useState` | Modal open, form drafts, search input |
| **Startup hint** | `localStorage` key `englishHelper.languageHint` | Last language, used only before `/settings` loads |

**Never** store vocabulary, statistics or settings in browser storage. There is no offline mode or fallback store (out of scope per spec).

## Session and browser storage
- The session token is an HttpOnly cookie set by the backend. The WebApp never sees it, so it cannot be put in `localStorage` or any JS-accessible storage by mistake. `localStorage` still holds only `englishHelper.languageHint`; no user, vocabulary or settings data is stored in the browser.
- Every request (JSON, multipart, downloads) is sent with `credentials: 'include'` (`shared/api/httpClient.ts`), because the WebApp and the API are different origins. Image requests (`<img>`) send the cookie by default; see [auth.md](../Features/auth.md#manual-verification).
- Whether someone is signed in is asked, not remembered: Refine's `check()` and `getIdentity()` call `GET /auth/me`.
- **Cache on sign-in and sign-out:** `clearUserData(queryClient)` (`features/auth/authProvider.ts`) removes every query except the health check (`QUERY_KEYS.health`), after sign-in, registration and log out (also when the logout request fails). The next account therefore never sees the previous account's cached data. The health check is kept because it is not account data, and dropping it would flash the "connecting" screen.
- **401 handling:** a 401 from any path outside `/auth/` calls `notifyUnauthorized()` (`shared/api/unauthorized.ts`). The single handler, `UnauthorizedRedirect`, runs Refine's logout, which clears the cache and shows the login page. Several simultaneous 401s start one sign-out. `/auth/*` answers 401 as a normal result (wrong password, no session yet) and never triggers it. A review session in progress is not special-cased: the leave-confirmation dialog (`useLeaveReviewGuard`) appears before the redirect.

## Server state rules
- CRUD views use Refine hooks (`useTable`, `useForm`, `useShow`, `useDelete`) through the custom data provider.
- Non-CRUD data uses feature hooks over `api/` services (`useCustom`, `useCustomMutation`, or TanStack Query `useQuery` / `useMutation`).
- After a mutation, invalidate the affected queries (vocabulary list/detail, statistics overview, review options) rather than patching caches by hand.
- Retry policy (`app/queryRetry.ts`, configured on Refine's query client): queries retry **once, and only on network failures**. API errors (404, 422, 500, 503) are shown immediately with `ErrorState` and a manual Retry. TanStack's default of 3 retries with backoff would leave users on a spinner for seconds. Mutations never retry automatically; review submission may be retried by the user with the same `submissionId`.
- The health check (`BackendStatusGate`) uses `retry: false`, `staleTime: Infinity`: it runs once, and Retry is the user's decision.
- URL state: the vocabulary table (page, sort) syncs to the URL via Refine `syncWithLocation`. The search term syncs via `?q=` (see [search.md](../Features/search.md)).

## Review session reducer
The session is the most complex client state, so it lives in one reducer with explicit, unit-tested transitions.

`features/review/state/reviewSessionReducer.ts`:
```ts
type ReviewSessionState =
  | { status: 'idle' }
  | { status: 'active'; request: SelectionRequest; submissionId: string; items: ReviewQuestion[];
      currentIndex: number; answers: Record<string, string>; skipped: Record<string, true>;
      submit: { state: 'idle' } | { state: 'submitting' } | { state: 'failed'; error: unknown } }
  | { status: 'completed'; request: SelectionRequest; result: ReviewResult };

type ReviewSessionAction =
  | { type: 'start'; request: SelectionRequest; items: ReviewQuestion[]; submissionId: string }
  | { type: 'answer'; vocabularyId: string; value: string }
  | { type: 'goTo'; index: number } | { type: 'next' } | { type: 'previous' }
  | { type: 'skip' }                       // clears the current answer and moves on; the item can be revisited
  | { type: 'submitStarted' } | { type: 'submitFailed'; error: ApiError }
  | { type: 'submitSucceeded'; result: ReviewResult }
  | { type: 'reset' };
```
- Answers stay in this state until the final submit. Free navigation and changing answers are allowed; skipped questions can be revisited. Typing a non-blank answer clears the skipped mark.
- While `submitting`, every editing action is ignored, so the answers sent are exactly the answers shown. A failure keeps the session editable.
- `request` is kept so **Review again** can ask for an equivalent new session.
- Selectors: `getQuestionStatus` (answered / skipped / unanswered), `countQuestionStatuses`, `toSubmittedAnswers` (blank → `null`).
- `submissionId` is created once at `start` (`crypto.randomUUID()`) and reused for every retry of the same session, which makes the backend idempotent per account ([review](../../../Backend/AI/Features/review.md#idempotent-submission)).
- The submit button is disabled while `submitting`, so one click sends one request.
- Leaving `/review/*` unmounts the provider and drops the state; arriving at the setup page also resets a leftover session; starting a new session replaces it. A page reload loses an in-progress session; this is accepted because the session is transient by spec. Navigating away from an active session asks for confirmation (`useLeaveReviewGuard`).

## Non-CRUD query keys
`shared/api/queryKeys.ts` names the TanStack keys (`health`, `reviewOptions`, `statisticsOverview`, `settings`) so one feature can invalidate another's data. A review submission invalidates both, plus the vocabulary list/detail via Refine `useInvalidate`. An import invalidates the same set; a new group size invalidates the review options; a saved setting replaces the cached `settings` directly (`setQueryData`).
