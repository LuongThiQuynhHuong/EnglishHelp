# Feature: Settings

**Status:** ✅ Implemented (Phase 8) · UI: [WebApp settings](../../../WebApp/AI/Features/settings.md)

## Requirements
Persist the UI language and the review group size through the backend, **per user** ([auth.md](auth.md)).

## Model
One `AppSettings` row per user (`user_id` unique, autoincrement `id`). The row is created lazily with the defaults (`language 'en'`, `reviewGroupSize 30`) on the user's first `GET` or `PATCH`; a CHECK constraint keeps the group size in range ([database.md](../Rules/database.md#integrity-constraints-hand-written-in-the-init-migration)). The row that existed before accounts is adopted by the first account that registers ([auth.md](auth.md#legacy-data-adoption)).

| Field | Type | Default | Validation |
|---|---|---|---|
| `language` | `'en' \| 'vi'` | `'en'` | Must be one of `SUPPORTED_LANGUAGES` (`config/constants.ts`); adding a language = add it there + WebApp locale files |
| `reviewGroupSize` | integer | `30` | `5 ≤ n ≤ 200` (`REVIEW_GROUP_SIZE_MIN/MAX`) |
| `updatedAt` | ISO string | — | read-only |

## Endpoints
- `GET /settings` → `200 { data: { language, reviewGroupSize, updatedAt } }`
- `PATCH /settings` with any subset of `{ language, reviewGroupSize }` (at least one) → `200 { data: … }` · `400 VALIDATION_FAILED`

Changing `reviewGroupSize` immediately changes how [groups](review.md) are computed. Nothing is stored per group, so nothing needs migrating.

- The response falls back to `language: 'en'` if the stored value is no longer in `SUPPORTED_LANGUAGES`, so a client never receives a language it cannot display.

## Code map
`modules/settings/`: `settings.repository.ts` (`get(userId)`, `update(userId, input)`; both upsert, so a new account works without a setup step) · `settings.schemas.ts` · `settings.routes.ts` (handlers call the repository directly: there is nothing to orchestrate, so a service would only forward calls). The review service reads `reviewGroupSize` through the same repository.

## Tests
Integration (`settings.int.test.ts`): defaults for a new account; partial update persists; a new group size changes `GET /review/options` immediately; invalid language, group size below 5 / above 200 / fractional → `400` and nothing changes; empty update; the row is recreated with defaults if deleted. `isolation.int.test.ts`: two accounts keep separate settings.

## Decisions log
- 2026-12-07: Settings are per user. The singleton `id = 1` row and its CHECK were dropped; rows are created lazily rather than at registration, so there is one code path for new and adopted accounts.
