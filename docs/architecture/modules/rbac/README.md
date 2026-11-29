# Module: rbac

**Code:** `code/backend/src/rbac/` · **Since:** ML-0011

## Responsibility

Who holds which role where, and the permissions and policies that come of it
([ADR-0018](../../adr/ADR-0018-companies-and-role-assignments.md),
[ADR-0022](../../adr/ADR-0022-permissions-gates-and-policies.md)). Other modules ask it;
none reads its tables. It does not sign anyone in, and does not run the gate — both are
`auth`'s, which puts a restaurant's company and a person's roles together
([ADR-0027](../../adr/ADR-0027-management-and-plain-modules.md)).

## Tables

| Table              | Class                                                        | Notes                                                                                                                                                                                             |
| ------------------ | ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `roles`            | platform-level                                               | Global roles, found by their unique `name`, each with the audience whose identities may hold it: owner, admin, cook, accountant `staff`; `guest` `public`, held by every guest without a row (ML-0026). Rows come with the migrations; the API's role may only read |
| `role_assignments` | role assignments — partner-owned, narrowed by the restaurant | An empty restaurant means the whole company. At a restaurant's address only company-level rows and that restaurant's are seen; the company is the application's check. An exact repeat is refused. Only a `staff` identity with a `staff` role: composite keys carry both audiences, a CHECK keeps them `staff` (ML-0026) |
| `permissions`      | platform-level                                               | Global permissions, found by their unique `name`; one per role for now (ADR-0022). Rows come with the migrations; the API's role may only read                                                    |
| `role_permissions` | platform-level                                               | Which role holds which permission; unique (`role_id`, `permission_id`). Rows come with the migrations; the API's role may only read                                                               |

## What it provides

- `RbacService` — `assignCompanyOwner(identityId, companyId)`: a company-level `owner`
  assignment under the partner in scope
  ([SPEC-0001](../../../specs/SPEC-0001-restaurant-sign-up-and-staff-sign-in.md), FR5);
  `findPersonHere(identityId, companyId)`: the person with the permissions their role
  assignments in that company hand them at the restaurant in scope — the caller gives the
  restaurant's company; none when they hold no role there, and never a role's name
  (ADR-0022); `findCompanyOfCompanyLevelAssignment(identityId)`: the company a person
  signs in to on the partner's domain, or none.
- **The policies** (`policies.ts`) — `basePolicy`: anyone who works here;
  `editMenuPolicy`: the Owner and the Admin; `readFullMenuPolicy`: those and the Cook
  (SPEC-0002, FR28) — and the permission names (`permissions.ts`).
- `routePolicy({ controller, method, policy })` and the token `routePoliciesToken`, which
  the application's list of route policies (`src/app/route-policies.ts`) is written with
  ([`nest-dev.md`](../../../../.claude/agents/nest-dev.md), Permission / Role System).
- `actionNameOf(controller, method)` and `@CurrentAction()` — an action's name, as the
  gate names it, for the history of an edit (nest-dev.md, An edit's history).

## Depends on

- `database` — `PrismaService`; the scope it reads.

## Rules

- A plain module: it imports only `database` (ADR-0027).

- Every permission and policy belongs here, and so do `permissions` and `role_permissions`
  ([`nest-dev.md`](../../../../.claude/agents/nest-dev.md), Permission / Role System).
- A role assignment's restaurant is never taken from the scope; the code passes it, or
  leaves it empty for the whole company (`nest-dev.md`, Multi-Tenancy Scoping).
- `owner` is held only at company level, and `assignCompanyOwner` is the only way to
  create it — the database cannot hold the rule without a trigger (`nest-dev.md`,
  Permission / Role System).
