# Feature: Review (setup, session, results)

**Status:** ✅ Done (Phase 15, 2026-12-08). Rules match the [WebApp review](../../../WebApp/AI/Features/review.md); selection and scoring are the backend's ([Backend review.md](../../../Backend/AI/Features/review.md)).

## 1. Setup — tab `/review` (`ReviewSetupScreen`)
Mode (By group / Random / Most mistaken / Newest, with available counts), then a group (radio list) or a quantity (presets 10/20/30 or a custom whole number up to `REVIEW_MAX_QUESTIONS`, capped by the available count). **Start review** creates the selection (`POST /review/selections`) and pushes `/review-session`. A rejected selection reloads the counts. No words: `EmptyState`.

## 2. Session — `/review-session` (`ReviewSessionScreen`)
- Question card: Vietnamese and English meanings, word class, image, New badge. The word itself is never sent before submission.
- Answer box (autofocus on each question, no autocorrect or capitalization), Previous / Skip / Next, a question navigator (answered / skipped / not answered), progress.
- **Submit** asks for confirmation when questions are unanswered ("Keep reviewing" / "Submit"). Submitting sends `submissionId` (from `expo-crypto`), so a retry after a network failure cannot count twice.
- **Leaving** (Back button, swipe, header back) asks first ("Stay" / "Leave"), via `usePreventRemove`. Leaving drops the session.
- Quick Start from Home arrives with route params and starts the selection here.

## 3. Results — `/review-results` (`ReviewResultsScreen`)
Score (percentage, one decimal), totals, incorrect answers with the person's answer, skipped questions, the deleted-during-review notice, "Review again" (same request) and "Back to review setup".

## State
`ReviewSessionProvider` in the `(app)` layout; see [state-and-data.md](../Rules/state-and-data.md#review-session).

## Decisions
| Date | Decision |
|---|---|
| 2026-12-09 | After "Leave", the guard is switched off before the blocked action is re-sent (re-sending it with the guard on reopened the dialog forever; found by the journey test). |

## Tests
`review.test.tsx`: setup → answer → skip → confirm → results with the submitted answers; leave and stay in a running session; Quick Start from Home. Unit: `reviewSessionReducer.test.ts`, `setupRules.test.ts`, `startRequest.test.ts`.
