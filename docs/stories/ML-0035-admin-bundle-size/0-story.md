---
id: ML-0035
title: The admin's bundle under Vite's size warning
depends_on: []
linked_stories: [ML-0029]
created: 2026-12-16
---

# ML-0035: The admin's bundle under Vite's size warning

**Scope:** to be settled when the story is taken — `code/admin/` (its routes and Vite
build)

## What to build
A refactor, not a blocker (developer, 2026-12-16, moved from ML-0029's open issues). The
admin's build is over Vite's 500 kB warning (624 kB, 197 kB gzipped, since ML-0029 step
5). One way is a page loaded only when it is opened; the way is to be decided when the
story is taken.

The details are to be discussed when the story is taken.

## Acceptance criteria
- [ ] AC1 — GIVEN the admin WHEN `yarn nx build admin` runs THEN Vite prints no chunk size warning

## References
- Related: ML-0029 — the "Tables" page, where the size was recorded

## Notes
- How a page loaded when opened fits React Router (react-dev.md, Routing) has no pattern
  yet: to be defined in the plan.
