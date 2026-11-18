# Plan: ML-0016 Categories and dishes, in the API

## Acceptance criteria

- [x] AC1 — GIVEN a category or dish with an empty or 121-character name, a 501-character description, a price of -1, 10 000 001 or 1.5, or no name in the restaurant's language, WHEN it is saved, THEN it is refused with 400 naming each failing field (spec AC2)
- [x] AC2 — GIVEN a category in two menus and a dish in two categories, WHEN each is moved in its first place, THEN its place in the second does not change (spec AC5)
- [x] AC3 — GIVEN the windows of spec AC6, WHEN the guest menus are read at 07:30, 11:30, 23:00 and 01:00 restaurant time, THEN the categories are there exactly as spec AC6 says
- [x] AC4 — GIVEN a window whose start equals its end, WHEN it is saved, THEN it is refused with 400 naming the field (spec AC7)
- [x] AC5 — GIVEN a category hidden in one menu, and another hidden itself, WHEN the guest menus are read, THEN the first is missing from that menu only and the second from all (spec AC8)
- [x] AC6 — GIVEN the menu of spec AC9, WHEN the guest menu is read, THEN none of those items is in it; AND WHEN the staff menu is read, THEN each but the deleted dish is, marked with why (spec AC9, AC10)
- [x] AC7 — GIVEN a published menu with no category a guest sees, WHEN the guest menu is read, THEN it answers 200 with the menu and no categories (spec AC13, API side)
- [x] AC8 — GIVEN a person with `has_full_cook_access` only, WHEN they show or hide a dish, THEN it works; AND any other edit is refused with 403; AND GIVEN `has_full_accountant_access` only, THEN the staff menu and every edit are refused with 403 (spec AC17, AC18)
- [x] AC9 — GIVEN five dishes in a category, WHEN one is moved to sort order 9 and another to 0, THEN the first is last and the second first (spec AC19)
- [x] AC10 — GIVEN the dish, category and menu of spec AC21–AC23, WHEN each is deleted and brought back, THEN each ends where spec AC21–AC23 say
- [x] AC11 — GIVEN any restaurant, WHEN the guest or staff home page or menu is read, THEN the answer carries a chosen variant for every kind of component (spec AC25)
- [x] AC12 — GIVEN a category or dish of another restaurant, WHEN any endpoint names it, THEN it is not found (spec AC29)
- [x] AC13 — GIVEN the names dish "🍔", dish "Бургер 1/2" and category "Сок 100%", WHEN each is saved, THEN "🍔" is refused with 400 and the code `invalidCharacters` on the name, and the other two are saved (spec AC30, categories and dishes)

## Decisions taken while planning (developer, 2026-11-15 and 2026-11-16)

1. **One story, three parts** — categories (with their places in menus), dishes (with
   their places in categories and the cook's show and hide), reading (the guest's and
   staff's menu, component variants, Demo's menus). Review, test and document once at the
   end.
2. **One menu is read on the lists' paths** with a query parameter:
   `GET /api/public/menus?slug=bar` (guest), `GET /api/staff/menus?slug=bar` (staff). No
   extra word in a path. New routes go under `/api/public` or `/api/staff`, one controller
   per resource and audience (ADR-0028).
3. **A time window** is two Postgres `time` columns, `window_starts_at` and
   `window_ends_at` — both or neither, never equal (`CHECK`); `"22:00"` strings in the
   API; "now" in the restaurant's time zone with the built-in `Intl`, no library.
4. **Modules** (ADR-0027): plain `category` and `dish` (their tables and translations),
   plain `component-variant`; `menu-management` owns the link tables `menu_categories`
   and `dish_categories`, every cross-entity operation and the reading.
5. **The link tables have no `deleted_at`.** Deleting a dish, a category or a menu leaves
   its link rows as they are; every read, shift and count on a link table skips rows
   whose either end is deleted. That filter is written in one place — the link table's
   repository — and tested, since the soft-delete extension does not see relations.
   Taking a dish out of a category, or a category out of a menu, removes the link row.
   Bringing a category or a menu back numbers its links 1, 2, 3… again in their old
   order, closing any gap left by what was deleted meanwhile.
