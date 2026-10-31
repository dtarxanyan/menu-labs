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
Every API request finds out which partner, and which restaurant, it belongs to from its
address, before anything else runs, and hands that context to the database scoping
built in [ML-0003](../done/ML-0003-database-foundation-and-seed/0-story.md)
([ADR-0012](../../architecture/adr/ADR-0012-domains-and-context-resolution.md)):

1. The **hostname** is looked up in the domain table. A partner domain resolves the
   partner.
2. If the host resolved only a partner, the **path** names the restaurant.
3. The resolved partner and restaurant become the request's context, and every database
   transaction in that request sets them with `SET LOCAL`
   ([ADR-0008](../../architecture/adr/ADR-0008-postgres-rls-tenant-backstop.md)).

A restaurant's own domain (resolving the restaurant from the hostname) is not part of
this story — no restaurant has one yet.

## Acceptance criteria
- [ ] AC1 — GIVEN a request whose host is `menulabs.localhost` and whose address names no restaurant, WHEN its context is resolved, THEN the partner is MenuLabs and no restaurant is in context
- [ ] AC2 — GIVEN a request whose host is `menulabs.localhost` and whose address names the demo restaurant, WHEN its context is resolved, THEN the partner is MenuLabs and the restaurant is the demo restaurant
- [ ] AC3 — GIVEN a request whose host matches no domain, WHEN it arrives, THEN it is rejected and nothing partner-owned or restaurant-owned is read
- [ ] AC4 — GIVEN two requests in flight at once for two different restaurants, WHEN each reads the restaurant table, THEN each sees only its own restaurant

## References
- Depends on: ML-0003 — Database foundation, isolation policies and the MenuLabs seed
- Architecture: [ADR-0008](../../architecture/adr/ADR-0008-postgres-rls-tenant-backstop.md),
  [ADR-0010](../../architecture/adr/ADR-0010-partner-as-tenant.md),
  [ADR-0012](../../architecture/adr/ADR-0012-domains-and-context-resolution.md),
  [api-contracts](../../architecture/api-contracts.md)
- Patterns: [`nest-dev.md`](../../../.claude/agents/nest-dev.md) — Multi-Tenancy Scoping
- Local setup: [local-development](../../../.claude/local-development.md) — `.localhost`
  hostnames
- Roadmap: item 1, [roadmap](../../product/roadmap.md)

## Notes

### Blocking: how an API request names its restaurant
ADR-0012 says the first path segment names the restaurant — `menulabs.com/burger-house`.
That is the address a person opens. But the API answers under `/api`, so for an API call
the first segment is `api`, and nothing written down says where the restaurant goes:
`/api/<restaurant>/...`, a header set by the calling app, or something else. The same
gap covers how the `customers` app, rendering a page on the server, passes the guest's
original host on to the API. This is a system-level question — it shapes every endpoint
— and needs `/architecture` before this story is planned.

### Decisions this story needs, and that nobody has made yet
1. **Where in the NestJS request lifecycle the context is resolved** — middleware, guard,
   or interceptor (the open half of the Multi-Tenancy Scoping pattern in `nest-dev.md`).
2. **What an unknown host gets back** — 403 or 404, also open in that pattern.
3. **A known host with a path that names no restaurant** — a partner-level request, or
   rejected. ADR-0012 does not say.
4. **Caching the domain lookup.** ADR-0012 says the lookup "must stay narrow, read-only,
   and cached". Whether caching is built now, and how it is invalidated, is undecided.

### Explicitly out of scope
- Restaurant domains (a restaurant on its own hostname).
- Checking a signed-in account against the context — there is no sign-in yet.
- How the AI Lambda and the WebSocket carry context — open in ADR-0012, not needed yet.
