---
id: ML-0018
title: The guest's pages
parent_spec: SPEC-0002
depends_on: [ML-0013, ML-0016, ML-0017]
linked_stories: [ML-0019]
created: 2026-11-14
---

# ML-0018: The guest's pages

**Scope:** frontend — `code/customers/`, `code/shared/` (components, SDK); backend — the
page links on an unknown restaurant's address, the image proportions; the seed (Demo)

## What to build
What a guest sees, rendered on the server by `customers` with no cache (SPEC-0002
FR13–FR17, FR29, FR32, FR33), mobile first, as agreed on the mock-up (ML-0018 planning).

- **Groundwork for `customers`** as for `partners`: server-only settings, the API read
  through the SDK on the server while the page renders, translations, the error page,
  tests — and the patterns `react-dev.md` lacked for it.
- **Home page** `/`: the restaurant's name, a language switcher, its published menus as
  links; "Menu coming soon" with none.
- **Menu page** `/menu/<slug>`: the restaurant's name linking home, a language switcher,
  the menu's name; a sticky category bar; each category a still cover from edge to edge
  with its name and number of dishes; each dish with its photo, name, price and
  description — as large photos or a list, the guest's choice, remembered; the photos
  move softly inside their frames; "Nothing in this menu right now" with none. A bottom
  bar holds the menus sheet — another menu in one tap — and the view switch.
- **Components** in `@menu-labs/shared/ui`, each drawn by the restaurant's chosen
  variant — one each for now — with room on a dish for labels later.
- **404:** an unknown or unpublished restaurant, an unpublished or deleted menu — HTTP 404
  and one plain page in the page's language, with a link to the partner's page.
- **Languages:** Armenian first, English and Russian, remembered; a text with none in the
  page's language shows in the restaurant's.
- **The API around it:** the page links answered on an address naming no restaurant (the
  partner's alone); the menu answers carry each kind's image proportion; the default
  proportions are a dish 16:10 and a category 21:9.
- **Demo Restaurant:** a description for every dish and a photo for every live one.

## Acceptance criteria
- [ ] AC1 — GIVEN Demo Restaurant's menus, WHEN `demo.menulabs.localhost:4300/menu/<slug>` opens, THEN the categories and dishes a guest may see show, in order, with photos (spec AC9, AC6 on the page)
- [ ] AC2 — GIVEN a restaurant not published, WHEN its home page or a menu opens, THEN the answer is the 404 page, the same as for an unknown address (spec AC11, AC27)
- [ ] AC3 — GIVEN one published and one unpublished menu, WHEN the home page opens, THEN only the published one is listed and no jump happens; AND the other's address answers 404 (spec AC12)
- [ ] AC4 — GIVEN no published menu, and a published menu with nothing to show, WHEN they open, THEN they answer 200 with "Menu coming soon" and "Nothing in this menu right now" (spec AC13)
- [ ] AC5 — GIVEN a dish named only in Armenian and the page in English, WHEN the menu opens, THEN the dish shows its Armenian name (spec AC14)
- [ ] AC6 — GIVEN the pages opened for the first time, WHEN they render, THEN they are in Armenian; AND a chosen language stays on the next visit (spec FR17)
- [ ] AC7 — GIVEN `nosuch.menulabs.localhost:4300/`, WHEN it opens, THEN HTTP 404 with the 404 page and a link to the partner's page (spec AC27)

## References
- Spec: SPEC-0002 — Menu display and editing (FR13–FR17, FR29, FR32, FR33; AC6, AC9, AC11–AC14, AC27)
- Depends on: ML-0013 — the partner's address for the 404 page; ML-0016 — the menus to
  read; ML-0017 — the photos
- Related: ML-0019 — the edit mode on these pages
- Architecture: [ADR-0013](../../architecture/adr/ADR-0013-nextjs-guest-menu-ssr.md),
  [ADR-0020](../../architecture/adr/ADR-0020-frontend-design-system.md),
  [ADR-0021](../../architecture/adr/ADR-0021-frontend-api-sdk.md),
  [ADR-0023](../../architecture/adr/ADR-0023-menu-editing-on-the-guest-page.md),
  [ADR-0026](../../architecture/adr/ADR-0026-pages-module.md)
- Patterns: [`react-dev.md`](../../../.claude/agents/react-dev.md) — the `customers` items
  still TBD

## Notes

### Open from the spec, for the plan
- How the 404 page on an address that resolves to no restaurant gets the partner's page
  address, and how the links answer for an unpublished restaurant without revealing it
  (spec §14).

### Explicitly out of scope
- Edit mode — ML-0019, ML-0020.
- The restaurant's landing page.
