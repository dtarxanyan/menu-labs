# ADR-0008: Postgres Row-Level Security as a tenant-isolation backstop

- **Status:** accepted
- **Date:** 2026-07-02
- **Deciders:** <owner>

## Context
Tenant isolation is the platform's #1 non-negotiable ([ADR-0002](ADR-0002-multi-tenancy-shared-db.md)).
The primary enforcement is an app-layer **Prisma Client Extension** that scopes every query
by `tenant_id` ([ADR-0007](ADR-0007-orm-prisma.md)). But app-layer enforcement has gaps: raw
queries (`$queryRaw`) bypass the extension, and a future bug or a new code path could forget
to scope. A single missed filter is a cross-tenant data leak. We want a layer that holds even
when the application is wrong.

## Decision
Enable **Postgres Row-Level Security (RLS)** on all tenant-owned tables as a
**defense-in-depth backstop** beneath the app-layer filter.

- Each tenant-owned table gets `ENABLE ROW LEVEL SECURITY` **and** `FORCE ROW LEVEL SECURITY`
  (so the table owner is subject to it too), with a policy restricting rows to
  `tenant_id = current_setting('app.current_tenant_id')`.
- The application connects as a **non-superuser role without `BYPASSRLS`**.
- On each request, the tenant context is set **per transaction** with
  `SET LOCAL app.current_tenant_id = '<tenant>'` (not per session), so it is safe under a
  transaction-mode connection pooler where sessions are reused across tenants. The Prisma
  Client Extension wraps operations in a transaction that sets this GUC.
- RLS **policies live in hand-written SQL migrations** (`prisma migrate dev --create-only`,
  then edit), since `schema.prisma` does not model RLS.
- Cross-tenant platform-admin operations use a **separate, audited role** (policy exception
  or `BYPASSRLS`), never the normal app role.

The app-layer Prisma extension stays the **primary** mechanism (ergonomic, sets `tenant_id`
on writes, good errors); RLS is the **backstop** that makes a cross-tenant row physically
unreadable/unwritable if the app layer is bypassed or buggy.

## Consequences
- (+) Cross-tenant access is blocked at the database — covers the `$queryRaw` bypass and any
  future forgotten filter. True defense-in-depth.
- (+) Independent of ORM correctness; holds for ad-hoc SQL and console access via the app role.
- (−) **Connection pooling discipline required:** the tenant GUC must be set with `SET LOCAL`
  inside each transaction; a per-session `SET` would leak across pooled tenants. This shapes
  how Prisma issues queries (transaction-wrapped) and adds minor overhead.
- (−) A missing/blank `app.current_tenant_id` makes tenant-owned tables return **zero rows** —
  fail-closed, but a source of confusing bugs if the context isn't set; must be set on every
  request path.
- (−) Policies are extra SQL to maintain in migrations and to test.
- (−) **RLS does not apply to logical replication / CDC reads** ([ADR-0005](ADR-0005-realtime-cdc-websocket.md)):
  the replication role sees all tenants, so the fanout Lambda must (and does) scope events by
  `tenant_id` itself.

## Alternatives considered
- **App-layer filter only** (no RLS) — simpler, but one forgotten scope or raw query leaks
  data; rejected for a multi-tenant SaaS where isolation is non-negotiable.
- **RLS only** (drop the app-layer extension) — strong isolation but poor ergonomics: every
  read returns silently filtered results and writes need `tenant_id` set by hand; rejected in
  favor of keeping the Prisma extension primary with RLS underneath.

## Open questions
- Exact place to set `SET LOCAL app.current_tenant_id` in the NestJS request lifecycle
  (request-scoped provider / async-local-storage feeding the Prisma extension).
- Which connection pooler (RDS Proxy / PgBouncer) and its mode, since it constrains the
  session-vs-transaction GUC handling.
