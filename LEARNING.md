# Learning Guide: English Helper (Phases 1–9)

A short, practical tour of what this project teaches about the PERN stack (PostgreSQL, Express, React, Node.js). The best way to learn: run the app, read the files in the order given, then do the exercises.

**Setup:** start PostgreSQL (`npm run db:up` in `Backend`), then `npm run dev` in both `Backend/` and `WebApp/`, and open http://localhost:5173. Details are in [README.md](README.md).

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
 8. vocabulary.service.ts     business rules (thin today)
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

**Concepts:** two independent projects in one repo · choosing compatible versions · documentation for humans *and* AI agents.

**Read:**
1. [AGENTS.md](AGENTS.md): rules, commands, and the "which doc to read" index
2. [Backend/AI/Rules/dependencies.md](Backend/AI/Rules/dependencies.md), especially *Version constraints*

**Why it's built this way**
- The newest version is not always the right one. TypeScript 7, antd 6 and React Router 8 were all published, but the tools that depend on them (`typescript-eslint`, Refine) didn't support them yet. Always check **peer dependencies** before upgrading.
- `npm audit fix --force` would have *downgraded* Refine and Prisma. An `overrides` entry fixed the vulnerable sub-package without breaking anything.

**Try it:** run `npm view antd peerDependencies` and `npm view @refinedev/antd peerDependencies`. Can you see why antd stays on v5?

---

## Phase 2 — Tooling, theme, i18n, navigation

**Concepts:** strict TypeScript · linting · unit tests · design tokens · internationalization · app shell with Refine.

**Read:**
1. [WebApp/src/theme/tokens.ts](WebApp/src/theme/tokens.ts) → [antdTheme.ts](WebApp/src/theme/antdTheme.ts): every color and size lives in one place
2. [WebApp/src/theme/contrast.test.ts](WebApp/src/theme/contrast.test.ts): a test that enforces accessibility
3. [WebApp/src/i18n/resources.ts](WebApp/src/i18n/resources.ts) and [i18next.d.ts](WebApp/src/i18n/i18next.d.ts): type-safe translation keys
4. [WebApp/src/app/AppShell.tsx](WebApp/src/app/AppShell.tsx) and [resources.tsx](WebApp/src/app/resources.tsx): how the menu is built

**Why it's built this way**
- The brand green `#9ACD32` is unreadable as text on white (1.9 : 1). The theme uses it only as a background and switches to a darker green for text. Tests can protect design rules, not just logic.
- Typing `vi` as `typeof en` makes a missing Vietnamese translation a **compile error**. The compiler catches mistakes before any test runs.
- `disableTelemetry: true`: libraries can send data out without you noticing. Read their options.

**Try it:**
- Misspell a key, e.g. `t('navigation.hmoe')`, and run `npm run typecheck`. What happens?
- Change `primaryText` in `tokens.ts` to `#9ACD32` and run `npm test`. Which test fails, and why?

---

## Phase 3 — Database and backend foundation

**Concepts:** PostgreSQL in Docker · Prisma schema and migrations · Express app factory · centralized errors · logging · integration tests.

**Read:**
1. [Backend/docker-compose.yml](Backend/docker-compose.yml): the database, bound to your machine only
2. [Backend/prisma/schema.prisma](Backend/prisma/schema.prisma) → the init migration in `Backend/prisma/migrations/` (note the hand-written `CHECK` constraints at the bottom)
3. [Backend/src/server.ts](Backend/src/server.ts) → [app.ts](Backend/src/app.ts): *composition root* vs. *app factory*
4. [Backend/src/shared/errors/](Backend/src/shared/errors/): `errorCodes` → `AppError` → `toAppError` → [errorHandler](Backend/src/middleware/errorHandler.ts)
5. [Backend/tests/integration/support/testContext.ts](Backend/tests/integration/support/testContext.ts) → [database.int.test.ts](Backend/tests/integration/database.int.test.ts)

**Why it's built this way**
- `createApp({ config, logger, prisma })` **receives** its dependencies instead of creating them. Tests can then run the real app against a test database, or a deliberately broken one, without starting a server. This is *dependency injection*, and it is the most important pattern in the backend.
- The database enforces `correct + incorrect = reviewCount` itself. Even a buggy feature can't corrupt statistics.
- Errors carry a stable **code** (`VOCABULARY_NOT_FOUND`) instead of a sentence, and the WebApp translates the code. The API stays language-neutral.
- Integration tests refuse to run unless the database name ends in `_test`. A cheap guard against wiping real data.

