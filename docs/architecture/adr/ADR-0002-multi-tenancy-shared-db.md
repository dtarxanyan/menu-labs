# ADR-0002: Multi-tenancy via a single shared database with `tenant_id`

- **Status:** accepted
- **Date:** 2026-07-02
- **Deciders:** <owner>

## Context
The platform is a multi-tenant SaaS where every restaurant is an isolated
[Tenant](../../product/glossary.md). The PRD makes tenant data isolation a
non-negotiable rule: no query or mutation may touch another tenant's data. We must
pick an isolation strategy before any data-touching code is written, because it is
expensive to change later and shapes the data model, migrations, and every query.
Launch is a single modest market (Armenia), so operational simplicity and cost
matter more than maximal physical isolation at this stage.

## Decision
Use a **single shared relational database (RDS)**. Every tenant-owned table carries
a `tenant_id` foreign key. Isolation is enforced by a **global query filter at the ORM
layer** — a Prisma Client Extension ([ADR-0007](ADR-0007-orm-prisma.md)) — that
automatically constrains every read and write to the authenticated
request's tenant — scoping is the default, not opt-in per query. The `tenant_id` is
resolved once per request from the authenticated principal and carried through the
request lifecycle. Only explicit, audited platform-admin operations may bypass the
scope.

## Consequences
- (+) Simplest and cheapest to operate at launch scale; one schema, one migration path.
- (+) Straightforward cross-tenant platform analytics and billing.
- (+) A single enforced global scope makes "tenant-scoped by default" the norm, reducing
  the chance a hand-written query leaks data.
- (−) Isolation depends on application-layer discipline; a missing scope is a data-leak
  risk. Mitigated by the global scope + mandatory tests on every tenant-owned model, and
  backstopped at the database by Postgres Row-Level Security
  ([ADR-0008](ADR-0008-postgres-rls-tenant-backstop.md)) so a forgotten filter still cannot
  leak across tenants.
- (−) No physical/at-rest separation between tenants; noisy-neighbor effects share one DB.
- (neutral) Can evolve to schema-per-tenant or DB-per-tenant later for large/regulated
  tenants without changing the application contract, since access already flows through
  the scope abstraction.

## Alternatives considered
- **Schema-per-tenant** — stronger isolation, but per-tenant migration overhead and
  connection management complexity not justified at launch scale.
- **Database-per-tenant** — strongest isolation, highest operational cost and
  provisioning complexity; overkill for the initial market.
