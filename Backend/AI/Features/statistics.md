# Feature: Statistics (Home dashboard)

**Status:** Planned (Phase 7) · UI: [WebApp home](../../../WebApp/AI/Features/home.md)

## Requirements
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

## Tests
Integration: counts with a mix of reviewed and new words; list ordering and limit; empty database returns zeros and empty arrays.
