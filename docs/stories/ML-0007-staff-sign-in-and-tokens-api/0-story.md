---
id: ML-0007
title: Staff sign-in and tokens in the API
parent_spec: SPEC-0001
depends_on: [ML-0011]
linked_stories: [ML-0008, ML-0009, ML-0010]
created: 2026-11-01
---

# ML-0007: Staff sign-in and tokens in the API

**Scope:** backend + database

## What to build
The SSO session on the partner's domain, signing in, the SSO endpoint, turning a code
into a restaurant's tokens, and recognising a signed-in request (FR5's session, FR7–FR11,
FR18, FR19, FR21, FR22; [ADR-0019](../../architecture/adr/ADR-0019-partner-sso-sign-in.md)).

- **SSO sessions and tokens:** `sign_ins` (identity, sliding end, revoked) and `tokens`
  (kinds `sso`, `access`, `refresh`, as hashes, each tied to its session) — platform-level,
  `auth` only. The session lives 30 days from its last use (FR21).
- **Sign-up starts an SSO session** and sets the `ssoToken` cookie — HttpOnly,
  `SameSite=Lax`, partner host only, `Path=/api`, `Secure` on HTTPS (FR5, FR21).
- **`POST /api/auth/sign-in`**, public on a partner domain: email, password, optional
  restaurant address. Only for an identity with a company-level assignment under this
  partner. Starts an SSO session, sets `ssoToken`, answers with the address the SSO
  endpoint would choose (FR7). Every failure gets the same 401 (FR8).
- **Failed sign-ins:** a table (platform-level, `auth` only); 5 failures for one email
  block it for 15 minutes with 429, even with the right password; a success clears the
  count (FR9).
- **`GET /api/auth/sso`**, public on a partner domain: reads `ssoToken`, slides the
  session, and answers 302 by the table in FR22 — the sign-in page carrying the
  restaurant; that restaurant's admin with a code; or the company's only, or oldest,
  restaurant.
- **One class builds every redirect address** from the template settings and addresses
  the API resolved itself; a restaurant address from the request counts only if it
  resolves to a restaurant of this partner (FR19).
- **One-time codes carry their SSO session.**
- **`POST /api/auth/exchange`**, public on a restaurant's address: a valid code for this
  restaurant → an access token (15 minutes) and a refresh token belonging to the code's
  session, set as cookies — HttpOnly, `SameSite=Lax`, host-only, `Secure` on HTTPS. A
  used, expired or other restaurant's code → 401 (FR10).
- **The guard from ML-0005 accepts a signed-in request**: a valid access token whose
  session lives, and a role assignment in the restaurant's company — at company level or
  for this restaurant. No valid token → 401; no such assignment → 403 (FR11). It puts the
  signed-in person on the request for the handler.
- **`GET /api/auth/session`**, closed: `{ email, restaurant: { name } }`.
- **Settings** (FR18): the access token's and the session's lifetimes, the number of
  failures, the block's length, `SECURE_COOKIES`, and the templates for the partner's
  sign-in page and SSO endpoint.

## Acceptance criteria
- [ ] AC1 — GIVEN a successful sign-up, WHEN the answer comes, THEN an SSO session exists for the new identity and the `ssoToken` cookie is set — HttpOnly, SameSite=Lax, on the partner's host only, path `/api` (spec AC1, FR21)
- [ ] AC2 — GIVEN an Owner's identity, WHEN they sign in on the MenuLabs domain with the right email and password, THEN an SSO session starts, `ssoToken` is set, and the answer is 200 with their restaurant's admin address carrying a one-time code; AND WHEN they also give the address of a restaurant of their company, THEN the answer is that restaurant's (spec AC5)
- [ ] AC3 — GIVEN an unknown email, a wrong password, or an identity with no company-level role assignment under this partner, WHEN sign-in is tried, THEN each gets 401 with the same message (spec AC6)
- [ ] AC4 — GIVEN 5 failed sign-ins for one email, WHEN a 6th is tried within 15 minutes, even with the right password, THEN it gets 429; AND after a successful sign-in the count starts again (spec AC7)
- [ ] AC5 — GIVEN the SSO endpoint, WHEN it is called with no valid SSO session, THEN it redirects to the partner's sign-in page carrying the checked restaurant address; AND with a valid session and a restaurant of the person's company, to that restaurant's admin with a one-time code; AND with a valid session and no restaurant, or one outside their company, to their company's restaurant (spec AC17)
- [ ] AC6 — GIVEN a company with two restaurants and a valid SSO session of its Owner, WHEN the SSO endpoint or sign-in is reached with no restaurant given, THEN the person goes to the older restaurant (spec AC18)
- [ ] AC7 — GIVEN an SSO session last used 29 days ago, WHEN the SSO endpoint is visited, THEN it is valid and now ends 30 days from this visit; AND GIVEN one last used more than 30 days ago, THEN it is treated as no session (spec AC19)
- [ ] AC8 — GIVEN a valid code for a restaurant, WHEN it is exchanged on that restaurant's address, THEN the access and refresh cookies are set, HttpOnly, SameSite=Lax, on that domain only, belonging to the code's SSO session; AND the same code exchanged again, after 60 seconds, or on another restaurant's address gets 401 (spec AC8)
- [ ] AC9 — GIVEN two companies under one partner and the Owner of the first signed in, WHEN they call `GET /api/auth/session` at a restaurant of their company, THEN they get their email and the restaurant's name; AND at a restaurant of the second company, with the same tokens, they get 403 (spec AC10)
- [ ] AC10 — GIVEN a sign-up, sign-in or SSO request that carries an address of its own, or a restaurant address of another partner or one that resolves to nothing, WHEN the answer is built, THEN every address in it is built from the templates and the addresses the API resolved, and the given address is ignored (spec AC16)
- [ ] AC11 — GIVEN the route-walking test from ML-0005, WHEN it runs, THEN sign-in and SSO pass as public on a partner domain only, exchange on a restaurant's address only, and session is closed everywhere (spec AC9)

## References
- Spec: SPEC-0001 — Restaurant sign-up and staff sign-in (FR5, FR7–FR11, FR18, FR19, FR21, FR22; AC1, AC5–AC10, AC16–AC19)
- Depends on: ML-0011 — Companies and role assignments in the API
- Related: ML-0008 — refresh and sign-out; ML-0009, ML-0010 — the pages
- Architecture: [ADR-0017](../../architecture/adr/ADR-0017-single-sign-on-identity.md),
  [ADR-0018](../../architecture/adr/ADR-0018-companies-and-role-assignments.md),
  [ADR-0019](../../architecture/adr/ADR-0019-partner-sso-sign-in.md),
  [data-model](../../architecture/data-model.md),
  [api-contracts](../../architecture/api-contracts.md)
- Patterns: [`nest-dev.md`](../../../.claude/agents/nest-dev.md) — Permission / Role
  System, Redirects, Multi-Tenancy Scoping, Error Handling

## Notes

### Open for planning
- **How long the browser keeps `ssoToken`** (SPEC-0001 §14) — the session also slides on
  refreshes at a restaurant, where the cookie cannot be set again.
- The decisions in the paused draft of `1-plan.md` were taken before ADR-0018 and
  ADR-0019; each is re-checked against them.

### Explicitly out of scope
- Refreshing tokens and signing out — ML-0008. Until then an expired access token simply
  gets 401.
- The pages — ML-0009, ML-0010.
- The restaurant list on the partner's domain, and sign-in for restaurant-only staff
  (SPEC-0001 non-goals).
