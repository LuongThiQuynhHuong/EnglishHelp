# Backend Architecture

## Responsibilities
The backend is the **authoritative** owner of:
- accounts, sessions and the ownership of every record (PostgreSQL),
- all persistent data (PostgreSQL), one account's data kept apart from another's,
- vocabulary validation, search and image lifecycle,
- review word selection, answer checking, scoring and statistics updates,
- settings, and JSON import/export.

Clients (today the WebApp, later possibly a mobile app) only render data and hold transient UI state. Every endpoint must make sense to a client other than the WebApp.

## Layers
```text
HTTP request
  → middleware (helmet, cors, pino-http, JSON parser with size limit)
  → API router: originCheck → /health, /auth (public) → requireAuth → data routers (multipart parsers with size limits)
  → routes        modules/<feature>/<feature>.routes.ts       map URL + method → controller, attach validation
  → controllers   modules/<feature>/<feature>.controller.ts   HTTP only: read validated input, call service, send envelope
  → services      modules/<feature>/<feature>.service.ts      business logic and transactions; no req/res, no Express types
  → repositories  modules/<feature>/<feature>.repository.ts   the ONLY place that calls Prisma for that model
  → PostgreSQL
Errors thrown anywhere → AppError → errorHandler middleware → { error: { code, message, details } }
```

| Layer | May depend on | Must not |
|---|---|---|
| routes | controllers, middleware, schemas | contain logic |
| controllers | services, mappers | call Prisma, hold business rules |
| services | repositories, pure domain modules, `ImageStorage`, other services | import `express`, read `process.env` |
| repositories | Prisma client | make business decisions (they may filter or sort as instructed); run a query without `userId` for user data |
| pure domain modules | nothing stateful | do I/O (DB, disk, clock or random number generator unless injected) |

**Pure domain modules** contain the rules worth unit-testing without a database: `review/selection.ts`, `review/scoring.ts`, `review/answerNormalization.ts`, `backup/backupSchema.v1.ts`, `backup/duplicateDetection.ts`. Services gather the data and pass it in; these modules return decisions. Time and randomness are passed in as parameters, so tests stay deterministic.

## Folder structure
```text
Backend/
├── docker-compose.yml          PostgreSQL 18 (dev + test DB), bound to 127.0.0.1
├── docker/postgres/init/       first-start SQL (creates englishhelper_test)
├── prisma.config.ts            Prisma 7 CLI config: schema, migrations, seed, datasource URL
├── prisma/
│   ├── schema.prisma
│   ├── migrations/             committed SQL (init includes hand-written CHECK constraints)
│   └── seed.ts                 optional development data: a demo account + 13 words (idempotent)
├── src/
│   ├── server.ts               COMPOSITION ROOT: reads env, creates logger + Prisma, HTTP/HTTPS, shutdown
│   ├── app.ts                  createApp({ config, logger, prisma }): no listening, no env access
│   ├── config/                 envSchema.ts (pure, tested), env.ts (loads it), constants.ts
│   ├── lib/                    prisma.ts (createPrismaClient factory), logger.ts (createLogger)
│   ├── generated/prisma/       Prisma-generated client (gitignored; postinstall/build regenerate)
│   ├── middleware/             errorHandler, notFound, originCheck (CSRF), requireAuth (session → user), fileUpload (multer, memory storage; images and backup files)
│   ├── shared/
│   │   ├── errors/             errorCodes, AppError, toAppError, databaseErrors
│   │   └── http/               response (sendData/sendError), validation (withValidation), currentUser (getUserId)
│   └── modules/
│       ├── health/             repository, service, routes
│       ├── auth/               routes, controller, service, repository, schemas, password (scrypt), session token + cookie helpers
│       ├── vocabulary/         routes, controller, service (incl. image lifecycle), repository, schemas, mapper
│       ├── images/             ImageStorage interface, LocalImageStorage, validation, GET /images route
│       ├── review/             selection, answerNormalization, scoring (pure) + schemas, repository, service, mapper, controller, routes
│       ├── settings/           repository, schemas, routes (GET/PATCH /settings; no service: nothing to orchestrate)
│       ├── statistics/         repository, service, routes (GET /statistics/overview)
│       └── backup/             backupSchema.v1, duplicateDetection (pure) + repository, service, routes
├── tests/integration/          *.int.test.ts + support/ (globalSetup, testContext, testDatabaseUrl)
├── tests/fixtures/             test-only data (e.g. signature-only image bytes)
└── storage/images/             default IMAGE_STORAGE_DIR (gitignored user data)
```
A module only contains the files it needs. Unit tests sit next to the file they test (`selection.test.ts`). A route file may hold a trivial handler (like `health.routes.ts`); add a `*.controller.ts` once handlers do more than map a service result to HTTP.

## Composition and dependency injection
- **Only `server.ts` reads `env`.** It creates the logger (`createLogger`), the single Prisma client (`createPrismaClient`) and the image storage (`createLocalImageStorage`), then passes them to `createApp({ config, logger, prisma, imageStorage })`.
- `createApp` wires each module: repository(prisma) → service(repository, …) → router(service). Modules export factory functions (`createXRepository`, `createXService`, `createXRouter`), never singletons, so tests can substitute any layer.
- Importing `config/env.ts` from anywhere else is a bug: it would make the module unusable in tests and exit the process on a missing variable.

