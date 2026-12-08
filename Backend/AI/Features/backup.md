# Feature: JSON Export / Import

**Status:** ✅ Implemented (Phase 8) · UI: [WebApp import/export](../../../WebApp/AI/Features/import-export.md)

## Requirements
- Export vocabulary records, review statistics and their images in a **restorable, versioned** format that works across devices (no device-specific paths).
- Import validates structure, version and every record. It handles malformed files and invalid records safely, skips duplicates, preserves valid statistics, reports imported/duplicate/invalid counts, and never crashes or corrupts existing data.
- Settings are not part of the backup (the spec covers vocabulary only).
- **Per user (2026-12-07):** export contains only the signed-in account's words, and import adds words to that account only ([auth.md](auth.md)). The file format (version 1) is unchanged and contains no account data (no email or password hash).

## Format — version 1 (`backup/backupSchema.v1.ts`)
```jsonc
{
  "version": 1,
  "exportedAt": "2026-12-01T09:30:00.000Z",
  "vocabularies": [
    {
      "id": "0193…",                       // UUID, preserved on import
      "word": "bank",
      "vietnameseMeaning": "ngân hàng",
      "englishMeaning": "an organization that keeps money",
      "wordClass": "noun",                 // optional; one of WORD_CLASSES, or null
      "ipa": "/bæŋk/",                     // optional; or null
      "createdAt": "ISO", "updatedAt": "ISO",
      "reviewCount": 3, "correctCount": 2, "incorrectCount": 1, "lastReviewedAt": "ISO|null",
      "image": { "fileName": "bank.png", "mimeType": "image/png", "dataBase64": "iVBORw0…" }   // or null
    }
  ]
}
```
`image.fileName` is the storage key (`<uuid>.<ext>`); only its extension matters on import. Images are embedded as base64, so one file restores everything on any machine. This costs about 33% extra size, which is acceptable for a personal vocabulary set and avoids ZIP dependencies.

## Export — `GET /backup/export`
`200` with `Content-Type: application/json; charset=utf-8`, `Content-Disposition: attachment; filename="english-helper-backup-YYYYMMDD-HHmmss.json"` (UTC), `X-Backup-Record-Count: <n>` and `Cache-Control: no-store`. Records are ordered by `createdAt ASC, id ASC`.
- The document is written record by record (an async generator piped to the response with backpressure), so only one image is in memory at a time.
- A word whose image file is missing on disk is exported with `image: null`, and a warning is logged. Any other read error aborts the download, so the browser reports a failure instead of saving a truncated file.

## Import — `POST /backup/import` (multipart field `file`, ≤ `BACKUP_MAX_BYTES`)
### Step 1: file-level validation (any failure rejects the whole import; nothing is written)
| Problem | Error |
|---|---|
| Not parseable JSON, or not valid UTF-8 (a leading byte order mark is accepted) | `400 IMPORT_MALFORMED_JSON` |
| `version` missing or not a supported number | `400 IMPORT_UNSUPPORTED_VERSION` |
| Top level is not an object or `vocabularies` is not an array | `400 IMPORT_INVALID_STRUCTURE` |
| File too large | `413 PAYLOAD_TOO_LARGE` |
| No file in field `file` | `400 VALIDATION_FAILED` (`path: "file"`) |

