# Roadmap

_The order of work towards the current goal. What each item means in detail lives in
its spec, story or ADR — this page only says what comes next and where it stands._

**Last updated:** 2026-11-11

## Current goal: start selling

Restaurants can join through the MenuLabs partner, manage their menu, and guests can open
that menu by QR code or NFC tap ([PRD](PRD.md)).

## Order of work

Agreed with the developer on 2026-10-25; reordered by the developer on 2026-11-01 —
sign-in and restaurant sign-up before the guest menu.

| # | Item | What it delivers | Starts with | Status | Links |
|---|------|------------------|-------------|--------|-------|
| 4 | Guest menu | The menu model and the guest menu page in `customers`, opened from a QR or NFC link | `/spec` | Not started | — |
| 5 | Menu editing in the admin app | A restaurant manages its own menu | `/spec` | Not started | — |
| 6 | Email sending | Password reset and email confirmation, which sign-in leaves out until emails can be sent ([ADR-0017](../architecture/adr/ADR-0017-single-sign-on-identity.md)). Before a second partner joins | `/architecture` | Not started | — |

_Status: Not started · In progress · Done. When a spec, story or ADR is created for an
item, its link goes in the last column; the item is Done when all of them are finished._

## Open decisions

_None._

## Decided along the way

- **A demo restaurant before sign-up exists** (2026-10-25): "Demo Restaurant" with the
  slug `demo`, seeded by hand with MenuLabs in ML-0003. Its menu comes with item 4.
- **Each restaurant on its own subdomain** (2026-10-31): `demo.menulabs.localhost`, the
  API only on the internal network, and the address every caller names in the
  `X-Request-Host` header gives the partner and the restaurant (revised 2026-11-01) — this answers how an API request names its restaurant, which blocked
  ML-0004 ([ADR-0016](../architecture/adr/ADR-0016-restaurant-subdomains.md)).

## Done

| Item | Links |
|------|-------|
| Nx workspace with the five packages | [ML-0001](../stories/done/ML-0001-nx-workspace-skeleton/0-story.md) |
| Container images and local Postgres | [ML-0002](../stories/done/ML-0002-containers-and-local-compose/0-story.md) |
| Data foundation and the MenuLabs partner — Prisma and migrations, partner and restaurant scoping in the app and in the database, the partner, domain and restaurant tables, MenuLabs and Demo Restaurant seeded, and every API request resolved to its partner and restaurant from its address | [ML-0003](../stories/done/ML-0003-database-foundation-and-seed/0-story.md), [ML-0004](../stories/done/ML-0004-request-context-from-address/0-story.md), [ADR-0016](../architecture/adr/ADR-0016-restaurant-subdomains.md) |
| Sign-in (authentication) — staff sign in on the partner's domain into one SSO session and reach any restaurant of their company without signing in again | [ADR-0017](../architecture/adr/ADR-0017-single-sign-on-identity.md), [ADR-0019](../architecture/adr/ADR-0019-partner-sso-sign-in.md), [SPEC-0001](../specs/SPEC-0001-restaurant-sign-up-and-staff-sign-in.md), [ML-0005](../stories/done/ML-0005-closed-by-default-api/0-story.md), [ML-0007](../stories/done/ML-0007-staff-sign-in-and-tokens-api/0-story.md), [ML-0008](../stories/done/ML-0008-token-refresh-and-sign-out-api/0-story.md), [ML-0009](../stories/done/ML-0009-partners-sign-up-and-sign-in-pages/0-story.md), [ML-0010](../stories/done/ML-0010-admin-signed-in-shell/0-story.md), [ADR-0021](../architecture/adr/ADR-0021-frontend-api-sdk.md) |
| Restaurant sign-up through the partner link — restaurants join the platform on their own | [SPEC-0001](../specs/SPEC-0001-restaurant-sign-up-and-staff-sign-in.md), [ML-0006](../stories/done/ML-0006-restaurant-sign-up-api/0-story.md), [ADR-0018](../architecture/adr/ADR-0018-companies-and-role-assignments.md), [ML-0011](../stories/done/ML-0011-companies-and-role-assignments-api/0-story.md), [ML-0009](../stories/done/ML-0009-partners-sign-up-and-sign-in-pages/0-story.md), [ADR-0020](../architecture/adr/ADR-0020-frontend-design-system.md) |
