---
story: ML-0027
spec: SPEC-0003
started: 2026-12-01
last_updated: 2026-12-01
---

# Report: ML-0027 Areas and tables, in the API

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
| 1 | The `areas` and `spots` tables | ✅ | ✅ |
| 2 | The plain modules `area` and `spot`; menus by id; the text helper in `common` | ✅ | ✅ |
| 3 | `spot-management`: the list and the tables' routes | ✅ | ✅ |
| 4 | `spot-management`: the areas' routes | ✅ | ✅ |
| 5 | Demo's areas and tables in the seed | ✅ | ✅ |

_Implemented = Claude completed code generation for this step._
_Verified = developer reviewed, ran checks, and confirmed the step is done._

## Step notes

### Step 1 — The `areas` and `spots` tables
Notes:
- Migration `20261201120000_add_areas_and_spots`, from `prisma migrate diff` as in ML-0026
  (`migrate dev` will not run non-interactively here), then the hand-written part: the
  index `areas_restaurant_id_lower_name_key`, the CHECKs `spots_number_from_one` and
  `spots_code_letters_and_digits`, both tables' restaurant-owned policies, the grants
  (`areas` with `DELETE`, `spots` without). Applied with `migrate deploy`; a second diff
  is empty.
- `schema.prisma`: models `Area`, `Spot`; `Restaurant` and `Menu` gain `areas` and
  `spots`. `scoped-models.ts`: both `restaurantOwned`, `Spot` soft-deleted.
- `tests/support/test-data.ts` removes areas and tables with their partner.
- Tests: new `tests/integration/database/areas-and-spots.spec.ts`, 14 tests. Integration
  68 suites, 639 tests; unit 30 suites, 353 tests — all green; typecheck and lint clean.
- Docs: `data-model.md` — `areas` and `spots` built.

### Step 2 — The plain modules `area` and `spot`; menus by id; the text helper in `common`
Notes:
- `src/area/` and `src/spot/` with their repositories (interface, token, Prisma class),
  `AreaNameTakenError`, `SpotNumbersTakenError`, `spot-code.ts` (`newSpotCode`, the
  alphabet, the length, `crypto.randomInt`). Tables are made with one
  `createManyAndReturn`; a clash on either unique key becomes `SpotNumbersTakenError`.
- `MenuRepository.listMenusByIds` — deleted menus included. `texts-to-show.ts` moved to
  `src/common/` (`git mv`); the three menu services' imports changed.
- The error codes `areaNameTaken`, `areaHasSpots`, `spotNumbersTaken` in `code/shared`.
- `module-imports.spec.ts` lists `AreaModule` and `SpotModule` as plain.
- Tests: `tests/unit/spot/spot-code.spec.ts`; `tests/integration/spot/prisma-spot.repository.spec.ts`,
  `tests/integration/area/prisma-area.repository.spec.ts`, and a `listMenusByIds` test in
  `prisma-menu.repository.spec.ts`.
- Docs: module descriptions `area` and `spot`, their rows in `modules/README.md`.

### Step 3 — `spot-management`: the list and the tables' routes
Notes:
- `src/spot-management/`: `SpotManagementModule` (imports `spot`, `area`, `menu`,
  `restaurant`), `SpotManagementService`, `StaffSpotController`, the DTOs; every change in
  a unit of work, an unknown, deleted or another restaurant's record 404. Registered in
  `app.module.ts`; `manageSpotsPolicy` in `rbac/policies.ts`; one route-policy entry per
  route; `module-imports.spec.ts` lists it as a management module.
- `code/shared`: `api/spots/spots-types.ts`, `api/staff/spots-api.ts`, the client's
  `api.staff.spots`, the exports in `api/index.ts`.
- Tests: `tests/integration/spot-management/staff-spots.spec.ts`, 31 tests (AC3–AC9).
- Docs: `api-contracts.md` (the routes), module description `spot-management` and its row.

### Step 4 — `spot-management`: the areas' routes
Notes:
- The service's area methods were written with Step 3's service, in one file;
  `StaffAreaController`, its DTOs (`AreaNameField` shared by create and rename),
  `AreaHasSpotsError`; `api.staff.areas` in the SDK.
