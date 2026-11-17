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

| Table             | Class            | Notes                                                                                                                                                                                     |
| ----------------- | ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `menu_categories` | restaurant-owned | A category's place in a menu: its sort order, flag and window there. Kept when either end is deleted; `MenuCategoryRepository` skips such places in every read, shift and count (ML-0016) |
| `dish_categories` | restaurant-owned | A dish's place in a category: its sort order there. Kept when either end is deleted; `DishCategoryRepository` skips such places in every read, shift and count (ML-0016)                  |

The other tables are the plain modules'; it writes them through their repositories.

## What it provides

Endpoints, by audience ([ADR-0028](../../adr/ADR-0028-api-paths-by-audience.md)); types
in `@menu-labs/shared/api`, `menus-types.ts`, `categories-types.ts` and `dishes-types.ts`; texts come back in the `Accept-Language`
language, else the restaurant's:

- `public/` — `PublicMenuController`: `GET /api/public/menus`, the guest's home page,
  open on a restaurant's address; 404 when the restaurant is not published.
  `GET /api/public/menus?slug=bar` (ML-0016) — one published menu as a guest sees it now;
  404 when the restaurant or the menu is not published, deleted or unknown.
  Both home pages carry `componentVariants`, a variant for every kind (SPEC-0002, FR29);
  so do both menu pages.
- `staff/` — `StaffMenuController`: `GET /api/staff/menus` (every menu not deleted,
  `readFullMenuPolicy`), `GET /api/staff/menus?slug=bar` (ML-0016, the same policy) — one
  menu not deleted, every category and dish marked with why a guest does not see it;
  `GET /api/staff/menus/deleted`, the last deleted first;
  `POST /api/staff/menus`; `GET /api/staff/menus/:id/texts`; `PUT` and `DELETE
/api/staff/menus/:id/texts/:language`; `PUT /api/staff/menus/:id/sort-order`;
  `POST /api/staff/menus/:id/publish` and `…/unpublish`; `DELETE /api/staff/menus/:id`;
  `POST /api/staff/menus/:id/restore` — `editMenuPolicy`.
  `StaffCategoryController` (ML-0016): `GET /api/staff/categories` (`?inMenu=false` for
  those in no menu), `GET /api/staff/categories/deleted`, `POST /api/staff/categories`
  (an optional `menuId` puts it last there), `GET`/`PUT`/`DELETE …/:id/texts…`,
  `POST …/:id/show` and `…/hide`, `PUT` and `DELETE …/:id/time-window`,
  `DELETE …/:id`, `POST …/:id/restore` — `editMenuPolicy`.
  `StaffMenuCategoryController` (ML-0016): a category's place in a menu,
  `/api/staff/menus/:menuId/categories/:categoryId` — `PUT` puts it last, `DELETE` takes
  it out; `PUT …/sort-order`, `POST …/show` and `…/hide`, `PUT` and `DELETE
…/time-window` — `editMenuPolicy`.
  `StaffDishController` (ML-0016): `GET /api/staff/dishes` (`?inCategory=false` for
  those in no category), `GET /api/staff/dishes/deleted`, `POST /api/staff/dishes` (an
  optional `categoryId` puts it last there), `GET`/`PUT`/`DELETE …/:id/texts…`,
  `PUT …/:id/price`, `DELETE …/:id`, `POST …/:id/restore` — `editMenuPolicy`;
  `POST …/:id/show` and `…/hide` — `showOrHideDishPolicy`, the Cook's one edit.
  `StaffCategoryDishController` (ML-0016): a dish's place in a category,
  `/api/staff/categories/:categoryId/dishes/:dishId` — `PUT` puts it last, `DELETE` takes
  it out; `PUT …/sort-order` — `editMenuPolicy`.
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
- `category` — the category and translation repositories (from ML-0016).
- `dish` — the dish and translation repositories (from ML-0016).
- `component-variant` — `ComponentVariantService`: the variants every page carries (from
  ML-0016).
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
  Access). Where a row is compared with another row of its table — closing the gap a
  deleted category leaves in each of its menus, or a deleted dish in each of its
  categories — it is raw SQL through
  `PrismaService.executeScopedRaw`.
- The guest menu and the staff menu share one reading, differing only in the filter
  (SPEC-0002, FR20). "Now" for the time windows comes from `Clock`, in the restaurant's
  own time zone (`time-window.ts`); a window holds its start and not its end.
- A link row is never deleted with its menu, category or dish, only skipped; bringing either
  back numbers its places 1, 2, 3… again (ML-0016 planning).
