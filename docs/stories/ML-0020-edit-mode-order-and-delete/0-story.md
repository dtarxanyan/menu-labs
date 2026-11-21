---
id: ML-0020
title: Edit mode — order, delete and bring back
parent_spec: SPEC-0002
depends_on: [ML-0019]
linked_stories: []
created: 2026-11-14
---

# ML-0020: Edit mode — order, delete and bring back

**Scope:** frontend — `code/customers/`, `code/shared/`

## What to build
Putting things in order and taking them away, on the pages in edit mode (SPEC-0002 FR9,
FR23–FR25, FR36).

- **Reorder** menus, categories in a menu and dishes in a category, on every screen — a
  phone too: menus and categories by drag and drop, a typed sort order or "up" and
  "down"; dishes by drag and drop in the menu's list view, and by a typed sort order or
  "up" and "down" in the photo view, which offers no drag and drop.
- **Places:** put a category into a menu or take it out; a dish into a category or out.
- **Delete and bring back** menus, categories and dishes; where staff see what was
  deleted, settled in this story.
- **"No menu"** and **"No category"**: what is left outside, and putting it back.

## Acceptance criteria
- [ ] AC1 — GIVEN a category in two menus, WHEN it is dragged to another place in one, THEN its place in the other does not change (spec AC5)
- [ ] AC2 — GIVEN a phone and a menu's list view in edit mode, WHEN a dish is dragged to another place, THEN it moves there; AND GIVEN the photo view, THEN no drag and drop is offered, and the dish moves when its sort order is typed or "up" is pressed (spec AC32)
- [ ] AC3 — GIVEN five dishes, WHEN 9 is typed for one and 0 for another, THEN the first goes last and the second first (spec AC19)
- [ ] AC4 — GIVEN a dish, a category and a menu, WHEN each is deleted and brought back, THEN each ends where spec AC21–AC23 say, on the page
- [ ] AC5 — GIVEN a category's only menu deleted, WHEN edit mode shows "No menu", THEN the category is there and can be put into a menu (spec AC23)
- [ ] AC6 — GIVEN edit mode, WHEN the sort order field is shown, THEN it carries a placeholder with an example in the page's language (spec AC31)

## References
- Spec: SPEC-0002 — Menu display and editing, 1.10 (FR9, FR23–FR25, FR36; AC5, AC19, AC21–AC23, AC31, AC32)
- Depends on: ML-0019 — edit mode

## Notes
- Dishes are not dragged in the photo view: a big photo card is awkward to drag
  (developer, ML-0020 mock-up, 2026-11-21).

### Explicitly out of scope
- A screen of the history, undo and redo.