6. **Why a guest does not see it** — in the staff menu, each category and dish carries
   `hiddenFromGuestsBecause`, a list of codes, empty when a guest sees it. A category:
   `hidden`, `hiddenInThisMenu`, `outsideTimeWindow`, `empty` (no dish that is not
   deleted and is shown — worked out from the same read, no extra query). A dish:
   `hidden`. No `deleted` code: deleted things are not in the staff menu but in their own
   "deleted" lists, as menus are now.
7. **"No menu" and "No category"** — `GET /api/staff/categories` and
   `GET /api/staff/dishes`: everything not deleted, each with where it stands, and a
   filter for the ones that stand nowhere. The same lists serve picking an existing
   category or dish to put somewhere.
8. **Component kinds** — `menuList`, `header`, `dishList`, `dish`, `image`; one variant
   each, `standard`. Answers carry `componentVariants: { menuList: "standard", … }`.
9. **Variants are stored as overrides only.** The defaults are a constant in code; the
   restaurant-owned `component_variants` holds a restaurant's own choice per kind, and an
   answer is the defaults with the restaurant's choices laid over them. Nothing is created
   at sign-up, nothing filled in for existing restaurants. No variant per menu (maybe
   later, by a spec change).
10. **The current time** comes from `Clock` (`src/common/clock.ts`, `now()`), replaced in
    tests with `overrideProvider` — recorded in `nest-dev.md`, The current time.
11. **Services of `menu-management`** — `MenuManagementService` (menus, the restaurant's
    publishing, the home pages and reading one menu), `CategoryManagementService`
    (categories and their places in menus), `DishManagementService` (dishes and their
    places in categories).
12. **Demo's menus** — the contents under Step 9.
13. **A resource with a page of its own is a link to it** — recorded in `react-dev.md`
    (Routing) and `nest-dev.md` (Serialization). Here: wherever an answer names a menu,
    it carries its `id`, `slug` and name.
14. **Creating straight into a place.** `POST /api/staff/categories` takes an optional
    `menuId` and writes the new category's link to that menu, last, in the same edit;
    `POST /api/staff/dishes` an optional `categoryId`. The place is still only the link
    row — one edit, one history row, and no category left under "No menu" when a second
    call fails.

### Needs your OK in this plan (not asked before)

- **The paths and answers** in the tables under Design.
- **Window edges:** a window holds its start and not its end — 08:00–12:00 is in at
  08:00 and out at 12:00; 22:00–02:00 is in at 23:00 and 01:00, out at 02:00.
- **A window is set by its own operation** (`PUT …/time-window` with both times,
  `DELETE` to clear), so "both or neither" holds by the request's shape; a category is
  created with no window.
- **New field codes:** `invalidTime` (not `HH:MM`, 00:00–23:59) from a new
  `@TimeOfDay()` decorator in `src/common/`, and `sameAsStart` on `endsAt` when the end
  equals the start (spec AC7).
- **The name rule for categories and dishes** — `@NameCharacters({ forCategoryOrDish:
  true })`: the same rule with `/ % № + # : ! ?` allowed too (spec FR7), the signs a
  constant in the decorator's file.
- **The price** is an `integer` column, `CHECK` 0 to 10 000 000; in the request
  `@IsInt() @Min(0) @Max(10000000)` — 1.5 fails as `isInt`, -1 as `min`, 10 000 001 as
  `max`, the codes the constraints already carry.
- **The cook's policy** — `showOrHideDishPolicy` in `src/rbac/policies.ts`: owner, admin
  or cook (spec FR28), for showing and hiding a dish only. The new lists and every other
  new edit get `editMenuPolicy`; the staff menu `readFullMenuPolicy`, as the staff home
  page.
- **Spec AC10's "in no menu" and "in no category"** (story AC6) are checked through the
  two lists: a category with an empty `menus`, a dish with an empty `categories`. They
  are in no menu, so the staff menu cannot hold them.
- **The guest menu carries the restaurant's currency** (`restaurant.currency`) beside the
  prices — a price means nothing without it.
- **The order of the two lists** — by creation, the oldest first (ids are UUID v7).
- **Shifts across several parents in one statement.** Deleting or bringing back a dish
  moves its neighbours in each of its categories, each from its own sort order. One
  `UPDATE … FROM` per change, hand-written in the link repository (nest-dev.md, Raw SQL:
  names the partner and the restaurant, says why), not a write per category in a loop.
