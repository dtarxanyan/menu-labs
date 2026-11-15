---
story: ML-0015
spec: SPEC-0002
started: 2026-11-15
last_updated: 2026-11-15
---

# Report: ML-0015 The restaurant's settings and its menus, in the API

<!-- Who writes what:
     Frontmatter, Workflow phase, the Plan steps rows, and the "Blocked on:" line
       → the `flow` skill, and nobody else
     Plan steps ticks and Step notes → `implement`
     Deviations → whichever skill deviated
     Open issues → whichever skill found the issue -->

## Workflow phase

| Phase | Status |
|-------|--------|
| Implement | 🚫 |
| Review | — |
| Test | — |
| Document | — |

_⏳ = current phase · ✅ = complete · — = not started · 🚫 = blocked (see Open issues)_

## Plan steps

| Step | Title | Implemented | Verified |
|------|-------|:-----------:|:-------:|
| 1 | The restaurant's settings | ✅ | ✅ |
| 2 | Menu tables, "Main menu" for existing restaurants | ✅ | ✅ |
| 3 | Soft delete, like Eloquent | ✅ | ✅ |
| 4 | Slug helpers, `@RequestLanguage()`, `@CurrentAction()`, the history module | ✅ | — |
| 5 | Menus: create, texts, "Main menu" at sign-up | — | — |
| 6 | Reading: the guest's and the staff's home page, the deleted list | — | — |
| 7 | Order, publishing, delete and restore; the restaurant's publishing | — | — |
| 8 | SDK, `Accept-Language`, docs | — | — |

_Implemented = Claude completed code generation for this step._
_Verified = developer reviewed, ran checks, and confirmed the step is done._

## Step notes

### Step 1 — The restaurant's settings
Notes: Migration `20261114214815_add_restaurant_settings` — enum `language`; the four
columns added empty, filled for existing rows, then `NOT NULL`, no default; `CHECK`
`restaurants_currency_iso_4217`. `RestaurantService.createRestaurant` sets them from named
constants. The seed creates Demo with them and publishes Demo on every run — the
migration leaves every restaurant unpublished, Demo on a developer's database included.
Tests: sign-up stores the four values (AC1); a database migrated up to just before this
migration gets them filled for an existing restaurant and then requires them; `amd`,
`AMDX`, `AM`, `A1D` refused as currency; `fr` refused as language; the seed publishes
Demo, again after it is unpublished. Every test that inserts a restaurant itself now
passes the settings — `testRestaurantSettings` and `testRestaurantSettingsSql` in
`tests/support/test-data.ts`. Data model row updated. Backend typecheck, lint, unit (200)
and integration (253) green.

### Step 2 — Menu tables, "Main menu" for existing restaurants
Notes: Migration `20261114230000_add_menus` — `menus`, `menu_translations`,
`menu_history`; each tied to its restaurant by (`restaurant_id`, `partner_id`) — for which
`restaurants` gets unique (`id`, `partner_id`) — and translations to their menu by
(`menu_id`, `restaurant_id`); `CHECK` `menus_position_from_one`; the restaurant-owned
policy on all three; grants `menus` S/I/U, `menu_translations` S/I/U/D, `menu_history`
S/I; "Main menu" with its three translations for every existing restaurant, no history.
The SQL came from `prisma migrate diff`: `migrate dev` refuses to run without a terminal
when it has a warning to confirm (the new unique key). No drift after. Models and
`scoped-models.ts` (all three restaurant-owned). The seed gives Demo "Main menu" when it
has none — on a fresh database Demo is created after the migrations. `removeTestPartner`
removes history, translations and menus first. Tests:
`tests/integration/database/menu-tables.spec.ts` — the policy shows only the
restaurant's own rows of each table, none with only a partner or no context (AC9); RLS
forced on all three; the grants; a translation for another restaurant's menu and a menu
in another partner than its restaurant's refused; a deleted menu's slug stays taken
(AC4); a position below 1 and a second translation in one language refused; a database
migrated to just before gets "Main menu" in three languages and no history (AC1); the
seed gives Demo one "Main menu", also when run twice. Data model: the Menu section lists
the three tables. Backend typecheck, lint, unit (200) and integration (266) green.

