# MobileApp Dependencies

Installed in Phase 11 (2026-12-08) with `npx expo install`, which picks the versions that match the Expo SDK. Exact resolved versions are in `package-lock.json`. Before adding a package: confirm an existing dependency cannot do the job, install native packages with `npx expo install <pkg>` (never plain `npm install`), check `npm run doctor`, and add a row here.

## Runtime
| Package | Version | Purpose | Why this one |
|---|---|---|---|
| `expo` | ~58.1.1 | SDK, native modules, build tooling | Chosen setup (user decision 2026-12-08) |
| `react`, `react-native` | 19.3.0 / 0.88.1 | UI runtime | Fixed by the Expo SDK |
| `react-dom` | 19.3.0 | Peer of Expo Router's web pieces | Pinned to `react`'s exact version: `npm install` picked 19.3.1, which requires react 19.3.1 (ERESOLVE); `npx expo install react-dom` resolved it |
| `expo-router` | ~58.0.34 | File-based navigation, typed routes, `Stack.Protected` guards, `usePreventRemove` | Chosen setup |
| `react-native-screens`, `react-native-safe-area-context` | ~4.30.1 / ~5.11.1 | Native screens, safe areas | Required by Expo Router |
| `expo-linking`, `expo-constants`, `expo-status-bar` | ~58.0.x | Deep links, config, status bar | Required by Expo Router / template |
| `expo-asset` | ~58.0.21 | Asset loading | `expo-font` (used by `@expo/vector-icons`) requires it, and npm had nested it under `expo/node_modules` where `expo-font` could not resolve it (added 2026-12-09) |
| `@expo/vector-icons` | ^15.0.2 | Material Community icons (tabs, buttons) | Bundled with Expo; Paper uses the same icon set |
| `react-native-paper` | ^5.15.5 | Accessible Material 3 components (dialogs, snackbar, inputs, segmented buttons) | Themed from our tokens (`paperTheme.ts`); pure JS, no native code |
| `@tanstack/react-query` | ^5.108.7 | Server state, caching, infinite lists | Same library and patterns as the WebApp |
| `react-hook-form`, `@hookform/resolvers` | ^7.93.0 / ^7.0.12 | Forms with a Zod resolver | The WebApp's antd forms have no RN counterpart; RHF is the RN standard |
| `zod` | ^4.6.7 | Env, form and route-param validation | Same major as Backend and WebApp |
| `i18next`, `react-i18next` | ^27.2.11 / ^18.0.3 | Translations | Same as the WebApp, same keys |
| `expo-localization` | ~58.0.5 | Phone language for the first start | Official, no permissions |
| `@react-native-async-storage/async-storage` | 2.2.0 | The language hint (one key) | Expo SDK's pinned version |
| `expo-crypto` | ~58.0.9 | `randomUUID()` for review `submissionId` | RN has no `crypto.randomUUID` |
| `expo-image-picker` | ~58.0.10 | Camera and photo library | Official; handles permissions |
| `expo-document-picker` | ~58.0.5 | Choosing a backup file | Official |
| `expo-file-system` | ~58.0.16 | Writing the export to the cache folder (`File`, `Paths`) | Official; new object API |
| `expo-sharing` | ~58.0.24 | Share sheet for the export | Official |
| `@react-native-google-signin/google-signin` | ^17.0.0 | Native Google account picker → ID token for `POST /auth/google` | Peers `expo >=52.0.40` (optional), `react`/`react-native` `*`; MIT. Needs a development build. Its config plugin is **not** used: without Firebase it only adds an iOS URL scheme and requires an iOS client ID; Android needs no native config (added 2026-12-09) |
| `expo-build-properties` | ~58.0.12 | `android.usesCleartextTraffic` for HTTP development servers | Official config plugin; no edits to generated native folders |

## Development
| Package | Version | Purpose |
|---|---|---|
| `typescript` | ~6.0.3 | Type checking (same constraint as the WebApp: `typescript-eslint` supports `<6.1.0`) |
| `jest`, `jest-expo`, `@react-native/jest-preset` | ~30.5.2 / ~58.0.16 / ~0.88.2 | Test runner and Expo preset. `jest-expo` peers `@react-native/jest-preset ^0.88.1`, which npm had only as a transitive copy, so it is declared |
| `@testing-library/react-native`, `test-renderer` | ^14.1.1 / ^1.3.3 | Behavior tests (RNTL 14 peers `test-renderer ^1`; Expo Router's testing helpers peer RNTL ≥ 14) |
| `@types/jest`, `@types/react` | 30.0.0 / ~19.3.0 | Type definitions |
| `eslint`, `eslint-config-expo`, `typescript-eslint` | ^9.39.5 / ~58.0.4 / ^8.75.0 | Linting |
| `prettier`, `eslint-config-prettier` | ^3.10.2 / ^10.2.0 | Formatting |

## Version constraints (read before upgrading)
- **Expo packages move together.** Upgrade with `npx expo install expo@<sdk> --fix`, never one native package alone; `npm run doctor` must pass.
- **ESLint stays on 9.** `eslint-config-expo` brings `eslint-plugin-react` 7.37 (peer `eslint ^9.7` at most) and `eslint-plugin-import` 2.32 (peer up to `^9`). The WebApp is on ESLint 10; the projects are independent.
- **TypeScript stays on 6.0.x** (`typescript-eslint` peer `<6.1.0`).
- **`react-dom` must equal `react`'s exact version** (see above).

## Audit status (2026-12-09)
`npm audit`: 22 moderate, 0 high, 0 critical. All come from `glob` / `minimatch` advisories (GHSA-3g3m-2fjr-6pw4, GHSA-qxr8-q827-836c, GHSA-c6wh-w8c3-cv3g, GHSA-g3hv-75wg-m249, GHSA-c859-jr93-m5j4) inside Jest's coverage tooling (`test-exclude`, `babel-plugin-istanbul`, `@jest/reporters`) and Expo's build tooling (`@expo/fingerprint`). These run on the developer machine only and are not part of the app bundle. The only fixes npm offers are downgrades across majors (`expo@52`, `jest-expo@56`), which would break the SDK. Re-check after each SDK or Jest upgrade.

## Deliberately not used
| Not used | Instead |
|---|---|
| `axios` | `fetch` in `shared/api/httpClient.ts` (native cookie jar) |
| `@react-native-cookies/cookies`, token storage, `expo-secure-store` | The platform cookie store via `credentials: 'include'`; fallback only if the device checks fail ([networking-and-auth.md](networking-and-auth.md)) |
| Redux / Zustand | TanStack Query + one `useReducer` for the review session |
| `expo-image` | React Native `Image` is enough for single thumbnails; it shares the cookie handling of `fetch` on Android |
| NativeWind / styled-components | `StyleSheet` + tokens + Paper theme |
| `@react-native-community/netinfo` | Network failures are detected per request (`ApiError` kind `network`) |
| Detox / Maestro | Journey tests with RNTL + the manual checklist ([testing.md](testing.md)) |
