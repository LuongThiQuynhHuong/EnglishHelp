# Learning Notes: English Helper

A practical course in the PERN stack (PostgreSQL, Express, React, Node.js), using this project's real code. One file per lesson, so each stays short enough to read in one sitting.

Each lesson has the same parts:

| Part | What it gives you |
|---|---|
| **Goal** | What the phase built, in one or two lines |
| **What you learn** | The knowledge, explained briefly |
| **Where to see it** | The exact file and line that shows each idea |
| **Problems we hit, and how we solved them** | Real issues from building the phase: symptom → cause → fix → lesson |
| **Try it** | Small experiments that make the ideas stick |

**Setup:** start PostgreSQL (`npm run db:up` in `Backend`), then `npm run dev` in both `Backend/` and `WebApp/`, and open http://localhost:5173. Details are in [the project README](../README.md). Line links are kept current (see *Quality* below); if one has moved anyway, search the file for the name shown.

## Start here
- **New to web development?** Open [course/index.html](course/index.html) in a browser: a beginner-to-advanced HTML course (37 lessons) that teaches JavaScript, TypeScript, PostgreSQL, Express, React and React Native from zero, using this project's code. The notes below are the short reference version.
- [The big picture: one request, every layer](big-picture.md): follow one action (saving a word) from the browser to the database and back. Read this first.

## Lessons, in the order they were built
| # | Lesson | Main ideas |
|---|---|---|
| 1 | [Project structure and dependencies](phase-01-project-structure.md) | Two projects, peer dependencies, `overrides`, docs as code |
| 2 | [Tooling, theme, i18n, navigation](phase-02-tooling-theme-i18n.md) | Strict TypeScript, design tokens, type-safe translations |
| 3 | [Database and backend foundation](phase-03-database-and-backend.md) | Docker, Prisma migrations, app factory, error codes, test harness |
| 4 | [A complete CRUD feature](phase-04-crud-feature.md) | Layers, validation, pagination, search, data provider |
| 5 | [File uploads and external links](phase-05-uploads-and-links.md) | Safe uploads, order of operations, row locks |
| 6 | [Business rules you can trust](phase-06-business-rules.md) | Pure functions, injected time and randomness, idempotency |
| 7 | [Complex client state with a reducer](phase-07-client-state.md) | State machine, route-scoped context, leave guards |
| 8 | [Settings and a backup you can trust](phase-08-settings-and-backup.md) | Streaming, strict validation, all-or-nothing import |
| 9 | [Shipping quality](phase-09-shipping-quality.md) | Code splitting, real-browser checks, journey tests |
| 9b | [Changing a live data model: word class and IPA](phase-09b-word-class-and-ipa.md) | Nullable first, PATCH semantics, safe backfill |
| 10 | [Accounts: passwords, sessions, per-user data](phase-10-accounts.md) | scrypt, hashed session tokens, cookie flags, isolation |
| 10b | [Sign in with Google](phase-10b-google-sign-in.md) | Verifying an ID token, account linking, StrictMode |
| 11 | [A React Native client for the same API](phase-11-mobile-app.md) | Expo Router guards, native cookie jar, emulator vs LAN, async RNTL |

## Look things up
- [Troubleshooting index](troubleshooting.md): you see a symptom, it tells you the likely cause and where to look.
- [Debugging techniques](debugging-techniques.md): the methods used throughout the project.
- [Capstone exercise: add a `note` field](capstone-note-field.md): touches every layer; the best way to check your understanding.

## How to keep these notes (for people and AI agents)
The rule lives in [AGENTS.md](../AGENTS.md#learning-notes). In short: **a change that brings new technical knowledge, or knowledge needed to fix an issue, updates these notes in the same change.**

**Add a note when the change…**
- uses a technique, library behaviour, algorithm or pattern that the notes do not explain yet;
- fixes a bug whose cause was not obvious (symptom → cause → fix → lesson);
- needs an environment or tooling workaround (for example the Windows path-case problem with Vitest);
- makes a security or data-safety decision that a newcomer could get wrong;
- adds an error or symptom someone will search for later.

**Do not add a note for** renames, formatting, copy changes, or code that only repeats a pattern the notes already teach.

**Where it goes**
1. A change that belongs to an existing lesson updates that lesson's file: a row in *Where to see it*, a row in *Problems we hit*, or a bullet in *What you learn*.
2. A new feature or a new area gets a new lesson file `phase-NN-<topic>.md`, copied from the parts in the table above, plus a row in the lesson table in this README and `← Previous · Index · Next →` links at the bottom of the files next to it.
3. A symptom someone could search for also gets a row in [the troubleshooting index](troubleshooting.md). A reusable method gets an item in [the debugging techniques](debugging-techniques.md).
4. The [HTML course](course/index.html) teaches the same code at beginner level. A change to code that a lesson quotes, or to behaviour a lesson describes, updates that lesson too (search `course/*.html` for the file path). A new lesson is one HTML file, copied from an existing lesson, plus one entry in `PARTS` in [course/assets/course.js](course/assets/course.js).

**Quality**
- Write for a developer who has not seen this code. Explain the *why*; the code already shows the *what*.
- Only write what really happened or what the code really does. Say so plainly when a cause was not isolated.
- Link to the real file (with a line where it helps). Check that every link resolves, and that each line link still points at the code it names.
- Keep a lesson file under about 250 lines. If it grows past that, split it.
- Never put secrets, tokens, client IDs or personal data in a note.
