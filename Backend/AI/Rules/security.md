# Backend Security

The API has **no authentication** by design in this phase of the project. Security therefore comes from limiting who can reach it and validating everything it receives.

## Network exposure
- `HOST=127.0.0.1` by default, so only processes on the same machine can connect.
- Binding to `0.0.0.0` (other devices on the LAN) is an explicit opt-in. Do it only on a trusted network, enable HTTPS, and remember that anyone on that network can read and modify all data. See [local-setup.md](local-setup.md#using-the-app-from-another-device).
- **CORS:** `cors` with an explicit allowlist from `CORS_ORIGINS` (comma-separated, exact origins such as `http://localhost:5173`; validated as origins at startup). Never use `*`. No credentials are used. Other origins get no CORS headers, so browsers block them.
- **PostgreSQL** is published by Docker on `127.0.0.1` only. It is never reachable from the network, even when the API is opened up.

## HTTP hardening
- `helmet()` sets the default security headers. Image responses add `X-Content-Type-Options: nosniff` (part of helmet) and a `Content-Type` taken from the stored, validated type.
- helmet's default `Cross-Origin-Resource-Policy: same-origin` would stop the WebApp (a different origin) from displaying images. The image route (Phase 5) must set `Cross-Origin-Resource-Policy: cross-origin` for image responses only.
- `x-powered-by` is disabled.
- Body size limits: JSON `1mb`; images `IMAGE_MAX_BYTES` (default 5 MB); import file `BACKUP_MAX_BYTES` (default 100 MB).
- Error responses never include stack traces, SQL or file-system paths.

## Input validation
- **Every** param, query and body is validated with Zod before it reaches a controller. Unknown body keys are stripped, so clients cannot set `reviewCount` through `PATCH /vocabularies/:id`.
- Strings are trimmed and length-limited to the DB column sizes.
- Search terms are passed to Prisma as parameters (no SQL concatenation). `%` and `_` are escaped for `ILIKE`.

## File uploads and storage
- `multer` uses **memory storage** with `files: 1` and `fields: 0`, and only on the two upload routes: the image route (`fileSize` = `IMAGE_MAX_BYTES` → `413 IMAGE_TOO_LARGE`) and the backup import (`BACKUP_MAX_BYTES` → `413 PAYLOAD_TOO_LARGE`). The buffer is validated before anything touches disk. Multer errors are translated to our codes in `middleware/fileUpload.ts`.
- Validation requires all three to agree: the MIME type is allowed (`image/jpeg`, `image/png`, `image/webp`, `image/gif`), the extension is allowed, and the **magic bytes** match. SVG is rejected because it can contain scripts.
- The stored file name is server-generated: `<uuid>.<ext>`. User-supplied names are never used in paths; the original name is only used for the extension check.
- `GET /images/:key` validates `key` with `parseImageKey` (strict lowercase UUID + allowed extension) before resolving it inside `IMAGE_STORAGE_DIR`, and confirms that the resolved path sits directly inside that directory (path-traversal defense). Malformed keys get the same `404` as unknown ones.
- Import: base64 images are decoded and run through the same validation as uploads.

## Secrets and configuration
- `.env` is gitignored, and only `.env.example` is committed. The local database credentials in Docker Compose are development-only.
- Certificates (`*.pem`, `certs/`) are gitignored.

## Optional HTTPS
When both `HTTPS_CERT_PATH` and `HTTPS_KEY_PATH` are set, `server.ts` starts `node:https` with those files. `envSchema.ts` requires both or neither, and `server.ts` exits with a clear message if a file cannot be read. See [local-setup.md](local-setup.md#optional-https).

## Dependencies
- Run `npm audit` after every install. High or critical findings must be fixed or documented in [dependencies.md](dependencies.md) with a justification.
- Prefer an `overrides` entry pinned to a patched version in the same major over `npm audit fix --force` (which may downgrade majors).
