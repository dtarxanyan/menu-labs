# Plan: ML-0027 Areas and tables, in the API

## Acceptance criteria

- [ ] AC1 — GIVEN an area "Terrace" WHEN it is renamed "Garden" and given a menu THEN it reads back so; AND WHEN a second "Garden" is created THEN it is refused (spec AC1)
- [ ] AC2 — GIVEN an empty area WHEN it is deleted THEN it is gone; GIVEN an area with three tables, one with a menu of its own, WHEN it is deleted with where to and keep-or-take THEN the tables are there with the chosen menus and their codes and numbers unchanged, and the area is gone (spec AC2, AC3)
- [ ] AC3 — GIVEN tables 1 to 15 and table 15 deleted WHEN 1 table is created THEN it is 16, and no two tables of the restaurant ever share a number (spec AC4)
- [ ] AC4 — GIVEN the highest table 10 WHEN 5 are created in "Terrace" with the menu "Bar" THEN tables 11 to 15 are there, each with its own code and that menu; WHEN 0 or 101 are asked for THEN nothing is created; AND no route takes a table's name (spec AC5)
- [ ] AC5 — GIVEN a table with a menu of its own WHEN it is moved with keep, take or remove THEN its menu is as chosen; GIVEN one with none WHEN it is moved THEN it reads the new area's menu; its code never changes (spec AC6)
- [ ] AC6 — GIVEN a deleted table WHEN tables are created later THEN none gets its code or its number (spec AC7)
- [ ] AC7 — GIVEN areas created "Terrace" then "Hall", and tables 10, 2, 1 in "Hall" WHEN the list is read THEN "Terrace" comes first, tables with no area last, "Hall" lists 1, 2, 10, and each table carries its own menu or its area's, marked which (spec AC8, API side)
- [ ] AC8 — GIVEN a Cook or an Accountant WHEN they call any route of this story THEN they are refused with 403 (spec AC9, API side)
- [ ] AC9 — GIVEN two restaurants WHEN one's staff list, change or delete areas or tables THEN they never see or touch the other's; AND no table or area can point at another restaurant's area or menu (spec AC17)
- [ ] AC10 — GIVEN the seed has run twice WHEN Demo's areas and tables are read THEN they are "Hall" 1–6, "Terrace" 7–9, table 10 with no area and the menu "Bar", codes `demo01` … `demo10` (spec AC16, data side)

## Decisions taken while planning (developer, 2026-12-01)

1. **A new management module `spot-management`** — imports `spot`, `area`, `menu`,
   `restaurant`; `StaffAreaController` and `StaffSpotController` in its `staff/`. Plain
   modules `spot` and `area` (ADR-0027).
2. **A new policy `manageSpotsPolicy`** — the Owner or the Admin — in `src/rbac/policies.ts`;
   not `editMenuPolicy`, so tables can part from the menu later.
3. **The next number is the highest plus one**, deleted tables included, read and written
   in one unit of work; unique (`restaurant_id`, `number`). Two requests at once: the
   second gets **409 `spotNumbersTaken`** and nothing is made.
4. **A code is 6 characters of `23456789abcdefghjkmnpqrstuvwxyz`**; unique
   (`restaurant_id`, `code`); a clash is the same 409. Demo's `demo01` … `demo10` are
   outside the alphabet, so the database's check (and ML-0028's scan) takes lower-case
   letters and digits, 1 to 16.
5. **The routes** — as in the Design below. Deleting an area with tables is two calls
   (`move-spots`, then `DELETE`); "take the area's menu" and "remove it" both clear the
   table's own menu, so a move carries one flag, keep or not.
6. **An area's name** — trimmed, required, at most 120, `@NameCharacters()`; one language,
   no translations; unique ignoring letter case (`lower(name)`); **409 `areaNameTaken`**.
7. **`guests`' current table** — its column, and clearing it when a table is deleted, are
   ML-0028's (it decides where the current table lives). Here a table is only soft-deleted.
