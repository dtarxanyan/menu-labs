---
id: ML-0024
title: The endpoints built so far, under their audience's path
depends_on: [ML-0023]
linked_stories: [ML-0016]
created: 2026-11-15
---

# ML-0024: The endpoints built so far, under their audience's path

**Scope:** backend, shared (SDK), frontend (test support), docs — moves, no new behaviour

## What to build
The routes built so far rearranged to
[ADR-0028](../../architecture/adr/ADR-0028-api-paths-by-audience.md), so ML-0016 adds its
routes the same way:

- **The guest's menus** to `/api/public/menus` (`PublicMenuController`, in
  `menu-management/public/`).
- **Every other menu route** to `/api/staff/menus/…` (`StaffMenuController`) and
  publishing the restaurant to `/api/staff/restaurant/…` (`StaffRestaurantController`),
  in `menu-management/staff/`; each folder with its own `dto/`.
- **Unchanged**: `/api/auth/…`, `/api/pages/links`, `/api/rbac/allowed-actions`.
- **The route test** also checks the prefixes: every route under an audience's prefix
  or among the shared ones; everything under `public/` on the public list; nothing under
  `staff/` on it, each with a policy; outside `public/` only sign-up, sign-in, the SSO
  endpoint, the code exchange and `pages/links` open.
- **The SDK**: `api.public.menus.…`, `api.staff.menus.…`, `api.staff.restaurant.…` in
  `shared/src/api/<audience>/`; the groups `api.menus` and `api.restaurant` gone; the fake
  clients of `admin` and `partners` follow.
- **Docs**: `api-contracts.md` (the new paths), notes in ADR-0021 (SDK groups) and
  ADR-0022 (action names), the `menu-management` module doc, `nest-dev.md` where a path
  is named.

## Acceptance criteria
- [ ] AC1 — GIVEN the API, WHEN its routes are listed, THEN the guest's menus are at `/api/public/menus`, every other menu route under `/api/staff/menus`, publishing the restaurant under `/api/staff/restaurant`, and `/api/auth/…`, `/api/pages/links` and `/api/rbac/allowed-actions` are where they were
- [ ] AC2 — GIVEN the route test, WHEN it runs, THEN it fails naming a route under `staff/` put on the public list, or one under `public/` left off it, and passes on the application as it is
- [ ] AC3 — GIVEN the menus' and the restaurant's tests on the new paths, WHEN they run, THEN every answer, history row and refusal is the same as before, and the allowed actions name the moved routes by their new controllers (`staffMenu.create`)
- [ ] AC4 — GIVEN the SDK, WHEN `api.public.menus` and `api.staff.menus` / `api.staff.restaurant` are called, THEN each calls its new path and method, and `api.menus` and `api.restaurant` no longer exist

## References
- Depends on: ML-0023 — plain and management modules
- Related: ML-0016 — categories and dishes, built on these paths
- Architecture: [ADR-0028](../../architecture/adr/ADR-0028-api-paths-by-audience.md),
  [ADR-0027](../../architecture/adr/ADR-0027-management-and-plain-modules.md),
  [ADR-0022](../../architecture/adr/ADR-0022-permissions-gates-and-policies.md),
  [ADR-0021](../../architecture/adr/ADR-0021-frontend-api-sdk.md)

## Notes
- No answer, table, policy or behaviour changes; the existing tests, moved to the new
  paths, prove it.
