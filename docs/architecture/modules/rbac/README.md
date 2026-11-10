# Module: rbac

**Code:** `code/backend/src/rbac/` · **Since:** ML-0011

## Responsibility

Who holds which role where, and every check of what they may do
([ADR-0018](../../adr/ADR-0018-companies-and-role-assignments.md)). Other modules ask it;
none reads its tables. It does not sign anyone in — that is the `auth` module.

## Tables

| Table              | Class                                                        | Notes                                                                                                                                                                                             |
| ------------------ | ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `roles`            | platform-level                                               | Global roles, found by their unique `name`. Rows come with the migrations; the API's role may only read                                                                                           |
| `role_assignments` | role assignments — partner-owned, narrowed by the restaurant | An empty restaurant means the whole company. At a restaurant's address only company-level rows and that restaurant's are seen; the company is the application's check. An exact repeat is refused |

## What it provides

- `RbacService` — `assignCompanyOwner(identityId, companyId)`: a company-level `owner`
  assignment under the partner in scope
  ([SPEC-0001](../../../specs/SPEC-0001-restaurant-sign-up-and-staff-sign-in.md), FR5);
  `hasAccessHere(identityId)`: whether the person holds a role in the company of the
  restaurant in scope — yes or no, never a role's name (ML-0007);
  `findCompanyOfCompanyLevelAssignment(identityId)`: the company a person signs in to on
  the partner's domain, or none.

## Depends on

- `database` — `PrismaService`; the scope it reads.
- `restaurant` — `RestaurantService`, for the company of the restaurant in scope.

## Rules

- Every permission check belongs here, and `role_permissions` will too
  ([`nest-dev.md`](../../../../.claude/agents/nest-dev.md), Permission / Role System).
- A role assignment's restaurant is never taken from the scope; the code passes it, or
  leaves it empty for the whole company (`nest-dev.md`, Multi-Tenancy Scoping).
- `owner` is held only at company level, and `assignCompanyOwner` is the only way to
  create it — the database cannot hold the rule without a trigger (`nest-dev.md`,
  Permission / Role System).
