---
id: ML-0004
title: Request context resolved from the address
depends_on: [ML-0003]
linked_stories: []
created: 2026-10-25
---

# ML-0004: Request context resolved from the address

**Scope:** backend

## What to build
Every API request finds out which partner, and which restaurant, it belongs to from the
**address it names in the `X-Request-Host` header**, before anything else runs, and hands that context to the database scoping
built in [ML-0003](../ML-0003-database-foundation-and-seed/0-story.md)
([ADR-0012](../../../architecture/adr/ADR-0012-domains-and-context-resolution.md),
[ADR-0016](../../../architecture/adr/ADR-0016-restaurant-subdomains.md)). Every caller
sends that header — browser apps the domain their page is on, server apps the domain the
guest opened — and the API does not read the request's own host. Nothing in the path
names the partner or the restaurant:

1. The header's value is taken without its port and in lower case. No header resolves
   nothing.
2. A host in the domain lookup that is a **partner domain** resolves the partner, with no
   restaurant — `menulabs.localhost`.
3. Otherwise the first label is split off: if the rest is a partner domain, the first
   label is the **slug** of a restaurant under that partner — `demo.menulabs.localhost`.
4. Anything else resolves nothing, and the request is rejected.
5. The resolved partner and restaurant become the request's context, and every database
   transaction in that request sets them with `SET LOCAL`
   ([ADR-0008](../../../architecture/adr/ADR-0008-postgres-rls-tenant-backstop.md)).

The header's name is a setting, not a constant in code, so the infrastructure chosen
before the first deploy changes a value, not the logic (ADR-0016).

A restaurant's own domain (resolving the restaurant from a domain it owns) is not part
of this story — no restaurant has one yet.

## Acceptance criteria
- [ ] AC1 — GIVEN a request whose `X-Request-Host` is `menulabs.localhost`, WHEN its context is resolved, THEN the partner is MenuLabs and no restaurant is in context
- [ ] AC2 — GIVEN a request whose `X-Request-Host` is `demo.menulabs.localhost`, WHEN its context is resolved, THEN the partner is MenuLabs and the restaurant is the demo restaurant
- [ ] AC3 — GIVEN a request with no `X-Request-Host`, or whose `X-Request-Host` matches no domain, or is a subdomain of a partner domain that names none of that partner's restaurants, WHEN it arrives, THEN it is rejected and nothing partner-owned or restaurant-owned is read
- [ ] AC4 — GIVEN two requests in flight at once for two different restaurants, WHEN each reads the restaurant table, THEN each sees only its own restaurant

## References
- Depends on: ML-0003 — Database foundation, isolation policies and the MenuLabs seed
- Architecture: [ADR-0008](../../../architecture/adr/ADR-0008-postgres-rls-tenant-backstop.md),
  [ADR-0010](../../../architecture/adr/ADR-0010-partner-as-tenant.md),
  [ADR-0012](../../../architecture/adr/ADR-0012-domains-and-context-resolution.md),
  [ADR-0016](../../../architecture/adr/ADR-0016-restaurant-subdomains.md),
  [api-contracts](../../../architecture/api-contracts.md)
- Patterns: [`nest-dev.md`](../../../../.claude/agents/nest-dev.md) — Multi-Tenancy Scoping
- Local setup: [local-development](../../../../.claude/local-development.md) — `.localhost`
  hostnames, and the `/etc/hosts` lines Node and curl need for them
- Roadmap: item 1, [roadmap](../../../product/roadmap.md)

## Notes

### Resolved: how an API request names its restaurant
By the address in its `X-Request-Host` header. Settled by
[ADR-0016](../../../architecture/adr/ADR-0016-restaurant-subdomains.md), accepted
2026-10-31 and revised 2026-11-01: each restaurant is on `<slug>.<partner-domain>`, the
API is reached only over the internal network, and every caller names the address in
the header. This was the blocker that kept the story from being planned.

### Decisions this story needed — settled in planning
Answered by the developer on 2026-11-01; the answers are in
[the plan](1-plan.md#decisions-made-in-planning) and in `nest-dev.md`.
1. **Where in the NestJS request lifecycle the context is resolved** — a middleware, on
   every route.
2. **What a rejected address gets back** — 404.
3. **Caching the domain lookup** — not now; an open question for before the first deploy
   ([infrastructure](../../../architecture/infrastructure.md)).

### Explicitly out of scope
- Restaurant domains (a restaurant on its own hostname).
- Checking a signed-in account against the context — there is no sign-in yet.
- How the AI Lambda and the WebSocket carry context — open in ADR-0012, not needed yet.
- Sending the header from the apps, and the dev-server proxies for `/api` — with the first
  app that calls the API.
- The proxy and network on AWS — before the first deploy.
