# ADR-0008: Postgres Row-Level Security as a partner-isolation backstop

- **Status:** accepted
- **Date:** 2026-07-02
- **Deciders:** <owner>

## Context

Partner isolation is the platform's #1 non-negotiable ([ADR-0002](ADR-0002-multi-tenancy-shared-db.md)).
The primary enforcement is an app-layer **Prisma Client Extension** that scopes every query
by `partner_id` ([ADR-0007](ADR-0007-orm-prisma.md)). But app-layer enforcement has gaps: raw
queries (`$queryRaw`) bypass the extension, and a future bug or a new code path could forget
to scope. A single missed filter is a cross-partner data leak. We want a layer that holds even
when the application is wrong.

## Decision

Enable **Postgres Row-Level Security (RLS)** on all partner-owned tables as a
**defense-in-depth backstop** beneath the app-layer filter.

- Each partner-owned table gets `ENABLE ROW LEVEL SECURITY` **and** `FORCE ROW LEVEL SECURITY`
  (so the table owner is subject to it too), with a policy restricting rows to
  `partner_id = current_setting('app.current_partner_id')`.
- **Restaurant-owned tables** ([ADR-0010](ADR-0010-partner-as-tenant.md)) get the same
  treatment with a policy testing **both** keys — `partner_id` and
  `restaurant_id = current_setting('app.current_restaurant_id')`. Every new table must be
  consciously classified as partner-owned or restaurant-owned; a table in the wrong class
  is a silent hole.
- **The restaurant table is self-scoping** — partner-owned, but narrowed to the single
  row when a restaurant is in context, so one restaurant's staff cannot read another's
  record. The exact policy is in [ADR-0010](ADR-0010-partner-as-tenant.md); it is the
  only table of its kind and is called out here so it is not written as a plain
  partner-owned policy by mistake.
- The application connects as a **non-superuser role without `BYPASSRLS`**.
- On each request, the context is set **per transaction** with
  `SET LOCAL app.current_partner_id = '<partner>'` and, where a restaurant is in context,
  `SET LOCAL app.current_restaurant_id = '<restaurant>'` (not per session), so it is safe
  under a transaction-mode connection pooler where sessions are reused across partners. The Prisma
  Client Extension wraps operations in a transaction that sets this GUC.
- RLS **policies live in hand-written SQL migrations** (`prisma migrate dev --create-only`,
  then edit), since `schema.prisma` does not model RLS.
- Cross-partner platform-admin operations use a **separate, audited role** (policy exception
  or `BYPASSRLS`), never the normal app role.

The app-layer Prisma extension stays the **primary** mechanism (ergonomic, sets `partner_id`
on writes, good errors); RLS is the **backstop** that makes a cross-partner row physically
unreadable/unwritable if the app layer is bypassed or buggy.

## Consequences

- (+) Cross-partner access is blocked at the database — covers the `$queryRaw` bypass and any
  future forgotten filter. True defense-in-depth.
- (+) Independent of ORM correctness; holds for ad-hoc SQL and console access via the app role.
- (−) **Connection pooling discipline required:** the partner GUC must be set with `SET LOCAL`
  inside each transaction; a per-session `SET` would leak across pooled partners. This shapes
  how Prisma issues queries (transaction-wrapped) and adds minor overhead.
- (−) A missing/blank `app.current_partner_id` makes partner-owned tables return **zero rows**,
  and a missing `app.current_restaurant_id` does the same for restaurant-owned ones —
  fail-closed, but a source of confusing bugs if the context isn't set. A partner-level
  request legitimately has no restaurant, so restaurant-owned tables are empty to it by
  design.
- (−) Policies are extra SQL to maintain in migrations and to test.
- (−) **RLS does not apply to logical replication / CDC reads** ([ADR-0005](ADR-0005-realtime-cdc-websocket.md)):
  the replication role sees all partners, so the fanout Lambda must (and does) scope events by
  `partner_id` **and** `restaurant_id` itself.

## Alternatives considered

- **App-layer filter only** (no RLS) — simpler, but one forgotten scope or raw query leaks
  data; rejected for a multi-tenant SaaS where isolation is non-negotiable.
- **RLS only** (drop the app-layer extension) — strong isolation but poor ergonomics: every
  read returns silently filtered results and writes need `partner_id` set by hand; rejected in
  favor of keeping the Prisma extension primary with RLS underneath.

## Open questions

- Exact place to set `SET LOCAL app.current_partner_id` in the NestJS request lifecycle
  (request-scoped provider / async-local-storage feeding the Prisma extension).
- Which connection pooler (RDS Proxy / PgBouncer) and its mode, since it constrains the
  session-vs-transaction GUC handling.
