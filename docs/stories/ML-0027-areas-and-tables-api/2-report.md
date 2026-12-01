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
| Implement | ⏳ |
| Review | — |
| Test | — |
| Document | — |

_⏳ = current phase · ✅ = complete · — = not started · 🚫 = blocked (see Open issues)_

## Plan steps

| Step | Title | Implemented | Verified |
|------|-------|:-----------:|:-------:|
| 1 | The `areas` and `spots` tables | ✅ | ✅ |
| 2 | The plain modules `area` and `spot`; menus by id; the text helper in `common` | — | — |
| 3 | `spot-management`: the list and the tables' routes | — | — |
| 4 | `spot-management`: the areas' routes | — | — |
| 5 | Demo's areas and tables in the seed | — | — |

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

### Step 3 — `spot-management`: the list and the tables' routes
Notes:

### Step 4 — `spot-management`: the areas' routes
Notes:

### Step 5 — Demo's areas and tables in the seed
Notes:

## Deviations
- **plan, 2026-12-01 — no staff action history in this story** (developer): ADR-0034 asks
  every staff write to be recorded; the developer chose to build this story first and
  record its routes in ML-0032 later. `0-story.md` says so under "Explicitly out of scope".
- **plan, 2026-12-01 — `guests`' current table left to ML-0028** (developer): the story
  had deleting a table clear it; the column does not exist yet and where it lives is
  ML-0028's question.

## Open issues
_None yet._
<!-- If a phase is blocked, it is marked 🚫 above and a "Blocked on: <what>" line sits
     here, so a later session resumes waiting on the human instead of re-attempting
     the work. -->
