# Feature: Review (setup, session, results)

**Status:** ✅ Implemented (Phase 7; engine in Backend Phase 6) · Rules and API: [Backend review](../../../Backend/AI/Features/review.md) · State: [state-and-data.md](../Rules/state-and-data.md#review-session-reducer)

## 1. Setup — `/review`
- Loads `GET /review/options`.
- Mode selector:
  - **By Group:** a group dropdown ("Group 3 · 30 words · added 1 Oct 2026 – 14 Oct 2026"). A dropdown, not a list, because a large vocabulary has dozens of groups.
  - **Random**, **Most Mistaken**, **Newest:** a quantity picker.
- Quantity: presets **10 / 20 / 30** plus a custom number input. Presets above the mode's eligible count are disabled. Custom input is validated `1 … eligible` with a translated message. The backend re-validates.
- Most Mistaken shows a hint that it includes mistaken words first, then **New** words.
- A mode with 0 eligible words is disabled with an explanation.
- Start → `POST /review/selections` (words and the statistics they affect belong to the signed-in account) → reducer `start(request, items, submissionId)` → navigate to `/review/session`. A rejected selection (422) shows the translated reason and reloads the options, since the counts changed.
- Opening the setup page clears any session left behind (abandoned through the leave dialog, or already finished), so `/review/session` cannot show it again. This runs once, at mount.
- `submissionId` comes from `state/submissionId.ts`: `crypto.randomUUID()`, with a `getRandomValues` fallback for plain-http LAN access, where browsers omit `randomUUID`.

## 2. Session — `/review/session`
Shows, per question:
- the Vietnamese meaning, English meaning, optional image and `NewBadge`;
- the answer input (autofocus, refocused on every question; Enter = Next; no autocomplete, autocorrect or spellcheck, which could suggest the answer);
- the **progress indicator** ("Question 4 of 20" + a bar + answered/skipped counts);
- buttons: **Previous**, **Next**, **Skip**, **Submit**;
- a question navigator (numbered chips: answered, skipped or unanswered) to jump to any question, including skipped ones.

Rules:
- **The English word is never shown.** The selection response does not even contain it.
- Free navigation: change answers at any time. Skip clears that answer and moves on. Skipped questions can be revisited.
- Answers stay in reducer state; **nothing is sent until Submit**.
- Submit confirms when questions are unanswered ("3 questions unanswered — they will count as skipped").
- Submit disables itself while the request is in flight, and a ref in `useSubmitReview` drops a second click that lands before React re-renders. On error, a localized message appears with **Retry**, which reuses the same `submissionId`, so it can never double-count. The backend scopes that idempotency key to the signed-in account ([Backend review](../../../Backend/AI/Features/review.md#idempotent-submission)).
- Leaving the session (menu, links or the browser **Back** button) asks for confirmation (`hooks/useLeaveReviewGuard.ts`, React Router `useBlocker`; this is why `App.tsx` uses a data router). A sign-out forced by a 401 during the session goes through the same dialog ([auth.md](auth.md#session-handling)). Reload/close triggers the browser's own `beforeunload` prompt. Reloading loses the session (transient by design).
- The question shows the **word class** as a clue (tag, only when the word has one). The **IPA is never shown** in a question: it spells out the English word. `ReviewQuestion` has `wordClass` and no `ipa`.
- The image has a neutral `alt` ("Picture for this word"): naming the word would give the answer away.
- Direct access without an active session redirects to `/review`.
- **Quick Start** (Home) navigates here with the selection request in router state (`startRequest.ts`, validated with Zod); this page starts it, then replaces the history entry so a reload does not start another session.

## 3. Results — `/review/results`
From the submission response:
- Total questions, correct, incorrect, skipped/unanswered, percentage (one decimal).
- **Incorrect answers** list: correct word with its word class tag, IPA (the word is revealed now), submitted answer, Vietnamese and English meaning. Each links to the word detail.
- A skipped list (same fields, with no submitted answer).
- Actions: **Review again** (same selection request, new selection and new `submissionId`) and **Back to review setup**. Words removed during the session are shown as a note.
- After a successful submit, the statistics overview, review options and vocabulary queries are invalidated.
- Correct/incorrect use icon + text, not color alone.

## Code map
`features/review/`: `types.ts` · `api/reviewApi.ts` · `state/` (`reviewSessionReducer.ts`, `ReviewSessionContext.ts`, `ReviewSessionProvider.tsx` incl. the `/review` layout route, `submissionId.ts`) · `hooks/` (`useStartReview`, `useSubmitReview`, `useLeaveReviewGuard`) · `components/` (`ModePicker`, `QuantityPicker`, `SessionProgress`, `QuestionCard`, `QuestionNavigator`) · `pages/` (Setup, Session, Results) · `setupRules.ts` · `startRequest.ts`.

## Tests
- `state/reviewSessionReducer.test.ts`: every transition (bounds, change answer, skip then revisit, frozen while submitting, failure keeps the `submissionId`, completion keeps the request) and the selectors.
- `setupRules.test.ts`: availability, quantity limits and defaults, router-state validation, `submissionId` format and fallback.
- `pages/ReviewFlow.test.tsx` (full app, fake backend): modes, counts and disabled presets; start (quantity and group); 422 message; empty state; redirect without a session; the word is never shown, the word class clue is shown and the IPA is not; answer → Skip → revisit → confirm → results (payload, incorrect and skipped lists with word class and IPA, score, link to the word); one request for a double click; failed submit + Retry with the same `submissionId`; leave guard via menu (Stay / Leave) and via Back; an abandoned session is not shown again; Review again.
