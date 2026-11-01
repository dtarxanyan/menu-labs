---
id: ML-0008
title: Token refresh and sign-out in the API
parent_spec: SPEC-0001
depends_on: [ML-0007]
linked_stories: [ML-0010]
created: 2026-11-01
---

# ML-0008: Token refresh and sign-out in the API

**Scope:** backend

## What to build
Staying signed in, signing out everywhere, and telling the admin where to sign in
(FR12, FR15, FR16).

- **A middleware that refreshes tokens by itself**: an expired access token with a valid
  refresh token gets a new pair on the same request, and the old refresh token is
  replaced. A replaced refresh token presented again revokes every token of that sign-in,
  and the request gets 401 (FR12).
- **`POST /api/auth/sign-out`**, closed: revokes every token of the identity, on every
  device, and clears the cookies (FR16).
- **`GET /api/auth/sign-in-address`**, public on a restaurant's address: the sign-in page
  of the restaurant's partner, `{ signInUrl }` (FR15).

## Acceptance criteria
- [ ] AC1 — GIVEN an expired access token and a valid refresh token, WHEN any closed request is made, THEN it succeeds, a new pair of cookies is set, and the old refresh token no longer works (spec AC11)
- [ ] AC2 — GIVEN a refresh token that was already replaced, WHEN it is presented again, THEN every token of that sign-in is revoked and the request gets 401 (spec AC11)
- [ ] AC3 — GIVEN an Owner signed in on two devices, WHEN they sign out on one, THEN neither device's tokens work, and the cookies are cleared on the first (spec AC14)
- [ ] AC4 — GIVEN `demo.menulabs.localhost`, WHEN `GET /api/auth/sign-in-address` is called with no sign-in, THEN it answers with MenuLabs' sign-in page (spec FR15)
- [ ] AC5 — GIVEN the route-walking test from ML-0005, WHEN it runs, THEN sign-in-address passes as public on a restaurant's address only, and sign-out is closed everywhere (spec AC9)

## References
- Spec: SPEC-0001 — Restaurant sign-up and staff sign-in (FR12, FR15, FR16; AC11, AC14)
- Depends on: ML-0007 — Staff sign-in and tokens in the API
- Related: ML-0010 — the admin uses all three
- Architecture: [ADR-0017](../../architecture/adr/ADR-0017-single-sign-on-identity.md)
- Patterns: [`nest-dev.md`](../../../.claude/agents/nest-dev.md) — Multi-Tenancy Scoping,
  Permission / Role System

## Notes

### Open for planning
- Where the partner's sign-in page address comes from — the partner's domain plus
  `/login`, or a value stored with the partner. SPEC-0001 says the admin gets it from the
  API, not how the API knows it.

### Explicitly out of scope
- "Sign out of one device" — the personal cabinet, later.
