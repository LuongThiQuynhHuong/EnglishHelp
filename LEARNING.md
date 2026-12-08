# Learning Guide: English Helper (Phases 1–9)

A practical course in the PERN stack (PostgreSQL, Express, React, Node.js), using this project's real code. Each phase is one lesson:

| Section | What it gives you |
|---|---|
| **Goal** | What the phase built, in one or two lines |
| **What you learn** | The knowledge, explained briefly |
| **Where to see it** | The exact file and line that shows each idea |
| **Problems we hit, and how we solved them** | Real issues from building the phase: symptom → cause → fix → lesson |
| **Try it** | Small experiments that make the ideas stick |

At the end: a [troubleshooting index](#troubleshooting-index-symptom--where-to-look) (look up a symptom, find the cause) and the [debugging techniques](#debugging-techniques-we-used) used throughout.

**Setup:** start PostgreSQL (`npm run db:up` in `Backend`), then `npm run dev` in both `Backend/` and `WebApp/`, and open http://localhost:5173. Details are in [README.md](README.md). Line links point at the code as of Phase 9; if a line moved, search the file for the name shown.

## Contents
- [The big picture: one request, every layer](#the-big-picture-one-request-every-layer)
- [Phase 1 — Project structure and dependencies](#phase-1--project-structure-and-dependencies)
- [Phase 2 — Tooling, theme, i18n, navigation](#phase-2--tooling-theme-i18n-navigation)
- [Phase 3 — Database and backend foundation](#phase-3--database-and-backend-foundation)
- [Phase 4 — A complete CRUD feature](#phase-4--a-complete-crud-feature)
- [Phase 5 — File uploads and external links](#phase-5--file-uploads-and-external-links)
- [Phase 6 — Business rules you can trust](#phase-6--business-rules-you-can-trust)
- [Phase 7 — Complex client state with a reducer](#phase-7--complex-client-state-with-a-reducer)
- [Phase 8 — Settings and a backup you can trust](#phase-8--settings-and-a-backup-you-can-trust)
- [Phase 9 — Shipping quality: bundle size, real browsers, whole journeys](#phase-9--shipping-quality-bundle-size-real-browsers-whole-journeys)
- [Troubleshooting index](#troubleshooting-index-symptom--where-to-look)
- [Debugging techniques we used](#debugging-techniques-we-used)
- [Capstone exercise](#capstone-exercise-add-a-note-field)

---

## The big picture: one request, every layer

Most of the architecture is visible when you follow **one action**: saving a new word.

```text
BROWSER (WebApp)
 1. VocabularyForm            antd Form; zodRule() checks fields instantly
 2. useForm (Refine)          calls dataProvider.create(...)
 3. dataProvider.create       turns Refine's call into our REST call
 4. apiRequest (httpClient)   fetch POST /api/v1/vocabularies  { word, vietnameseMeaning, englishMeaning }
                    │
                    ▼  HTTP + JSON
SERVER (Backend)
 5. app.ts middleware         helmet → cors → pino-http (request id + log) → express.json
 6. vocabulary.routes.ts      POST /  → controller.create
 7. withValidation + Zod      trims and checks the body; on failure → 400 VALIDATION_FAILED
 8. vocabulary.service.ts     business rules (thin for CRUD)
 9. vocabulary.repository.ts  prisma.vocabulary.create(...)   ← the ONLY layer that talks to the DB
                    │
                    ▼  SQL
DATABASE (PostgreSQL)
10. vocabularies table        UUIDv7 id, counters = 0, CHECK constraints protect statistics
                    │
                    ▼  back up the chain
11. vocabulary.mapper.ts      DB row → API shape (dates as ISO strings, image as URL)
12. sendData(res, …, 201)     { "data": { ...the new word } }
13. Refine                    shows "“apple” was added." and redirects to /vocabulary/:id
```

**When something fails**, the path is just as deliberate. A validation error becomes an `AppError`, then `errorHandler` sends `{ error: { code, details } }`. In the browser, `apiRequest` turns that into an `ApiError`, the data provider turns it into a translated `DataProviderError`, and Refine shows the message under the right form field.

👉 **Do this first:** open the browser DevTools → Network tab, add a word, and look at the request and response. Then find the matching log line (with the same `X-Request-Id`) in the backend terminal.

---

## Phase 1 — Project structure and dependencies

**Goal:** two independent projects (`Backend/`, `WebApp/`) in one repository, with compatible dependency versions and documentation that both people and AI agents can follow.

### What you learn
1. **Monorepo without a workspace.** Two `package.json` files, two lockfiles, no shared package. The only contract between them is the REST API. This keeps each project simple and independently deployable.
2. **Peer dependencies decide versions.** A library declares which versions of *other* libraries it works with (`peerDependencies`). The newest version of a package is only usable when everything that depends on it supports it.
3. **Engine ranges.** A package can require a minimum Node.js version (`engines`). Installing it on an older Node can install fine and still crash at runtime.
4. **Security fixes without breaking upgrades.** `npm audit` reports vulnerable sub-dependencies; `overrides` in `package.json` forces a safe version of just that sub-dependency.
5. **Docs as part of the code.** `AGENTS.md` (rules + index), `AI/Rules/*` (standards) and `AI/Features/*` (requirements and decisions) are kept true in the same change as the code.

### Where to see it
| Knowledge | Code example | Look for |
|---|---|---|
| Rules and doc index | [AGENTS.md](AGENTS.md) | "Documentation index": which doc to read for which task |
| Version constraints and reasons | [Backend/AI/Rules/dependencies.md](Backend/AI/Rules/dependencies.md), [WebApp/AI/Rules/dependencies.md](WebApp/AI/Rules/dependencies.md) | Each package, its version, and *why* |
| `overrides` for a vulnerable sub-dependency | [Backend/package.json:64](Backend/package.json#L64), [WebApp/package.json:58](WebApp/package.json#L58) | `effect` (via Prisma), `path-to-regexp` (via the router) |
| Line endings fixed for everyone | [.gitattributes:4](.gitattributes#L4) | `* text=auto eol=lf` |

### Problems we hit, and how we solved them
| Symptom | Cause | Fix | Lesson |
|---|---|---|---|
| TypeScript 7, antd 6, React Router 8 and a Prisma 8 RC were available, but installing them broke lint or Refine | `typescript-eslint` supports TS < 6.1; `@refinedev/antd` needs antd 5; Refine's router bindings need React Router 7 | Pinned TS ~6.0.3, antd 5, React Router 7, Prisma 7.10.1 exactly, and recorded why in `dependencies.md` | Run `npm view <pkg> peerDependencies` **before** upgrading |
| Tests crashed with jsdom 31 | jsdom 30+ requires Node 22.22; the machine has 22.14 | Used jsdom 29 | Check `npm view <pkg> engines` too |
| `npm audit` reported high-severity issues | Vulnerable versions deep inside Prisma and the router | `overrides` for just those packages | `npm audit fix --force` would have *downgraded* Refine and Prisma; read what a "fix" does |
| Every commit printed "LF will be replaced by CRLF" | Windows `core.autocrlf=true` | `.gitattributes` with `eol=lf` | Make line endings a repository rule, not a per-machine setting |

**Try it:** run `npm view antd peerDependencies` and `npm view @refinedev/antd peerDependencies`. Can you see why antd stays on v5?

---

## Phase 2 — Tooling, theme, i18n, navigation

**Goal:** strict TypeScript, lint, tests, a design-token theme, English/Vietnamese translations, and the Refine app shell with its menu.

### What you learn
1. **Strict TypeScript + zero-warning lint** catch whole classes of bugs before running anything (e.g. a promise you forgot to await, an unsafe `any`).
2. **Design tokens:** every color, size and spacing lives in one file. Components never contain literal colors, so the look can change in one place.
3. **Accessibility as a test:** color contrast (WCAG) is checked by a unit test, so a design mistake fails the build like a bug.
4. **Type-safe i18n:** translation keys are typed, so a misspelled key or a missing Vietnamese text is a compile error.
5. **Escape hatches are explicit:** where a library needs runtime keys, there is one documented function for it instead of casts everywhere.
6. **App shell with Refine:** resources define the menu; the provider tree (theme → antd app → Refine → routes) is built once.
7. **Telemetry awareness:** some libraries send data out by default; this one is switched off because the app must work offline.

### Where to see it
| Knowledge | Code example | Look for |
|---|---|---|
| Tokens: one place for visual values | [tokens.ts:21](WebApp/src/theme/tokens.ts#L21) | `primaryText` and the comment on why it exists |
| Tokens → Ant Design theme | [antdTheme.ts:62](WebApp/src/theme/antdTheme.ts#L62) | `primaryColor`: black text on green buttons |
| Accessibility enforced by a test | [contrast.test.ts:10](WebApp/src/theme/contrast.test.ts#L10) | Each color pair and its minimum ratio |
| Missing translation = compile error | [resources.ts:53](WebApp/src/i18n/resources.ts#L53) | `export const vi: typeof en` |
| The one i18n escape hatch | [i18n/index.ts:49](WebApp/src/i18n/index.ts#L49) | `translateDynamic` for Refine and backend codes |
| Language side effects in one place | [i18n/index.ts:33](WebApp/src/i18n/index.ts#L33) | `<html lang>`, dayjs locale, startup hint |
| Menu from resources | [resources.tsx:23](WebApp/src/app/resources.tsx#L23) | Order = menu order; labels rebuilt on language change |
| Telemetry off | [AppShell.tsx:52](WebApp/src/app/AppShell.tsx#L52) | `disableTelemetry: true` |

### Problems we hit, and how we solved them
| Symptom | Cause | Fix | Lesson |
|---|---|---|---|
| Tests: "useLocation() may be used only in the context of a `<Router>`" although there was a router | Vitest loaded **two copies** of `react-router` (one for our code, one for Refine), so Refine could not see our router | `server.deps.inline: [/@refinedev\//]` in [vite.config.ts:72](WebApp/vite.config.ts#L72) | "Context not found" with a provider clearly present usually means duplicate packages |
| `t(key)` rejected Refine's keys (they are only known at runtime) | Typed `t()` accepts only known keys, by design | One function, `translateDynamic`, for runtime keys | Keep strictness; make the exception visible and documented |
| A language test passed alone but failed after others | `localStorage` kept the language hint from a previous test | Clear storage and reset the language after each test ([setup.ts](WebApp/src/test/setup.ts)) | Tests must not share state; reset globals in setup |
| Lint errors such as `only-throw-error`, `react-refresh/only-export-components`, Zod `message` deprecated | Rules for throwing real `Error`s, fast-refresh-safe files, Zod 4 API | A `DataProviderError` class ([dataProvider.ts:143](WebApp/src/app/dataProvider.ts#L143)); helpers moved to their own files ([isNewWord.ts](WebApp/src/shared/utils/isNewWord.ts)); Zod `error:` instead of `message:` | Lint messages teach the library's current best practice; read the rule's docs |
| White text on the brand green was barely readable | Contrast 1.9:1 (needs 4.5:1) | Black text on green; a darker `primaryText` for green text | Check contrast with numbers, not by eye |
| antd layout crashed in tests | jsdom has no `window.matchMedia` | A small polyfill emulating a desktop screen ([setup.ts:33](WebApp/src/test/setup.ts#L33)) | jsdom is not a browser; polyfill only what the code needs |

**Try it:**
- Misspell a key, e.g. `t('navigation.hmoe')`, and run `npm run typecheck`. What happens?
- Change `primaryText` in `tokens.ts` to `#9ACD32` and run `npm test`. Which test fails, and why?

---

## Phase 3 — Database and backend foundation

**Goal:** PostgreSQL in Docker, the Prisma schema and first migration, the Express app with logging and central error handling, `/health`, a seed script, and the integration-test harness.

### What you learn
1. **Docker Compose for local databases:** one command starts PostgreSQL with a dev and a test database, bound to `127.0.0.1` only.
2. **Prisma schema + migrations:** the schema describes tables; migrations are versioned SQL. Rules Prisma cannot express (CHECK constraints) are written by hand in the migration.
3. **The database protects its own data:** `correct + incorrect = reviewCount` is enforced by PostgreSQL, so even buggy code cannot corrupt statistics.
4. **Composition root + app factory (dependency injection):** `server.ts` creates the real logger, database client and storage; `createApp(...)` only *receives* them. Tests pass in test versions.
5. **Validated configuration:** environment variables are parsed once with Zod at startup; a bad `.env` stops the process with a clear message.
6. **Errors with stable codes:** services throw `AppError('VOCABULARY_NOT_FOUND')`; one error handler turns every error into the same JSON shape. Clients translate codes; the API never sends user prose.
7. **Structured logs with request ids:** each request gets an `X-Request-Id` that appears in the log line.
8. **Integration tests on a real database,** with guards that make it impossible to run them against real data.

### Where to see it
| Knowledge | Code example | Look for |
|---|---|---|
| Database bound to your machine only | [docker-compose.yml:20](Backend/docker-compose.yml#L20) | `127.0.0.1:5432` |
| Schema | [schema.prisma:22](Backend/prisma/schema.prisma#L22) | `model Vocabulary`, `uuid(7)`, `Timestamptz(3)` |
| Hand-written CHECK constraints | [migration.sql:58](Backend/prisma/migrations/20261201161501_init/migration.sql#L58) | `vocabularies_counts_consistent_check` |
| Prisma CLI reads `.env` | [prisma.config.ts:19](Backend/prisma.config.ts#L19) | `process.loadEnvFile` |
| Composition root | [server.ts:30](Backend/src/server.ts#L30) | The only place that reads `env` and builds real dependencies |
| App factory | [app.ts:70](Backend/src/app.ts#L70) | `createApp(dependencies)`; middleware order |
| Request ids in logs | [app.ts:87](Backend/src/app.ts#L87) | `pinoHttp` + `genReqId` |
| Validated env | [envSchema.ts:26](Backend/src/config/envSchema.ts#L26), [env.ts:13](Backend/src/config/env.ts#L13) | Defaults, "both or neither" rule, fail-fast exit |
| Error codes → status | [errorCodes.ts:6](Backend/src/shared/errors/errorCodes.ts#L6) → [AppError.ts:11](Backend/src/shared/errors/AppError.ts#L11) → [toAppError.ts:9](Backend/src/shared/errors/toAppError.ts#L9) → [errorHandler.ts:13](Backend/src/middleware/errorHandler.ts#L13) | One error shape for everything |
| "Database down" detection | [databaseErrors.ts:24](Backend/src/shared/errors/databaseErrors.ts#L24) | Matching structured fields, not message text |
| Fail fast when PostgreSQL is unreachable | [prisma.ts:15](Backend/src/lib/prisma.ts#L15) | `connectionTimeoutMillis` |
| Test harness | [testContext.ts:37](Backend/tests/integration/support/testContext.ts#L37), [testContext.ts:69](Backend/tests/integration/support/testContext.ts#L69) | Real app + test DB + temp image folder; `resetDatabase` |
| Guards against wiping real data | [testDatabaseUrl.ts:25](Backend/tests/integration/support/testDatabaseUrl.ts#L25), [seed.ts:105](Backend/prisma/seed.ts#L105) | Tests need `*_test`; the seed refuses `*_test` |

### Problems we hit, and how we solved them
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

## Phase 4 — A complete CRUD feature

**Goal:** vocabulary list, detail, create, edit, delete and search, end to end: REST API with validation, pagination and search, and the WebApp pages with forms and every loading/empty/error state.

### What you learn
1. **Layered backend:** routes → controller (HTTP only) → service (rules) → repository (database). Each layer can change without touching the others.
2. **Validation at the boundary:** Zod schemas trim and check input; every problem is reported at once with a stable shape.
3. **Pagination, sorting and search** with a deterministic order (`id` as the last tie-breaker).
4. **Escaping user input in SQL patterns** (`%` and `_` in `LIKE`).
5. **A custom Refine data provider:** Refine speaks "getList/create/update"; the provider translates that into our REST API, so the API design stays clean.
6. **One HTTP client and one error type:** `apiRequest` is the only `fetch` caller; every failure becomes an `ApiError`, which is translated in one place.
7. **Server state with TanStack Query:** caching, retry policy, invalidation.
8. **Every view handles loading, empty and error states,** and the backend being down is shown honestly with Retry.
9. **Testing pages through the real app:** only `fetch` is faked.

### Where to see it
| Knowledge | Code example | Look for |
|---|---|---|
| Controller wrapped with validation | [validation.ts:72](Backend/src/shared/http/validation.ts#L72) | `withValidation(schemas, handler)` |
| Shared field rules | [vocabulary.schemas.ts:20](Backend/src/modules/vocabulary/vocabulary.schemas.ts#L20) | Trim before length checks |
| Query parsing | [vocabulary.schemas.ts:33](Backend/src/modules/vocabulary/vocabulary.schemas.ts#L33) | Blank search = no search |
| Page → skip/take | [pagination.ts:21](Backend/src/shared/http/pagination.ts#L21) | 1-based pages |
| Search across three fields | [vocabulary.repository.ts:98](Backend/src/modules/vocabulary/vocabulary.repository.ts#L98) | `ILIKE` via `contains` + `mode: 'insensitive'` |
| Escaping `%` and `_` | [escapeLikePattern.ts:8](Backend/src/shared/db/escapeLikePattern.ts#L8) | Used at [vocabulary.repository.ts:100](Backend/src/modules/vocabulary/vocabulary.repository.ts#L100) |
| DB row → API shape | [vocabulary.mapper.ts:21](Backend/src/modules/vocabulary/vocabulary.mapper.ts#L21) | Dates as ISO, image key → URL |
| The only `fetch` caller | [httpClient.ts:32](WebApp/src/shared/api/httpClient.ts#L32) | Network / API / invalid-response errors |
| Error code → translated text | [errorMessages.ts:11](WebApp/src/shared/api/errorMessages.ts#L11) | Unknown code → generic message, never raw text |
| Refine ↔ REST | [dataProvider.ts:28](WebApp/src/app/dataProvider.ts#L28) | `getList` → `?page&pageSize&sortBy&q` |
| Retry policy | [queryRetry.ts:12](WebApp/src/app/queryRetry.ts#L12) | One retry, network failures only |
| Backend-down screen | [BackendStatusGate.tsx:19](WebApp/src/app/BackendStatusGate.tsx#L19) | `/health` once, then Retry is the user's choice |
| Zod rule for antd forms | [zodRule.ts:12](WebApp/src/shared/forms/zodRule.ts#L12) | Client and server share the same messages |
| Fake backend for page tests | [mockApi.ts:26](WebApp/src/test/mockApi.ts#L26), [renderApp.tsx:28](WebApp/src/test/renderApp.tsx#L28) | Only `fetch` is replaced |
| API contract as tests | [vocabulary.int.test.ts](Backend/tests/integration/vocabulary.int.test.ts) | Pagination meta, search, 404, validation shape |

### Problems we hit, and how we solved them
| Symptom | Cause | Fix | Lesson |
|---|---|---|---|
| Searching `50%` also matched "50 apples" | Prisma `contains` does **not** escape `%` and `_` | `escapeLikePattern`, with a test | Never assume a library escapes user input; test the special characters |
| Typing in Search made the URL rewrite itself in a loop | React Router gives `setSearchParams` a new identity after each URL change, so the effect re-ran | A `lastWrittenTerm` ref guard ([SearchPage.tsx:41](WebApp/src/features/search/pages/SearchPage.tsx#L41)) | Effects that write what they depend on need a guard |
| Error screens appeared only after several seconds | TanStack Query retries 3 times with backoff by default | Custom policy: one retry, network errors only | Know your library's defaults; they're tuned for other apps |
| A configuration mistake showed "Something went wrong" | The path lookup ran inside the error wrapper, so a programming error was dressed up as an API error | Resolve the path outside `toRefineErrors` | Don't let error translation hide programming errors |
| Integration test failed after adding `id` to error details | `toEqual` demanded the exact object | `toMatchObject` for the parts the test cares about | Assert on what matters; over-exact tests break on harmless additions |
| URL assertions failed randomly in page tests | Navigation is a React transition (asynchronous) | Assert URLs inside `waitFor` | UI updates are async; wait for them |

**Try it:**
- In DevTools, block the request to `/api/v1/vocabularies` (right-click → *Block request URL*) and reload the Vocabulary page. What does the user see?
- Search `50%` and then `a_b`. Read `escapeLikePattern.ts` and its test.
- Break something on purpose, e.g. remove `.trim()` from `word` in `vocabulary.schemas.ts`, and run `npm test` and `npm run test:integration`. Which tests catch it?

---

## Phase 5 — File uploads and external links

**Goal:** upload, replace, serve and delete one image per word, keeping disk and database consistent; open Oxford/Cambridge dictionary pages safely.

### What you learn
1. **Multipart uploads** with `multer` in memory, with size and count limits, so nothing touches disk before validation.
2. **Never trust the client about a file:** MIME type, file extension and the file's first bytes (signature) must all agree. SVG is refused (it can contain scripts).
3. **Order of operations keeps two stores consistent:** write new file → update database → delete old file.
4. **Row locks (`SELECT … FOR UPDATE`)** serialize concurrent changes to the same row.
5. **Program to an interface:** the service uses `ImageStorage`, not the file system, so cloud storage could replace it.
6. **Safe file names and paths:** server-generated UUID keys, a strict key pattern (no `../`), and the `wx` flag (never overwrite).
7. **Serving files cross-origin** with the right headers.
8. **Safe external links:** `rel="noopener noreferrer"`, and one function builds every dictionary URL with proper encoding.

### Where to see it
| Knowledge | Code example | Look for |
|---|---|---|
| Upload middleware with limits | [fileUpload.ts:23](Backend/src/middleware/fileUpload.ts#L23) | Memory storage, `files: 1`, `fields: 0`, error translation |
| Three-way file check | [imageValidation.ts:23](Backend/src/modules/images/imageValidation.ts#L23), [imageValidation.ts:44](Backend/src/modules/images/imageValidation.ts#L44) | Signatures ("magic numbers") |
| Storage interface | [imageStorage.ts:15](Backend/src/modules/images/imageStorage.ts#L15) | `save / read / remove` |
| Path-traversal defense | [imageStorage.ts:31](Backend/src/modules/images/imageStorage.ts#L31) | Strict key regex |
| Never overwrite | [localImageStorage.ts:28](Backend/src/modules/images/localImageStorage.ts#L28) | `flag: 'wx'` |
| Safe order of operations | [vocabulary.service.ts:88](Backend/src/modules/vocabulary/vocabulary.service.ts#L88) | `setImage`: save → DB → delete old |
| Row lock | [vocabulary.repository.ts:79](Backend/src/modules/vocabulary/vocabulary.repository.ts#L79) | `replaceImageKey` with `FOR UPDATE` |
| Image URL built from the request | [requestUrl.ts:13](Backend/src/shared/http/requestUrl.ts#L13) | Works for localhost, LAN IP and HTTPS |
| Serving to another origin | [images.routes.ts:30](Backend/src/modules/images/images.routes.ts#L30) | `Cross-Origin-Resource-Policy` |
| Tests that check order | [vocabulary.image.test.ts:80](Backend/src/modules/vocabulary/vocabulary.image.test.ts#L80) | Call order of storage and repository |
| Picker records intent only | [VocabularyImagePicker.tsx:34](WebApp/src/features/vocabulary/components/VocabularyImagePicker.tsx#L34) | `keep / set / remove` |
| Text first, then image | [useFinishVocabularySave.ts:22](WebApp/src/features/vocabulary/hooks/useFinishVocabularySave.ts#L22) | What happens if the image step fails |
| Dictionary URLs | [dictionaryLinks.ts:13](WebApp/src/features/dictionary/dictionaryLinks.ts#L13), [DictionaryLinkButtons.tsx:24](WebApp/src/features/dictionary/DictionaryLinkButtons.tsx#L24) | `encodeURIComponent`, `noopener` |

### Problems we hit, and how we solved them
| Symptom | Cause | Fix | Lesson |
|---|---|---|---|
| TypeScript got confused between `DictionaryLinks.tsx` and `dictionaryLinks.ts` | Windows file names are case-insensitive: the two names are "the same file" to the OS | Renamed the component to `DictionaryLinkButtons.tsx` | Never have two files whose names differ only by case |
| Images did not display in the WebApp | `helmet` sends `Cross-Origin-Resource-Policy: same-origin`; the WebApp is another origin | Override that header on the image route only | Security headers have side effects; relax them narrowly |
| An old service test stopped compiling | The service gained new dependencies (storage, size limit, logger) | A `serviceWith(...)` helper that supplies defaults ([vocabulary.service.test.ts:38](Backend/src/modules/vocabulary/vocabulary.service.test.ts#L38)) | Centralize test setup so new dependencies touch one place |
| The first full-app page test timed out at 5 s | Loading antd + Refine cold, under parallel load | `testTimeout: 15_000` after confirming it passes in 3.5 s alone | Measure before raising a timeout, and document why |
| Test image bytes lived in `src/` | They would ship in the build | Moved to `tests/fixtures/` | Test data stays outside production source |
| Two uploads at the same time could orphan a file | Both read the same "old key" | Row lock in the same transaction | Read-then-write races need a lock or a constraint |

**Try it:**
- Rename a `.txt` file to `.png` and upload it. What does the WebApp say? Now look at `Backend/storage/images`: was anything written?
- Upload an image, replace it, then delete the word. Watch the files in `Backend/storage/images` after each step.
- In `vocabulary.service.ts`, move "delete the old file" *before* `replaceImageKey`, then run `npm test`. Which test explains why that order is wrong?

---

## Phase 6 — Business rules you can trust

**Goal:** the review engine: select words (group, random, most mistaken, newest), check answers, score, and update statistics exactly once per session.

### What you learn
1. **Pure functions for business rules:** data in, decisions out; no database, clock or randomness inside. Fast, exhaustive unit tests.
2. **Injecting time and randomness** (`now()`, `random()`), so tests are deterministic (a seeded random generator).
3. **Strategy table:** each review mode is one entry (`isEligible` + `pick`), so a new mode is one entry.
4. **Algorithms:** partial Fisher–Yates shuffle (random without duplicates), multi-key sorting with tie-breakers.
5. **Text normalization:** Unicode NFC, trimming, collapsing whitespace, locale-independent lowercase.
6. **Idempotency keys:** the client sends a `submissionId`; the primary key makes a second submit a replay, not a second count.
7. **Transactions, row locks and lock ordering:** lock rows in `id` order to avoid deadlocks; relative increments (`count = count + 1`).
8. **Hide data by construction:** the question DTO has no `word` field at all.
9. **Proving a test covers a path:** break the code on purpose and watch the test fail (mutation check).

### Where to see it
| Knowledge | Code example | Look for |
|---|---|---|
| Answer normalization | [answerNormalization.ts:10](Backend/src/modules/review/answerNormalization.ts#L10) | NFC → trim → collapse spaces → lowercase (`'en'`) |
| Strategy table | [selection.ts:120](Backend/src/modules/review/selection.ts#L120) | `QUANTITY_STRATEGIES` |
| Multi-key sort with tie-breakers | [selection.ts:69](Backend/src/modules/review/selection.ts#L69) | `incorrectCount DESC, lastReviewedAt ASC, createdAt, id` |
| Groups computed, never stored | [selection.ts:87](Backend/src/modules/review/selection.ts#L87) | `buildGroups` |
| Fisher–Yates | [selection.ts:200](Backend/src/modules/review/selection.ts#L200) | Swap, never copy → no duplicates |
| Seeded random for tests | [selection.test.ts:36](Backend/src/modules/review/selection.test.ts#L36) | `seeded(42)` |
| Scoring without a database | [scoring.ts:66](Backend/src/modules/review/scoring.ts#L66) | Skipped answers change nothing |
| Injected clock and RNG | [review.service.ts:65](Backend/src/modules/review/review.service.ts#L65) | `now`, `random` in the deps |
| Exactly-once write | [review.repository.ts:59](Backend/src/modules/review/review.repository.ts#L59) | Pre-check → transaction → unique-violation fallback |
| Lock order | [review.repository.ts:66](Backend/src/modules/review/review.repository.ts#L66) | `ORDER BY id FOR UPDATE` |
| Relative increments, `updatedAt` untouched | [review.repository.ts:98](Backend/src/modules/review/review.repository.ts#L98) | Raw `UPDATE … SET review_count = review_count + 1` |
| Detecting a duplicate insert | [databaseErrors.ts:47](Backend/src/shared/errors/databaseErrors.ts#L47) | `isUniqueViolationError` |
| Hidden by construction | [review.mapper.ts:12](Backend/src/modules/review/review.mapper.ts#L12) | `ReviewQuestionDto` has no `word` |
| Cross-field validation | [review.schemas.ts:39](Backend/src/modules/review/review.schemas.ts#L39) | `superRefine`: no repeated ids |
| Forcing a race in a test | [review.int.test.ts:348](Backend/tests/integration/review.int.test.ts#L348) | Hold a row lock, release it, expect one 201 + one 200 |

### Problems we hit, and how we solved them
| Symptom | Cause | Fix | Lesson |
|---|---|---|---|
| **Every** Vitest file failed with "Cannot read properties of undefined (reading 'config')" — even untouched ones | Run from Git Bash: the drive letter reached Node as `E:` vs `e:`, so Vitest loaded two copies of its runner | Run tests from PowerShell or the VS Code terminal (documented in [Backend testing.md](Backend/AI/Rules/testing.md)) | When *everything* fails at once, suspect the environment before the code |
| Saving the result JSON failed to type-check with an `interface` | Prisma's JSON input type needs an index signature; interfaces don't have one implicitly | `type` aliases plus a one-line, explained lint exception ([scoring.ts:27](Backend/src/modules/review/scoring.ts#L27)) | Verify a lint rule's suggestion before obeying it; document real exceptions |
| A replay returned a "different" result in tests | Supertest gives each request a new port, and image URLs include the host | Fixed `Host` header in the test ([review.int.test.ts:80](Backend/tests/integration/review.int.test.ts#L80)) | Understand what varies between test requests |
| A green concurrency test that might not test the fallback | The pre-check could catch every duplicate alone | A test that holds a row lock so both requests pass the pre-check; then temporarily disabled the fallback to see the test fail | A passing test proves nothing until you've seen it fail for the right reason |
| A fake repository lost its parameter types | Wrapping a generic method in `vi.fn(...)` drops the generic signature | Implement the fake as a plain method | Mocks can erase types; keep fakes typed |
| Reviewing a word changed its "last edited" date | Prisma's `@updatedAt` bumps on every update | Raw SQL for counters | ORM conveniences can change meaning; decide what a column means |

**Try it** (in `Backend`, PowerShell):
- In `selection.ts`, change the tier-1 comparator to sort `lastReviewedAt` descending. Run `npm test`. Which test names tell you what broke?
- In `review.repository.ts`, delete the pre-check (`findStoredResult` before the transaction). Run `npm run test:integration`. Do the replay tests still pass? Why? (Hint: the constraint still catches duplicates.)
- Call the API by hand: `GET http://127.0.0.1:3000/api/v1/review/options`, then `POST /review/selections` with `{"mode":"mostMistaken","quantity":3}`. Is `word` anywhere in the response?

---

## Phase 7 — Complex client state with a reducer

**Goal:** the review UI (setup, session, results), the Home dashboard with Quick Start, and the statistics endpoint behind it.

### What you learn
1. **`useReducer` as a state machine** (`idle → active → completed`) with named actions; illegal changes are simply ignored (e.g. editing while submitting).
2. **Selectors:** derived values (answered/skipped counts, submit payload) computed from state, not stored.
3. **Context scoped to a route:** the session provider lives under `/review/*`, so leaving review drops the session automatically.
4. **Server state vs. session state:** options and statistics come from TanStack Query; answers stay local until one submit.
5. **Double-submit protection on the client:** disabled button + a `useRef` guard (state updates are not instant).
6. **Blocking navigation** with React Router's `useBlocker`, which requires a *data router*.
7. **Passing intent through router state** (Quick Start), validated because history survives reloads.
8. **Query invalidation** after a mutation, using shared query keys.
9. **Accessibility details:** status shown by icon + text, not color; neutral image `alt` so it can't reveal the answer.

### Where to see it
| Knowledge | Code example | Look for |
|---|---|---|
| Reducer | [reviewSessionReducer.ts:52](WebApp/src/features/review/state/reviewSessionReducer.ts#L52) | `default:` branch freezes edits while submitting |
| Immutable helper | [reviewSessionReducer.ts:131](WebApp/src/features/review/state/reviewSessionReducer.ts#L131) | `withoutKey` instead of `delete` |
| Route-scoped provider | [ReviewSessionProvider.tsx:19](WebApp/src/features/review/state/ReviewSessionProvider.tsx#L19) | `ReviewLayout` |
| Start a session | [useStartReview.ts:16](WebApp/src/features/review/hooks/useStartReview.ts#L16) | New `submissionId` per session |
| Double-click guard | [useSubmitReview.ts:23](WebApp/src/features/review/hooks/useSubmitReview.ts#L23) | `inFlight` ref |
| Leave confirmation | [useLeaveReviewGuard.ts:24](WebApp/src/features/review/hooks/useLeaveReviewGuard.ts#L24) | `useBlocker` + `beforeunload` |
| Data router | [App.tsx:13](WebApp/src/App.tsx#L13) | `createBrowserRouter` (needed by `useBlocker`) |
| Router state, validated | [startRequest.ts:27](WebApp/src/features/review/startRequest.ts#L27), [HomePage.tsx:131](WebApp/src/features/home/pages/HomePage.tsx#L131), [ReviewSessionPage.tsx:46](WebApp/src/features/review/pages/ReviewSessionPage.tsx#L46) | Quick Start → session page starts it |
| UUID in non-secure contexts | [submissionId.ts:8](WebApp/src/features/review/state/submissionId.ts#L8) | `getRandomValues` fallback |
| Client-side quantity rules | [setupRules.ts:31](WebApp/src/features/review/setupRules.ts#L31) | Backend re-validates |
| Neutral alt text | [QuestionCard.tsx:40](WebApp/src/features/review/components/QuestionCard.tsx#L40) | Why not "Picture for apple" |
| Statistics in one snapshot | [statistics.repository.ts:31](Backend/src/modules/statistics/statistics.repository.ts#L31) | Counts and lists in one transaction |
| Simulating the Back button in a test | [ReviewFlow.test.tsx:361](WebApp/src/features/review/pages/ReviewFlow.test.tsx#L361) | `router.navigate(-1)` |

### Problems we hit, and how we solved them
| Symptom | Cause | Fix | Lesson |
|---|---|---|---|
| The browser Back button could not be intercepted | `useBlocker` only works in a data router; the app used `<BrowserRouter>` | `createBrowserRouter` wrapping the same `<Routes>` | Some APIs need a specific setup; read the API's requirements |
| The "Leave this review?" dialog opened twice | The `blocker` object is new on every render, so the effect ran again while still blocked | A `confirming` ref ([useLeaveReviewGuard.ts:22](WebApp/src/features/review/hooks/useLeaveReviewGuard.ts#L22)) | Effects that depend on unstable objects need a guard |
| Clicking "Leave" landed on `/review` instead of Home | Resetting the session while the blocked navigation was pending made the session page redirect first | Reset leftover sessions when the setup page mounts, once ([ReviewSetupPage.tsx:38](WebApp/src/features/review/pages/ReviewSetupPage.tsx#L38)) | Two navigations in one tick race; let one owner decide |
| That reset also fired right after pressing "Start" | The effect reacted to the session becoming active | Check only the state *at mount* (a ref) | "On mount" and "on change" are different effects |
| A test file showed `Â·` instead of `·` | A PowerShell `Get-Content`/`Set-Content` round trip re-encoded UTF-8 as ANSI and added a BOM | Rewrote the file; edits now use UTF-8-aware tools | Know your tools' default encodings, especially on Windows |
| `getByRole('button', { name: 'Submit' })` found nothing | The icon's label is part of the accessible name ("send Submit") | Match `/Submit$/` ([ReviewFlow.test.tsx:108](WebApp/src/features/review/pages/ReviewFlow.test.tsx#L108)) | Accessible names include icons |
| The score "33.3" was not found | antd `Statistic` renders "33" and ".3" in separate elements | Assert on the statistic's `textContent` ([ReviewFlow.test.tsx:278](WebApp/src/features/review/pages/ReviewFlow.test.tsx#L278)) | Query what the user sees, not how it's split in the DOM |
| The results said 0% although "Apple" was right | The test's fake backend compared case-sensitively; the real one doesn't | Made the fake match the real rules | A fake must behave like the real thing, or tests lie |
| Vietnamese plural keys broke the "same keys" rule | Vietnamese has no plural forms, but `vi` is typed as `en` | `vi` repeats the `_other` text under `_one` | Make the type system and the language rules agree explicitly |

**Try it:**
- In the reducer, remove the `submitting` check in the `default:` branch. Which tests fail, and what bug would a user see?
- Start a review, then press the browser Back button. Now press F5 on the session page. Why do you get different prompts? (Hint: `useBlocker` vs. `beforeunload`.)
- Add a fourth Home tile, "Reviewed today". Which layer needs the new number first: the WebApp, the API, or the database?

---

## Phase 8 — Settings and a backup you can trust

**Goal:** language and group-size settings stored on the backend; JSON export (with images) and import with validation, duplicate detection and an all-or-nothing write.

### What you learn
1. **One source of truth for a setting:** the backend; the browser keeps only a startup hint.
2. **Save, then apply:** the UI switches language only after the server accepted it.
3. **Streaming a large response** with an async generator and backpressure.
4. **Validating untrusted files in two levels:** the file as a whole, then each record.
5. **Duplicate detection** with the same normalization as answers.
6. **All-or-nothing writes across disk and database:** images first, one transaction, clean up on failure.
7. **Versioned file formats** so old backups keep importing.
8. **Download and upload in the browser:** Blob + object URL, `FormData`, CORS exposed headers.
9. **Strict decoding:** invalid UTF-8 and stray base64 characters are errors, not silently "fixed".

### Where to see it
| Knowledge | Code example | Look for |
|---|---|---|
| Backend language wins at startup | [SettingsLanguageSync.tsx:15](WebApp/src/app/SettingsLanguageSync.tsx#L15) | Follows the cached settings |
| Save then apply | [useSettings.ts:20](WebApp/src/features/settings/hooks/useSettings.ts#L20) | `setQueryData` on success only |
| Settings without a service | [settings.routes.ts:37](Backend/src/modules/settings/settings.routes.ts#L37), [settings.repository.ts:31](Backend/src/modules/settings/settings.repository.ts#L31) | Defensive upsert |
| File-level validation | [backupSchema.v1.ts:31](Backend/src/modules/backup/backupSchema.v1.ts#L31) | Malformed / version / structure |
| Record-level validation | [backupSchema.v1.ts:108](Backend/src/modules/backup/backupSchema.v1.ts#L108) | Statistics invariants, image checks |
| Strict base64 | [backupSchema.v1.ts:60](Backend/src/modules/backup/backupSchema.v1.ts#L60) | Why `Buffer.from` alone is not enough |
| Duplicates | [duplicateDetection.ts:37](Backend/src/modules/backup/duplicateDetection.ts#L37) | First occurrence wins |
| Import steps 1–4 | [backup.service.ts:133](Backend/src/modules/backup/backup.service.ts#L133) | Images first, cleanup on failure |
| Strict UTF-8 | [backup.service.ts:198](Backend/src/modules/backup/backup.service.ts#L198) | `TextDecoder(..., { fatal: true })` |
| Streamed export | [backup.service.ts:100](Backend/src/modules/backup/backup.service.ts#L100), [backup.routes.ts:30](Backend/src/modules/backup/backup.routes.ts#L30) | Async generator → `pipeline` |
| One transaction for many rows | [backup.repository.ts:45](Backend/src/modules/backup/backup.repository.ts#L45) | `createMany` inside `$transaction` |
| Headers the browser may read | [app.ts:82](Backend/src/app.ts#L82) | `exposedHeaders` |
| Download in the browser | [httpClient.ts:68](WebApp/src/shared/api/httpClient.ts#L68), [saveFile.ts:7](WebApp/src/shared/utils/saveFile.ts#L7) | `apiDownload`, object URL |
| Confirm before import | [BackupCard.tsx:75](WebApp/src/features/settings/components/BackupCard.tsx#L75) | Size check, confirm, then upload |

### Problems we hit, and how we solved them
| Symptom | Cause | Fix | Lesson |
|---|---|---|---|
| Lint: "Irregular whitespace not allowed" in a regex | The BOM character was written literally (invisible) instead of `﻿` | Use the escape sequence ([backupSchema.v1.ts:35](Backend/src/modules/backup/backupSchema.v1.ts#L35)) | Write invisible characters as escapes |
| A missing count header would show "0 words exported" | `Number(null)` is `0`, not `NaN` | Check for `null` first ([backupApi.ts:29](WebApp/src/features/settings/api/backupApi.ts#L29)) | JavaScript coercion surprises: test the "missing" case |
| The WebApp couldn't read the file name or count | CORS hides non-standard response headers from scripts | `exposedHeaders: ['Content-Disposition', 'X-Backup-Record-Count']` | Cross-origin responses expose only "safe" headers by default |
| Lint `unbound-method` on `expect(repository.insertMany)` | Asserting on an object's method detaches it from `this` | Standalone typed mocks: `vi.fn<BackupRepository['insertMany']>()` ([backup.service.test.ts:53](Backend/src/modules/backup/backup.service.test.ts#L53)) | Typed standalone mocks are clearer and lint-clean |
| Dialog tests failed with "multiple elements" or "not found" | In jsdom, antd renders confirm titles twice, all dialogs share `aria-labelledby="test-id"`, and closed modals stay in the DOM | Find dialogs through their title text; assert on effects, not disappearance ([SettingsPage.test.tsx:183](WebApp/src/features/settings/pages/SettingsPage.test.tsx#L183), [:206](WebApp/src/features/settings/pages/SettingsPage.test.tsx#L206)) | When a test is "wrong", inspect the DOM it actually sees (a throwaway debug test) |
| Would importing keep the original `updatedAt`? | Prisma's `@updatedAt` may overwrite it | Verified with a round-trip test that compares full snapshots ([backup.int.test.ts:130](Backend/tests/integration/backup.int.test.ts#L130)) | Don't assume library behavior; prove it with a test |
| A huge import could become partly written | Prisma may split a large `createMany` into several statements | Wrap it in `$transaction` | Atomicity must be explicit |

**Try it:**
- Export a backup, open it in an editor, change one word's `correctCount` so the numbers no longer add up, and import it. Which issue is reported, and for which record number?
- Import the same unmodified backup twice. Why is every record a duplicate the second time, and which rule caught it (`DUPLICATE_ID` or `DUPLICATE_WORD`)?
- In `backup.service.ts`, remove the `removeQuietly(savedKeys)` call. Which unit test fails, and what would a user find in `Backend/storage/images` after a failed import?

---

## Phase 9 — Shipping quality: bundle size, real browsers, whole journeys

**Goal:** a smaller, cacheable WebApp build; the production build checked in a real browser (desktop and phone); one integration test that runs the whole product; documentation that matches the code.

### What you learn
1. **Route-level code splitting:** each page is downloaded when first opened (`React.lazy` + `Suspense`).
2. **Vendor chunks and caching:** libraries in separate files that stay cached when only app code changes.
3. **Where to put `Suspense`:** inside the layout, so the menu stays visible while a page loads.
4. **Real-browser checks:** jsdom has no layout; a headless browser with device emulation finds visual bugs tests can't.
5. **Reading library source** to understand a layout bug (where Refine places its menu button).
6. **CSS resets:** browsers add default styles (e.g. an 8px body margin) unless you reset them.
7. **Journey tests:** one ordered test that uses every feature through HTTP.
8. **Flaky tests:** "passes alone, fails in the full run" means timing or shared state.
9. **Docs hygiene:** automated link checks; statuses and code maps that match reality.

### Where to see it
| Knowledge | Code example | Look for |
|---|---|---|
| Lazy pages | [lazyPage.ts:10](WebApp/src/app/lazyPage.ts#L10), [AppRoutes.tsx](WebApp/src/app/AppRoutes.tsx) | `lazyPage(() => import('…'), 'PageName')` |
| Vendor chunks | [vite.config.ts:16](WebApp/vite.config.ts#L16) | `VENDOR_CHUNK_GROUPS` with priorities |
| Suspense inside the layout | [AppLayout.tsx:56](WebApp/src/app/AppLayout.tsx#L56) | Fallback skeleton |
| Phone header fix | [AppLayout.tsx:23](WebApp/src/app/AppLayout.tsx#L23) | The comment explains Refine's 64px button offset |
| CSS reset | [main.tsx:5](WebApp/src/main.tsx#L5) | `antd/dist/reset.css` |
| Longer waits for lazy pages in tests | [setup.ts:14](WebApp/src/test/setup.ts#L14) | `asyncUtilTimeout` |
| Journey test | [journey.int.test.ts:20](Backend/tests/integration/journey.int.test.ts#L20) | Six ordered steps through HTTP |
| Browser checklist results | [WebApp testing.md](WebApp/AI/Rules/testing.md#manual-end-to-end-checklist) | What was verified, what's left |

### Problems we hit, and how we solved them
| Symptom | Cause | Fix | Lesson |
|---|---|---|---|
| The build warned about a 1.94 MB JavaScript file | Everything (all pages and libraries) in one bundle | Lazy pages + vendor chunks: entry 17 KB, pages 1–7 KB | Measure the build output; split by route first |
| After splitting, one page test failed only in the full run | `findBy*` waits 1 s by default; the first test in a file now also loads the page module | `configure({ asyncUtilTimeout: 5_000 })` | Passes alone + fails in suite = timing or shared state |
| Headless Chrome screenshots at 375px looked clipped | `--window-size` can't go below Chrome's minimum window width | Drove Chrome through the DevTools protocol with real device emulation | Verify your tool before trusting what it shows |
| On phones, the menu button covered the first card on every page | Refine pins the drawer button 64px down, where its header would be, but that header only renders for logged-in users | A phone-only header with the app name fills that space ([AppLayout.tsx:23](WebApp/src/app/AppLayout.tsx#L23)) | Read the library's source (`node_modules`) to find the real cause |
| A white 8px frame around the app | No CSS reset: the browser's default body margin | Import antd's reset | Start every app with a reset |
| Regex escapes kept disappearing when edited through the shell | Shell quoting removed backslashes | A helper that needs no escapes (`packagesPattern`, [vite.config.ts:10](WebApp/vite.config.ts#L10)) | Prefer code that doesn't need fragile escaping |
| A doc link pointed to a missing heading | Anchors change when headings change | A link-check script over all Markdown files | Docs drift unless something checks them |

**Try it:**
- In `WebApp`, run `npm run build` and note the size of `antd-*.js`. Change one translation text and build again: which file names change, and which stay the same (and stay cached)?
- In Chrome DevTools, open the Network tab, load Home, then click Settings. Which new `.js` file is downloaded on that click?
- Remove `<MobileHeader />` (pass no `Header` to `ThemedLayout`), run `npm run dev`, and switch DevTools to a phone size. What does the menu button cover?

---

## Troubleshooting index: symptom → where to look

| You see… | Most likely | Look at |
|---|---|---|
| WebApp: "English Helper is not available" | Backend not running, or wrong `VITE_API_BASE_URL` | Start `npm run dev` in `Backend`; [BackendStatusGate.tsx](WebApp/src/app/BackendStatusGate.tsx) |
| WebApp: "The database is not available" / API `503` | PostgreSQL or Docker Desktop stopped | `npm run db:up`; [databaseErrors.ts](Backend/src/shared/errors/databaseErrors.ts) |
| Prisma error `P1001` | Can't reach the database server | Docker Desktop running? `DATABASE_URL` correct? |
| `EADDRINUSE` | Port already in use (often your own dev server) | Stop it, or use another `PORT` |
| Browser console: CORS error | Origin not in `CORS_ORIGINS` (exact match, no trailing slash) | [Backend local-setup.md](Backend/AI/Rules/local-setup.md), [app.ts](Backend/src/app.ts) |
| Images don't show, or a header can't be read in the browser | `Cross-Origin-Resource-Policy` or missing `exposedHeaders` | [images.routes.ts](Backend/src/modules/images/images.routes.ts), [app.ts:82](Backend/src/app.ts#L82) |
| `400 VALIDATION_FAILED` | Body/query doesn't match the Zod schema | `details.issues[]` lists every field; the module's `*.schemas.ts` |
| `422 REVIEW_*` | A review rule (quantity > eligible, missing group) | [selection.ts](Backend/src/modules/review/selection.ts) |
| Every Vitest file fails: "reading 'config'" | Tests run from Git Bash (drive-letter case) | Use PowerShell or the VS Code terminal |
| "useLocation() may be used only in the context of a `<Router>`" in tests | Two copies of `react-router` | `server.deps.inline` in [vite.config.ts](WebApp/vite.config.ts) |
| A test passes alone but fails in the full run | Timing (lazy load, parallel load) or shared state (storage, DB) | `asyncUtilTimeout`, `resetDatabase`, storage cleared in [setup.ts](WebApp/src/test/setup.ts) |
| "Found multiple elements" for a dialog title in tests | antd renders confirm titles twice | Query by dialog, or by title text + `closest('[role="dialog"]')` |
| Strange characters like `Â·`, or a BOM at the start of a file | A tool re-encoded the file | Re-save as UTF-8 without BOM; avoid PowerShell `Set-Content` without `-Encoding utf8` |
| "LF will be replaced by CRLF" | Windows line-ending conversion | [.gitattributes](.gitattributes) |
| `npm install` succeeds but tests crash on startup | A package needs a newer Node (`engines`) | `npm view <pkg> engines`; [dependencies.md](WebApp/AI/Rules/dependencies.md) |
| Lint: `unbound-method`, `no-dynamic-delete`, `only-export-components` | Mocks on object methods; `delete obj[key]`; helpers exported from component files | Typed standalone `vi.fn<…>()`; `withoutKey`; move helpers to their own `.ts` file |
| Phone layout: something covers the page | Fixed-position elements from a library | Inspect with DevTools device mode; [AppLayout.tsx](WebApp/src/app/AppLayout.tsx) |

---

## Debugging techniques we used

1. **Reproduce small.** Run one file (`npx vitest run path/to/file.test.ts`) or one test (`-t "name"`). Set `DEBUG_PRINT_LIMIT=0` so Testing Library doesn't print the whole DOM.
2. **Read the error's real shape.** Trigger the failure on purpose (stop the database, send a bad file) and log the error object before writing the code that handles it (Phase 3, `databaseErrors.ts`).
3. **Read the library's source.** `node_modules/<package>/dist/*.mjs` is plain JavaScript. It explained Refine's menu button (Phase 9) and how its leave warning works (Phase 7).
4. **Mutation check.** Break the code on purpose and confirm a test fails, then restore it. It proved the unique-constraint test (Phase 6).
5. **A throwaway debug test.** When a test "can't find" something, write a tiny test that prints what the DOM actually contains, then delete it (Phase 8, dialogs).
6. **Passes alone, fails together?** Look for timing (timeouts, lazy loading, parallel load) or shared state (storage, database rows, globals).
7. **Smoke-test the real thing.** Run the built backend on a spare port (`PORT=3100`) and call it with `Invoke-RestMethod` or `curl`. Use read-only calls on your dev data, or re-imports that only produce duplicates.
8. **Use a real browser for layout.** Headless Chrome with device emulation and screenshots finds what jsdom can't (Phase 9).
9. **Follow the request id.** Every response has `X-Request-Id`; the same id is in the backend log line.
10. **Check encodings and line endings** when text looks wrong: a BOM or a re-encoded file is invisible in most editors.
11. **Before committing:** `git status` and `git diff`; never commit `.env*` (except `.env.example`), `Backend/storage/` or certificates.

---

## Capstone exercise: add a `note` field

Add an optional personal note (max 500 characters) to each word. It touches every layer, so it is the best way to check your understanding:

1. **Database:** add `note String? @db.VarChar(500)` in `schema.prisma`, then run `npm run db:migrate -- --name add_note`.
2. **Backend:** add `note` to `vocabulary.schemas.ts` (optional, trimmed, max 500), the mapper / `VocabularyDto`, and the `VOCABULARY_LIMITS` constant.
3. **Tests first:** extend `vocabulary.schemas.test.ts` and `vocabulary.int.test.ts`. Watch them fail, then make them pass.
4. **WebApp:** add `note` to `types.ts`, `vocabularySchema.ts`, `VocabularyForm.tsx`, and the detail page.
5. **i18n:** add `vocabulary.fields.note` and a placeholder in **both** `en` and `vi` (the type check reminds you).
6. **Backup:** add `note` to the export record and to `backupSchema.v1.ts` (optional, so old v1 files still import).
7. **Docs:** update `Backend/AI/Features/vocabulary.md` and `backup.md`. Then run every check listed in [AGENTS.md](AGENTS.md#commands).

You are done when `typecheck`, `lint`, `test`, `test:integration` and `build` all pass, and the note shows up in the browser.

*(This is a practice exercise. Do it on a separate git branch, so it does not mix with the main work.)*