- **The SDK and the shared types in this story**, outside its "backend" scope: the types
  are what the DTOs implement (ADR-0021), and the SDK holds one function per endpoint.
  `api.public.menus.find(slug)`, `api.staff.menus.find(slug)`,
  `api.staff.categories.*`, `api.staff.dishes.*`, `api.staff.menuCategories.*`,
  `api.staff.categoryDishes.*`; the fake clients of `admin` and `partners` follow.
  Recorded under Deviations when built, as in ML-0015.

## Design (LLD)

### Components / classes

| What | Where | New / changed |
|---|---|---|
| `Clock` — `now(): Date` | `src/common/clock.ts` | New |
| `@TimeOfDay()` — `HH:MM`, code `invalidTime` | `src/common/time-of-day.decorator.ts` | New |
| `@NameCharacters({ forCategoryOrDish })` | `src/common/name-characters.decorator.ts` | Changed |
| `category` — plain: `CategoryRepository`, `CategoryTranslationRepository` and their Prisma classes | `src/category/` | New module |
| `dish` — plain: `DishRepository`, `DishTranslationRepository` | `src/dish/` | New module |
| `component-variant` — plain: `ComponentVariantRepository`, `ComponentVariantService.findChosenVariants()`, the defaults constant | `src/component-variant/` | New module |
| `MenuCategoryRepository`, `DishCategoryRepository` — the link tables, the "both ends live" filter, the shifts | `src/menu-management/` | New |
| `time-window.ts` — `isInTimeWindow(window, timeOfDay)`, `timeOfDayIn(timeZone, moment)` | `src/menu-management/` | New |
| `texts-to-show.ts` — the text in the asked language else the restaurant's, now for menus, categories and dishes | `src/menu-management/` | New, taken out of `MenuManagementService` |
| `CategoryManagementService`, `DishManagementService` | `src/menu-management/` | New |
| `MenuManagementService` — + reading one menu, variants on the home pages, renumbering on restore | `src/menu-management/` | Changed |
| `StaffCategoryController` (`staff/categories`), `StaffDishController` (`staff/dishes`), `StaffMenuCategoryController` (`staff/menus/:menuId/categories`), `StaffCategoryDishController` (`staff/categories/:categoryId/dishes`) | `src/menu-management/staff/` | New |
| `PublicMenuController.list`, `StaffMenuController.list` — + `?slug=` | `src/menu-management/public/`, `staff/` | Changed |
| `showOrHideDishPolicy` | `src/rbac/policies.ts` | New |
| Route policies, public list | `src/app/route-policies.ts` | Changed |
| Types | `code/shared/src/api/menus/` — `categories-types.ts`, `dishes-types.ts`, `component-variants-types.ts`; `menus-types.ts` changed | New / changed |
| SDK | `code/shared/src/api/staff/` — `categories-api.ts`, `dishes-api.ts`, `menu-categories-api.ts`, `category-dishes-api.ts`; `public/menus-api.ts`, `staff/menus-api.ts` changed | New / changed |
| Module descriptions | `docs/architecture/modules/category/`, `dish/`, `component-variant/`; `menu-management/` changed | Each in the step that builds it |

### Endpoints

Every closed one: 401, 403, 400 naming each failing field, 404 for another restaurant's
or a deleted record. `edit` = `editMenuPolicy`, `readFull` = `readFullMenuPolicy`.

