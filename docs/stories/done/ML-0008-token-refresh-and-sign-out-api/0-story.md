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
Staying signed in at a restaurant while the SSO session lives, signing out everywhere,
and telling the admin where to go to sign in (FR12, FR15, FR16;
[ADR-0019](../../../architecture/adr/ADR-0019-partner-sso-sign-in.md)).

- **The guard refreshes tokens by itself**: an expired access token with a valid refresh
  token — its SSO session still alive — gets a new pair on the same request; the old
  refresh token is replaced and the session slides 30 days on. A replaced refresh token
  presented again within 30 seconds gets a new access token only; later it **revokes the
  whole SSO session** — every restaurant's tokens and its `ssoToken` — and the request
  gets 401 (FR12).
- **`POST /api/auth/sign-out`**, closed: revokes **every SSO session** of the identity,
  on every device, and clears the cookies here (FR16).
- **`GET /api/auth/sign-in-address`**, public on a restaurant's address: the partner's
  SSO endpoint carrying this restaurant's address, `{ signInUrl }`, built from the
  template (FR15, FR19).

## Acceptance criteria
- [ ] AC1 — GIVEN an expired access token and a valid refresh token, WHEN any closed request is made, THEN it succeeds, a new pair of cookies is set, the old refresh token no longer works, and the SSO session ends 30 days from now (spec AC11)
- [ ] AC2 — GIVEN a refresh token that was replaced more than 30 seconds ago, WHEN it is presented again, THEN the whole SSO session is revoked — the request gets 401, and the tokens at the person's other restaurants and the `ssoToken` of that session no longer work (spec AC11)
- [ ] AC3 — GIVEN a valid refresh token whose SSO session has ended or was revoked, WHEN a request is made, THEN it gets 401 and no new tokens (spec FR10, FR12)
- [ ] AC4 — GIVEN an Owner signed in on two devices, WHEN they sign out on one, THEN neither device's tokens nor SSO sessions work, and the cookies are cleared on the first (spec AC14)
- [ ] AC5 — GIVEN `demo.menulabs.localhost`, WHEN `GET /api/auth/sign-in-address` is called with no sign-in, THEN it answers with MenuLabs' SSO endpoint carrying `demo.menulabs.localhost` (spec FR15)
- [ ] AC6 — GIVEN the route-walking test from ML-0005, WHEN it runs, THEN sign-in-address passes as public on a restaurant's address only, and sign-out is closed everywhere (spec AC9)
- [ ] AC7 — GIVEN a refresh token replaced less than 30 seconds ago, WHEN it is presented again — several requests left one page at once — THEN the request succeeds with a new access cookie and no refresh cookie, and the session stays alive (spec AC11)

## References
- Spec: SPEC-0001 — Restaurant sign-up and staff sign-in (FR12, FR15, FR16, FR19; AC9, AC11, AC14)
- Depends on: ML-0007 — Staff sign-in and tokens in the API
- Related: ML-0010 — the admin uses all three
- Architecture: [ADR-0017](../../../architecture/adr/ADR-0017-single-sign-on-identity.md),
  [ADR-0019](../../../architecture/adr/ADR-0019-partner-sso-sign-in.md)
- Patterns: [`nest-dev.md`](../../../../.claude/agents/nest-dev.md) — Multi-Tenancy Scoping,
  Permission / Role System, Redirects

## Notes

### Explicitly out of scope
- "Sign out of one device" (SPEC-0001 non-goal).
