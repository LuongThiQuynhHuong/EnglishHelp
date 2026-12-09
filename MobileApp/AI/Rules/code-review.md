# MobileApp Code Review Checklist

Use this list when reviewing or self-reviewing a MobileApp change. A "no" needs a fix or a written justification.

## Architecture
- [ ] Route files in `src/app/` only re-export screens or configure navigators.
- [ ] Screens and components do not call `fetch`/`httpClient` or build URLs; data comes through feature hooks.
- [ ] No business rules (selection, scoring, duplicate detection) are reimplemented on the client.
- [ ] Nothing but the language hint is stored on the phone. No token, password, cookie or account data in AsyncStorage, files or logs.
- [ ] New requests go through `httpClient` (cookie sent, 401 signs out). New uploads use the `{ uri, name, type }` FormData part.
- [ ] Mutations that change words invalidate through `useInvalidateUserData`.
- [ ] Listeners, subscriptions and timers have a cleanup (`useEffect` return); refs are not written during render.
- [ ] Native behavior changes go through `app.config.ts` plugins, never through generated `android/` / `ios/`.
- [ ] Existing shared components, hooks and utilities were reused.

## UI and UX
- [ ] All display text uses translation keys in both `en` and `vi`, including `accessibilityLabel`, `placeholder`, navigator titles and snackbar text. Search the diff for string literals in JSX and in `title` / `label` / `description` props.
- [ ] No literal colors, sizes, spacing, radii or elevation; tokens only. New color pairs added to `contrast.test.ts` and [ui-theme.md](ui-theme.md).
- [ ] Loading, empty and error (with Retry) states exist for every data view.
- [ ] Destructive actions have a confirmation dialog; forms show validation under the field.
- [ ] Inputs have an accessibility label, icon-only buttons a translated `accessibilityLabel`, touch targets ≥ 48dp.
- [ ] Any significant navigation change was explained to the user before implementation.

## Types and style
- [ ] No `any`, no non-null assertions, no unexplained `@ts-expect-error` or lint disable.
- [ ] API types match the backend feature docs.
- [ ] Meaningful literals live in `config/` or `theme/` ([coding-standards.md](coding-standards.md#where-constants-live)).
- [ ] Comments explain why where it is not obvious.

## Tests and docs
- [ ] Unit tests for pure logic; a journey test for a changed user flow ([testing.md](testing.md)).
- [ ] `typecheck`, `lint`, `format:check`, `test` and `build` were **run and passed**; device checks run or reported as not run.
- [ ] Feature doc and `dependencies.md` updated; learning notes updated when the change teaches something ([AGENTS.md](../../../AGENTS.md#learning-notes)).