## Request validation pattern
Routes wrap handlers with `withValidation({ params?, query?, body? }, handler)` from `shared/http/validation.ts`. The handler receives typed, Zod-parsed input. On failure, the request ends with `400 VALIDATION_FAILED` and every issue is listed ([api.md](api.md#response-envelope)). This is not a middleware that rewrites `req.query`, because Express 5 makes `req.query` read-only.

## Key design decisions
| # | Decision | Why |
|---|---|---|
| B1 | Feature modules (`modules/<feature>/`) with route/controller/service/repository files | Small, discoverable files; each layer is replaceable and testable |
| B2 | `createApp({ config, logger, prisma })` factory; `server.ts` is the only composition root | Integration tests mount the real app in-process against the test DB (or an unreachable one) |
| B3 | Express 5 | Rejected promises from async handlers reach the error middleware natively, so no wrapper is needed |
| B4 | Zod validates env, params, query, body and import files | One validation library, typed output, consistent error details |
| B5 | Stable error codes, no user-facing prose | The WebApp localizes; future clients can too ([api.md](api.md)) |
| B6 | UUIDv7 primary keys, `timestamptz(3)`, UTC | Globally unique and time-ordered; import/export keeps IDs across machines |
| B7 | `ImageStorage` interface with a local-disk implementation | The spec asks for cloud storage or online image search later; services never touch `fs` directly ([images](../Features/images.md)) |
| B8 | Review sessions are **not** stored; the client sends a `submissionId` used as an idempotency key | Session state stays in the frontend (spec), while duplicate submissions cannot double-count ([review](../Features/review.md)) |
| B9 | The selection endpoint omits the English word; the submission response returns it | The answer stays hidden until submission by construction |
| B10 | Groups are computed on every request, never stored | Spec requirement; adding words shifts groups predictably |
| B11 | HTTP on `127.0.0.1` by default; optional HTTPS via cert paths in env | Local API ([security.md](security.md), [local-setup.md](local-setup.md)). Since 2026-12-07 it is no longer unauthenticated: see B14 |
| B12 | The API starts even when PostgreSQL is down; `/health` and data endpoints return `503` until it is back | Clients show "unavailable + Retry"; no restart is needed once the DB returns |
| B13 | Statistics invariants are also DB CHECK constraints | Defense in depth: a bug or a bad import cannot corrupt counters |
| B14 | Accounts with a cookie session; `requireAuth` in front of every data router; every repository method takes `userId` first (2026-12-07) | Per-user data without changing the layers. Another user's record answers like a missing one (`404`) ([auth.md](../Features/auth.md)) |
| B15 | `user_id` columns are nullable; the first registered account adopts unowned rows (2026-12-07) | Installations with data from before accounts keep it; unowned rows are invisible to every query until adopted ([database.md](database.md#users-and-ownership)) |

## Authentication and per-user data
- **Order** in `createApiRouter` (`src/app.ts`): `originCheck` → `/health` (public) → `/auth/*` (public, except `/auth/me`) → `requireAuth` → `/vocabularies`, `/images`, `/settings`, `/review`, `/statistics`, `/backup`. Whatever is mounted after `requireAuth` can assume a user. Consequence: an unauthenticated request to an **unknown** `/api/v1` path is `401`, not `404`.
- `requireAuth` reads the session cookie, resolves it through `AuthService.authenticate`, and stores `{ id, email }` for the request. Handlers read it with `getUserId(res)` (`shared/http/currentUser.ts`); calling it on a route without `requireAuth` is a wiring bug and throws.
- **Every** repository and service method for vocabulary, review, settings, statistics and backup takes `userId` as its first argument, and every query includes it. Never fetch user data by `id` alone: use `where: { userId, id }` so a foreign record is simply not found. The review and image-ownership checks follow the same rule ([review.md](../Features/review.md), [images.md](../Features/images.md)).
- The auth module (`modules/auth/`) is the only place that sees password hashes and session tokens. Contracts, session lifecycle and legacy-data adoption: [auth.md](../Features/auth.md). Threat model and limits: [security.md](security.md#authentication-and-sessions).
- `createApp` receives `sessionTtlDays`, `sessionCookieName` and `secureCookies` through `config`, so tests can run with a fixed cookie name and no `Secure` flag.

## Error flow
1. `withValidation` turns Zod failures into `AppError('VALIDATION_FAILED', …, { issues })`.
2. Services throw `new AppError(code, message?, details?)`. The HTTP status comes from the code (`shared/errors/errorCodes.ts`).
3. `toAppError` (`shared/errors/toAppError.ts`) normalizes everything else:
   - body-parser `entity.too.large` → `413 PAYLOAD_TOO_LARGE`
   - `entity.parse.failed` → `400 MALFORMED_JSON`
   - database connectivity errors → `503 DATABASE_UNAVAILABLE` (`databaseErrors.ts` matches Prisma's structured `driverAdapterError.cause.kind` and `P1xxx` codes, never message text)
   - anything else → `500 INTERNAL_ERROR` with a generic message; the original error is kept as `cause`
4. Repositories translate *expected* Prisma errors (P2025 not found, P2002 unique conflict) into `null`/`AppError` before they reach the handler.
5. `errorHandler` is the only place that writes error responses. It logs 5xx with the request id and the original cause; 4xx already appear in pino-http's request log line at `warn`.

## Logging
`pino` + `pino-http`. Every request gets an `X-Request-Id` (UUID) response header and a one-line log with id, method, URL, status and duration. Headers and bodies are not logged. Output is pretty in development, silent in tests, and JSON in production.

## Future-proofing without over-engineering
- **Spaced repetition:** selection strategies are pure functions keyed by mode, so adding a mode means one new function plus a schema enum value. `ReviewSubmission.result` keeps per-item outcomes for future scheduling.
- **Authentication:** implemented as planned (2026-12-07): one middleware (`requireAuth`) plus a `userId` column, and the layers stayed the same. Not built: rate limiting, password reset, email verification, account deletion ([auth.md](../Features/auth.md)).