### Step 3 — Soft delete, like Eloquent
Notes: `src/database/soft-delete.extension.ts` — `addSoftDeleteToCall` (reads, updates and
upserts get `deletedAt: null` AND-ed on unless the `where` names `deletedAt` at any depth
of AND/OR/NOT; `delete` → `update`, `deleteMany` → `updateMany`, marking `deletedAt`;
creates untouched; an unknown operation refused) and `createSoftDeleteExtension`, which
calls the converted operation afresh through `PrismaService.client`, so it gets the
scope and the open unit of work. `softDeletedModels` = `Menu` in `scoped-models.ts`.
Applied **before** the scope extension: the other way round the converted call started
inside the scope's batch transaction and hung. Tests: unit
`tests/unit/database/soft-delete.extension.spec.ts` (22); integration
`tests/integration/database/soft-delete.extension.spec.ts` — a delete keeps the row
marked; hidden from `findMany`, `findUnique`, `count`; an update of a deleted row
changes nothing; listed and brought back by naming `deletedAt` (AC4, the mechanism);
another restaurant's menu untouched by a delete; a delete inside a failed unit of work
undone; a translation (not soft-deleted) really removed. Docs: `nest-dev.md` (order and
relations), the `database` module doc. Backend typecheck, lint, unit (222) and
integration (273) green.

### Step 4 — Slug helpers, `@RequestLanguage()`, `@CurrentAction()`, the history module
Notes: `slugBase`, `slugCandidate` and `transliterate` moved to `src/common/slug.ts` and
`src/common/transliteration.ts` unchanged (the `restaurant` fallback for a name with no
letters included); `reservedSlugs` to `src/restaurant/reserved-slugs.ts`, its test to
`tests/unit/restaurant/reserved-slugs.spec.ts`. `src/common/request-language.decorator.ts`
— `requestLanguageOf(header)` and `@RequestLanguage()`: the first tag, in the order
written, whose primary language is in the `language` enum. `src/rbac/current-action.decorator.ts`
— `@CurrentAction()` from `actionNameOf(class, handler)`, as the guard; its first use and
test come in Step 5 (the history row names `menu.create`). `src/menu-history/` — module,
`MenuHistoryService.record`, `Editor`, `HistoryRecords`, repository by token. Tests: unit
`tests/unit/common/request-language.decorator.spec.ts` (8), the slug tests moved;
integration `tests/integration/menu-history/menu-history.service.spec.ts` — one row with
the editor, the action and both sides in the restaurant in scope (AC8, the mechanism);
nothing after a rollback; another restaurant of the partner in scope gets it. Docs: the
`menu-history` module doc and index row; `restaurant` and `rbac` module docs. Backend
typecheck, lint, unit (230) and integration (276) green.

### Step 5 — Menus: create, texts, "Main menu" at sign-up
Notes:

### Step 6 — Reading: the guest's and the staff's home page, the deleted list
Notes:

### Step 7 — Order, publishing, delete and restore; the restaurant's publishing
Notes:

### Step 8 — SDK, `Accept-Language`, docs
Notes:

## Deviations
- **Step 1 — one migration per step**, not one for the story: this one adds the
  restaurant's settings; the menu tables come in Step 2's own. Each step then migrates
  and verifies on its own.
- **Step 1 — every test that inserts a restaurant itself changed** (nine places), not
  only the test helper the plan named: with no default in the database, each insert must
  pass the four settings.
- **Step 2 — the seed gives Demo "Main menu".** The plan expected the migration to; on a
  fresh database the seed creates Demo after the migrations, so it adds the menu when
  Demo has none.
- **Step 2 — `restaurants` gets unique (`id`, `partner_id`)**, the target of the
  restaurant-owned tables' composite keys; not named in the plan.

## Open issues
- **Names allow any character** (found in Step 4, developer's decision 2026-11-15): a name
  with no letter or digit (`🍔🍔`) gets an empty slug, and SPEC-0001 turns it into
  `restaurant` — wrong for a menu. The developer chose one rule for every name, menu and
  restaurant: Latin, Cyrillic and Armenian letters, digits, space and `& ' - . , ( )`,
  at least one letter or digit; no `restaurant` fallback. The sign-up change goes into
  this story, as a new step before Step 5.

Blocked on: needs spec and plan revision — the developer runs `/spec SPEC-0001` (FR2,
FR4, AC4) and `/spec SPEC-0002` (FR7), then `/plan ML-0015` for the new step. Step 4
still waits for the developer's check.
<!-- If a phase is blocked, it is marked 🚫 above and a "Blocked on: <what>" line sits
     here, so a later session resumes waiting on the human instead of re-attempting
     the work. -->
