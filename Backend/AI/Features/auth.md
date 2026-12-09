# Feature: Accounts and Sessions

**Status:** ✅ Implemented (2026-12-07) · Rules: [security.md](../Rules/security.md#authentication-and-sessions)

Code: `src/modules/auth/` (`auth.routes.ts`, `auth.controller.ts`, `auth.service.ts`, `auth.repository.ts`, `auth.schemas.ts`, `password.ts`, `googleVerifier.ts`, `sessionToken.ts`, `sessionCookie.ts`, `cookies.ts`), `src/middleware/requireAuth.ts`, `src/middleware/originCheck.ts`, `src/shared/http/currentUser.ts`.

## Requirements
- Several people can use the same installation, each with their own vocabulary, settings, review history and statistics. Nobody can read or change another account's data.
- Sign up and sign in with an email and a password, or with a Google account ([Sign in with Google](#sign-in-with-google)). The session lives in a cookie the browser keeps, so the WebApp sends no tokens by hand.
- Data saved before accounts existed is not lost: the first account adopts it (see [Legacy data adoption](#legacy-data-adoption)).

Out of scope (deliberate limits): login rate limiting or lockout, password reset, email verification, account deletion endpoint, a "remember me" option, a list of the user's other devices/sessions.

## Endpoints
All under `/api/v1/auth`. Only `/auth/me` needs a session. Bodies are JSON; errors use the [envelope](../Rules/api.md#response-envelope).

| Method & path | Success | Errors |
|---|---|---|
| `POST /auth/register` `{ email, password }` | `201 { data: { id, email } }` + `Set-Cookie` (signed in) | `400 VALIDATION_FAILED` · `409 EMAIL_TAKEN` |
| `POST /auth/login` `{ email, password }` | `200 { data: { id, email } }` + `Set-Cookie` | `400 VALIDATION_FAILED` · `401 INVALID_CREDENTIALS` |
| `POST /auth/google` `{ credential }` | `200 { data: { id, email } }` + `Set-Cookie` (signs in, creating the account on first use) | `400 VALIDATION_FAILED` · `401 GOOGLE_TOKEN_INVALID` · `403 GOOGLE_EMAIL_UNVERIFIED` · `409 EMAIL_TAKEN` · `503 GOOGLE_NOT_CONFIGURED` |
| `POST /auth/logout` | `204`, cookie cleared | none: always `204` |
| `GET /auth/me` | `200 { data: { id, email } }` | `401 UNAUTHENTICATED` |

```jsonc
// POST /auth/register  { "email": "  Ann@Example.com ", "password": "correct horse battery" }
// → 201, Set-Cookie: eh_session=<token>; Max-Age=2592000; Path=/api/v1; HttpOnly; SameSite=Lax
{ "data": { "id": "0193…", "email": "ann@example.com" } }

// POST /auth/login with a wrong password OR an unknown email → 401, identical body
{ "error": { "code": "INVALID_CREDENTIALS", "message": "Email or password is incorrect" } }

// POST /auth/register with an email that exists (any letter case) → 409
{ "error": { "code": "EMAIL_TAKEN", "message": "An account with this email already exists" } }

// Any protected route without a valid session → 401 (and a stale cookie is cleared)
{ "error": { "code": "UNAUTHENTICATED", "message": "Sign in to continue" } }
```

### Input rules (`auth.schemas.ts`)
| Field | Register | Login |
|---|---|---|
| `email` | Trimmed, lower-cased, valid email, ≤ `EMAIL_MAX_LENGTH` (254) | Same normalization and format |
| `password` | `PASSWORD_MIN_LENGTH` (8) … `PASSWORD_MAX_LENGTH` (128) characters, **not** trimmed | 1 … 128 only |

Login checks only the upper bound so a failed login never reveals the password policy, and an older, shorter password keeps working if the policy tightens. The 128 cap stops a huge password from burning CPU in scrypt. Unknown body keys are stripped.

The response never contains the password or its hash.

## Sign in with Google
Register and login are one action: `POST /auth/google` signs the person in and creates the account on first use. The WebApp's Google button gives the browser an **ID token** (`credential`); the API verifies it and starts the same cookie session as a password login (`startSession`), so everything after sign-in is unchanged.

```text
credential ─► googleVerifier.verify ─► find user by google_sub ─ found ───────────────────► session
                                     └ not found ─► email_verified? ─ no ─► 403 GOOGLE_EMAIL_UNVERIFIED
                                                    └ yes ─► user with this email? ─ yes, no google_sub ─► link ─► session
                                                                                   ├ yes, other google_sub ─► 409 EMAIL_TAKEN
                                                                                   └ no ─► create (password_hash NULL) ─► session
```

- **Verification** (`googleVerifier.ts`, Node standard library, no package): RS256 signature against Google's published keys (`GOOGLE_JWKS_URL`, cached by `Cache-Control: max-age`, one request shared by simultaneous sign-ins, at most one refetch per `GOOGLE_JWKS_MIN_REFETCH_MS` for an unknown key id); the algorithm is pinned to RS256 (`none` and symmetric algorithms are refused); `iss` is a Google issuer; `aud` equals `GOOGLE_CLIENT_ID`; `exp`/`iat` with `GOOGLE_CLOCK_SKEW_SECONDS` leeway; `sub` and `email` present. Any token problem is `401 GOOGLE_TOKEN_INVALID`; the reason is logged, never returned, and the token is never logged. A failure to fetch Google's keys is a `500`, never a pass.
- **Identity** is Google's `sub` (stored in `users.google_sub`, unique), not the email: the account is still found if the person changes their Google email.
- **Same email as a password account:** linked automatically **only if Google says `email_verified`**; otherwise `403 GOOGLE_EMAIL_UNVERIFIED` and nothing is linked or created. After linking, both the password and Google work. An account already linked to a *different* Google identity is never taken over (`409 EMAIL_TAKEN`).
- **A Google-created account has no password** (`password_hash` NULL). Password login for it always fails with `INVALID_CREDENTIALS` (the decoy hash runs, so the response is identical to an unknown email). Registering a password for an email a Google account already uses is `EMAIL_TAKEN`.
- **First account:** created inside the same registration transaction (`createUser`), so on a database with pre-existing data the first Google account adopts it too ([Legacy data adoption](#legacy-data-adoption)). A simultaneous first sign-in of the same person hits the unique constraint, and the service looks again once.
- **Switched off without `GOOGLE_CLIENT_ID`:** the endpoint answers `503 GOOGLE_NOT_CONFIGURED`; password accounts are unaffected.
- **Known limits:** like login, this endpoint has no rate limiting. No `nonce` is used: replay of a stolen ID token is bounded by its short `exp` and by `originCheck`; revisit together with rate limiting.

## Passwords (`password.ts`)
- Node's built-in `crypto.scrypt`: `N = 16384`, `r = 8`, `p = 1`, 64-byte key, 16-byte random salt (constants in `config/constants.ts`).
- Stored as `scrypt$N$r$p$<salt base64>$<hash base64>`. The parameters travel with each hash, so raising the cost later does not invalidate existing passwords.
- Comparison is `timingSafeEqual`. A malformed stored hash simply does not match.
- Login for an **unknown** email still verifies the password against a decoy hash (a real scrypt hash of a random password, computed once), so response time does not reveal whether the email exists. The error is the same `INVALID_CREDENTIALS` for both cases.

## Session lifecycle
```text
register / login ──► random token (32 bytes, base64url) ──► cookie in the browser
                     └─► sessions row: SHA-256 hex of the token, expires_at, last_used_at
every protected request ─► cookie → hash → sessions row ─► user
       expired  → row deleted, cookie cleared, 401
       idle ≥ 1 day → expires_at and last_used_at extended, cookie re-sent (sliding)
logout ─► row deleted, cookie cleared (204, also when there was no session)
```
- **Cookie:** name `SESSION_COOKIE_NAME` (default `eh_session`), `HttpOnly`, `SameSite=Lax`, `Path=/api/v1`, `Max-Age` = remaining lifetime, `Secure` when `NODE_ENV=production` or HTTPS is configured. It is not `Secure` over plain HTTP, because browsers would drop it ([local-setup.md](../Rules/local-setup.md#using-the-app-from-another-device)).
- **Storage:** only the SHA-256 hash of the token is stored (`sessions.token_hash`, unique), so reading the database does not yield a usable session. A fast hash is enough because the token already has 256 bits of entropy.
- **Lifetime:** `SESSION_TTL_DAYS` (default 30, 1 … 365) from the last extension. A session used after being idle for `SESSION_REFRESH_INTERVAL_MS` (1 day) or more is extended and the cookie refreshed, so an active user stays signed in and a busy page does not write on every request.
- **Several sessions** per account can exist at once (one per sign-in). Logout ends only the session of the cookie that sent it.
- Deleting a user row deletes its sessions and all its data (`ON DELETE CASCADE`). There is no API for it yet.

## Where the checks run
`createApiRouter` in `src/app.ts` fixes the order: [`originCheck`](../Rules/security.md#csrf) → `/health` (public) → `/auth/*` (public, except `/auth/me`) → **`requireAuth`** → every data module. `requireAuth` resolves the cookie to a user and stores it for the request (`shared/http/currentUser.ts`); handlers read it with `getUserId(res)` and pass `userId` as the first argument to services and repositories. See [architecture.md](../Rules/architecture.md#authentication-and-per-user-data).

Because `requireAuth` sits in front of the data routers, an unauthenticated request to an unknown `/api/v1/...` path answers `401`, not `404`.

## Legacy data adoption
Rows that existed before accounts (vocabularies, review submissions, the settings row) have `user_id IS NULL`. Every query filters by `user_id`, so such rows are invisible to everyone until adopted.
- The **first account ever registered** (the `users` table is empty) adopts all of them in the same transaction that creates the user. Registration is serialized with `pg_advisory_xact_lock(REGISTRATION_ADVISORY_LOCK_ID)`, so two simultaneous first sign-ups cannot both claim them.
- Later accounts start empty. Unowned rows that appear after the first account exists (for example inserted by hand) stay unowned and invisible.
- The `user_id` columns are nullable only for this reason ([database.md](../Rules/database.md#users-and-ownership)).
- The development seed leaves unowned rows alone: with legacy rows and no account yet it skips, so the first real registration can adopt them ([local-setup.md](../Rules/local-setup.md#development-seed-account)).

## Code map
`auth.routes.ts` (URL → controller) · `auth.controller.ts` (cookie and envelope handling) · `auth.service.ts` (register, login, loginWithGoogle, logout, authenticate; clock injected) · `auth.repository.ts` (the only Prisma access: users, sessions, adoption transaction) · `auth.schemas.ts` · `password.ts` · `googleVerifier.ts` (ID-token verification; `fetch` and clock injected) · `sessionToken.ts` · `sessionCookie.ts` · `cookies.ts` (hand-written `Cookie` parser and `Set-Cookie` serializer, RFC 6265 subset; no `cookie-parser` dependency, see [dependencies.md](../Rules/dependencies.md#deliberately-not-used)).

## WebApp
Screens, redirects, 401 handling and language behaviour on the client: [WebApp/AI/Features/auth.md](../../../WebApp/AI/Features/auth.md).

## MobileApp
The Android app uses the same endpoints and the same cookie, kept by the phone's native cookie store: [MobileApp/AI/Features/auth.md](../../../MobileApp/AI/Features/auth.md), [networking-and-auth.md](../../../MobileApp/AI/Rules/networking-and-auth.md).

## Tests
- Unit (next to the code): `auth.schemas.test.ts`, `auth.service.test.ts` (register, login, decoy hash, logout, expiry, sliding extension, Google sign-in: create, repeat, link, unverified email, other Google identity, creation race, password-less login refused), `googleVerifier.test.ts` (real RSA signatures with a local key pair and a fake key endpoint: valid token, forged signature, tampered payload, wrong audience/issuer, expiry and skew, `alg` none/HS256/RS512, malformed tokens, key caching, rotation, simultaneous requests, key fetch failure), `password.test.ts`, `sessionToken.test.ts`, `cookies.test.ts`, and `middleware/requireAuth.test.ts`, `middleware/originCheck.test.ts`.
- Integration: `auth.int.test.ts` (register sets an HttpOnly cookie and never returns the password; hash and token stored, never the raw values; `EMAIL_TAKEN` in any letter case; first account adopts legacy rows and a later one does not; wrong password and unknown email answer identically; `me`; logout invalidates the cookie on the server and is idempotent; expired session rejected, cookie cleared, row deleted; idle session extended and cookie refreshed; garbage cookie; deleting a user removes its sessions; `/health` public and every data route protected; CORS credentials; foreign-origin `403` even with a valid session). `POST /auth/google` (the real app with a fake verifier, see `googleCredential` in `tests/integration/support/testContext.ts`): create, repeat sign-in, link with data kept, unverified email, other Google identity, forged token, Google-only account refuses password login, legacy-data adoption, simultaneous first sign-ins, validation, foreign origin, `503` when not configured. Cross-account behaviour: `isolation.int.test.ts` ([testing.md](../Rules/testing.md#integration-harness-testsintegrationsupport)).

## Decisions log
- 2026-12-07: Cookie session with a server-side `sessions` table, not a JWT: logout and expiry are enforced by the server, and the token can be revoked by deleting a row.
- 2026-12-07: Passwords use Node's `scrypt`, and cookies are parsed by hand, so accounts add **no** npm dependency.
- 2026-12-07: `INVALID_CREDENTIALS` is the same for a wrong password and an unknown email, with a decoy hash against timing differences. Registration still reveals that an email is taken (`EMAIL_TAKEN`): a known limit; hiding it would need email verification.
- 2026-12-07: Sessions are sliding (extended when idle ≥ 1 day) with a 30-day default lifetime, configurable by `SESSION_TTL_DAYS`.
- 2026-12-07: A word, image or result owned by someone else answers exactly like a missing one (`404`, never `403`), so nothing reveals what other accounts contain.
- 2026-12-07: The first account adopts legacy unowned rows so an existing installation keeps its data.
- 2026-12-08: Sign in with Google added (Google Identity Services button → ID token → `POST /auth/google`), replacing "OAuth/social login" as out of scope. Decisions: one endpoint for register and login; an existing password account with the same **verified** email is linked automatically; verification uses Node's standard library only (no `google-auth-library`/`jose`); `users.password_hash` became nullable and `users.google_sub` was added (migration `20261208100000_add_google_sign_in`). Authorization-code redirect flow not built (no callback route, no `state`).
- 2026-12-08: Native clients (MobileApp) use the same HttpOnly cookie session: **no backend change**. React Native sends no `Origin` header, which `originCheck` already accepts, and CORS does not apply to native requests. Google sign-in from Android must request the ID token for the **Web** client ID (`webClientId` = `GOOGLE_CLIENT_ID`) so the audience check passes; the Android OAuth client only identifies the app to Google.
- 2026-12-07: Known limits, not built: login rate limiting or lockout, password reset, email verification, account deletion endpoint, "remember me", multi-device session list.
