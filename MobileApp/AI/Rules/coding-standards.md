# MobileApp Coding Standards

The general rules live in [AGENTS.md](../../../AGENTS.md#rules-for-every-change-both-projects). This file adds the mobile specifics.

## TypeScript
- `strict`, `noUncheckedIndexedAccess`, `noImplicitOverride`, `noImplicitReturns`, `noUnused*`, `verbatimModuleSyntax` are on (`tsconfig.json`, extends `expo/tsconfig.base`). Use `import type` for types.
- No `any`. API types come from the feature's `types.ts` / `api/*.ts`, which mirror `Backend/AI/Features/*`. Form types are inferred from Zod schemas (`z.input` for the form, `z.output` for the submitted values).
- `process.env.EXPO_PUBLIC_*` is typed in `src/types/env.d.ts` and read **only** in `config/env.ts` (literal property access: Expo inlines these at build time).
- Discriminated unions for state, not boolean soup.

## Components and screens
- Function components with named exports; file name = component name (PascalCase). Route files are the only default exports.
- A screen (`features/*/screens/`) gets data from feature hooks and composes components; components get props and raise events.
- Styles: `StyleSheet.create` at the bottom of the file, values from `@/theme/tokens` only. No inline literal colors, sizes or spacing.
- **No hardcoded display text** ([i18n.md](i18n.md)). This includes `accessibilityLabel`, `placeholder`, navigator titles and snackbar messages.
- Accessibility: text inputs have a label **and** an `accessibilityLabel` (Paper draws its label as decoration only; `FormTextInput` passes it through). Icon-only buttons have a translated `accessibilityLabel`. Screen titles inside cards use `accessibilityRole="header"`.

## Hooks
- Feature hooks wrap TanStack Query (`useQuery`, `useInfiniteQuery`, `useMutation`) and return typed data and actions.
- Navigation stays in screens, not in hooks (hooks stay testable and reusable).
- Effects that subscribe (unauthorized handler, language events) return their cleanup. Refs are written in effects, never during render (`react-hooks/refs`).
- `useWatch`, not `form.watch()` (React Compiler cannot memoize `watch`; lint rule `react-hooks/incompatible-library`).

## Naming
| Thing | Convention | Example |
|---|---|---|
| Components, screens | PascalCase `.tsx` | `VocabularyListScreen.tsx` |
| Hooks | `useX.ts` | `useVocabularyList` |
| Other modules | camelCase `.ts` | `vocabularyApi.ts`, `shareTextFile.ts` |
| Tests | `<file>.test.ts(x)` next to the source; full-app journeys in `src/test/journeys/` | `imageFile.test.ts` |
| Constants | UPPER_SNAKE_CASE, `as const`, types derived | `REVIEW_GROUP_SIZE` |
| Translation keys | `area.section.key` camelCase | `review.session.submit` |

## Where constants live
| Kind | File |
|---|---|
| Business limits, upload rules, page sizes, debounce times | `src/config/constants.ts` |
| Route paths | `src/config/routes.ts` |
| AsyncStorage keys | `src/config/storageKeys.ts` |
| Environment (API URL, Google client ID) | `src/config/env.ts` (validated with Zod) |
| Colors, typography, spacing, radius, elevation, dimensions, opacity | `src/theme/tokens.ts` |
| App name, slug, scheme, application ID | top of `app.config.ts` |

A literal with meaning (a limit, a timeout, a header name, a size) goes to its owner above; a literal whose meaning is obvious from the API (`flex: 1`, `index + 1`) does not.

## API calls
- Only `features/*/api/*.ts` call `apiRequest` / `apiDownloadText`. One function per endpoint; paths are built in one place.
- File uploads use React Native's FormData file part `{ uri, name, type }` (cast once, with a comment, because the DOM typings only know `Blob`).
- Never swallow errors: surface them through the hook so the screen renders `ErrorState`, a `FormError`, or a snackbar.

## Imports
`@/` = `src/` (tsconfig `paths`; Expo's Metro and `jest.config.js` `moduleNameMapper` follow it). Use `@/` outside the current feature and relative paths inside it. No file extensions in imports (Metro resolution).

## Formatting and linting
- Prettier (`.prettierrc.json`, same as the WebApp: single quotes, trailing commas, 100 columns, LF). Markdown is excluded.
- ESLint 9 flat config: `eslint-config-expo/flat` + `typescript-eslint` `strictTypeChecked` and `stylisticTypeChecked`, `consistent-type-imports`, `eqeqeq`, `no-console` (warn/error allowed), `eslint-config-prettier`. Zero warnings. `import/no-named-as-default-member` is off: it flags `i18n.t` on i18next's default export.
- A rule may be disabled only on a single line, with a comment explaining why.
