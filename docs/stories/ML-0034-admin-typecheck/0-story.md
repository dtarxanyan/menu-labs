---
id: ML-0034
title: The admin's typecheck passes
depends_on: []
linked_stories: [ML-0029]
created: 2026-12-16
---

# ML-0034: The admin's typecheck passes

**Scope:** to be settled when the story is taken — `code/admin/` (its test project's
TypeScript settings and specs)

## What to build
A refactor, not a blocker (developer, 2026-12-16, moved from ML-0029's open issues). The
admin's `typecheck` target fails, and failed on `main` before ML-0029 too (9 errors at
7206fbb, 10 after ML-0029): the test project reads the app's declarations from `dist/`,
which the build replaces (TS6305), and `settings.spec.ts` has an untyped `it.each`. The
app's own `tsc`, lint, tests and build pass.

The details are to be discussed when the story is taken.

## Acceptance criteria
- [ ] AC1 — GIVEN the admin on `main` WHEN `yarn nx typecheck admin` runs THEN it passes with no errors

## References
- Related: ML-0029 — the "Tables" page, where the failure was recorded

## Notes
- Whether the other apps' test projects have the same `dist/` problem is to be checked
  then.
