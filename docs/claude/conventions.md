# Coding Conventions

_Standards Claude must follow when generating code._

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Backend | NestJS (Node.js / TypeScript) — REST API |
| Frontend | Next.js SSR (sign-up, guest menu) · React SPA (admin) — [ADR-0013](../architecture/adr/ADR-0013-nextjs-guest-menu-ssr.md), [ADR-0014](../architecture/adr/ADR-0014-partners-signup-app.md) |
| Infrastructure | AWS |
| Deployment | Terraform — configs live in `/infra/` at project root |
| CI/CD | GitHub Actions → AWS |
| Monorepo | Nx — one workspace for all apps under `code/` ([ADR-0009](../architecture/adr/ADR-0009-monorepo-nx.md)) |
| Package manager | **Yarn 4 (Berry)** with the `node-modules` linker — not npm, not pnpm, not PnP |
| AI Agents | AWS Agents (architecture TBD; must be designed as replaceable — no hard coupling to AWS-specific agent APIs) |

---

## Coding Standards

- **Naming:** `camelCase` everywhere — variables, functions, methods, properties,
  across NestJS and React alike. The only exception is where the language or framework
  forces otherwise: classes, types, interfaces, and React components are `PascalCase`
  (React treats a lowercase JSX tag as an HTML element, so a component cannot be
  camelCase).

  **Names must be descriptive.** A name says what the thing is, in words a new reader
  understands without context. No abbreviations, no single letters outside a tight loop
  index, no `data`, `info`, `temp`, `res`, `val`, `obj`. `ingredientCostPerUnit`, not
  `icpu` or `cost2`. A name that needs a comment to explain it is the wrong name.

  Layer-specific naming that only makes sense inside one pattern — how a controller, a
  DTO, or a test file is named — is decided in that layer's agent file, not here.
- **Comments:** comments explain **why**, not what. The code already says what it does;
  a comment that restates it is noise and goes stale. Write one when the reason is not
  obvious from the code — a business rule, a trade-off, a workaround, an edge case that
  looks wrong but is not. Reference the story or spec ID when the reason lives there.
  A wrong or outdated comment is worse than none: if the code changes, its comments
  change with it in the same step. Commented-out code is deleted, not left behind.
- **Testing:** every acceptance criterion must be covered by a test.
- **Commits:** `[<ID>] Human readable title` — e.g. `[ML-0002] Add voice filter integration` or `[SPEC-0003] Update ingredient cost contract`.
- **Error handling:** per layer, not shared. Backend patterns live in
  [`nest-dev.md`](../../.claude/agents/nest-dev.md), frontend in
  [`react-dev.md`](../../.claude/agents/react-dev.md), infrastructure in
  [`devops.md`](../../.claude/agents/devops.md).
- **Running it locally:** Compose runs Postgres only; the apps run on the host through
  Nx, on `.localhost` hostnames. See
  [`local-development.md`](local-development.md).
- **Package manager:** Yarn 4 with the `node-modules` linker — Yarn links the packages,
  Nx owns the task graph ([ADR-0009](../architecture/adr/ADR-0009-monorepo-nx.md)).
  Commands are `yarn`, never `npm` or `pnpm`; the lockfile is `yarn.lock`.
- **Shared code:** `code/shared/` holds **types only** — no runtime code, no helpers, no
  constants. Anything with behaviour belongs to the app that owns it.
- **Backend layering:** module → controller → service → repository → Prisma. No layer may
  be skipped; Prisma is only ever used inside a repository. See
  [`nest-dev.md`](../../.claude/agents/nest-dev.md).
- **Multi-tenancy:** all data access scoped by partner **and by restaurant** — partner-owned tables carry `partner_id`, restaurant-owned tables carry `partner_id` **and** `restaurant_id`. No query or mutation may cross either boundary ([ADR-0010](../architecture/adr/ADR-0010-partner-as-tenant.md)).
- **AI agent coupling:** agent integrations must be behind an abstraction layer so the underlying provider (AWS Agents or otherwise) can be swapped without touching business logic.