**Try it:**
- Run `npm run db:studio` and browse the tables.
- Stop the database (`npm run db:down`) while the API runs, then open `/api/v1/health`. Start it again (`npm run db:up`). Did the API need a restart?
- In `psql` or Studio, try to set `correct_count = 5` on a word with `review_count = 0`. What does PostgreSQL say?

---

## Phase 4 — A complete CRUD feature

**Concepts:** layered backend (routes → controller → service → repository) · request validation · pagination and search · custom Refine data provider · forms · loading/empty/error states.

**Read (backend, top to bottom):**
1. [vocabulary.routes.ts](Backend/src/modules/vocabulary/vocabulary.routes.ts) → [vocabulary.controller.ts](Backend/src/modules/vocabulary/vocabulary.controller.ts)
2. [vocabulary.schemas.ts](Backend/src/modules/vocabulary/vocabulary.schemas.ts) + [shared/http/validation.ts](Backend/src/shared/http/validation.ts)
3. [vocabulary.service.ts](Backend/src/modules/vocabulary/vocabulary.service.ts) → [vocabulary.repository.ts](Backend/src/modules/vocabulary/vocabulary.repository.ts) → [vocabulary.mapper.ts](Backend/src/modules/vocabulary/vocabulary.mapper.ts)
4. [tests/integration/vocabulary.int.test.ts](Backend/tests/integration/vocabulary.int.test.ts): the API contract, written as tests

**Read (WebApp, outside in):**
1. [shared/api/httpClient.ts](WebApp/src/shared/api/httpClient.ts) → [errorMessages.ts](WebApp/src/shared/api/errorMessages.ts)
2. [app/dataProvider.ts](WebApp/src/app/dataProvider.ts): Refine ↔ our REST API
3. [features/vocabulary/pages/VocabularyCreatePage.tsx](WebApp/src/features/vocabulary/pages/VocabularyCreatePage.tsx) → [components/VocabularyForm.tsx](WebApp/src/features/vocabulary/components/VocabularyForm.tsx)
4. [app/BackendStatusGate.tsx](WebApp/src/app/BackendStatusGate.tsx) and [shared/components/ErrorState.tsx](WebApp/src/shared/components/ErrorState.tsx)
5. [test/mockApi.ts](WebApp/src/test/mockApi.ts) → [VocabularyPages.test.tsx](WebApp/src/features/vocabulary/pages/VocabularyPages.test.tsx)

**Why it's built this way**
- **Each layer has one job.** The controller knows HTTP, the service knows the rules, and the repository knows the database. Swapping one does not touch the others.
- **Validation happens twice, on purpose.** The browser checks for speed; the server checks for safety and is the authority.
- **Never trust a library's escaping.** Prisma's `contains` does *not* escape `%` and `_`, so searching "50%" matched "50 xyz" until `escapeLikePattern` fixed it. A test now guards it.
- **Fail visibly.** When the backend is down, the app says so and offers Retry. It never quietly shows stale or fake data.
- Page tests replace only `fetch`. Everything above it (Refine, the data provider, the HTTP client) runs for real, so the tests catch integration mistakes.

**Try it:**
- In DevTools, block the request to `/api/v1/vocabularies` (right-click → *Block request URL*) and reload the Vocabulary page. What does the user see?
- Search `50%` and then `a_b`. Read `escapeLikePattern.ts` and its test.
- Break something on purpose, e.g. remove `.trim()` from `word` in `vocabulary.schemas.ts`, and run `npm test` and `npm run test:integration`. Which tests catch it?

---

## Phase 5 — File uploads and external links

**Concepts:** multipart uploads · validating untrusted files · keeping disk and database consistent · storage behind an interface · opening external sites safely.

**Read (backend):**
1. [middleware/fileUpload.ts](Backend/src/middleware/fileUpload.ts): multer in memory, with limits (shared with the backup import since Phase 8)
2. [modules/images/imageValidation.ts](Backend/src/modules/images/imageValidation.ts): MIME + extension + **file signature**
3. [modules/images/imageStorage.ts](Backend/src/modules/images/imageStorage.ts) → [localImageStorage.ts](Backend/src/modules/images/localImageStorage.ts): an interface and one implementation
4. `setImage` in [vocabulary.service.ts](Backend/src/modules/vocabulary/vocabulary.service.ts) and `replaceImageKey` in [vocabulary.repository.ts](Backend/src/modules/vocabulary/vocabulary.repository.ts)
5. [vocabulary.image.test.ts](Backend/src/modules/vocabulary/vocabulary.image.test.ts): tests that check the **order** of operations

