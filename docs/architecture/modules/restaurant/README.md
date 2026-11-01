# Module: restaurant

**Code:** `code/backend/src/restaurant/` · **Since:** ML-0003

## Responsibility
The restaurants inside a partner. It reads them for whoever is in scope; who that is
comes from the `database` module's scope, never from a parameter.

## Tables
| Table | Class | Notes |
|-------|-------|-------|
| `restaurants` | the restaurant table — self-scoping | A partner sees all its restaurants; a restaurant sees only itself. `slug` — the restaurant's part of the address — is unique within its partner |

## What it provides
- `RestaurantRepository` (token `restaurantRepositoryToken`) — `listRestaurants()`: the
  restaurants the current scope may see; `findRestaurantIdBySlug(slug)`: the id of the
  one with that slug among them, or `null`. Both need a scope.

## Depends on
- `database` — `PrismaService`; the scope it reads.

## Rules
- Repositories do not filter by partner or restaurant themselves; the scoping extension
  and the table's policy do, so the rule cannot be forgotten in one query
  ([ADR-0010](../../adr/ADR-0010-partner-as-tenant.md),
  [`nest-dev.md`](../../../../.claude/agents/nest-dev.md), Multi-Tenancy Scoping).
- A restaurant belongs to its partner permanently (ADR-0010).
