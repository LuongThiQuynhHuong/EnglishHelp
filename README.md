# English Helper

A local web and Android app for learning, storing, searching and reviewing English vocabulary with Vietnamese and English meanings. Built on the PERN stack: PostgreSQL, Express, React, Node.js, with a React Native client for phones.

| Project | Stack |
|---|---|
| [Backend/](Backend/) | Node.js, Express 5, TypeScript, Prisma 7, PostgreSQL |
| [WebApp/](WebApp/) | React 19, Vite, TypeScript, Refine 5, Ant Design 5, i18next |
| [MobileApp/](MobileApp/) | React Native 0.88, Expo SDK 58, Expo Router, React Native Paper, TanStack Query, i18next |

## Features
- **Accounts:** register and sign in with an email and a password. Each account has its own words, statistics and settings.
- **Vocabulary:** add, edit, delete and search words (English word, Vietnamese and English meaning, optional image), with Oxford and Cambridge dictionary links.
- **Review:** by group, random, most mistaken or newest. Answers are checked on the server, the English word stays hidden until you submit, and statistics are counted exactly once.
- **Home dashboard:** totals, most mistaken and recently added words, Quick Start Review.
- **Settings:** English / Vietnamese interface, review group size, and a JSON backup (export, and import with duplicate detection).

The mobile app has the same features (camera photos for words, backups through the phone's share sheet). Everything runs locally; PostgreSQL is the only data store. The browser and the phone store no data except the interface-language hint; the sign-in session is an HttpOnly cookie.

## Quick start
Requires Node.js ≥ 22.12 and Docker Desktop (running), or an existing PostgreSQL.

```bash
# Terminal 1 — database + API
cd Backend
cp .env.example .env
npm install
npm run db:up        # PostgreSQL in Docker
npm run db:deploy    # apply migrations
npm run db:seed      # optional: a demo account with sample words
npm run dev          # http://127.0.0.1:3000/api/v1/health

# Terminal 2 — web client
cd WebApp
cp .env.example .env.local
npm install
npm run dev          # http://localhost:5173
```

First run: open the app and choose **Create one** on the sign-in page to register. The first account ever registered on a database also takes over any words saved before accounts existed; every later account starts empty. The seed creates `demo@example.test` / `demo-password-123` (development only; override with `SEED_USER_EMAIL` and `SEED_USER_PASSWORD`); it does nothing while words without an owner exist, so the first registered account can still adopt them. Details: [Backend/AI/Features/auth.md](Backend/AI/Features/auth.md).

Full setup (database, environment variables, optional HTTPS): [Backend/AI/Rules/local-setup.md](Backend/AI/Rules/local-setup.md).

### Mobile app (Android)
Requires the Android SDK, JDK 17 and an emulator or a phone with USB debugging. The backend runs as above.

```bash
cd MobileApp
cp .env.example .env              # emulator: EXPO_PUBLIC_API_BASE_URL=http://localhost:3000/api/v1
npm install
adb reverse tcp:3000 tcp:3000     # the device's localhost:3000 → the PC's API
npm run android:run               # builds and installs the development app, starts Metro
```

A phone on the same Wi-Fi instead uses `http://<PC-LAN-IP>:3000/api/v1` and a backend started with `HOST=0.0.0.0`; read the security notes first: [MobileApp/AI/Rules/networking-and-auth.md](MobileApp/AI/Rules/networking-and-auth.md).

## Checks
Run inside `Backend/`, `WebApp/` and `MobileApp/`: `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm test`, `npm run build`. The backend also has `npm run test:integration` (PostgreSQL running). On Windows, run tests from PowerShell or the VS Code terminal (see [Backend testing](Backend/AI/Rules/testing.md)).

## Backups
Settings → **Export backup** downloads (in the mobile app: shares) one JSON file with every word of the signed-in account, its statistics and its image. **Import backup** restores it into the signed-in account, on any machine; existing words are never changed, and duplicates are skipped and reported.

## Documentation
- [LearningNote/](LearningNote/README.md): learning notes on the PERN concepts in each phase, one lesson per file, with troubleshooting and exercises.
- [AGENTS.md](AGENTS.md): architecture, conventions, commands, project status, and the documentation index.
- `Backend/AI/`, `WebApp/AI/` and `MobileApp/AI/`: rules and feature specifications for each project.
