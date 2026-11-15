# Plan: ML-0015 The restaurant's settings and its menus, in the API

## Acceptance criteria

- [x] AC1 — GIVEN a restaurant signed up after this story, WHEN it is stored, THEN its time zone is `Asia/Yerevan`, its currency AMD, its language Armenian, it is not published, and it has one unpublished "Main menu" at `main` (spec AC1)
- [x] AC2 — GIVEN a menu with an empty or 121-character name, a 501-character description, or no name in the restaurant's language, WHEN it is saved, THEN it is refused with 400 naming each failing field (spec AC2)
- [x] AC3 — GIVEN a menu "Бар", WHEN it is renamed "Night bar", THEN its slug is `bar` before and after (spec AC3)
- [x] AC4 — GIVEN a deleted menu with the slug `bar`, WHEN a new menu "Bar" is created, THEN it does not get `bar`; AND WHEN the deleted one is brought back, THEN it has `bar` again (spec AC4)
- [x] AC5 — GIVEN a restaurant not published, WHEN the guest home page is read, THEN it answers as an unknown address does; AND the staff home page answers with the restaurant marked not published (spec AC11, API side)
- [x] AC6 — GIVEN a published restaurant with one published and one unpublished menu, WHEN the guest home page is read, THEN only the published menu is in it; AND GIVEN none published, THEN the list is empty (spec AC12, AC13, API side)
- [x] AC7 — GIVEN a person with `has_full_cook_access` or `has_full_accountant_access` only, WHEN they edit or publish a menu or read the staff home page, THEN it is refused with 403 (spec AC17, AC18)
- [x] AC8 — GIVEN two edits of a menu's name, WHEN the history is read in the database, THEN both are there with who made them, when, and the menu before and after (spec AC20)
- [x] AC9 — GIVEN a menu of another restaurant, WHEN any menu endpoint names it, THEN it is not found (spec AC29)
- [x] AC10 — GIVEN the menu names "Бар!" and "Café", WHEN each is saved, THEN "Бар!" is refused with 400 and the code `invalidCharacters` on the name, and "Café" gets the slug `cafe` (spec AC30, menus)
- [x] AC11 — GIVEN restaurant names "Burger House", "Ресторан «Арарат»", "Արարատ", "Admin" and a name whose slug would run past 63 characters, WHEN they are signed up under one partner, THEN their slugs are `burger-house`, `restoran-ararat`, `ararat`, `admin-2`, and one of at most 63 characters cut at a word boundary; AND a second "Burger House" gets `burger-house-2`; AND GIVEN the names "🍔🍔" and "!!!", WHEN they are signed up, THEN each is refused with 400 and the code `invalidCharacters` on the name, in the browser and by the API, and nothing is created (SPEC-0001 AC4)
- [x] AC12 — GIVEN the sign-up and sign-in pages, WHEN opened in Armenian, English or Russian, THEN every field shows its placeholder from SPEC-0001 FR23 in that language (SPEC-0001 AC20)

## Decisions taken while planning (developer, 2026-11-15)

Recorded in `nest-dev.md` (Migrations, Multi-Tenancy Scoping) unless said otherwise.

1. **Order** — an integer `position`, 1 first; moves shift the rows between by one; past
   the ends → first or last; deleting closes the gap, the deleted row keeps its old
   position, bringing it back reopens the gap there.
2. **Texts per language** — a translation table, `menu_translations`, one row per filled
   language, read through the relation.
3. **The rule on nested relations rewritten** — reading through a relation is allowed when
   the related rows can never be wider than their parent: platform tables, and rows of
   the parent's class tied by a composite key holding the scope's columns. Nested writes
   never.
4. **Soft delete** — `deleted_at`, hidden by a Client Extension like Eloquent's
   `SoftDeletes`: reads and updates get `deletedAt: null`, `delete` becomes an update; a
   `where` that names `deletedAt` is left alone. Partial unique indexes for rules deleted
   rows must not block; a menu's slug stays a plain unique index.
