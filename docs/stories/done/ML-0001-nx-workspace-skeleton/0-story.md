---
id: ML-0001
title: Nx workspace on Yarn 4 with the five packages
depends_on: []
linked_stories: [ML-0002]
created: 2026-09-12
---

# ML-0001: Nx workspace on Yarn 4 with the five packages

**Scope:** infra

## What to build
The empty workspace everything else is built on. Nx over `code/`, on Yarn 4 workspaces
with the `node-modules` linker, holding the five packages the architecture calls for:

| Package | What it is |
|---|---|
| `code/backend/` | NestJS REST API |
| `code/partners/` | Next.js app (SSR) — restaurant sign-up |
| `code/customers/` | Next.js app (SSR) — guest menu |
| `code/admin/` | React SPA — staff dashboard |
| `code/shared/` | Types only, no runtime code |

Plus the shared TypeScript configuration and the path alias that lets the four apps
import from `shared` without relative paths.

**No application code.** No routes, no modules, no components, no Prisma, no database
work. Each package is the framework's own empty starting point and nothing more.

## Acceptance criteria
- [ ] AC1 — GIVEN a clean checkout, WHEN `yarn install` is run, THEN it completes on Yarn 4 and produces a single `yarn.lock`, and no `package-lock.json` or `pnpm-lock.yaml` exists anywhere in the repo
- [ ] AC2 — GIVEN the workspace, WHEN the Nx project graph is listed, THEN exactly five projects are present: `backend`, `partners`, `customers`, `admin`, `shared`
- [ ] AC3 — GIVEN the workspace, WHEN the build target is run for every project, THEN all five build with no errors
- [ ] AC4 — GIVEN a type exported from `shared`, WHEN it is imported by `backend`, `partners`, `customers` and `admin` through its workspace path, THEN every one of them type-checks, and no import uses a relative `../` path to reach it
- [ ] AC5 — GIVEN `shared` is built, WHEN its output is inspected, THEN it contains type declarations only and no executable runtime module
- [ ] AC6 — GIVEN the workspace, WHEN the lint target is run for every project, THEN all five pass
- [ ] AC7 — GIVEN each app is started in development, WHEN it is opened, THEN `backend` answers on its port and `partners`, `customers` and `admin` each serve their default page

## References
- Architecture: [ADR-0009](../../../architecture/adr/ADR-0009-monorepo-nx.md) — Nx on Yarn 4 workspaces; `shared/` is types-only
- Architecture: [ADR-0006](../../../architecture/adr/ADR-0006-backend-framework-nestjs.md) — NestJS
- Architecture: [ADR-0013](../../../architecture/adr/ADR-0013-nextjs-guest-menu-ssr.md) — Next.js SSR for the guest menu, React SPA for admin
- Architecture: [ADR-0014](../../../architecture/adr/ADR-0014-partners-signup-app.md) — `code/partners/` as its own Next.js app
- Conventions: [CLAUDE.md](../../../../CLAUDE.md) — naming, Yarn 4, `shared/` is types-only
- Related: ML-0002 — Container images and local Docker Compose

## Notes

### Decisions this story needs, and that nobody has made yet
_Settled in planning on 2026-09-14 — see
[ADR-0015](../../../architecture/adr/ADR-0015-workspace-tooling.md) and `1-plan.md`. The list
below is kept as history._

Flagged rather than assumed. Each must be settled in `/plan` and recorded in the right
file before any of it is written.

1. **Where the workspace root sits** — at the repository root with the projects under
   `code/`, or `code/` is itself the workspace root with its own `package.json`.
   [ADR-0009](../../../architecture/adr/ADR-0009-monorepo-nx.md) says "over `code/`", which
   reads both ways.
2. **Node version**, and how it is pinned so every machine and every image agrees.
3. **Nx version and preset**, and how Yarn 4 is pinned and enabled (Corepack, and the
   committed release).
4. **Test runner** — Jest, Vitest, something else. Both
   [`nest-dev.md`](../../../../.claude/agents/nest-dev.md) and
   [`react-dev.md`](../../../../.claude/agents/react-dev.md) list testing as TBD, so AC6 and
   any test target depend on a decision that does not exist yet.
5. **Lint and formatting setup** — also undefined in both pattern files.
6. **Next.js router** — App Router or Pages Router, for both Next apps
   ([`react-dev.md`](../../../../.claude/agents/react-dev.md), TBD).
7. **Project structure inside each package** — TBD in both pattern files. This story only
   needs the frameworks' own defaults, but if the plan goes further than that, the
   pattern has to be defined first.

### Explicitly out of scope
- Prisma, any schema, any migration, any database connection.
- Dockerfiles and Docker Compose — those are ML-0002.
- CI/CD pipeline and the container registry.
- Any feature, endpoint, page, or component.
