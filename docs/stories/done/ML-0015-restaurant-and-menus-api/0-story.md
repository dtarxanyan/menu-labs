---
id: ML-0015
title: The restaurant's settings and its menus, in the API
parent_spec: SPEC-0002
depends_on: [ML-0014]
linked_stories: [ML-0016]
created: 2026-11-14
---

# ML-0015: The restaurant's settings and its menus, in the API

**Scope:** backend — `code/backend/` (a menu module, `restaurant`, migrations, seed); the
sign-up and sign-in forms in `code/partners/` (the name rule, placeholders)

## What to build
The restaurant's new settings and its menus, with publishing (SPEC-0002 FR1–FR4, FR7,
FR8, FR13, FR16, FR18, FR20–FR22, FR24 for menus, FR26, FR28).

- **The restaurant:** time zone, currency, language and a "published" flag — `Asia/Yerevan`,
  AMD, Armenian, not published at sign-up and for those that exist; the seed publishes
  Demo Restaurant.
- **Menus:** name and description per language, a slug made from the name and never
  changed, a "published" flag, an order. A new restaurant — and each existing one — gets
  "Main menu" at `main`, not published.
- **Reading:** the guest's home page — the published menus in order — open on a
  restaurant address, answering as an unknown address does when the restaurant is not
  published; the staff's home page, closed, with everything not deleted marked.
- **Names** (SPEC-0002 FR7; SPEC-0001 FR2, FR4, FR23): a menu's and a restaurant's name
  allow only Armenian, Russian and Latin letters (with accents), digits, spaces and
  `& ' - . , ( ) « » “ ” " ’ –`, with at least one letter or digit — checked by the API
  and by the sign-up form; the `restaurant` slug for an empty result goes. Every field of
  the sign-up and sign-in forms gets its placeholder.
- **Edits:** create, change, reorder, publish and unpublish menus; publish and unpublish
  the restaurant; delete a menu softly and bring it back. Each its own operation with its
  policy, written to the menu's history.

## Acceptance criteria
- [ ] AC1 — GIVEN a restaurant signed up after this story, WHEN it is stored, THEN its time zone is `Asia/Yerevan`, its currency AMD, its language Armenian, it is not published, and it has one unpublished "Main menu" at `main` (spec AC1)
- [ ] AC2 — GIVEN a menu with an empty or 121-character name, a 501-character description, or no name in the restaurant's language, WHEN it is saved, THEN it is refused with 400 naming each failing field (spec AC2)
- [ ] AC3 — GIVEN a menu "Бар", WHEN it is renamed "Night bar", THEN its slug is `bar` before and after (spec AC3)
- [ ] AC4 — GIVEN a deleted menu with the slug `bar`, WHEN a new menu "Bar" is created, THEN it does not get `bar`; AND WHEN the deleted one is brought back, THEN it has `bar` again (spec AC4)
- [ ] AC5 — GIVEN a restaurant not published, WHEN the guest home page is read, THEN it answers as an unknown address does; AND the staff home page answers with the restaurant marked not published (spec AC11, API side)
- [ ] AC6 — GIVEN a published restaurant with one published and one unpublished menu, WHEN the guest home page is read, THEN only the published menu is in it; AND GIVEN none published, THEN the list is empty (spec AC12, AC13, API side)
- [ ] AC7 — GIVEN a person with `has_full_cook_access` or `has_full_accountant_access` only, WHEN they edit or publish a menu or read the staff home page, THEN it is refused with 403 (spec AC17, AC18)
- [ ] AC8 — GIVEN two edits of a menu's name, WHEN the history is read in the database, THEN both are there with who made them, when, and the menu before and after (spec AC20)
- [ ] AC9 — GIVEN a menu of another restaurant, WHEN any menu endpoint names it, THEN it is not found (spec AC29)
- [ ] AC10 — GIVEN the menu names "Бар!" and "Café", WHEN each is saved, THEN "Бар!" is refused with 400 and the code `invalidCharacters` on the name, and "Café" gets the slug `cafe` (spec AC30, menus)
- [ ] AC11 — GIVEN restaurant names "Burger House", "Ресторан «Арарат»", "Արարատ", "Admin" and a name whose slug would run past 63 characters, WHEN they are signed up under one partner, THEN their slugs are `burger-house`, `restoran-ararat`, `ararat`, `admin-2`, and one of at most 63 characters cut at a word boundary; AND a second "Burger House" gets `burger-house-2`; AND GIVEN the names "🍔🍔" and "!!!", WHEN they are signed up, THEN each is refused with 400 and the code `invalidCharacters` on the name, in the browser and by the API, and nothing is created (SPEC-0001 AC4)
- [ ] AC12 — GIVEN the sign-up and sign-in pages, WHEN opened in Armenian, English or Russian, THEN every field shows its placeholder from SPEC-0001 FR23 in that language (SPEC-0001 AC20)

## References
- Spec: SPEC-0002 — Menu display and editing (FR1–FR4, FR7, FR8, FR13, FR16, FR18, FR20–FR22, FR24, FR26, FR28; AC1–AC4, AC11–AC13, AC17, AC18, AC20, AC29, AC30 for menus)
- Spec: SPEC-0001 — Restaurant sign-up and staff sign-in, 1.12 (FR2, FR4, FR23; AC4, AC20) — the name rule and the placeholders, added while implementing (developer, 2026-11-15)
- Depends on: ML-0014 — permissions, for every closed route's policy
- Related: ML-0016 — categories, which go into menus
- Architecture: [ADR-0010](../../architecture/adr/ADR-0010-partner-as-tenant.md),
  [ADR-0022](../../architecture/adr/ADR-0022-permissions-gates-and-policies.md),
  [ADR-0023](../../architecture/adr/ADR-0023-menu-editing-on-the-guest-page.md)

## Notes

### Patterns still TBD that this story needs
- In `nest-dev.md`: soft delete, and a uniqueness rule that a deleted row does not block —
  except a menu's slug.
- How order is stored so an item goes between two others without renumbering (spec
  §14) — decided here, used by ML-0016 too.
- How menu texts per language are stored.

### Explicitly out of scope
- Categories in menus — ML-0016, with the names of categories and dishes.
- Any page — ML-0018.