8. **No staff action history here** — ADR-0034 is accepted, but the developer chose to
   build this story first; ML-0032 adds the rows to every writing route made before it.
9. **`texts-to-show.ts` moves to `src/common/`**, so `spot-management` names menus in the
   page's language as `menu-management` does.

## Design (LLD)

- **Components / classes:**
  - `prisma/schema.prisma` — models `Area` (`@@map("areas")`) and `Spot`
    (`@@map("spots")`); relations on `Restaurant` and `Menu`.
  - `src/database/scoped-models.ts` — `Area`, `Spot`: `restaurantOwned`; `Spot` in
    `softDeletedModels`.
  - `src/area/` (plain) — `area.module.ts`, `area.repository.ts` (interface + token),
    `prisma-area.repository.ts`; `errors/area-name-taken.error.ts`.
  - `src/spot/` (plain) — `spot.module.ts`, `spot.repository.ts`,
    `prisma-spot.repository.ts`, `spot-code.ts` (the alphabet, the length, `newSpotCode()`
    with `crypto.randomInt`), `errors/spot-numbers-taken.error.ts`.
  - `src/menu/menu.repository.ts` — `listMenusByIds(menuIds)`: those menus with their
    texts, deleted ones included (a deleted menu a table still names is shown, spec §11).
  - `src/common/texts-to-show.ts` — moved from `menu-management`, unchanged.
  - `src/spot-management/` (management) — `spot-management.module.ts`,
    `spot-management.service.ts` (`SpotManagementService`), `errors/area-has-spots.error.ts`,
    `staff/staff-area.controller.ts`, `staff/staff-spot.controller.ts`, `staff/dto/…`.
  - `src/rbac/policies.ts` — `manageSpotsPolicy`; `src/app/route-policies.ts` — one entry
    per route; `src/app/app.module.ts` — imports `SpotManagementModule`.
  - `code/shared/src/api/` — `spots/spots-types.ts` (every request and answer),
    `staff/spots-api.ts`, `staff/areas-api.ts`, the client's `api.staff.spots` and
    `api.staff.areas`; `errors.ts` gains `spotNumbersTaken`, `areaNameTaken`,
    `areaHasSpots`.
- **Endpoints** (Owner and Admin, `manageSpotsPolicy`; 401, 403, 400 naming each failing
  field; an area, a table or a menu that is unknown, deleted or another restaurant's is
  404 `notFound`):

  | Route | Body | Answer |
  |---|---|---|
  | `GET /api/staff/spots` | — | 200 `{ areas: [{ id, name, menu, spots }], spotsWithoutArea }` — areas by creation, tables by number; a table `{ id, number, menu, menuFrom: 'spot' \| 'area' \| null }`; a menu `{ id, name, slug } \| null`, its name in `Accept-Language`, else the restaurant's |
  | `POST /api/staff/areas` | `{ name, menuId? }` | 201 `{ id }`; 409 `areaNameTaken` |
  | `PUT /api/staff/areas/:id/name` | `{ name }` | 204; 409 `areaNameTaken` |
  | `PUT /api/staff/areas/:id/menu` | `{ menuId }` | 204 |
  | `DELETE /api/staff/areas/:id/menu` | — | 204 |
  | `POST /api/staff/areas/:id/move-spots` | `{ areaId: uuid \| null, keepOwnMenus: boolean }` | 204 |
  | `DELETE /api/staff/areas/:id` | — | 204; 409 `areaHasSpots` while a live table is in it |
  | `POST /api/staff/spots` | `{ quantity: 1–100, areaId?, menuId? }` | 201 `{ spots: [{ id, number }] }`; 409 `spotNumbersTaken` |
  | `PUT /api/staff/spots/:id/menu` | `{ menuId }` | 204 |
  | `DELETE /api/staff/spots/:id/menu` | — | 204 |
  | `PUT /api/staff/spots/:id/area` | `{ areaId: uuid \| null, keepOwnMenu: boolean }` | 204 |
  | `DELETE /api/staff/spots/:id` | — | 204, soft delete |

