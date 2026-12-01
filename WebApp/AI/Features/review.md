# Feature: Review (setup, session, results)

**Status:** `/review` route and page shell done (Phase 2, shows `ComingSoon`); flow planned for Phase 7 (engine in Backend Phase 6) · Rules and API: [Backend review](../../../Backend/AI/Features/review.md) · State: [state-and-data.md](../Rules/state-and-data.md#review-session-reducer)

## 1. Setup — `/review`
- Loads `GET /review/options`.
- Mode selector:
  - **By Group:** a list of groups ("Group 3 · 30 words · added 2026-10-01 → 2026-10-14").
  - **Random**, **Most Mistaken**, **Newest:** a quantity picker.
- Quantity: presets **10 / 20 / 30** plus a custom number input. Presets above the mode's eligible count are disabled. Custom input is validated `1 … eligible` with a translated message. The backend re-validates.
- Most Mistaken shows a hint that it includes mistaken words first, then **New** words.
- A mode with 0 eligible words is disabled with an explanation.
- Start → `POST /review/selections` → reducer `start(items, submissionId = crypto.randomUUID())` → navigate to `/review/session`.

## 2. Session — `/review/session`
Shows, per question:
- the Vietnamese meaning, English meaning, optional image and `NewBadge`;
- the answer input (autofocus; Enter = Next);
- the **progress indicator** ("Question 4 of 20" + a bar + answered/skipped counts);
- buttons: **Previous**, **Next**, **Skip**, **Submit**;
- a question navigator (numbered chips: answered, skipped or unanswered) to jump to any question, including skipped ones.

Rules:
- **The English word is never shown.** The selection response does not even contain it.
- Free navigation: change answers at any time. Skip clears that answer and moves on. Skipped questions can be revisited.
- Answers stay in reducer state; **nothing is sent until Submit**.
- Submit confirms when questions are unanswered ("3 questions unanswered — they will count as skipped").
- Submit disables itself while the request is in flight. On error, a localized message appears with **Retry**, which reuses the same `submissionId`, so it can never double-count.
- Leaving the session (menu or back) asks for confirmation. Reloading loses the session (transient by design).
- Direct access without an active session redirects to `/review`.

## 3. Results — `/review/results`
From the submission response:
- Total questions, correct, incorrect, skipped/unanswered, percentage (one decimal).
- **Incorrect answers** list: correct word, submitted answer, Vietnamese and English meaning. Each links to the word detail.
- A skipped list (same fields, with no submitted answer).
- Actions: **Review again** (same mode settings, new session) and **Back to review setup**. Words removed during the session are shown as a note.
- Correct/incorrect use icon + text, not color alone.

## Tests
Reducer transitions (see [testing.md](../Rules/testing.md)); session hides the word; Skip then revisit; submit disabled while submitting; Retry keeps the `submissionId`; results render counts and the incorrect list; presets disabled above the eligible count.
