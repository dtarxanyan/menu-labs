---
id: ML-0022
title: A menu's place in order is named sort order, not position
depends_on: [ML-0015]
linked_stories: [ML-0016]
created: 2026-11-15
---

# ML-0022: A menu's place in order is named sort order, not position

**Scope:** backend, shared (SDK), docs — a refactor, no new behaviour

## What to build
In the glossary, a **Position** is a kitchen station. ML-0015 also used `position` for a
menu's place in order, so one word meant two things. The developer chose to rename the
order (documentation audit of ML-0015, 2026-11-15), before ML-0016 adds the same order to
categories and dishes:

- the column `menus.position` → `sort_order`, its `CHECK` with it, by a migration that
  keeps every row's value;
- in the code and the API: `position` → `sortOrder` — the Prisma field, the staff home
  page's answer, the request body, and `PUT /api/menus/:id/position` →
  `PUT /api/menus/:id/sort-order`;
- the SDK: `api.menus.move` sends to the new path with `{ sortOrder }`; the shared types
  follow;
- `nest-dev.md` (Order among siblings), `data-model.md`, `api-contracts.md`, the `menu`
  module doc.

## Acceptance criteria
- [ ] AC1 — GIVEN menus with their places in order, WHEN the migration runs, THEN each keeps its place, now in `sort_order`, and no column `position` is left on `menus`
- [ ] AC2 — GIVEN five menus, WHEN one is moved with `PUT /api/menus/:id/sort-order` to 9 and another to 0, THEN the first is last and the second first, and the staff home page answers each menu's `sortOrder`
- [ ] AC3 — GIVEN the backend, the shared SDK and the docs, WHEN they are searched for a menu's order named `position`, THEN none is left; the word stays only for the kitchen station of the glossary

## References
- Depends on: ML-0015 — the restaurant's settings and its menus, in the API
- Related: ML-0016 — categories and dishes, which take the same order and its name
- Architecture: [`nest-dev.md`](../../../.claude/agents/nest-dev.md) (Order among
  siblings), [data-model](../../architecture/data-model.md),
  [api-contracts](../../architecture/api-contracts.md),
  [glossary](../../product/glossary.md)

## Notes
- Staff still see and type "a position" on the page (SPEC-0002, FR23): that is the
  page's word for the number, not the code's name; the spec does not change.
