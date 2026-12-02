# Feature: Vocabulary (CRUD, list, search)

**Status:** ✅ Implemented (Phases 4–5; images in [images.md](images.md)) · UI: [WebApp vocabulary](../../../WebApp/AI/Features/vocabulary.md), [search](../../../WebApp/AI/Features/search.md)

Code: `src/modules/vocabulary/` (schemas → controller → service → repository, plus mapper).

## Model (API DTO)
```ts
interface Vocabulary {
  id: string;                 // UUIDv7
  word: string;
  vietnameseMeaning: string;
  englishMeaning: string;
  image: string | null;       // absolute URL to GET /api/v1/images/:key, or null
  createdAt: string;          // ISO-8601 UTC
  updatedAt: string;
  reviewCount: number;
  correctCount: number;
  incorrectCount: number;
  lastReviewedAt: string | null;
}
```
"New" (never reviewed) is **derived** as `reviewCount === 0`. It is not stored.

## Business rules
| Rule | Detail |
|---|---|
| Required fields | All three are required: `word` (1–100 chars), `vietnameseMeaning` (1–500), `englishMeaning` (1–1000) |
| Trimming | All text input is trimmed before validation and storage; internal whitespace is kept |
| Duplicates | **Allowed.** The same word may exist with different meanings (e.g. "bank"). There is no unique constraint on `word`. Import uses a separate duplicate rule ([backup](backup.md)) |
| Counters | Start at 0 and `lastReviewedAt = null`. **Never** writable through create or update (unknown keys are stripped) |
| Delete | Hard delete. The image file is deleted after the DB commit. The client asks for confirmation; the API does not |
| Search | `q` (trimmed, ≤ 100 chars; blank = no search) matches case-insensitively as a substring of `word` **or** `vietnameseMeaning` **or** `englishMeaning`. `%`, `_` and `\` in `q` are matched literally (`shared/db/escapeLikePattern.ts`; Prisma does **not** escape them). Vietnamese case folding works ("NGÂN" finds "ngân"). Accent-insensitive search is not supported |

## Endpoints
### `GET /vocabularies`
Query: `q?`, `page=1`, `pageSize=20` (max 100), `sortBy=createdAt|updatedAt|word|incorrectCount|lastReviewedAt` (default `createdAt`), `sortOrder=asc|desc` (default `desc`).
`200 { data: Vocabulary[], meta: { page, pageSize, total } }`. `id` is always the final tie-breaker, and nulls sort last.

### `POST /vocabularies`
Body: `{ word, vietnameseMeaning, englishMeaning }` → `201 { data: Vocabulary }`. The image is attached afterwards via [`PUT /vocabularies/:id/image`](images.md).

### `GET /vocabularies/:id`
→ `200 { data: Vocabulary }` · `404 VOCABULARY_NOT_FOUND`

### `PATCH /vocabularies/:id`
Body: any subset of `{ word, vietnameseMeaning, englishMeaning }` with at least one field → `200 { data: Vocabulary }` · `404`

### `DELETE /vocabularies/:id`
→ `204` · `404`

## Tests
- Unit: `vocabulary.schemas.test.ts` (trim, lengths, all fields required, counters stripped, empty PATCH rejected, list query defaults/limits), `vocabulary.service.test.ts` (skip/take, 404s, DTO mapping and image URL), `escapeLikePattern.test.ts`.
- Integration: `tests/integration/vocabulary.int.test.ts`. It covers CRUD round-trip, every-field validation report, counters ignored on POST/PATCH, duplicates allowed, pagination meta and past-the-end pages, sort by word, deterministic id tie-break, search on each field incl. Vietnamese case folding, literal `%`/`_`, blank search, search total.
- Deleting a word also deletes its image file (see [images.md](images.md#tests)).

## Decisions log
- 2026-12-01: Duplicate words allowed (user decision).
- 2026-12-01: English meaning is required (user decision).
- 2026-12-01: PATCH with no editable field → `400` (a no-op update is almost always a client bug).
- 2026-12-01: The image URL is built from the request's protocol and host, so it is correct for localhost, 127.0.0.1, LAN and HTTPS without a "public URL" setting.
- 2026-12-01: Image upload is a separate sub-resource call, so vocabulary create/update stay plain JSON.