| Method and path | Policy | Body → answer |
|---|---|---|
| `GET /api/public/menus` | public | as now + `componentVariants` |
| `GET /api/public/menus?slug=` | public | the guest menu (below); 404 when the restaurant or the menu is not published, deleted or unknown |
| `GET /api/staff/menus` | readFull | as now + `componentVariants` |
| `GET /api/staff/menus?slug=` | readFull | the staff menu (below); 404 when deleted or unknown |
| `GET /api/staff/categories?inMenu=false` | edit | `{ categories: [{ id, name, shown, timeWindow, menus: [{ id, slug, name }] }] }`; without the filter, all |
| `GET /api/staff/categories/deleted` | edit | `{ categories: [{ id, name, deletedAt }] }`, the last deleted first |
| `POST /api/staff/categories` | edit | `{ name, description?, menuId? }` → 201 `{ id }` |
| `GET /api/staff/categories/:id/texts` | edit | `{ texts: { hy?, en?, ru? } }` |
| `PUT`, `DELETE /api/staff/categories/:id/texts/:language` | edit | `{ name, description? }` → 204 |
| `POST /api/staff/categories/:id/show`, `…/hide` | edit | 204 |
| `PUT /api/staff/categories/:id/time-window` | edit | `{ startsAt, endsAt }` → 204 |
| `DELETE /api/staff/categories/:id/time-window` | edit | 204 |
| `DELETE /api/staff/categories/:id`, `POST …/restore` | edit | 204 |
| `PUT /api/staff/menus/:menuId/categories/:categoryId` | edit | put in, last, shown, no window → 204; already there → 204, nothing changes |
| `DELETE /api/staff/menus/:menuId/categories/:categoryId` | edit | take out → 204 |
| `PUT …/menus/:menuId/categories/:categoryId/sort-order` | edit | `{ sortOrder }` → 204 |
| `POST …/menus/:menuId/categories/:categoryId/show`, `…/hide` | edit | 204 |
| `PUT`, `DELETE …/menus/:menuId/categories/:categoryId/time-window` | edit | as the category's own |
| `GET /api/staff/dishes?inCategory=false` | edit | `{ dishes: [{ id, name, price, shown, categories: [{ id, name }] }] }` |
| `GET /api/staff/dishes/deleted` | edit | `{ dishes: [{ id, name, deletedAt }] }` |
| `POST /api/staff/dishes` | edit | `{ name, description?, price, categoryId? }` → 201 `{ id }` |
| `GET`, `PUT`, `DELETE /api/staff/dishes/:id/texts…` | edit | as categories |
| `PUT /api/staff/dishes/:id/price` | edit | `{ price }` → 204 |
| `POST /api/staff/dishes/:id/show`, `…/hide` | **showOrHideDish** | 204 |
| `DELETE /api/staff/dishes/:id`, `POST …/restore` | edit | 204 |
| `PUT`, `DELETE /api/staff/categories/:categoryId/dishes/:dishId` | edit | put in (last) / take out → 204 |
| `PUT …/categories/:categoryId/dishes/:dishId/sort-order` | edit | `{ sortOrder }` → 204 |

**The guest menu** — `{ restaurant: { name, currency }, menu: { slug, name, description },
categories: [{ id, name, description, dishes: [{ id, name, description, price }] }],
componentVariants }`.

**The staff menu** — `{ restaurant: { name, language, currency, published }, menu: { id,
slug, name, description, published }, categories: [{ id, name, description, shown,
timeWindow, place: { sortOrder, shown, timeWindow }, hiddenFromGuestsBecause, dishes: [{
id, name, description, price, shown, sortOrder, hiddenFromGuestsBecause }] }],
componentVariants }`. `timeWindow` is `{ startsAt, endsAt }` or `null`.

Texts in the `Accept-Language` language, else the restaurant's, as now.

### Flow — reading one menu

1. The controller passes `slug` (and the language) to `MenuManagementService`.
2. The service reads the restaurant in scope; for a guest, not published → 404.
3. `MenuRepository.findMenuBySlug(slug)` — not deleted; for a guest, published, else 404.
4. `MenuCategoryRepository.listForMenu(menuId)` — its places in order, each with its live
   category, the category's texts, and its live dishes in order with their texts: one
   query through relations of the same class (nest-dev.md, Nested relations), the
   `deletedAt` filters written in it.
5. "Now" = `timeOfDayIn(restaurant.timeZone, clock.now())`; each category's window = the
   place's, else the category's; `isInTimeWindow`.
6. Each category and dish gets its codes; the guest keeps those with none, the staff gets
   all with their codes.
7. `ComponentVariantService.findChosenVariants()` → `componentVariants`.

### Flow — deleting and bringing back (FR24)

- **Dish deleted:** mark it deleted, then one statement closes the gap in each of its
  live categories. Its links stay.
- **Dish back:** one statement opens a gap at each link's old sort order (or past the end
  when fewer are left) in its live categories, then the dish is unmarked. Links to deleted
  categories stay hidden until those come back.
- **Category deleted:** mark it, close the gap in each live menu it stands in. Its dish
  links stay.
