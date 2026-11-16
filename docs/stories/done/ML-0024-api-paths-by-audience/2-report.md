---
story: ML-0024
started: 2026-11-15
last_updated: 2026-11-15
---

# Report: ML-0024 The endpoints built so far, under their audience's path

<!-- Who writes what:
     Frontmatter, Workflow phase, the Plan steps rows, and the "Blocked on:" line
       → the `flow` skill, and nobody else
     Plan steps ticks and Step notes → `implement`
     Deviations → whichever skill deviated
     Open issues → whichever skill found the issue -->

## Workflow phase

| Phase | Status |
|-------|--------|
| Implement | ✅ |
| Review | ✅ |
| Test | ✅ |
| Document | ✅ |

_⏳ = current phase · ✅ = complete · — = not started · 🚫 = blocked (see Open issues)_

## Plan steps

| Step | Title | Implemented | Verified |
|------|-------|:-----------:|:-------:|
| 1 | Controllers by audience, on their paths | ✅ | ✅ |
| 2 | The prefix rule in the route test | ✅ | ✅ |
| 3 | The SDK by audience | ✅ | ✅ |
| 4 | Docs | ✅ | ✅ |

_Implemented = Claude completed code generation for this step._
_Verified = developer reviewed, ran checks, and confirmed the step is done._

## Step notes

### Step 1 — Controllers by audience, on their paths
Notes: `src/menu-management/public/public-menu.controller.ts` — `PublicMenuController`,
`public/menus`, `list` (the service's `listForGuests`), with `public/dto/`;
`src/menu-management/staff/staff-menu.controller.ts` — `StaffMenuController`,
`staff/menus`, `list` (was `listForStaff` at `menus/staff`), `listDeleted` and the rest
with the same tails; `staff/staff-restaurant.controller.ts` — `StaffRestaurantController`,
`staff/restaurant`; the other DTOs in `staff/dto/`. The old controllers and `dto/` gone;
`MenuManagementModule` lists the three. The public list and the route policies name the
new controllers and methods. Tests: the menus' HTTP tests on the new paths, in
`tests/integration/menu-management/public/public-menus.spec.ts` (the guest's part of the
old `menu-home.spec.ts`) and `…/staff/` (`staff-menu-home`, `staff-menu-texts`,
`staff-menu-order-and-publishing`) — same answers and refusals (AC3); the allowed actions
list `staffMenu.*` and `staffRestaurant.*` (AC3); the route tests and the `auth`,
`pages/links`, `rbac/allowed-actions` tests untouched and green (AC1). Typecheck, lint,
unit (266) and integration (330, 47 files) green.

### Step 2 — The prefix rule in the route test
Notes: `findRoutesBreakingPrefixes(app)` in `tests/support/routes.ts`, beside
`findRoutesWithoutPolicy`: a route under no audience's prefix (`public`, `staff`,
`client`, `partner`) that is not of a shared controller (`AuthController`,
`PagesController`, `RbacController`); a `public/` route off the public list; a `staff/`,
`client/` or `partner/` route on it, or with no policy. Shared routes may be open — the
public list says which. `tests/integration/app/route-prefixes.spec.ts`: the application
as it is gives none; with three test-only controllers — `staff/prefix-check` put on the
public list, `public/prefix-check` left off it, `prefix-check` under no prefix — it names
exactly those three (AC2). Typecheck, lint and integration green.

### Step 3 — The SDK by audience
Notes: `shared/src/api/public/menus-api.ts` — `publicMenusApi`: `list` (`GET
/public/menus`); `shared/src/api/staff/menus-api.ts` — `staffMenusApi`: `list`,
`listDeleted`, `getTexts`, `create`, `saveTexts`, `removeTexts`, `move`, `publish`,
`unpublish`, `delete`, `restore` on `/staff/menus/…`; `shared/src/api/staff/restaurant-api.ts`
— `staffRestaurantApi`: `publish`, `unpublish`. `createApiClient` gives `auth`, `pages`,
`rbac`, `public: { menus }`, `staff: { menus, restaurant }`; `menus/menus-api.ts` and
`restaurant/restaurant-api.ts` removed, the types stay in `menus/menus-types.ts`. The fake
clients of `admin` and `partners` follow. Tests: `tests/unit/api/public/menus-api.spec.ts`
(new), `staff/menus-api.spec.ts` and `staff/restaurant-api.spec.ts` (moved, new paths),
`client.spec.ts` — the groups by audience and no `menus` or `restaurant` group (AC4), the
`Accept-Language`, `PUT` and `DELETE` tests on the new groups. Typecheck and lint green in
shared, partners, admin, backend; unit: shared 37, admin 40, partners 81. The first runs
of the frontends' tests stalled while the machine slept ("Timeout waiting for worker");
run again, all green.

### Step 4 — Docs
Notes: `api-contracts.md` — the rule as built (ML-0024, held by the route test), every
menu and restaurant row on its new path; the `menu-management` module doc — its
endpoints by audience folder; notes in ADR-0021 (SDK groups by audience) and ADR-0022
(`publicMenu.list`, `staffMenu.*`, `staffRestaurant.*`); `nest-dev.md` — the routes moved
in ML-0024; the `@CurrentAction()` comment's example. A search finds no `/api/menus` or
`/api/restaurant/` in the current docs and code but ADR history and the archived
stories; the comments of the staff DTOs and of `menus-types.ts` name the new paths.

## Deviations
- **Step 1 — a history row's action name follows the new controller** (`staffMenu.create`,
  `staffRestaurant.unpublish`), as the allowed actions do: it is the action's name
  (ADR-0022), taken from the controller. AC3's "every history row the same" holds for
  what the rows record; the menus' tests expect the new names. Rows written before keep
  the old names.
- **Step 1 — `menu-home.spec.ts` split in two**, the guest's part to `public/`, the
  staff's to `staff/`, each with the setup it needs. <!-- deviations from the plan, story, or (if any) parent spec -->
- **Review — one finding, fixed (docs only):** ADR-0028 named the shared routes the test
  allows open, while the test lets the public list decide which; a dated note in
  ADR-0028 says so. No code changed.
- **Test — manual pass run by Claude on the local API, built from this story:**
  `GET /api/public/menus` answers the guest's home page with no sign-in, the old
  `/api/menus` is 404; `GET /api/staff/menus` is 401 with no sign-in, 200 for the Demo
  Owner, `…/deleted` 200, the old `/api/menus/staff` 404; the allowed actions list
  `staffMenu.*` and `staffRestaurant.*`; `POST /api/staff/restaurant/publish` 204;
  `/api/pages/links` where it was. No code changed.
- **Document — no gaps**: no current doc or code names the old menu and restaurant paths
  or SDK groups. The story is archived, and roadmap item 11 moves to Done with it.

## Open issues
_None yet._
<!-- If a phase is blocked, it is marked 🚫 above and a "Blocked on: <what>" line sits
     here, so a later session resumes waiting on the human instead of re-attempting
     the work. -->
