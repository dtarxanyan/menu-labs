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

Endpoints (`MenuController`, `RestaurantController`; types in `@menu-labs/shared/api`,
`menus-types.ts`); texts come back in the `Accept-Language` language, else the
restaurant's:

- `GET /api/menus` — the guest's home page, open on a restaurant's address; 404 when the
  restaurant is not published.
- `GET /api/menus/staff` — every menu not deleted; `readFullMenuPolicy`.
- `GET /api/menus/deleted` — the last deleted first; `editMenuPolicy`.
- `POST /api/menus`; `GET /api/menus/:id/texts`; `PUT` and `DELETE
/api/menus/:id/texts/:language`; `PUT /api/menus/:id/sort-order`;
  `POST /api/menus/:id/publish` and `…/unpublish`; `DELETE /api/menus/:id`;
  `POST /api/menus/:id/restore`; `POST /api/restaurant/publish` and `…/unpublish` —
  `editMenuPolicy`.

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
- The restaurant's language always has texts: removing them is refused (SPEC-0002, FR8).
- Another restaurant's menu, a deleted one and an unknown one are all 404
  ([`nest-dev.md`](../../../../.claude/agents/nest-dev.md), Error Handling).
- Every edit records the rows it changed, with `@CurrentAction()` and the signed-in
  person (nest-dev.md, An edit's history); one that changes nothing records nothing.
- Many rows are changed by one statement, never a write per row (nest-dev.md, Data
  Access).