- **Category back:** open gaps in its live menus as for a dish, unmark it, then number
  its dish links 1… again in their old order.
- **Menu deleted:** mark it, close the gap among menus (as now). Its places stay.
- **Menu back:** as now, then number its places 1… again in their old order.

Every edit writes its history in the same unit of work: the changed rows, the shifted
neighbours included, grouped by table (`categories`, `category_translations`,
`menu_categories`, `dishes`, `dish_translations`, `dish_categories`).

### Data

All restaurant-owned (`partner_id`, `restaurant_id`, tied to the restaurant by
(`restaurant_id`, `partner_id`)), RLS `ENABLE` + `FORCE` with the restaurant-owned policy,
UUID v7 ids, `created_at`, `updated_at`, the owner columns defaulting to the scope.

| Table | Columns | Rules | Grants to `menulabs_app` |
|---|---|---|---|
| `categories` | `shown`, `window_starts_at time`, `window_ends_at time`, `deleted_at` | `CHECK` both windows null or both set, and not equal; soft-deleted | `SELECT, INSERT, UPDATE` |
| `category_translations` | `category_id`, `language`, `name`, `description` | unique (`category_id`, `language`); tied by (`category_id`, `restaurant_id`) | + `DELETE` |
| `menu_categories` | `menu_id`, `category_id`, `sort_order`, `shown`, `window_starts_at`, `window_ends_at` | unique (`menu_id`, `category_id`); `sort_order >= 1`; the window `CHECK`s; tied to both by (`…_id`, `restaurant_id`) | `SELECT, INSERT, UPDATE, DELETE` |
| `dishes` | `price integer`, `shown`, `deleted_at` | `CHECK` price 0–10 000 000; soft-deleted | `SELECT, INSERT, UPDATE` |
| `dish_translations` | `dish_id`, `language`, `name`, `description` | as categories | + `DELETE` |
| `dish_categories` | `dish_id`, `category_id`, `sort_order` | unique (`dish_id`, `category_id`); `sort_order >= 1`; tied to both | `SELECT, INSERT, UPDATE, DELETE` |
| `component_variants` | `kind` (enum `component_variants_kind`), `variant` (enum `component_variants_variant`) | unique (`restaurant_id`, `kind`); empty until choosing exists | `SELECT` |

`scoped-models.ts`: all seven `restaurantOwned`; `Category` and `Dish` in
`softDeletedModels`. Images (ML-0017) add their columns later.

## Steps

### Step 1 — Categories' tables and the plain `category` module
- Scope: migration, backend
- What: migration for `categories`, `category_translations`, `menu_categories` (as under
  Data, with RLS and grants hand-written); `schema.prisma`; `scoped-models.ts`; the
  `category` module with its two repositories; `MenuCategoryRepository` in
  `menu-management` with the "both ends live" filter and the one-statement shifts;
  module description `docs/architecture/modules/category/README.md`.
- Verify: `yarn workspace backend prisma migrate dev` applies; database tests — another
  restaurant's rows are not seen, the window `CHECK`s refuse one time alone and equal
  times, the API's role cannot delete a category; repository tests — a place of a deleted
  category or menu is skipped by reads, shifts and counts.
- AC: AC4 (database side), AC12

### Step 2 — Category edits
- Scope: backend (+ shared types and SDK)
- What: `@TimeOfDay()`, `@NameCharacters({ forCategoryOrDish })`;
  `CategoryManagementService` — create (with `menuId`), list (`inMenu`), deleted list,
  texts, show and hide, the window, delete and bring back (closing and opening gaps in
  its menus); `StaffCategoryController` and its DTOs; route policies; history of each.
- Verify: integration tests — 400 for each bad field, `invalidCharacters` and
  `Сок 100%` saved, `sameAsStart`, 404 for another restaurant's category, 403 for a cook
  and an accountant, history rows written.
- AC: AC1 (categories), AC4, AC8 (category edits), AC12, AC13 (category)

### Step 3 — Categories in menus
- Scope: backend (+ SDK)
- What: put in, take out, show and hide in a menu, its window there, move —
  `StaffMenuCategoryController`; the menu's delete leaves its places, its restore
  numbers them again; category restore puts it back in its menus.
