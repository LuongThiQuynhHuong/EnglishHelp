# Backend Code Review Checklist

Use this list when reviewing or self-reviewing a backend change. A "no" needs either a fix or a written justification.

## Correctness
- [ ] Business rules match the feature doc. If the rule changed, the doc changed in the same diff.
- [ ] Multi-row writes run in one transaction. File operations are ordered as described in [database.md](database.md#transactions).
- [ ] Ordering is deterministic (final `id` tie-breaker).
- [ ] Counters change only through review submission or import.
- [ ] Duplicate review submission cannot double-count.
- [ ] Every query, including raw SQL, is scoped by `userId` (passed in from `getUserId(res)`). No fetch, update or delete by `id` alone, and another user's record answers `404`.

## Layering
- [ ] Controllers contain no business logic and do not import Prisma.
- [ ] Services do not import Express types or read `process.env`.
- [ ] Only repositories call Prisma. Only `images/` touches the file system.
- [ ] Pure domain modules have no I/O, and their clock/RNG are injected.

## API
- [ ] Input validated with Zod (params, query, body). Unknown keys stripped.
- [ ] Response uses the envelope. Errors use documented codes ([api.md](api.md)); new codes were added to both `errorCodes.ts` and `api.md`.
- [ ] No stack traces, SQL or paths in responses.

## Types and style
- [ ] No `any`, and no unexplained `@ts-expect-error`.
- [ ] Constants come from `config/constants.ts`; no magic numbers.
- [ ] Relative imports use the `.js` extension.
- [ ] Comments explain why where it is not obvious.

## Security
- [ ] Upload and import paths validate size, type and signature; no user-controlled paths.
- [ ] Nothing in the change widens network exposure or CORS without a documented reason.
- [ ] A new route is mounted behind `requireAuth` (only `/health` and `/auth/*` are public). Passwords, hashes, session tokens and cookies are never logged or returned.

## Tests and docs
- [ ] Unit tests for new or changed rules; integration test for new or changed endpoints.
- [ ] An endpoint that touches user data has an integration test with two accounts (the other one sees nothing or `404`) and a `401` test without a session.
- [ ] `typecheck`, `lint`, `format:check`, `test` and `build` (and `test:integration` when HTTP or the DB is touched) were **run and passed**.
- [ ] Schema changes come with a migration. Constrained ranges match `config/constants.ts` and the CHECK constraints.
- [ ] No module other than `server.ts` imports `config/env.ts`.
- [ ] Feature doc status and decisions updated. `dependencies.md` updated if packages changed.
- [ ] Learning notes updated (`LearningNote/`) when the change brings new technical knowledge or knowledge needed to fix an issue; see AGENTS.md → Learning notes.
