---
id: ML-0016
title: Categories and dishes, in the API
parent_spec: SPEC-0002
depends_on: [ML-0015]
linked_stories: [ML-0017, ML-0018]
created: 2026-11-14
---

# ML-0016: Categories and dishes, in the API

**Scope:** backend — `code/backend/` (the menu module, migrations, seed)

## What to build
Everything inside a menu, its rules for guests, and Demo Restaurant's menus (SPEC-0002
FR5–FR11, FR14, FR15, FR18, FR20–FR26, FR28, FR29, FR35).

- **Categories:** name and description per language, a "shown" flag, a time window; in
  several menus through `menu_categories`, each place with its own order, flag and window.
- **Dishes:** name and description per language, price, a "shown" flag; in several
  categories, each with its own order.
- **Rules for guests:** what FR15 lets a guest see in a menu, in the restaurant's time
  zone — the place's window else the category's, across midnight; "nothing right now"
  when no category is left.
- **Reading:** the guest's menu, open; the staff's menu, closed, everything not deleted
  marked with why a guest does not see it.
- **Edits:** create, change, show and hide, put into and take out of, reorder, delete
  softly and bring back — with the restore rules of FR24 — each with its policy, the cook
  only showing and hiding a dish; every edit in the history.
- **Component variants:** the table of a restaurant's own choices per kind, the default
  in code; every page answer carries a variant for every kind.
- **The seed:** Demo Restaurant's published menus, showing everything the spec does; their
  contents are settled with the developer in this story.

## Acceptance criteria
- [ ] AC1 — GIVEN a category or dish with an empty or 121-character name, a 501-character description, a price of -1, 10 000 001 or 1.5, or no name in the restaurant's language, WHEN it is saved, THEN it is refused with 400 naming each failing field (spec AC2)
- [ ] AC2 — GIVEN a category in two menus and a dish in two categories, WHEN each is moved in its first place, THEN its place in the second does not change (spec AC5)
- [ ] AC3 — GIVEN the windows of spec AC6, WHEN the guest menus are read at 07:30, 11:30, 23:00 and 01:00 restaurant time, THEN the categories are there exactly as spec AC6 says
- [ ] AC4 — GIVEN a window whose start equals its end, WHEN it is saved, THEN it is refused with 400 naming the field (spec AC7)
- [ ] AC5 — GIVEN a category hidden in one menu, and another hidden itself, WHEN the guest menus are read, THEN the first is missing from that menu only and the second from all (spec AC8)
- [ ] AC6 — GIVEN the menu of spec AC9, WHEN the guest menu is read, THEN none of those items is in it; AND WHEN the staff menu is read, THEN each but the deleted dish is, marked with why (spec AC9, AC10)
- [ ] AC7 — GIVEN a published menu with no category a guest sees, WHEN the guest menu is read, THEN it answers 200 with the menu and no categories (spec AC13, API side)
- [ ] AC8 — GIVEN a person with `has_full_cook_access` only, WHEN they show or hide a dish, THEN it works; AND any other edit is refused with 403; AND GIVEN `has_full_accountant_access` only, THEN the staff menu and every edit are refused with 403 (spec AC17, AC18)
- [ ] AC9 — GIVEN five dishes in a category, WHEN one is moved to sort order 9 and another to 0, THEN the first is last and the second first (spec AC19)
- [ ] AC10 — GIVEN the dish, category and menu of spec AC21–AC23, WHEN each is deleted and brought back, THEN each ends where spec AC21–AC23 say
- [ ] AC11 — GIVEN any restaurant, WHEN the guest or staff home page or menu is read, THEN the answer carries a chosen variant for every kind of component (spec AC25)
- [ ] AC12 — GIVEN a category or dish of another restaurant, WHEN any endpoint names it, THEN it is not found (spec AC29)
- [ ] AC13 — GIVEN the names dish "🍔", dish "Бургер 1/2" and category "Сок 100%", WHEN each is saved, THEN "🍔" is refused with 400 and the code `invalidCharacters` on the name, and the other two are saved (spec AC30, categories and dishes)

## References
- Spec: SPEC-0002 — Menu display and editing (FR5–FR11, FR14, FR15, FR18, FR20–FR26, FR28, FR29, FR35; AC2, AC5–AC10, AC13, AC17–AC19, AC20–AC23, AC25, AC29, AC30 for categories and dishes)
- Depends on: ML-0015 — menus, publishing, order storage, soft delete
- Related: ML-0017 — images of categories and dishes; ML-0018 — the pages that show it
- Architecture: [ADR-0010](../../architecture/adr/ADR-0010-partner-as-tenant.md),
  [ADR-0022](../../architecture/adr/ADR-0022-permissions-gates-and-policies.md),
  [ADR-0023](../../architecture/adr/ADR-0023-menu-editing-on-the-guest-page.md)

## Notes

### Explicitly out of scope
- Images — ML-0017.
- Any page or editing tool — ML-0018 to ML-0020.
