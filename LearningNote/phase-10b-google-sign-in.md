# Phase 10b — Sign in with Google

**Goal:** "Continue with Google" on the login and register pages. One endpoint signs in or creates the account from a Google ID token and starts the same cookie session as a password login. No new dependency.

```text
Browser                         Google                         Backend
 render Google's button  ─────►  user picks an account
 ◄───── ID token (credential) ───┘
 POST /api/v1/auth/google { credential } ─────────────────────► verify signature + claims
                                                                  find by google_sub
                                                                  else link by verified email
                                                                  else create user (no password)
 ◄──────────────────────────────────────── Set-Cookie eh_session
```

## What you learn
1. **Never trust a token the browser hands you.** The backend verifies it itself: RS256 signature against Google's published keys (JWKS), then issuer, audience (our client ID), expiry, issued-at, subject and email.
2. **Pin the algorithm.** Accepting whatever `alg` the token claims would let `none` or a symmetric algorithm forge tokens.
3. **Use the stable identifier.** The Google `sub` never changes; the email can. Look up by `sub` first.
4. **Link accounts only on a verified email.** An unverified Google email could belong to someone else, so linking or creating an account from it would be a takeover.
5. **Cache the keys politely.** Respect `Cache-Control: max-age`, share one in-flight request, and limit refetches when a `kid` is unknown so forged tokens cannot make the server hammer Google.
6. **A failure to fetch keys is not a pass.** It becomes a server error, never "accept the token".
7. **A nullable password is a state, not a bug.** Google-only accounts have `password_hash NULL`; the decoy path makes sure they can never pass a password login.
8. **Inject the outside world.** The verifier receives `fetch` and `now`; integration tests inject a fake verifier, so no test touches the network.
9. **Loading a third-party script safely in React:** one loader, no npm package, and an `AbortSignal` so a cancelled effect cannot draw into the page.
10. **Say why a button is missing.** Without a client ID the button is not rendered at all; if the script cannot load, a translated alert says so and the form still works.

