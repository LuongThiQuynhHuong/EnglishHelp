# Troubleshooting index: symptom → where to look

| You see… | Most likely | Look at |
|---|---|---|
| WebApp: "English Helper is not available" | Backend not running, or wrong `VITE_API_BASE_URL` | Start `npm run dev` in `Backend`; [BackendStatusGate.tsx](../WebApp/src/app/BackendStatusGate.tsx) |
| WebApp: "The database is not available" / API `503` | PostgreSQL or Docker Desktop stopped | `npm run db:up`; [databaseErrors.ts](../Backend/src/shared/errors/databaseErrors.ts) |
| Prisma error `P1001` | Can't reach the database server | Docker Desktop running? `DATABASE_URL` correct? |
| `EADDRINUSE` | Port already in use (often your own dev server) | Stop it, or use another `PORT` |
| Browser console: CORS error | Origin not in `CORS_ORIGINS` (exact match, no trailing slash) | [Backend local-setup.md](../Backend/AI/Rules/local-setup.md), [app.ts](../Backend/src/app.ts) |
| Images don't show, or a header can't be read in the browser | `Cross-Origin-Resource-Policy` or missing `exposedHeaders` | [images.routes.ts](../Backend/src/modules/images/images.routes.ts), [app.ts:103](../Backend/src/app.ts#L103) |
| `400 VALIDATION_FAILED` | Body/query doesn't match the Zod schema | `details.issues[]` lists every field; the module's `*.schemas.ts` |
| `422 REVIEW_*` | A review rule (quantity > eligible, missing group) | [selection.ts](../Backend/src/modules/review/selection.ts) |
| Every Vitest file fails: "reading 'config'" | Tests run from Git Bash (drive-letter case) | Use PowerShell or the VS Code terminal |
| "useLocation() may be used only in the context of a `<Router>`" in tests | Two copies of `react-router` | `server.deps.inline` in [vite.config.ts](../WebApp/vite.config.ts) |
| A test passes alone but fails in the full run | Timing (lazy load, parallel load) or shared state (storage, DB) | `asyncUtilTimeout`, `resetDatabase`, storage cleared in [setup.ts](../WebApp/src/test/setup.ts) |
| "Found multiple elements" for a dialog title in tests | antd renders confirm titles twice | Query by dialog, or by title text + `closest('[role="dialog"]')` |
| Strange characters like `Â·`, or a BOM at the start of a file | A tool re-encoded the file | Re-save as UTF-8 without BOM; avoid PowerShell `Set-Content` without `-Encoding utf8` |
| "LF will be replaced by CRLF" | Windows line-ending conversion | [.gitattributes](../.gitattributes) |
| `npm install` succeeds but tests crash on startup | A package needs a newer Node (`engines`) | `npm view <pkg> engines`; [dependencies.md](../WebApp/AI/Rules/dependencies.md) |
| Lint: `unbound-method`, `no-dynamic-delete`, `only-export-components` | Mocks on object methods; `delete obj[key]`; helpers exported from component files | Typed standalone `vi.fn<…>()`; `withoutKey`; move helpers to their own `.ts` file |
| Phone layout: something covers the page | Fixed-position elements from a library | Inspect with DevTools device mode; [AppLayout.tsx](../WebApp/src/app/AppLayout.tsx) |
| `401` on every request after a restart or a long break | Session expired, or the cookie was not sent (`credentials: 'include'`, CORS origin, `Secure` flag on plain HTTP) | [httpClient.ts:106](../WebApp/src/shared/api/httpClient.ts#L106), [cookies.ts:28](../Backend/src/modules/auth/cookies.ts#L28), `CORS_ORIGINS` |
| `403 ORIGIN_NOT_ALLOWED` on a POST from the WebApp | The page's origin is not in `CORS_ORIGINS` | [originCheck.ts](../Backend/src/middleware/originCheck.ts) |
| Registering shows "email already exists" for an address you never used | It was created by a Google sign-in (`google_sub` set), or the email differs only by case/whitespace | `db:studio` → `users`; [auth.schemas.ts](../Backend/src/modules/auth/auth.schemas.ts) normalizes emails |
| Google sign-in: "Google sign-in could not be loaded" | `accounts.google.com/gsi/client` blocked (network, ad blocker) | DevTools → Network; [GoogleSignIn.tsx](../WebApp/src/features/auth/components/GoogleSignIn.tsx) |
| Google sign-in: console `origin_not_allowed`, or the button is blank | The page origin is not in the OAuth client's *Authorized JavaScript origins* | Google Cloud Console → Credentials; no code change |
| Google sign-in: `503 GOOGLE_NOT_CONFIGURED` | `GOOGLE_CLIENT_ID` missing in `Backend/.env` | [envSchema.ts](../Backend/src/config/envSchema.ts); restart the API after editing `.env` |
| Google sign-in: `401 GOOGLE_TOKEN_INVALID` | Wrong audience (client ID differs between WebApp and Backend), expired token, bad signature | The backend log line `Google ID token rejected` has the reason (never the token) |
| Google sign-in: `403 GOOGLE_EMAIL_UNVERIFIED` | Google has not verified that email, so it is not used to link or create | [auth.service.ts:89](../Backend/src/modules/auth/auth.service.ts#L89) |
| Migration fails on an existing database after adding a required column | `NOT NULL` without a value for old rows | Add the column nullable, backfill, then enforce in the API (Interlude) |
| MobileApp: "cannot reach the server" on the emulator | No `adb reverse`, or Metro started before `.env` changed | `adb reverse tcp:3000 tcp:3000`; restart Metro; [networking-and-auth.md](../MobileApp/AI/Rules/networking-and-auth.md) |
| MobileApp: same error on a phone over Wi-Fi | Backend bound to `127.0.0.1`, firewall, or `http://` blocked | `HOST=0.0.0.0`, firewall rule, cleartext plugin in [app.config.ts](../MobileApp/app.config.ts) |
| MobileApp Jest: "Cannot find module 'expo-asset'" | Package nested under `expo/node_modules` | `npx expo install expo-asset` ([Phase 11](phase-11-mobile-app.md)) |
| MobileApp Jest: "Invalid hook call" in full-app tests | Route folder resolved with a different drive-letter case | [renderApp.tsx](../MobileApp/src/test/renderApp.tsx) |
| MobileApp Jest: second test renders an empty screen | Un-awaited `fireEvent` / `render` / `cleanup` (RNTL 14 is async) | `await` them; [setup.ts](../MobileApp/src/test/setup.ts) |
| MobileApp Android build: `undefined symbol: std::__ndk1::…` | Space in the Android SDK path (8.3 short name of `clang++`) | [MobileApp testing.md](../MobileApp/AI/Rules/testing.md#building-the-development-app-on-windows) |
| MobileApp Android build: `ninja: error: mkdir(…): No such file or directory` | Path over 260 characters; old ninja | Same section: long paths on + `cmake.dir` to CMake 3.31 |
| MobileApp: no "Continue with Google" button | Running in Expo Go (no native module), or `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` unset | [MobileApp auth.md](../MobileApp/AI/Features/auth.md#sign-in-with-google) |
| MobileApp Google sign-in: warning with code `10` (`DEVELOPER_ERROR`) | Package name or SHA-1 does not match the Android OAuth client | [networking-and-auth.md](../MobileApp/AI/Rules/networking-and-auth.md#sign-in-with-google) |
| MobileApp on a device: photo upload or backup import says "Cannot reach the server", backend log has no request | `expo/fetch` rejects React Native file parts; uploads must use `XMLHttpRequest` | [networking-and-auth.md](../MobileApp/AI/Rules/networking-and-auth.md#uploads-use-xmlhttprequest) |
| MobileApp: "Connecting to the server…" never ends | The server does not answer at all (closed port on the emulator, firewall, wrong LAN IP); the error shows after `REQUEST_TIMEOUT_MS` | [networking-and-auth.md](../MobileApp/AI/Rules/networking-and-auth.md#timeouts) |
| MobileApp: sign-in succeeds but stays on Sign in | The `/auth/me` query was removed while observed | [AuthProvider.tsx:24](../MobileApp/src/providers/AuthProvider.tsx#L24) |

---

← [Phase 11 — A React Native client for the same API](phase-11-mobile-app.md) · [Index](README.md) · [Debugging techniques we used](debugging-techniques.md) →
