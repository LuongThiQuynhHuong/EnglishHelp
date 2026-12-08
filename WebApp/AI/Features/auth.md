# Feature: Accounts (register, sign in, log out)

**Status:** ✅ Implemented (Phase 10; browser checks pending, see [Manual verification](#manual-verification)) · API, session cookie, per-user data and the first-account rule: [Backend auth](../../../Backend/AI/Features/auth.md) · Error codes and envelope: [Backend api.md](../../../Backend/AI/Rules/api.md)

Code: `src/features/auth/` (`authProvider.ts`, `googleIdentity.ts`, `schemas.ts`, `api/authApi.ts`, `components/GoogleSignIn.tsx`, `pages/LoginPage.tsx`, `pages/RegisterPage.tsx`, `components/AuthPageFrame.tsx`, `LanguageSwitch.tsx`, `UnauthorizedRedirect.tsx`), `features/settings/components/AccountCard.tsx`, `shared/api/unauthorized.ts`, routes in `app/AppRoutes.tsx`. Constants: `AUTH_ROUTES`, `AUTH_LIMITS`, `GOOGLE_IDENTITY_SCRIPT_URL`, `GOOGLE_BUTTON_WIDTH` (`config/constants.ts`; the limits mirror the backend's and the backend stays authoritative). Where the pieces sit in the provider tree: [architecture.md](../Rules/architecture.md#provider-tree).

## Requirements
- Every page except Sign in and Create account needs a session. A visitor without one is sent to `/login`.
- Each account sees only its own words, statistics and settings. A new account starts empty; the very first account on a database adopts words saved before accounts existed ([Backend auth](../../../Backend/AI/Features/auth.md)).
- The session is an HttpOnly cookie. The WebApp stores no token and no user data in the browser ([state-and-data.md](../Rules/state-and-data.md#session-and-browser-storage)).

## Screens
| Route | Content | Behavior |
|---|---|---|
| `/login` | Email, Password, **Sign in**, link "No account yet? Create one" | `useLogin` → `POST /auth/login`. Success → the page in `?to=` or Home. Failure → error notification (title "Could not sign in" + the translated reason); the visitor stays on the page |
| `/register` | Email, Password (hint "At least 8 characters."), Confirm password, **Create account**, link "Already have an account? Sign in" | `useRegister` → `POST /auth/register`; the account is signed in at once and lands on Home. The new account's language is set to the language shown on this screen (`PATCH /settings`, best effort, because a new account defaults to `en`). Failure → notification (title "Could not create the account") |
| Settings → **Account** card | "Signed in as `<email>`" and **Log out** | Last card on the Settings page ([settings.md](settings.md)); the email comes from `GET /auth/me` (`useGetIdentity`) |
| Menu → **Log out** | Last item of the sider menu | Added by Refine because an auth provider exists. It is an action, not a page: the five-item navigation order is unchanged |

Both auth pages sit outside `AppLayout`: no menu, one centered card (`AuthPageFrame`, `dimensions.authCardMaxWidth`), the app name and a small language select. While the first `GET /auth/me` is pending, a full-screen spinner is shown, so neither the login page nor private content flashes.

## Continue with Google
Shown under the form on **both** `/login` and `/register` (an "or" divider, then Google's button), because with Google they are the same action: the server signs in an existing account or creates one ([Backend auth](../../../Backend/AI/Features/auth.md#sign-in-with-google)).
- **Only when `VITE_GOOGLE_CLIENT_ID` is set** (`config/env.ts`). Without it nothing is rendered and Google's script is never requested.
- `googleIdentity.ts` loads `https://accounts.google.com/gsi/client` once (a failed load is forgotten so a later render retries), initializes Google **once per client** (Google keeps one global callback; initializing again only logs a warning) and sends each credential to the button that is on screen. `GoogleSignIn.tsx` draws the button in the page language (`locale`) and again when the language changes, and removes it on unmount. The button width follows its container, clamped to Google's 200 to 400 px.
- The credential goes through Refine: `useLogin({ credential })` → `authProvider.login` → `POST /auth/google`. Success behaves like a password sign-in (cache cleared, redirect to Home or `?to=`); failure shows the notification "Could not sign in" plus the translated reason. While a sign-in is in progress the button ignores clicks (Google's button cannot be disabled).
- The button's language follows the page: Google's script is loaded as `gsi/client?hl=<page language>` (Google documents `hl` for the button text) and the button is drawn with `locale`. Google reads the language when the script runs, so switching language removes the script and loads a fresh copy (`loadGoogleIdentity(language)`). If the account or browser language of the person still wins in their browser, that is Google's behavior, not something the page can force.
- If Google's script cannot be loaded (offline, blocked), a warning under the form says so; the email and password form keeps working.
- A new Google account starts with the default language (`en`). Unlike password registration, the language shown on the page is **not** saved (the response does not say whether the account is new); change it in Settings.

## Validation (client side, `schemas.ts`)
The same `zodRule` / `validation.*` texts as every other form ([i18n.md](../Rules/i18n.md#client-side-validation-messages)). Nothing is sent while a rule fails. The backend re-validates.

| Field | Sign in | Create account |
|---|---|---|
| Email | Trimmed; required; at most `AUTH_LIMITS.emailMax` (254); must be an email | Same |
| Password | Required; at most `AUTH_LIMITS.passwordMax` (128). The length policy is not applied | `AUTH_LIMITS.passwordMin` (8) to 128 characters |
| Confirm password | — | Must equal Password ("The passwords do not match."); checked in the browser only and never sent |

## Redirects
```text
signed out, opens /vocabulary ──► /login?to=%2Fvocabulary ──► sign in ──► /vocabulary
signed out, opens /login      ──► sign in ──► Home
signed in,  opens /login or /register ──► Home (replace)
log out (or 401)              ──► /login
```
- `<Authenticated redirectOnFail="/login">` appends `?to=<path>`; Refine returns there after a successful login. Register has no `?to=`, and the links between the two pages do not carry it, so a visitor who switches pages ends up on Home.
- `check()` treats any failure of `GET /auth/me` (401 or network) as signed out. A stopped backend is caught earlier by `BackendStatusGate`, which stays outermost because `GET /health` is public.

## Session handling
- **Cache:** after sign-in, registration and log out, every cached query except the health check is dropped (`clearUserData`), so the next account never sees the previous account's data.
- **Log out:** `POST /auth/logout`, then the cache is cleared and `/login` is shown. If the request fails (offline) the local sign-out still happens; the cookie then expires on its own.
- **401 on any protected request** (the session expired or was ended elsewhere): one central handler signs out and shows the login page, with no message. Several simultaneous 401s start one sign-out. `/auth/*` responses never trigger it, because a 401 there is a normal result (wrong password, no session).
- **Review in progress:** the existing leave-confirmation dialog (`useLeaveReviewGuard`) appears before the redirect. Accepted: the session is transient by design.
- **Cookie on every request:** `fetch` runs with `credentials: 'include'` (JSON, multipart, downloads), because the WebApp and the API are different origins.

## Images
`<img>` and antd `Image` request `GET /api/v1/images/:key` directly. The image is owner-only, so the browser must send the cookie. A plain cross-origin `<img>` (no `crossorigin` attribute) sends cookies by default; the backend answers with `Cross-Origin-Resource-Policy: cross-origin` and CORS credentials. **Not yet verified in a real browser** (unit and integration tests only): see [Manual verification](#manual-verification).

## Error messages
Text comes from `getErrorMessage(error)` ([i18n.md](../Rules/i18n.md#backend-error-codes)), shown as the notification message.

| Code | Where | English text |
|---|---|---|
| `INVALID_CREDENTIALS` (401) | Sign in | The email or password is incorrect. |
| `EMAIL_TAKEN` | Create account; Continue with Google (that email belongs to another Google identity) | An account with this email already exists. |
| `GOOGLE_TOKEN_INVALID` (401) | Continue with Google | Google sign-in failed. Please try again. |
| `GOOGLE_EMAIL_UNVERIFIED` (403) | Continue with Google | Google has not verified this email address, so it cannot be used to sign in. |
| `GOOGLE_NOT_CONFIGURED` (503) | Continue with Google, when the WebApp has a client ID but the Backend does not | Sign in with Google is not set up on the server. |
| `VALIDATION_FAILED` | Either form, if the backend rejects what the browser accepted | Some fields are not valid. Please check the form. |
| `ORIGIN_NOT_ALLOWED` | A request the backend's origin check rejects ([Backend auth](../../../Backend/AI/Features/auth.md)) | The server rejected this request. Open the app from its normal address. |
| `UNAUTHENTICATED` (401) | Not shown in the normal flow (a 401 redirects silently); the text exists so a stray code never shows raw text | Your session has ended. Please sign in again. |
| network failure | Either form | `errors.NETWORK_UNAVAILABLE` |

## Decisions
- 2026-12-07: Refine's `authProvider` over a cookie session, with `<Authenticated>` as the route guard ([architecture.md](../Rules/architecture.md#key-decisions) W6-W9).
- 2026-12-07: Registration signs the user in at once; there is no email verification and no password reset (out of scope: [AGENTS.md](../../../AGENTS.md#scope)).
- 2026-12-07: Login and register use the startup language hint plus a small `LanguageSwitch`, because `/settings` needs a session. The account's saved language takes over after sign-in; registering saves the chosen language.
- 2026-12-08: Google Identity Services button with an ID token (no redirect flow, no callback route, no npm package), on both auth pages. The whole feature is hidden when `VITE_GOOGLE_CLIENT_ID` is unset, so the app still runs without Google set up.
- 2026-12-08: The Google button is drawn into its own element and drawing is cancellable (`AbortSignal`). Found in the browser: under StrictMode (development) the first effect run finished loading Google's script after its cleanup and wiped the button the second run had drawn, leaving a blank area with no error. Production does not double-run effects, so only the dev server showed it; `GoogleSignIn.test.tsx` now has a StrictMode case (`renderApp(path, { strict: true })`).
- 2026-12-07: Sign-in applies no password-length policy (only "not empty"), like the backend; the policy is enforced at registration.
- 2026-12-07: A 401 ends the session silently (redirect to `/login`), with no "session expired" message. Revisit if users report confusion.
- 2026-12-07: A review session in progress is not saved when the session ends; the leave dialog is the only protection.

## Tests
- `authProvider.test.ts`: `clearUserData` keeps only the health query; login and register clear the cache and go Home; a wrong password reports a translated failure and keeps the cache; register saves the UI language and still succeeds when that save fails; `EMAIL_TAKEN` in words; logout clears the cache even when the server cannot be reached; `check` on success, 401 and network failure; `getIdentity`.
- `googleIdentity.test.ts`: the script is added once and a failed load can retry; Google is initialized once per client and again when the Google object changes; a credential reaches only the button on screen; empty credentials ignored; teardown removes the button; width clamped. `pages/GoogleSignIn.test.tsx` (full app, stubbed `window.google`, on `/login` and `/register`): the button is set up with the client ID and language and redrawn (not duplicated) on language change; a credential signs in through `POST /auth/google` only and opens the app; a failure is shown in words and the visitor stays; no client ID = no button and no script; a script load failure shows the notice and the form still works. `authProvider.test.ts` also covers Google login (success, each Google error code in words, cache kept on failure).
- `pages/AuthFlow.test.tsx` (full app, fake session): signed-out visit goes to `/login?to=…` and loads no private data; a signed-in visitor opening `/login` lands on Home; every request sends `credentials: 'include'`; sign in returns to the requested page or Home; wrong credentials stay on the page with the message; empty and malformed fields send nothing; language switch before sign-in; registration (language saved, signed in); password length and mismatch; `EMAIL_TAKEN`; menu **Log out**; Account card with the email and **Log out**; a 401 on a protected request signs out once and shows the login page.
- `shared/api/httpClient.test.ts` (`session handling`): the cookie is sent on every request including uploads and downloads; a 401 outside `/auth/` notifies the app and still throws the `ApiError`; a 401 from `/auth/*` and other errors do not notify.
- Helpers: [testing.md](../Rules/testing.md#fake-backend-for-page-tests-srctest) (signed in by default, `TEST_USER`).

## Manual verification
Not run in a real browser yet. Setup: PostgreSQL and both dev servers running, an empty database (`npm run db:reset`) or a seeded one.
1. **Sign-in wall:** open `/vocabulary` signed out. You land on `/login?to=%2Fvocabulary`; after signing in you are on `/vocabulary`. No private data is requested before that (Network tab).
2. **Register:** create an account with a mismatching password confirmation (blocked), a 7-character password (blocked), then a valid one. You are signed in on Home. The cookie is HttpOnly (DevTools → Application → Cookies) and `localStorage` holds only `englishHelper.languageHint`.
3. **Two accounts:** as account A add a word with an image, run a review, change the group size. Log out, register account B: Home, Vocabulary, Search and statistics are empty, and B's settings are defaults (language = the one chosen on the register screen). Add a word as B; log out and sign in as A: only A's data is shown, with no flash of B's data. A word's detail URL from A, opened as B, is expected to show the "no longer exists" message (confirm against the backend rule).
4. **First account adoption:** on a database that has words from before accounts, the first registered account sees them; a second account does not.
5. **Images with cookies:** in the Vocabulary list, detail and review session, A's image loads (no CORS or CORP error in the console). Open the image URL in a signed-out window: it is refused.
6. **Session end:** delete the cookie (or log out in another tab) and click any menu item: you land on `/login` with no stale data. Start a review, then do the same: the leave dialog appears first.
7. **Log out:** the menu item and the Settings button both work. After logging out, the browser Back button must not show private data.
8. **Backup per account:** export as A, import into B: the words appear for B only; A's data is unchanged ([import-export.md](import-export.md)).
10. **Google (needs a client ID, see [local-setup.md](../../../Backend/AI/Rules/local-setup.md#sign-in-with-google-optional)):** on `/login` and on `/register`, "Continue with Google" shows Google's button in the page language. Pick a Google account: you land on Home, `GET /auth/me` shows its email, and the cookie is HttpOnly. Log out and use Google again: the same account (no second one in `users`). Register an account with email and password first, log out, then use Google with the same address: you get the same words (linked). Check in the database that a Google-only account has `password_hash` NULL and `google_sub` set. With the Backend's `GOOGLE_CLIENT_ID` different from the WebApp's, signing in shows "Google sign-in failed". With no `VITE_GOOGLE_CLIENT_ID`, neither page shows a Google button or divider and the Network tab has no request to `accounts.google.com`.
9. **Language:** on `/login` switch to Vietnamese, sign in as an account whose language is `en`: the UI switches to English after sign-in (the account's language wins).
