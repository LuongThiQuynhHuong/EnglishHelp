# Backend Testing

Tooling: **Vitest** (unit and integration) and **Supertest** (HTTP against `createApp()` in-process).
- `npm test` runs unit tests (`vitest.config.ts`: `src/**/*.test.ts`, Node environment, `NODE_ENV=test`). No database needed.
- `npm run test:integration` runs `tests/integration/**/*.int.test.ts` (`vitest.integration.config.ts`). It needs PostgreSQL running (`npm run db:up`).

## Integration harness (`tests/integration/support/`)
| File | Role |
|---|---|
| `testDatabaseUrl.ts` | Resolves `TEST_DATABASE_URL` (shell, then `.env`) and **refuses any database whose name does not end in `_test`** |
| `globalSetup.ts` | Runs once: `prisma migrate deploy` against the test DB |
| `testContext.ts` | `createTestContext(url?)` builds the real `createApp()` with a Prisma client on the test DB (or any URL, e.g. an unreachable one) and a **temporary image folder** (64 KB image limit, 1 MB backup limit). It also provides `storedImages()`, `clearImages()` and `dispose()` (disconnects and deletes the folder). `resetDatabase(prisma)` truncates the tables and restores default settings |
| `../fixtures/testImages.ts` | Signature-only JPEG/PNG/GIF/WebP bytes, shared by unit and integration tests |

Pattern for a test file:
```ts
const { app, prisma } = createTestContext();
const context = createTestContext();
beforeEach(() => resetDatabase(context.prisma)); // when the file writes data
afterAll(() => context.dispose());               // disconnect + delete temp image folder
const response = await request(app).get('/api/v1/health');   // supertest, in-process
```

Current integration coverage: `health.int.test.ts` (200, 503 with an unreachable DB), `http.int.test.ts` (404 envelope, malformed JSON, 1 MB limit, CORS allow/deny/preflight, helmet + request id), `database.int.test.ts` (UUIDv7, defaults, persistence across connections, duplicates allowed, every CHECK constraint), `vocabulary.int.test.ts` (see [vocabulary.md](../Features/vocabulary.md#tests)), `images.int.test.ts` (see [images.md](../Features/images.md#tests)), `review.int.test.ts` (see [review.md](../Features/review.md#tests)), `statistics.int.test.ts` (see [statistics.md](../Features/statistics.md#tests)), `settings.int.test.ts` (see [settings.md](../Features/settings.md#tests)), `backup.int.test.ts` (see [backup.md](../Features/backup.md#tests)), and `journey.int.test.ts`: one user journey through HTTP only (add words + image → group size → review + retry → dashboard → export → wipe → import → re-import), proving the features fit together.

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
| Duplicate import | Duplicate by ID; duplicate by normalized word + Vietnamese meaning against the DB **and** within the same file; counts reported |

## Required integration coverage
- ✅ `/health` returns `200` with the DB up, and `503` when the client cannot connect.
- ✅ Vocabulary CRUD and search round-trip through PostgreSQL: pagination meta, search across all three text fields, `404` for unknown IDs, validation error shape.
- ✅ `PATCH` cannot change counters.
- ✅ Image upload, replace and delete: files appear and disappear in the temp storage dir; invalid signatures are rejected.
- ✅ Review: a selection omits `word`; a submission persists counters atomically; resubmitting the same `submissionId` leaves counters unchanged; two concurrent identical submissions → exactly one applied.
- ✅ Import/export round trip: export → empty DB → import restores records, statistics and images; a re-import reports every record as duplicate; a malformed file leaves the DB untouched.

## Test database
- Docker Compose creates `englishhelper` (dev) and `englishhelper_test` (tests). `TEST_DATABASE_URL` points to the test DB, and the config sets `DATABASE_URL` to it inside test workers.
- `globalSetup` runs `prisma migrate deploy` once. Files that write data call `resetDatabase` in `beforeEach`, so tests never depend on order.
- Integration tests run serially (`fileParallelism: false`) because they share one database.
- Development data is never touched. Verified 2026-12-01: dev row count was unchanged after a full integration run.
- Image storage uses a fresh temp directory per test context, deleted by `dispose()`. The real `storage/images` folder is never touched by tests.

## Rules
- Write a failing test for any bug before fixing it.
- When a business rule changes, update its tests **and** the feature doc in the same change.
- Test names describe behavior: `it('excludes reviewed words that were never answered incorrectly')`.
- Browser-level end-to-end checks (WebApp ↔ API ↔ DB) are a manual checklist in [WebApp/AI/Rules/testing.md](../../../WebApp/AI/Rules/testing.md#manual-end-to-end-checklist).
