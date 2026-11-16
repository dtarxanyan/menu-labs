# ADR-0028: Every endpoint's path names who calls it — `public`, `staff`, later `client` and `partner` — with a few shared endpoints left without one

- **Status:** accepted
- **Date:** 2026-11-15
- **Deciders:** <owner>

> **Note, 2026-11-16 (reviewing ML-0024).** The route test lets the shared controllers
> (`auth`, `pages`, `rbac`) keep open whichever of their routes the public list names;
> the open shared routes listed under Decision are today's, not a fixed list — a later
> one, such as a password reset, needs only its entry on the public list.

## Context

The API's paths are `/api/<resource>/…`. ML-0015 showed where that leads: one resource
serves two audiences — a guest reads the menus with no sign-in, staff read and edit them —
and the paths have to tell them apart word by word (`/api/menus` and `/api/menus/staff`),
while a guest's route and a staff route sit side by side in one controller. The roadmap
brings many more such pairs: orders placed by guests and worked by the kitchen, a
registered guest's cabinet, a partner's cabinet, AI on both sides.

The developer asked for every endpoint under the prefix of who calls it (roadmap item 11,
2026-11-15), built before categories and dishes (ML-0016) add their own routes
(`/architecture` 2026-11-15).

## Decision

**The path names the audience.** Under the global `/api`:

| Prefix           | Who calls it                      | Today                                             |
| ---------------- | --------------------------------- | ------------------------------------------------- |
| `/api/public/…`  | anyone, with no sign-in — a guest | the guest's menus                                 |
| `/api/staff/…`   | a restaurant's signed-in staff    | every other menu route; publishing the restaurant |
| `/api/client/…`  | a registered guest, their cabinet | none yet                                          |
| `/api/partner/…` | a partner's staff, their cabinet  | none yet                                          |

A new audience gets a prefix of its own — such as `/api/device/…` for kitchen displays
and printers, if they come with keys of their own.

**A few shared endpoints keep `/api/<resource>/…`** — what every audience needs around
signing in: `/api/auth/…`, `/api/pages/links`, `/api/rbac/allowed-actions`. No
`common` prefix: it would hold only these, and grow into a place for whatever was not
sorted.

**The prefix grants nothing.** Access is still the guard's and the route's policy
([ADR-0017](ADR-0017-single-sign-on-identity.md),
[ADR-0022](ADR-0022-permissions-gates-and-policies.md)). The route test also checks the
prefixes: every route is under an audience's prefix or among the shared ones; every
route under `public/` is on the public list; none under `staff/`, `client/` or
`partner/` is, and each has a policy; outside `public/`, only sign-up, sign-in, the SSO
endpoint, the code exchange and `pages/links` are open.

**One controller per resource and audience**, the prefix set once on the class:
`PublicMenuController` (`public/menus`), `StaffMenuController` (`staff/menus`),
`StaffRestaurantController` (`staff/restaurant`), over the area's one service. Action
names keep ADR-0022's rule, `<controller>.<method>` — `staffMenu.create`. In a management
module ([ADR-0027](ADR-0027-management-and-plain-modules.md)) the controllers sit in a
folder per audience, each with its own `dto/`:

```
src/menu-management/
  menu-management.module.ts, menu-management.service.ts
  public/  public-menu.controller.ts, dto/
  staff/   staff-menu.controller.ts, staff-restaurant.controller.ts, dto/
```

The DTO classes stay in the backend; `@menu-labs/shared` keeps only the request and
answer types they implement ([ADR-0021](ADR-0021-frontend-api-sdk.md)).

**The SDK follows the paths**: `api.public.menus.…`, `api.staff.menus.…`,
`api.staff.restaurant.…`; the shared groups `api.auth`, `api.pages`, `api.rbac` stay. A
group's file is `shared/src/api/<audience>/<resource>-api.ts`; the types stay by
resource (`shared/src/api/menus/menus-types.ts`), since both audiences use them.

**The routes built so far move** in their own story before ML-0016: the menus' and the
restaurant's (ML-0015, ML-0022), their SDK, their tests.

## Consequences

**Positive**

- What is open is visible in the path, and a test holds it so: a guest route cannot end
  up closed by mistake, nor a staff route open.
- The busiest traffic — every QR scan — sits under one prefix that a CDN, a rate limit or
  a firewall rule can name in one line; logs and metrics split by audience for free.
- A resource used by two audiences gets two thin controllers over one reading, as
  SPEC-0002 FR20 asks.
- A frontend's call says whom it is for — `api.staff.menus.create` — which matters on the
  guest's page, where edit mode makes staff calls beside the guest's.

**Negative**

- A story of moves before ML-0016: the menus' and restaurant's paths, SDK, tests and docs.
- Action names of the moved routes change (`menu.create` → `staffMenu.create`); no
  frontend checks them yet.
- More controller classes: one per resource and audience.

**Neutral**

- `/api/<resource>` stays for the few shared endpoints; they do not move.
- A collision inside one prefix is still possible and is settled per route (ML-0016 reads
  one menu with `?slug=` on the list's path).

## Alternatives considered

- **Keep `/api/<resource>` and tell audiences apart word by word** (`/api/menus/staff`).
  What ML-0015 did; every new pair needs its own word, and a guest's and a staff route
  share a controller. Rejected.
- **A `common` prefix for the shared endpoints.** It would hold only sign-in and its
  neighbours, gains no cache or rule, and invites everything unsorted. Rejected.
- **One controller per resource with the prefix on each method.** Action names stay, but
  one class serves two audiences and a prefix is easy to forget. Rejected.
- **A module per audience** (`src/public/`, `src/staff/`). Breaks ADR-0027: an area's
  routes live in its management module. Rejected.
- **SDK groups by resource** (`api.menus.create`). Fewer changes, but a call no longer
  says whom it is for. Rejected.
