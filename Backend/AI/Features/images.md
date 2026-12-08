# Feature: Vocabulary Images

**Status:** ✅ Implemented (Phase 5) · UI: [WebApp vocabulary](../../../WebApp/AI/Features/vocabulary.md)

Code: `src/modules/images/` (`imageValidation.ts`, `imageStorage.ts`, `localImageStorage.ts`, `images.routes.ts`), `src/middleware/fileUpload.ts`, image methods in `src/modules/vocabulary/` (service `setImage` / `removeImage`, repository `replaceImageKey`).

## Requirements
- An optional demonstration image per vocabulary, chosen from the user's device.
- Images are private to the account that owns the word ([auth.md](auth.md)). Files stay in one flat folder with random UUID names (not separated per user on disk); access control is the database ownership check.
- Stored in a **backend-managed persistent local directory**. PostgreSQL stores only the reference (`imageKey`).
- Uploads are validated and the image lifecycle is managed safely (no orphans in normal flows, no broken references).
- Storage is abstracted, so online image search or cloud storage can be added later.

## Storage abstraction
```ts
// modules/images/imageStorage.ts
interface ImageStorage {
  save(data: Uint8Array, extension: ImageExtension): Promise<string>; // new key "<uuid>.<ext>"
  read(key: string): Promise<{ stream: Readable; size: number; extension } | null>;
  remove(key: string): Promise<void>;                                 // idempotent
}
```
- `createLocalImageStorage(dir)` implements it on disk. It creates the directory at startup, generates keys with `crypto.randomUUID()`, and writes with flag `wx` (never overwrites).
- `server.ts` resolves `IMAGE_STORAGE_DIR` against the Backend folder (default `Backend/storage/images`, gitignored). Integration tests use a temporary folder per test file.
- Services receive an `ImageStorage` and never import `fs`. A future cloud or remote implementation plugs in behind the same interface.
- Keys are checked by `parseImageKey()` (`^<uuid>\.(jpg|png|gif|webp)$`, lowercase hex). The resolved path must also sit directly inside the storage folder (path-traversal defense).

## Validation (`imageValidation.ts`, pure)
| Check | Rule |
|---|---|
| Size | ≤ `IMAGE_MAX_BYTES` (default 5 MB, env may raise it up to 20 MB). Multer enforces it while receiving → `413 IMAGE_TOO_LARGE` with `details.maxBytes` |
| Type | MIME **and** file-name extension **and** file signature must agree: JPEG `FF D8 FF`, PNG `89 50 4E 47 0D 0A 1A 0A`, GIF `GIF87a`/`GIF89a`, WebP `RIFF….WEBP` → else `415 IMAGE_INVALID_TYPE` |
| Count / field | Exactly one file in multipart field `image`, no other fields. Missing file, wrong field name or extra fields → `400 VALIDATION_FAILED` (issue path `image`) |
| SVG | Rejected (it can carry scripts) |

The stored extension and the served `Content-Type` come from the detected signature, never from the client. Images are not decoded: the browser renders them, and a corrupt-but-correctly-signed file just fails to display.

## Endpoints
| Endpoint | Result |
|---|---|
| `PUT /vocabularies/:id/image` (multipart `image`) | `200 { data: Vocabulary }` with the new absolute `image` URL. Replaces any existing image · `404 VOCABULARY_NOT_FOUND` (also for another account's word) |
| `DELETE /vocabularies/:id/image` | `200 { data: Vocabulary }` with `image: null` · `404 IMAGE_NOT_FOUND` if the word has none |
| `GET /images/:key` | **Owner only:** `key` must be the `imageKey` of one of the signed-in user's words (`VocabularyRepository.ownsImage`). Returns the bytes with `Content-Type` from the extension, `Content-Length`, `Cache-Control: private, max-age=31536000, immutable` (a key never changes content; `private` because the response is per user, so shared caches must not store it), and `Cross-Origin-Resource-Policy: cross-origin` (overrides helmet's `same-origin`, otherwise the WebApp could not display it) · unknown, malformed **or someone else's** key, and an orphan file no word references → the same `404 IMAGE_NOT_FOUND` |

The browser loads images with the session cookie, so the WebApp must request them with credentials.

## Lifecycle (ordering matters)
1. **Upload/replace:** validate → `storage.save` (new key) → `replaceImageKey` → **after commit**, remove the old key. If the DB step fails or the word does not exist, the new file is removed.
2. **Remove image:** set `imageKey = null` → after commit remove the file.
3. **Delete vocabulary:** delete the row → after commit remove its file.
4. **Import** (Phase 8): write all images → one DB transaction → on failure remove every file written by that import.
5. A failed `remove` after commit is logged as a warning (an orphan file is harmless; a dangling DB reference is not).

`replaceImageKey` runs in a transaction that locks the row (`SELECT … FOR UPDATE`). Two simultaneous uploads for the same word are therefore serialized, and each removes exactly the file it replaced.

## Tests
- Unit:
  - `imageValidation.test.ts`: each signature; renamed text; mismatched MIME/extension/signature; SVG; size checked first.
  - `localImageStorage.test.ts`: key format, save/read round trip, traversal attempts, idempotent remove.
  - `vocabulary.image.test.ts`: the exact **order** of storage and DB calls for replace, first upload, invalid file, unknown word, DB failure, failed old-file delete (logged), remove, word delete.
- Integration (`tests/integration/images.int.test.ts`):
  - upload → one file on disk + absolute URL; GET returns identical bytes with the headers above;
  - replace leaves exactly one file; remove and word-delete leave none;
  - 415 / 413 / 400 cases leave nothing on disk; an unknown word leaves no orphan;
  - unknown, malformed and traversal keys → 404.
- Integration (`isolation.int.test.ts`): the owner gets the bytes, any other account gets the same `404`; another account cannot replace or remove a word's image; the image stops being served once its word is deleted. `GET /images/:key` without a session is `401`.
- Test images are signature-only byte sequences in `tests/fixtures/testImages.ts` (kept out of `src`, so they never reach `dist`).

## Decisions log
- 2026-12-02: Keys use `crypto.randomUUID()` (v4). Ordering is not needed for files, and no extra dependency is required.
- 2026-12-02: Multer memory storage: bytes are validated before anything touches the disk, and the size limit bounds memory.
- 2026-12-07: `GET /images/:key` is owner-only and answers the same `404` for someone else's key as for an unknown one. `Cache-Control` changed from `public` to `private` (`IMAGE_CACHE_CONTROL`). Files stay in one flat folder; per-user folders on disk were not needed because every read goes through the database check.
- 2026-12-02: Row lock in `replaceImageKey` instead of last-write-wins, so concurrent replacements cannot orphan files.
