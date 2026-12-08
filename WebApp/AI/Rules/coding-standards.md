# WebApp Coding Standards

The general rules live in [AGENTS.md](../../../AGENTS.md#rules-for-every-change-both-projects). This file adds the frontend specifics.

## TypeScript
- `strict`, `noUncheckedIndexedAccess`, `noUnusedLocals/Parameters` and `verbatimModuleSyntax` are on. Use `import type` for types.
- Relative imports include the `.ts`/`.tsx` extension (`allowImportingTsExtensions` with the bundler resolution).
- Types for API data come from the feature's `types.ts`, which mirrors the backend DTOs documented in `Backend/AI/Features/*`. Form types are inferred from Zod schemas.
- Discriminated unions for state (`{ status: 'loading' } | { status: 'error', error } | …`), not boolean soup.

## Components
- Function components with named exports. One component per file; the file name equals the component name (`VocabularyForm.tsx`).
- Keep them small. A component that fetches **and** renders a complex layout should be split into a page (data) and a view component (props).
- Props interfaces are named `<Component>Props`. Avoid prop drilling deeper than 2 levels; use a feature hook or context.
- **No hardcoded display text.** Everything a person reads goes through `t('…')` in both `en` and `vi`, including `aria-label`, `placeholder`, `title`, `alt`, language names and tooltips ([i18n.md](i18n.md#what-must-be-translated)). Only the user's own vocabulary data is shown untranslated.
- **No hardcoded colors, sizes or spacing.** Use theme tokens ([ui-theme.md](ui-theme.md)).
- Accessibility: every input has a label; icon-only buttons have `aria-label` (translated); images have `alt` (the word, or a translated description).

## Hooks
- File and function names start with `use`. One responsibility per hook.
- Feature hooks return a typed object (`{ data, isLoading, error, retry, … }`), never a raw query result spread into components.
- Follow the Rules of Hooks (enforced by `eslint-plugin-react-hooks`). Comment non-obvious effect dependencies.

## Naming
| Thing | Convention | Example |
|---|---|---|
| Component files | PascalCase `.tsx` | `ReviewProgress.tsx` |
| Hooks | `useX.ts` | `useReviewSession.ts` |
| Other modules | camelCase `.ts` | `dictionaryLinks.ts`, `reviewApi.ts` |
| Tests | `<file>.test.ts(x)` next to source | `dictionaryLinks.test.ts` |
| Constants | UPPER_SNAKE_CASE in `config/constants.ts` | `REVIEW_QUANTITY_PRESETS` |
| Translation keys | `area.section.key` camelCase | `review.session.submit` |

## API calls
- Only `api/` modules and `app/dataProvider.ts` call `httpClient`. Endpoint paths are built in exactly one place per endpoint.
- Never swallow errors. Surface them through the hook so the page renders an `ErrorState`, or a localized notification for mutations.

## Comments
Explain why: reducer transitions, navigation guards, data-provider mappings, i18n wiring, import/export flow.

## Imports
- Use `@/` (= `src/`) for anything outside the current feature folder: `import { Page } from '@/shared/components/Page.tsx'`. Use relative paths inside a feature.
- The alias is defined twice and must stay in sync: `paths` in `tsconfig.app.json` and `resolve.alias` in `vite.config.ts`.

## Formatting and linting
- Prettier (`.prettierrc.json`: single quotes, trailing commas, 100 columns, LF). Markdown is excluded.
- ESLint flat config (`eslint.config.js`): `typescript-eslint` `strictTypeChecked` + `stylisticTypeChecked`, `react-hooks` (recommended-latest), `react-refresh` (vite), `consistent-type-imports`, `eqeqeq`, `no-console` (warn/error allowed), and `eslint-config-prettier`. Zero warnings.
- A rule may be disabled only on a single line, with a comment explaining why.

## TypeScript configs
`tsconfig.json` is a solution file referencing `tsconfig.app.json` (browser code in `src/`, includes tests) and `tsconfig.node.json` (`vite.config.ts`). `npm run typecheck` checks both.
