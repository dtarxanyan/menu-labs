---
id: ML-0032
title: One history of every staff action
depends_on: []
linked_stories: [ML-0027]
created: 2026-12-01
---

# ML-0032: One history of every staff action

**Scope:** backend — `code/backend/` (the `menu-history` module renamed `staff-action`, a
migration, `menu-management`, `storage-management`, `auth`)

## What to build
A refactoring, done when the developer wants it, so that every staff action is recorded
([ADR-0034](../../architecture/adr/ADR-0034-staff-action-history.md)):

- **`menu_history` becomes `staff_actions`**, its rows kept, still restaurant-owned and
  read and added to only by the API's role. The plain module `menu-history` becomes
  `staff-action`, `MenuHistoryService` becomes `StaffActionService` with the same
  `record(editor, recordsBefore, recordsAfter)`. Menu edits are recorded as before.
- **What is not recorded today is recorded:**
  - an image's upload (`storage-management`);
  - entering a restaurant — the code exchange at its address — in that restaurant;
  - signing out, in the restaurant it was done at;
  - signing up, as the new restaurant's first row, by its new owner;
  - every change of areas and tables (ML-0027, built before this without a record), and
    any other staff write route built before this one.
- The docs follow: the module's description, `data-model.md`, and the module list.

## Acceptance criteria
- [ ] AC1 — GIVEN rows in `menu_history` WHEN the migration has run THEN they are all in `staff_actions`, unchanged, and the API's role may add and read rows there but never change or delete one
- [ ] AC2 — GIVEN a staff member edits the menu, publishes a menu or the restaurant WHEN the edit is saved THEN its row is in `staff_actions` as it was in `menu_history`: the action's name, who, when, the rows before and after
- [ ] AC3 — GIVEN a staff member WHEN they upload an image THEN a row in `staff_actions` names its action, who and when, and holds the image's row after
- [ ] AC4 — GIVEN a staff member signed in on the partner's domain WHEN they enter a restaurant by its one-time code THEN that restaurant's `staff_actions` has a row of entering, by them; AND the sign-in on the partner's domain writes no row anywhere
- [ ] AC5 — GIVEN a staff member at a restaurant WHEN they sign out THEN that restaurant's `staff_actions` has a row of signing out, by them
- [ ] AC6 — GIVEN a new restaurant signed up WHEN its `staff_actions` is read THEN its first row is the sign-up, by its new owner
- [ ] AC7 — GIVEN two restaurants WHEN one's scope reads `staff_actions` THEN only its own rows are seen, through the app and through the database's policies
- [ ] AC8 — GIVEN any staff route that changes data, built before this story WHEN it succeeds THEN its row is in `staff_actions`: the action's name, who, when, the rows before and after

## References
- Related: ML-0027 — areas and tables, built first without a record; recorded here
- Architecture: [ADR-0034](../../architecture/adr/ADR-0034-staff-action-history.md),
  [ADR-0023](../../architecture/adr/ADR-0023-menu-editing-on-the-guest-page.md),
  [ADR-0017](../../architecture/adr/ADR-0017-single-sign-on-identity.md),
  [ADR-0022](../../architecture/adr/ADR-0022-permissions-gates-and-policies.md)

## Notes
- What a row of entering, signing out and signing up holds before and after, and how the
  public routes (sign-up, the exchange) get their action's name, are settled in the plan.

### Explicitly out of scope
- Showing the history in the admin — roadmap item 23.
- How long rows are kept (ADR-0023, open).
