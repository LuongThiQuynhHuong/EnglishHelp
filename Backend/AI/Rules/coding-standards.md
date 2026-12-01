# Backend Coding Standards

The general rules live in [AGENTS.md](../../../AGENTS.md#rules-for-every-change-both-projects). This file adds the backend specifics.

## TypeScript and modules
- ESM (`"type": "module"`) with `module: NodeNext`. **Relative imports end in `.js`** even though the source is `.ts` (`import { env } from '../config/env.js'`). This is how Node's ESM resolution works.
- `strict`, `noUncheckedIndexedAccess`, `noImplicitReturns` and `useUnknownInCatchVariables` are on. Narrow `unknown` errors with `instanceof` or type guards.
- Use `import type` for type-only imports (`verbatimModuleSyntax` enforces it).
- Derive types from Zod (`z.infer<typeof schema>`) and from Prisma-generated types. Do not hand-write duplicates.
- Prefer named exports. Use no default exports except where a tool requires one (e.g. `prisma.config.ts`).

## Naming
| Thing | Convention | Example |
|---|---|---|
| Module files | `<feature>.<role>.ts` | `vocabulary.service.ts`, `vocabulary.schemas.ts` |
| Pure domain files | camelCase noun | `selection.ts`, `answerNormalization.ts` |
| Tests | `<file>.test.ts` next to source; integration tests `*.int.test.ts` | `scoring.test.ts` |
| Functions / variables | camelCase, verbs for functions | `selectMostMistaken`, `normalizeAnswer` |
| Types / classes | PascalCase | `VocabularyDto`, `AppError` |
| Constants | UPPER_SNAKE_CASE in `config/constants.ts` | `DEFAULT_REVIEW_GROUP_SIZE` |
| Error codes | UPPER_SNAKE_CASE strings, feature-prefixed where useful | `REVIEW_QUANTITY_EXCEEDS_AVAILABLE` |
| DB tables / columns | snake_case via Prisma `@@map` / `@map` | `vocabularies.incorrect_count` |
| JSON fields | camelCase | `incorrectCount` |

## Configuration and constants
- Only `src/config/env.ts` reads `process.env`. Everything else imports `env`.
- Business limits and defaults (field lengths, page sizes, group-size range, image limits, dashboard list size) live in `src/config/constants.ts` with a short comment each.

## Controllers
- Keep them thin: take validated `req.params` / `req.query` / `req.body`, call one service method, map the result to a DTO, and send the [response envelope](api.md#response-envelope).
- Never pass `req` or `res` into services.

## Services
- Business decisions belong here or in pure domain modules. Services are plain functions or objects created with their dependencies (repositories, storage, clock), so tests can substitute them.
- Multi-step writes use `prisma.$transaction`, invoked through the repository layer. See [database.md](database.md#transactions).

## Error handling
- Throw `AppError(code, httpStatus, details?)`. Never `throw 'string'`, and never send `res.status(500)` from a controller.
- Log with the request-scoped logger (`req.log`) in controllers and the injected logger elsewhere. Never `console.log` outside `config/env.ts`.
- Do not log full request bodies, base64 image data or file contents.

## Comments
Explain **why**: algorithm choices, tie-breaking, transaction boundaries, idempotency, file-cleanup ordering. Do not narrate code.

## Formatting and linting
- Prettier (`.prettierrc.json`: single quotes, trailing commas, 100 columns, LF). Markdown is excluded, so docs keep their hand-aligned tables.
- ESLint flat config (`eslint.config.js`): `typescript-eslint` `strictTypeChecked` + `stylisticTypeChecked`, `consistent-type-imports`, `eqeqeq`, `no-console`, and `eslint-config-prettier`. `npm run lint` must report zero warnings.
- A rule may be disabled only on a single line, with a comment explaining why (example: `console.error` in `config/env.ts`, which runs before the logger exists).

## TypeScript configs
- `tsconfig.json`: type-checks everything (`src`, `tests`, root `*.config.ts`) without emitting. Used by `npm run typecheck`, ESLint and editors.
- `tsconfig.build.json`: emits `src` to `dist/`, excluding `*.test.ts`. Used by `npm run build`.

## Testability
Keep pure logic separate from process-level side effects so it can be unit-tested. Example: `config/envSchema.ts` (pure `parseEnv`, tested) vs. `config/env.ts` (reads `process.env`, exits on error).
