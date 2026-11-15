---
story: ML-0022
started: 2026-11-15
last_updated: 2026-11-15
---

# Report: ML-0022 A menu's place in order is named sort order, not position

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
| 1 | The rename, in the database, the code and the SDK | ✅ | ✅ |
| 2 | Docs, and the search | ✅ | ✅ |

_Implemented = Claude completed code generation for this step._
_Verified = developer reviewed, ran checks, and confirmed the step is done._

## Step notes

### Step 1 — The rename, in the database, the code and the SDK
Notes: Migration `20261115120000_rename_menus_position_to_sort_order`, by hand —
`RENAME COLUMN` and `RENAME CONSTRAINT` (`menus_sort_order_from_one`); `prisma migrate
diff` after shows no drift. `Menu.sortOrder @map("sort_order")`. In `src/menu/`:
`setSortOrder`, `shiftSortOrders`, `MoveMenuRequest.sortOrder`,
`PUT /api/menus/:id/sort-order`, the staff home page's `sortOrder`; the controller method
stays `move`. The seed. Shared: `StaffMenu.sortOrder`, `MoveMenuRequestBody.sortOrder`,
`menus.move` to `/sort-order`. Every test naming it renamed. Tests: integration
`tests/integration/database/menu-sort-order.spec.ts` — a database migrated to just
before, three menus at 2, 1, 3, keep them in `sort_order`, no `position` left, the
`CHECK` under its new name (AC1); the move tests on `/sort-order` with `{ sortOrder }`,
the staff home page with `sortOrder` (AC2). Typecheck, lint, unit (shared 36, backend
252, partners 81, admin 40) and integration (330) green.

### Step 2 — Docs, and the search
Notes: `nest-dev.md` (Order among siblings: `sort_order` / `sortOrder`, never
`position`); `data-model.md` (`menus.sort_order`, renamed from `position` in ML-0022);
`api-contracts.md` (`PUT /api/menus/:id/sort-order`, `{ sortOrder }`, the staff home
page's `sortOrder`); the `menu` module doc. The search of AC3 (the plan's `git grep`)
finds `position` only where it should stay: the kitchen station — `nest-dev.md` and
`schema.prisma` saying the order is never called that, SPEC-0002 §4 "kitchen positions"
— the specs' changelog lines, `data-model.md`'s "renamed from `position`", and the test
of the `…_add_menus` migration, which checks the database before the rename (Step 1,
Deviations) (AC3).

## Deviations
- **Step 1 — the test of the `…_add_menus` migration keeps `position`**: it checks the
  database right after that migration, before the rename; a comment says so.
- **Review — one finding, fixed**: the glossary had no "Sort order", now a word of the
  spec and the page; added beside Position, saying how they differ. No code changed.
- **Test — manual pass run by Claude on the local API** (the developer asked): signed in
  as Demo's Owner — the staff home page answers `sortOrder` and no `position`; a menu
  moved to 0 with `/sort-order` goes first; the old `/position` path is 404; `1.5` is 400
  on `sortOrder`. The two menus made for it, and their history, were removed from the
  local database after. No code changed.
- **Document — no gaps**: the docs this story changed match the code; `position` is left
  only for the kitchen station, ADR-0023's original line under its note, and
  `data-model.md`'s "renamed from". The roadmap's link moves to `done/` with the story. <!-- deviations from the plan, story, or (if any) parent spec -->

## Open issues
_None yet._
<!-- If a phase is blocked, it is marked 🚫 above and a "Blocked on: <what>" line sits
     here, so a later session resumes waiting on the human instead of re-attempting
     the work. -->