5. **History** — table `menu_history` in a module of its own, `menu-history`; written by
   the editing service in the same unit of work; before/after hold every changed row,
   grouped by table; the editor is `{ identityId, actionName }`, the action's name from
   `@CurrentAction()`.
6. **Types** — enum `language` (`hy`, `en`, `ru`: ISO 639-1, BCP 47 tags), shared by
   `restaurants` and the translation tables; `time_zone` IANA in `text`; `currency`
   ISO 4217 in `text` with a `CHECK`; `published` boolean. New restaurants' values are
   constants in code; the migration fills existing rows and leaves no default.
7. **A menu's slug** — from its name in the restaurant's language, by the restaurant's
   slug rules, `-2`, `-3` within the restaurant, deleted menus counted; no reserved list.
8. **Deleted menus** — their own closed endpoint.
9. **Endpoints** — the table under Design; texts come back as one string, in the
   `Accept-Language` language or else the restaurant's; only the edit form reads every
   language of one menu.
10. **Modules** — `menu`, `menu-history`; `RestaurantController` in `restaurant`; the
    soft-delete extension in `database`; `@CurrentAction()` in `rbac`.
11. **SDK in this story** — `api.menus.*`, `api.restaurant.*`, an optional `language` in
    `createApiClient` that sets `Accept-Language`; the fake clients of `admin` and
    `partners` follow. Outside "backend" scope — recorded under Deviations when built.

### Needs your OK in this plan (not asked before)

- **The slug helpers move to `src/common/`.** A menu's slug follows the restaurant's
  rules (spec FR4), so `slugBase`, `slugCandidate` and `transliterate` become plain
  helpers there; `reservedSlugs` stays in `restaurant` — it is the restaurant's.
- **The staff home page also answers the restaurant's language**
  (`restaurant.language`): the edit form opens in it and marks it required (spec FR8).
- **No history row when sign-up creates "Main menu"** — it is not a staff edit, and no
  action of a person made it. The migration's "Main menu" rows have none either.
- **Two policies**, in `src/rbac/policies.ts`: `editMenuPolicy` — owner or admin (spec
  FR28) — for every menu edit, the deleted list, the texts of one menu and publishing the
  restaurant; `readFullMenuPolicy` — owner, admin or cook: reading the menu in full, with
  what guests do not see (the cook sees the pages as staff do, spec §11) — for the staff
  home page, and later the staff menu. An accountant gets neither.

### Re-plan, 2026-11-15 — names (SPEC-0001 1.12, SPEC-0002 1.4)

Steps 1–4 are done and keep their numbers. A new **Step 5** — the name rule, sign-up and
the placeholders — comes before the menus, which use the rule; the old Steps 5–8 become
6–9. The story's scope now takes in `code/partners/` (the sign-up and sign-in forms).

**Needs your OK (not asked before):**

- **One validation decorator, `@NameCharacters()`**, in
  `src/common/name-characters.decorator.ts` beside `@MatchesProperty`, with the check as a
  plain function, `hasNameCharacters(name)`. The constraint is named `invalidCharacters`,
  so the code reaches the answer as it is (nest-dev.md, Error Handling: a constraint with
  no code of ours keeps its name). Used on the restaurant's name now and the menu's name
  in Step 6; ML-0016 widens it for categories and dishes.
- **"At least one letter or digit" is checked as "the name gives a slug"**
  (`slugBase(name)` not empty). The same for every name but one: a soft sign `ь` alone is
  a letter that gives nothing in Latin — it is refused too.
- **A Latin letter "with accents" is one with a–z under its marks** (é, ü, ñ, ç). Letters
  with no a–z under them — ß, ø, æ, ł — are refused: they would vanish from the slug.
  Russian letters are а–я and ё; Armenian letters are the alphabet's, ու and և included.
- **Only the plain space counts as a space**; a tab or a line break is refused.
- **`slugBase` throws for a name that gives no slug** instead of answering `restaurant` —
  after the check it cannot happen, so reaching it is a bug.
