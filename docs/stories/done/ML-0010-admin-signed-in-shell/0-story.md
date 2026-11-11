---
id: ML-0010
title: The admin, signed in
parent_spec: SPEC-0001
depends_on: [ML-0007, ML-0008, ML-0009]
linked_stories: []
created: 2026-11-01
---

# ML-0010: The admin, signed in

**Scope:** frontend — `code/admin/`

## What to build
The admin at `<restaurant address>/admin`, just far enough to show who is signed in where
(FR10, FR14–FR17).

- **Arriving with a code:** exchange it with the API, then remove it from the address bar
  (FR10).
- **Signed in:** the restaurant's name, the email signed in, a language switcher and
  "Sign out" (FR14).
- **Not signed in**, or no longer: ask the API where to sign in — the partner's SSO
  endpoint carrying this restaurant's address — and go there. With a live SSO session the
  person comes straight back with a code; without one they sign in on the partner's page
  first, then come back to this restaurant's admin (FR15,
  [ADR-0019](../../../architecture/adr/ADR-0019-partner-sso-sign-in.md)).
- **"Sign out":** sign out everywhere, then the partner's sign-in page (FR16).
- **Languages:** Armenian by default, Armenian / English / Russian, remembered in the
  browser (FR17).
- **Calling the API:** `X-Request-Host` with the page's domain, the address built from
  the setting, as in ML-0009 (FR20).

## Acceptance criteria
- [ ] AC1 — GIVEN a signed-in Owner, WHEN the admin opens, THEN it shows the restaurant's name, the email, the language switcher and "Sign out" (spec AC12)
- [ ] AC2 — GIVEN the admin opened with a valid code, WHEN it loads, THEN the Owner is signed in and the code is no longer in the address bar (spec AC8)
- [ ] AC3 — GIVEN no valid sign-in at Demo Restaurant and no SSO session, WHEN `demo.menulabs.localhost:4400/admin` opens, THEN the browser goes through MenuLabs' SSO endpoint to its sign-in page, and after signing in there it is back in Demo Restaurant's admin; AND GIVEN a live SSO session of the Owner, THEN it is back in the admin without a password being asked (spec AC13)
- [ ] AC4 — GIVEN an Owner signed in in two browsers, WHEN they press "Sign out" in one, THEN that one is on the partner's sign-in page, and the other is sent there on its next request (spec AC14)
- [ ] AC5 — GIVEN the admin opened for the first time, WHEN it renders, THEN it is in Armenian; AND WHEN English or Russian is chosen, THEN it switches and stays so on the next visit (spec AC15)

## References
- Spec: SPEC-0001 — Restaurant sign-up and staff sign-in (FR10, FR14–FR17, FR20; AC8, AC12–AC15)
- Depends on: ML-0007 — exchange, session and the SSO endpoint; ML-0008 — refresh,
  sign-out, sign-in address; ML-0009 — the sign-in page it sends people to, and how the apps call
  the API
- Architecture: [ADR-0016](../../../architecture/adr/ADR-0016-restaurant-subdomains.md),
  [ADR-0017](../../../architecture/adr/ADR-0017-single-sign-on-identity.md),
  [ADR-0019](../../../architecture/adr/ADR-0019-partner-sso-sign-in.md)
- Local setup: [local-development](../../../../.claude/local-development.md) — ports, hosts
- Patterns: [`react-dev.md`](../../../../.claude/agents/react-dev.md) — the SPA's routing
  (TBD) and whatever ML-0009 decides

## Notes

### Patterns still TBD that this story needs
In `react-dev.md`: the admin SPA's router, and anything ML-0009 leaves undecided for a
Vite app rather than a Next one.

### Explicitly out of scope
- Anything else in the admin — menus, staff, settings — later specs.
- The restaurant list on the partner's domain, and sign-in for restaurant-only staff
  (SPEC-0001 non-goals).
