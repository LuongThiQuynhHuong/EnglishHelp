# Feature: Home Dashboard

**Status:** ✅ Done (Phase 13, 2026-12-08). Same content as the [WebApp Home](../../../WebApp/AI/Features/home.md); API: `GET /statistics/overview` ([Backend statistics.md](../../../Backend/AI/Features/statistics.md)).

## Screen (`features/home/screens/HomeScreen.tsx`, tab `/`)
- Three `StatTile`s: total, reviewed, not reviewed yet.
- **Quick Start Review** card: a random review of `min(QUICK_START_QUANTITY, totalWords)` words. It pushes `/review-session` with the request in route params (`toStartParams`); the session screen starts it. Disabled with a hint when there are no words.
- Two short lists: most mistaken words, recently added words; a row opens the word.
- No words yet: `EmptyState` with "Add your first word".
- Pull to refresh; the data also refreshes when the app returns to the foreground and after any change to words or a review submission.

## Tests
Covered by the journeys: the empty Home after sign-in (`auth.test.tsx`), Quick Start → session with `mode: 'random'` and the capped quantity (`review.test.tsx`).
