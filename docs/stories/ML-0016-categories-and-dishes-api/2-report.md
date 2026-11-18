---
story: ML-0016
spec: SPEC-0002
started: 2026-11-16
last_updated: 2026-11-18
---

# Report: ML-0016 Categories and dishes, in the API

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
| Document | ⏳ |

_⏳ = current phase · ✅ = complete · — = not started · 🚫 = blocked (see Open issues)_

## Plan steps

| Step | Title | Implemented | Verified |
|------|-------|:-----------:|:-------:|
| 1 | Categories' tables and the plain `category` module | ✅ | ✅ |
| 2 | Category edits | ✅ | ✅ |
| 3 | Categories in menus | ✅ | ✅ |
| 4 | Dishes' tables and the plain `dish` module | ✅ | ✅ |
| 5 | Dish edits and the cook | ✅ | ✅ |
| 6 | Dishes in categories | ✅ | ✅ |
| 7 | Component variants | ✅ | ✅ |
| 8 | Reading one menu | ✅ | ✅ |
| 9 | Demo's menus in the seed | ✅ | ✅ |

_Implemented = Claude completed code generation for this step._
_Verified = developer reviewed, ran checks, and confirmed the step is done._

## Step notes

### Step 1 — Categories' tables and the plain `category` module
Notes:
- Migration `20261116180627_add_categories`: `categories`, `category_translations`,
  `menu_categories`; hand-written window `CHECK`s (both ends, not equal), sort order from
  1, RLS and grants. `prisma format` also realigned the columns of `Restaurant` and `Menu`
  in `schema.prisma` — whitespace only.
- `scoped-models.ts`: the three tables `restaurantOwned`; `Category` soft-deleted.
- `src/category/` — `CategoryRepository`, `CategoryTranslationRepository`.
- `src/menu-management/` — `MenuCategoryRepository`: the "both ends live" filter in every
  read, shift and count; `closeGapsLeftByCategory`, `openGapsForCategory`,
  `renumberPlacesInMenu` as raw SQL.
- `src/common/time-of-day.ts` — `TimeWindow` and the `"HH:MM"` ↔ `time` column helpers.
- `PrismaService.executeScopedRaw` — see Deviations.
- Tests: `database/category-tables.spec.ts` (policies, grants, `CHECK`s, foreign keys),
  `database/execute-scoped-raw.spec.ts`, `category/prisma-category.repository.spec.ts`,
  `menu-management/prisma-menu-category.repository.spec.ts`; `removeTestPartner` cleans
  the new tables; `CategoryModule` in the module-imports test. Unit 267, integration 361,
  all passing; lint and typecheck clean.
- Module docs: `category/README.md` new; `menu-management`, `database` and the modules
  list updated.

### Step 2 — Category edits
Notes:
- `CategoryManagementService` — create (optional `menuId`, put last there), list (with
  the menus as `{ id, slug, name }`, `inMenu` filter), deleted list, texts, show and
  hide, the window, delete (gaps closed in each menu) and restore (gaps opened at the old
  sort orders). Each edit one unit of work with its history; an edit that changes nothing
  writes none. Restoring a category's dish links comes with dishes, Step 6.
- `StaffCategoryController` (`staff/categories`), its DTOs; twelve route policies, all
  `editMenuPolicy`.
- `src/common/`: `@TimeOfDay()` (`invalidTime`), `@NotSameAsStart()` (`sameAsStart`),
  `@NameCharacters({ forCategoryOrDish: true })` adding `/ % № + # : ! ?`.
- `menu-management/`: `texts-to-show.ts` and `restaurant-in-scope.ts` taken out of
  `MenuManagementService`, which now uses them too (as the plan said);
  `changed-sort-orders.ts` for the history of shifted neighbours.
- Shared: `menus/categories-types.ts`, `staff/categories-api.ts` →
  `api.staff.categories.*`; the fake clients of `admin` and `partners` follow.
- Tests: `staff-categories.spec.ts` (the HTTP routes: 400s, "Сок 100%" saved, "🍔"
  refused, 404 for another restaurant's category on every route, 403 for the cook and the
  accountant on every route, delete and restore across two menus, history); unit tests
  for the decorators, the name rule's new signs, `changedSortOrders`, the SDK.
  `tests/support/staff-at-restaurants.ts` — the four staff members signed in at A1, for
  this and the next steps' HTTP tests. The allowed-actions test and the SDK client test
  list the new actions and group. Integration 406 passing; unit, lint, typecheck clean in
  backend, shared, admin, partners.
- Module doc: `menu-management` lists the new routes.

### Step 3 — Categories in menus
Notes:
- `CategoryManagementService` — put in (last, shown, no window; already there → no
  change), take out (the place removed, the gap closed), move (below 1 first, past the
  end last), show and hide in a menu, the window there. A deleted menu or category has no
  place to edit: 404.
