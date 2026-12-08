# Backend Dependencies

Installed in Phase 1 (2026-12-01). Exact resolved versions are in `package-lock.json`. Before adding a package, confirm the standard library or an existing dependency cannot do the job, check its peer and engine ranges against the constraints below, and add a row here.

User accounts and sessions (2026-12-07) added **no dependency**: passwords, tokens and hashes use `node:crypto`, and the session cookie is read and written by hand (see "Deliberately not used"). Sign in with Google (2026-12-08) also added **no dependency**: ID tokens are verified with `node:crypto` (`createPublicKey` from a JWK, `verify` with RSA-SHA256) and Node's global `fetch` for Google's keys (`modules/auth/googleVerifier.ts`).

## Runtime
| Package | Version | Purpose | Why this one |
|---|---|---|---|
| `express` | ^5.3.0 | HTTP server and routing | Required by spec. v5 forwards async errors natively, so no wrapper is needed |
| `@prisma/client` | 7.10.1 (exact) | Type-safe DB client | Required ORM |
| `@prisma/adapter-pg` | 7.10.1 (exact) | Prisma 7 driver adapter for PostgreSQL | Prisma 7 requires a driver adapter |
| `pg` | ^8.23.1 | PostgreSQL driver used by the adapter | Standard Node PostgreSQL driver |
| `zod` | ^4.6.7 | Validation of env, requests and import files | One validation library; typed inference; also used by the WebApp |
| `multer` | ^2.5.0 | `multipart/form-data` parsing (image, import file) | The maintained Express upload middleware (v2 fixed earlier CVEs) |
| `cors` | ^2.8.6 | CORS allowlist | Standard Express middleware |
| `helmet` | ^8.3.0 | Security headers | Standard Express hardening |
| `pino` | ^10.4.0 | Structured logging | Fast, JSON logs, child loggers per request |
| `pino-http` | ^11.0.0 | Request logging and request IDs | Pairs with pino; adds `req.log` |

## Development
| Package | Version | Purpose |
|---|---|---|
| `prisma` | 7.10.1 (exact) | CLI: migrations, generate, studio, seed |
| `typescript` | ~6.0.3 | Compiler (see constraint below) |
| `tsx` | ^4.23.15 | Run/watch TS in development without a build step |
| `vitest` | ^5.1.2 | Unit and integration test runner |
| `supertest` (+ `@types/supertest`) | ^7.3.2 | In-process HTTP integration tests |
| `eslint`, `@eslint/js`, `typescript-eslint`, `globals` | ^10.16 / ^10.0 / ^8.74 / ^17.15 | Linting with type-aware rules |
| `eslint-config-prettier`, `prettier` | ^10.1.9 / ^3.10.1 | Formatting; disables ESLint rules that conflict with Prettier |
| `pino-pretty` | ^13.2.0 | Human-readable logs in development only |
| `@types/node` (^22), `@types/express`, `@types/multer`, `@types/cors`, `@types/pg` | — | Type definitions; `@types/node` tracks the Node 22 runtime |

## Version constraints (read before upgrading)
- **Node.js ≥ 22.12** (`engines`): required by Prisma 7, Vite/Vitest, ESLint 10. The developer machine runs 22.14.
- **TypeScript stays on 6.0.x.** `typescript-eslint@8.74` supports `>=4.8.4 <6.1.0`. TypeScript 7 (the native compiler) is published but unsupported by typescript-eslint, so upgrade only when that peer range allows it.
- **Prisma is pinned exactly and must move in lockstep:** `prisma`, `@prisma/client` and `@prisma/adapter-pg` always share one version. On 2026-12-01 npm's `latest` tag pointed at `8.0.0-rc.36` (a release candidate), so 7.10.1 is the newest stable. Do not install the RC.
- **`overrides.effect: ^3.22.5`.** `prisma@7.10.1 → @prisma/config` pulls `effect@3.20.0`, which has a high-severity ReDoS advisory (GHSA-7589-6fvf-x4pw). It is CLI-only and not in the runtime path, but it is overridden to the patched 3.x anyway. `npm audit fix --force` would have downgraded Prisma to v6. Remove the override once Prisma depends on a patched `effect`. Verified: `npx prisma --version` works with the override.

## Deliberately not used
| Not used | Instead |
|---|---|
| `bcrypt`, `argon2` | `crypto.scrypt` from `node:crypto` for passwords. Memory-hard, built in, no native build step; the cost parameters are stored inside each hash |
| `google-auth-library`, `jose`, `passport` | `modules/auth/googleVerifier.ts` (about 150 lines on `node:crypto`): one algorithm (RS256) and one issuer set are all this app needs. Revisit if more identity providers are added |
| `jsonwebtoken` / JWT | Opaque random session tokens (`randomBytes`) hashed with `createHash('sha256')` in a `sessions` table, so logout and expiry are enforced by the server |
| `cookie-parser`, `express-session` | `modules/auth/cookies.ts` (about 20 lines for one `Cookie` header parser and one `Set-Cookie` serializer) |
| `express-rate-limit` | Not added: login rate limiting is a known limit, see [security.md](security.md#authentication-and-sessions) |
| `dotenv` | Node's built-in `--env-file-if-exists=.env` in npm scripts |
| `nodemon`, `ts-node` | `tsx watch` |
| `express-async-handler` / async wrappers | Express 5 native promise handling |
| `file-type` | A small magic-byte check for the 4 allowed image formats |
| `archiver` / ZIP libraries | Images are embedded as base64 in the JSON export |
| `jest` | Vitest (ESM/TS without a transform setup; same runner as the WebApp) |
| `uuid` | Prisma `uuid(7)` for IDs; `crypto.randomUUID()` / Prisma for image keys |
