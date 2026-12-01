# Feature: Home Dashboard

**Status:** Route and page shell done (Phase 2, shows `ComingSoon`); content planned for Phase 7 · API: [Backend statistics](../../../Backend/AI/Features/statistics.md)

## Requirements
Keep it simple. Show:
| Block | Content | Interaction |
|---|---|---|
| Totals | Total words · Reviewed · Unreviewed (New) | — |
| Most mistaken | Up to 5 words with the highest `incorrectCount` | Click → word detail |
| Recently added | Up to 5 newest words | Click → word detail |
| Quick Start Review | One primary button | Starts a session immediately (below) |

## Quick Start Review
- Mode `random`, quantity = `min(QUICK_START_QUANTITY (10), eligible.random)` (`config/constants.ts`). It skips the setup page and goes straight to `/review/session`.
- Disabled with an explanatory hint when the vocabulary is empty.

## States
Loading skeletons · `EmptyState` when there are no words (call-to-action: "Add your first word" → `/vocabulary/create`) · `ErrorState` with Retry.

## Tests
Renders the totals and lists from mocked data; empty state; Quick Start disabled with no words.