**Read (WebApp):**
1. [components/VocabularyImagePicker.tsx](WebApp/src/features/vocabulary/components/VocabularyImagePicker.tsx): records intent, uploads nothing
2. [hooks/useFinishVocabularySave.ts](WebApp/src/features/vocabulary/hooks/useFinishVocabularySave.ts): text first, then image, then navigate
3. [features/dictionary/dictionaryLinks.ts](WebApp/src/features/dictionary/dictionaryLinks.ts): one function builds every dictionary URL

**Why it's built this way**
- **Never trust what the client says a file is.** A text file renamed `photo.png` and sent as `image/png` is still rejected, because its first bytes are not a PNG signature. SVG is refused entirely, since it can contain scripts.
- **Order beats cleverness.** The sequence *write new file → update DB → delete old file* means that whatever fails, the database never points at a missing file. At worst a harmless orphan file is left, and it gets logged.
- **A row lock** (`SELECT … FOR UPDATE`) stops two simultaneous uploads from both treating the same image as "the old one".
- **Program to an interface.** The service only knows `ImageStorage`. Moving images to cloud storage later means writing one new class, without touching the service or the tests.
- `target="_blank"` links get `rel="noopener noreferrer"`, so the dictionary site cannot reach back into our page.

**Try it:**
- Rename a `.txt` file to `.png` and upload it. What does the WebApp say? Now look at `Backend/storage/images`: was anything written?
- Upload an image, replace it, then delete the word. Watch the files in `Backend/storage/images` after each step.
- In `vocabulary.service.ts`, move "delete the old file" *before* `replaceImageKey`, then run `npm test`. Which test explains why that order is wrong?

---

## Phase 6 — Business rules you can trust

**Concepts:** pure functions for business rules · injecting time and randomness · idempotency keys · transactions and row locks · hiding data by construction.

**Read (in this order):**
1. [review/answerNormalization.ts](Backend/src/modules/review/answerNormalization.ts): three tiny functions that decide "is this answer right?"
2. [review/selection.ts](Backend/src/modules/review/selection.ts): groups, random (Fisher–Yates), most mistaken (two tiers), newest. Note the `QUANTITY_STRATEGIES` table: one entry per mode
3. [review/scoring.ts](Backend/src/modules/review/scoring.ts): from answers to totals and counter changes, without touching the database
4. [review/review.service.ts](Backend/src/modules/review/review.service.ts): loads data, calls the pure modules, turns their failures into `AppError`s
5. `recordSubmission` in [review/review.repository.ts](Backend/src/modules/review/review.repository.ts): the only place that writes statistics
6. [review/review.mapper.ts](Backend/src/modules/review/review.mapper.ts): `ReviewQuestionDto` has no `word` field at all
7. Tests: [selection.test.ts](Backend/src/modules/review/selection.test.ts), then [review.int.test.ts](Backend/tests/integration/review.int.test.ts) (look for "pre-check")

**Why it's built this way**
- **Rules as pure functions.** `selectWords` and `scoreSubmission` take data in and return decisions. They have no database, clock or `Math.random` inside, so 60+ unit tests run in milliseconds and every edge case (ties, empty vocabulary, deleted words) is one short test.
- **Inject what changes.** The service receives `now()` and `random()`. In the app they are `new Date()` and `Math.random`; in tests they are fixed values or a seeded generator, so "random" results are reproducible.
- **Idempotency key.** The WebApp creates a `submissionId` once per session and sends it with every retry. The database's primary key guarantees one record per id, so a double-click or a retry after a timeout can never count twice. The second request gets the stored result and `meta.replayed: true`.
- **Pre-check + constraint.** The pre-check ("already stored?") handles the usual retry cheaply. It cannot stop two requests that arrive at the same moment; the unique constraint can. The integration test forces exactly that race by holding a row lock, and was checked to fail if the fallback is removed.
- **Lock in a fixed order.** `FOR UPDATE … ORDER BY id` means two submissions over the same words wait for each other instead of deadlocking.
- **Hide by construction.** The session API never sends the English word, so no UI bug or browser dev-tools trick can reveal it before submitting.

