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
npm run db:seed               # optional: 13 sample words
npm run dev                   # http://127.0.0.1:3000 (health: /api/v1/health)
```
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
| `npm run db:seed` | Insert sample data if the vocabulary table is empty (refuses `*_test` databases) |
| `npm run db:reset` | ⚠️ Drop all dev data, re-apply migrations, re-seed |
| `npm run db:studio` | Open Prisma Studio (a local browser UI for the data) |
| `npm run test:integration` | Integration tests against `englishhelper_test` (migrated automatically) |

To delete **all** data, including the test DB and volume: `docker compose down -v`. The next `db:up` recreates both databases empty; then run `db:deploy` (and `db:seed`).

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

WebApp (`WebApp/.env.local`): `VITE_API_BASE_URL` (default `http://localhost:3000/api/v1`), plus the optional `DEV_HTTPS_CERT_PATH` / `DEV_HTTPS_KEY_PATH`. These have no `VITE_` prefix on purpose, so they never reach browser code.

## Browser ↔ API connectivity
- The browser loads the SPA from `http://localhost:5173` and calls the API at `VITE_API_BASE_URL`. These are different origins, so the backend's `CORS_ORIGINS` must include the exact WebApp origin (scheme + host + port).
- `localhost` and `127.0.0.1` are different origins to the browser. Use the same spelling in the WebApp URL you open and in `CORS_ORIGINS`.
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
⚠️ The API has **no authentication**. Anyone who can reach it can read, change and delete all data. Do this only on a trusted private network.
1. Enable HTTPS (above), and include the machine's LAN IP or hostname in the `mkcert` command.
2. Backend `.env`: `HOST=0.0.0.0`, and add the device-facing WebApp origin to `CORS_ORIGINS` (e.g. `https://192.168.1.20:5173`).
3. WebApp: set `VITE_API_BASE_URL` to the LAN address, and start Vite with `npm run dev -- --host`.
4. Allow both ports through the Windows firewall for **private** networks only.
5. PostgreSQL stays bound to `127.0.0.1` (see `docker-compose.yml`). Only the API talks to it.
6. Revert to `HOST=127.0.0.1` when you are done.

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
| Browser console: mixed content | Page on `https`, API on `http` (or vice versa) |
| Prisma prints "Update available 7.x → 8.0.0-rc" | Ignore. Upgrades follow `AI/Rules/dependencies.md` |
