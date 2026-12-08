# Feature: Vocabulary (CRUD, list, search)

**Status:** ✅ Implemented (Phases 4–5; images in [images.md](images.md)) · UI: [WebApp vocabulary](../../../WebApp/AI/Features/vocabulary.md), [search](../../../WebApp/AI/Features/search.md)

Code: `src/modules/vocabulary/` (schemas → controller → service → repository, plus mapper).

**Per user (2026-12-07):** every endpoint needs a signed-in account ([auth.md](auth.md)) and works only on that account's words. The owner is set from the session on create and is never part of the DTO. Service and repository methods take `userId` first. A word owned by another account behaves exactly like a missing one: `404 VOCABULARY_NOT_FOUND`, never `403`. Search, sorting, pagination and `total` count only the caller's words.

## Model (API DTO)
```ts
interface Vocabulary {
  id: string;                 // UUIDv7
  word: string;
  vietnameseMeaning: string;
  englishMeaning: string;
  wordClass: WordClass | null; // part of speech; null only for words created before it existed
  ipa: string | null;         // International Phonetic Alphabet, e.g. "/ˈæp.əl/"; optional
  image: string | null;       // absolute URL to GET /api/v1/images/:key, or null
  createdAt: string;          // ISO-8601 UTC
  updatedAt: string;
  reviewCount: number;
  correctCount: number;
  incorrectCount: number;
  lastReviewedAt: string | null;
}
```
`WordClass` is one of `noun, verb, adjective, adverb, pronoun, preposition, conjunction, interjection, determiner, phrasal_verb, idiom` (`WORD_CLASSES` in `src/config/constants.ts`; the WebApp mirrors the list and translates each key).

"New" (never reviewed) is **derived** as `reviewCount === 0`. It is not stored.

## Business rules
| Rule | Detail |
|---|---|
| Required fields | `word` (1–100 chars), `vietnameseMeaning` (1–500), `englishMeaning` (1–1000) and `wordClass` (one of the list above) are required |
| IPA | Optional, ≤ 100 chars after trimming. A blank or `null` value is stored as `null`; on PATCH, sending `""` or `null` clears it and leaving the key out keeps it |
| Word class on old rows | The columns are nullable, so words created before this feature read back with `wordClass: null` and `ipa: null`. The API still requires a word class whenever a word is created, and the WebApp form requires one when such a word is edited. A stored value outside the list is exposed as `null` |
| Trimming | All text input is trimmed before validation and storage; internal whitespace is kept |
| Duplicates | **Allowed**, also across accounts. The same word may exist with different meanings (e.g. "bank"). There is no unique constraint on `word`. Import uses a separate duplicate rule ([backup](backup.md)) |
| Counters | Start at 0 and `lastReviewedAt = null`. **Never** writable through create or update (unknown keys are stripped) |
| Delete | Hard delete. The image file is deleted after the DB commit. The client asks for confirmation; the API does not |
| Search | `q` (trimmed, ≤ 100 chars; blank = no search) matches case-insensitively as a substring of `word`, `vietnameseMeaning`, `englishMeaning`, `ipa` **or** `wordClass`. `wordClass` is matched by its stored English key ("noun"), not by a translated label. `%`, `_` and `\` in `q` are matched literally (`shared/db/escapeLikePattern.ts`; Prisma does **not** escape them). Vietnamese case folding works ("NGÂN" finds "ngân"). Accent-insensitive search is not supported |

## Endpoints
### `GET /vocabularies`
Query: `q?`, `page=1`, `pageSize=20` (max 100), `sortBy=createdAt|updatedAt|word|incorrectCount|lastReviewedAt` (default `createdAt`), `sortOrder=asc|desc` (default `desc`).
`200 { data: Vocabulary[], meta: { page, pageSize, total } }`. `id` is always the final tie-breaker, and nulls sort last.

### `POST /vocabularies`
Body: `{ word, vietnameseMeaning, englishMeaning, wordClass, ipa? }` → `201 { data: Vocabulary }`. The image is attached afterwards via [`PUT /vocabularies/:id/image`](images.md).

### `GET /vocabularies/:id`
→ `200 { data: Vocabulary }` · `404 VOCABULARY_NOT_FOUND` (also when the word belongs to another account)

### `PATCH /vocabularies/:id`
Body: any subset of `{ word, vietnameseMeaning, englishMeaning, wordClass, ipa }` with at least one field → `200 { data: Vocabulary }` · `404`

### `DELETE /vocabularies/:id`
→ `204` · `404`

## Tests
- Unit: `vocabulary.schemas.test.ts` (trim, lengths, required fields, every word class accepted and unknown/null/missing rejected, IPA trim/blank → null/limit, PATCH sets and clears IPA and leaves it alone when absent, counters stripped, empty PATCH rejected, list query defaults/limits), `vocabulary.service.test.ts` (skip/take, 404s, DTO mapping and image URL), `escapeLikePattern.test.ts`.
- Integration: `tests/integration/vocabulary.int.test.ts`. It covers CRUD round-trip, every-field validation report, counters ignored on POST/PATCH, word class required and IPA optional, PATCH of word class and IPA, old rows read as `null`, duplicates allowed, pagination meta and past-the-end pages, sort by word, deterministic id tie-break, search on each field (incl. IPA and word class) incl. Vietnamese case folding, literal `%`/`_`, blank search, search total.
- Account isolation (`isolation.int.test.ts`): lists, search and counts include only the own words; read, edit and delete of another account's word → `404`; the same word text can exist in two accounts.
- Deleting a word also deletes its image file (see [images.md](images.md#tests)).

## Decisions log
- 2026-12-01: Duplicate words allowed (user decision).
- 2026-12-01: English meaning is required (user decision).
- 2026-12-01: PATCH with no editable field → `400` (a no-op update is almost always a client bug).
- 2026-12-01: The image URL is built from the request's protocol and host, so it is correct for localhost, 127.0.0.1, LAN and HTTPS without a "public URL" setting.
- 2026-12-01: Image upload is a separate sub-resource call, so vocabulary create/update stay plain JSON.
- 2026-12-07: Every word has a **word class** (required, single choice from a fixed list) and an optional **IPA** (user decision). Columns are nullable so existing rows survive without a backfill; the requirement is enforced by the API, not by `NOT NULL`. Both fields are searchable, shown in review results and included in the backup. IPA is **not** sent in review questions, because it gives the word away; word class is.
- 2026-12-07: Vocabulary is per user (see [auth.md](auth.md)). A foreign word answers `404`, so its existence is not revealed.
- 2026-12-07: A data migration backfills word class and IPA for the 13 `db:seed` sample words only (user decision). Words added by the user cannot be classified automatically, so they stay `null` until edited.
