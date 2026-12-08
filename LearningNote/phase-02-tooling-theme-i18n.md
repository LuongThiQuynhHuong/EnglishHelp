# Phase 2 — Tooling, theme, i18n, navigation

**Goal:** strict TypeScript, lint, tests, a design-token theme, English/Vietnamese translations, and the Refine app shell with its menu.

## What you learn
1. **Strict TypeScript + zero-warning lint** catch whole classes of bugs before running anything (e.g. a promise you forgot to await, an unsafe `any`).
2. **Design tokens:** every color, size and spacing lives in one file. Components never contain literal colors, so the look can change in one place.
3. **Accessibility as a test:** color contrast (WCAG) is checked by a unit test, so a design mistake fails the build like a bug.
4. **Type-safe i18n:** translation keys are typed, so a misspelled key or a missing Vietnamese text is a compile error.
5. **Escape hatches are explicit:** where a library needs runtime keys, there is one documented function for it instead of casts everywhere.
6. **App shell with Refine:** resources define the menu; the provider tree (theme → antd app → Refine → routes) is built once.
7. **Telemetry awareness:** some libraries send data out by default; this one is switched off because the app must work offline.

## Where to see it
| Knowledge | Code example | Look for |
|---|---|---|
| Tokens: one place for visual values | [tokens.ts:21](../WebApp/src/theme/tokens.ts#L21) | `primaryText` and the comment on why it exists |
| Tokens → Ant Design theme | [antdTheme.ts:62](../WebApp/src/theme/antdTheme.ts#L62) | `primaryColor`: black text on green buttons |
| Accessibility enforced by a test | [contrast.test.ts:10](../WebApp/src/theme/contrast.test.ts#L10) | Each color pair and its minimum ratio |
| Missing translation = compile error | [resources.ts:53](../WebApp/src/i18n/resources.ts#L53) | `export const vi: typeof en` |
| The one i18n escape hatch | [i18n/index.ts:49](../WebApp/src/i18n/index.ts#L49) | `translateDynamic` for Refine and backend codes |
| Language side effects in one place | [i18n/index.ts:33](../WebApp/src/i18n/index.ts#L33) | `<html lang>`, dayjs locale, startup hint |
| Menu from resources | [resources.tsx:23](../WebApp/src/app/resources.tsx#L23) | Order = menu order; labels rebuilt on language change |
| Telemetry off | [AppShell.tsx:52](../WebApp/src/app/AppShell.tsx#L52) | `disableTelemetry: true` |

## Problems we hit, and how we solved them
| Symptom | Cause | Fix | Lesson |
|---|---|---|---|
| Tests: "useLocation() may be used only in the context of a `<Router>`" although there was a router | Vitest loaded **two copies** of `react-router` (one for our code, one for Refine), so Refine could not see our router | `server.deps.inline: [/@refinedev\//]` in [vite.config.ts:72](../WebApp/vite.config.ts#L72) | "Context not found" with a provider clearly present usually means duplicate packages |
| `t(key)` rejected Refine's keys (they are only known at runtime) | Typed `t()` accepts only known keys, by design | One function, `translateDynamic`, for runtime keys | Keep strictness; make the exception visible and documented |
| A language test passed alone but failed after others | `localStorage` kept the language hint from a previous test | Clear storage and reset the language after each test ([setup.ts](../WebApp/src/test/setup.ts)) | Tests must not share state; reset globals in setup |
| Lint errors such as `only-throw-error`, `react-refresh/only-export-components`, Zod `message` deprecated | Rules for throwing real `Error`s, fast-refresh-safe files, Zod 4 API | A `DataProviderError` class ([dataProvider.ts:143](../WebApp/src/app/dataProvider.ts#L143)); helpers moved to their own files ([isNewWord.ts](../WebApp/src/shared/utils/isNewWord.ts)); Zod `error:` instead of `message:` | Lint messages teach the library's current best practice; read the rule's docs |
| White text on the brand green was barely readable | Contrast 1.9:1 (needs 4.5:1) | Black text on green; a darker `primaryText` for green text | Check contrast with numbers, not by eye |
| antd layout crashed in tests | jsdom has no `window.matchMedia` | A small polyfill emulating a desktop screen ([setup.ts:33](../WebApp/src/test/setup.ts#L33)) | jsdom is not a browser; polyfill only what the code needs |

**Try it:**
- Misspell a key, e.g. `t('navigation.hmoe')`, and run `npm run typecheck`. What happens?
- Change `primaryText` in `tokens.ts` to `#9ACD32` and run `npm test`. Which test fails, and why?

---

← [Phase 1 — Project structure and dependencies](phase-01-project-structure.md) · [Index](README.md) · [Phase 3 — Database and backend foundation](phase-03-database-and-backend.md) →
