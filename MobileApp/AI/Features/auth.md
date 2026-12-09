# Feature: Accounts (register, sign in, log out)

**Status:** ✅ Email + password done (Phase 12, 2026-12-08). Sign in with Google: see below. API contract: [Backend auth.md](../../../Backend/AI/Features/auth.md). Behavior matches the [WebApp](../../../WebApp/AI/Features/auth.md); this file lists what the phone does differently.

## Screens (`src/app/(auth)/`, `features/auth/screens/`)
| Screen | Fields | Footer |
|---|---|---|
| Sign in (`/login`) | Email, Password | "No account yet? Create one" → Create account |
| Create account (`/register`) | Email, Password (hint: at least 8 characters), Confirm password | "Already have an account? Sign in" |

Both use `AuthScreenFrame`: app name, `LanguageSwitch` (UI only, the account's language is not known yet), one card with a heading (`accessibilityRole="header"`). Validation is the WebApp's Zod schemas (`features/auth/schemas.ts`), plus `confirmPassword` must match (`auth.register.passwordMismatch`). Backend field errors appear under their input; other failures (`INVALID_CREDENTIALS`, network) appear in a `FormError` above the button.

## Session
- `AuthProvider` (`src/providers/AuthProvider.tsx`) asks `GET /auth/me`: 200 → `signedIn`, 401 → `signedOut`, other failure → `error` (full-screen `ErrorState` with Retry).
- The root layout guards the route groups with `Stack.Protected`; nothing navigates by hand after sign-in, register, log out or an expired session.
- The cookie is handled by the phone's networking stack ([networking-and-auth.md](../Rules/networking-and-auth.md#session-the-native-cookie-jar)).
- Sign-in, register, sign-out and a 401 call `clearUserData` (every cached query except health and the session) so the next account never sees the previous one's data.
- Register then saves the language shown on the screen (`PATCH /settings`, best effort), because a new account starts in English.
- Log out is on the Settings screen (`AccountCard`).

## Sign in with Google
**Status:** code and tests done (2026-12-09); the button shows in the development build on the emulator (2026-12-09, screenshot); **a real Google sign-in has not been run yet** (build steps: [testing.md](../Rules/testing.md#building-the-development-app-on-windows)).
- "or" separator and **Continue with Google** (`GoogleSignInButton`) under the form on both Sign in and Create account; Google creates the account on first use, so it is one action.
- `features/auth/google/googleSignIn.ts` wraps `@react-native-google-signin/google-signin`: `configure({ webClientId })` once → `hasPlayServices` → `signIn` → ID token → `POST /auth/google { credential }`. `webClientId` = `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` = the backend's `GOOGLE_CLIENT_ID` (Web client), so the token's audience passes the backend check.
- **Hidden** when `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` is unset (as on the web) **or** when the native module is missing (Expo Go). The library is imported only on the first tap, because importing it without its native module throws.
- After every attempt the app signs out of Google (best effort): the session is the backend cookie, and the next sign-in after Log out shows the account picker again instead of reusing the last account.
- Closing the account picker is not an error (no message, no request). Missing Play services → `auth.google.playServices`; any other Google failure → `auth.google.failed`, with Google's code in a `console.warn` (never the token); a backend rejection → its error code's message (`errors.GOOGLE_*`).
- The Android OAuth client for `com.englishhelper.mobile` + the debug SHA-1 exists (created by the user, 2026-12-09); see [networking-and-auth.md](../Rules/networking-and-auth.md#sign-in-with-google).

## Decisions
| Date | Decision |
|---|---|
| 2026-12-08 | Same cookie session as the browser, no backend change (user decision). No token storage on the phone. |
| 2026-12-09 | Google sign-in uses our own Paper button (text translated through i18n) instead of the library's native `GoogleSigninButton`, and no config plugin (Android only, no Firebase). |
| 2026-12-09 | `clearUserData` keeps the session query (removing it detached the AuthProvider observer: sign-in succeeded but the screen stayed on Sign in; found by the journey test). |

## Tests
`src/test/journeys/auth.test.tsx`: signed-out visitor sees Sign in; sign-in opens Home and every request asks for the cookie (`credentials: 'include'`); wrong password keeps the screen with the message; register saves the chosen language; a mismatched confirmation sends nothing; log out from Settings returns to Sign in.

`src/test/journeys/google.test.tsx`: Google token → `POST /auth/google` → Home; button on Create account; hidden when unavailable; closed picker sends nothing; Play-services and Google failures explained without a request; backend rejection shown. `features/auth/google/googleSignIn.test.ts`: availability, configure once, cancel by response and by code, error codes, missing token, missing client ID, retry after a failed load, sign-out failure ignored. Each branch was broken once on purpose and a test failed (7 of 7).

## Not proven yet
Cookie persistence after killing the app; see the manual checklist in [testing.md](../Rules/testing.md#manual-end-to-end-checklist).
