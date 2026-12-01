# Feature: Vocabulary Images

**Status:** Planned (Phase 5) · UI: [WebApp vocabulary](../../../WebApp/AI/Features/vocabulary.md)

## Requirements
- An optional demonstration image per vocabulary, chosen from the user's device.
- Stored in a **backend-managed persistent local directory**. PostgreSQL stores only the reference (`imageKey`).
- Uploads are validated and the image lifecycle is managed safely (no orphans in normal flows, no broken references).
- Storage is abstracted, so online image search or cloud storage can be added later.

## Storage abstraction
```ts
// modules/images/imageStorage.ts
interface ImageStorage {
  save(data: Buffer, ext: ImageExtension): Promise<string>;   // returns new key "<uuidv7>.<ext>"
  read(key: string): Promise<{ stream: Readable; size: number } | null>;
  remove(key: string): Promise<void>;                         // idempotent: missing file is not an error
}
```
`LocalImageStorage` implements it on `IMAGE_STORAGE_DIR` (created at startup if missing). Services receive an `ImageStorage` and never import `fs`. A future `S3ImageStorage` or remote-URL source plugs in behind the same interface.

## Validation
| Check | Rule |
|---|---|
| Size | ≤ `IMAGE_MAX_BYTES` (default 5 MB) → else `413 IMAGE_TOO_LARGE` |
| Type | MIME **and** extension in {jpeg/jpg, png, webp, gif} **and** magic bytes match: JPEG `FF D8 FF`, PNG `89 50 4E 47 0D 0A 1A 0A`, GIF `GIF87a`/`GIF89a`, WebP `RIFF....WEBP` → else `415 IMAGE_INVALID_TYPE` |
| Count | Exactly one file in multipart field `image` |
| SVG | Rejected (it can carry scripts) |

The stored extension comes from the detected signature, not the client's file name.

## Endpoints
| Endpoint | Result |
|---|---|
| `PUT /vocabularies/:id/image` (multipart `image`) | `200 { data: Vocabulary }` with the new `image` URL. Replaces any existing image |
| `DELETE /vocabularies/:id/image` | `200 { data: Vocabulary }` with `image: null`. `404 IMAGE_NOT_FOUND` if none |
| `GET /images/:key` | The file, with the correct `Content-Type`, `Cache-Control: public, max-age=31536000, immutable` (keys never change content) and `Cross-Origin-Resource-Policy: cross-origin` (overrides helmet's `same-origin`, otherwise the WebApp on another origin cannot display it) · `404 IMAGE_NOT_FOUND` |

## Lifecycle (ordering matters)
1. **Upload/replace:** validate → `storage.save` (new key) → update the DB row in a transaction → **after commit** remove the old key. If the DB update fails, remove the new key.
2. **Remove image:** set `imageKey = null` → after commit remove the file.
3. **Delete vocabulary:** delete the row → after commit remove the file.
4. **Import:** write all images → one DB transaction → on failure remove every file written by this import.
5. A failed `remove` after commit is logged as a warning (an orphan file is harmless; a dangling DB reference is not).

## Tests
Unit: signature detection for every allowed type plus spoofed MIME/extension; key format validation; path-traversal rejection.
Integration: upload, replace (old file gone), delete image, delete vocabulary (file gone), invalid type/size errors, `GET /images/:key` headers.
