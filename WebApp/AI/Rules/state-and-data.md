# State and Data Fetching

## Kinds of state
| Kind | Where it lives | Examples |
|---|---|---|
| **Server state** | Backend, cached by Refine/TanStack Query | Vocabulary lists and details, statistics, settings, review options |
| **Review session state** | `ReviewSessionProvider` (`useReducer`), scoped to `/review/*` routes | Selected items, current index, answers, `submissionId`, submit status, result |
| **UI state** | Component `useState` | Modal open, form drafts, search input |
| **Startup hint** | `localStorage` key `englishHelper.languageHint` | Last language, used only before `/settings` loads |

**Never** store vocabulary, statistics or settings in browser storage. There is no offline mode or fallback store (out of scope per spec).

## Server state rules
- CRUD views use Refine hooks (`useTable`, `useForm`, `useShow`, `useDelete`) through the custom data provider.
- Non-CRUD data uses feature hooks over `api/` services (`useCustom`, `useCustomMutation`, or TanStack Query `useQuery` / `useMutation`).
- After a mutation, invalidate the affected queries (vocabulary list/detail, statistics overview, review options) rather than patching caches by hand.
- Retry policy (`app/queryRetry.ts`, configured on Refine's query client): queries retry **once, and only on network failures**. API errors (404, 422, 500, 503) are shown immediately with `ErrorState` and a manual Retry. TanStack's default of 3 retries with backoff would leave users on a spinner for seconds. Mutations never retry automatically; review submission may be retried by the user with the same `submissionId`.
- The health check (`BackendStatusGate`) uses `retry: false`, `staleTime: Infinity`: it runs once, and Retry is the user's decision.
- URL state: the vocabulary table (page, sort) syncs to the URL via Refine `syncWithLocation`. The search term syncs via `?q=` (see [search.md](../Features/search.md)).

## Review session reducer
The session is the most complex client state, so it lives in one reducer with explicit, unit-tested transitions.

```ts
type ReviewSessionState =
  | { status: 'idle' }
  | { status: 'active'; submissionId: string; items: ReviewItem[]; currentIndex: number;
      answers: Record<string, string>; submit: 'idle' | 'submitting' | { error: ApiError } }
  | { status: 'completed'; result: ReviewResult };

type ReviewSessionAction =
  | { type: 'start'; items: ReviewItem[]; submissionId: string }
  | { type: 'answer'; vocabularyId: string; value: string }
  | { type: 'goTo'; index: number } | { type: 'next' } | { type: 'previous' }
  | { type: 'skip' }                       // clears the current answer and moves on; the item can be revisited
  | { type: 'submitStarted' } | { type: 'submitFailed'; error: ApiError }
  | { type: 'submitSucceeded'; result: ReviewResult }
  | { type: 'reset' };
```
- Answers stay in this state until the final submit. Free navigation and changing answers are allowed; skipped questions can be revisited.
- `submissionId` is created once at `start` (`crypto.randomUUID()`) and reused for every retry of the same session, which makes the backend idempotent ([review](../../../Backend/AI/Features/review.md#idempotent-submission)).
- The submit button is disabled while `submitting`, so one click sends one request.
- Leaving `/review/*` (or starting a new session) resets the state. A page reload loses an in-progress session; this is accepted because the session is transient by spec. Navigating away from an active session asks for confirmation.
