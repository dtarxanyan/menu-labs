---
id: ML-0009
title: Sign-up and sign-in pages on the partner's domain
parent_spec: SPEC-0001
depends_on: [ML-0006, ML-0007]
linked_stories: [ML-0010]
created: 2026-11-01
---

# ML-0009: Sign-up and sign-in pages on the partner's domain

**Scope:** frontend — `code/partners/`; backend — the environment setting and cross-origin calls

## What to build
The two pages a restaurateur sees on `menulabs.com`, served by `code/partners/`
([ADR-0014](../../../architecture/adr/ADR-0014-partners-signup-app.md)).

- **`/signup`** — restaurant name, email, password, password confirmation. On success the
  page sends the person to the address the API answered with; on failure it shows the
  API's messages next to the fields, or "This email is already registered" (FR1–FR3,
  FR6).
- **`/login`** — email and password. When it was opened carrying a restaurant address
  (sent by the SSO endpoint), that address goes to the API with them. The form is always
  shown, even to someone already signed in. On success, to the address the API answered
  with; on failure "Wrong email or password", or "Too many attempts, try again later"
  (FR7–FR9, [ADR-0019](../../../architecture/adr/ADR-0019-partner-sso-sign-in.md)).
- **Both pages let the API set the `ssoToken` cookie** — their calls send and accept
  cookies, cross-origin included locally (FR21).
- **Languages:** Armenian by default, a switcher for Armenian, English and Russian,
  remembered in the browser; every text a translation key (FR17).
- **Calling the API:** every call carries `X-Request-Host` with the domain the page is
  on; the API's address is built from a setting — the page's own host plus a port
  locally, `/api` on AWS (FR20, [ADR-0016](../../../architecture/adr/ADR-0016-restaurant-subdomains.md)).
  The first app to call the API, so this is where that is built.
- **Cross-origin calls, locally only** (moved here from ML-0005; decided by the developer
  on 2026-11-01). On AWS a page and the API share one domain, so no call is cross-origin;
  locally only the port differs. A required setting **`APP_ENV`** names the environment —
  `local`, `dev`, `stage` or `prod`; `code/backend/.env` has `local`. With `local`, the
  API's built-in CORS answers any origin, with credentials (it reflects the calling
  origin, since `*` is not allowed with cookies); with any other value CORS is off. Not
  `NODE_ENV`, whose values change how libraries and Jest behave (FR20).

## Acceptance criteria
- [ ] AC1 — GIVEN `menulabs.localhost:4200/signup`, WHEN a restaurant name, a new email and a valid password twice are submitted, THEN the browser ends up on the new restaurant's admin address with a code (spec AC1)
- [ ] AC2 — GIVEN the sign-up page, WHEN a field fails the API's checks, or the email is already registered, THEN the page shows the message for that field, or "This email is already registered", and stays (spec AC2, AC3)
- [ ] AC3 — GIVEN `menulabs.localhost:4200/login`, WHEN the right email and password are submitted, THEN the browser ends up on the restaurant's admin address with a code; AND WHEN they are wrong, THEN "Wrong email or password" is shown; AND after 5 failures, "Too many attempts" (spec AC5, AC6, AC7)
- [ ] AC7 — GIVEN `menulabs.localhost:4200/login` opened carrying the address of a restaurant of the Owner's company, WHEN the right email and password are submitted, THEN the browser ends up on that restaurant's admin with a code (spec AC5, AC13)
- [ ] AC8 — GIVEN a sign-up or a sign-in from these pages, WHEN it succeeds, THEN the browser holds the `ssoToken` cookie for `menulabs.localhost` (spec AC1, AC5)
- [ ] AC4 — GIVEN either page opened for the first time, WHEN it renders, THEN it is in Armenian; AND WHEN English or Russian is chosen, THEN the page switches and stays in that language on the next visit (spec AC15)
- [ ] AC5 — GIVEN any call these pages make to the API, WHEN it is sent, THEN it carries `X-Request-Host` with the page's domain, and goes to the address built from the setting (spec FR20)
- [ ] AC6 — GIVEN `APP_ENV=local`, WHEN a browser call comes from `http://demo.menulabs.localhost:4400`, THEN it is allowed with credentials; AND GIVEN any other `APP_ENV`, WHEN the same call comes, THEN it is not allowed; AND GIVEN no `APP_ENV`, THEN the API does not start (spec FR20)

## References
- Spec: SPEC-0001 — Restaurant sign-up and staff sign-in (FR1–FR3, FR6–FR9, FR17, FR20, FR21; AC1–AC3, AC5–AC7, AC13, AC15)
- Depends on: ML-0006 — sign-up in the API; ML-0007 — sign-in in the API
- Related: ML-0010 — where these pages send the person
- Architecture: [ADR-0014](../../../architecture/adr/ADR-0014-partners-signup-app.md),
  [ADR-0016](../../../architecture/adr/ADR-0016-restaurant-subdomains.md),
  [ADR-0017](../../../architecture/adr/ADR-0017-single-sign-on-identity.md),
  [ADR-0019](../../../architecture/adr/ADR-0019-partner-sso-sign-in.md)
- Local setup: [local-development](../../../../.claude/local-development.md) — ports, hosts
- Patterns: [`react-dev.md`](../../../../.claude/agents/react-dev.md) — most still TBD

## Notes

### Patterns still TBD that this story needs
In `react-dev.md`: routing in the Next app, forms and their validation messages,
translations (which library, where the texts live), calling the API (where the client
lives, how the header and the address are set), styling and components. The first
frontend story — all of them are decided in its planning.

### Explicitly out of scope
- Showing the restaurant's address before sign-up (SPEC-0001 non-goal).
- The admin — ML-0010.
- The restaurant list on the partner's domain (SPEC-0001 non-goal).
