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
| Implement | ✅ |
| Review | ✅ |
| Test | ✅ |
| Document | ✅ |

_⏳ = current phase · ✅ = complete · — = not started · 🚫 = blocked (see Open issues)_

## Plan steps

| Step | Title | Implemented | Verified |
|------|-------|:-----------:|:-------:|
| 1 | The restaurant's settings | ✅ | ✅ |
| 2 | Menu tables, "Main menu" for existing restaurants | ✅ | ✅ |
| 3 | Soft delete, like Eloquent | ✅ | ✅ |
| 4 | Slug helpers, `@RequestLanguage()`, `@CurrentAction()`, the history module | ✅ | ✅ |
| 5 | Names: the character rule, sign-up, placeholders | ✅ | ✅ |
| 6 | Menus: create, texts, "Main menu" at sign-up | ✅ | ✅ |
| 7 | Reading: the guest's and the staff's home page, the deleted list | ✅ | ✅ |
| 8 | Order, publishing, delete and restore; the restaurant's publishing | ✅ | ✅ |
| 9 | SDK, `Accept-Language`, docs | ✅ | ✅ |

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

### Step 5 — Names: the character rule, sign-up, placeholders
Notes: `src/common/name-characters.decorator.ts` — `hasNameCharacters` (every character an
Armenian, Russian or Latin letter — a–z under its marks — a digit, a space or one of
`& ' - . , ( ) « » “ ” " ’ –`, composed first; and at least one character that gives the
slug a letter or digit) and `@NameCharacters()`, constraint `invalidCharacters`, empty
left to `required`; on `SignUpRequest.restaurantName`. `slugBase` throws for a name with
no slug instead of answering `restaurant`. `partners`: the same rule in
`forms/field-rules.ts` (the soft sign is the one letter that gives nothing), the code in
`FieldErrorCode`, the sign-up schema refuses with it; `fieldErrors.invalidCharacters` in
`intl/common`, the placeholders of SPEC-0001 FR23 in `intl/signup` and `intl/login`, on
every field of both forms. Tests: backend unit `tests/unit/common/name-characters.decorator.spec.ts`,
the slug test (AC11 names, the throw); integration — sign-up's validation table gets
"🍔🍔" and "!!!" → `invalidCharacters`, nothing created; `RestaurantService`'s slug test
with the AC11 names (AC11). `partners` unit — `tests/unit/forms/field-rules.spec.ts` (the
backend's cases), the sign-up form refuses "🍔🍔" and "!!!" with the text (AC11), both
forms show their placeholders in hy, en, ru (AC12). Docs: `nest-dev.md` (our
decorators; a constraint named after its code), `react-dev.md` (the code), the
`restaurant` module doc. Typecheck, lint, unit (backend 252, partners 81) and
integration (278) green.

### Step 6 — Menus: create, texts, "Main menu" at sign-up
Notes: `src/menu/` — `MenuController` (`create`, `findTexts`, `saveTexts`,
`removeTexts`), `MenuService`, `MenuRepository` (`findMenu` with its translations through
the relation, `countMenus`, `listTakenSlugs` with deleted menus by naming `deletedAt`,
`createMenu`), `MenuTranslationRepository` (`createTranslations`, `saveTranslation` as an
upsert, `deleteTranslation`); DTOs `MenuTextFields` (trimmed name 1–120 with
`@NameCharacters()`, description ≤ 500, of spaces → none), `CreateMenuRequest`,
`SaveMenuTextsRequest`, `MenuTextsParams`; `IdParams` in `src/common/dto/`. A new menu is
last, not published, its texts in the restaurant's language, its slug `-2`, `-3` past the
taken ones. History: create → before `{}`, after the menu and its translation; a save →
the language's row before and after; a removal → the row before, `{}` after.
`createMainMenu` at sign-up, the new restaurant in scope, no history.
`RestaurantService.findRestaurantSettings`; `editMenuPolicy`, `readFullMenuPolicy` and
four config entries; `MenuModule` imported by `auth` and `AppModule`. Shared:
`LanguageCode` (`api/language.ts`), `menus/menus-types.ts`. Tests: integration
`tests/integration/menu/menu-texts.spec.ts` (22) — create, last, hy texts; "Café" →
`cafe`, `bar-2` within a restaurant, `bar` in another (AC10); 400s for no name, spaces,
121 characters, "Бар!", 501-character description, a save with no name or "Бар!", `fr`
(AC2, AC10); an admin creates; a cook and an accountant 403 on all four (AC7); the
history of a create and of two renames by two people (AC8); the repository turns a
taken slug into `MenuAddressTakenError` (`prisma-menu.repository.spec.ts`); the slug kept on rename
(AC3); every filled language read; removing a language, the restaurant's refused; 404 for
another restaurant's, a deleted and an unknown menu (AC9). Sign-up: one unpublished
"Main menu" at `main` in three languages, no history (AC1). Docs: the `menu` module doc
and index row; `rbac`, `restaurant`, `auth` module docs. Typecheck, lint, unit (backend
252) and integration (302) green.

### Step 7 — Reading: the guest's and the staff's home page, the deleted list
Notes: `MenuController.listForGuests` (`GET /api/menus`, on the public list for
restaurant addresses), `listForStaff` (`GET /api/menus/staff`, `readFullMenuPolicy`),
`listDeleted` (`GET /api/menus/deleted`, `editMenuPolicy`), each with
`@RequestLanguage()`. `MenuService` picks one language's row for name and description
together: the one asked for, else the restaurant's; a menu with neither is a bug and
throws. A restaurant not published → `NotFoundError`, the body of an unknown address.
`MenuRepository.listMenus({ onlyPublished })` by position, `listDeletedMenus()` by
`deletedAt`, the last first — the plan named no order. Shared: `GuestMenusData`,
`StaffMenu`, `StaffMenusData`, `DeletedMenusData`. Tests: integration
`tests/integration/menu/menu-home.spec.ts` (12) — the guest sees only published menus in
order, an empty list when none (AC6); an unpublished restaurant answers the unknown
address's 404, the staff home page marks it not published (AC5); `Accept-Language: en`
gives English where filled, the restaurant's language elsewhere, name and description
from one language; closed on the partner's domain; the cook reads the staff home page,
the accountant 403, both 403 on the deleted list (AC7); the deleted list with its dates.
The allowed-actions test lists `menu.listForStaff` and `menu.listDeleted`. Docs: the
`menu` module doc. Typecheck, lint, unit (backend 252) and integration (314) green; the
route tests (closed by default, every route has a policy) pass.

### Step 8 — Order, publishing, delete and restore; the restaurant's publishing
Notes: `MenuController` `move` (`PUT /api/menus/:id/position`, `MoveMenuRequest` — a
required whole number), `publish`, `unpublish`, `delete`, `restore`; `MenuService.move`
(clamped to 1…count, the menus between shifted by one), `setPublished`, `delete` (soft,
keeps its position and slug, the ones after move up), `restore` (at its old position or
last, the ones from there move down); `MenuRepository` `findDeletedMenu`, `setPosition`,
`setPublished`, `deleteMenu` (through the extension), `restoreMenu` (names `deletedAt`).
`RestaurantController` (`POST /api/restaurant/publish`, `…/unpublish`) and
`RestaurantService.setPublished`, the restaurant in scope, its row before and after in
`menu_history` under `restaurants`; `RestaurantModule` imports `MenuHistoryModule` and is
in `AppModule`. Every change records each row it changed; publishing what already is, or
moving to the same place, changes nothing and records nothing. Seven config entries, all
`editMenuPolicy`. Shared: `MoveMenuRequestBody`. Tests: integration
`tests/integration/menu/menu-order-and-publishing.spec.ts` (15) — five menus, one to 9
last, one to 0 first; a move records every shifted row; a fraction, none or text → 400
on `position`; a deleted menu's slug stays taken (`bar-3` next) and comes back with it at
its old place (AC4); restored last when fewer are left; delete takes it off the guest's
page and lists it as deleted; 404 to delete a deleted or restore a live menu; publish and
unpublish a menu and the restaurant — the guest page follows, history kept; no history
when nothing changes; a cook and an accountant 403 on each (AC7); 404 at another
restaurant, the menu untouched (AC9). The allowed-actions test lists the seven new
actions. Docs: `menu`, `restaurant`, `rbac` module docs. Typecheck, lint, unit (backend
252) and integration (329) green.

### Step 9 — SDK, `Accept-Language`, docs
Notes: `code/shared/src/api/menus/menus-api.ts` — `api.menus.getGuestMenus`,
`getStaffMenus`, `getDeletedMenus`, `getTexts`, `create`, `saveTexts`, `removeTexts`,
`move`, `publish`, `unpublish`, `delete`, `restore`; `restaurant/restaurant-api.ts` —
`api.restaurant.publish`, `unpublish`; `HttpMethod` takes `PUT` and `DELETE`;
`createApiClient({ …, language })` sends `Accept-Language` only when given. The fake
clients of `admin` and `partners` have both groups. Tests: shared unit
`tests/unit/api/menus/menus-api.spec.ts` (each function, its method and path),
`restaurant/restaurant-api.spec.ts`, `client.spec.ts` — the header with `language`, none
without, a `PUT` and a `DELETE` with a 204. Docs: `api-contracts.md` — texts in one
language, the menu and restaurant endpoints with their shapes; a note in ADR-0021 (its
old lines left as they were, not reformatted). Typecheck, lint and unit green in all five
projects (shared 36, backend 252, partners 81, admin 40).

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
- **Re-plan, 2026-11-15 — names.** Implementing Step 4 found that a name with no letter
  or digit gets the slug `restaurant`, wrong for a menu. The developer set one rule for
  names (SPEC-0001 1.12, SPEC-0002 1.4) and placeholders on every field; the story gained
  AC10–AC12 and `code/partners/` in its scope; a new Step 5 was planned, the old Steps 5–8
  became 6–9.

- **Step 6 — two menus created at the same moment with one slug**: the second gets 409
  `menuAddressTaken` (`MenuAddressTakenError`, a new code in `ApiErrorCode`), not
  retried — the developer's choice, like a restaurant's `restaurantAddressTaken`. Not in
  the plan or the spec; the spec's §11 could name it at Document.
- **Step 6 — the code of removing the restaurant's language** is `required` on
  `language`: the plan said 400 without a code; the restaurant's language is the one
  required (spec FR8).
- **Step 6 — a save's history holds only the translation row it changed**, not the menu
  row as well: nest-dev keeps every changed row, and the menu row does not change.
- **Step 6 — `trimmed` moved to `src/common/trimmed.ts`**, used by sign-up and the menu
  DTOs, instead of a second copy.
- **Step 6 — `tests/support/staff-sign-in.ts`** (`accessTokenAt`), a sign-in helper for the
  menu tests; the ML-0014 tests keep their own copies.
- **Step 6 — the allowed-actions test** lists the four new menu actions of the Owner.
- **Step 6 — the sign-up test's `// AC3` mark** moved back onto the 409 test: Step 1 had
  put the settings test under it.

- **Step 8 — publishing the restaurant is kept in `menu_history`**, its row under
  `restaurants`: the plan said "history for each" without naming where; the history is
  the menu's, and publishing the restaurant is an edit of the menu (FR28).
- **Step 8 — a change that changes nothing records no history**: publishing a published
  menu or restaurant, moving to the same place.

- **Review — four findings.** (1) HIGH, skipped by the developer as not happening in
  practice: two edits of one restaurant's menus at the same moment can give two menus
  one position, or leave a gap, since each reads the positions before writing them; no
  lock is taken. Known and accepted, not fixed. (2) LOW, fixed (Step 6): `removeTexts`
  looks for the menu before checking the language, so a menu not here is 404 in every
  language; the 404 test covers it. (3) LOW, fixed (Step 6): `MenuService.findTexts`
  returns the shared `LocalizedTexts` instead of a copy of it. (4) fixed (Step 8):
  `move`, `delete` and `restore` shift the other menus with one `updateMany` and read the
  rows back once, instead of an `UPDATE` per row — `MenuRepository.shiftPositions`; the
  rule "never write rows one at a time in a loop" added to `nest-dev.md`, Data Access, at
  the developer's demand. Backend typecheck, lint, unit (252) and integration (329)
  green after.

- **Document — the word "position"**: the glossary's Position is a kitchen station; the
  code's `menus.position` (and `nest-dev.md`, Order among siblings) is a menu's place in
  order. The developer chose to rename the order in the code — `sort_order` /
  `sortOrder` — in a story of its own before ML-0016; handed to that story, not open
  here. Also fixed: "Main menu" in the glossary, the seed's line in
  `local-development.md`; SPEC-0002 §11, §13, §14 updated through `/spec` (1.5).

## Open issues
_None yet._
<!-- If a phase is blocked, it is marked 🚫 above and a "Blocked on: <what>" line sits
     here, so a later session resumes waiting on the human instead of re-attempting
     the work. -->