- `StaffMenuCategoryController` (`staff/menus/:menuId/categories`), `MenuCategoryParams`,
  `MoveCategoryInMenuRequest`; seven route policies, `editMenuPolicy`.
- `MenuManagementService.restore` numbers the menu's places 1, 2, 3… again and keeps the
  renumbered rows in its history; a table with no changed row is left out of it.
  Deleting a menu already left its places alone.
- Shared: `MoveCategoryInMenuRequestBody`; `staff/menu-categories-api.ts` →
  `api.staff.menuCategories.*`; the fake clients follow.
- Tests: `staff-menu-categories.spec.ts` — put in twice, take out to "No menu", 404 for
  a deleted end, spec AC5 for categories, moves to 9 and 0, hidden in one menu only, a
  place's window and `sameAsStart`, spec AC23, renumbering after a category deleted
  while its menu was, 404 at another restaurant and 403 for the cook and the accountant
  on every route; SDK unit test. Integration 433 passing; unit, lint, typecheck clean in
  all four.
- Module doc: `menu-management` lists the new routes.

### Step 4 — Dishes' tables and the plain `dish` module
Notes:
- Migration `20261117165044_add_dishes`: `dishes` (`price integer`, `shown`,
  `deleted_at`), `dish_translations`, `dish_categories` (`dish_id`, `category_id`,
  `sort_order`); hand-written price `CHECK` (0 to 10 000 000), sort order from 1, RLS and
  grants. `schema.prisma`: `Dish`, `DishTranslation`, `DishCategory`; the relations on
  `Restaurant` and `Category` (`dishPlaces`).
- `scoped-models.ts`: the three tables `restaurantOwned`; `Dish` soft-deleted.
- `src/dish/` — `DishRepository` (find, lists, deleted, create, price, show and hide,
  delete, restore), `DishTranslationRepository`; `DishModule` imported by
  `menu-management`, nothing uses it yet.
- `src/menu-management/` — `DishCategoryRepository`: the "both ends live" filter in every
  read, shift and count; `closeGapsLeftByDish`, `openGapsForDish`,
  `renumberPlacesInCategory` as raw SQL through `executeScopedRaw`, as for categories.
  Registered in `MenuManagementModule`, not used yet.
- Tests: `database/dish-tables.spec.ts` (policies, grants, the price `CHECK` at -1,
  0, 10 000 000, 10 000 001 and 1.5, sort order, foreign keys, uniques),
  `dish/prisma-dish.repository.spec.ts`,
  `menu-management/prisma-dish-category.repository.spec.ts` (skipped places, gaps closed
  and opened in two categories, a deleted category left alone, back last, renumbering,
  another restaurant untouched); `removeTestPartner` cleans the new tables; `DishModule`
  in the module-imports test. Integration 458 passing; unit, lint, typecheck clean.
- Module docs: `dish/README.md` new; `menu-management` and the modules list updated.

### Step 5 — Dish edits and the cook
Notes:
- `DishManagementService` — create (optional `categoryId`, put last there), list (with
  the categories as `{ id, name }`, `inCategory` filter), deleted list, texts, price,
  show and hide, delete (gaps closed in each category) and restore (gaps opened at the
  old sort orders). Each edit one unit of work with its history; an edit that changes
  nothing writes none.
- `StaffDishController` (`staff/dishes`) and its DTOs; the price `@IsNotEmpty() @IsInt()
  @Min(0) @Max(10000000)` — none is `required`, as the sort order's `@IsNotEmpty()`
  already does. `showOrHideDishPolicy` in `rbac/policies.ts` (owner, admin, cook) for
  show and hide; the other nine routes `editMenuPolicy`.
- `src/common/query-boolean.ts` — see Deviations.
- Shared: `menus/dishes-types.ts`, `staff/dishes-api.ts` → `api.staff.dishes.*`; the
  fake clients of `admin` and `partners` follow.
- Tests: `staff-dishes.spec.ts` — 400 for each bad field (no price `required`, -1 `min`,
  10 000 001 `max`, 1.5 `isInt`), `🍔` refused, `Бургер 1/2` and the prices 0 and
  10 000 000 saved, the list with its categories and filter, texts, the price and its
  history, the cook hides and shows (history names him) and gets 403 on every other
  route, the accountant 403 on all, spec AC21, 404 for another restaurant's dish on every
  route; `showOrHideDishPolicy` unit test; SDK unit test. The allowed-actions test and the
  SDK client test list the new actions and group. Integration 515 passing; unit, lint,
  typecheck clean in all four.
- Module doc: `menu-management` lists the new routes.

### Step 6 — Dishes in categories
Notes:
- `DishManagementService` — put in (last; already there → no change), take out (the
  place removed, the gap closed), move (below 1 first, past the end last). A deleted dish
  or category has no place to edit: 404.
