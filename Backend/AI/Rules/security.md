# Backend Security

Every data endpoint requires a signed-in account, and each account sees only its own data ([auth.md](../Features/auth.md)). On top of that, the API is meant for local use: security also comes from limiting who can reach it and validating everything it receives.

## Authentication and sessions
- **Cookie session.** Login or registration sets an opaque random token (32 bytes, base64url) in an `HttpOnly`, `SameSite=Lax` cookie with `Path=/api/v1` (name `SESSION_COOKIE_NAME`, default `eh_session`). `Secure` is added when `NODE_ENV=production` or HTTPS is configured; over plain HTTP it is not, because browsers would drop the cookie. Scripts cannot read it.
- **Server-side sessions.** Only the SHA-256 hex of the token is stored (`sessions.token_hash`), so a leaked database does not leak usable sessions. Lifetime `SESSION_TTL_DAYS` (default 30), sliding: a session idle for a day or more is extended and the cookie refreshed. Expired sessions are deleted when read. Logout deletes the row.
- **Passwords:** Node's `crypto.scrypt` (N=16384, r=8, p=1, 64-byte key, 16-byte random salt), stored as `scrypt$N$r$p$salt$hash` so the cost can be raised later. Compared with `timingSafeEqual`. An unknown email still verifies against a decoy hash, and the error is the same `INVALID_CREDENTIALS` as for a wrong password, so neither timing nor the message reveals whether an account exists. Registration requires 8 to 128 characters; login accepts 1 to 128 so the policy is not revealed. Nothing outside `modules/auth/` ever sees the hash, and it is never returned or logged.
- **Sign in with Google** ([auth.md](../Features/auth.md#sign-in-with-google)). The ID token is untrusted input until `googleVerifier` has checked the RS256 signature against Google's keys, the issuer, **the audience (`GOOGLE_CLIENT_ID`: a token issued to another app is refused)**, and expiry. The algorithm is pinned, so `alg: none` or an HMAC token cannot pass. An email is only used to link or create an account when Google reports it verified; the stable identity is Google's `sub`. Never log the token or its claims. A Google-created account has no password hash and can never match a password.
- **`requireAuth`** (`middleware/requireAuth.ts`) sits in front of every data router. A missing, invalid or expired session is `401 UNAUTHENTICATED`, and a stale cookie is cleared. Only `/health` and `/auth/*` (except `/auth/me`) are public.
- **Ownership.** Every query for vocabulary, review, settings, statistics and backup is filtered by `userId` (passed as the first argument, from `getUserId(res)`). A record owned by someone else behaves exactly like a missing one: `404`, never `403`, so existence is not revealed. Images are served only to the owner of a word that references the key ([images.md](../Features/images.md)).
- **Known limits (not built):** no login rate limiting or lockout, no password reset, no email verification, no account deletion endpoint, no "remember me" option, no list of other sessions. Registration reveals that an email is taken (`EMAIL_TAKEN`). Image files on disk are not separated per user (random UUID names in one folder); access control is the ownership check in the database. Because of the missing rate limit, keep the API on a trusted network. `POST /auth/google` has no rate limit either, and no `nonce` is used (a stolen ID token could be replayed until its `exp`, about an hour, and only from an allowed origin in a browser).

## CSRF
The cookie is `SameSite=Lax`, so other sites cannot make a browser send it on cross-site POST/PATCH/PUT/DELETE requests. Defense in depth: `originCheck` (first middleware of the API router) rejects any non-`GET`/`HEAD`/`OPTIONS` request that carries an `Origin` header not in `CORS_ORIGINS` with `403 ORIGIN_NOT_ALLOWED`, even with a valid session. This also covers multipart uploads, which CORS preflight does not. Requests without an `Origin` header (curl, tests) pass: they are not browser-driven CSRF.

## Network exposure
- `HOST=127.0.0.1` by default, so only processes on the same machine can connect.
- Binding to `0.0.0.0` (other devices on the LAN) is an explicit opt-in. Do it only on a trusted network and enable HTTPS (otherwise the session cookie travels unencrypted). Anyone on that network can try to register or guess passwords, because there is no rate limiting. See [local-setup.md](local-setup.md#using-the-app-from-another-device).
- **CORS:** `cors` with an explicit allowlist from `CORS_ORIGINS` (comma-separated, exact origins such as `http://localhost:5173`; validated as origins at startup). Never use `*`. `credentials: true` lets the WebApp's session cookie travel cross-origin; browsers refuse credentials with a wildcard, so the exact allowlist is required. Other origins get no CORS headers, so browsers block them.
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
- `GET /images/:key` validates `key` with `parseImageKey` (strict lowercase UUID + allowed extension) before resolving it inside `IMAGE_STORAGE_DIR`, and confirms that the resolved path sits directly inside that directory (path-traversal defense). It also requires that the key is the `imageKey` of one of the signed-in user's words. Malformed, unknown and someone else's keys all get the same `404`. Responses are `Cache-Control: private`, so shared caches do not store them.
- Import: base64 images are decoded and run through the same validation as uploads. A backup file contains no account data (no email, no password hash).

## Secrets and configuration
- `.env` is gitignored, and only `.env.example` is committed. The local database credentials in Docker Compose are development-only.
- The seed account (`demo@example.test` / `demo-password-123` unless `SEED_USER_EMAIL` / `SEED_USER_PASSWORD` are set) is public, throwaway development data: `db:seed` refuses production and `*_test` databases.
- Certificates (`*.pem`, `certs/`) are gitignored.

## Optional HTTPS
When both `HTTPS_CERT_PATH` and `HTTPS_KEY_PATH` are set, `server.ts` starts `node:https` with those files. `envSchema.ts` requires both or neither, and `server.ts` exits with a clear message if a file cannot be read. See [local-setup.md](local-setup.md#optional-https).

## Dependencies
- Run `npm audit` after every install. High or critical findings must be fixed or documented in [dependencies.md](dependencies.md) with a justification.
- Prefer an `overrides` entry pinned to a patched version in the same major over `npm audit fix --force` (which may downgrade majors).
