---
id: ML-0006
title: Restaurant sign-up in the API
parent_spec: SPEC-0001
depends_on: [ML-0005]
linked_stories: [ML-0007, ML-0009]
created: 2026-11-01
---

# ML-0006: Restaurant sign-up in the API

**Scope:** backend + database

## What to build
`POST /api/auth/sign-up`, public on a partner domain: a restaurant, its Owner and the
Owner's identity, created all at once, answered with the restaurant's admin address
carrying a one-time code (FR1–FR6).

- **Tables** ([data-model](../../architecture/data-model.md), Accounts and Sign-in):
  identities (platform-level, `auth` only), restaurant staff (restaurant-owned, linked to
  an identity, role Owner), one-time codes (platform-level, `auth` only), sign-in
  redirects (partner-owned, read-only to the API). Migrations with their policies and
  grants.
- **Validation:** four required fields; email format; password 8–128 characters;
  confirmation equal (FR2).
- **An email already on the platform**, in any letter case, is refused with 409 (FR3).
- **The slug** from the restaurant's name by the rules of FR4.
- **All or nothing:** identity (scrypt), restaurant under the partner the domain resolves
  to, Owner staff account (FR5).
- **The answer:** the partner's redirect rule for restaurant staff applied to the new
  restaurant, with a one-time code bound to that restaurant, valid 60 seconds (FR6, FR10,
  FR19). The seed adds MenuLabs' rule — locally `http://{restaurantAddress}:4400/admin`.
- The code's lifetime is a setting (FR18).

## Acceptance criteria
- [ ] AC1 — GIVEN the MenuLabs domain, WHEN a restaurant name, a new email and a valid password twice are posted to sign-up, THEN an identity, a restaurant under MenuLabs and an Owner staff account linked to that identity exist, and the answer is 201 with the restaurant's admin address carrying a one-time code (spec AC1)
- [ ] AC2 — GIVEN a sign-up with a missing field, an invalid email, a password shorter than 8 or longer than 128, or a confirmation that differs, WHEN it is posted, THEN it gets 400 naming each failing field, and nothing is created (spec AC2)
- [ ] AC3 — GIVEN an email that already belongs to an identity, in any letter case, WHEN it is used to sign up, THEN it gets 409 and nothing is created (spec AC3)
- [ ] AC4 — GIVEN restaurant names "Burger House", "Ресторан Арарат", "Արարատ", "🍔🍔", "Admin" and a name whose slug would run past 63 characters, WHEN they are signed up under one partner, THEN their slugs are `burger-house`, `restoran-ararat`, `ararat`, `restaurant`, `admin-2`, and one of at most 63 characters cut at a word boundary; AND a second "Burger House" gets `burger-house-2` (spec AC4)
- [ ] AC5 — GIVEN a sign-up that fails after the identity is written, WHEN it is retried, THEN nothing from the failed attempt remains — no identity without a restaurant, no restaurant without an Owner (spec §11)
- [ ] AC6 — GIVEN a sign-up request that also carries an address of its own, WHEN the answer is built, THEN its address is the partner's rule applied to the restaurant, and the address from the request is ignored (spec AC16)
- [ ] AC7 — GIVEN a restaurant's address, WHEN sign-up is posted there, THEN it gets 401 — it is public only on a partner domain (spec §11)

## References
- Spec: SPEC-0001 — Restaurant sign-up and staff sign-in (FR1–FR6, FR18, FR19; AC1–AC4, AC16)
- Depends on: ML-0005 — The API closed by default, and the auth module
- Related: ML-0007 — exchanges the code this story issues; ML-0009 — the sign-up page
- Architecture: [ADR-0011](../../architecture/adr/ADR-0011-separate-account-tables.md),
  [ADR-0016](../../architecture/adr/ADR-0016-restaurant-subdomains.md),
  [ADR-0017](../../architecture/adr/ADR-0017-single-sign-on-identity.md),
  [data-model](../../architecture/data-model.md)
- Patterns: [`nest-dev.md`](../../../.claude/agents/nest-dev.md) — Migrations,
  Multi-Tenancy Scoping, Request Handling & Validation (TBD), Controllers (TBD),
  Serialization (TBD)

## Notes

### Patterns still TBD that this story needs
- **Request Handling & Validation**, **Controllers**, **Serialization** in `nest-dev.md`
  — the first real endpoint.
- **Work that spans several statements in one transaction** — sign-up writes three rows
  across the platform level and a restaurant's scope, all or nothing. `nest-dev.md`
  defers this pattern "until it is first needed"; it is needed here.

### Open in the spec, settled in planning
- The longest restaurant name accepted.
- The transliteration tables for Armenian and Cyrillic.
- What sign-up answers on a partner with no redirect rule.

### Explicitly out of scope
- Exchanging the code, tokens, cookies — ML-0007.
- The sign-up page — ML-0009.
