# Local Setup, Environment and Connectivity

Everything runs on one developer machine. Once dependencies are installed and the PostgreSQL image is pulled, core features need **no internet**. Only the Oxford/Cambridge dictionary links open external websites.

## Prerequisites
- Node.js **≥ 22.12** (check with `node --version`) and npm.
- PostgreSQL 17+, using **one** of:
  - **Docker Desktop** with the provided `docker-compose.yml` (recommended). Docker Desktop must be **running**: start it from the Start menu, or enable *Settings → General → Start Docker Desktop when you sign in*.
  - An existing PostgreSQL instance: create the `englishhelper` and `englishhelper_test` databases yourself and point `DATABASE_URL` / `TEST_DATABASE_URL` at them.

## First run
```powershell
cd Backend
Copy-Item .env.example .env   # bash: cp .env.example .env
npm install                   # also generates the Prisma client (postinstall)
npm run db:up                 # start PostgreSQL in Docker and wait until it is healthy
npm run db:deploy             # apply committed migrations to the dev database
npm run db:seed               # optional: a demo account with 13 sample words (see "Development seed account")
npm run dev                   # http://127.0.0.1:3000 (health: /api/v1/health)
```
The API needs a signed-in account for everything except `/health` and `/auth/*`. Open the WebApp and register, or sign in with the seed account. **If the database already holds words from before accounts existed, register first** (and skip `db:seed`): the first account ever registered adopts them ([auth.md](../Features/auth.md#legacy-data-adoption)).
Then, in a second terminal:
```powershell
cd WebApp
Copy-Item .env.example .env.local
npm install
npm run dev                   # http://localhost:5173
```

## Database commands (run in `Backend/`)
| Command | What it does |
|---|---|
| `npm run db:up` | Start the PostgreSQL container (`docker compose up -d --wait`) |
| `npm run db:down` | Stop and remove the container. **Data is kept** in the `englishhelper_postgres-data` volume |
| `npm run db:deploy` | Apply committed migrations (`prisma migrate deploy`); safe, never resets |
| `npm run db:migrate -- --name <change>` | **Schema changes only:** create and apply a new migration, then regenerate the client |
| `npm run db:generate` | Regenerate the Prisma client into `src/generated/prisma` |
| `npm run db:seed` | Create the demo account and its 13 sample words if it has none (refuses production and `*_test` databases) |
| `npm run db:reset` | ⚠️ Drop all dev data **including accounts**, re-apply migrations, re-seed (the demo account is recreated; your own accounts are gone) |
| `npm run db:studio` | Open Prisma Studio (a local browser UI for the data) |
| `npm run test:integration` | Integration tests against `englishhelper_test` (migrated automatically) |

To delete **all** data, including the test DB and volume: `docker compose down -v`. The next `db:up` recreates both databases empty; then run `db:deploy` (and `db:seed`). Image files in `IMAGE_STORAGE_DIR` are not touched by any `db:*` command.

## Environment variables
`Backend/.env` is validated at startup by `src/config/envSchema.ts`. An invalid value stops the process with a message naming the variable. Variables already set in the shell take precedence over `.env`.

| Variable | Default | Notes |
|---|---|---|
| `NODE_ENV` | `development` | `development` \| `test` \| `production` |
| `HOST` | `127.0.0.1` | Loopback only. See "Using the app from another device" |
| `PORT` | `3000` | Must match the WebApp's `VITE_API_BASE_URL` |
| `DATABASE_URL` | — (required) | `postgresql://englishhelper:englishhelper@localhost:5432/englishhelper` with Compose |
| `TEST_DATABASE_URL` | — | Integration tests only; the database name **must end in `_test`** |
| `POSTGRES_PORT` | `5432` | Host port Docker publishes (read by Compose). Keep both URLs in sync |
| `CORS_ORIGINS` | `http://localhost:5173` | Comma-separated exact origins (no path or trailing slash) |
| `HTTPS_CERT_PATH`, `HTTPS_KEY_PATH` | unset | Optional HTTPS; both or neither; relative to `Backend/` |
| `IMAGE_STORAGE_DIR` | `storage/images` | Image folder; relative paths resolve against `Backend/`. Created at startup. Back it up together with the database (or use JSON export) |
| `IMAGE_MAX_BYTES` | `5242880` (5 MB) | Per-image upload limit; at most 20 MB. Keep the WebApp's `IMAGE_UPLOAD.maxBytes` in sync |
| `BACKUP_MAX_BYTES` | `104857600` (100 MB) | Import file limit; at most 1 GB. The file is held in memory while validated. Keep the WebApp's `BACKUP_UPLOAD.maxBytes` in sync |
| `SESSION_TTL_DAYS` | `30` | Login session lifetime in days (1 to 365). Sliding: extended when the session is used after a day idle |
| `SESSION_COOKIE_NAME` | `eh_session` | Name of the `HttpOnly` session cookie (letters, digits, `_`, `-`) |
| `GOOGLE_CLIENT_ID` | unset | Google OAuth Web client ID for Sign in with Google (public). Unset = the endpoint answers `503 GOOGLE_NOT_CONFIGURED`. Same value as the WebApp's `VITE_GOOGLE_CLIENT_ID`. See "Sign in with Google" below |
| `SEED_USER_EMAIL`, `SEED_USER_PASSWORD` | `demo@example.test`, `demo-password-123` | Read by `db:seed` only, not by the API. Development only |

The session cookie is `Secure` when `NODE_ENV=production` or both HTTPS paths are set. On plain-HTTP development it is not `Secure`; a browser that does not treat the address as secure drops a `Secure` cookie, so sign-in appears to succeed and the next request is `401` (running with `NODE_ENV=production` without HTTPS can cause this).

WebApp (`WebApp/.env.local`): `VITE_API_BASE_URL` (default `http://localhost:3000/api/v1`), the optional `VITE_GOOGLE_CLIENT_ID`, plus the optional `DEV_HTTPS_CERT_PATH` / `DEV_HTTPS_KEY_PATH`. These have no `VITE_` prefix on purpose, so they never reach browser code.

## Sign in with Google (optional)
Without a client ID the app works as before and the login pages show no Google button. To turn it on, once:
1. [Google Cloud Console](https://console.cloud.google.com/) → pick or create a project → **APIs & Services → OAuth consent screen**: user type *External*, fill the app name and your email, and add your own Google account as a *test user* (while the app is in *Testing*, only test users can sign in).
2. **Credentials → Create credentials → OAuth client ID → Web application**. Under **Authorized JavaScript origins** add the exact address you open the WebApp at: `http://localhost:5173` (and `https://localhost:5173` if you use the optional HTTPS). A redirect URI is **not** needed: the Google button hands the ID token to the page.
3. Copy the client ID (`…apps.googleusercontent.com`) into `Backend/.env` as `GOOGLE_CLIENT_ID` and into `WebApp/.env.local` as `VITE_GOOGLE_CLIENT_ID` (the same value; it is public, not a secret). Restart both dev servers: Vite reads `.env.local` at startup.
4. Open `/login` or `/register`: "Continue with Google" appears under the form. The origin you browse from must be the registered one: `127.0.0.1:5173` is not `localhost:5173`, and Google refuses the other one.

If the button does not appear, the WebApp has no `VITE_GOOGLE_CLIENT_ID` (or the page could not load Google's script: a notice says so). If it appears but signing in fails with "Google sign-in failed", check that the Backend's `GOOGLE_CLIENT_ID` equals the WebApp's (a token for another client is refused).

## Development seed account
`npm run db:seed` creates the account `SEED_USER_EMAIL` / `SEED_USER_PASSWORD` (defaults `demo@example.test` / `demo-password-123`, public throwaway values for development only) and gives it the 13 sample words. Sign in with it in the WebApp. It does nothing if that account already has vocabulary.

If the database has words with no owner (saved before accounts existed) and no account exists yet, the seed **skips** and says why: creating the demo account first would take the adoption away from your own first registration. Register through the app instead.

## Browser ↔ API connectivity
- The browser loads the SPA from `http://localhost:5173` and calls the API at `VITE_API_BASE_URL`. These are different origins, so the backend's `CORS_ORIGINS` must include the exact WebApp origin (scheme + host + port).
- `localhost` and `127.0.0.1` are different origins to the browser. Use the same spelling in the WebApp URL you open and in `CORS_ORIGINS`. The session cookie is host-specific too, so switching spelling means signing in again.
- The WebApp must send requests with credentials, and the API answers with `Access-Control-Allow-Credentials: true` for allowed origins only. A request from another origin that changes data gets `403 ORIGIN_NOT_ALLOWED`.
- If the API or DB is down, the WebApp shows a localized error with **Retry** (from Phase 4). It never switches to another data store.
- Quick check: open http://127.0.0.1:3000/api/v1/health. Expect `{"data":{"status":"ok","database":"up",...}}`, or `503` with `DATABASE_UNAVAILABLE` when PostgreSQL is stopped.
- The API starts even when PostgreSQL is down, and logs a warning. It recovers by itself once the database is back, with no restart needed.

## Why HTTP (not HTTPS) by default
- The API listens on `127.0.0.1`, so traffic never leaves the machine and cannot be intercepted on a network.
- Browsers treat `http://localhost` as a **secure context**, so secure-context-only browser APIs still work.
- HTTPS on localhost requires a locally trusted certificate (a local CA installed into the OS and browser trust stores). That is extra setup for every developer and agent, with no security gain on loopback.
- In a real deployment, TLS is terminated by a reverse proxy or the hosting platform (Nginx, Caddy, a cloud load balancer) in front of Express. Cloud deployment is out of scope for now.

## Optional HTTPS
Use this when you want to test over HTTPS or access the app from another device.
1. Install [mkcert](https://github.com/FiloSottile/mkcert) (outside the project, e.g. `choco install mkcert` or `scoop install mkcert`), then run `mkcert -install` once to trust its local CA.
2. Create certificates:
   ```powershell
   cd Backend
   mkdir certs
   mkcert -cert-file certs/localhost.pem -key-file certs/localhost-key.pem localhost 127.0.0.1 ::1
   ```
   `certs/` and `*.pem` are gitignored.
3. In `Backend/.env`: set `HTTPS_CERT_PATH=certs/localhost.pem` and `HTTPS_KEY_PATH=certs/localhost-key.pem`, and change `CORS_ORIGINS=https://localhost:5173`.
4. In `WebApp/.env.local`: set `VITE_API_BASE_URL=https://localhost:3000/api/v1`, `DEV_HTTPS_CERT_PATH=../Backend/certs/localhost.pem` and `DEV_HTTPS_KEY_PATH=../Backend/certs/localhost-key.pem`.
5. Restart both dev servers and open `https://localhost:5173`. The API and the page must use the same scheme, or the browser blocks the requests as mixed content.

Verified on 2026-12-01 with a self-signed certificate: the backend serves HTTPS with the correct CORS header, Vite serves HTTPS, and a half-configured pair is rejected at startup.

## Using the app from another device
⚠️ Accounts protect each user's data from other users, but the API has **no login rate limiting and no password reset**, and anyone who can reach it can register an account or guess passwords. Do this only on a trusted private network.
- **The session cookie is not `Secure` over plain HTTP** (the `Secure` flag needs HTTPS or `NODE_ENV=production`). Over HTTP on a LAN the cookie, and therefore the session, can be read by anyone on the network. Use HTTPS for anything beyond your own machine.
1. Enable HTTPS (above), and include the machine's LAN IP or hostname in the `mkcert` command.
2. Backend `.env`: `HOST=0.0.0.0`, and add the device-facing WebApp origin to `CORS_ORIGINS` (e.g. `https://192.168.1.20:5173`).
3. WebApp: set `VITE_API_BASE_URL` to the LAN address, and start Vite with `npm run dev -- --host`.
4. Allow both ports through the Windows firewall for **private** networks only.
5. PostgreSQL stays bound to `127.0.0.1` (see `docker-compose.yml`). Only the API talks to it.
6. Revert to `HOST=127.0.0.1` when you are done.

The **MobileApp** reaches the API either through `adb reverse` (emulator or USB phone; the backend can stay on `127.0.0.1`) or over the LAN with `HOST=0.0.0.0` and plain HTTP. It needs no CORS entry (native requests send no `Origin`). Setup and its security notes: [MobileApp/AI/Rules/networking-and-auth.md](../../../MobileApp/AI/Rules/networking-and-auth.md).

## Troubleshooting
| Symptom | Likely cause / fix |
|---|---|
| `db:up` fails: `failed to connect to the docker API` | Docker Desktop is not running; start it and wait for "Engine running" |
| `db:up` fails: port 5432 already allocated | Another PostgreSQL uses 5432. Set `POSTGRES_PORT=5433` in `.env` and change both URLs to `:5433` |
| Startup prints `Invalid environment configuration` | A `.env` value fails validation; the message names the variable |
| Log: `Database is unreachable` / `/health` returns 503 | PostgreSQL is not running (`docker compose ps`), or `DATABASE_URL` is wrong |
| `test:integration`: `TEST_DATABASE_URL is not set` | Add it to `.env` (see `.env.example`) |
| `test:integration`: migration failure | PostgreSQL not running, or `englishhelper_test` missing (created only on first volume init; create it manually or `docker compose down -v`) |
| `Cannot find module '../generated/prisma/client.js'` | Run `npm run db:generate` |
| `EADDRINUSE :3000` | Another process uses the port. Change `PORT` (and `VITE_API_BASE_URL`) or stop the other process |
| Browser console: CORS error | `CORS_ORIGINS` does not exactly match the WebApp origin (scheme/host/port) |
| Every request is `401 UNAUTHENTICATED` right after signing in | The browser dropped the cookie: `Secure` cookie over plain HTTP (`NODE_ENV=production` without HTTPS), or the page and API use different hosts (`localhost` vs `127.0.0.1`) |
| `403 ORIGIN_NOT_ALLOWED` | The page's origin is not in `CORS_ORIGINS` |
| Words seem to have disappeared after upgrading | They have no owner yet. Register the first account: it adopts them. A second account never sees them |
| Browser console: mixed content | Page on `https`, API on `http` (or vice versa) |
| Prisma prints "Update available 7.x → 8.0.0-rc" | Ignore. Upgrades follow `AI/Rules/dependencies.md` |