### Step 2: per-record validation (an invalid record is skipped and reported; others continue)
A record is **invalid** if any of these hold:
- the same field rules as [vocabulary](vocabulary.md#business-rules) fail (required fields, lengths, after trimming). The exception is `wordClass` and `ipa`: they are optional in a backup, and a missing, `null` or blank value means "none" (see Versioning). A `wordClass` that is present but not in the list, or an `ipa` over 100 characters, is `INVALID_FIELD`;
- `id` is not a UUID, or the timestamps are not ISO-8601;
- statistics are negative or non-integer, or inconsistent: `correctCount + incorrectCount ≠ reviewCount`, or `lastReviewedAt` is null while `reviewCount > 0` (or vice versa);
- `image` is present but fails the [image validation](images.md#validation-imagevalidationts-pure) after base64 decoding (size limit = `IMAGE_MAX_BYTES`; MIME type, file-name extension and signature must agree).

Details: text is trimmed before length checks (the same Zod field rules as the API, shared via `vocabularyTextFields`); IDs may be in any case and are stored lower-case; timestamps are ISO-8601 with `Z` or an offset; counters are integers `0 … 2³¹−1`; base64 must be strict (no stray characters); a missing `image` key means no image; unknown extra fields are ignored. `field` in the issue is the first failing field path.

### Step 3: duplicate detection (`backup/duplicateDetection.ts`, pure)
A valid record is a **duplicate** (skipped) when **either**:
1. its `id` already exists among the **user's own** words or earlier in the same file (`DUPLICATE_ID`), **or**
2. `normalize(word)` + `normalize(vietnameseMeaning)` equals that of one of the user's own words **or** an earlier valid record in the same file (`DUPLICATE_WORD`).

Words of other accounts are never consulted, so they cannot make a record a duplicate.

Here `normalize` is the same helper as review answers ([review.md](review.md#answer-normalization-answernormalizationts-pure)): NFC, trim, collapse internal whitespace, case-insensitive. Existing records are never modified by import.

### Step 4: write
Write the images for the records that will be imported, then insert all of them for this user in **one transaction** (`createMany` inside `$transaction`, timeout `IMPORT_TRANSACTION_TIMEOUT_MS`), preserving `createdAt`, `updatedAt` and statistics, and the `id` too, with one exception. `vocabularies.id` is a **global** primary key, so a record whose `id` is already used by **another** account (`BackupRepository.findUsedIds`) is inserted with a freshly generated id instead. This lets the same backup be imported into a second account (or by the same person after switching accounts) without a collision. Ids that are free are kept, so a normal export → wipe → import still restores the original ids. If the transaction fails (e.g. a word with the same id was created concurrently), delete the images written in this step and return `500` with nothing imported.

### Response
`200 { data: { imported, duplicates, invalid, issues: [{ index, reason, field? }] } }`. `index` is the 0-based record position. `reason` is a stable code (`INVALID_FIELD`, `INCONSISTENT_STATISTICS`, `INVALID_IMAGE`, `DUPLICATE_ID`, `DUPLICATE_WORD`) that the WebApp localizes. `issues` is sorted by `index` and capped at 100 entries (`IMPORT_ISSUES_LIMIT`); the counts are always exact.

## Versioning
`version` is an integer. `wordClass` and `ipa` were added **within v1** (additive fields are allowed, see [api.md](../Rules/api.md)): files written before them have neither key and still import, with both stored as `null`. An older app version importing a newer file ignores the two keys, so they are lost on that path. A future v2 adds `backupSchema.v2.ts` plus a `v1 → v2` upgrader, so old files keep importing.

## Code map
`modules/backup/`: `backupSchema.v1.ts` (file + record validation, pure) · `duplicateDetection.ts` (pure) · `backup.repository.ts` · `backup.service.ts` (export generator, import steps 1–4) · `backup.routes.ts`. Upload parsing: `middleware/fileUpload.ts`.

## Tests
- Unit: `backupSchema.v1.test.ts` (every file-level error, BOM, valid record, each invalid field, inconsistent statistics, every kind of bad image), `duplicateDetection.test.ts` (by id and by normalized word + meaning, against the DB and within the file, same word with another meaning allowed), `backup.service.test.ts` (export document and file name, missing image file, export → import round trip, issue order and cap, images stored before insert and removed when the insert fails, invalid UTF-8).
- Integration (`isolation.int.test.ts`): export carries only the own words; the same backup imported into a second account gets new ids for ids taken elsewhere; a word the user already has is still reported as a duplicate.
- Integration (`backup.int.test.ts`): export headers (incl. CORS-exposed count) and content; export → wipe → import restores ids, timestamps, statistics and image bytes; re-import reports every record as duplicate and changes nothing; a mixed file imports only the valid records; a file from before word class and IPA imports with `null`/`null`, and an unknown word class is `INVALID_FIELD`; export carries both fields; each file-level error → `400` with the database untouched; `413` over the limit; missing file.

## Decisions log
- 2026-12-07: Backup is per user. A record whose id belongs to another account is imported with a new id rather than skipped or failed; the user's own duplicates are still detected by id and by word + meaning. The file format is unchanged (no version bump).
- 2026-12-01: Duplicate rule = same ID, or same normalized word + Vietnamese meaning (user decision).
- 2026-12-01: Records with inconsistent statistics or invalid images are rejected, not "repaired", to keep the import predictable.
- 2026-12-07: Word class and IPA are exported and imported inside v1 (no version bump). The duplicate key is **unchanged** (`word` + Vietnamese meaning), so two records that differ only in word class are still treated as duplicates: known limit, not changed.
- 2026-12-02 (Phase 8): a repeated id within the same file is a `DUPLICATE_ID` (first occurrence wins); a missing `image` key means no image; a missing image file on export is exported as `null` with a logged warning; the export reports its word count in `X-Backup-Record-Count`.
