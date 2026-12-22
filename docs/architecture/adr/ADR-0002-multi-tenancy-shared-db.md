# ADR-0002: Multi-tenancy via a single shared database with `partner_id`

- **Status:** accepted
- **Date:** 2026-07-02
- **Deciders:** <owner>

> **Amended by [ADR-0010](ADR-0010-partner-as-tenant.md).** The decision below stands —
> shared database, one scope column everywhere, global ORM scope. What that column
> _identifies_ has changed: when this was written it was the restaurant; it is now the
> **Partner**, with Restaurant as a second scope level inside it. The text below uses the
> current vocabulary; the original wording named the restaurant.

> **Proposed amendment: [ADR-0036](ADR-0036-database-on-neon-free-plan.md)** (proposed).
> One shared Postgres database, as below, but on Neon's free plan instead of RDS, until
> the first partners. Until it is accepted, this text stands.

## Context

The platform is a multi-tenant SaaS where every [Partner](../../product/glossary.md) is
an isolated account. The PRD makes partner data isolation a
non-negotiable rule: no query or mutation may touch another partner's data. We must
pick an isolation strategy before any data-touching code is written, because it is
expensive to change later and shapes the data model, migrations, and every query.
Launch is a single modest market (Armenia), so operational simplicity and cost
matter more than maximal physical isolation at this stage.

## Decision

Use a **single shared relational database (RDS)**. Every partner-owned table carries
a `partner_id` foreign key. Isolation is enforced by a **global query filter at the ORM
layer** — a Prisma Client Extension ([ADR-0007](ADR-0007-orm-prisma.md)) — that
automatically constrains every read and write to the authenticated
request's partner — scoping is the default, not opt-in per query. The `partner_id` is
resolved once per request from the authenticated principal and carried through the
request lifecycle. Only explicit, audited platform-admin operations may bypass the
scope.

## Consequences

- (+) Simplest and cheapest to operate at launch scale; one schema, one migration path.
- (+) Straightforward cross-partner platform analytics and billing.
- (+) A single enforced global scope makes "partner-scoped by default" the norm, reducing
  the chance a hand-written query leaks data.
- (−) Isolation depends on application-layer discipline; a missing scope is a data-leak
  risk. Mitigated by the global scope + mandatory tests on every partner-owned model, and
  backstopped at the database by Postgres Row-Level Security
  ([ADR-0008](ADR-0008-postgres-rls-tenant-backstop.md)) so a forgotten filter still cannot
  leak across partners.
- (−) No physical/at-rest separation between partners; noisy-neighbor effects share one DB.
- (neutral) Can evolve to schema-per-partner or DB-per-partner later for large/regulated
  partners without changing the application contract, since access already flows through
  the scope abstraction.

## Alternatives considered

- **Schema-per-partner** — stronger isolation, but per-partner migration overhead and
  connection management complexity not justified at launch scale.
- **Database-per-partner** — strongest isolation, highest operational cost and
  provisioning complexity; overkill for the initial market.
