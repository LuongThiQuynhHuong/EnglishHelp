# AGENTS.md — English Helper

Primary instructions for AI coding agents. Read this file first, then **only** the rule and feature files the task needs (see the [Documentation index](#documentation-index)).

## Project purpose
English Helper is a personal web app for learning, storing, searching and reviewing English vocabulary, with Vietnamese and English meanings. It is also a reference project for the PERN stack, so code should be clean, strongly typed and beginner-friendly.

Original requirements: [EnglishHelper-Prompt-PERN.md](EnglishHelper-Prompt-PERN.md). Where those requirements left room for interpretation, the decisions taken are recorded in the rule and feature docs below, and those docs win.

## Scope
- **In scope:** `WebApp/` (React SPA), `MobileApp/` (React Native + Expo, Android-first) and `Backend/` (REST API + PostgreSQL), all running locally.
- **Out of scope until explicitly requested:** roles and authorization, social login other than Google, email verification, password reset, cloud deployment, offline-first behavior, IndexedDB, Service Workers, PWA, and any sync or conflict resolution. JSON import/export is the only backup mechanism.

## Repository layout
```text
EnglishHelp/            repository root (the spec calls it "EnglishHelper/")
├── AGENTS.md           this file: rules for every agent + documentation index
├── CLAUDE.md           Claude Code specifics (imports this file)
├── README.md           human quickstart
├── LearningNote/       learning notes: one lesson per file (kept up to date with the code)
│   └── course/         HTML course, beginner to advanced, built on the same code (open index.html)
├── Backend/            Express 5 + TypeScript + Prisma 7 + PostgreSQL REST API
│   └── AI/{Rules,Features}/
├── WebApp/             React 19 + Vite + Refine 5 + Ant Design 5 SPA
│   └── AI/{Rules,Features}/
└── MobileApp/          Expo SDK 58 + React Native 0.88 + Expo Router + React Native Paper
    └── AI/{Rules,Features}/
```
The three projects are **independent**: each has its own `package.json`, lockfile, configs and tooling. There is no npm workspace and no shared package: code the two clients have in common (review reducer, schemas, error mapping, locale files) is copied, not imported. The only contract between them is the REST API, documented in [Backend/AI/Rules/api.md](Backend/AI/Rules/api.md) and the backend feature docs.

## Architecture in one picture
```text
WebApp:    Pages / Components → feature hooks (Refine hooks, TanStack Query) → API services (httpClient) → REST /api/v1
MobileApp: Expo Router routes → screens / components → feature hooks (TanStack Query) → API services (httpClient) → REST /api/v1
Backend: routes → controllers (HTTP only) → services (business logic) → repositories (Prisma) → PostgreSQL
                                             └→ pure domain modules (selection, scoring, normalization, backup schema)
                                             └→ ImageStorage interface → LocalImageStorage (disk)
```
- PostgreSQL is the **single source of truth**. Business rules, validation of submissions and review scoring are authoritative on the backend.
- The WebApp and MobileApp keep only transient UI state and the in-progress review session. They never fall back to browser or device storage when the API is down; they show a localized error with Retry instead.
- Accounts: a visitor registers or signs in, and the session is an HttpOnly cookie (the browser's cookie store on the web, the phone's native cookie store in the MobileApp). Every vocabulary, statistics and settings record belongs to one account. Neither client stores session data itself. Rules: [Backend/AI/Features/auth.md](Backend/AI/Features/auth.md), [WebApp/AI/Features/auth.md](WebApp/AI/Features/auth.md) and [MobileApp/AI/Features/auth.md](MobileApp/AI/Features/auth.md).
- UI components never touch the database, the file system or complex business logic.

## Rules for every change (both projects)
1. **Strict TypeScript.** No `any`. Use `unknown` and narrow it. Never silence the compiler with `@ts-ignore`/`@ts-expect-error` without a comment explaining why.
2. **Organize by feature, then by responsibility.** Keep files and functions small. Reuse existing components, services and utilities before writing new ones.
3. **No magic values.** Configuration, business constants, URLs and design tokens are centralized: `Backend/src/config/`, `WebApp/src/config/`, `WebApp/src/theme/`, `MobileApp/src/config/` and `MobileApp/src/theme/`.
4. **No hardcoded display text: everything a person reads goes through i18n.** In the WebApp and the MobileApp every piece of text shown or read out is a translation key in **both** `en` and `vi` (e.g. `t('vocabulary.addWord')`): labels, buttons, headings, messages, notifications, placeholders, tooltips, `aria-label`s, `alt` and `title` text, empty states, document titles, validation text, **and the names of languages, countries and units**. The **only exception is vocabulary data the user typed or imported** (the word, its meanings, examples, notes and word-class text as stored), which is shown as it is. Text that a third party draws (for example Google's sign-in button) cannot be translated by us: pass it the page language where its API allows. The backend returns stable error **codes**, never prose meant for users.
5. **Handle errors explicitly:** localized messages for users, useful structured logs for developers.
6. **Comment the why, not the what.** Explain non-obvious decisions (hooks, navigation, state, repositories, i18n, import/export, review algorithms). Skip obvious narration.
7. **Business logic is pure and testable.** Keep it out of controllers and components. Avoid premature abstraction and do not add dependencies without a documented reason (see each project's `AI/Rules/dependencies.md`).
8. **Stay focused.** No unrelated refactors, no duplicated functionality, and no broken or placeholder implementations left behind.
9. **Never claim a check passed unless you ran it** and it succeeded. Report failures with their output.
10. **Ask before deciding anything that materially changes architecture or business rules.**
11. **Update the learning notes when a change teaches something.** See [Learning notes](#learning-notes).

## Workflow
Work happens in the phases listed below. After **each** phase:
1. Run every applicable `build`, `typecheck`, `lint` and `test` script in each affected project, and fix failures before moving on.
2. Update the affected `AI/Features/*.md` (status, decisions, rule changes) and the status table below.
3. Update `AI/Rules/*` and this file if an architectural standard changed.
4. Summarize the changes, test results, decisions and remaining issues.

| Phase | Scope | Status |
|---|---|---|
| 1 | Repository structure, agent documentation, dependencies | ✅ Done |
| 2 | TS/lint/test tooling, theme tokens, i18n, Refine layout and navigation | ✅ Done |
| 3 | Prisma schema and migrations, Docker Compose, Express foundation, `/health`, seed, integration-test harness | ✅ Done |
| 4 | Vocabulary CRUD/list/detail/search API + WebApp integration | ✅ Done |
| 5 | Image management + dictionary lookup | ✅ Done |
| 6 | Review engine + unit tests | ✅ Done |
| 7 | Review UI, results, statistics, Home dashboard | ✅ Done |
| 8 | Settings + JSON import/export | ✅ Done |
| 9 | Integration testing, UI refinement, documentation sync | ✅ Done |
| 10 | Accounts: registration, login, per-user data | ✅ Done |
| 11 | MobileApp: Expo scaffold, tooling, `AI/` docs, theme, i18n, httpClient, navigation shell, backend gate | ✅ Done |
| 12 | MobileApp: accounts (sign in, register, log out, session guard) | ✅ Done |
| 13 | MobileApp: Home, vocabulary list/detail/create/edit/delete, search, dictionary links | ✅ Done |
| 14 | MobileApp: images (camera, photo library, upload, display) | ✅ Done (library upload and display checked on the emulator; camera and phone pending) |
| 15 | MobileApp: review setup, session (leave guard), results | ✅ Done |
| 16 | MobileApp: settings (language, group size, account) and JSON import/export | ✅ Done |
| 17 | MobileApp: Sign in with Google (development build), device end-to-end run, docs and learning notes | 🚧 In progress: docs done; Google sign-in code and tests done (device check pending); development build works after Windows workarounds ([MobileApp/AI/Rules/testing.md](MobileApp/AI/Rules/testing.md#building-the-development-app-on-windows)); end-to-end run on the emulator done, with upload and timeout fixes ([last run](MobileApp/AI/Rules/testing.md#last-run)); phone run and Google sign-in pending |

## Commands
Run these from inside the project folder (`cd Backend`, `cd WebApp` or `cd MobileApp`). Requirements: Node.js ≥ 22.12 and npm. The backend also needs Docker Desktop (running) or an existing PostgreSQL. Full setup and all `db:*` commands are in [Backend/AI/Rules/local-setup.md](Backend/AI/Rules/local-setup.md). Running the MobileApp on a device needs the Android SDK and JDK 17, plus an emulator or a phone; how it reaches the backend is in [MobileApp/AI/Rules/networking-and-auth.md](MobileApp/AI/Rules/networking-and-auth.md).

Backend first run: `npm install` → `npm run db:up` → `npm run db:deploy` → (optional) `npm run db:seed` → `npm run dev`.

| Task | Backend | WebApp | MobileApp |
|---|---|---|---|
| Install | `npm install` | `npm install` | `npm install` (add native packages with `npx expo install`) |
| Dev server | `npm run dev` (http://127.0.0.1:3000) | `npm run dev` (http://localhost:5173) | `npm start` (Metro); `npm run android:run` builds and installs the development app on the emulator or phone |
| Type-check | `npm run typecheck` | `npm run typecheck` | `npm run typecheck` |
| Lint (zero warnings) | `npm run lint` (`lint:fix` to auto-fix) | `npm run lint` (`lint:fix`) | `npm run lint` (`lint:fix`) |
| Format | `npm run format` / `format:check` | `npm run format` / `format:check` | `npm run format` / `format:check` |
| Unit tests | `npm test` (`test:watch`) | `npm test` (`test:watch`) | `npm test` (`test:watch`; includes full-app journey tests) |
| Integration tests (PostgreSQL running) | `npm run test:integration` | — | — |
| Database | `db:up`, `db:down`, `db:deploy`, `db:migrate`, `db:generate`, `db:seed`, `db:reset`, `db:studio` | — | — |
| Build | `npm run build` → `dist/` (generates Prisma client first) | `npm run build` → `dist/` (type-checks first) | `npm run build` → `dist/` (Android JavaScript bundle via `expo export`) |
| Run built output | `npm start` | `npm run preview` | — (install with `npm run android:run`) |
| Other | — | — | `npm run doctor` (Expo SDK alignment) |

Document new scripts here when you add them, and never list a script that does not exist yet.

**Definition of done for any change:** `typecheck`, `lint`, `format:check`, `test` and `build` all pass in every affected project, plus `test:integration` for any Backend change that touches HTTP or the database. A MobileApp change of user-facing behavior is also checked on a device or emulator, or reported as not run ([MobileApp/AI/Rules/testing.md](MobileApp/AI/Rules/testing.md)).

## Documentation index
Read only what the task needs. Feature docs hold requirements, business rules, API contracts, decisions and status. Rule docs hold standards. [LearningNote/](LearningNote/README.md) holds the learning lessons: read it to understand *why* the code looks the way it does, and update it as described in [Learning notes](#learning-notes).

### Backend — [Backend/AI/](Backend/AI/)
| When you are… | Read |
|---|---|
| Changing structure, layers, error flow | [Rules/architecture.md](Backend/AI/Rules/architecture.md) |
| Writing any backend code | [Rules/coding-standards.md](Backend/AI/Rules/coding-standards.md) |
| Touching Prisma schema, migrations, repositories | [Rules/database.md](Backend/AI/Rules/database.md) |
| Adding or changing an endpoint | [Rules/api.md](Backend/AI/Rules/api.md) + the feature doc |
| Handling input, files, CORS, network exposure | [Rules/security.md](Backend/AI/Rules/security.md) |
| Writing tests | [Rules/testing.md](Backend/AI/Rules/testing.md) |
| Reviewing a change | [Rules/code-review.md](Backend/AI/Rules/code-review.md) |
| Adding or upgrading a package | [Rules/dependencies.md](Backend/AI/Rules/dependencies.md) |
| Setting up PostgreSQL, env, HTTPS | [Rules/local-setup.md](Backend/AI/Rules/local-setup.md) |
| Vocabulary CRUD / search | [Features/vocabulary.md](Backend/AI/Features/vocabulary.md) |
| Image upload / storage | [Features/images.md](Backend/AI/Features/images.md) |
| Review selection / scoring / submission | [Features/review.md](Backend/AI/Features/review.md) |
| Dashboard statistics | [Features/statistics.md](Backend/AI/Features/statistics.md) |
| Settings | [Features/settings.md](Backend/AI/Features/settings.md) |
| JSON import / export | [Features/backup.md](Backend/AI/Features/backup.md) |
| Registration, login, sessions, per-user data | [Features/auth.md](Backend/AI/Features/auth.md) |

### WebApp — [WebApp/AI/](WebApp/AI/)
| When you are… | Read |
|---|---|
| Changing structure, routing, providers | [Rules/architecture.md](WebApp/AI/Rules/architecture.md) |
| Writing any frontend code | [Rules/coding-standards.md](WebApp/AI/Rules/coding-standards.md) |
| Styling, layout, accessibility | [Rules/ui-theme.md](WebApp/AI/Rules/ui-theme.md) |
| Adding user-facing text or a language | [Rules/i18n.md](WebApp/AI/Rules/i18n.md) |
| Fetching data, server vs. session state | [Rules/state-and-data.md](WebApp/AI/Rules/state-and-data.md) |
| Writing tests, manual E2E checklist | [Rules/testing.md](WebApp/AI/Rules/testing.md) |
| Reviewing a change | [Rules/code-review.md](WebApp/AI/Rules/code-review.md) |
| Adding or upgrading a package | [Rules/dependencies.md](WebApp/AI/Rules/dependencies.md) |
| Home dashboard | [Features/home.md](WebApp/AI/Features/home.md) |
| Vocabulary list / form / detail | [Features/vocabulary.md](WebApp/AI/Features/vocabulary.md) |
| Search page | [Features/search.md](WebApp/AI/Features/search.md) |
| Oxford / Cambridge links | [Features/dictionary.md](WebApp/AI/Features/dictionary.md) |
| Review setup / session / results | [Features/review.md](WebApp/AI/Features/review.md) |
| Settings page | [Features/settings.md](WebApp/AI/Features/settings.md) |
| Import / export UI | [Features/import-export.md](WebApp/AI/Features/import-export.md) |
| Login, registration, log out, session handling | [Features/auth.md](WebApp/AI/Features/auth.md) |

### MobileApp — [MobileApp/AI/](MobileApp/AI/)
| When you are… | Read |
|---|---|
| Changing structure, routes, providers, native config | [Rules/architecture.md](MobileApp/AI/Rules/architecture.md) |
| Writing any mobile code | [Rules/coding-standards.md](MobileApp/AI/Rules/coding-standards.md) |
| Styling, Paper theme, accessibility | [Rules/ui-theme.md](MobileApp/AI/Rules/ui-theme.md) |
| Adding user-facing text or a language | [Rules/i18n.md](MobileApp/AI/Rules/i18n.md) |
| Fetching data, caching, review session state | [Rules/state-and-data.md](MobileApp/AI/Rules/state-and-data.md) |
| Emulator / LAN networking, cleartext HTTP, cookie session, Google client IDs | [Rules/networking-and-auth.md](MobileApp/AI/Rules/networking-and-auth.md) |
| Writing tests, manual device checklist | [Rules/testing.md](MobileApp/AI/Rules/testing.md) |
| Reviewing a change | [Rules/code-review.md](MobileApp/AI/Rules/code-review.md) |
| Adding or upgrading a package | [Rules/dependencies.md](MobileApp/AI/Rules/dependencies.md) |
| Sign in, register, log out, Google | [Features/auth.md](MobileApp/AI/Features/auth.md) |
| Home dashboard | [Features/home.md](MobileApp/AI/Features/home.md) |
| Vocabulary list / form / detail / images | [Features/vocabulary.md](MobileApp/AI/Features/vocabulary.md) |
| Search | [Features/search.md](MobileApp/AI/Features/search.md) |
| Oxford / Cambridge links | [Features/dictionary.md](MobileApp/AI/Features/dictionary.md) |
| Review setup / session / results | [Features/review.md](MobileApp/AI/Features/review.md) |
| Settings | [Features/settings.md](MobileApp/AI/Features/settings.md) |
| Import / export | [Features/import-export.md](MobileApp/AI/Features/import-export.md) |

## Learning notes
[LearningNote/](LearningNote/README.md) teaches the project to someone who has not seen it, one lesson per file. **Whenever a change brings new technical knowledge, or knowledge that is needed to fix an issue, update the notes in the same change.** This is part of the definition of done, like the feature docs.

Update the notes when a change:
- uses a technique, library behaviour, algorithm or pattern the notes do not explain yet;
- fixes a bug whose cause was not obvious (record symptom → cause → fix → lesson);
- needs an environment or tooling workaround;
- makes a security or data-safety decision that a newcomer could get wrong;
- adds an error or symptom that someone will search for later.

Do not add a note for renames, formatting, copy changes, or code that only repeats a pattern the notes already teach.

How:
1. Change the lesson that the code belongs to (a row in *Where to see it* or *Problems we hit*, or a bullet in *What you learn*). A new area gets a new `phase-NN-<topic>.md` file and a row in the lesson table.
2. A symptom someone could search for also gets a row in `troubleshooting.md`; a reusable method gets an item in `debugging-techniques.md`.
3. Write only what really happened or what the code really does, link to real files, check that the links resolve, keep each file under about 250 lines, and never put secrets or personal data in a note.
4. A line link (`file#L<n>`) must still point at the code it names. When a change moves that code, update the link.
5. **The HTML course** in [LearningNote/course/](LearningNote/course/index.html) quotes real code with its file and line numbers. When a change alters code that a lesson quotes, or behaviour that a lesson describes, update that lesson in the same change: search `LearningNote/course/*.html` for the changed file's path, then fix the excerpt, its line numbers and the explanation. New knowledge that a beginner needs goes into the matching lesson; a new area gets a new lesson file plus one entry in `PARTS` in [course.js](LearningNote/course/assets/course.js), which builds the menu, the previous/next links and the progress list.

The full guide, with the lesson template, is in [LearningNote/README.md](LearningNote/README.md#how-to-keep-these-notes-for-people-and-ai-agents).

## Keeping documentation true
- When a business rule or requirement changes, update the matching feature doc **in the same change**.
- When an architectural standard changes, update the matching rule doc and, if needed, this file.
- Each fact lives in one place. Link to it instead of copying it. API contracts live in the backend feature docs, and WebApp feature docs link to them.
