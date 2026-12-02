# English Helper

A local web app for learning, storing, searching and reviewing English vocabulary with Vietnamese and English meanings. Built on the PERN stack: PostgreSQL, Express, React, Node.js.

| Project | Stack |
|---|---|
| [Backend/](Backend/) | Node.js, Express 5, TypeScript, Prisma 7, PostgreSQL |
| [WebApp/](WebApp/) | React 19, Vite, TypeScript, Refine 5, Ant Design 5, i18next |

## Features
- **Vocabulary:** add, edit, delete and search words (English word, Vietnamese and English meaning, optional image), with Oxford and Cambridge dictionary links.
- **Review:** by group, random, most mistaken or newest. Answers are checked on the server, the English word stays hidden until you submit, and statistics are counted exactly once.
- **Home dashboard:** totals, most mistaken and recently added words, Quick Start Review.
- **Settings:** English / Vietnamese interface, review group size, and a JSON backup (export, and import with duplicate detection).

Everything runs locally; PostgreSQL is the only data store.

## Quick start
Requires Node.js ≥ 22.12 and Docker Desktop (running), or an existing PostgreSQL.

```bash
# Terminal 1 — database + API
cd Backend
cp .env.example .env
npm install
npm run db:up        # PostgreSQL in Docker
npm run db:deploy    # apply migrations
npm run db:seed      # optional sample words
npm run dev          # http://127.0.0.1:3000/api/v1/health

# Terminal 2 — web client
cd WebApp
cp .env.example .env.local
npm install
npm run dev          # http://localhost:5173
```

Full setup (database, environment variables, optional HTTPS): [Backend/AI/Rules/local-setup.md](Backend/AI/Rules/local-setup.md).

## Checks
Run inside `Backend/` and `WebApp/`: `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm test`, `npm run build`. The backend also has `npm run test:integration` (PostgreSQL running). On Windows, run tests from PowerShell or the VS Code terminal (see [Backend testing](Backend/AI/Rules/testing.md)).

## Backups
Settings → **Export backup** downloads one JSON file with every word, its statistics and its image. **Import backup** restores it on any machine; existing words are never changed, and duplicates are skipped and reported.

## Documentation
- [LEARNING.md](LEARNING.md): a short learning guide to the PERN concepts in each completed phase, with exercises.
- [AGENTS.md](AGENTS.md): architecture, conventions, commands, project status, and the documentation index.
- `Backend/AI/` and `WebApp/AI/`: rules and feature specifications for each project.
