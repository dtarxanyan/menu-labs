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
([ADR-0017](../../architecture/adr/ADR-0017-single-sign-on-identity.md)).

- The `auth` module, with **one list of public endpoints**: method, path, and the kind of
  address it is public on — the partner domain or a restaurant's address (FR11).
- A guard on every route that refuses with **401** anything not on the list. Signed-in
  requests do not exist yet — tokens come with ML-0007 — so for now every route off the
  list is refused.
- A **test that walks every route** of the application on a partner domain and on a
  restaurant's address, and fails if one off the list answers without a sign-in (FR13).
- The API's **cross-origin allow-list** setting: cross-origin calls are answered only
  from the origins it names — the local dev servers locally, none on AWS (FR20,
  [ADR-0016](../../architecture/adr/ADR-0016-restaurant-subdomains.md)).

No table, no sign-in yet.

## Acceptance criteria
- [ ] AC1 — GIVEN every route of the API, WHEN each is called with no sign-in on `menulabs.localhost` and on `demo.menulabs.localhost`, THEN only the routes on the public list, on the kind of address it names, answer without 401 (spec AC9)
- [ ] AC2 — GIVEN a route added to the application and not to the public list, WHEN the route-walking test runs, THEN it fails, naming that route (spec FR13)
- [ ] AC3 — GIVEN the cross-origin setting lists `http://demo.menulabs.localhost:4400`, WHEN a browser call comes from that origin, THEN it is allowed with credentials; AND WHEN it comes from an origin not in the list, or the list is empty, THEN it is not allowed (spec FR20)

## References
- Spec: SPEC-0001 — Restaurant sign-up and staff sign-in (FR11, FR13, FR20; AC9)
- Related: ML-0006 — Restaurant sign-up in the API; ML-0007 — Staff sign-in and tokens in the API
- Architecture: [ADR-0016](../../architecture/adr/ADR-0016-restaurant-subdomains.md),
  [ADR-0017](../../architecture/adr/ADR-0017-single-sign-on-identity.md),
  [api-contracts](../../architecture/api-contracts.md)
- Patterns: [`nest-dev.md`](../../../.claude/agents/nest-dev.md) — Permission / Role
  System (TBD), Multi-Tenancy Scoping, Testing

## Notes

### Patterns still TBD that this story needs
- **Permission / Role System** in `nest-dev.md` — how the guard is wired and how a route
  is marked public. ADR-0017 fixes one list in the `auth` module rather than a decorator;
  the guard's shape is open.
- What a route's "kind of address" is read from — the scope the middleware already
  resolved (a restaurant in scope or not).

### Explicitly out of scope
- Tokens, cookies and accounts — ML-0006, ML-0007.
- The starter's `GET /api` welcome route: whether it is put on the public list or removed
  is decided in planning — it is not a product endpoint.
