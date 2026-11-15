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
| `permissions`      | platform-level                                               | Global permissions, found by their unique `name`; one per role for now (ADR-0022). Rows come with the migrations; the API's role may only read                                                    |
| `role_permissions` | platform-level                                               | Which role holds which permission; unique (`role_id`, `permission_id`). Rows come with the migrations; the API's role may only read                                                               |

## What it provides

- `GET /api/rbac/allowed-actions` (closed, `RbacController`) — the actions the person
  may perform at the restaurant of the address: `{ data: { actions: string[] } }`
  (ADR-0022; type `AllowedActionsData`). A frontend treats a 401 or a 403 as none.
- `RbacService` — `assignCompanyOwner(identityId, companyId)`: a company-level `owner`
  assignment under the partner in scope
  ([SPEC-0001](../../../specs/SPEC-0001-restaurant-sign-up-and-staff-sign-in.md), FR5);
  `findPersonHere(identityId)`: the person with the permissions their role assignments
  hand them in the company of the restaurant in scope — none when they hold no role
  there, and never a role's name (ADR-0022); `findAllowedActions(identityId)`: what the
  gate allows them there;
  `findCompanyOfCompanyLevelAssignment(identityId)`: the company a person signs in to on
  the partner's domain, or none.
- `PermissionGate` — `allows(actionName, person)`: runs the action's policy, no policy →
  no; `allowedActions(person)`: every action whose policy says yes (ADR-0022). The
  global guard in `auth` runs it on every closed route.
- **The config of route policies** — one entry per closed route, each naming its
  controller method and its policy; a route on no public list without one fails the
  route test ([`nest-dev.md`](../../../../.claude/agents/nest-dev.md), Permission / Role
  System).
- **The policies** (`policies.ts`) — `basePolicy`: anyone who works here;
  `editMenuPolicy`: the Owner and the Admin; `readFullMenuPolicy`: those and the Cook
  (SPEC-0002, FR28).
- `@CurrentAction()` — the name of the action a handler performs, as the gate names it,
  for the history of an edit (nest-dev.md, An edit's history).

## Depends on

- `database` — `PrismaService`; the scope it reads.
- `restaurant` — `RestaurantService`, for the company of the restaurant in scope.
- `auth` — `@SignedInStaff()`, for the allowed actions; `AuthController`, `menu`'s
  `MenuController` and `restaurant`'s `RestaurantController`, named in the config of
  route policies. Only `rbac.module.ts` reaches a controller, so no cycle of
  imports forms.

## Rules

- Every permission check belongs here, and so do `permissions` and `role_permissions`
  ([`nest-dev.md`](../../../../.claude/agents/nest-dev.md), Permission / Role System).
- A role assignment's restaurant is never taken from the scope; the code passes it, or
  leaves it empty for the whole company (`nest-dev.md`, Multi-Tenancy Scoping).
- `owner` is held only at company level, and `assignCompanyOwner` is the only way to
  create it — the database cannot hold the rule without a trigger (`nest-dev.md`,
  Permission / Role System).
