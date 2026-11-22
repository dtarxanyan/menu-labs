---
id: ML-0020
title: Edit mode — order, take out and put in
parent_spec: SPEC-0002
depends_on: [ML-0019]
linked_stories: []
created: 2026-11-14
---

# ML-0020: Edit mode — order, take out and put in

**Scope:** frontend — `code/customers/`, `code/shared/`

## What to build
Putting things in order and taking them away, on the pages in edit mode (SPEC-0002 FR9,
FR23, FR25, FR36–FR38).

- **Reorder** menus, categories in a menu and dishes in a category, on every screen — a
  phone too: menus and categories by drag and drop, a typed sort order or "up" and
  "down"; dishes by drag and drop in the menu's list view, and by a typed sort order or
  "up" and "down" in the photo view, which offers no drag and drop.
- **Places:** put a category into a menu or take it out; a dish into a category or out.
- **Add one already made** with "+ Category" and "+ Dish": a category of any other menu
  or of none, a dish of any other category or of none.
- **"No menu"** and **"No category"**: what is left outside, and putting it back.
- **A confirmation** before each one-press action — take out, put in, add one already
  made, hide, show, publish, unpublish; the hide, show and publish buttons of ML-0019
  get it too. Not before reordering or saving a sheet's form.

## Acceptance criteria
- [ ] AC1 — GIVEN a category in two menus, WHEN it is dragged to another place in one, THEN its place in the other does not change (spec AC5)
- [ ] AC2 — GIVEN a phone and a menu's list view in edit mode, WHEN a dish is dragged to another place, THEN it moves there; AND GIVEN the photo view, THEN no drag and drop is offered, and the dish moves when its sort order is typed or "up" is pressed (spec AC32)
- [ ] AC3 — GIVEN five dishes, WHEN 9 is typed for one and 0 for another, THEN the first goes last and the second first (spec AC19)
- [ ] AC4 — GIVEN edit mode, WHEN a dish is taken out of a category, or hidden, THEN a confirmation naming the dish asks first; AND WHEN it is cancelled, THEN nothing changes; AND WHEN a dish is dragged, THEN nothing asks (spec AC34)
- [ ] AC5 — GIVEN a category taken out of its only menu, WHEN edit mode shows "No menu", THEN the category is there and can be put into a menu (spec FR25)
- [ ] AC6 — GIVEN edit mode, WHEN the sort order field is shown, THEN it carries a placeholder with an example in the page's language (spec AC31)
- [ ] AC7 — GIVEN an Owner in edit mode, WHEN any sheet or the edit bar is shown, THEN nothing offers to delete or to bring back a deleted one (spec AC33)

## References
- Spec: SPEC-0002 — Menu display and editing, 1.11 (FR9, FR23, FR25, FR36–FR38; AC5, AC19, AC31–AC34)
- Depends on: ML-0019 — edit mode

## Notes
- Dishes are not dragged in the photo view: a big photo card is awkward to drag
  (developer, ML-0020 mock-up, 2026-11-21).
- Deleting and bringing back are not in edit mode: general deletion belongs to the
  restaurant's admin, edit mode is for quick work on the menu (developer, 2026-11-22;
  spec FR37).

### Explicitly out of scope
- A screen of the history, undo and redo.
- Deleting a menu, a category or a dish, and bringing one back (spec FR37, §14).