**Try it** (in `Backend`, PowerShell):
- In `selection.ts`, change the tier-1 comparator to sort `lastReviewedAt` descending. Run `npm test`. Which test names tell you what broke?
- In `review.repository.ts`, delete the pre-check (`findStoredResult` before the transaction). Run `npm run test:integration`. Do the replay tests still pass? Why? (Hint: the constraint still catches duplicates.)
- Call the API by hand: `GET http://127.0.0.1:3000/api/v1/review/options`, then `POST /review/selections` with `{"mode":"mostMistaken","quantity":3}`. Is `word` anywhere in the response?

---

## Phase 7 — Complex client state with a reducer

**Concepts:** `useReducer` for multi-step UI · context scoped to a route · selectors · server state vs. session state · blocking navigation · passing intent through router state.

**Read (in this order):**
1. [review/state/reviewSessionReducer.ts](WebApp/src/features/review/state/reviewSessionReducer.ts): the whole session as one state machine (`idle → active → completed`)
2. [reviewSessionReducer.test.ts](WebApp/src/features/review/state/reviewSessionReducer.test.ts): every transition, without rendering anything
3. [review/state/ReviewSessionProvider.tsx](WebApp/src/features/review/state/ReviewSessionProvider.tsx) and the `/review` route in [app/AppRoutes.tsx](WebApp/src/app/AppRoutes.tsx): why the session lives exactly as long as you stay under `/review`
4. [review/hooks/useSubmitReview.ts](WebApp/src/features/review/hooks/useSubmitReview.ts): the client half of "never count twice"
5. [review/hooks/useLeaveReviewGuard.ts](WebApp/src/features/review/hooks/useLeaveReviewGuard.ts) + [App.tsx](WebApp/src/App.tsx): `useBlocker`, and why it needs a data router
6. [home/pages/HomePage.tsx](WebApp/src/features/home/pages/HomePage.tsx) → `QuickStartCard`, then [review/startRequest.ts](WebApp/src/features/review/startRequest.ts)
7. Backend: [modules/statistics/](Backend/src/modules/statistics/): a read-only endpoint in three small files

**Why it's built this way**
- **One reducer, explicit actions.** A session has many moving parts (current question, answers, skips, submit status). Putting every change behind a named action (`skip`, `goTo`, `submitFailed`…) makes illegal states hard to reach: for example, every editing action is ignored while submitting.
- **Server state ≠ session state.** Options and statistics come from TanStack Query (cached, refetched, invalidated). The in-progress answers are not server data yet, so they live in the reducer and are sent once.
- **Two guards against double counting.** The UI disables Submit and a `useRef` drops a second click that arrives before React re-renders. Even if both failed, the backend's `submissionId` (Phase 6) would replay instead of counting again.
- **Intent through router state.** Home does not reach into the review feature's state. It navigates to `/review/session` carrying "please start `{ mode: 'random', quantity }`", and the review feature decides what to do with it. Router state survives reloads, so it is validated like any other input.
- **Hide by construction, again.** Even the image's `alt` text is neutral, because "Picture for apple" would give the answer away to a screen reader.

**Try it:**
- In the reducer, remove the `submitting` check in the `default:` branch. Which tests fail, and what bug would a user see?
- Start a review, then press the browser Back button. Now press F5 on the session page. Why do you get different prompts? (Hint: `useBlocker` vs. `beforeunload`.)
- Add a fourth Home tile, "Reviewed today". Which layer needs the new number first: the WebApp, the API, or the database?

---

## Phase 8 — Settings and a backup you can trust

**Concepts:** one source of truth for a setting · save-then-apply · streaming a large response · validating untrusted files in levels · all-or-nothing writes · versioned file formats.

**Read (backend):**
1. [backup/backupSchema.v1.ts](Backend/src/modules/backup/backupSchema.v1.ts): `parseBackupFile` (is this file usable at all?) vs. `validateBackupRecord` (is this one record usable?)
2. [backup/duplicateDetection.ts](Backend/src/modules/backup/duplicateDetection.ts): reuses the review answer normalization, so "Bank " and "bank" are the same word everywhere
3. `importBackup` in [backup/backup.service.ts](Backend/src/modules/backup/backup.service.ts): the four steps, and what happens to written images if the insert fails
4. `exportBackup` in the same file + [backup.routes.ts](Backend/src/modules/backup/backup.routes.ts): an async generator piped to the response
5. [settings/settings.routes.ts](Backend/src/modules/settings/settings.routes.ts): why this module has no service

