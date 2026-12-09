# MobileApp Testing

## Commands (run in `MobileApp/`)
| Command | Checks |
|---|---|
| `npm run typecheck` | `tsc --noEmit` over app, config and tests |
| `npm run lint` | ESLint, zero warnings |
| `npm run format:check` | Prettier |
| `npm test` | Jest (`jest-expo` preset) |
| `npm run build` | `expo export --platform android`: bundles the JavaScript as the release app would (catches module-resolution errors that Jest cannot) into `dist/` (git-ignored) |
| `npm run doctor` | `expo-doctor`: SDK version alignment of native packages |

Definition of done for a MobileApp change: `typecheck`, `lint`, `format:check`, `test` and `build` pass, and the manual checks below for the touched behavior were run on a device or emulator, or reported as **not run**.

## Test layers
| Layer | Where | What |
|---|---|---|
| Pure units | next to the source (`*.test.ts`) | review reducer, setup rules, start params, image file checks, error mapping, httpClient against a fake `fetch` and `XMLHttpRequest` (transport, timeout, cancel), highlight, dictionary links, contrast, i18n key parity |
| Full-app journeys | `src/test/journeys/*.test.tsx` | the real route tree, layouts, providers and screens against a fake backend: sign-in/register/log-out, vocabulary list/create/delete/search, review setup → session → results and the leave guard, settings and backup |

