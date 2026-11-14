---
id: ML-0013
title: The pages module and its links
parent_spec: SPEC-0001
depends_on: []
linked_stories: [ML-0018, ML-0019]
created: 2026-11-14
---

# ML-0013: The pages module and its links

**Scope:** backend — `code/backend/src/pages/`, `src/auth/`; frontend — `code/admin/`,
`code/shared/src/api/`

## What to build
One `pages` module that knows every page and builds every address
([ADR-0026](../../../architecture/adr/ADR-0026-pages-module.md); SPEC-0001 v1.11, FR15,
FR19, §9).

- **The module:** each page by name — `partnerHome`, `signUp`, `signIn`, the SSO
  endpoint, `restaurantHome`, `menu`, `admin`, `notFound` — with its app and path in code.
  `RedirectAddresses` moves here from `auth`; `auth` asks `pages`.
- **Settings:** `PARTNER_SITE_ADDRESS_TEMPLATE`, `RESTAURANT_SITE_ADDRESS_TEMPLATE`,
  `RESTAURANT_ADMIN_ADDRESS_TEMPLATE`, `API_ADDRESS_TEMPLATE`, read only by `pages`; they
  replace `PARTNER_SIGN_IN_ADDRESS_TEMPLATE` and `PARTNER_SSO_ADDRESS_TEMPLATE`.
- **`GET /api/pages/links`**, open on a partner domain and a restaurant address:
  `partner.{homeUrl, signUpUrl, signInUrl}` and, at a restaurant,
  `restaurant.{homeUrl, adminUrl, signInUrl}`.
- **`GET /api/auth/sign-in-address` is removed;** the admin takes `restaurant.signInUrl`
  from the links through the SDK.

## Acceptance criteria
- [ ] AC1 — GIVEN `X-Request-Host: menulabs.localhost`, WHEN the links are read, THEN they hold the partner's home, sign-up and sign-in addresses, and no `restaurant` block
- [ ] AC2 — GIVEN `X-Request-Host: demo.menulabs.localhost`, WHEN the links are read, THEN they also hold the restaurant's home, admin and sign-in addresses, the last being MenuLabs' SSO endpoint carrying `demo.menulabs.localhost`
- [ ] AC3 — GIVEN the API, WHEN `GET /api/auth/sign-in-address` is called, THEN it is not found; AND the admin, not signed in, still goes through the SSO endpoint and back (SPEC-0001 AC13)
- [ ] AC4 — GIVEN a sign-up, sign-in or SSO request that carries an address of its own, WHEN the answer is built, THEN every address in it is built by `pages` from its settings and resolved addresses, and the given address is ignored (SPEC-0001 AC16)
- [ ] AC5 — GIVEN the local settings, WHEN sign-up, sign-in and the SSO endpoint send a person on, THEN the addresses are the same as before this story (SPEC-0001 AC1, AC5, AC17)
- [ ] AC6 — GIVEN a missing base-address setting, or one without its placeholder, WHEN the API starts, THEN it stops naming it

## References
- Spec: SPEC-0001 — Restaurant sign-up and staff sign-in (v1.11: FR15, FR19, §9; AC1, AC5, AC13, AC16, AC17)
- Architecture: [ADR-0026](../../../architecture/adr/ADR-0026-pages-module.md),
  [ADR-0019](../../../architecture/adr/ADR-0019-partner-sso-sign-in.md)
- Patterns: [`nest-dev.md`](../../../../.claude/agents/nest-dev.md) — Redirects
- Related: ML-0018 and ML-0019 — the guest pages and the edit mode use the links

## Notes

### Open from ADR-0026, for the plan
- How a mismatch between a path in `pages` and an app's route is caught.

### Explicitly out of scope
- Links of the menu pages — `restaurantHome`, `menu`, `notFound` are known to the module
  here, but used from ML-0018 on.
- Dynamic pages.