- **The browser's copy of the rule** lives in `code/partners/src/forms/field-rules.ts`,
  beside the other limits (react-dev.md, Forms: the app keeps its own copy, `shared` holds
  no helpers). The error text in `intl/common/<lang>.json` (`fieldErrors.invalidCharacters`),
  the placeholders in `intl/signup` and `intl/login` as `<field>Placeholder`.

## Design (LLD)

- **Components / classes**
  - `src/common/slug.ts`, `src/common/transliteration.ts` — moved from `restaurant`
    (`reservedSlugs` stays in `src/restaurant/reserved-slugs.ts`).
  - `src/common/name-characters.decorator.ts` (new, Step 5) — `hasNameCharacters`,
    `@NameCharacters()`; on the restaurant's and the menu's name.
  - `src/common/request-language.decorator.ts` (new) — `@RequestLanguage()`: the first
    `Accept-Language` tag whose primary language is `hy`, `en` or `ru`, else `undefined`.
  - `src/database/soft-delete.extension.ts` (new) + `softDeletedModels` in
    `scoped-models.ts`; applied in `PrismaService` beside the scope extension.
  - `src/rbac/current-action.decorator.ts` (new) — `@CurrentAction()`.
  - `src/rbac/policies.ts` — `editMenuPolicy`, `readFullMenuPolicy`.
  - `src/restaurant/` — `RestaurantService.createRestaurant` sets the new settings from
    constants; `publishRestaurant` / `unpublishRestaurant`; `findRestaurantSettings`
    (name, language, published) for the menu module; `RestaurantController`.
  - `src/menu-history/` (new module) — `MenuHistoryService.record(editor, before, after)`,
    `MenuHistoryRepository`.
  - `src/menu/` (new module) — `MenuController`, `MenuService`, `MenuRepository`
    (`menus`, reading translations through the relation), `MenuTranslationRepository`
    (writes `menu_translations`); DTOs; `MenuService.createMainMenu(restaurantId)` for
    sign-up.
  - `AuthService.signUp` — after the restaurant, `createMainMenu` with the new restaurant
    in scope.
  - `code/shared/src/api/menus/` and `restaurant/` — types and SDK functions;
    `LanguageCode` and `LocalizedTexts` types; `createApiClient({ …, language? })`.
- **Endpoints** — every body `{ data }`; texts one string unless said otherwise.

  | Method and path | Controller method → action | Public on | Policy | Answer |
  |---|---|---|---|---|
  | `GET /api/menus` | `listForGuests` → `menu.listForGuests` | restaurant address | — | `{ restaurant: { name }, menus: [{ slug, name }] }` — published menus in order; restaurant not published → 404 `notFound` |
  | `GET /api/menus/staff` | `listForStaff` | — | `readFullMenuPolicy` | `{ restaurant: { name, language, published }, menus: [{ id, slug, name, description, published, position }] }` — every menu not deleted |
  | `GET /api/menus/deleted` | `listDeleted` | — | `editMenuPolicy` | `{ menus: [{ id, slug, name, deletedAt }] }` |
  | `GET /api/menus/:id/texts` | `findTexts` | — | `editMenuPolicy` | `{ texts: { hy: { name, description }, … } }` — filled languages, no fallback |
  | `POST /api/menus` | `create` | — | `editMenuPolicy` | 201 `{ id, slug }`; body `{ name, description? }` in the restaurant's language |
  | `PUT /api/menus/:id/texts/:language` | `saveTexts` | — | `editMenuPolicy` | 204; body `{ name, description? }` |
  | `DELETE /api/menus/:id/texts/:language` | `removeTexts` | — | `editMenuPolicy` | 204; the restaurant's language → 400 |
  | `PUT /api/menus/:id/position` | `move` | — | `editMenuPolicy` | 204; body `{ position }` |
  | `POST /api/menus/:id/publish`, `…/unpublish` | `publish`, `unpublish` | — | `editMenuPolicy` | 204 |
  | `DELETE /api/menus/:id` | `delete` | — | `editMenuPolicy` | 204 |
  | `POST /api/menus/:id/restore` | `restore` | — | `editMenuPolicy` | 204 |
  | `POST /api/restaurant/publish`, `…/unpublish` | `RestaurantController.publish`, `unpublish` | — | `editMenuPolicy` | 204 |

  Errors: 400 `validationFailed` with `name`, `description`, `position`, `language`; 401;
  403; 404 for a menu not found here — another restaurant's, deleted (but for restore), or
  unknown. A name or description of only spaces counts as empty.
