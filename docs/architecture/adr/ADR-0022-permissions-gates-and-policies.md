# ADR-0022: Permissions through gates and policies, one policy per closed route, and the allowed actions sent to the frontends

- **Status:** accepted
- **Date:** 2026-11-11
- **Deciders:** <owner>

> **Note, 2026-11-14 (ML-0014).** Two open questions are answered in
> [`nest-dev.md`](../../../.claude/agents/nest-dev.md) (Permission / Role System): the
> config and the policies live in `rbac`; today's closed routes share `basePolicy`. How a
> frontend asks about one record stays open.

> **Note, 2026-11-15 ([ADR-0027](ADR-0027-management-and-plain-modules.md), ML-0023).**
> The config of route policies moved from `rbac` to the application's level,
> `src/app/route-policies.ts`, beside the public list; the gate (`PermissionGate`) and
> `GET /api/rbac/allowed-actions` moved to `auth`, which gives `rbac` the restaurant's
> company. Paths, action names and policies are unchanged; the rest stands.

> **Note, 2026-11-15 ([ADR-0028](ADR-0028-api-paths-by-audience.md), ML-0024).** With a
> controller per audience, the menus' action names are `publicMenu.list` (public),
> `staffMenu.*` and `staffRestaurant.*` (were `menu.*` and `restaurant.*`); the rule
> `<controller>.<method>` stands.

## Context

Until now the API asks one question of a signed-in person at a restaurant: do they hold
any role in its company ([ADR-0018](ADR-0018-companies-and-role-assignments.md);
`RbacService.hasAccessHere`). That was enough while the only closed routes were the
session and sign-out.

Menu editing (roadmap item 4) is the first thing only some people may do: a guest sees
the menu, a person allowed to edit it edits it, on the same page
([ADR-0023](ADR-0023-menu-editing-on-the-guest-page.md)). So the API needs real
permission checks, and a page needs to know which of its tools to show. Guests may sign
in later too, so being signed in cannot mean being allowed to edit.

[`nest-dev.md`](../../../.claude/agents/nest-dev.md) (Permission / Role System) already
says checks are by permission, never by role, that a role only hands out a set of
permissions, and that every check lives in the `rbac` module — and left
`role_permissions` for later. This decides how.

## Decision

**Permissions are a table, handed to roles through another.** `permissions` and
`role_permissions` are platform-level and global, like `roles`: no partner, no policy,
read-only to the API, their rows created by the migrations. For now each role has one
permission, named for it:

| Role | Permission |
|---|---|
| `owner` | `has_full_owner_access` |
| `admin` | `has_full_admin_access` |
| `cook` | `has_full_cook_access` |
| `accountant` | `has_full_accountant_access` |

Finer permissions are added later, by a migration, and the policies change with them.
Code still never names a role outside `rbac`.

**Every route has an action name, taken from Nest.** The name is the controller's class
name without `Controller`, starting lower case, a dot, and the method's name:
`MenuController.updateDish` → `menu.updateDish`. It is never written by hand.

**A config maps each closed route to its policy.** An entry names the controller method
and its policy, and is built with a typed helper, as the list of public endpoints is
([`nest-dev.md`](../../../.claude/agents/nest-dev.md), Permission / Role System): a
renamed method fails to compile, a changed path needs no change.

**A policy** receives the person — who they are and their permissions here — and, when
the check needs it, the records the action touches, and answers yes or no. It checks a
permission, and ownership of a record when the scoping does not already guarantee it.
Records a restaurant owns are already limited to it by `partner_id` and `restaurant_id`
([ADR-0010](ADR-0010-partner-as-tenant.md)), so most policies need no record.

**A gate** receives an action, the person and its parameters, finds the policy in the
config and runs it.

- **The global guard** runs the gate for every closed route, without a record, after it
  has checked the sign-in. A no → **403**.
- **A service that needs the record** for its check runs the gate again after loading
  it.

**Public routes stay on their own list**, in the `auth` module
([ADR-0017](ADR-0017-single-sign-on-identity.md)), and do not go through gates.

**A test walks every route.** Every route not on the public list must have a policy in
the config, or the test fails — as the closed-by-default test does today.

**The frontends get the allowed actions.** `GET /api/rbac/allowed-actions` is closed. It
answers with the names of the actions whose policies say yes for this person in the
request's context — the restaurant of the address. A frontend shows or hides what
depends on them. For a 401 or a 403 it takes the list as empty: a guest, or a person
with no role here, simply sees the page without staff tools.

## Consequences

**Positive**

- One place answers "may this person do this": the policy of the route. The guard, a
  service and the list for the frontend all ask it through the gate, so they cannot
  disagree.
- A new closed route without a policy fails a test, not a review.
- Action names come from the code, so a renamed method renames its action everywhere at
  once.
- Guests signing in later get their own permissions through the same path, and still see
  no staff tools.

**Negative**

- Every closed route needs a config entry and a policy, even a trivial one.
- With one permission per role, a policy for an action several roles may do lists
  several permissions. That goes away as permissions get finer, and the policies change
  then.
- Action names on the frontend are plain strings: a renamed method is not a compile
  error there.
- A page that needs the allowed actions makes one more request.

**Neutral**

- Amends [ADR-0018](ADR-0018-companies-and-role-assignments.md): `role_permissions` is
  added now, with `permissions`. Role assignments are unchanged.
- `hasAccessHere` gives way to the policies.

## Open questions

- **How a frontend asks about one record** — the allowed actions for a given record, not
  only for the context. Decided at the first case that needs it, such as a guest's own
  order.
- **The policies of the routes closed today** — `GET /api/auth/session`,
  `POST /api/auth/sign-out` — and of `GET /api/rbac/allowed-actions` itself. Decided when
  the gates are built — answered, see the note above.
- **Where the config and the policies live** — one file in `rbac`, or each module's
  next to its controller. Decided when the gates are built, in `nest-dev.md` — answered,
  see the note above.

## Alternatives considered

**Check the role in each handler** (`if role is owner`). Rejected: `nest-dev.md` already
rules out role names outside `rbac`, and every role change would touch handlers.

**A decorator on each route naming its permission** (`@RequirePermission(...)`).
Rejected: what each route needs would be spread over every controller instead of one
config, and a policy that needs a record would still need a second mechanism.

**Fine permissions from the start** (`menu.edit`, `orders.view`, …). Rejected for now:
the developer chose one permission per role to start simple; the table lets finer ones
come later without a new design.

**Hand-written action names, shared as a type** in `@menu-labs/shared/api`. Rejected:
names taken from Nest cannot drift from the routes, and need no list kept by hand.
