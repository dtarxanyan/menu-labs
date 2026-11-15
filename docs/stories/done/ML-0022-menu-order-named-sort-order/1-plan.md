# Plan: ML-0022 A menu's place in order is named sort order, not position

## Acceptance criteria

- [x] AC1 — GIVEN menus with their places in order, WHEN the migration runs, THEN each keeps its place, now in `sort_order`, and no column `position` is left on `menus`
- [x] AC2 — GIVEN five menus, WHEN one is moved with `PUT /api/menus/:id/sort-order` to 9 and another to 0, THEN the first is last and the second first, and the staff home page answers each menu's `sortOrder`
- [x] AC3 — GIVEN the backend, the shared SDK and the docs, WHEN they are searched for a menu's order named `position`, THEN none is left; the word stays only for the kitchen station of the glossary

## Needs your OK (not asked before)

- **The migration renames, never drops**: `ALTER TABLE "menus" RENAME COLUMN "position"
  TO "sort_order"`, and the `CHECK` `menus_position_from_one` → `menus_sort_order_from_one`
  — written by hand: `prisma migrate diff` would drop the column and add a new one,
  losing every value. Checked after with `migrate diff` showing no drift.
- **History rows already written keep `position`** in their JSON: they record the rows
  as they were then. Only new rows say `sortOrder`.
- **What stays `position`, as history or another meaning**: the migrations already
  applied (`…_add_menus`), the archived ML-0015 story, the changelogs of the specs, the
  kitchen station (PRD, glossary, SPEC-0002 §4), and the shadcn `select.tsx`'s `position`
  — Radix's own prop for where a dropdown opens, which shadcn's files keep. The search of
  AC3 leaves these out. The page's word is "sort order" too: SPEC-0002 1.6, a note in
  ADR-0023, ML-0016 and ML-0020 reworded (developer, 2026-11-15).
- **Names in the code**: `MenuRepository.setPosition` → `setSortOrder`,
  `shiftPositions` → `shiftSortOrders`; `MoveMenuRequest.sortOrder`; the field
  `sortOrder` in `StaffMenu`; the controller method stays `move` (action `menu.move`).
- **AC3 is checked by a search, not a test**: one `git grep` in the Verify step, its
  output in the report. No pattern exists for a test that reads source files, and the
  rename is checked once, not on every run.

## Design (LLD)

- **Components / classes:** `schema.prisma` (`Menu.sortOrder @map("sort_order")`);
  `src/menu/` — repository, service, controller, `MoveMenuRequest`;
  `code/shared/src/api/menus/` — `StaffMenu.sortOrder`, `MoveMenuRequestBody.sortOrder`,
  `menus.move` to `/menus/:id/sort-order`; the seed.
- **Key signatures:**
  ```ts
  MenuRepository.setSortOrder(menuId: string, sortOrder: number): Promise<Menu>;
  MenuRepository.shiftSortOrders(range: { from: number; to?: number }, step: 1 | -1): Promise<void>;
  // PUT /api/menus/:id/sort-order  body { sortOrder }  → 204
  ```
- **Flow:** unchanged — only the names.
- **Data:** one migration, `<timestamp>_rename_menus_position_to_sort_order` — the
  column and its `CHECK` renamed; nothing else.

## Steps

### Step 1 — The rename, in the database, the code and the SDK
- Scope: migration, backend, shared
- What: the migration; `schema.prisma`; the `menu` module; the seed; the shared types and
  `menus.move`; every test that names it.
- Verify: integration — a database migrated to just before keeps each menu's place in
  `sort_order` and has no `position` (AC1, as `restaurant-settings.spec.ts` does); the
  move test on `/sort-order` with `{ sortOrder }`, the staff home page answering
  `sortOrder` (AC2); `prisma migrate diff` shows no drift; shared SDK test on the new path;
  `yarn nx run-many -t typecheck lint test` and the integration suite green.
- AC: AC1, AC2

### Step 2 — Docs, and the search
- Scope: docs
- What: `nest-dev.md` (Order among siblings, Data Access), `data-model.md`,
  `api-contracts.md`, the `menu` module doc.
- Verify: `git grep -n -i position -- code/backend/src code/backend/prisma/schema.prisma
  code/backend/prisma/seed.ts code/backend/tests code/shared/src/api code/shared/tests
  docs/architecture/data-model.md docs/architecture/api-contracts.md
  docs/architecture/modules docs/specs/SPEC-0002-menu-display-and-editing.md
  docs/stories/ML-0016-categories-and-dishes-api docs/stories/ML-0020-edit-mode-order-and-delete
  .claude/agents` shows only the kitchen station and changelog lines (AC3).
- AC: AC3

## Risks

- **A database where ML-0015's migrations ran** (local, tests): the rename runs as the
  next migration; nothing is lost. On AWS the same, once deployed.
