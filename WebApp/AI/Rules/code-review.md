# WebApp Code Review Checklist

Use this list when reviewing or self-reviewing a WebApp change. A "no" needs a fix or a written justification.

## Architecture
- [ ] Components do not call `fetch`/`httpClient` or build URLs. Data comes through feature hooks.
- [ ] No business rules (selection, scoring, duplicate detection) are reimplemented on the client.
- [ ] Nothing persists app data in browser storage. There is no silent fallback when the API fails.
- [ ] Existing shared components, hooks and utilities were reused.

## UI and UX
- [ ] All user-facing text uses translation keys, and both `en` and `vi` files were updated.
- [ ] No literal colors, sizes, spacing, radii or shadows; tokens only.
- [ ] Loading, empty and error (with Retry) states exist for every data view.
- [ ] Destructive actions have confirmation. Forms show inline validation.
- [ ] Works at phone width. Keyboard accessible. Labels and `aria-label`s present. Contrast rules respected ([ui-theme.md](ui-theme.md)).
- [ ] Any significant navigation change was explained to the user before implementation.

## Types and style
- [ ] No `any`, and no unexplained `@ts-expect-error`.
- [ ] API types match the backend feature docs.
- [ ] Hooks follow the rules of hooks; effects have correct dependencies.
- [ ] Comments explain why where it is not obvious.

## Tests and docs
- [ ] Tests added or updated for the changed behavior.
- [ ] `typecheck`, `lint`, `test` and `build` were **run and passed**.
- [ ] Feature doc status and decisions updated; `dependencies.md` updated if packages changed.
