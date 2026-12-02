# Feature: Settings

**Status:** Planned (Phase 8). `settings.repository.ts → get()` already exists (Phase 6), because review groups need `reviewGroupSize`. · UI: [WebApp settings](../../../WebApp/AI/Features/settings.md)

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

## Tests
Integration: defaults on a fresh DB, partial update, invalid language, out-of-range group size.