Journeys render the whole app with `renderApp(path)` (`src/test/renderApp.tsx`, a thin wrapper over Expo Router's `renderRouter`) and fake the backend with `mockApi(...)` (`src/test/mockApi.ts`). The real `httpClient`, hooks, query client and navigation run; only `fetch` and `XMLHttpRequest` are replaced (multipart goes through `XMLHttpRequest`; each recorded call has a `transport`). A handler can return `'network-error'` or `'hang'` (no answer until the request is aborted). Fixtures typed against the app's own API types are in `src/test/fixtures.ts`.

Native modules a journey touches are mocked in that test file (`expo-sharing`, `expo-file-system`, `expo-document-picker`); `jest-expo` provides the rest. AsyncStorage uses the package's own Jest mock (`src/test/setup.ts`).

## Rules for journey tests
- **Await every `fireEvent`, `render` and `cleanup`.** React Native Testing Library 14 is async; an un-awaited call leaves an open `act()` scope and the *next* test's effects never run (its screen stays empty). `@typescript-eslint/no-floating-promises` reports a forgotten `await`.
- Query like a person: `getByRole('header' | 'button', { name })`, `getByLabelText` for inputs, `getByText` for content. Paper buttons with an icon include the icon glyph in their computed name, so press them by their label text.
- Expected texts come from `i18n.t(...)` with the real keys, never hard-coded English, so a missing key fails the test.
- A dialog's confirm button often repeats the label of the button that opened it; take the last match (`lastOf`, `src/test/lastOf.ts`).
- Assert what reached the backend through `calls` (method, path, query, JSON body, `credentials`, `transport`). Multipart parts are checked with a spy on `FormData.prototype.append`, because Jest runs on Node, whose `FormData` turns React Native's `{ uri, name, type }` file part into text.
- First renders load many modules; `asyncUtilTimeout` is 5 s (`src/test/setup.ts`).
- Real timers. Do not add fake timers to a journey unless the behavior under test needs them.
- A fake backend cannot show which native code runs. Jest passed while every upload failed on the device, because `expo/fetch` rejects React Native file parts only on a device. Anything that touches native networking, files or permissions needs the device checklist below.

## Building the development app on Windows
`npm run android:run` compiles C++ for `react-native-screens`, `react-native-worklets` and `react-native-reanimated` (the last two come with `expo-router`). Two Windows limits stopped it; both are worked around on this machine (first successful build 2026-12-09):

| # | Symptom | Cause (proven) | Workaround |
|---|---|---|---|
| 1 | `ld.lld: error: undefined symbol: std::__ndk1::…` | The SDK path has a space, so CMake calls the 8.3 short name `CLANG_~1.EXE` (= `clang++.exe`, shown by `dir /x`); without `++` in its name clang links as C and skips libc++ | Junction `C:\Android\Sdk` → the real SDK, and `sdk.dir=C:/Android/Sdk` in `android/local.properties`. Remove the junction with `rmdir C:\Android\Sdk` (never `rmdir /s`) |
| 2 | `ninja: error: mkdir(CMakeFiles/reanimated.dir/E_/…/CSS/common/transforms): No such file or directory` | The object path embeds the project path twice and passes 260 characters; the SDK's CMake 3.22.1 ships ninja 1.10.2, which cannot use long paths | Windows long paths on (`LongPathsEnabled=1`, admin), plus CMake 3.31.6 with ninja 1.12.1 (copied from Visual Studio 2022 into `C:\Android\cmake-3.31.6`, a path without spaces) and `cmake.dir=C:/Android/cmake-3.31.6` in `android/local.properties`. A `subst` drive does not help: Expo autolinking returns real `E:\…` paths (and fails on a project at a drive root) |

`android/` is generated and git-ignored: after `npx expo prebuild --clean`, write both `local.properties` lines again.

- `expo run:android` builds only the connected device's ABI (x86 for the emulator). A phone needs arm64: `gradlew app:assembleDebug -PreactNativeArchitectures=arm64-v8a,x86` in `android/`.
- The debug build loads JavaScript from Metro at `localhost:8081`: connect the phone with adb (USB or wireless debugging) and run `adb reverse tcp:8081 tcp:8081`.

## Manual end-to-end checklist
Run on the Android emulator (`adb reverse`) **and** a phone on the LAN ([networking-and-auth.md](networking-and-auth.md)), against a running backend. Record evidence (screenshot or log) for each step; a step without evidence is **NOT RUN**.

| # | Step | Expected |
|---|---|---|
| 1 | Start with the backend stopped | "Cannot reach the server" with the server address and Retry within about 15 s (`REQUEST_TIMEOUT_MS`); Retry works once the backend runs |
| 2 | Register a new account | Home opens; language chosen on the register screen is kept |
| 3 | Add a word with a photo from the camera and one from the library | Both saved; images show in the list and on the detail screen (cookie reaches `/images/:key`) |
| 4 | Search part of a meaning | Matches highlighted |
| 5 | Edit and delete a word | Confirmations, snackbars, lists refreshed |
| 6 | Review: start, answer, try Back mid-session, stay, submit | Leave dialog; results with score; Home statistics updated |
| 7 | Settings: switch to Vietnamese, change group size | Whole app in Vietnamese; restart the app: still Vietnamese on the first frame |
| 8 | Export backup, save to Files/Drive; import it again | Share sheet; import report shows duplicates skipped |
| 9 | Kill the app and reopen | Still signed in (cookie persisted) |
| 10 | Log out | Sign-in screen; Back does not return to signed-in screens |
| 11 | Sign in with Google (dev build with the Android OAuth client) | Home opens |

iOS: not built or run (requires macOS); every iOS check is NOT RUN.

### Last run
Android emulator (API 29, x86, `-gpu swiftshader_indirect`), development build, backend on the LAN address, 2026-12-09. A phone on the LAN: NOT RUN.

| # | Result | Evidence |
|---|---|---|
| 1 | PASS after the timeout fix: error screen 15 s after "Connecting…", Retry → Home. Before it, "Connecting…" never ended | timed screenshots |
| 2 | PASS | Home in the chosen language; database row |
| 3 | Library: PASS after the `XMLHttpRequest` fix (`PUT …/image` 200, image shown). Camera: NOT RUN | screenshot, backend log |
| 4–7, 9, 10 | PASS | screenshots, backend log |
| 8 | Export PASS; import PASS after the fix (report "Imported 1"). Saving to Files/Drive: NOT RUN | screenshots, backend log |
| 11 | NOT RUN (needs a Google account on a device) | — |
