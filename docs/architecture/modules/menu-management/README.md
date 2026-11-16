# Module: menu-management

**Code:** `code/backend/src/menu-management/` · **Since:** ML-0023

## Responsibility

The menu put together ([SPEC-0002](../../../specs/SPEC-0002-menu-display-and-editing.md)):
its endpoints, every edit in one unit of work with its history, and the restaurant's
publishing. A **management** module
([ADR-0027](../../adr/ADR-0027-management-and-plain-modules.md)): the tables are the plain
modules' — `menu`, `restaurant`, `menu-history`; from ML-0016 also categories, dishes
and the links between them.

## Tables

None — it writes through the repositories `menu` and `restaurant` export.

## What it provides

Endpoints, by audience ([ADR-0028](../../adr/ADR-0028-api-paths-by-audience.md)); types
in `@menu-labs/shared/api`, `menus-types.ts`; texts come back in the `Accept-Language`
language, else the restaurant's:

- `public/` — `PublicMenuController`: `GET /api/public/menus`, the guest's home page,
  open on a restaurant's address; 404 when the restaurant is not published.
- `staff/` — `StaffMenuController`: `GET /api/staff/menus` (every menu not deleted,
  `readFullMenuPolicy`); `GET /api/staff/menus/deleted`, the last deleted first;
  `POST /api/staff/menus`; `GET /api/staff/menus/:id/texts`; `PUT` and `DELETE
/api/staff/menus/:id/texts/:language`; `PUT /api/staff/menus/:id/sort-order`;
  `POST /api/staff/menus/:id/publish` and `…/unpublish`; `DELETE /api/staff/menus/:id`;
  `POST /api/staff/menus/:id/restore` — `editMenuPolicy`.
  `StaffRestaurantController`: `POST /api/staff/restaurant/publish` and `…/unpublish` —
  `editMenuPolicy`.

Each folder holds its own `dto/`.

Nothing is exported: no module imports a management module.

## Depends on

- `database` — `ScopeContextService`, `TransactionService`: every edit is one unit of
  work.
- `menu` — the menu and translation repositories.
- `restaurant` — `RestaurantService` (the restaurant's language) and its repository
  (publishing).
- `menu-history` — `MenuHistoryService`: every edit's history, in the same unit of work.

## Rules

- A management module: it imports plain modules and `database`, never another
  management module (ADR-0027).
- A controller per resource and audience, its prefix on the class (ADR-0028).
- The restaurant's language always has texts: removing them is refused (SPEC-0002, FR8).
- Another restaurant's menu, a deleted one and an unknown one are all 404
  ([`nest-dev.md`](../../../../.claude/agents/nest-dev.md), Error Handling).
- Every edit records the rows it changed, with `@CurrentAction()` and the signed-in
  person (nest-dev.md, An edit's history); one that changes nothing records nothing.
- Many rows are changed by one statement, never a write per row (nest-dev.md, Data
  Access).
