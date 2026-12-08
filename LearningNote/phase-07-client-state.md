# Phase 7 — Complex client state with a reducer

**Goal:** the review UI (setup, session, results), the Home dashboard with Quick Start, and the statistics endpoint behind it.

## What you learn
1. **`useReducer` as a state machine** (`idle → active → completed`) with named actions; illegal changes are simply ignored (e.g. editing while submitting).
2. **Selectors:** derived values (answered/skipped counts, submit payload) computed from state, not stored.
3. **Context scoped to a route:** the session provider lives under `/review/*`, so leaving review drops the session automatically.
4. **Server state vs. session state:** options and statistics come from TanStack Query; answers stay local until one submit.
5. **Double-submit protection on the client:** disabled button + a `useRef` guard (state updates are not instant).
6. **Blocking navigation** with React Router's `useBlocker`, which requires a *data router*.
7. **Passing intent through router state** (Quick Start), validated because history survives reloads.
8. **Query invalidation** after a mutation, using shared query keys.
9. **Accessibility details:** status shown by icon + text, not color; neutral image `alt` so it can't reveal the answer.

## Where to see it
| Knowledge | Code example | Look for |
|---|---|---|
| Reducer | [reviewSessionReducer.ts:52](../WebApp/src/features/review/state/reviewSessionReducer.ts#L52) | `default:` branch freezes edits while submitting |
| Immutable helper | [reviewSessionReducer.ts:131](../WebApp/src/features/review/state/reviewSessionReducer.ts#L131) | `withoutKey` instead of `delete` |
| Route-scoped provider | [ReviewSessionProvider.tsx:19](../WebApp/src/features/review/state/ReviewSessionProvider.tsx#L19) | `ReviewLayout` |
| Start a session | [useStartReview.ts:16](../WebApp/src/features/review/hooks/useStartReview.ts#L16) | New `submissionId` per session |
| Double-click guard | [useSubmitReview.ts:23](../WebApp/src/features/review/hooks/useSubmitReview.ts#L23) | `inFlight` ref |
| Leave confirmation | [useLeaveReviewGuard.ts:24](../WebApp/src/features/review/hooks/useLeaveReviewGuard.ts#L24) | `useBlocker` + `beforeunload` |
| Data router | [App.tsx:13](../WebApp/src/App.tsx#L13) | `createBrowserRouter` (needed by `useBlocker`) |
| Router state, validated | [startRequest.ts:27](../WebApp/src/features/review/startRequest.ts#L27), [HomePage.tsx:131](../WebApp/src/features/home/pages/HomePage.tsx#L131), [ReviewSessionPage.tsx:46](../WebApp/src/features/review/pages/ReviewSessionPage.tsx#L46) | Quick Start → session page starts it |
| UUID in non-secure contexts | [submissionId.ts:8](../WebApp/src/features/review/state/submissionId.ts#L8) | `getRandomValues` fallback |
| Client-side quantity rules | [setupRules.ts:31](../WebApp/src/features/review/setupRules.ts#L31) | Backend re-validates |
| Neutral alt text | [QuestionCard.tsx:40](../WebApp/src/features/review/components/QuestionCard.tsx#L40) | Why not "Picture for apple" |
| Statistics in one snapshot | [statistics.repository.ts:31](../Backend/src/modules/statistics/statistics.repository.ts#L31) | Counts and lists in one transaction |
| Simulating the Back button in a test | [ReviewFlow.test.tsx:361](../WebApp/src/features/review/pages/ReviewFlow.test.tsx#L361) | `router.navigate(-1)` |

## Problems we hit, and how we solved them
| Symptom | Cause | Fix | Lesson |
|---|---|---|---|
| The browser Back button could not be intercepted | `useBlocker` only works in a data router; the app used `<BrowserRouter>` | `createBrowserRouter` wrapping the same `<Routes>` | Some APIs need a specific setup; read the API's requirements |
| The "Leave this review?" dialog opened twice | The `blocker` object is new on every render, so the effect ran again while still blocked | A `confirming` ref ([useLeaveReviewGuard.ts:22](../WebApp/src/features/review/hooks/useLeaveReviewGuard.ts#L22)) | Effects that depend on unstable objects need a guard |
| Clicking "Leave" landed on `/review` instead of Home | Resetting the session while the blocked navigation was pending made the session page redirect first | Reset leftover sessions when the setup page mounts, once ([ReviewSetupPage.tsx:38](../WebApp/src/features/review/pages/ReviewSetupPage.tsx#L38)) | Two navigations in one tick race; let one owner decide |
| That reset also fired right after pressing "Start" | The effect reacted to the session becoming active | Check only the state *at mount* (a ref) | "On mount" and "on change" are different effects |
| A test file showed `Â·` instead of `·` | A PowerShell `Get-Content`/`Set-Content` round trip re-encoded UTF-8 as ANSI and added a BOM | Rewrote the file; edits now use UTF-8-aware tools | Know your tools' default encodings, especially on Windows |
| `getByRole('button', { name: 'Submit' })` found nothing | The icon's label is part of the accessible name ("send Submit") | Match `/Submit$/` ([ReviewFlow.test.tsx:108](../WebApp/src/features/review/pages/ReviewFlow.test.tsx#L108)) | Accessible names include icons |
| The score "33.3" was not found | antd `Statistic` renders "33" and ".3" in separate elements | Assert on the statistic's `textContent` ([ReviewFlow.test.tsx:278](../WebApp/src/features/review/pages/ReviewFlow.test.tsx#L278)) | Query what the user sees, not how it's split in the DOM |
| The results said 0% although "Apple" was right | The test's fake backend compared case-sensitively; the real one doesn't | Made the fake match the real rules | A fake must behave like the real thing, or tests lie |
| Vietnamese plural keys broke the "same keys" rule | Vietnamese has no plural forms, but `vi` is typed as `en` | `vi` repeats the `_other` text under `_one` | Make the type system and the language rules agree explicitly |

**Try it:**
- In the reducer, remove the `submitting` check in the `default:` branch. Which tests fail, and what bug would a user see?
- Start a review, then press the browser Back button. Now press F5 on the session page. Why do you get different prompts? (Hint: `useBlocker` vs. `beforeunload`.)
- Add a fourth Home tile, "Reviewed today". Which layer needs the new number first: the WebApp, the API, or the database?

---

← [Phase 6 — Business rules you can trust](phase-06-business-rules.md) · [Index](README.md) · [Phase 8 — Settings and a backup you can trust](phase-08-settings-and-backup.md) →
