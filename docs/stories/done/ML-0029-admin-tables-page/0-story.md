---
id: ML-0029
title: The "Tables" page in the admin
parent_spec: SPEC-0003
depends_on: [ML-0027]
linked_stories: [ML-0030]
created: 2026-11-29
---

# ML-0029: The "Tables" page in the admin

**Scope:** frontend — `code/admin/`, the SDK in `code/shared/src/api/`, components in `code/shared/src/ui/` if needed

## What to build
The admin's "Tables" page at `/admin/tables`, for the Owner and the Admin, linked beside
"Menu" (SPEC-0003 FR11, FR12, FR12a, and the staff side of FR1–FR9):

- The list by area — areas in creation order, "No area" last, tables by number — each
  table named "Table N" in the page's language, with its menu: its own, its area's
  (marked), or none.
- Create, rename and delete an area, and set its menu; deleting one with tables in two
  steps: where its tables go, then — only if some have a menu of their own — keep or take
  (or remove), asked once.
- Create an area with tables in it at once: an optional number, 1 to 100 (SPEC-0003 1.3,
  FR2; added 2026-12-06).
- Add tables by a quantity (1–100) with an area and a menu; set or remove a table's menu;
  move a table, asking keep or take (or remove) when it has a menu of its own; delete a
  table.
- The SDK functions for ML-0027's routes.

## Acceptance criteria
- [ ] AC1 — GIVEN the Owner on "Tables" WHEN they create "Terrace", rename it "Garden" and set its menu THEN the list shows "Garden" with that menu; AND creating a second "Garden" shows that the name is taken (spec AC1)
- [ ] AC2 — GIVEN an empty area WHEN it is deleted THEN only the confirmation is asked, not where its tables go; GIVEN an area with tables, one with a menu of its own, WHEN it is deleted THEN the page asks where the tables go, then once about that menu, and the list then shows them in the chosen area (spec AC2, AC3)
- [ ] AC3 — GIVEN the highest table 10 WHEN 5 tables are added to "Terrace" THEN tables 11 to 15 appear there; AND the form has no field for a table's name and allows 1 to 100 only (spec AC5)
- [ ] AC4 — GIVEN a table with a menu of its own WHEN it is moved to an area with a menu THEN the page asks keep or take; to an area with none THEN keep or remove; GIVEN a table with none WHEN it is moved THEN no question is asked and it shows the new area's menu (spec AC6)
- [ ] AC5 — GIVEN areas "Terrace" then "Hall" and tables 10, 2, 1 in "Hall" WHEN the page opens THEN the order is "Terrace", "Hall", "No area", and "Hall" lists 1, 2, 10, named "Սեղան 1" on an Armenian page and "Table 1" on an English one (spec AC8)
- [ ] AC6 — GIVEN a Cook or an Accountant WHEN they sign in THEN "Tables" is not among their links, and opening `/admin/tables` does not show the page (spec AC9)
- [ ] AC7 — GIVEN the highest table 10 WHEN the Owner creates the area "Bar zone" with 3 tables THEN it is listed with tables 11 to 13; AND with the number left empty no table is made (spec AC1)

## References
- Spec: SPEC-0003 — QR codes for tables (FR11, FR12, FR12a; AC1–AC3, AC5, AC6, AC8, AC9 on the admin side)
- Depends on: ML-0027 — the routes
- Related: ML-0030 — printing from this page
- Architecture: [ADR-0020](../../architecture/adr/ADR-0020-frontend-design-system.md),
  [ADR-0021](../../architecture/adr/ADR-0021-frontend-api-sdk.md),
  [ADR-0022](../../architecture/adr/ADR-0022-permissions-gates-and-policies.md)

## Notes
- The spec says nothing about phones and tablets for this page: ask while planning.
- A mock-up of the page may be agreed while planning, as for ML-0018 and ML-0019.

### Explicitly out of scope
- Printing and the SVG — ML-0030.