- **Key signatures** (`SpotManagementService`):
  `list(language?)`, `createArea({ name, menuId? })`, `renameArea(areaId, name)`,
  `setAreaMenu(areaId, menuId | null)`, `moveAreaSpots(areaId, { areaId, keepOwnMenus })`,
  `deleteArea(areaId)`, `createSpots({ quantity, areaId?, menuId? })`,
  `setSpotMenu(spotId, menuId | null)`, `moveSpot(spotId, { areaId, keepOwnMenu })`,
  `deleteSpot(spotId)`.
- **Flow:**
  1. *Create tables* — in a unit of work: check the area and the menu are live in this
     restaurant (404); read the highest number, deleted included; make `quantity` codes;
     `createMany` the rows numbered on from it; read them back by number. A unique clash
     on the number or the code → `SpotNumbersTakenError`.
  2. *Move a table* — check the target area (404); one update: the area, and the own menu
     cleared unless `keepOwnMenu`.
  3. *Move an area's tables* — check both areas; one `updateMany` over the area's live
     tables: the area, and the own menus cleared unless `keepOwnMenus`.
  4. *Delete an area* — in a unit of work: a live table in it → `AreaHasSpotsError`; its
     deleted tables lose the area (one `updateMany`); the area is deleted.
  5. *List* — the areas (by `created_at`, then `id`) and the live tables (by number) of
     the restaurant; the menus they name, by `listMenusByIds`, deleted ones too; a table's
     menu is its own, else its area's, with `menuFrom` saying which.
- **Data** — one migration, `add_areas_and_spots` (`migrate diff`, then the hand-written
  part, as in ML-0026):
  - `areas` — `id`, `partner_id`, `restaurant_id` (defaults from the context), `name text`,
    `menu_id uuid NULL`, timestamps. (`restaurant_id`, `partner_id`) → `restaurants`;
    (`menu_id`, `restaurant_id`) → `menus` (`id`, `restaurant_id`). Unique index
    `areas_restaurant_id_lower_name_key` on (`restaurant_id`, `lower(name)`), hand-written.
    Unique (`id`, `restaurant_id`), for `spots`. RLS `ENABLE` + `FORCE`, the
    restaurant-owned policy; `SELECT, INSERT, UPDATE, DELETE` to `menulabs_app`.
  - `spots` — `id`, `partner_id`, `restaurant_id`, `number integer` CHECK `>= 1`,
    `area_id uuid NULL`, `menu_id uuid NULL`, `code text` CHECK `~ '^[a-z0-9]{1,16}$'`,
    `deleted_at`, timestamps. (`area_id`, `restaurant_id`) → `areas` (`id`,
    `restaurant_id`); (`menu_id`, `restaurant_id`) → `menus`. Unique (`restaurant_id`,
    `number`) and (`restaurant_id`, `code`) — plain, so deleted tables keep holding them.
    RLS as above; `SELECT, INSERT, UPDATE` — no `DELETE`: tables are soft-deleted.
  - A menu is never removed by the API (soft-deleted), so neither key needs an
    `ON DELETE`; the seed removes Demo's tables and areas before its menus.

## Steps

### Step 1 — The `areas` and `spots` tables
- Scope: migration
- What: the migration and `schema.prisma` of the Data section; `scoped-models.ts`;
  `data-model.md` (`areas`, `spots`: built).
- Verify: a second `migrate diff` is empty; a new
  `tests/integration/database/areas-and-spots.spec.ts` proves: a second area name equal
  but for letter case refused; a number or a code taken by a deleted table refused; a
  table or an area pointing at another restaurant's menu, or a table at another
  restaurant's area, refused; a code with a capital or a dash refused; the API's role
  cannot delete a table; one restaurant's scope sees only its own areas and tables,
  through the policy and through the application. Every existing suite passes.
