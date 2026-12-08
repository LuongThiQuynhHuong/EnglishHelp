# WebApp Dependencies

Installed in Phase 1 (2026-12-01). Exact resolved versions are in `package-lock.json`. Before adding a package, confirm an existing dependency cannot do the job, check its peer and engine ranges against the constraints below, and add a row here.

## Runtime
| Package | Version | Purpose | Why this one |
|---|---|---|---|
| `react`, `react-dom` | ^19.3.1 | UI library | Required by spec |
| `@refinedev/core` | ^5.0.12 | Data provider, resources, CRUD hooks, i18n bridge | Required by spec |
| `@tanstack/react-query` | ^5.108.4 | `useQuery` for non-CRUD calls (health check; later review, statistics, settings) | Already Refine's query engine (same single copy, shares Refine's client). Declared explicitly (added 2026-12-01) because our code imports it directly; keep the version range in line with what Refine resolves |
| `@refinedev/antd` | ^6.0.3 | Refine ↔ Ant Design integration (`ThemedLayout`, `useTable`, `useForm`, notifications) | Official integration for the required UI kit |
| `@refinedev/react-router` | ^2.0.4 | Refine router provider | Official adapter; drives menu and route state |
| `react-router` | ^7.18.7 | Client-side routing | Required by the Refine adapter (`^7.0.2`) |
| `antd` | ^5.29.3 | Component library | Required by spec |
| `@ant-design/icons` | ^5.6.1 | Icons | Matches the antd 5 generation |
| `dayjs` | ^1.11.23 | Dates (antd's date library) | Already required by antd/Refine; used for display formatting + locale |
| `zod` | ^4.6.7 | Form and env validation | Required by spec; same major as the backend |
| `i18next`, `react-i18next` | ^27.2.10 / ^18.0.3 | Translations | De-facto React i18n standard; Refine's i18nProvider wraps it |

## Development
| Package | Version | Purpose |
|---|---|---|
| `vite`, `@vitejs/plugin-react` | ^8.4.0 / ^6.3.0 | Dev server and bundler (required by spec) |
| `typescript` | ~6.0.3 | Type checking (see constraint below) |
| `vitest`, `jsdom` | ^5.1.2 / ^29.1.1 | Test runner and DOM environment |
| `@testing-library/react`, `@testing-library/dom`, `@testing-library/user-event` | ^16.3 / ^10.4 / ^14.6 | Behavior-focused component tests |
| `eslint`, `@eslint/js`, `typescript-eslint`, `globals` | ^10.16 / ^10.0 / ^8.74 / ^17.15 | Linting |
| `eslint-plugin-react-hooks`, `eslint-plugin-react-refresh` | ^7.1.1 / ^0.5.8 | Hooks rules; Vite fast-refresh safety |
| `eslint-config-prettier`, `prettier` | ^10.1.9 / ^3.10.1 | Formatting |
| `@types/react`, `@types/react-dom`, `@types/node` (^22) | — | Type definitions (`@types/node` for `vite.config.ts`) |

## Version constraints (read before upgrading)
- **antd stays on v5.** `@refinedev/antd@6` peers `antd ^5.23.0`. antd 6 is published but unsupported, so upgrade only when Refine supports it. Keep `@ant-design/icons` on v5 with it.
- **react-router stays on v7.** `@refinedev/react-router@2` peers `react-router ^7.0.2`; v8 is published but unsupported.
- **TypeScript stays on 6.0.x.** `typescript-eslint@8.74` supports `<6.1.0`.
- **jsdom stays on v29.** jsdom 30+ requires Node `^22.22.2`, and the developer machine runs Node 22.14. Revisit after a Node upgrade.
- **`overrides["path-to-regexp"]: ^8.4.2`.** `@refinedev/antd → @ant-design/pro-layout@7.22.7` pins `path-to-regexp@8.2.0`, which has high-severity ReDoS advisories (GHSA-j3q9-mxjg-w52f, GHSA-27v5-c462-wpq7). The override moves it to the patched 8.x minor (same major, compatible API). `npm audit fix --force` would have downgraded `@refinedev/antd`. Remove the override when pro-layout ships a patched range. After the override, `npm audit` reports 0 vulnerabilities.

## Phase 10 (accounts, 2026-12-07)
No new package. Login, registration and log out use Refine's `authProvider`, `Authenticated`, `useLogin`, `useRegister`, `useLogout` and `useGetIdentity` (`@refinedev/core`), Ant Design `Form`, Zod and `fetch`. Do not add an auth, session or JWT library: the session is an HttpOnly cookie that the browser handles ([auth.md](../Features/auth.md)). Sign in with Google (2026-12-08) also added **no package**: Google's own script (`https://accounts.google.com/gsi/client`) is loaded at runtime by `features/auth/googleIdentity.ts`, only on the login and register pages and only when `VITE_GOOGLE_CLIENT_ID` is set. Its small typed surface lives in that file, so no `@types/…` or wrapper library (`@react-oauth/google` etc.) is needed.

## Deliberately not used
| Not used | Instead |
|---|---|
| `axios` | Native `fetch` in `shared/api/httpClient.ts` (also sends the session cookie) |
| Auth/JWT/session libraries, `js-cookie`, `@react-oauth/google` | HttpOnly cookie set by the backend; Refine's `authProvider`; `googleIdentity.ts` for the Google button |
| Redux / Zustand / Jotai | Refine + TanStack Query for server state; one `useReducer` for the review session |
| `react-hook-form`, `@refinedev/react-hook-form` | Refine antd `useForm` + Zod rule adapter (single form system) |
| `@refinedev/simple-rest` | Custom data provider matching our API |
| `i18next-http-backend`, `i18next-browser-languagedetector` | Bundled JSON resources; backend-persisted language + a startup hint |
| `msw` | `vi.fn()` mocks at the `httpClient` boundary |
| Playwright | Manual E2E checklist for now ([testing.md](testing.md#manual-end-to-end-checklist)) |