## Where to see it
| Knowledge | Code example | Look for |
|---|---|---|
| Verifier | [googleVerifier.ts:55](../Backend/src/modules/auth/googleVerifier.ts#L55) | `createGoogleVerifier({ clientId, fetchImpl, now, logger })` |
| Algorithm pinned | [googleVerifier.ts:130](../Backend/src/modules/auth/googleVerifier.ts#L130) | `header.alg !== 'RS256'` |
| Audience check | [googleVerifier.ts:146](../Backend/src/modules/auth/googleVerifier.ts#L146) | `claims.aud !== clientId` |
| Reason logged, never returned | [googleVerifier.ts:64](../Backend/src/modules/auth/googleVerifier.ts#L64) | `reject(reason)`, no token in the log |
| Key cache and unknown `kid` | [googleVerifier.ts:102](../Backend/src/modules/auth/googleVerifier.ts#L102) | `findKey` + `GOOGLE_JWKS_MIN_REFETCH_MS` |
| Sign in or create | [auth.service.ts:83](../Backend/src/modules/auth/auth.service.ts#L83) | `resolveGoogleUser`: `sub` → verified email → create |
| Race fix | [auth.service.ts:101](../Backend/src/modules/auth/auth.service.ts#L101) | Same `googleSub` is the same person |
| Fake verifier for tests | [testContext.ts](../Backend/tests/integration/support/testContext.ts) | `googleCredential()`, `createTestContext(url, { googleEnabled })` |
| Optional client ID | [envSchema.ts](../Backend/src/config/envSchema.ts), [env.ts](../WebApp/src/config/env.ts) | `GOOGLE_CLIENT_ID`, `VITE_GOOGLE_CLIENT_ID` |
| Script loader and button | [googleIdentity.ts:57](../WebApp/src/features/auth/googleIdentity.ts#L57), [googleIdentity.ts:111](../WebApp/src/features/auth/googleIdentity.ts#L111) | `?hl=`, `activeHandler`, own `holder` element, teardown |
| Login variant in the provider | [authProvider.ts:25](../WebApp/src/features/auth/authProvider.ts#L25) | `GoogleLoginParams` |
| Language picker with flags | [LanguageOption.tsx](../WebApp/src/shared/components/LanguageOption.tsx) | SVG flags, `t('common.languages.' + code)` |

## Problems we hit, and how we solved them
| Symptom | Cause | Fix | Lesson |
|---|---|---|---|
| Login page showed "or" but no Google button | The first version of the loader and the render did not cooperate under React 19 `StrictMode`: development runs effects twice, and the cancelled first run wiped the button of the second run | `AbortSignal` per effect, and each call draws into its **own** holder element, so a teardown removes only its own button. A StrictMode test reproduces it first | Async work started in an effect must be cancellable; reproduce the bug in a test before fixing it |
| Console warning about `initialize` being called more than once | Google keeps **one** global callback per page, but login and register each mount a button | Initialize once per Google object and client ID; route the credential to the button that is on screen (`activeHandler`) | Read how a third-party API holds its state before wrapping it in components |
| Integration test returned `409` instead of `200` | Two simultaneous first sign-ins of the same person: the second found the new account by email, saw a Google id and called it a conflict | `if (existing.googleSub === identity.sub) return existing;` before the "different Google id" check, plus a unit test shown to fail without it | A conflict check must first ask "is this the same person?" |
| Console: `origin_not_allowed` / 403 from Google | The Google Cloud client had no Authorized JavaScript origin for `http://localhost:5173` | Added the origin in the console (no code change); a Google error in the console is often configuration, not code | Check the provider's dashboard before changing code |
| Button text language did not follow the page language | Google chooses the button language from the script URL (`?hl=`) and the `locale` option of `renderButton` | The page passes both, and reloads the script when the page language changes ([googleIdentity.ts:66](../WebApp/src/features/auth/googleIdentity.ts#L66)). After that the button matched the page in the browser | Text drawn by a third party cannot be translated by us; pass the language where its API allows. We did not isolate which of the two settings was decisive |
| The flag emoji for English showed as the letters "GB" | Windows has no flag emoji font | Flags drawn as inline SVG, `aria-hidden` because the name is next to them | An emoji is a font feature; draw what must look the same everywhere |
| "Tiếng Việt" was cut off, and language names stayed English on the Vietnamese page | A hard-coded name map and a fixed-width select | Names are translation keys (`common.languages.*`), and the select grows with its content | Names of languages are display text too, so they go through i18n |
| A loader test passed alone but failed after others | The loader remembers the script and the client in module variables | `vi.resetModules()` and a fresh `import()` in `beforeEach` | Module-level state is shared state; tests must reset it |
| Lint: `no-non-null-assertion` in the verifier test | The test setup returned the key as possibly undefined | `setup()` returns one typed `key` | Fix the shape of the helper, not the lint rule |

**Try it:**
- In `Backend/.env`, remove `GOOGLE_CLIENT_ID` and restart the API. What does `POST /api/v1/auth/google` return, and what does the login page show if you also remove `VITE_GOOGLE_CLIENT_ID`?
- In `googleVerifier.ts`, change the audience check to always pass, then run `npm test` in `Backend`. Which test names tell you what you broke? Restore it afterwards.
- Sign in with Google using an address that already has a password account. Look in `db:studio`: which column of that user changed, and is `password_hash` still set?
- Remove the `<StrictMode>` wrapper in [main.tsx:18](../WebApp/src/main.tsx#L18) and reload the login page. Why would a bug that only exists under `StrictMode` still matter in production code?

---

← [Phase 10 — Accounts: passwords, sessions, per-user data](phase-10-accounts.md) · [Index](README.md) · [Phase 11 — A React Native client for the same API](phase-11-mobile-app.md) →
