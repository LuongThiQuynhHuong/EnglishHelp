# Phase 10 — Accounts: passwords, sessions, per-user data

**Goal:** a visitor registers and signs in with email and password; every word, statistic and setting belongs to one account; the first account adopts the data that existed before accounts.

## What you learn
1. **Never store passwords.** Store a salted, slow hash. Here: Node's built-in `scrypt`, with the cost parameters saved inside the stored string so they can be raised later.
2. **Compare secrets in constant time** (`timingSafeEqual`), and spend the same time whether or not the email exists (a decoy hash), so response time does not reveal which emails are registered.
3. **Sessions with an opaque token.** The cookie holds a random token; the database holds only its SHA-256 hash. A leaked database cannot be used to sign in.
4. **Cookie flags are security features:** `HttpOnly` (scripts cannot read it), `SameSite=Lax` (cross-site requests do not carry it), `Secure` (HTTPS only, when enabled).
5. **CSRF defence in layers.** Besides `SameSite`, an `originCheck` middleware rejects state-changing requests whose `Origin` header is not allowed.
6. **Middleware order is the security policy.** Public routes (health, auth) come first; `requireAuth` then protects everything after it.
7. **Per-user data = one rule everywhere.** Every repository method takes `userId` first and every query filters by it. A test that logs in as two users proves one cannot see the other.
8. **Migrating data you can't throw away.** Old rows get a `NULL` owner; the first account that registers adopts them, inside a transaction guarded by an advisory lock so two simultaneous first registrations cannot both adopt.
9. **Frontend auth is a provider, not scattered `if`s.** Refine's `authProvider` plus `<Authenticated>` guard the routes; one place handles a `401` from any request.
10. **Clear user data on every identity change.** The query cache is emptied on login and logout, so the next person never sees the previous person's words.

## Where to see it
| Knowledge | Code example | Look for |
|---|---|---|
| Password hashing | [password.ts:36](../Backend/src/modules/auth/password.ts#L36), [password.ts:54](../Backend/src/modules/auth/password.ts#L54) | `scrypt$N$r$p$salt$hash`; `timingSafeEqual` at line 83 |
| Decoy hash against timing leaks | [auth.service.ts:64](../Backend/src/modules/auth/auth.service.ts#L64), [auth.service.ts:147](../Backend/src/modules/auth/auth.service.ts#L147) | `getDecoyHash`, same work for unknown emails |
| Token stored as a hash | [sessionToken.ts:11](../Backend/src/modules/auth/sessionToken.ts#L11) | `generateSessionToken` / `hashSessionToken` |
| Cookie flags | [cookies.ts:28](../Backend/src/modules/auth/cookies.ts#L28) | `HttpOnly`, `SameSite=Lax`, `Secure` |
| Origin check | [originCheck.ts:15](../Backend/src/middleware/originCheck.ts#L15) | Safe methods and "no Origin header" pass |
| Middleware order | [app.ts:172](../Backend/src/app.ts#L172) | `/auth` router first, then `router.use(requireAuth)` |
| Sliding session | [auth.service.ts:166](../Backend/src/modules/auth/auth.service.ts#L166) | `authenticate` extends the session once per interval |
| First account adopts old data | [auth.repository.ts:61](../Backend/src/modules/auth/auth.repository.ts#L61) | Advisory lock, then `UPDATE … WHERE user_id IS NULL` |
| Why `user_id` stays nullable | [migration.sql](../Backend/prisma/migrations/20261207140000_add_users_and_ownership/migration.sql) | The header comment |
| Every query takes `userId` | [vocabulary.repository.ts:29](../Backend/src/modules/vocabulary/vocabulary.repository.ts#L29) | `userId` is the first parameter |
| Two users cannot see each other | [isolation.int.test.ts](../Backend/tests/integration/isolation.int.test.ts) | Every endpoint, two accounts |
| Auth provider | [authProvider.ts:49](../WebApp/src/features/auth/authProvider.ts#L49) | `login`, `register`, `logout`, `check` |
| Empty the cache on identity change | [authProvider.ts:19](../WebApp/src/features/auth/authProvider.ts#L19) | `clearUserData` |
| Guarded routes | [AppRoutes.tsx:57](../WebApp/src/app/AppRoutes.tsx#L57) | `<Authenticated>` signed-in and signed-out areas |
| One place for a `401` | [httpClient.ts:113](../WebApp/src/shared/api/httpClient.ts#L113), [UnauthorizedRedirect.tsx](../WebApp/src/features/auth/components/UnauthorizedRedirect.tsx) | Requests under `/auth/` are exempt |
| Cookie sent cross-origin | [httpClient.ts:106](../WebApp/src/shared/api/httpClient.ts#L106) | `credentials: 'include'` (and CORS `credentials` on the server) |

## Design traps we avoided
| Trap | What would have gone wrong | What we did | Lesson |
|---|---|---|---|
| Fast hashing (plain SHA-256) for passwords | A stolen database is cracked in minutes | `scrypt` with parameters stored in the hash | Passwords need a deliberately slow function |
| Returning "email not found" vs "wrong password" | Anyone can test which emails are registered | One `INVALID_CREDENTIALS` code, decoy hash so timing matches | A message is not the only side channel |
| Storing the raw session token | A database leak = every user's session | Store only `sha256(token)` | Store what you can verify, not what you can use |
| Two first registrations at once | Both see an empty table and both adopt the old data | `pg_advisory_xact_lock` inside the transaction | Races hide in "check, then act" |
| Forgetting `userId` in one query | One user reads or edits another's data | `userId` as the first parameter everywhere + a two-account isolation test | Make the safe thing the only shape of the function |
| Keeping the TanStack Query cache across logins | The next person briefly sees the last person's words | `removeQueries` on login and logout | Client caches are per *person*, not per browser tab |

**Try it:**
- Register two accounts in two browsers (or one normal and one private window). Add a word in one. Does the other see it? Which test proves this?
- In DevTools → Application → Cookies, find `eh_session`. Why can you not read it from the Console (`document.cookie`)?
- Delete the `sessions` row of your account in `db:studio`, then click any menu item. What happens in the WebApp, and which file handles it?

---

← [Interlude — Changing a live data model: word class and IPA](phase-09b-word-class-and-ipa.md) · [Index](README.md) · [Phase 10b — Sign in with Google](phase-10b-google-sign-in.md) →
