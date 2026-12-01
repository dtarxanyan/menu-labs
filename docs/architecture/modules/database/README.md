# Module: database

**Code:** `code/backend/src/database/` · **Since:** ML-0003

## Responsibility

The API's connection to Postgres, and the application half of isolation: every query
on a scoped table is narrowed to the current partner and restaurant, and hands the same
scope to the database's Row-Level Security. It does not decide _which_ partner a request
belongs to — that comes from the request's address (ML-0004).

## Tables

None — it owns no table. How each table is scoped is listed in `scoped-models.ts`, per
the classes in the [data model](../../data-model.md).

## What it provides

- `PrismaService` — `client`, the Prisma client every repository uses. It connects as
  `menulabs_app`, scopes every query, and hides soft-deleted rows of the models listed
  for it — a `delete` marks them instead ([`nest-dev.md`](../../../../.claude/agents/nest-dev.md),
  Migrations — soft deletes). Inside a unit of work, `client` is that transaction's
  client. `executeScopedRaw(statementFor)` — the only way a repository runs raw SQL: it
  hands the scope to Postgres in the same transaction, else the tables' policies show
  the statement no row (nest-dev.md, Data Access — raw SQL; ML-0016).
- `TransactionService` — `run(work)`, a unit of work for services: everything `work`
  writes is kept together, or nothing is (ML-0006).
- `ScopeContextService` — `runWithScope(scope, work)` sets the partner, and optionally the
  restaurant, for everything `work` calls; `currentScope()` reads it.
- `MissingScopeError` — thrown when a scoped table is queried with no scope.
- `isUniqueViolation(error, indexName)` — for a repository to turn a broken unique rule
  into its module's own error (ML-0006).
- `isForeignKeyViolation(error, constraintName)` — the same for a broken foreign key: a
  row pointed at that is gone, or a row removed while still pointed at (ML-0027).

## Depends on

- `ConfigModule` (global) — `DATABASE_URL`.

## Rules

- Every model is classified in `scoped-models.ts`; a new model does not compile until it
  is ([`nest-dev.md`](../../../../.claude/agents/nest-dev.md), Multi-Tenancy Scoping).
- No scope is an error, never an empty result — the database would return no rows, and
  silence would hide the bug.
- Each scoped query runs in a transaction that sets `app.current_partner_id` and
  `app.current_restaurant_id` with `SET LOCAL`, so the setting never outlives it
  ([ADR-0008](../../adr/ADR-0008-postgres-rls-tenant-backstop.md)). Inside a unit of
  work, that transaction is the unit of work's, and the settings are set again before
  each statement, so the scope may change between them.
- The filter covers top-level operations only. Nested relation reads and writes, and a
  caller's `$transaction`, are not used in application code — see the limits in
  [`nest-dev.md`](../../../../.claude/agents/nest-dev.md), Multi-Tenancy Scoping.
- Statements of one unit of work are awaited one after another. Run side by side under
  different scopes, one could set its scope between another's setting and its query.
- An update may not change `partnerId`, `partner`, `restaurantId` or `restaurant`.
- Platform-level tables are not scoped: `domains`, read before any partner is known
  ([ADR-0012](../../adr/ADR-0012-domains-and-context-resolution.md)); `identities` and
  `one_time_codes`, `sign_ins`, `tokens` and `failed_sign_ins`, the `auth` module's
  ([ADR-0017](../../adr/ADR-0017-single-sign-on-identity.md),
  [ADR-0019](../../adr/ADR-0019-partner-sso-sign-in.md));
  and `roles` ([ADR-0018](../../adr/ADR-0018-companies-and-role-assignments.md)).
- Role assignments have a class of their own: the partner's rows, narrowed to company-level
  ones and the restaurant's own when a restaurant is in scope; a create sets only the
  partner ([`nest-dev.md`](../../../../.claude/agents/nest-dev.md), Multi-Tenancy
  Scoping).
