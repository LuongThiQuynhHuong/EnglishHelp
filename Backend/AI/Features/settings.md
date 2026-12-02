# Feature: Settings

**Status:** ✅ Implemented (Phase 8) · UI: [WebApp settings](../../../WebApp/AI/Features/settings.md)

## Requirements
Persist the UI language and the review group size through the backend.

## Model
A single `AppSettings` row (`id = 1`). The `init` migration inserts it with defaults, and CHECK constraints enforce a single row and the group-size range ([database.md](../Rules/database.md#integrity-constraints-hand-written-in-the-init-migration)). The repository still upserts defensively in case the row was deleted by hand.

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
`modules/settings/`: `settings.repository.ts` (`get`, `update`; both upsert defensively) · `settings.schemas.ts` · `settings.routes.ts` (handlers call the repository directly: there is nothing to orchestrate, so a service would only forward calls). The review service reads `reviewGroupSize` through the same repository.

## Tests
Integration (`settings.int.test.ts`): defaults on a fresh DB; partial update persists; a new group size changes `GET /review/options` immediately; invalid language, group size below 5 / above 200 / fractional → `400` and nothing changes; empty update; the row is recreated with defaults if deleted.
