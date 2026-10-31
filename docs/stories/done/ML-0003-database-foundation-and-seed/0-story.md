---
id: ML-0003
title: Database foundation, isolation policies and the MenuLabs seed
depends_on: [ML-0002]
linked_stories: [ML-0004]
created: 2026-10-25
---

# ML-0003: Database foundation, isolation policies and the MenuLabs seed

**Scope:** backend + database

## What to build
The backend's database layer, and the first three tables the platform runs on — with
partner and restaurant isolation enforced in the application and in the database.

- **Prisma** in `code/backend/`, connected to the local Postgres from ML-0002, with
  **Prisma Migrate** ([ADR-0007](../../../architecture/adr/ADR-0007-orm-prisma.md)).
- **Three tables**, each classified as the data model requires
  ([data-model](../../../architecture/data-model.md)):

  | Table | Class |
  |---|---|
  | Partner | The isolation root |
  | Domain lookup | Platform-level — read before any partner is known ([ADR-0012](../../../architecture/adr/ADR-0012-domains-and-context-resolution.md)) |
  | Restaurant | Partner-owned and **self-scoping** — a partner sees all its restaurants, a restaurant sees only itself ([ADR-0010](../../../architecture/adr/ADR-0010-partner-as-tenant.md)) |

- **Isolation in both layers:**
  - *Application* — a Prisma Client Extension that scopes every operation by the
    partner, and by the restaurant where one is in context
    ([ADR-0007](../../../architecture/adr/ADR-0007-orm-prisma.md)). In this story the context
    is handed to it directly; filling it from the request address is
    [ML-0004](../../ML-0004-request-context-from-address/0-story.md).
  - *Database* — Row-Level Security policies, set per transaction with `SET LOCAL`, and
    an application role that is neither a superuser nor `BYPASSRLS`
    ([ADR-0008](../../../architecture/adr/ADR-0008-postgres-rls-tenant-backstop.md)).
- **Seed:** the partner **MenuLabs** with its local domain `menulabs.localhost`
  ([local-development](../../../../.claude/local-development.md)), and **one demo restaurant**
  under it — **"Demo Restaurant" at `menulabs.localhost/demo`** — with no menu yet.
  Decided by the developer on 2026-10-25 so the guest menu (roadmap item 2) has a
  restaurant to show before sign-up exists.

## Acceptance criteria
- [ ] AC1 — GIVEN the local Postgres is up and empty, WHEN the migrations are applied, THEN they complete and the partner, domain lookup and restaurant tables exist with their isolation policies enabled
- [ ] AC2 — GIVEN a migrated database, WHEN the seed is run, THEN the partner MenuLabs exists with the domain `menulabs.localhost`, and "Demo Restaurant" exists under MenuLabs at the path `demo`
- [ ] AC3 — GIVEN the role the API connects as, WHEN its attributes are inspected, THEN it is not a superuser and does not have `BYPASSRLS`
- [ ] AC4 — GIVEN two partners, each with a restaurant, WHEN restaurants are read in the first partner's context, THEN only that partner's restaurants come back — both through the application's scoping and through raw SQL that bypasses it
- [ ] AC5 — GIVEN two restaurants under one partner, WHEN the restaurant table is read with one restaurant in context, THEN only that restaurant's row comes back; and WHEN it is read with only the partner in context, THEN both rows come back
- [ ] AC6 — GIVEN no partner is set in the transaction, WHEN the restaurant table is read as the API's role, THEN no rows come back
- [ ] AC7 — GIVEN no partner is in context, WHEN the domain lookup is read for `menulabs.localhost`, THEN it returns MenuLabs

## References
- Depends on: ML-0002 — Container images and local Docker Compose (the local Postgres 18)
- Related: ML-0004 — Request context resolved from the address
- Architecture: [ADR-0002](../../../architecture/adr/ADR-0002-multi-tenancy-shared-db.md),
  [ADR-0007](../../../architecture/adr/ADR-0007-orm-prisma.md),
  [ADR-0008](../../../architecture/adr/ADR-0008-postgres-rls-tenant-backstop.md),
  [ADR-0010](../../../architecture/adr/ADR-0010-partner-as-tenant.md),
  [ADR-0012](../../../architecture/adr/ADR-0012-domains-and-context-resolution.md),
  [data-model](../../../architecture/data-model.md)
- Patterns: [`nest-dev.md`](../../../../.claude/agents/nest-dev.md) — Data Access / ORM,
  Multi-Tenancy Scoping, Migrations, Testing
- Roadmap: item 1, [roadmap](../../../product/roadmap.md)

## Notes

### Blocking: three backend patterns are TBD
[`nest-dev.md`](../../../../.claude/agents/nest-dev.md) leaves these open, and no code can be
written until they are recorded. Settling them is part of the plan:
- **Data Access / ORM** — repository with an interface or the class alone; one per model
  or per aggregate; how raw queries are allowed and reviewed.
- **Multi-Tenancy Scoping** — how the partner and restaurant are handed to the Client
  Extension (request-scoped provider or async context). The "where in the request
  lifecycle" half belongs to ML-0004.
- **Migrations** — naming; roll-forward only (ADR-0007 says no down migrations — confirm
  the workflow); soft deletes.
- **Testing** — whether these tests hit a real Postgres. AC4–AC6 test database policies,
  which a mock cannot.

### Decisions this story needs, and that nobody has made yet
1. **Database roles locally.** Who owns the tables and runs migrations, and how the
   API's restricted role is created — by a migration, or when Compose first starts.
2. **How the connection settings reach the API locally** — still an open question in
   [local-development](../../../../.claude/local-development.md).
3. **The fields of each table** beyond the obvious — partner name; the restaurant's name
   and its path; anything else.
4. **One domain per partner, or several** — open in
   [ADR-0012](../../../architecture/adr/ADR-0012-domains-and-context-resolution.md). The
   lookup table's shape depends on it.
5. **The partner's sign-up link.** ADR-0010 says MenuLabs is seeded "together with its
   sign-up link", and ADR-0012 makes that link the partner domain plus a sign-up path.
   Whether anything about it is stored in this story is undecided.
6. **Whether the API's role can write the domain lookup.** ADR-0012 says it is read-only
   on the request path; whether the database enforces that is undecided.
7. **Prisma version, and where the schema and migrations live** inside `code/backend/`.

### Explicitly out of scope
- Resolving the partner and restaurant from a request's address, and the API's response
  to an unknown host — ML-0004.
- Menus, staff accounts, sign-in, and any table beyond the three above.
- RDS, AWS and CI — migrations run locally only.
