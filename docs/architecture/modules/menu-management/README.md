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

Endpoints, one controller per resource and audience
([ADR-0028](../../adr/ADR-0028-api-paths-by-audience.md)); every path, answer and policy is
in [api-contracts.md](../../api-contracts.md), the types in `@menu-labs/shared/api`:

| Controller                    | Prefix                                     | Serves                                                                                        |
| ----------------------------- | ------------------------------------------ | --------------------------------------------------------------------------------------------- |
| `PublicMenuController`        | `/api/public/menus`                        | The guest's home page, and one menu by `?slug=`                                               |
| `StaffMenuController`         | `/api/staff/menus`                         | The staff home page, one menu by `?slug=` with why a guest does not see each part; menu edits |
| `StaffCategoryController`     | `/api/staff/categories`                    | The categories, with where each stands; category edits, its photo                             |
| `StaffMenuCategoryController` | `/api/staff/menus/:menuId/categories`      | A category's place in a menu                                                                  |
| `StaffDishController`         | `/api/staff/dishes`                        | The dishes, with where each stands; dish edits, its photo — show and hide open to the Cook    |
| `StaffCategoryDishController` | `/api/staff/categories/:categoryId/dishes` | A dish's place in a category                                                                  |
| `StaffRestaurantController`   | `/api/staff/restaurant`                    | Publishing the restaurant                                                                     |

Nothing is exported: no module imports a management module.

## Depends on

- `database` — `ScopeContextService`, `TransactionService`: every edit is one unit of
  work.
- `menu` — the menu and translation repositories.
- `restaurant` — `RestaurantService` (the restaurant's language, time zone, currency) and
  its repository (publishing).
- `category` — the category and translation repositories (from ML-0016).
- `dish` — the dish and translation repositories (from ML-0016).
- `images` — `ImageService`: confirming an upload before attaching it to a dish or a
  category (from ML-0017).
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
  categories — it is raw SQL through `PrismaService.executeScopedRaw`.
- The guest menu and the staff menu share one reading, differing only in the filter
  (SPEC-0002, FR20). "Now" for the time windows comes from `Clock`, in the restaurant's
  own time zone (`time-window.ts`); a window holds its start and not its end.
- A link row is never deleted with its menu, category or dish, only skipped; bringing a
  menu or a category back numbers its places 1, 2, 3… again (ML-0016 planning).
