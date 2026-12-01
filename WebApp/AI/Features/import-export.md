# Feature: Import / Export UI

**Status:** Planned (Phase 8) · Format, rules and API: [Backend backup](../../../Backend/AI/Features/backup.md)

## Export
- A button on Settings → `GET /backup/export` → the browser downloads `english-helper-backup-<timestamp>.json`. The WebApp fetches it as a Blob and triggers the download with a temporary object URL, so errors can be shown in-app.
- Loading state on the button. A success notification shows the record count.

## Import
1. A file picker (`.json`, ≤ 100 MB; size checked before upload).
2. A confirmation dialog explains that existing words are kept, duplicates are skipped, and nothing is overwritten.
3. `POST /backup/import` (multipart `file`) with a progress/loading indicator. The UI stays responsive.
4. A result dialog shows **Imported**, **Duplicates** and **Invalid** counts, plus an expandable issue list (record #, localized reason via `backup.issue.<REASON>`).
5. File-level errors (`IMPORT_MALFORMED_JSON`, `IMPORT_UNSUPPORTED_VERSION`, `IMPORT_INVALID_STRUCTURE`, `PAYLOAD_TOO_LARGE`) show a localized error, and the dialog states that no data was changed.
6. After a successful import, invalidate the vocabulary, statistics and review-options queries.

The WebApp does **not** parse or validate the backup itself. The backend is authoritative, so behavior stays identical for future clients.

## Tests
Result dialog renders counts and issues; each file-level error maps to its message; queries are invalidated after success.
