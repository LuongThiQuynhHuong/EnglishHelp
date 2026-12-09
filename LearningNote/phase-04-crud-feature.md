# Phase 4 — A complete CRUD feature

**Goal:** vocabulary list, detail, create, edit, delete and search, end to end: REST API with validation, pagination and search, and the WebApp pages with forms and every loading/empty/error state.

## What you learn
1. **Layered backend:** routes → controller (HTTP only) → service (rules) → repository (database). Each layer can change without touching the others.
2. **Validation at the boundary:** Zod schemas trim and check input; every problem is reported at once with a stable shape.
3. **Pagination, sorting and search** with a deterministic order (`id` as the last tie-breaker).
4. **Escaping user input in SQL patterns** (`%` and `_` in `LIKE`).
5. **A custom Refine data provider:** Refine speaks "getList/create/update"; the provider translates that into our REST API, so the API design stays clean.
6. **One HTTP client and one error type:** `apiRequest` is the only `fetch` caller; every failure becomes an `ApiError`, which is translated in one place.
7. **Server state with TanStack Query:** caching, retry policy, invalidation.
8. **Every view handles loading, empty and error states,** and the backend being down is shown honestly with Retry.
9. **Testing pages through the real app:** only `fetch` is faked.

## Where to see it
| Knowledge | Code example | Look for |
|---|---|---|
| Controller wrapped with validation | [validation.ts:72](../Backend/src/shared/http/validation.ts#L72) | `withValidation(schemas, handler)` |
| Shared field rules | [vocabulary.schemas.ts:20](../Backend/src/modules/vocabulary/vocabulary.schemas.ts#L20) | Trim before length checks |
| Query parsing | [vocabulary.schemas.ts:59](../Backend/src/modules/vocabulary/vocabulary.schemas.ts#L59) | Blank search = no search |
| Page → skip/take | [pagination.ts:21](../Backend/src/shared/http/pagination.ts#L21) | 1-based pages |
| Search across three fields | [vocabulary.repository.ts:121](../Backend/src/modules/vocabulary/vocabulary.repository.ts#L121) | `ILIKE` via `contains` + `mode: 'insensitive'` |
| Escaping `%` and `_` | [escapeLikePattern.ts:8](../Backend/src/shared/db/escapeLikePattern.ts#L8) | Used at [vocabulary.repository.ts:123](../Backend/src/modules/vocabulary/vocabulary.repository.ts#L123) |
| DB row → API shape | [vocabulary.mapper.ts:25](../Backend/src/modules/vocabulary/vocabulary.mapper.ts#L25) | Dates as ISO, image key → URL |
| The only `fetch` caller | [httpClient.ts:39](../WebApp/src/shared/api/httpClient.ts#L39) | Network / API / invalid-response errors |
| Error code → translated text | [errorMessages.ts:11](../WebApp/src/shared/api/errorMessages.ts#L11) | Unknown code → generic message, never raw text |
| Refine ↔ REST | [dataProvider.ts:28](../WebApp/src/app/dataProvider.ts#L28) | `getList` → `?page&pageSize&sortBy&q` |
| Retry policy | [queryRetry.ts:12](../WebApp/src/app/queryRetry.ts#L12) | One retry, network failures only |
| Backend-down screen | [BackendStatusGate.tsx:18](../WebApp/src/app/BackendStatusGate.tsx#L18) | `/health` once, then Retry is the user's choice |
| Zod rule for antd forms | [zodRule.ts:12](../WebApp/src/shared/forms/zodRule.ts#L12) | Client and server share the same messages |
| Fake backend for page tests | [mockApi.ts:26](../WebApp/src/test/mockApi.ts#L26), [renderApp.tsx:28](../WebApp/src/test/renderApp.tsx#L28) | Only `fetch` is replaced |
| API contract as tests | [vocabulary.int.test.ts](../Backend/tests/integration/vocabulary.int.test.ts) | Pagination meta, search, 404, validation shape |

## Problems we hit, and how we solved them
| Symptom | Cause | Fix | Lesson |
|---|---|---|---|
| Searching `50%` also matched "50 apples" | Prisma `contains` does **not** escape `%` and `_` | `escapeLikePattern`, with a test | Never assume a library escapes user input; test the special characters |
| Typing in Search made the URL rewrite itself in a loop | React Router gives `setSearchParams` a new identity after each URL change, so the effect re-ran | A `lastWrittenTerm` ref guard ([SearchPage.tsx:42](../WebApp/src/features/search/pages/SearchPage.tsx#L42)) | Effects that write what they depend on need a guard |
| Error screens appeared only after several seconds | TanStack Query retries 3 times with backoff by default | Custom policy: one retry, network errors only | Know your library's defaults; they're tuned for other apps |
| A configuration mistake showed "Something went wrong" | The path lookup ran inside the error wrapper, so a programming error was dressed up as an API error | Resolve the path outside `toRefineErrors` | Don't let error translation hide programming errors |
| Integration test failed after adding `id` to error details | `toEqual` demanded the exact object | `toMatchObject` for the parts the test cares about | Assert on what matters; over-exact tests break on harmless additions |
| URL assertions failed randomly in page tests | Navigation is a React transition (asynchronous) | Assert URLs inside `waitFor` | UI updates are async; wait for them |

**Try it:**
- In DevTools, block the request to `/api/v1/vocabularies` (right-click → *Block request URL*) and reload the Vocabulary page. What does the user see?
- Search `50%` and then `a_b`. Read `escapeLikePattern.ts` and its test.
- Break something on purpose, e.g. remove `.trim()` from `word` in `vocabulary.schemas.ts`, and run `npm test` and `npm run test:integration`. Which tests catch it?

---

← [Phase 3 — Database and backend foundation](phase-03-database-and-backend.md) · [Index](README.md) · [Phase 5 — File uploads and external links](phase-05-uploads-and-links.md) →
