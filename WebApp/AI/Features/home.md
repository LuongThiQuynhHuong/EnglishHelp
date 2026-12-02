# Feature: Home Dashboard

**Status:** ✅ Implemented (Phase 7) · API: [Backend statistics](../../../Backend/AI/Features/statistics.md)

## Requirements
Keep it simple. Show:
| Block | Content | Interaction |
|---|---|---|
| Totals | Total words · Reviewed · Unreviewed (New) | — |
| Most mistaken | Up to 5 words with the highest `incorrectCount` | Click → word detail |
| Recently added | Up to 5 newest words | Click → word detail |
| Quick Start Review | One primary button | Starts a session immediately (below) |

## Quick Start Review
- Mode `random`, quantity = `min(QUICK_START_QUANTITY (10), totalWords)` (`config/constants.ts`; every word is eligible for random). It skips the setup page: Home navigates to `/review/session` with the request in router state, and the session page starts it ([review.md](review.md#2-session--reviewsession)). Home therefore never touches the review session provider.
- Disabled with an explanatory hint when the vocabulary is empty.

## States
Loading skeletons · `EmptyState` when there are no words (call-to-action: "Add your first word" → `/vocabulary/create`), with Quick Start still visible but disabled · `ErrorState` with Retry.

Data: `features/home/api/statisticsApi.ts` via TanStack `useQuery` (`QUERY_KEYS.statisticsOverview`, refreshed after every review submission).

## Tests
`pages/HomePage.test.tsx`: totals, lists and links from mocked data; Quick Start sends `{ mode: 'random', quantity: min(10, total) }` and opens the session; empty state with Quick Start disabled; error + Retry.
