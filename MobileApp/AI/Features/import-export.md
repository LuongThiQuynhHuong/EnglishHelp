# Feature: Import / Export (JSON backup)

**Status:** ✅ Done (Phase 16, 2026-12-09). File format, validation and the report are the backend's ([Backend backup.md](../../../Backend/AI/Features/backup.md)); the app never parses the file. Behavior matches the [WebApp](../../../WebApp/AI/Features/import-export.md) except where a phone has no downloads folder.

## Export
1. `GET /backup/export` (`apiDownloadText`): the JSON text, the file name from `Content-Disposition` (fallback `BACKUP_FALLBACK_FILE_NAME`) and the word count from `X-Backup-Record-Count`.
2. The text is written to a file in the app's cache folder (`expo-file-system` `File`, `Paths.cache`), then handed to the system share sheet (`expo-sharing`, MIME `application/json`), where the person saves it to Files, Drive, email, …
3. A snackbar says "Backup created (N words)". The app cannot know whether the person saved the file, so the message does not claim it was downloaded.
- No share sheet on the device: `backup.export.shareUnavailable`. The cache file is overwritten by the next export.

## Import
1. **Import backup** opens the document picker (`expo-document-picker`, copied to the cache folder). Any file type can be picked: the MIME type file providers report for `.json` varies, so filtering could hide a valid backup.
2. Larger than `BACKUP_UPLOAD.maxBytes` (100 MB, when the picker reports a size): refused before uploading.
3. Confirmation dialog ("Import “file”?"), then `POST /backup/import` with the multipart field `file` (`{ uri, name, type }`).
4. Success: a dialog with imported / duplicates / invalid counts and an expandable list of per-record issues (`backup.issue.<REASON>`); all word data is refreshed.
5. Rejected file: a dialog with the error and "No data was changed."

## Tests
`settings.test.tsx`: export writes the file and opens the share sheet with the right MIME type and title; no share sheet; import after confirmation (multipart part checked) with the report; too-large file refused without upload; rejected file with "nothing changed".

## Device checks
Android emulator, 2026-12-09: export (`GET /backup/export` 200, share sheet with the file, file holds the word and its image); import of that file into a second account through the document picker (`POST /backup/import` 200, report "Imported 1", word and image in the list). Import goes through `XMLHttpRequest` ([networking-and-auth.md](../Rules/networking-and-auth.md#uploads-use-xmlhttprequest)).

**Not proven yet:** saving to Files or Drive from the share sheet; a phone on the LAN.