- Tests: `tests/integration/spot-management/staff-areas.spec.ts`, 24 tests (AC1, AC2, AC7,
  AC8, AC9).
- New actions break three existing lists, brought up to date: the Owner's actions in
  `tests/integration/rbac/allowed-actions.spec.ts`; the fake SDK of `admin` and
  `partners` (`tests/support/fake-api-client.tsx`); the SDK's groups in
  `code/shared/tests/unit/api/client.spec.ts`, which also gains a test of the two move
  paths.

### Step 5 — Demo's areas and tables in the seed
Notes:
- `prisma/demo-spots.ts` — "Hall" (`demoId(401)`), "Terrace" (`402`), tables 1–10
  (`411`–`420`), codes `demo01`…`demo10`, table 10 with the menu `bar`. `seed.ts` removes
  Demo's tables and areas first in its transaction and writes them after the menus.
- Tests: `seed.spec.ts` — the areas, tables, codes and table 10's menu, the same after a
  second run (AC10).
- Docs: `.claude/local-development.md` — the codes.
- All checks: backend integration 72 suites, 701 tests; backend unit, `shared`, `admin`,
  `partners`, `customers` tests green; typecheck and lint clean on all five. One
  `customers` test (`order-of-menus-and-categories`) failed once on time and passed on the
  rerun; nothing of this story touches it.

## Deviations
- **plan, 2026-12-01 — no staff action history in this story** (developer): ADR-0034 asks
  every staff write to be recorded; the developer chose to build this story first and
  record its routes in ML-0032 later. `0-story.md` says so under "Explicitly out of scope".
- **plan, 2026-12-01 — `guests`' current table left to ML-0028** (developer): the story
  had deleting a table clear it; the column does not exist yet and where it lives is
  ML-0028's question.

- **implement, 2026-12-01 — Steps 2 to 5 built in one go** (developer: "do all 5 steps
  then ask to test"): each step's code and tests were written and run in turn, and the
  developer verifies them together, not one by one.
- **implement, Step 3 — `SetMenuRequestBody` and `SetMenuRequest` are shared by a table's
  and an area's `PUT …/menu`**, one body for both; and `CreatedRecordData` (from the menu's
  types) is the answer of `POST /api/staff/areas`, as for a category and a dish.

- **implement, Step 3 — areas listed by `id`, not by `created_at` then `id`** as the plan's
  Flow says: ids are UUID v7, ordered by the time they were made, so the order is the
  same; as categories are listed (recorded at review).
- **review, 2026-12-01 — five findings fixed, after Steps 2 to 5 were verified:**
  - Step 2 and 3: a race between a service's check and its write (a table put in an area
    being deleted, an area removed while tables go to it) answered 500. The repositories
    now turn the foreign key's refusal into `AreaHasSpotsError` or `NotFoundError`, with a
    new `isForeignKeyViolation` (`src/database/foreign-key-violation.ts`), a pattern the
    developer accepted and `nest-dev.md` records (Data Access). `AreaHasSpotsError` moved
    from `spot-management` to `area`, which now throws it.
  - Step 3: `restaurant-in-scope.ts` moved from `menu-management` to `src/common/`; the
    service uses it instead of its own copy.
  - Step 4: moving an area's tables into the same area does nothing, instead of clearing
    their own menus.
  - Step 5: the seed test's `hand` renamed `readDemoAreasAndTables`.
  - Step 4: a test that an area refuses a deleted menu.
  New tests in the area and spot repository specs and `staff-areas.spec.ts`; integration
  72 suites, 706 tests; backend and `shared` unit tests, typecheck and lint green.

- **test, 2026-12-01 — no code changed.** Run together, the five projects' unit tests
  overrun the UI tests' 5-second limit on this machine; one project at a time all pass.
  Not this story's: nothing of it is in the UI.

## Open issues
_None yet._
<!-- If a phase is blocked, it is marked 🚫 above and a "Blocked on: <what>" line sits
     here, so a later session resumes waiting on the human instead of re-attempting
     the work. -->
