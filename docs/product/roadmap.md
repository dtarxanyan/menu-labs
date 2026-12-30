# Roadmap

_The order of work towards the current goal. What each item means in detail lives in
its spec, story or ADR — this page only says what comes next and where it stands._

**Last updated:** 2026-12-29

## Current goal: start selling

Restaurants can join through the MenuLabs partner, manage their menu, and guests can open
that menu by QR code or NFC tap ([PRD](PRD.md)) — the platform free for 3 months, then
9 999 AMD a month, and AI paid apart, only as used, up to a limit the restaurant sets.

## Order of work

Agreed with the developer on 2026-10-25; reordered by the developer on 2026-11-01 —
sign-in and restaurant sign-up before the guest menu; on 2026-11-11 the guest menu and menu editing
became items 4–9, one spec each; on 2026-11-22 the partner's landing page set what is sold and
the order below (items 13–21 added, 6 and 9 widened); on 2026-12-29 the deploy to AWS
(item 24) came next after QR codes, then the AI foundation (item 13) and the AI waiter
(item 18) built on it.

| # | Item | What it delivers | Starts with | Status | Links |
|---|------|------------------|-------------|--------|-------|
| 4 | Menu: display and editing | One menu for guests and the admin, the admin's with editing tools: categories, dishes in several categories each with its own order there, reordering by drag and drop or by sort order, hiding a dish; the 404 page and the partner domain's root; Demo Restaurant's menu. Leaves room for branding, section variants and voice later; the partner's page (ML-0021), built to the agreed landing mock-up | `/architecture` — where editing lives — then `/spec` | Done (ML-0025, the clean-up of unconfirmed image uploads, follows on its own) | [ADR-0022](../architecture/adr/ADR-0022-permissions-gates-and-policies.md), [ADR-0023](../architecture/adr/ADR-0023-menu-editing-on-the-guest-page.md), [SPEC-0002](../specs/SPEC-0002-menu-display-and-editing.md), [ADR-0024](../architecture/adr/ADR-0024-image-service.md), [ADR-0025](../architecture/adr/ADR-0025-secrets-out-of-git.md), [ADR-0026](../architecture/adr/ADR-0026-pages-module.md), [ML-0012](../stories/done/ML-0012-secrets-out-of-git/0-story.md), [ML-0013](../stories/done/ML-0013-pages-module/0-story.md), [ML-0014](../stories/done/ML-0014-permissions-gates-and-policies/0-story.md), [ML-0015](../stories/done/ML-0015-restaurant-and-menus-api/0-story.md), [ML-0016](../stories/done/ML-0016-categories-and-dishes-api/0-story.md), [ML-0017](../stories/done/ML-0017-images-api/0-story.md), [ML-0025](../stories/ML-0025-image-upload-clean-up/0-story.md), [ML-0018](../stories/done/ML-0018-guest-pages/0-story.md), [ML-0019](../stories/done/ML-0019-edit-mode-content/0-story.md), [ML-0020](../stories/done/ML-0020-edit-mode-order-and-delete/0-story.md), [ML-0021](../stories/done/ML-0021-partner-page/0-story.md), [ML-0022](../stories/done/ML-0022-menu-order-named-sort-order/0-story.md), [ADR-0027](../architecture/adr/ADR-0027-management-and-plain-modules.md), [ML-0023](../stories/done/ML-0023-plain-and-management-modules/0-story.md) |
| 15 | QR codes for tables | A code per table, a printable table card; the order knows its table | `/spec` | In progress | [SPEC-0003](../specs/SPEC-0003-qr-codes-for-tables.md), [ML-0032](../stories/ML-0032-staff-action-history/0-story.md), [ML-0026](../stories/done/ML-0026-guests-identity-kinds-and-role-groups/0-story.md), [ML-0027](../stories/done/ML-0027-areas-and-tables-api/0-story.md), [ML-0028](../stories/done/ML-0028-table-scan-api/0-story.md), [ML-0029](../stories/done/ML-0029-admin-tables-page/0-story.md), [ML-0030](../stories/done/ML-0030-table-cards-and-qr-codes/0-story.md), [ML-0031](../stories/done/ML-0031-table-scan-on-guest-pages/0-story.md), [ML-0033](../stories/ML-0033-set-table-number/0-story.md), [ADR-0032](../architecture/adr/ADR-0032-spots-and-the-table-code.md), [ADR-0033](../architecture/adr/ADR-0033-guests-identity-kinds-and-role-groups.md) |
| 24 | Deploy to `dev` on AWS | What is already built runs on AWS at the lowest cost: the Terraform foundation, the domain, the database, the API, the frontends, CI/CD | `/story` | In progress | [ADR-0035](../architecture/adr/ADR-0035-lowest-cost-hosting-on-lambda.md), [ADR-0036](../architecture/adr/ADR-0036-database-on-neon-free-plan.md), [ML-0036](../stories/done/ML-0036-terraform-foundation/0-story.md), [ML-0037](../stories/done/ML-0037-domain-and-certificates/0-story.md), [ML-0038](../stories/done/ML-0038-database-on-neon/0-story.md), [ML-0039](../stories/ML-0039-api-on-lambda/0-story.md), [ML-0040](../stories/ML-0040-frontends-on-aws/0-story.md), [ML-0041](../stories/ML-0041-ci-cd-to-dev/0-story.md) |
| 13 | AI foundation | The AI layer with a replaceable provider (CLAUDE.md: kept behind an abstraction), and metering of each restaurant's AI use | `/architecture` | Not started | — |
| 18 | AI waiter | Answers guests in their language, tells each dish's story, offers first what the restaurant wants to sell | `/spec` | Not started | — |
| 8 | Orders | A guest orders from the table, calls the waiter and asks for the bill; the order is split by position for the kitchen (positions frozen for now: orders are built without them first) | `/spec` | Not started | [ADR-0031](../architecture/adr/ADR-0031-realtime-postgres-notify-and-sse.md), [ADR-0037](../architecture/adr/ADR-0037-realtime-through-a-websocket-push-service.md), [ADR-0032](../architecture/adr/ADR-0032-spots-and-the-table-code.md), [ADR-0033](../architecture/adr/ADR-0033-guests-identity-kinds-and-role-groups.md) |
| 14 | Menu from a photo | A photo of the paper menu becomes the menu: categories, dishes, prices, descriptions and the dishes' photos | `/spec` | Not started | — |
| 6 | Menu translation by AI — 100+ languages | Dish and category texts translated into any language; the guest picks one from a searchable list. Was Armenian, English and Russian: the PRD and SPEC-0002 (FR8, FR17) change with it | `/spec` | Not started | — |
| 9 | Kitchen screen and printing | A screen per position with timers, "ready" and the stop-list; orders printed on small kitchen printers. Was printing alone | `/architecture` — how a web app prints — then `/spec` | Not started | — |
| 16 | Notifications | To staff: a new order, a waiter call, the bill, "ready", the stop-list | `/architecture` | Not started | — |
| 17 | Subscription, AI limit and payment | The platform free for 3 months, then 9 999 AMD a month; AI paid apart from day one: the restaurant sets a limit from 999 AMD and pays only what AI used, never more; at the limit the AI waiter is hidden from guests until a new limit | `/architecture` — the payment provider | Not started | — |
| 19 | Voice management | The owner and the cook by voice: add a dish, change a price, hide one, "tan is finished" | `/architecture` — voice — then `/spec` | Not started | — |
| 5 | Ingredients and their attributes | Optional ingredients per dish; attributes such as allergens and diet, suggested by AI when an ingredient is added; guests see them on the dish | `/spec`, after item 13 | Not started | — |
| 20 | Guests and marketing | Guest sign-up with a bonus (the restaurant's own guest base), a personal link with bonuses for friends' orders, promotions the AI proposes, newsletters | `/spec` | Not started | — |
| 21 | NFC tags | The menu opened by touching a tag on the table; the tag carries a QR code too | `/spec` | Not started | — |
| 10 | Email sending | Password reset and email confirmation, which sign-in leaves out until emails can be sent ([ADR-0017](../architecture/adr/ADR-0017-single-sign-on-identity.md)). Before a second partner joins | `/architecture` | Not started | — |
| 12 | Deleting and bringing back in the admin | Deleting a menu, a category or a dish, and bringing a deleted one back, in the restaurant's admin — edit mode on the menu offers neither (SPEC-0002, FR37). The API already does both | `/spec` | Not started | [SPEC-0002 §14](../specs/SPEC-0002-menu-display-and-editing.md) |
| 7 | Prices in other currencies | Rates from an outside service, refreshed as often as a setting says | `/architecture` — the rates service — then `/spec` | Not started | — |
| 22 | Dish QR codes on the paper menu | Optional. A QR code printed by each dish on the restaurant's paper menu; the guest scans it and the dish is added to their order | `/spec` | Not started | — |
| 23 | Action history in the admin | The restaurant's history of every staff action — who did what, and when — shown in the admin ([ADR-0034](../architecture/adr/ADR-0034-staff-action-history.md)) | `/spec` | Not started | [ADR-0034](../architecture/adr/ADR-0034-staff-action-history.md) |

_Status: Not started · In progress · Done. When a spec, story or ADR is created for an
item, its link goes in the last column; the item is Done when all of them are finished._

## Open decisions

_None._

## Decided along the way

- **Lowest-cost hosting before the first deploy** (2026-12-22): with no partners yet,
  `/architecture` chose the cheapest setup that runs what is built, to be upgraded when
  needed — every server on AWS Lambda behind CloudFront
  ([ADR-0035](../architecture/adr/ADR-0035-lowest-cost-hosting-on-lambda.md), replacing
  ADR-0003), the database on Neon's free plan
  ([ADR-0036](../architecture/adr/ADR-0036-database-on-neon-free-plan.md)), and realtime
  through a WebSocket push service the API announces to
  ([ADR-0037](../architecture/adr/ADR-0037-realtime-through-a-websocket-push-service.md),
  amending ADR-0031). The Orders spec builds on ADR-0037.
- **The order foundation before Orders** (2026-11-28): `/architecture` "Order
  foundation" settled the technical ground the Orders spec stands on — realtime events
  from database triggers to the browser over SSE
  ([ADR-0031](../architecture/adr/ADR-0031-realtime-postgres-notify-and-sse.md), replacing
  ADR-0005), tables (`spot`) and the table code in `?table=`
  ([ADR-0032](../architecture/adr/ADR-0032-spots-and-the-table-code.md)), guests of the
  partner with identities of their own kind, and roles in groups
  ([ADR-0033](../architecture/adr/ADR-0033-guests-identity-kinds-and-role-groups.md)), all
  accepted 2026-11-29. QR codes for tables (item 15) moved before Orders (item 8). Positions are
  frozen: a dish may have several, decided later; orders are built without them first.
  Ordering from home is for registered guests only (item 20).

- **The landing page sets the order of work** (2026-11-22): the partner's page agreed on a
  mock-up while planning ML-0021 —
  [mock-up](https://claude.ai/artifact/6n2MJXS8C3YE1FA1GCbCN2) — sells AI (menu from a photo,
  voice management, an AI waiter in 100+ languages), marketing (guest base, referral
  bonuses, AI promotions, newsletters), the kitchen screen and notifications, QR and NFC,
  and pricing. The items above follow it.

- **Pricing changed while building the partner's page** (2026-11-23): not "every feature
  free, AI from a balance" but the platform free for 3 months, then 9 999 AMD a month,
  and AI on a limit the restaurant sets (from 999 AMD, paid only as used, never more; no
  80% notice, no balance to refund). Items 16 and 17 follow it (developer, ML-0021).

- **Module boundaries and API paths before categories and dishes** (2026-11-15):
  planning ML-0016 paused for plain and management modules
  ([ADR-0027](../architecture/adr/ADR-0027-management-and-plain-modules.md)) and the API
  paths by audience (item 11); both are built, each in its own story, before ML-0016.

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
| API paths by audience — every endpoint under its audience's prefix, `/api/public` and `/api/staff` (later `client`, `partner`), the SDK grouped the same way, and the route test holding it; done before ML-0016 with the module boundaries | [ADR-0027](../architecture/adr/ADR-0027-management-and-plain-modules.md), [ML-0023](../stories/done/ML-0023-plain-and-management-modules/0-story.md), [ADR-0028](../architecture/adr/ADR-0028-api-paths-by-audience.md), [ML-0024](../stories/done/ML-0024-api-paths-by-audience/0-story.md) |
