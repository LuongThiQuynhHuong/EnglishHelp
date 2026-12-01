# English Helper

A local web app for learning, storing, searching and reviewing English vocabulary with Vietnamese and English meanings. Built on the PERN stack: PostgreSQL, Express, React, Node.js.

| Project | Stack |
|---|---|
| [Backend/](Backend/) | Node.js, Express 5, TypeScript, Prisma 7, PostgreSQL |
| [WebApp/](WebApp/) | React 19, Vite, TypeScript, Refine 5, Ant Design 5, i18next |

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

## Documentation
- [LEARNING.md](LEARNING.md): a short learning guide to the PERN concepts in each completed phase, with exercises.
- [AGENTS.md](AGENTS.md): architecture, conventions, commands, project status, and the documentation index.
- `Backend/AI/` and `WebApp/AI/`: rules and feature specifications for each project.
