# Module: database

**Code:** `code/backend/src/database/` · **Since:** ML-0003

## Responsibility
The API's connection to Postgres, and the application half of isolation: every query
on a scoped table is narrowed to the current partner and restaurant, and hands the same
scope to the database's Row-Level Security. It does not decide *which* partner a request
belongs to — that comes from the request's address (ML-0004).

## Tables
None — it owns no table. How each table is scoped is listed in `scoped-models.ts`, per
the classes in the [data model](../../data-model.md).

## What it provides
- `PrismaService` — `client`, the Prisma client every repository uses. It connects as
  `menulabs_app` and scopes every query.
- `ScopeContextService` — `runWithScope(scope, work)` sets the partner, and optionally the
  restaurant, for everything `work` calls; `currentScope()` reads it.
- `MissingScopeError` — thrown when a scoped table is queried with no scope.

## Depends on
- `ConfigModule` (global) — `DATABASE_URL`.

## Rules
- Every model is classified in `scoped-models.ts`; a new model does not compile until it
  is ([`nest-dev.md`](../../../../.claude/agents/nest-dev.md), Multi-Tenancy Scoping).
- No scope is an error, never an empty result — the database would return no rows, and
  silence would hide the bug.
- Each scoped query runs in a transaction that sets `app.current_partner_id` and
  `app.current_restaurant_id` with `SET LOCAL`, so the setting never outlives it
  ([ADR-0008](../../adr/ADR-0008-postgres-rls-tenant-backstop.md)).
- The filter covers top-level operations only. Nested relation reads and writes, and a
  caller's `$transaction`, are not used in application code — see the limits in
  [`nest-dev.md`](../../../../.claude/agents/nest-dev.md), Multi-Tenancy Scoping.
- An update may not change `partnerId`, `partner`, `restaurantId` or `restaurant`.
- `domains` is the only unscoped table — read before any partner is known
  ([ADR-0012](../../adr/ADR-0012-domains-and-context-resolution.md)).
