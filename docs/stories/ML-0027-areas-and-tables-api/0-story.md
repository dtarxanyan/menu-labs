---
id: ML-0027
title: Areas and tables, in the API
parent_spec: SPEC-0003
depends_on: [ML-0032]
linked_stories: [ML-0028, ML-0029]
created: 2026-11-29
---

# ML-0027: Areas and tables, in the API

**Scope:** backend — `code/backend/` (new plain modules `spot` and `area`, the management module for their routes, migrations, seed)

## What to build
A restaurant's areas and tables and everything staff do with them (SPEC-0003 FR1–FR10,
FR12a's stored number, FR21):

- **Areas** — `areas`, restaurant-owned: a name unique within the restaurant, an optional
  menu. Create, rename, set or remove the menu, delete — at once when empty, else with
  where its tables go (another area or none) and, for those with a menu of their own,
  keep it or take the chosen area's (or remove it).
- **Tables** — `spots`, restaurant-owned: a number, an optional area, an optional menu, a
  code; soft-deleted. Numbers one sequence per restaurant, the next after the highest
  ever, never reused; created by a quantity from 1 to 100; codes short, random, unique
  within the restaurant, deleted ones included, never changed. Set or remove the menu;
  move to another area or none, with keep or take (or remove) for a menu of its own;
  delete, clearing it as any guest's current table once ML-0026's `guests` holds one.
- **Reading** — the areas in creation order with their tables by number, each with its
  own menu or its area's, marked which.
- **Routes** under `/api/staff/…`, each with a policy for the Owner and the Admin only.
- **Every change recorded** in `staff_actions`, by who made it
  ([ADR-0034](../../architecture/adr/ADR-0034-staff-action-history.md), ML-0032).
- **The seed** — Demo's "Hall" (tables 1–6), "Terrace" (7–9), table 10 with no area and
  the menu "Bar", codes `demo01` … `demo10`, written again on every run.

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
- [ ] AC11 — GIVEN an Owner or an Admin WHEN any change of this story succeeds THEN its row is in `staff_actions`: the action's name, who, when, the rows before and after (ADR-0034)

## References
- Spec: SPEC-0003 — QR codes for tables (FR1–FR10, FR21; AC1–AC9, AC16, AC17 on the API side)
- Depends on: ML-0032 — one history of every staff action
- Related: ML-0028 — the scan reads the tables; ML-0029 — the admin page that calls these routes
- Architecture: [ADR-0032](../../architecture/adr/ADR-0032-spots-and-the-table-code.md),
  [ADR-0027](../../architecture/adr/ADR-0027-management-and-plain-modules.md),
  [ADR-0028](../../architecture/adr/ADR-0028-api-paths-by-audience.md),
  [ADR-0022](../../architecture/adr/ADR-0022-permissions-gates-and-policies.md),
  [ADR-0010](../../architecture/adr/ADR-0010-partner-as-tenant.md)

## Notes
- The routes' paths, bodies and answers, the code's length and alphabet, and which
  management module holds the routes are settled in the plan (spec §14).
- Clearing a deleted table from guests' current tables needs `guests` (ML-0026): if
  ML-0026 is not done first, the plan says where that part goes.

### Explicitly out of scope
- The scan and guests — ML-0026, ML-0028. The admin page — ML-0029. Cards — ML-0030.