- AC: AC1 (the name rule), AC3, AC6, AC9 (database side)

### Step 2 — The plain modules `area` and `spot`; menus by id; the text helper in `common`
- Scope: backend
- What: `src/area/`, `src/spot/` with their repositories, errors and `spot-code.ts`;
  `MenuRepository.listMenusByIds`; `texts-to-show.ts` moved to `src/common/` and the three
  menu services' imports changed; module descriptions `area` and `spot`, and their rows in
  `modules/README.md`.
- Verify: a unit test of `newSpotCode` (six characters, all from the alphabet); integration
  tests of the repositories — the highest number with deleted tables counted, a clash
  turned into `SpotNumbersTakenError`, an area name clash into `AreaNameTakenError`,
  `listMenusByIds` returning a deleted menu; every existing suite passes.
- AC: AC3, AC6 (repository side)

### Step 3 — `spot-management`: the list and the tables' routes
- Scope: backend
- What: the module, its service's `list`, `createSpots`, `setSpotMenu`, `moveSpot`,
  `deleteSpot`; `StaffSpotController`; `manageSpotsPolicy` and the route-policy entries;
  the shared types, the SDK's `api.staff.spots` and the error code `spotNumbersTaken`; the
  module's description and row; `api-contracts.md` (the tables' routes).
- Verify: `tests/integration/spot-management/staff-spots.spec.ts` (supertest) — tables 1–15
  with 15 deleted, one created is 16 (AC3); 5 in "Terrace" with "Bar" after 10 are 11–15
  with that menu and six-character codes, 0 and 101 refused with nothing made, no route
  takes a name (AC4); moving with keep and without, and a table with no menu of its own
  reading the new area's, code unchanged (AC5); a deleted table's number and code never
  given again (AC6); the list's order and `menuFrom` (AC7); a Cook and an Accountant get
  403 (AC8); another restaurant's table, area or menu is 404 and its tables never listed
  (AC9). The route tests pass with the new routes.
- AC: AC3, AC4, AC5, AC6, AC7, AC8, AC9

### Step 4 — `spot-management`: the areas' routes
- Scope: backend
- What: `createArea`, `renameArea`, `setAreaMenu`, `moveAreaSpots`, `deleteArea`;
  `StaffAreaController`; route-policy entries; `api.staff.areas`; the codes
  `areaNameTaken`, `areaHasSpots`; `api-contracts.md` (the areas' routes).
- Verify: `tests/integration/spot-management/staff-areas.spec.ts` — "Terrace" renamed
  "Garden" with a menu reads back so, a second "garden" is 409 (AC1); an empty area
  deleted at once, an area with three tables (one with its own menu) moved with keep and
  without then deleted, numbers and codes unchanged, a `DELETE` with a live table left is
  409 (AC2); the list after (AC7); Cook and Accountant 403 (AC8); another restaurant's area
  or menu 404 (AC9).
- AC: AC1, AC2, AC7, AC8, AC9

### Step 5 — Demo's areas and tables in the seed
- Scope: backend (seed)
- What: in `seed.ts`'s transaction for Demo, its tables and areas removed before its
  menus, then "Hall" (tables 1–6), "Terrace" (7–9), table 10 with no area and the menu
  "Bar", codes `demo01` … `demo10`, fixed ids; the codes written down in
  `.claude/local-development.md`.
- Verify: `seed.spec.ts` — after two runs Demo has exactly those areas, tables, numbers,
  codes and table 10's menu (AC10); every existing suite passes.
- AC: AC10

## Risks
- A table may name a menu deleted later: the list still shows it, by `listMenusByIds`
  (spec §11), but its link leads nowhere until the menu is brought back. The admin page
  (ML-0029) decides how it looks.
- Two people creating tables at the same second: the second gets 409 and tries again
  (decision 3).
