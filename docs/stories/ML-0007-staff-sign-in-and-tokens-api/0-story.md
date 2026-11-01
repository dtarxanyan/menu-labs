---
id: ML-0007
title: Staff sign-in and tokens in the API
parent_spec: SPEC-0001
depends_on: [ML-0006]
linked_stories: [ML-0008, ML-0009, ML-0010]
created: 2026-11-01
---

# ML-0007: Staff sign-in and tokens in the API

**Scope:** backend + database

## What to build
Signing in, turning a code into tokens, and recognising a signed-in request (FR7–FR11).

- **`POST /api/auth/sign-in`**, public on a partner domain: email and password → the
  redirect template applied to the person's restaurant, with a one-time code (FR7).
  Every failure gets the same 401 (FR8).
- **Failed sign-ins:** a table (platform-level, `auth` only); 5 failures for one email
  block sign-in for it for 15 minutes with 429, even with the right password; a success
  clears the count (FR9).
- **`POST /api/auth/exchange`**, public on a restaurant's address: a valid code for this
  restaurant → access and refresh tokens, stored as hashes in a tokens table
  (platform-level, `auth` only), set as cookies — HttpOnly, `SameSite=Lax`, host-only,
  `Secure` on HTTPS. A used, expired or other restaurant's code → 401 (FR10).
- **The guard from ML-0005 now accepts a signed-in request**: a valid access token, and a
  staff account of its identity at the restaurant in scope. No valid token → 401; a
  valid identity with no account here → 403 (FR11).
- **`GET /api/auth/session`**, closed: `{ email, restaurant: { name } }`.
- Token lifetimes, the number of failures and the block's length are settings (FR18).

## Acceptance criteria
- [ ] AC1 — GIVEN an Owner's identity, WHEN they sign in on the MenuLabs domain with the right email and password, THEN the answer is 200 with their restaurant's admin address carrying a one-time code (spec AC5)
- [ ] AC2 — GIVEN an unknown email, a wrong password, or an identity with no restaurant under this partner, WHEN sign-in is tried, THEN each gets 401 with the same message (spec AC6)
- [ ] AC3 — GIVEN 5 failed sign-ins for one email, WHEN a 6th is tried within 15 minutes, even with the right password, THEN it gets 429; AND after a successful sign-in the count starts again (spec AC7)
- [ ] AC4 — GIVEN a valid code for a restaurant, WHEN it is exchanged on that restaurant's address, THEN the access and refresh cookies are set, HttpOnly, SameSite=Lax, on that domain only; AND the same code exchanged again, after 60 seconds, or on another restaurant's address gets 401 (spec AC8)
- [ ] AC5 — GIVEN a signed-in Owner, WHEN they call `GET /api/auth/session` at their restaurant, THEN they get their email and the restaurant's name; AND WHEN they call it with the same tokens on another restaurant's address, THEN they get 403 (spec AC10)
- [ ] AC6 — GIVEN a sign-in request that also carries an address of its own, WHEN the answer is built, THEN its address is the redirect template applied to the restaurant, and the address from the request is ignored (spec AC16)
- [ ] AC7 — GIVEN the route-walking test from ML-0005, WHEN it runs, THEN sign-in passes as public on a partner domain only, exchange on a restaurant's address only, and session is closed everywhere (spec AC9)

## References
- Spec: SPEC-0001 — Restaurant sign-up and staff sign-in (FR7–FR11, FR18; AC5–AC10, AC16)
- Depends on: ML-0006 — Restaurant sign-up in the API
- Related: ML-0008 — refresh and sign-out; ML-0009, ML-0010 — the pages
- Architecture: [ADR-0011](../../architecture/adr/ADR-0011-separate-account-tables.md),
  [ADR-0017](../../architecture/adr/ADR-0017-single-sign-on-identity.md),
  [data-model](../../architecture/data-model.md),
  [api-contracts](../../architecture/api-contracts.md)
- Patterns: [`nest-dev.md`](../../../.claude/agents/nest-dev.md) — Permission / Role
  System, Multi-Tenancy Scoping, Error Handling

## Notes

### Explicitly out of scope
- Refreshing tokens and signing out — ML-0008. Until then an expired access token simply
  gets 401.
- The pages — ML-0009, ML-0010.