- Verify: integration tests — a category in two menus moved in one keeps its place in
  the other; moved to 9 and 0; spec AC23 (menu deleted and back, its three categories in
  old order, "No menu" while deleted via the list); spec AC22's menu half.
- AC: AC2 (categories), AC10 (spec AC23)

### Step 4 — Dishes' tables and the plain `dish` module
- Scope: migration, backend
- What: migration for `dishes`, `dish_translations`, `dish_categories`; schema, scoped
  models; the `dish` module; `DishCategoryRepository` with the filter and shifts; module
  description.
- Verify: as Step 1, plus the price `CHECK`.
- AC: AC1 (database side), AC12

### Step 5 — Dish edits and the cook
- Scope: backend (+ shared types and SDK)
- What: `DishManagementService` — create (with `categoryId`), list (`inCategory`),
  deleted list, texts, price, show and hide, delete and bring back;
  `StaffDishController`; `showOrHideDishPolicy`; history.
- Verify: integration tests — 400 for a price of -1, 10 000 001 and 1.5 and each bad
  text; `🍔` refused, `Бургер 1/2` saved; the cook shows and hides a dish and gets 403 on
  every other edit; the accountant 403 everywhere; spec AC21 (dish deleted, another takes
  its place, brought back at 2 and 4).
- AC: AC1 (dishes), AC8, AC10 (spec AC21), AC12, AC13 (dishes)

### Step 6 — Dishes in categories
- Scope: backend (+ SDK)
- What: put in, take out, move — `StaffCategoryDishController`; category delete and
  restore with its dishes (numbered again in old order).
- Verify: integration tests — a dish in two categories moved in one keeps the other;
  five dishes, moves to 9 and 0; spec AC22 (one dish under "No category" via the list
  while the category is deleted, the other stays in its other category; both back in old
  order).
- AC: AC2 (dishes), AC9, AC10 (spec AC22)

### Step 7 — Component variants
- Scope: migration, backend (+ shared types)
- What: migration for `component_variants`; the `component-variant` module with the
  defaults and `findChosenVariants()`; both home pages carry `componentVariants`; module
  description.
- Verify: integration tests — a restaurant with no row gets five `standard`; a row for
  one kind (written by the test as the owner) replaces only that kind.
- AC: AC11 (home pages)

### Step 8 — Reading one menu
- Scope: backend (+ shared types and SDK)
- What: `Clock`; `time-window.ts`; `?slug=` on both `list` routes; the guest menu and the
  staff menu with `hiddenFromGuestsBecause` and `componentVariants`.
- Verify: unit tests of `isInTimeWindow` and `timeOfDayIn` (edges, across midnight,
  Yerevan); integration tests with `Clock` replaced — spec AC6 at 07:30, 11:30, 23:00,
  01:00; spec AC8; spec AC9 and AC10; an empty published menu → 200 with no categories;
  unpublished or deleted menu, unpublished restaurant → 404 for the guest, 200 marked for
  staff; accountant 403 on the staff menu; another restaurant's slug → 404; variants on
  both.
- AC: AC3, AC5, AC6, AC7, AC8 (staff menu), AC11 (menus), AC12

### Step 9 — Demo's menus in the seed
- Scope: backend (seed)
- What: Demo's menus, published, every text in Armenian, English and Russian, prices in
  AMD, found by a unique key before being created, so the seed is safe to run again:
  - **Main menu** (`main`, now published) — Breakfast (window 08:00–12:00), Salads, Hot
    dishes, Desserts, Drinks;
  - **Bar** (`bar`) — Drinks, Cocktails (window 18:00–02:00), Snacks, and Breakfast
    hidden in this menu;
  - **Hotel** (`hotel`) — Breakfast with its own window there, 07:00–11:00;
  - Drinks in two menus; Khachapuri in Hot dishes and Snacks; Khash hidden; "Seasonal"
    holding only Khash; "Kids menu" in no menu; "Chef's special" in no category; "Old
    burger" deleted; one dish named only in Armenian; three or four dishes in every other
    category. The full list of names and prices is written in this step and shown to the
    developer before it is committed.
- Verify: `yarn workspace backend prisma db seed` twice — no error, nothing doubled; the
  seed test reads Demo's guest and staff menus and finds each case above.
- AC: — (spec FR35)
