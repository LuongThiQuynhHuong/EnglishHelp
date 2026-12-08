# Feature: Import / Export UI

**Status:** ✅ Implemented (Phase 8) · Format, rules and API: [Backend backup](../../../Backend/AI/Features/backup.md)

Backup is **per account**: export contains the signed-in account's words only, and import adds words to the signed-in account. The same file can be imported into another account, which then gets its own copy of the words; the WebApp does nothing special for this (the session cookie is sent like on every request, [auth.md](auth.md)).

## Export
- A button on Settings → `GET /backup/export` (`apiDownload` in `shared/api/httpClient.ts`) → the browser downloads `english-helper-backup-<timestamp>.json`. The WebApp fetches it as a Blob and triggers the download with a temporary object URL (`shared/utils/saveFile.ts`), so errors can be shown in-app. The file name comes from `Content-Disposition`.
- Loading state on the button. A success notification shows the record count (from `X-Backup-Record-Count`).

## Import
1. A file picker (antd `Upload` that never uploads by itself; `.json`, ≤ 100 MB = `BACKUP_UPLOAD.maxBytes`; size checked before upload).
2. A confirmation dialog explains that existing words are kept, duplicates are skipped, and nothing is overwritten.
3. `POST /backup/import` (multipart `file`) with a progress/loading indicator. The UI stays responsive.
4. A result dialog shows **Imported**, **Duplicates** and **Invalid** counts, plus an expandable issue list (record #, localized reason via `backup.issue.<REASON>`).
5. File-level errors (`IMPORT_MALFORMED_JSON`, `IMPORT_UNSUPPORTED_VERSION`, `IMPORT_INVALID_STRUCTURE`, `PAYLOAD_TOO_LARGE`) show a localized error, and the dialog states that no data was changed.
6. After a successful import, invalidate the vocabulary, statistics and review-options queries.

Code: `features/settings/api/backupApi.ts`, `components/BackupCard.tsx`, `components/ImportResultModal.tsx`.

Backup files carry `wordClass` and `ipa` per record (additive within format v1); the WebApp needs no change for them. Older files without those fields still import, and the words then show no word class until they are edited (see [vocabulary.md](vocabulary.md#form-rules)).

The WebApp does **not** parse or validate the backup itself. The backend is authoritative, so behavior stays identical for future clients.

## Tests
`pages/SettingsPage.test.tsx`: export downloads with the server's file name and shows the count; export failure message; import asks first, uploads the chosen file and shows counts and issues (1-based record numbers, localized reasons); Cancel uploads nothing; each file-level error shows its message and "No data was changed."; a file over the limit is refused before upload. `shared/api/httpClient.test.ts` covers `apiDownload`.
