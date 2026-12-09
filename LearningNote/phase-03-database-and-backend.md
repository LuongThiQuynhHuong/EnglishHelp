# Phase 3 — Database and backend foundation

**Goal:** PostgreSQL in Docker, the Prisma schema and first migration, the Express app with logging and central error handling, `/health`, a seed script, and the integration-test harness.

## What you learn
1. **Docker Compose for local databases:** one command starts PostgreSQL with a dev and a test database, bound to `127.0.0.1` only.
2. **Prisma schema + migrations:** the schema describes tables; migrations are versioned SQL. Rules Prisma cannot express (CHECK constraints) are written by hand in the migration.
3. **The database protects its own data:** `correct + incorrect = reviewCount` is enforced by PostgreSQL, so even buggy code cannot corrupt statistics.
4. **Composition root + app factory (dependency injection):** `server.ts` creates the real logger, database client and storage; `createApp(...)` only *receives* them. Tests pass in test versions.
5. **Validated configuration:** environment variables are parsed once with Zod at startup; a bad `.env` stops the process with a clear message.
6. **Errors with stable codes:** services throw `AppError('VOCABULARY_NOT_FOUND')`; one error handler turns every error into the same JSON shape. Clients translate codes; the API never sends user prose.
7. **Structured logs with request ids:** each request gets an `X-Request-Id` that appears in the log line.
8. **Integration tests on a real database,** with guards that make it impossible to run them against real data.

## Where to see it
| Knowledge | Code example | Look for |
|---|---|---|
| Database bound to your machine only | [docker-compose.yml:20](../Backend/docker-compose.yml#L20) | `127.0.0.1:5432` |
| Schema | [schema.prisma:60](../Backend/prisma/schema.prisma#L60) | `model Vocabulary`, `uuid(7)`, `Timestamptz(3)` |
| Hand-written CHECK constraints | [migration.sql:58](../Backend/prisma/migrations/20261201161501_init/migration.sql#L58) | `vocabularies_counts_consistent_check` |
| Prisma CLI reads `.env` | [prisma.config.ts:19](../Backend/prisma.config.ts#L19) | `process.loadEnvFile` |
| Composition root | [server.ts:31](../Backend/src/server.ts#L31) | The only place that reads `env` and builds real dependencies |
| App factory | [app.ts:88](../Backend/src/app.ts#L88) | `createApp(dependencies)`; middleware order |
| Request ids in logs | [app.ts:108](../Backend/src/app.ts#L108) | `pinoHttp` + `genReqId` |
| Validated env | [envSchema.ts:29](../Backend/src/config/envSchema.ts#L29), [env.ts:13](../Backend/src/config/env.ts#L13) | Defaults, "both or neither" rule, fail-fast exit |
| Error codes → status | [errorCodes.ts:6](../Backend/src/shared/errors/errorCodes.ts#L6) → [AppError.ts:11](../Backend/src/shared/errors/AppError.ts#L11) → [toAppError.ts:9](../Backend/src/shared/errors/toAppError.ts#L9) → [errorHandler.ts:13](../Backend/src/middleware/errorHandler.ts#L13) | One error shape for everything |
| "Database down" detection | [databaseErrors.ts:24](../Backend/src/shared/errors/databaseErrors.ts#L24) | Matching structured fields, not message text |
| Fail fast when PostgreSQL is unreachable | [prisma.ts:15](../Backend/src/lib/prisma.ts#L15) | `connectionTimeoutMillis` |
| Test harness | [testContext.ts:75](../Backend/tests/integration/support/testContext.ts#L75), [testContext.ts:116](../Backend/tests/integration/support/testContext.ts#L116) | Real app + test DB + temp image folder; `resetDatabase` |
| Guards against wiping real data | [testDatabaseUrl.ts:25](../Backend/tests/integration/support/testDatabaseUrl.ts#L25), [seed.ts:140](../Backend/prisma/seed.ts#L140) | Tests need `*_test`; the seed refuses `*_test` |

## Problems we hit, and how we solved them
| Symptom | Cause | Fix | Lesson |
|---|---|---|---|
| With the database stopped, the API answered 500 instead of 503 | Prisma 7 with the pg driver adapter reports "unreachable" differently from older Prisma: `meta.driverAdapterError.cause.kind` | `isDatabaseUnavailableError` checks those fields and the P1xxx codes; the shapes were captured by actually stopping the DB | Never guess an error's shape: trigger it, inspect it, then write the test with that shape |
| Every request failed with `P1001` one morning | Docker Desktop was not running after a reboot | Start Docker Desktop (enable "Start when you sign in") | Read the code: P1001 = "can't reach database server" |
| Smoke test failed with `EADDRINUSE` | Your own dev server already used port 3000 | Smoke tests run on `PORT=3100` | Check what is listening before blaming the code |
| A smoke-test request created a garbage word | PowerShell piping added a byte order mark (BOM) to the JSON body | Use `Invoke-RestMethod`/`curl` with proper bodies; deleted the stray row | Text encoding is part of the data; BOMs are invisible |
| Risk: tests or seed touching real data | One wrong env var | Name-based guards (`*_test`) in both directions | Make the dangerous mistake impossible, not just unlikely |

**Try it:**
- Run `npm run db:studio` and browse the tables.
- Stop the database (`npm run db:down`) while the API runs, then open `/api/v1/health`. Start it again (`npm run db:up`). Did the API need a restart?
- In `psql` or Studio, try to set `correct_count = 5` on a word with `review_count = 0`. What does PostgreSQL say?

---

← [Phase 2 — Tooling, theme, i18n, navigation](phase-02-tooling-theme-i18n.md) · [Index](README.md) · [Phase 4 — A complete CRUD feature](phase-04-crud-feature.md) →
