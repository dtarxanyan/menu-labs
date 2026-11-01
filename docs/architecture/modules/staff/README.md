# Module: staff

**Code:** `code/backend/src/staff/` · **Since:** ML-0006

## Responsibility
The accounts restaurant staff hold at their restaurant, each linked to an identity. It
does not sign anyone in or check passwords — that is the `auth` module, which owns the
identities.

## Tables
| Table | Class | Notes |
|-------|-------|-------|
| `restaurant_staff` | restaurant-owned | Seen and written only with both its partner and its restaurant in scope. At most one account per identity within a partner ([data model](../../data-model.md), Accounts) |

## What it provides
- `StaffService` — `createOwner(identityId)`: makes the identity the Owner of the
  restaurant in scope. Needs a restaurant in scope.

## Depends on
- `database` — `PrismaService`; the scope it reads.

## Rules
- The partner and the restaurant of a new account come from the scope, never from a
  parameter ([ADR-0010](../../adr/ADR-0010-partner-as-tenant.md),
  [`nest-dev.md`](../../../../.claude/agents/nest-dev.md), Multi-Tenancy Scoping).
- Roles are the `restaurant_staff_role` enum: `owner`, `admin`, `cook`, `accountant`.
  Only the Owner is created for now; permissions per role come later
  ([SPEC-0001](../../../specs/SPEC-0001-restaurant-sign-up-and-staff-sign-in.md), §4).
