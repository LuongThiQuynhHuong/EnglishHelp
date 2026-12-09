# Phase 11–16 — A React Native client for the same API

**Goal:** an Android app in `MobileApp/` with everything the WebApp does (accounts, vocabulary with camera photos, search, review, settings, backup), built with Expo and talking to the **unchanged** backend.

```text
Phone (Expo app)                                   PC
 src/app routes ─► screens ─► hooks ─► httpClient ──fetch──► adb reverse / LAN ──► Express API ──► PostgreSQL
                                          │ credentials: 'include'
                                          └─ cookie kept by Android's CookieManager (not by our code)
```

## What you learn
1. **A second client is a contract test for the API.** The backend did not change: same endpoints, same error codes, same cookie. Anything the WebApp got "for free" from the browser had to be found and replaced on the phone (cookie store, file download, file picker, `<a target=_blank>`).
2. **Expo Router = folders are routes.** `src/app/(auth)` and `src/app/(app)` are *groups* (the parentheses do not appear in the URL). `Stack.Protected guard={…}` shows one group or the other from the auth status, so sign-in and sign-out need no `navigate` call.
3. **Route files stay empty.** Each one re-exports a screen from `features/`. The folder structure of the app is the URL structure; the folder structure of the code is the feature structure.
4. **Cookies on a phone.** `fetch` (in Expo SDK 58: `expo/fetch`), `XMLHttpRequest` and image loading all go through the platform networking stack. On Android they all forward cookies through `ForwardingCookieHandler` (backed by the system `CookieManager`), so an HttpOnly session cookie works like in a browser, and the app never touches it. CORS and `SameSite` are browser rules and do not apply.
5. **`localhost` is a different machine.** On an emulator, `localhost` is the emulator. `adb reverse tcp:3000 tcp:3000` forwards the device's port to the PC, so the backend can stay on `127.0.0.1`. A phone on Wi-Fi needs the PC's LAN IP and `HOST=0.0.0.0`.
6. **Android blocks plain HTTP** in release-like builds. It is allowed through a config plugin (`expo-build-properties`), only when the API URL is `http://`. Native settings live in `app.config.ts`; the generated `android/` folder is never edited.
7. **`EXPO_PUBLIC_*` is inlined at build time.** Change `.env`, then restart Metro. Anything with that prefix is readable inside the app bundle, so only public values may use it.
8. **No "Save as" on a phone.** A download becomes: write the text to the cache folder, then open the share sheet. An upload becomes a FormData part `{ uri, name, type }` that the native layer streams from disk; in Expo SDK 58 it must be sent with `XMLHttpRequest`, because `expo/fetch` rejects such parts (see Problems).
9. **Text the OS draws is native.** iOS permission prompts cannot go through i18next; Expo's `locales` config localizes them.
10. **One theme, two UI kits.** The same tokens feed Ant Design on the web and React Native Paper on the phone. Paper paints *text* in `primary`, so `primary` is the dark green; the brand green is a container color. A contrast test pins every pair.
11. **TanStack Query on a phone needs focus wiring.** There is no window focus event; returning to the app is an `AppState` change, passed to `focusManager`.
12. **Google on a phone: one Web client, one Android client.** The app sends the *Web* client ID (`webClientId`), so the ID token's audience is the backend's `GOOGLE_CLIENT_ID`. The Android client is never used in code; Google recognises the app by package name and signing SHA-1. A native library that is missing (Expo Go) must not even be imported, so the button checks `TurboModuleRegistry.get` and imports the library on the first tap.
13. **A phone's network client has no timeout.** React Native's OkHttp client sets connect, read and write timeouts to 0 ("wait forever"). A browser gives up by itself; a phone does not. `httpClient` adds its own 15 s limit for ordinary requests and none for uploads.

