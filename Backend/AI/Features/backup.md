# Feature: JSON Export / Import

**Status:** Planned (Phase 8) · UI: [WebApp import/export](../../../WebApp/AI/Features/import-export.md)

## Requirements
- Export vocabulary records, review statistics and their images in a **restorable, versioned** format that works across devices (no device-specific paths).
- Import validates structure, version and every record. It handles malformed files and invalid records safely, skips duplicates, preserves valid statistics, reports imported/duplicate/invalid counts, and never crashes or corrupts existing data.
- Settings are not part of the backup (the spec covers vocabulary only).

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
      "createdAt": "ISO", "updatedAt": "ISO",
      "reviewCount": 3, "correctCount": 2, "incorrectCount": 1, "lastReviewedAt": "ISO|null",
      "image": { "fileName": "bank.png", "mimeType": "image/png", "dataBase64": "iVBORw0…" }   // or null
    }
  ]
}
```
Images are embedded as base64, so one file restores everything on any machine. This costs about 33% extra size, which is acceptable for a personal vocabulary set and avoids ZIP dependencies.

## Export — `GET /backup/export`
`200` with `Content-Type: application/json` and `Content-Disposition: attachment; filename="english-helper-backup-YYYYMMDD-HHmmss.json"` (UTC). Records are ordered by `createdAt ASC, id ASC`. Images are streamed from storage one at a time to limit memory.

## Import — `POST /backup/import` (multipart field `file`, ≤ `BACKUP_MAX_BYTES`)
### Step 1: file-level validation (any failure rejects the whole import; nothing is written)
| Problem | Error |
|---|---|
| Not parseable JSON | `400 IMPORT_MALFORMED_JSON` |
| `version` missing or not a supported number | `400 IMPORT_UNSUPPORTED_VERSION` |
| Top level is not an object or `vocabularies` is not an array | `400 IMPORT_INVALID_STRUCTURE` |
| File too large | `413 PAYLOAD_TOO_LARGE` |

### Step 2: per-record validation (an invalid record is skipped and reported; others continue)
A record is **invalid** if any of these hold:
- the same field rules as [vocabulary](vocabulary.md#business-rules) fail (required fields, lengths, after trimming);
- `id` is not a UUID, or the timestamps are not ISO-8601;
- statistics are negative or non-integer, or inconsistent: `correctCount + incorrectCount ≠ reviewCount`, or `lastReviewedAt` is null while `reviewCount > 0` (or vice versa);
- `image` is present but fails the [image validation](images.md#validation) after base64 decoding.

### Step 3: duplicate detection (`backup/duplicateDetection.ts`, pure)
A valid record is a **duplicate** (skipped) when **either**:
1. its `id` already exists in the database, **or**
2. `normalize(word)` + `normalize(vietnameseMeaning)` equals that of an existing record **or** an earlier valid record in the same file.

Here `normalize` is the same helper as review answers ([review.md](review.md#answer-normalization-answernormalizationts-pure)): NFC, trim, collapse internal whitespace, case-insensitive. Existing records are never modified by import.

### Step 4: write
Write the images for the records that will be imported, then insert all of them in **one transaction**, preserving `id`, timestamps and statistics. If the transaction fails, delete the images written in this step and return `500` with nothing imported.

### Response
`200 { data: { imported, duplicates, invalid, issues: [{ index, reason, field? }] } }`. `index` is the 0-based record position. `reason` is a stable code (`INVALID_FIELD`, `INCONSISTENT_STATISTICS`, `INVALID_IMAGE`, `DUPLICATE_ID`, `DUPLICATE_WORD`) that the WebApp localizes. `issues` is capped at 100 entries; the counts are always exact.

## Versioning
`version` is an integer. A future v2 adds `backupSchema.v2.ts` plus a `v1 → v2` upgrader, so old files keep importing.

## Tests
See [testing.md](../Rules/testing.md#required-unit-coverage-spec-9) (import schema, duplicate import). Integration: export → wipe → import round trip including images; re-import reports all as duplicates; malformed file changes nothing.

## Decisions log
- 2026-12-01: Duplicate rule = same ID, or same normalized word + Vietnamese meaning (user decision).
- 2026-12-01: Records with inconsistent statistics or invalid images are rejected, not "repaired", to keep the import predictable.