- **Key signatures**
  ```ts
  type Editor = { identityId: string; actionName: string };
  MenuHistoryService.record(editor: Editor, recordsBefore: HistoryRecords, recordsAfter: HistoryRecords): Promise<void>;
  type HistoryRecords = Record<string, object[]>; // { menus: [...], menu_translations: [...] }

  MenuService.listForGuests(language?: Language): Promise<GuestMenusData>;
  MenuService.listForStaff(language?: Language): Promise<StaffMenusData>;
  MenuService.create(editor: Editor, texts: { name: string; description?: string }): Promise<{ id: string; slug: string }>;
  MenuService.saveTexts(editor, menuId, language, texts): Promise<void>;
  MenuService.move(editor, menuId, position: number): Promise<void>;
  MenuService.delete(editor, menuId) / restore(editor, menuId) / publish / unpublish;
  MenuService.createMainMenu(): Promise<void>; // restaurant in scope
  ```
- **Flow — an edit** (e.g. `PUT /api/menus/:id/texts/en`)
  1. The guard: signed in, `editMenuPolicy` → else 401/403.
  2. `MenuController.saveTexts(@Param() params, @Body() body, @SignedInStaff() staff,
     @CurrentAction() actionName)` → `MenuService.saveTexts({ identityId, actionName }, …)`.
  3. In `TransactionService.run`: read the menu (404 if none here) and its translations →
     upsert the `en` row → read again → `MenuHistoryService.record(editor, before, after)`.
- **Flow — a move**: in one unit of work, read the live menus in order, clamp the target,
  shift the rows between by ±1, set the moved one, record every changed row.
- **Flow — delete / restore**: delete sets `deleted_at` (the extension) and shifts the
  live menus after it up by one; restore clamps its old position to the live count + 1,
  shifts the live menus from there down by one, clears `deleted_at`.
- **Flow — guest home**: restaurant settings → not published → `NotFoundError`; else the
  published live menus in order with their translations, each name picked: the request's
  language, else the restaurant's.
- **Data** — one migration, `<timestamp>_add_restaurant_settings_and_menus`:
  - enum `language` (`hy`, `en`, `ru`).
  - `restaurants` + `time_zone text`, `currency text CHECK (currency ~ '^[A-Z]{3}$')`,
    `language language`, `published boolean` — added, existing rows set to
    `Asia/Yerevan`, `AMD`, `hy`, `false`, then `NOT NULL`, no default left.
  - `menus` (restaurant-owned): `id`, `partner_id`, `restaurant_id`, `slug`, `published`,
    `position`, `deleted_at`, `created_at`, `updated_at`; unique (`restaurant_id`,
    `slug`) — deleted rows included; unique (`id`, `restaurant_id`) as the key
    translations point at; RLS for restaurant-owned; grants `SELECT, INSERT, UPDATE`.
  - `menu_translations` (restaurant-owned): `id`, `partner_id`, `restaurant_id`,
    `menu_id`, `language`, `name`, `description` (nullable), timestamps; unique
    (`menu_id`, `language`); foreign key (`menu_id`, `restaurant_id`) → `menus`; RLS;
    grants `SELECT, INSERT, UPDATE, DELETE`.
  - `menu_history` (restaurant-owned): `id`, `partner_id`, `restaurant_id`,
    `action_name`, `identity_id` → `identities`, `records_before jsonb`,
    `records_after jsonb`, timestamps; RLS; grants `SELECT, INSERT`.
  - Every existing restaurant gets "Main menu" — `main`, position 1, not published — with
    its three translations: «Հիմնական մենյու», "Main menu", «Основное меню».
  - `scoped-models.ts`: `Menu`, `MenuTranslation`, `MenuHistory` restaurant-owned; `Menu`
    in `softDeletedModels`.
  - `restaurants` grant: unchanged (`UPDATE` is already there).
  - The seed publishes Demo Restaurant.