## Where to see it
| Knowledge | Code example | Look for |
|---|---|---|
| Route guard by auth status | [_layout.tsx:56](../MobileApp/src/app/_layout.tsx#L56) | two `Stack.Protected` groups |
| Splash kept until the language is known | [_layout.tsx:21](../MobileApp/src/app/_layout.tsx#L21) | `restoreLanguageHint().finally` |
| Cookie sent by the native stack | [httpClient.ts:134](../MobileApp/src/shared/api/httpClient.ts#L134) | `credentials: 'include'` |
| Uploads through `XMLHttpRequest`, with the cookie | [httpClient.ts:215](../MobileApp/src/shared/api/httpClient.ts#L215) | `sendMultipart`, `withCredentials = true` |
| Request timeout that keeps the caller's cancel | [httpClient.ts:172](../MobileApp/src/shared/api/httpClient.ts#L172) | `fetchWithTimeout`, `forwardAbort`, `clearTimeout` |
| Cleartext HTTP only for `http://` URLs | [app.config.ts:75](../MobileApp/app.config.ts#L75) | `usesCleartextTraffic` |
| Download → share sheet | [shareTextFile.ts:33](../MobileApp/src/shared/utils/shareTextFile.ts#L33) | `file.create`, `Sharing.shareAsync` |
| RN file part in FormData | [backupApi.ts:50](../MobileApp/src/features/settings/api/backupApi.ts#L50) | `{ uri, name, type } as unknown as Blob` |
| Upload name from the MIME type | [imageFile.ts:50](../MobileApp/src/features/vocabulary/imageFile.ts#L50) | `IMAGE_UPLOAD.extensions[type]` |
| Refetch on return to the app | [QueryProvider.tsx:25](../MobileApp/src/providers/QueryProvider.tsx#L25) | `focusManager.setFocused` |
| Paper theme from tokens | [paperTheme.ts](../MobileApp/src/theme/paperTheme.ts) | `primary: colors.primaryText` |
| Leave guard that can be confirmed | [ReviewSessionScreen.tsx:115](../MobileApp/src/features/review/screens/ReviewSessionScreen.tsx#L115) | `usePreventRemove(confirmedLeave === null, …)` |
| Google: Web client ID, lazy native import | [googleSignIn.ts:107](../MobileApp/src/features/auth/google/googleSignIn.ts#L107) | `TurboModuleRegistry.get`, `import(…)` |
| Whole-app tests with a fake API | [renderApp.tsx](../MobileApp/src/test/renderApp.tsx), [mockApi.ts](../MobileApp/src/test/mockApi.ts) | `renderRouter`, `route('POST', …)` |

## Problems we hit, and how we solved them
| Symptom | Cause | Fix | Lesson |
|---|---|---|---|
| `npm install` ERESOLVE on `react-dom@19.3.1` | Expo Router's web pieces need `react-dom`, and npm picked a version newer than `react` | `npx expo install react-dom` (19.3.0) | In an Expo project, install with `npx expo install`: it picks SDK-compatible versions |
| `npx expo install … -- --save-dev` put packages in `dependencies` | The flag did not reach npm as intended | Moved them to `devDependencies` by hand | Check `package.json` after every install |
| Jest: "Cannot find module 'expo-asset' from expo-font" | npm had nested `expo-asset` under `expo/node_modules`, where `expo-font` (used by the icons) cannot resolve it. The release bundle would fail the same way | `npx expo install expo-asset` (direct dependency) | A test that renders the real app finds bundling problems that unit tests miss; `npm run build` (`expo export`) checks them too |
| Full-app test: "Invalid hook call", then `reading 'useState'` of null | Expo Router's test helper resolved the route folder from `process.cwd()`, which Git Bash reports as `e:\…` while Jest uses `E:\…`; Jest loaded the routes with a second React | Build the folder from the test file's own path (`expect.getState().testPath`) | Same Windows drive-letter-case trap as Vitest in Phase 9 |
| Tests pass alone; from the second test on the screen stays empty | React Native Testing Library 14 is **async**: `fireEvent`, `render` and `cleanup` return promises. Un-awaited, they left an `act()` scope open and the next test's effects never ran | `await` every call; `await cleanup()` in `setup.ts` | When upgrading a testing library, read its types: `Promise<void>` is a breaking change |
| Sign-in request succeeded, but the screen stayed on Sign in | `clearUserData` removed *every* query, including `/auth/me` that `AuthProvider` observes. `setQueryData` then created a new cache entry the old observer never saw | Keep the session query when clearing | Removing a query an observer is attached to detaches it silently |
| "Leave" in the leave-review dialog reopened the dialog | Re-sending the blocked `GO_BACK` while `usePreventRemove` was still on blocked it again | Switch the guard off, then send the action in an effect | A guard must be off *in the committed render* before the action passes |
| Test could not find a button by name "Log out" | Paper puts the icon glyph inside the button, so the computed name is "󰍃 Log out"; TalkBack skips the glyph (it is marked hidden) | Press icon buttons by their label text | Query the way a person sees it, and know what the library renders |
| Test saw "[object Object]" as the uploaded file | Jest runs on Node, whose `FormData` turns RN's `{ uri, name, type }` into text | Spy on `FormData.prototype.append` | Test the boundary you own, not a runtime you do not ship |
| Android build: `ld.lld: undefined symbol: std::__ndk1::mutex::lock()` | The SDK path contains a space, so CMake passed the 8.3 short name `CLANG_~1.EXE`; clang decides C or C++ from its own file name, so it linked as C without libc++ | Junction `C:\Android\Sdk` → SDK, `sdk.dir=C:/Android/Sdk` | Windows short names can change program behavior, not only paths; `dir /x` shows them |
| Android build: `ninja: error: mkdir(…/reanimated.dir/E_/…): No such file or directory` | Object path over 260 characters (project path appears twice), and the SDK's ninja 1.10.2 cannot use long paths even when Windows allows them | Windows long paths on, plus CMake 3.31 / ninja 1.12 through `cmake.dir` ([testing.md](../MobileApp/AI/Rules/testing.md#building-the-development-app-on-windows)) | Long paths need both the Windows switch and a tool built to use them |
| `jest.mock` of our Google service: "Cannot read properties of undefined (reading 'available')" | The factory used `{ ...actual, get googleSignIn() { return mockGoogle } }`; Babel compiles the spread so the getter is called while the factory runs, during the imports, before `mockGoogle` is assigned | Create the fake inside the factory and read it back from the mocked module ([google.test.tsx](../MobileApp/src/test/journeys/google.test.tsx)) | A `jest.mock` factory runs before the file's own variables exist; getters do not delay that when spread |
| Unit test "fails without a Web client ID" got a token | The helper had `webClientId = WEB_CLIENT_ID`; passing `undefined` triggers the default | No default; every call passes the value | A default parameter cannot express "explicitly undefined" |
| Device: image upload and backup import show "Cannot reach the server"; the backend log has no request; all Jest tests pass | Expo SDK 58 replaces the global `fetch` with `expo/fetch`, whose FormData conversion throws `Unsupported FormDataPart implementation` on React Native's `{ uri, name, type }` part. `httpClient` turned the throw into a network error. Jest fakes `fetch`, so it never ran that code | Send `FormData` bodies with React Native's `XMLHttpRequest` (`withCredentials = true`); the test fake records which API was used | A fake at the network boundary cannot find a bug in the real implementation behind it: run uploads on a device. A catch-all "network error" hides the real message, so log it once while debugging |
| Device: with the backend stopped, "Connecting to the server…" for minutes, never the error screen | React Native's OkHttp client has no timeouts, and on the emulator a connection to the PC's closed port gets no answer (`nc` from `adb shell` timed out; on the PC the same port is refused in 2 s) | `REQUEST_TIMEOUT_MS` (15 s) through an `AbortController` in `fetchWithTimeout` | "No answer" and "refused" are different failures; only the first needs a timeout, and only a device shows it |
| New timeout test hung for 15 s ("Exceeded timeout") | The fake `fetch`'s `'hang'` answer waited for an `abort` event, but the signal was aborted before the call, and an already-aborted signal fires no event | The fake rejects at once when `signal.aborted` is true, like a real `fetch` | A fake must copy the edge cases of the real thing it replaces |
| Paper `TextInput` `ref` type error with RN 0.88 | Paper's ref typing lags the new RN types | Remove the ref; `key={question.id}` + `autoFocus` re-focuses each question | Often the simpler design also avoids the typing fight |

## Try it
1. Start the emulator, run `adb reverse --list`, then remove the reverse (`adb reverse --remove tcp:3000`) and restart the app: the "cannot reach the server" screen shows the address it tried.
2. In `AuthProvider.tsx`, make `clearUserData` remove every query again and run `npx jest src/test/journeys/auth` — watch which test fails and why.
3. Change `usePreventRemove(confirmedLeave === null, …)` to `usePreventRemove(true, …)` and run the review journeys.

---

← [Phase 10b — Sign in with Google](phase-10b-google-sign-in.md) · [Index](README.md) · [Troubleshooting index: symptom → where to look](troubleshooting.md) →
