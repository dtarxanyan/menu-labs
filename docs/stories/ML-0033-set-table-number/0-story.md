---
id: ML-0033
title: Set a table's number
depends_on: [ML-0029]
linked_stories: [ML-0027, ML-0030]
created: 2026-12-03
---

# ML-0033: Set a table's number

**Scope:** to be settled when the story is taken — the API (ML-0027's tables), the admin's
"Tables" page (ML-0029), the database's rule on numbers

## What to build
An improvement, not a blocker (developer, 2026-12-03). The Owner or the Admin can set a
table's number, so that each area can have its tables numbered in order: tables made at
different times end up with numbers mixed across areas, and that is a mess in the
restaurant.

The details are to be discussed when the story is taken.

## Acceptance criteria
- [ ] AC1 — GIVEN an area whose tables' numbers are not in order WHEN the Owner or the Admin sets its tables' numbers THEN the area's tables are numbered in order

## References
- Changes: SPEC-0003 — QR codes for tables (FR4, FR5: a table's number is never typed or
  changed, and never given again); ADR-0032's note on numbers
- Depends on: ML-0029 — the "Tables" page, where a number would be set
- Related: ML-0027 — the tables' routes and the unique number; ML-0030 — the printed card
  shows the number

## Notes
- **SPEC-0003 must change before this story is planned:** today it says nobody types or
  changes a number and no number is ever given again. The spec change comes first, then
  this story is synced to it.
- Open questions, to settle then (none answered yet):
  - May a table take a number a deleted table had?
  - May two tables swap numbers?
  - Which number does a new table take once numbers are set by hand?
  - Is the person told that the printed card shows the old number and must be printed
    again?
