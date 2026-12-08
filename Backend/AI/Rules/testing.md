# Backend Testing

Tooling: **Vitest** (unit and integration) and **Supertest** (HTTP against `createApp()` in-process).
- `npm test` runs unit tests (`vitest.config.ts`: `src/**/*.test.ts`, Node environment, `NODE_ENV=test`). No database needed.
- `npm run test:integration` runs `tests/integration/**/*.int.test.ts` (`vitest.integration.config.ts`). It needs PostgreSQL running (`npm run db:up`).

## Integration harness (`tests/integration/support/`)
| File | Role |
|---|---|
| `testDatabaseUrl.ts` | Resolves `TEST_DATABASE_URL` (shell, then `.env`) and **refuses any database whose name does not end in `_test`** |
| `globalSetup.ts` | Runs once: `prisma migrate deploy` against the test DB |
| `testContext.ts` | `createTestContext(url?)` builds the real `createApp()` with a Prisma client on the test DB (or any URL, e.g. an unreachable one) and a **temporary image folder** (64 KB image limit, 1 MB backup limit). It also provides `storedImages()`, `clearImages()` and `dispose()` (disconnects and deletes the folder). The test app uses cookie name `TEST_SESSION_COOKIE_NAME` (`eh_test_session`), a 30-day session and no `Secure` flag. `resetDatabase(prisma)` runs `TRUNCATE TABLE users CASCADE`, which empties every table that references users (including unowned rows). There is no default settings row any more: settings are created per user on first use. `signIn(app, email?, password?)` registers an account through the real API and returns a `TestUser` `{ id, email, password, agent }`, where `agent` is a supertest agent that keeps the session cookie like a browser tab (`TestAgent`) |
| `../fixtures/testImages.ts` | Signature-only JPEG/PNG/GIF/WebP bytes, shared by unit and integration tests |

Pattern for a test file:
```ts
const context = createTestContext();
beforeEach(() => resetDatabase(context.prisma)); // when the file writes data
afterAll(() => context.dispose());               // disconnect + delete temp image folder
const user = await signIn(context.app);          // register + keep the cookie
const response = await user.agent.get('/api/v1/vocabularies');   // supertest, in-process, signed in
const anonymous = await request(context.app).get('/api/v1/health'); // public routes need no sign-in
```
**Ordering rule:** the first account of an empty database adopts rows that have no owner. So call `signIn` **before** inserting rows directly with Prisma, and give those rows `userId: user.id`. A row inserted first, with no owner, is adopted by whoever registers first and then appears in that account's data. Tests of the adoption itself insert unowned rows on purpose (`auth.int.test.ts`).

