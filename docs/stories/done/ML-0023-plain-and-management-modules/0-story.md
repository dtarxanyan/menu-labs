---
id: ML-0023
title: Plain and management modules in the backend that is built
depends_on: []
linked_stories: [ML-0016]
created: 2026-11-15
---

# ML-0023: Plain and management modules in the backend that is built

**Scope:** backend, docs — a refactor, no new behaviour

## What to build
The backend built so far rearranged to [ADR-0027](../../architecture/adr/ADR-0027-management-and-plain-modules.md),
so ML-0016 builds categories and dishes on it:

- **`domain` merged into `pages`**: `pages` owns the `domains` table and answers an
  address's partner and restaurant slug; it imports only `database`.
- **`auth` as a management module**: `AddressScopeService.resolveScope` turns an address
  into the scope, asking `restaurant` for the restaurant by slug — the request-context
  middleware and sign-in call it; the guard asks `restaurant` for the company and gives it
  to `rbac`; the controller of `GET /api/rbac/allowed-actions` moves here.
- **`rbac`** takes the company as a parameter and imports only `database`.
- **The public endpoints and the route policies** move to `src/app/`.
- **`menu-management`**, new: `MenuController` and `RestaurantController` move into it,
  with the edits that write history; `menu` and `restaurant` import only `database`.
- **A test of the import rules**, reading every module's imports.
- **Docs**: the modules index and descriptions (`domain` removed, `menu-management`
  added, which kind each is), `nest-dev.md`, `overview.md`, `api-contracts.md` where a
  module is named.

## Acceptance criteria
- [ ] AC1 — GIVEN every backend module, WHEN the import-rules test reads their imports, THEN each plain module imports only `database`, no management module imports another, and no plain module imports a management one
- [ ] AC2 — GIVEN a partner's domain, a restaurant's address and an address that names nothing, WHEN a request comes to each, THEN it is in the same scope as before — the partner, the partner and the restaurant, or 404
- [ ] AC3 — GIVEN every route of the API, WHEN the route tests and the allowed-actions test run, THEN every path, public list entry, policy and action name is the same as before the moves
- [ ] AC4 — GIVEN the backend, WHEN it is searched for a `domain` module, THEN none is left, and the modules index lists `pages` with the `domains` table and `menu-management` as a management module

## References
- Related: ML-0016 — categories and dishes, built on `menu-management`; roadmap item 11
  (API paths by audience) comes after this story and before ML-0016
- Architecture: [ADR-0027](../../architecture/adr/ADR-0027-management-and-plain-modules.md),
  [ADR-0022](../../architecture/adr/ADR-0022-permissions-gates-and-policies.md),
  [ADR-0026](../../architecture/adr/ADR-0026-pages-module.md),
  [`nest-dev.md`](../../../.claude/agents/nest-dev.md) (Plain and management modules)

## Notes
- No path, table, action name or answer changes; the tests that exist prove the moves.