## Steps

### Step 1 — The restaurant's settings
- Scope: migration, backend
- What: enum `language`; the four `restaurants` columns with the backfill; the Prisma
  model; `RestaurantService.createRestaurant` sets `Asia/Yerevan`, `AMD`, `hy`, not
  published, from named constants; the seed publishes Demo Restaurant. Data model doc.
- Verify: integration — a restaurant created by sign-up has the four values (AC1, first
  half); an existing row was backfilled (migration test as `company-backfill.spec.ts`
  does); `currency` refuses `amd` and `AMDX`; the seed publishes Demo.
- AC: AC1

### Step 2 — Menu tables, "Main menu" for existing restaurants
- Scope: migration, backend
- What: `menus`, `menu_translations`, `menu_history`, their RLS, keys and grants; "Main
  menu" for every existing restaurant; the Prisma models; `scoped-models.ts`. Data model
  doc.
- Verify: integration — RLS keeps another restaurant's menus, translations and history
  out (as the existing scope-default tests do); a translation cannot point at a menu of
  another restaurant (the composite key); the slug stays unique with a deleted row; the
  migration gave Demo its "Main menu" with three texts; the API's role cannot delete a
  menu or a history row.
- AC: AC1 (data), AC9 (the database's side)

### Step 3 — Soft delete, like Eloquent
- Scope: backend
- What: `soft-delete.extension.ts`, `softDeletedModels`, applied in `PrismaService`.
  `nest-dev.md` already records it.
- Verify: unit (as `tests/unit/database/scope.extension.spec.ts`) — reads and updates get
  `deletedAt: null`; a `where` naming `deletedAt` is left alone; `delete` becomes an
  update setting `deletedAt`; models not listed untouched. Integration on `menus` — a
  deleted menu is not found, counted, or updated; the deleted ones can be listed and
  brought back.
- AC: AC4 (the mechanism)

### Step 4 — Slug helpers, `@RequestLanguage()`, `@CurrentAction()`, the history module
- Scope: backend
- What: slug helpers to `src/common/`; `@RequestLanguage()`; `@CurrentAction()`;
  `menu-history` module with `MenuHistoryService.record`; module doc.
- Verify: unit — `Accept-Language` `en-US,en;q=0.9` → `en`, `fr, ru` → `ru`, `fr` →
  none, missing → none; the slug tests move with the helpers and still pass. Integration —
  `record` writes one row with the editor, the action and both JSON sides in the
  restaurant in scope, and nothing when the unit of work rolls back.
- AC: AC8 (the mechanism)

### Step 5 — Names: the character rule, sign-up, placeholders
- Scope: backend, frontend (`partners`), docs
- What: `hasNameCharacters` and `@NameCharacters()` in `src/common/`; on
  `SignUpRequest.restaurantName`; `slugBase` throws instead of `restaurant`. In
  `partners`: the rule in `forms/field-rules.ts`, the code `invalidCharacters` in
  `FieldErrorCode`, the sign-up schema refuses with it; the error text and the
  placeholders of SPEC-0001 FR23 in the three languages, on both forms. Docs: the code in
  `nest-dev.md` and `react-dev.md` (Error Handling, Forms); the `restaurant` module doc.
- Verify:
  - unit (backend) — accepted: "Ресторан «Арарат»", "Café", "O’Neill’s", "Bar – Lounge",
    "Burger (2)"; refused: "🍔🍔", "!!!", "ь", "Straße", "Bar\tLounge", "Бар!";
    `slugBase("🍔🍔")` throws; "Ресторан «Арарат»" → `restoran-ararat`;
  - integration (backend) — the AC4 test of sign-up and of `RestaurantService` with the
    names of AC11: slugs as listed; "🍔🍔" and "!!!" → 400 `invalidCharacters` on
    `restaurantName`, nothing created (AC11);
  - unit (`partners`) — "🍔🍔" shows the error text under the name and sends nothing
    (AC11); every field of both forms shows its placeholder in hy, en, ru (AC12).
- AC: AC11, AC12

### Step 6 — Menus: create, texts, "Main menu" at sign-up
- Scope: backend, shared (types)
- What: `menu` module; `MenuRepository`, `MenuTranslationRepository`; `create`,
  `findTexts`, `saveTexts`, `removeTexts` with their DTOs, validation and history;
  `createMainMenu`, called by sign-up; the policies `editMenuPolicy`,
  `readFullMenuPolicy` and the config entries; shared types. Module doc.
- Verify: integration over HTTP —
  - sign-up gives the restaurant one unpublished "Main menu" at `main` in three languages
    (AC1);
  - an empty name, a 121-character name, a 501-character description, and a create with no
    name → 400 naming each field; a name of only spaces → `required` (AC2);
  - "Бар" gets `bar`; after `PUT …/texts/hy` "Night bar" the slug is still `bar` (AC3);
  - "Бар!" → 400 `invalidCharacters` on `name`, on create and on `PUT …/texts/:language`;
    "Café" gets `cafe` (AC10);
  - two saves of the name → two history rows, each with the identity, the action, the
    time, and the menu before and after (AC8);
  - removing the restaurant's language → 400; another → gone from `findTexts`;
  - a cook and an accountant → 403 on create and texts (AC7);
  - another restaurant's menu id → 404 (AC9).
- AC: AC1, AC2, AC3, AC7, AC8, AC9, AC10

### Step 7 — Reading: the guest's and the staff's home page, the deleted list
- Scope: backend, shared (types)
- What: `listForGuests` (public on a restaurant address — on the public list),
  `listForStaff`, `listDeleted`; the name picked by `@RequestLanguage()`, else the
  restaurant's language.
- Verify: integration —
  - restaurant not published → guest 404 with the body an unknown address gets; staff
    home answers with `published: false` (AC5);
  - published restaurant, one published menu and one not → guest sees one; none
    published → `menus: []` (AC6);
  - `Accept-Language: en` with no English text → the Armenian name; with one → English;
  - a cook reads the staff home page; an accountant → 403 (AC7);
  - the route tests (closed by default, every route has a policy) pass.
- AC: AC5, AC6, AC7

### Step 8 — Order, publishing, delete and restore; the restaurant's publishing
- Scope: backend, shared (types)
- What: `move`, `publish`, `unpublish`, `delete`, `restore`; `RestaurantController`
  `publish`, `unpublish`; history for each.
- Verify: integration —
  - five menus: one to 9 → last, one to 0 → first; a move records every shifted row;
  - delete "Bar" (`bar`), create "Bar" → `bar-2`; restore → `bar` again, at its old
    position, the one there moved down (AC4);
  - publish and unpublish a menu and the restaurant — the guest home page follows;
  - a cook and an accountant → 403 on each (AC7); another restaurant's menu → 404 (AC9).
- AC: AC4, AC5, AC7, AC9

### Step 9 — SDK, `Accept-Language`, docs
- Scope: shared (SDK), frontend (test support), docs
- What: `api.menus.*`, `api.restaurant.*`; `createApiClient({ language })` sets
  `Accept-Language`; fake API clients of `admin` and `partners`; `api-contracts.md`, a
  note in ADR-0021, the module index.
- Verify: SDK unit tests — each function calls its method and path; with `language` the
  header is sent, without it it is not; `yarn nx run-many -t typecheck lint test` green.
- AC: —

## Risks

- **`createRestaurant` in other tests**: rows created by `createTestRestaurant` (owner
  Prisma) need the four new columns — the helper gets them, or the columns would refuse
  the insert.
- **The migration on AWS** fills every existing restaurant; today that is Demo and test
  sign-ups only.
- **The soft-delete extension and the scope extension both rewrite `where`** — their order
  is tested so neither drops the other's filter.
