# Phase 1 — Project structure and dependencies

**Goal:** two independent projects (`Backend/`, `WebApp/`) in one repository, with compatible dependency versions and documentation that both people and AI agents can follow.

## What you learn
1. **Monorepo without a workspace.** Two `package.json` files, two lockfiles, no shared package. The only contract between them is the REST API. This keeps each project simple and independently deployable.
2. **Peer dependencies decide versions.** A library declares which versions of *other* libraries it works with (`peerDependencies`). The newest version of a package is only usable when everything that depends on it supports it.
3. **Engine ranges.** A package can require a minimum Node.js version (`engines`). Installing it on an older Node can install fine and still crash at runtime.
4. **Security fixes without breaking upgrades.** `npm audit` reports vulnerable sub-dependencies; `overrides` in `package.json` forces a safe version of just that sub-dependency.
5. **Docs as part of the code.** `AGENTS.md` (rules + index), `AI/Rules/*` (standards) and `AI/Features/*` (requirements and decisions) are kept true in the same change as the code.

## Where to see it
| Knowledge | Code example | Look for |
|---|---|---|
| Rules and doc index | [AGENTS.md](../AGENTS.md) | "Documentation index": which doc to read for which task |
| Version constraints and reasons | [Backend/AI/Rules/dependencies.md](../Backend/AI/Rules/dependencies.md), [WebApp/AI/Rules/dependencies.md](../WebApp/AI/Rules/dependencies.md) | Each package, its version, and *why* |
| `overrides` for a vulnerable sub-dependency | [Backend/package.json:64](../Backend/package.json#L64), [WebApp/package.json:58](../WebApp/package.json#L58) | `effect` (via Prisma), `path-to-regexp` (via the router) |
| Line endings fixed for everyone | [.gitattributes:4](../.gitattributes#L4) | `* text=auto eol=lf` |

## Problems we hit, and how we solved them
| Symptom | Cause | Fix | Lesson |
|---|---|---|---|
| TypeScript 7, antd 6, React Router 8 and a Prisma 8 RC were available, but installing them broke lint or Refine | `typescript-eslint` supports TS < 6.1; `@refinedev/antd` needs antd 5; Refine's router bindings need React Router 7 | Pinned TS ~6.0.3, antd 5, React Router 7, Prisma 7.10.1 exactly, and recorded why in `dependencies.md` | Run `npm view <pkg> peerDependencies` **before** upgrading |
| Tests crashed with jsdom 31 | jsdom 30+ requires Node 22.22; the machine has 22.14 | Used jsdom 29 | Check `npm view <pkg> engines` too |
| `npm audit` reported high-severity issues | Vulnerable versions deep inside Prisma and the router | `overrides` for just those packages | `npm audit fix --force` would have *downgraded* Refine and Prisma; read what a "fix" does |
| Every commit printed "LF will be replaced by CRLF" | Windows `core.autocrlf=true` | `.gitattributes` with `eol=lf` | Make line endings a repository rule, not a per-machine setting |

**Try it:** run `npm view antd peerDependencies` and `npm view @refinedev/antd peerDependencies`. Can you see why antd stays on v5?

---

← [The big picture: one request, every layer](big-picture.md) · [Index](README.md) · [Phase 2 — Tooling, theme, i18n, navigation](phase-02-tooling-theme-i18n.md) →
