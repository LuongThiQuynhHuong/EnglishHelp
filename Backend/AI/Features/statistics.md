# Feature: Statistics (Home dashboard)

**Status:** ✅ Implemented (Phase 7) · UI: [WebApp home](../../../WebApp/AI/Features/home.md)

## Requirements
**Per user (2026-12-07):** the numbers and lists cover only the signed-in account's words ([auth.md](auth.md)); the repository takes `userId` first and every count and list filters by it. A new account sees zeros and empty lists.

The Home dashboard shows total vocabulary, reviewed and unreviewed words, the most mistaken words, recently added words, and a Quick Start Review. Keep it simple.

## Endpoint
### `GET /statistics/overview`
```jsonc
{ "data": {
  "totalWords": 120,
  "reviewedWords": 85,          // reviewCount > 0
  "unreviewedWords": 35,        // reviewCount = 0 ("New")
  "mostMistaken": [ { "id": "…", "word": "…", "incorrectCount": 5, "lastReviewedAt": "ISO" } ],
  "recentlyAdded": [ { "id": "…", "word": "…", "createdAt": "ISO" } ]
} }
```
- `mostMistaken`: only words with `incorrectCount > 0`, in tier-1 order from [review.md](review.md#selection-modes-modulesreviewselectionts-pure). This list does **not** include New words; it is a "trouble words" list.
- `recentlyAdded`: `createdAt DESC, id DESC`.
- List length: `DASHBOARD_LIST_LIMIT = 5` (`config/constants.ts`).
- Quick Start Review is a client action and needs no extra endpoint. It uses [`/review/selections`](review.md).

- One read-only transaction (two counts, two lists), so the numbers and lists come from the same snapshot. `unreviewedWords` is derived as `totalWords − reviewedWords`.
- The `mostMistaken` order is expressed in the Prisma query (it needs only the top 5 with their words), so it repeats tier 1 of `review/selection.ts` in SQL. `statistics.int.test.ts` checks it, including the tie-breakers. If the tier-1 rule changes, change both.

## Code map
`modules/statistics/`: `statistics.repository.ts` · `statistics.service.ts` · `statistics.routes.ts` (small enough to have no separate controller, like `/health`).

## Tests
- Unit: `statistics.service.test.ts` (derived unreviewed count, list limit).
- Integration: `isolation.int.test.ts` checks that another account's words never change the counts. `statistics.int.test.ts`: empty database → zeros and empty arrays; counts with reviewed and New words; most-mistaken order, tie-breaking and limit (New and mastered words excluded); recently added order and limit.
