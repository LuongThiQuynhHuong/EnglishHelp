# Phase 8 — Settings and a backup you can trust

**Goal:** language and group-size settings stored on the backend; JSON export (with images) and import with validation, duplicate detection and an all-or-nothing write.

## What you learn
1. **One source of truth for a setting:** the backend; the browser keeps only a startup hint.
2. **Save, then apply:** the UI switches language only after the server accepted it.
3. **Streaming a large response** with an async generator and backpressure.
4. **Validating untrusted files in two levels:** the file as a whole, then each record.
5. **Duplicate detection** with the same normalization as answers.
6. **All-or-nothing writes across disk and database:** images first, one transaction, clean up on failure.
7. **Versioned file formats** so old backups keep importing.
8. **Download and upload in the browser:** Blob + object URL, `FormData`, CORS exposed headers.
9. **Strict decoding:** invalid UTF-8 and stray base64 characters are errors, not silently "fixed".

## Where to see it
| Knowledge | Code example | Look for |
|---|---|---|
| Backend language wins at startup | [SettingsLanguageSync.tsx:15](../WebApp/src/app/SettingsLanguageSync.tsx#L15) | Follows the cached settings |
| Save then apply | [useSettings.ts:20](../WebApp/src/features/settings/hooks/useSettings.ts#L20) | `setQueryData` on success only |
| Settings without a service | [settings.routes.ts:38](../Backend/src/modules/settings/settings.routes.ts#L38), [settings.repository.ts:21](../Backend/src/modules/settings/settings.repository.ts#L21) | Defensive upsert |
| File-level validation | [backupSchema.v1.ts:33](../Backend/src/modules/backup/backupSchema.v1.ts#L33) | Malformed / version / structure |
| Record-level validation | [backupSchema.v1.ts:119](../Backend/src/modules/backup/backupSchema.v1.ts#L119) | Statistics invariants, image checks |
| Strict base64 | [backupSchema.v1.ts:61](../Backend/src/modules/backup/backupSchema.v1.ts#L61) | Why `Buffer.from` alone is not enough |
| Duplicates | [duplicateDetection.ts:37](../Backend/src/modules/backup/duplicateDetection.ts#L37) | First occurrence wins |
| Import steps 1–4 | [backup.service.ts:137](../Backend/src/modules/backup/backup.service.ts#L137) | Images first, cleanup on failure |
| Strict UTF-8 | [backup.service.ts:208](../Backend/src/modules/backup/backup.service.ts#L208) | `TextDecoder(..., { fatal: true })` |
| Streamed export | [backup.service.ts:107](../Backend/src/modules/backup/backup.service.ts#L107), [backup.routes.ts:31](../Backend/src/modules/backup/backup.routes.ts#L31) | Async generator → `pipeline` |
| One transaction for many rows | [backup.repository.ts:69](../Backend/src/modules/backup/backup.repository.ts#L69) | `createMany` inside `$transaction` |
| Headers the browser may read | [app.ts:103](../Backend/src/app.ts#L103) | `exposedHeaders` |
| Download in the browser | [httpClient.ts:75](../WebApp/src/shared/api/httpClient.ts#L75), [saveFile.ts:7](../WebApp/src/shared/utils/saveFile.ts#L7) | `apiDownload`, object URL |
| Confirm before import | [BackupCard.tsx:75](../WebApp/src/features/settings/components/BackupCard.tsx#L75) | Size check, confirm, then upload |

## Problems we hit, and how we solved them
| Symptom | Cause | Fix | Lesson |
|---|---|---|---|
| Lint: "Irregular whitespace not allowed" in a regex | The BOM character was written literally (invisible) instead of `﻿` | Use the escape sequence ([backupSchema.v1.ts:37](../Backend/src/modules/backup/backupSchema.v1.ts#L37)) | Write invisible characters as escapes |
| A missing count header would show "0 words exported" | `Number(null)` is `0`, not `NaN` | Check for `null` first ([backupApi.ts:29](../WebApp/src/features/settings/api/backupApi.ts#L29)) | JavaScript coercion surprises: test the "missing" case |
| The WebApp couldn't read the file name or count | CORS hides non-standard response headers from scripts | `exposedHeaders: ['Content-Disposition', 'X-Backup-Record-Count']` | Cross-origin responses expose only "safe" headers by default |
| Lint `unbound-method` on `expect(repository.insertMany)` | Asserting on an object's method detaches it from `this` | Standalone typed mocks: `vi.fn<BackupRepository['insertMany']>()` ([backup.service.test.ts:61](../Backend/src/modules/backup/backup.service.test.ts#L61)) | Typed standalone mocks are clearer and lint-clean |
| Dialog tests failed with "multiple elements" or "not found" | In jsdom, antd renders confirm titles twice, all dialogs share `aria-labelledby="test-id"`, and closed modals stay in the DOM | Find dialogs through their title text; assert on effects, not disappearance ([SettingsPage.test.tsx:183](../WebApp/src/features/settings/pages/SettingsPage.test.tsx#L183), [:206](../WebApp/src/features/settings/pages/SettingsPage.test.tsx#L206)) | When a test is "wrong", inspect the DOM it actually sees (a throwaway debug test) |
| Would importing keep the original `updatedAt`? | Prisma's `@updatedAt` may overwrite it | Verified with a round-trip test that compares full snapshots ([backup.int.test.ts:160](../Backend/tests/integration/backup.int.test.ts#L160)) | Don't assume library behavior; prove it with a test |
| A huge import could become partly written | Prisma may split a large `createMany` into several statements | Wrap it in `$transaction` | Atomicity must be explicit |

**Try it:**
- Export a backup, open it in an editor, change one word's `correctCount` so the numbers no longer add up, and import it. Which issue is reported, and for which record number?
- Import the same unmodified backup twice. Why is every record a duplicate the second time, and which rule caught it (`DUPLICATE_ID` or `DUPLICATE_WORD`)?
- In `backup.service.ts`, remove the `removeQuietly(savedKeys)` call. Which unit test fails, and what would a user find in `Backend/storage/images` after a failed import?

---

← [Phase 7 — Complex client state with a reducer](phase-07-client-state.md) · [Index](README.md) · [Phase 9 — Shipping quality: bundle size, real browsers, whole journeys](phase-09-shipping-quality.md) →
