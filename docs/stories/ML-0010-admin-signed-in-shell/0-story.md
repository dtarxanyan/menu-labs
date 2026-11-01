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
- **Not signed in**, or no longer: ask the API for the partner's sign-in page and go
  there; after signing in, the person comes back to this restaurant's admin (FR15).
- **"Sign out":** sign out everywhere, then the partner's sign-in page (FR16).
- **Languages:** Armenian by default, Armenian / English / Russian, remembered in the
  browser (FR17).
- **Calling the API:** `X-Request-Host` with the page's domain, the address built from
  the setting, as in ML-0009 (FR20).

## Acceptance criteria
- [ ] AC1 — GIVEN a signed-in Owner, WHEN the admin opens, THEN it shows the restaurant's name, the email, the language switcher and "Sign out" (spec AC12)
- [ ] AC2 — GIVEN the admin opened with a valid code, WHEN it loads, THEN the Owner is signed in and the code is no longer in the address bar (spec AC8)
- [ ] AC3 — GIVEN no valid sign-in, WHEN `demo.menulabs.localhost:4400/admin` opens, THEN the browser goes to MenuLabs' sign-in page, and after signing in there it is back in Demo Restaurant's admin (spec AC13)
- [ ] AC4 — GIVEN an Owner signed in in two browsers, WHEN they press "Sign out" in one, THEN that one is on the partner's sign-in page, and the other is sent there on its next request (spec AC14)
- [ ] AC5 — GIVEN the admin opened for the first time, WHEN it renders, THEN it is in Armenian; AND WHEN English or Russian is chosen, THEN it switches and stays so on the next visit (spec AC15)

## References
- Spec: SPEC-0001 — Restaurant sign-up and staff sign-in (FR10, FR14–FR17, FR20; AC8, AC12–AC15)
- Depends on: ML-0007 — exchange and session; ML-0008 — refresh, sign-out,
  sign-in address; ML-0009 — the sign-in page it sends people to, and how the apps call
  the API
- Architecture: [ADR-0016](../../architecture/adr/ADR-0016-restaurant-subdomains.md),
  [ADR-0017](../../architecture/adr/ADR-0017-single-sign-on-identity.md)
- Local setup: [local-development](../../../.claude/local-development.md) — ports, hosts
- Patterns: [`react-dev.md`](../../../.claude/agents/react-dev.md) — the SPA's routing
  (TBD) and whatever ML-0009 decides

## Notes

### Patterns still TBD that this story needs
In `react-dev.md`: the admin SPA's router, and anything ML-0009 leaves undecided for a
Vite app rather than a Next one.

### Explicitly out of scope
- Anything else in the admin — menus, staff, settings — later specs.
- The personal cabinet.