**Read (WebApp):**
1. [app/SettingsLanguageSync.tsx](WebApp/src/app/SettingsLanguageSync.tsx) and [settings/hooks/useSettings.ts](WebApp/src/features/settings/hooks/useSettings.ts): the language follows the server's answer, never the click
2. [settings/components/BackupCard.tsx](WebApp/src/features/settings/components/BackupCard.tsx): confirm → upload → result, and the file is never parsed in the browser
3. `apiDownload` in [shared/api/httpClient.ts](WebApp/src/shared/api/httpClient.ts) + [shared/utils/saveFile.ts](WebApp/src/shared/utils/saveFile.ts)

**Why it's built this way**
- **Save, then apply.** Picking Tiếng Việt sends `PATCH /settings` first; the UI switches only when the server's answer lands in the query cache. If the save fails, nothing changes, so what you see is always what is stored.
- **Two levels of validation.** A broken file (not JSON, wrong version) is refused as a whole. A broken *record* is skipped and reported, so one typo does not block 999 good words. The rules are never "repaired" silently.
- **All or nothing.** Images are written first, then every row is inserted in one transaction. If the insert fails, the images written for this import are deleted, so a failed import leaves no trace.
- **Streaming.** The export writes one record at a time, so a backup with hundreds of images never needs all of them in memory at once.
- **The backend is the judge.** The WebApp uploads the file untouched and only displays the report. A future mobile client gets exactly the same rules for free.
- **Versioned formats.** `"version": 1` costs nothing today and lets a future v2 file format add an upgrader instead of breaking old backups.

**Try it:**
- Export a backup, open it in an editor, change one word's `correctCount` so the numbers no longer add up, and import it. Which issue is reported, and for which record number?
- Import the same unmodified backup twice. Why is every record a duplicate the second time, and which rule caught it (`DUPLICATE_ID` or `DUPLICATE_WORD`)?
- In `backup.service.ts`, remove the `removeQuietly(savedKeys)` call. Which unit test fails, and what would a user find in `Backend/storage/images` after a failed import?

---

## Phase 9 — Shipping quality: bundle size, real browsers, whole journeys

**Concepts:** route-level code splitting · vendor chunks and caching · `Suspense` · checking the real build in a real browser · an end-to-end integration test · keeping docs true.

**Read:**
1. [app/lazyPage.ts](WebApp/src/app/lazyPage.ts) and the top of [app/AppRoutes.tsx](WebApp/src/app/AppRoutes.tsx): each page becomes its own file in `dist/`
2. `VENDOR_CHUNK_GROUPS` in [vite.config.ts](WebApp/vite.config.ts): libraries in their own long-cached files
3. [app/AppLayout.tsx](WebApp/src/app/AppLayout.tsx): the `Suspense` boundary, and the phone header that fixed a real layout bug
4. [tests/integration/journey.int.test.ts](Backend/tests/integration/journey.int.test.ts): six steps that only pass if every feature works with the others

**Why it's built this way**
- **Download what you use.** Before: one 1.9 MB JavaScript file. After: a 17 KB entry, a few KB per page, and library chunks the browser keeps cached when only app code changes. Run `npm run build` in `WebApp` and read the list of files it prints.
- **`Suspense` inside the layout,** not around it: while a page's code loads, the menu stays on screen and only the content area shows a skeleton.
- **Tests in jsdom are not a browser.** jsdom has no real layout, so a button covering content on phones can't fail a unit test. The production build was opened in headless Chrome at 375px, which showed Refine's menu button covering the page. The fix was a small phone header; the cause is explained in the `AppLayout` comment.
- **Unit tests prove rules, a journey test proves the product.** Each feature has its own tests. `journey.int.test.ts` adds words, reviews, checks the dashboard, exports, wipes, imports, and checks the numbers are identical, all through HTTP, like the WebApp.
- **Docs are code.** Every relative link in the Markdown docs was checked by a script, and each feature doc's status, code map and decisions match what was built.

**Try it:**
- In `WebApp`, run `npm run build` and note the size of `antd-*.js`. Change one translation text and build again: which file names change, and which stay the same (and stay cached)?
- In Chrome DevTools, open the Network tab, load Home, then click Settings. Which new `.js` file is downloaded on that click?
- Remove `<MobileHeader />` (pass no `Header` to `ThemedLayout`), run `npm run dev`, and switch DevTools to a phone size. What does the menu button cover?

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

*(This is a practice exercise. Do it on a separate git branch, so it does not mix with the planned phase work.)*
