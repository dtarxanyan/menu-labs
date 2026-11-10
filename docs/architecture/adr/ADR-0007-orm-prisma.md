# ADR-0007: ORM — Prisma for the NestJS API

- **Status:** accepted
- **Date:** 2026-07-02
- **Deciders:** <owner>

## Context

[ADR-0006](ADR-0006-backend-framework-nestjs.md) chose NestJS but left the ORM open. The
ORM is not just a data-access preference: it decides **how the mandatory partner filter is
enforced**. [ADR-0002](ADR-0002-multi-tenancy-shared-db.md) requires that partner isolation
be the **default** on every read and write — "isolation is not opt-in per query" — so the
ORM must offer a place to enforce `partner_id` centrally, not just per call site. Migration
ergonomics and team-merge behavior also matter for a multi-developer codebase.

## Decision

Use **Prisma** as the ORM for the NestJS API.

- **Isolation** is enforced centrally via a **Prisma Client Extension** (query hook) that
  injects the request's `partner_id` into every operation on partner-owned models, and
  **both** `partner_id` and `restaurant_id` on restaurant-owned models
  ([ADR-0010](ADR-0010-partner-as-tenant.md)), so scoping is automatic rather than
  hand-written per query.
- **Migrations** use **Prisma Migrate**: `schema.prisma` is the source of truth;
  `migrate dev` generates timestamped SQL migrations; `migrate deploy` applies them in CI/CD.
  History is tracked in the DB (`_prisma_migrations`), so git holds only the schema + SQL
  files — fewer and more legible merge conflicts than snapshot/journal-in-git approaches.

## Consequences

- (+) Central, hard-to-forget partner filter (Client Extension) — the strongest fit for the
  isolation non-negotiable.
- (+) Cleaner team migrations: readable `schema.prisma` diffs + timestamped SQL folders; the
  applied-state journal lives in the DB, not git.
- (+) End-to-end TypeScript types from the schema; good NestJS integration.
- (−) **Raw queries (`$queryRaw`) bypass the Client Extension** — any raw SQL MUST include
  `partner_id`, and `restaurant_id` where the table is restaurant-owned, manually; this is
  a review checkpoint, not an assumption.
- (−) **Shadow database** needed by `migrate dev`; on managed RDS set an explicit
  `shadowDatabaseUrl` (dev-only; `migrate deploy` does not use it).
- (−) **No down migrations** — roll-forward only; use `migrate dev --create-only` to
  hand-edit SQL for custom changes and data backfills (e.g. populating `partner_id`).
- (−) A client-generation step (`prisma generate`) in the build.

## Alternatives considered

- **TypeORM** — has a global query-filter option, but weaker type-safety and more runtime
  foot-guns; rejected in favor of Prisma's ergonomics + extension model.
- **Drizzle** — lightweight, SQL-first, no shadow DB, great for edge/serverless, but has **no
  global query-filter/middleware layer**, so partner scoping would be enforced per query or via
  a repository wrapper — more surface area to leak cross-partner data. Its generated
  migration metadata committed to git is also merge-conflict-prone. Rejected given our
  isolation requirement.
- **MikroORM** — capable (unit-of-work, filters), but smaller ecosystem; not preferred over
  Prisma here.

## Open questions

- Repository wrapper vs. using the extended Prisma client directly in services (a `nest-dev`
  pattern to define before build).

## Follow-ups

- **Postgres Row-Level Security** is adopted as the DB-level backstop behind this extension —
  see [ADR-0008](ADR-0008-postgres-rls-tenant-backstop.md) (it covers the `$queryRaw` bypass).
