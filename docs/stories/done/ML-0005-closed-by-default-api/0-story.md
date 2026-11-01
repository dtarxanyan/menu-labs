---
id: ML-0005
title: The API closed by default, and the auth module
parent_spec: SPEC-0001
depends_on: []
linked_stories: [ML-0006, ML-0007]
created: 2026-11-01
---

# ML-0005: The API closed by default, and the auth module

**Scope:** backend

## What to build
The `auth` module's frame and the rule every later endpoint lives under: **nothing
answers without a sign-in unless it is on the public list**
([ADR-0017](../../../architecture/adr/ADR-0017-single-sign-on-identity.md)).

- The `auth` module, with **one list of public endpoints**: method, path, and the kind of
  address it is public on — the partner domain or a restaurant's address (FR11).
- A guard on every route that refuses with **401** anything not on the list. Signed-in
  requests do not exist yet — tokens come with ML-0007 — so for now every route off the
  list is refused.
- A **test that walks every route** of the application on a partner domain and on a
  restaurant's address, and fails if one off the list answers without a sign-in (FR13).

No table, no sign-in yet.

## Acceptance criteria
- [ ] AC1 — GIVEN every route of the API, WHEN each is called with no sign-in on `menulabs.localhost` and on `demo.menulabs.localhost`, THEN only the routes on the public list, on the kind of address it names, answer without 401 (spec AC9)
- [ ] AC2 — GIVEN a route added to the application and not to the public list, WHEN the route-walking test runs, THEN it fails, naming that route (spec FR13)

## References
- Spec: SPEC-0001 — Restaurant sign-up and staff sign-in (FR11, FR13; AC9)
- Related: ML-0006 — Restaurant sign-up in the API; ML-0007 — Staff sign-in and tokens in the API
- Architecture: [ADR-0016](../../../architecture/adr/ADR-0016-restaurant-subdomains.md),
  [ADR-0017](../../../architecture/adr/ADR-0017-single-sign-on-identity.md),
  [api-contracts](../../../architecture/api-contracts.md)
- Patterns: [`nest-dev.md`](../../../../.claude/agents/nest-dev.md) — Permission / Role
  System (TBD), Multi-Tenancy Scoping, Testing

## Notes

### Patterns this story needed — settled in planning
Answered by the developer on 2026-11-01; the answers are in
[the plan](1-plan.md#decisions-made-in-planning) and in `nest-dev.md`.
- **Permission / Role System** — one global `SignedInGuard`, and a public list whose
  entries name the controller method, built with `publicEndpoint(...)`. Roles stay open.
- **The kind of address** — read from the request's scope: a restaurant in scope is a
  restaurant address.

### Explicitly out of scope
- Tokens, cookies and accounts — ML-0006, ML-0007.
- Cross-origin calls — moved to ML-0009, the first story with a browser calling the API
  (developer's decision, 2026-11-01).
- The starter's `GET /api` welcome route — removed in planning; it was not a product
  endpoint.
