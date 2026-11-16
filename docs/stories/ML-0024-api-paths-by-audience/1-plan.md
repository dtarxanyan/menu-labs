# Plan: ML-0024 The endpoints built so far, under their audience's path

## Acceptance criteria

- [x] AC1 — GIVEN the API, WHEN its routes are listed, THEN the guest's menus are at `/api/public/menus`, every other menu route under `/api/staff/menus`, publishing the restaurant under `/api/staff/restaurant`, and `/api/auth/…`, `/api/pages/links` and `/api/rbac/allowed-actions` are where they were
- [x] AC2 — GIVEN the route test, WHEN it runs, THEN it fails naming a route under `staff/` put on the public list, or one under `public/` left off it, and passes on the application as it is
- [x] AC3 — GIVEN the menus' and the restaurant's tests on the new paths, WHEN they run, THEN every answer, history row and refusal is the same as before, and the allowed actions name the moved routes by their new controllers (`staffMenu.create`)
- [x] AC4 — GIVEN the SDK, WHEN `api.public.menus` and `api.staff.menus` / `api.staff.restaurant` are called, THEN each calls its new path and method, and `api.menus` and `api.restaurant` no longer exist

## Needs your OK (not asked before)

1. **Method and action names.** With the audience in the controller, the words "for
   guests" and "for staff" leave the methods:

   | Before | After | Path |
   |---|---|---|
   | `menu.listForGuests` | `publicMenu.list` | `GET /api/public/menus` |
   | `menu.listForStaff` | `staffMenu.list` | `GET /api/staff/menus` |
   | `menu.listDeleted` | `staffMenu.listDeleted` | `GET /api/staff/menus/deleted` |
   | `menu.create`, `findTexts`, `saveTexts`, `removeTexts`, `move`, `publish`, `unpublish`, `delete`, `restore` | `staffMenu.…` (same method) | `/api/staff/menus/…` (same tail) |
   | `restaurant.publish`, `restaurant.unpublish` | `staffRestaurant.publish`, `…unpublish` | `POST /api/staff/restaurant/publish`, `…/unpublish` |

   The service keeps `listForGuests` / `listForStaff`: it serves both audiences.
2. **SDK names** follow the methods: `api.public.menus.list()`; `api.staff.menus.list()`,
   `listDeleted()`, `getTexts()`, `create()`, `saveTexts()`, `removeTexts()`, `move()`,
   `publish()`, `unpublish()`, `delete()`, `restore()`; `api.staff.restaurant.publish()`,
   `unpublish()`. Files `shared/src/api/public/menus-api.ts`,
   `shared/src/api/staff/menus-api.ts`, `shared/src/api/staff/restaurant-api.ts`; the
   types stay in `shared/src/api/menus/menus-types.ts`.
3. **The prefix rule as a test helper**, `findRoutesBreakingPrefixes(app)` in
   `tests/support/routes.ts`, beside `findRoutesWithoutPolicy`: every route under
   `/api/public/`, `/api/staff/`, `/api/client/` or `/api/partner/`, or of a shared
   controller (`AuthController`, `PagesController`, `RbacController`); every `public/`
   route on the public list; no `staff/`, `client/`, `partner/` route on it; nothing else
   open but the shared controllers' entries. Its spec,
   `tests/integration/app/route-prefixes.spec.ts`, runs it on the application, and on the
   application with two test-only controllers — one under `staff/` put on the public
   list, one under `public/` left off it — to prove it names both, as the
   closed-by-default test proves its walker.

## Design (LLD)

- **Components / classes:**
  - `src/menu-management/public/public-menu.controller.ts` — `PublicMenuController`,
    `@Controller('public/menus')`, `list`; `public/dto/guest-menus.response.ts`.
  - `src/menu-management/staff/staff-menu.controller.ts` — `StaffMenuController`,
    `@Controller('staff/menus')`; `staff/staff-restaurant.controller.ts` —
    `StaffRestaurantController`, `@Controller('staff/restaurant')`; `staff/dto/` — the
    other menu DTOs.
  - `src/menu-management/menu.controller.ts`, `restaurant.controller.ts` and `dto/`
    removed.
  - `src/app/public-endpoints.ts`, `route-policies.ts` — the new controllers and methods.
  - `code/shared/src/api/public/`, `staff/` — the groups; `client.ts` builds
    `{ auth, pages, rbac, public: { menus }, staff: { menus, restaurant } }`.
- **Flow:** unchanged — the same service methods behind new paths.
- **Data:** none.

## Steps

### Step 1 — Controllers by audience, on their paths
- Scope: backend
- What: the three controllers and their DTO folders; the registries; the menus' HTTP tests
  on the new paths (moved to `tests/integration/menu-management/public/` and `…/staff/`);
  the allowed-actions test with the new names.
- Verify: integration — every menu and restaurant test passes with the same answers,
  history rows and refusals on the new paths (AC3); the allowed actions list `staffMenu.*`
  and `staffRestaurant.*`; the route tests (closed by default, every route has a policy)
  pass; `auth`, `pages/links`, `rbac/allowed-actions` tests untouched (AC1).
- AC: AC1, AC3

### Step 2 — The prefix rule in the route test
- Scope: backend (tests)
- What: `findRoutesBreakingPrefixes` and `route-prefixes.spec.ts`.
- Verify: passes on the application; names the test-only `staff/` route on the public
  list and the `public/` route off it (AC2).
- AC: AC2

### Step 3 — The SDK by audience
- Scope: shared, frontend (test support)
- What: `publicMenusApi`, `staffMenusApi`, `staffRestaurantApi`; `client.ts`; `index.ts`;
  `menus/menus-api.ts` and `restaurant/restaurant-api.ts` removed; the fake clients of
  `admin` and `partners`; the SDK tests.
- Verify: unit — each function calls its new method and path; the client has no `menus`
  or `restaurant` group (AC4); `yarn nx run-many -t typecheck lint test` green.
- AC: AC4

### Step 4 — Docs
- Scope: docs
- What: `api-contracts.md` (the table on the new paths, the "paths as built" note gone);
  a note in ADR-0021 (SDK groups by audience) and ADR-0022 (the moved action names); the
  `menu-management` module doc; `nest-dev.md` and the module docs wherever a moved path is
  named.
- Verify: `git grep` finds no `/api/menus` or `/api/restaurant/` in the current docs and
  code but the archived stories and ADR history.
- AC: —

## Risks

- **The seed and local pages call no menu route yet**, and no frontend uses the SDK's
  menu groups — nothing outside the backend's tests depends on the old paths.