- `StaffCategoryDishController` (`staff/categories/:categoryId/dishes`),
  `CategoryDishParams`, `MoveDishInCategoryRequest`; three route policies,
  `editMenuPolicy`.
- `CategoryManagementService.restore` — once the category is back, its dishes' places
  are numbered 1, 2, 3… again in their old order, and the renumbered rows go into its
  history (`dish_categories`, left out when none changed). Deleting a category leaves its
  dishes' places alone, as the plan says.
- Shared: `MoveDishInCategoryRequestBody`; `staff/category-dishes-api.ts` →
  `api.staff.categoryDishes.*`; the fake clients follow.
- Tests: `staff-category-dishes.spec.ts` — put in twice, take out to "No category" with
  its history, 404 for a deleted end, spec AC5 for dishes, spec AC19 (five dishes, 9 and
  0), 400 for 1.5, spec AC22, renumbering after a dish deleted and after one brought back
  while its category was deleted, 404 at another restaurant and 403 for the cook and the
  accountant on every route; SDK unit test. The allowed-actions test and the SDK client
  test list the new actions and group. Integration 532 passing; unit, lint, typecheck
  clean in all four.
- Module doc: `menu-management` lists the new routes.

### Step 7 — Component variants
Notes:
- Migration `20261117173627_add_component_variants`: enums `component_variants_kind`
  (`menuList`, `header`, `dishList`, `dish`, `image`) and `component_variants_variant`
  (`standard`); the table, unique (`restaurant_id`, `kind`), RLS, `SELECT` only. In code
  the enums are `ComponentVariantKind` and `ComponentVariantVariant` — model and column,
  as `TokenKind` is (nest-dev.md, Migrations — enums).
- `src/component-variant/` — `ComponentVariantRepository` (the restaurant's own
  choices), `ComponentVariantService.findChosenVariants()` laying them over
  `defaultComponentVariants`; `ComponentVariantModule` exports the service only.
- `MenuManagementService.listForGuests` and `listForStaff` carry `componentVariants`.
- Shared: `menus/component-variants-types.ts` (`ComponentKind`, `ComponentVariantName`,
  `ComponentVariants`); `GuestMenusData` and `StaffMenusData` gain `componentVariants`.
- Tests: `database/component-variants-table.spec.ts` (policy, RLS, `SELECT` only, one
  choice per kind, an unknown kind refused); unit test of the service — the defaults, and
  a choice laid over one kind (with a made-up second variant, as only `standard` exists);
  both home page tests expect the five defaults, the guest's also with a chosen row;
  `ComponentVariantModule` in the module-imports test; `removeTestPartner` cleans the
  table. Integration 538 passing; unit, lint, typecheck clean in backend, shared, admin,
  partners, customers.
- Module docs: `component-variant/README.md` new; `menu-management` and the modules list
  updated.

### Step 8 — Reading one menu
Notes:
- `src/common/clock.ts` — `Clock.now()`, provided by `MenuManagementModule`.
- `src/menu-management/time-window.ts` — `timeOfDayIn(timeZone, moment)` with `Intl`
  (`h23`, so midnight is 00), `isInTimeWindow(window, timeOfDay)` holding its start and
  not its end, across midnight when the end comes first.
- `MenuManagementService.findForGuests(slug)` and `findForStaff(slug)` share one private
  reading, `readCategories`: each category gets `hidden`, `hiddenInThisMenu`,
  `outsideTimeWindow` (the place's window, else its own), `empty` (no dish a guest
  sees); each dish `hidden`. The guest keeps what has no reason.
- `MenuCategoryRepository.listForMenu(menuId)` — one query: the places, each category
  with its texts and its dishes' places (deleted dishes left out), each dish with its
  texts, all through relations tied by (…, `restaurant_id`). `MenuRepository
  .findMenuBySlug(slug)` — deleted ones left out.
- `RestaurantSettings` gains `timeZone` and `currency`: "now" and the guest's currency
  need them.
- `timeWindowOf` of `CategoryManagementService` moved to `src/common/time-of-day.ts` as
  `timeWindowFromColumns`, now used by both services.
- `PublicMenuController.list` and `StaffMenuController.list` take `?slug=` (`GuestMenusQuery`,
  `StaffMenusQuery`); with it they answer one menu (`GuestMenuResponse`,
  `StaffMenuResponse`). The routes' policies are unchanged: public, and
  `readFullMenuPolicy`.
- Shared: in `menus-types.ts` `GuestMenuData`, `StaffMenuData` and their category and
  dish types, `CategoryHiddenReason`, `DishHiddenReason`; `api.public.menus.find(slug)`,
  `api.staff.menus.find(slug)`; the fake clients follow.