Current integration coverage: `health.int.test.ts` (200, 503 with an unreachable DB), `http.int.test.ts` (404 envelope, malformed JSON, 1 MB limit, CORS allow/deny/preflight, helmet + request id), `auth.int.test.ts` (see [auth.md](../Features/auth.md#tests): register/login/logout/me, session expiry and extension, legacy adoption, public vs protected routes, CORS credentials, origin check), `isolation.int.test.ts` (two accounts side by side: vocabulary list/search/read/update/delete, images, settings, statistics, review selection and submission incl. replay privacy, backup export/import, account deletion removes only that account's data), `database.int.test.ts` (UUIDv7, defaults, persistence across connections, duplicates allowed, every CHECK constraint), `vocabulary.int.test.ts` (see [vocabulary.md](../Features/vocabulary.md#tests)), `images.int.test.ts` (see [images.md](../Features/images.md#tests)), `review.int.test.ts` (see [review.md](../Features/review.md#tests)), `statistics.int.test.ts` (see [statistics.md](../Features/statistics.md#tests)), `settings.int.test.ts` (see [settings.md](../Features/settings.md#tests)), `backup.int.test.ts` (see [backup.md](../Features/backup.md#tests)), and `journey.int.test.ts`: one signed-in user journey through HTTP only (register, add words + image → group size → review + retry → dashboard → export → wipe → import → re-import), proving the features fit together.

## Test types
| Type | Location | Runs against | Purpose |
|---|---|---|---|
| Unit | `src/**/*.test.ts` next to the source | Nothing external: pure functions, injected fakes | Business rules |
| Integration | `tests/integration/**/*.int.test.ts` | Real PostgreSQL **test database** + temp image directory | REST contract, persistence, transactions |

Unit tests never touch the database, disk, network, real clock or real randomness. Clock and RNG are passed in as parameters.

**Windows note:** run Vitest from PowerShell or the VS Code terminal. From Git Bash, Node can see the working directory with a different drive-letter case (`E:` vs `e:`). Vitest then loads two copies of its runner, and *every* file fails with `Cannot read properties of undefined (reading 'config')`. That error comes from the shell, not the tests.

## Required unit coverage (spec §9)
| Area | Cases |
|---|---|
| Dynamic grouping | Group size from settings; ordering `createdAt ASC, id ASC`; last group smaller; empty vocabulary; group index out of range; groups shift correctly when words are added |
| Random selection | Exactly N results; **no duplicates**; deterministic with a seeded RNG; N = available; N > available rejected |
| Most mistaken | Tier 1 order `incorrectCount DESC, lastReviewedAt ASC, createdAt ASC, id ASC`; tier 2 (never reviewed) after tier 1 in `createdAt ASC, id ASC`; reviewed words with zero mistakes excluded; ties resolved deterministically |
| Newest | `createdAt DESC, id DESC`; quantity limit |
| Answer normalization | Trim; collapse internal whitespace (spaces, tabs); case-insensitive; Unicode NFC; empty/whitespace means skipped |
| Scoring and statistics | Correct/incorrect/skipped counts; percentage = correct ÷ total questions; counter deltas only for answered items; `lastReviewedAt` = injected now |
| Skipped questions | No counter changes; counted in total and skipped |
| Duplicate submission | Same `submissionId` returns the stored result and produces no second set of deltas (unit test of the service with a fake repository; integration test with the real DB) |
| Import schema | Valid v1 file; wrong version; malformed JSON; missing `vocabularies`; per-record invalid fields; inconsistent statistics; invalid base64 image |
| Duplicate import | Duplicate by ID; duplicate by normalized word + Vietnamese meaning against the user's own words **and** within the same file; counts reported. An id used by another account is replaced by a new one |
| Auth | Email normalization and password length limits; scrypt hash format and verification (also a malformed hash); session token generation and hashing; cookie parse/serialize; service register/login/decoy hash/logout/expiry/sliding extension; `requireAuth` and `originCheck` branches |

## Required integration coverage
- ✅ `/health` returns `200` with the DB up, and `503` when the client cannot connect.
- ✅ Vocabulary CRUD and search round-trip through PostgreSQL: pagination meta, search across all three text fields, `404` for unknown IDs, validation error shape.
- ✅ `PATCH` cannot change counters.
- ✅ Image upload, replace and delete: files appear and disappear in the temp storage dir; invalid signatures are rejected.
- ✅ Review: a selection omits `word`; a submission persists counters atomically; resubmitting the same `submissionId` leaves counters unchanged; two concurrent identical submissions → exactly one applied.
- ✅ Accounts: registration signs in with an `HttpOnly` cookie; hashes (never raw values) are stored; wrong password and unknown email look identical; logout invalidates the session on the server; expired sessions are rejected; every data route is `401` without a session; a foreign `Origin` is `403`.
- ✅ Isolation: with two accounts, each sees, searches, scores, exports and serves images for its own data only, and another account's record is `404`.
- ✅ Import/export round trip: export → empty DB → import restores records, statistics and images; a re-import reports every record as duplicate; a malformed file leaves the DB untouched.

## Test database
- Docker Compose creates `englishhelper` (dev) and `englishhelper_test` (tests). `TEST_DATABASE_URL` points to the test DB, and the config sets `DATABASE_URL` to it inside test workers.
- `globalSetup` runs `prisma migrate deploy` once. Files that write data call `resetDatabase` in `beforeEach` (and then `signIn`), so tests never depend on order.
- Integration tests run serially (`fileParallelism: false`) because they share one database.
- Development data is never touched. Verified 2026-12-01: dev row count was unchanged after a full integration run.
- Image storage uses a fresh temp directory per test context, deleted by `dispose()`. The real `storage/images` folder is never touched by tests.

## Rules
- Write a failing test for any bug before fixing it.
- When a business rule changes, update its tests **and** the feature doc in the same change.
- Current totals (2026-12-07): 362 unit tests in 27 files, 178 integration tests in 12 files.
- A new endpoint that touches user data needs an integration test with **two** accounts proving the other account gets `404` (or sees nothing), and one proving it is `401` without a session.
- Test names describe behavior: `it('excludes reviewed words that were never answered incorrectly')`.
- Browser-level end-to-end checks (WebApp ↔ API ↔ DB) are a manual checklist in [WebApp/AI/Rules/testing.md](../../../WebApp/AI/Rules/testing.md#manual-end-to-end-checklist).
