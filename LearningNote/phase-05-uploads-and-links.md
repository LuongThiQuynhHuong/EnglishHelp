# Phase 5 — File uploads and external links

**Goal:** upload, replace, serve and delete one image per word, keeping disk and database consistent; open Oxford/Cambridge dictionary pages safely.

## What you learn
1. **Multipart uploads** with `multer` in memory, with size and count limits, so nothing touches disk before validation.
2. **Never trust the client about a file:** MIME type, file extension and the file's first bytes (signature) must all agree. SVG is refused (it can contain scripts).
3. **Order of operations keeps two stores consistent:** write new file → update database → delete old file.
4. **Row locks (`SELECT … FOR UPDATE`)** serialize concurrent changes to the same row.
5. **Program to an interface:** the service uses `ImageStorage`, not the file system, so cloud storage could replace it.
6. **Safe file names and paths:** server-generated UUID keys, a strict key pattern (no `../`), and the `wx` flag (never overwrite).
7. **Serving files cross-origin** with the right headers.
8. **Safe external links:** `rel="noopener noreferrer"`, and one function builds every dictionary URL with proper encoding.

## Where to see it
| Knowledge | Code example | Look for |
|---|---|---|
| Upload middleware with limits | [fileUpload.ts:23](../Backend/src/middleware/fileUpload.ts#L23) | Memory storage, `files: 1`, `fields: 0`, error translation |
| Three-way file check | [imageValidation.ts:23](../Backend/src/modules/images/imageValidation.ts#L23), [imageValidation.ts:44](../Backend/src/modules/images/imageValidation.ts#L44) | Signatures ("magic numbers") |
| Storage interface | [imageStorage.ts:15](../Backend/src/modules/images/imageStorage.ts#L15) | `save / read / remove` |
| Path-traversal defense | [imageStorage.ts:31](../Backend/src/modules/images/imageStorage.ts#L31) | Strict key regex |
| Never overwrite | [localImageStorage.ts:28](../Backend/src/modules/images/localImageStorage.ts#L28) | `flag: 'wx'` |
| Safe order of operations | [vocabulary.service.ts:88](../Backend/src/modules/vocabulary/vocabulary.service.ts#L88) | `setImage`: save → DB → delete old |
| Row lock | [vocabulary.repository.ts:79](../Backend/src/modules/vocabulary/vocabulary.repository.ts#L79) | `replaceImageKey` with `FOR UPDATE` |
| Image URL built from the request | [requestUrl.ts:13](../Backend/src/shared/http/requestUrl.ts#L13) | Works for localhost, LAN IP and HTTPS |
| Serving to another origin | [images.routes.ts:30](../Backend/src/modules/images/images.routes.ts#L30) | `Cross-Origin-Resource-Policy` |
| Tests that check order | [vocabulary.image.test.ts:80](../Backend/src/modules/vocabulary/vocabulary.image.test.ts#L80) | Call order of storage and repository |
| Picker records intent only | [VocabularyImagePicker.tsx:34](../WebApp/src/features/vocabulary/components/VocabularyImagePicker.tsx#L34) | `keep / set / remove` |
| Text first, then image | [useFinishVocabularySave.ts:22](../WebApp/src/features/vocabulary/hooks/useFinishVocabularySave.ts#L22) | What happens if the image step fails |
| Dictionary URLs | [dictionaryLinks.ts:13](../WebApp/src/features/dictionary/dictionaryLinks.ts#L13), [DictionaryLinkButtons.tsx:24](../WebApp/src/features/dictionary/DictionaryLinkButtons.tsx#L24) | `encodeURIComponent`, `noopener` |

## Problems we hit, and how we solved them
| Symptom | Cause | Fix | Lesson |
|---|---|---|---|
| TypeScript got confused between `DictionaryLinks.tsx` and `dictionaryLinks.ts` | Windows file names are case-insensitive: the two names are "the same file" to the OS | Renamed the component to `DictionaryLinkButtons.tsx` | Never have two files whose names differ only by case |
| Images did not display in the WebApp | `helmet` sends `Cross-Origin-Resource-Policy: same-origin`; the WebApp is another origin | Override that header on the image route only | Security headers have side effects; relax them narrowly |
| An old service test stopped compiling | The service gained new dependencies (storage, size limit, logger) | A `serviceWith(...)` helper that supplies defaults ([vocabulary.service.test.ts:38](../Backend/src/modules/vocabulary/vocabulary.service.test.ts#L38)) | Centralize test setup so new dependencies touch one place |
| The first full-app page test timed out at 5 s | Loading antd + Refine cold, under parallel load | `testTimeout: 15_000` after confirming it passes in 3.5 s alone | Measure before raising a timeout, and document why |
| Test image bytes lived in `src/` | They would ship in the build | Moved to `tests/fixtures/` | Test data stays outside production source |
| Two uploads at the same time could orphan a file | Both read the same "old key" | Row lock in the same transaction | Read-then-write races need a lock or a constraint |

**Try it:**
- Rename a `.txt` file to `.png` and upload it. What does the WebApp say? Now look at `Backend/storage/images`: was anything written?
- Upload an image, replace it, then delete the word. Watch the files in `Backend/storage/images` after each step.
- In `vocabulary.service.ts`, move "delete the old file" *before* `replaceImageKey`, then run `npm test`. Which test explains why that order is wrong?

---

← [Phase 4 — A complete CRUD feature](phase-04-crud-feature.md) · [Index](README.md) · [Phase 6 — Business rules you can trust](phase-06-business-rules.md) →