- Tests: unit — `time-window.spec.ts` (Yerevan, midnight as 00, both edges, across
  midnight, no window); SDK. Integration `menu-reading.spec.ts` with `Clock` replaced —
  the full guest answer (order, a dish in two categories, currency, language fallback,
  variants), spec AC6 at 07:30, 11:30, 23:00, 01:00, spec AC8, spec AC9 and AC10 (the
  full staff answer, each reason), every reason at once and a category with no dish,
  spec AC13's empty menu, 404s for the guest and staff, another restaurant's slug,
  the cook 200 and the accountant 403. Integration 551 passing; unit, lint, typecheck
  clean in backend, shared, admin, partners, customers.
- Module docs: `menu-management`, `menu`, `restaurant` updated.

### Step 9 — Demo's menus in the seed
Notes:
- `prisma/demo-menus.ts` — Demo's menus, categories and dishes, every text in Armenian,
  English and Russian (one dish in Armenian only), prices in AMD, each with a fixed UUID v7.
  "Seasonal" stands last in Main menu, so it shows as `empty`.
- `prisma/seed.ts` — `seedDemoMenus` replaces `seedDemoMainMenu`: in one `$transaction`
  (a script, not application code) it removes everything of Demo's menu and its history,
  and writes `demo-menus.ts` with `createMany`. See Deviations.
- Tests: `prisma/seed.spec.ts` — Demo's three published menus, once, after two runs;
  `prisma/demo-menus.spec.ts` reads them through the API with `Clock` replaced — the
  home page, Main menu, Bar and Hotel at 10:00, 20:00, 01:00 and 11:30, Khachapuri in two
  categories, Old burger left out, the Armenian-only dish, Seasonal `empty` with Khash
  hidden, Breakfast `hiddenInThisMenu` in Bar, Kids menu in no menu, Drinks in two,
  Chef's special in no category, Old burger deleted, and a second run removing what was
  added by hand and keeping the ids. Integration 558 passing; unit, lint, typecheck clean.
- `.claude/local-development.md` — what the seed now does to Demo.

## Deviations
- **Step 1 — a new pattern, raw SQL through `PrismaService.executeScopedRaw`** (developer's
  decision, 2026-11-16, while implementing). Raw SQL passes the scope extension by, so
  without the scope settings the tables' policies show it no row and it silently changes
  nothing. The plan named the raw statements but not how they reach the policies; the
  method was added to `database` and the rule recorded in `nest-dev.md` (Data Access —
  raw SQL).
- **Step 1 — `openGapsForCategory` is two statements, not one:** first the returning
  place is limited to one past the places now in its menu, then the rest move down. Both
  set-based; no write per row.
- **Step 2 — the SDK, shared types and the fake clients of `admin` and `partners`,**
  outside the story's "backend" scope, as the plan said (approved).
- **Step 2 — one id type for a new record, `CreatedRecordData` (`{ id }`)**, shared by
  categories now and dishes in Step 5, instead of one per resource.
- **Step 5 — `src/common/query-boolean.ts`**, not in the plan: the `true`/`false` query
  transform was in `staff-categories.query.ts`; the dishes' `inCategory` needs the same,
  so it moved to `src/common/` beside `trimmed`, used by both.
- **Step 9 — Demo's menus are written anew on every seed run** (developer's decision,
  2026-11-17), not "found by a unique key before being created" as the plan said:
  categories and dishes have no unique key to find them by. Every run removes all of
  Demo's menu rows — hand edits and Demo's history included — and writes
  `demo-menus.ts` again with fixed ids, in one transaction; the rest of the database is
  left alone.
- **Review — four findings, all fixed (developer: "fix all"), 2026-11-17:**
  - HIGH: `data-model.md` gained the seven tables; `api-contracts.md` every new route and
    `componentVariants` on both home pages, whose rows had become false.
  - MEDIUM: `MenuHistoryService.record` now leaves out a table with no row on a side, so
    every edit's history names only what changed. The callers lost their own ways of
    doing it — Step 3's `renumberedPlaces` in `MenuManagementService.restore` (with its
    comment that was not true), Step 6's conditional `dish_categories` in
    `CategoryManagementService.restore`, Steps 2 and 5's conditional place on create.
    New test in `menu-history.service.spec.ts`; the rule added to `nest-dev.md` (An
    edit's history) and the `menu-history` module description.
  - MEDIUM: the `menu-management` module description lists its controllers in a table
    and points at `api-contracts.md` for the routes, instead of retelling them (99 → 72
    lines).
  - LOW: `glossary.md` gained **Place** and **Time window**.
  Integration 559 passing; unit, lint, typecheck clean in backend, shared, admin,
  partners, customers. <!-- deviations from the plan, story, or (if any) parent spec -->

## Open issues
_None yet._
<!-- If a phase is blocked, it is marked 🚫 above and a "Blocked on: <what>" line sits
     here, so a later session resumes waiting on the human instead of re-attempting
     the work. -->
