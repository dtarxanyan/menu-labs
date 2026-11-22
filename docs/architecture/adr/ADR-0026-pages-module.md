# ADR-0026: One `pages` module knows every page of the product and builds every address, from one base address per app

- **Status:** accepted
- **Date:** 2026-11-14
- **Deciders:** <owner>

> **Amended by [ADR-0030](ADR-0030-partner-landing-variants.md)** (accepted). `signUp`
> is the partner site's `/#signup` and `signIn` its `/#signin`; the `partner` block of
> `GET /api/pages/links` also carries the partner's `name`.

> **Note, 2026-11-15 ([ADR-0027](ADR-0027-management-and-plain-modules.md), ML-0023).**
> `pages` also owns the `domains` table, from the merged `domain` module: it answers the
> partner and the restaurant's slug an address names; the restaurant itself is found by
> `auth`. The rest stands.

> **Note, 2026-11-19 (ML-0018).** `GET /api/pages/links` is answered on an address under a
> partner's domain that names no restaurant too, with the `partner` block alone — the 404
> page links to it. Every other endpoint there answers 404, as before; the request runs in
> the partner's scope as a third kind of address (`nest-dev.md`, Permission / Role
> System). The rest stands.

## Context

The product's pages live in four apps on two kinds of address
([ADR-0016](ADR-0016-restaurant-subdomains.md)): the partner's page, sign-up and sign-in
in `partners` on the partner's domain; a restaurant's home page and its menus
(`/menu/<slug>`) in `customers`, and its admin under `/admin`, on the restaurant's
address; the SSO endpoint in the API.

Today the addresses a person is sent to are built by `RedirectAddresses` in the `auth`
module, from one template setting per target — the admin, the partner's sign-in, the SSO
endpoint ([ADR-0019](ADR-0019-partner-sso-sign-in.md)). The menu brings more links
across apps: the admin's "Menu" to the restaurant's home page, the menu page's "To
admin", the 404 page's link to the partner's page
([SPEC-0002](../../specs/SPEC-0002-menu-display-and-editing.md)). A template per page in
each app's settings would spread addresses over every app, and the question of how the
admin learns the menu page's address was left open
([ADR-0023](ADR-0023-menu-editing-on-the-guest-page.md)).

The developer wants one module that knows all the product's pages, holds their settings,
builds every link and redirect between apps, and can later serve dynamic pages, such as
a restaurant's landing pages.

## Decision

**A backend module, `pages`, knows every page of the product.** Each page has a name —
`partnerHome`, `signUp`, `signIn`, `restaurantHome`, `menu`, `admin`, `notFound`, the SSO
endpoint, and so on — and the module knows which app serves it and at which path. Every
address any part of the platform sends a person to, or links to across apps, is built
there. `RedirectAddresses` moves into it from `auth`; `auth` asks `pages` for the
addresses it answers with.

**The rule of ADR-0019 stands:** an address is built only from a setting and an address
the API resolved and checked itself — never one taken from the request.

**Settings hold one base address per app; paths live in the module's code.** The module
owns these settings — no other module reads them:

| Setting | Local value | On AWS |
|---|---|---|
| `PARTNER_SITE_ADDRESS_TEMPLATE` | `http://{partnerAddress}:4200` | `https://{partnerAddress}` |
| `RESTAURANT_SITE_ADDRESS_TEMPLATE` | `http://{restaurantAddress}:4300` | `https://{restaurantAddress}` |
| `RESTAURANT_ADMIN_ADDRESS_TEMPLATE` | `http://{restaurantAddress}:4400/admin` | `https://{restaurantAddress}/admin` |
| `API_ADDRESS_TEMPLATE` | `http://{address}:3000/api` | `https://{address}/api` |

They replace `PARTNER_SIGN_IN_ADDRESS_TEMPLATE` and `PARTNER_SSO_ADDRESS_TEMPLATE`;
`RESTAURANT_ADMIN_ADDRESS_TEMPLATE` keeps its name and value. The split is:

- **What differs between environments** — host, port, https — is a setting.
- **How an app is built** — `/login`, `/menu/<slug>` — is code. A path changes only when
  the app's own route changes, which is a code change anyway, made in the same commit.
- **What a restaurant chooses** — later, the paths of its own pages — is data, in the
  database.

**The frontends get addresses from the API, never from their own settings.** An open
endpoint, `GET /api/pages/links`, answers with the addresses for the request's address,
grouped by whose page it is:

```json
{
  "data": {
    "partner": { "homeUrl": "…", "signUpUrl": "…", "signInUrl": "…" },
    "restaurant": { "homeUrl": "…", "adminUrl": "…", "signInUrl": "…" }
  }
}
```

- On a partner's domain there is no `restaurant` block.
- `restaurant.signInUrl` is the partner's SSO endpoint carrying the restaurant's address.
  It replaces `GET /api/auth/sign-in-address`, which is removed
  ([SPEC-0001](../../specs/SPEC-0001-restaurant-sign-up-and-staff-sign-in.md) §9 changes
  with it).
- It is open: none of these addresses is secret, and a guest and the 404 page need them.
- The admin's "Menu" link and the menu page's "To admin" come from here, so neither the
  admin's `config.json` nor the guest app's settings get an address template.

**Links inside one app are relative paths** — the restaurant's home page links to
`/menu/bar` itself. They need no base address and no request.

**Dynamic pages come later, through the same module.** Nothing is built for them now.
When a restaurant gets pages of its own — a landing page, `/events` — they are stored in
the database, restaurant-owned ([ADR-0010](ADR-0010-partner-as-tenant.md)), and `pages`
resolves a path to what the guest app shows there. How, is decided with the landing
page's spec.

## Consequences

**Positive**

- One place knows every page and builds every address; a new page or a moved app is one
  change there.
- Four settings, one per app, however many pages there are.
- The frontends hold no address templates, so an app cannot link to a stale address of
  another.
- Answers ADR-0023's open question of how the admin learns the menu page's address.

**Negative**

- A path is written twice: in its app's route and in `pages`. A mismatch sends people to
  a 404, and no simple test can catch it, since the routes are in the frontends and the
  paths in the backend.
- A frontend makes one more request for the links.
- Moving `RedirectAddresses`, replacing two settings and removing `sign-in-address`
  touches built code and SPEC-0001.

**Neutral**

- Amends [ADR-0019](ADR-0019-partner-sso-sign-in.md): the addresses are built in
  `pages`, not in `auth`, from base addresses instead of one template per target.

## Open questions

- How a mismatch between a path in `pages` and an app's route is caught. Decided while
  planning the first story.
- How dynamic pages are stored and resolved — with the landing page's spec.

## Alternatives considered

**A template per page in the settings.** Rejected: the settings grow with every page, and
a path in a setting can change without the route it names.

**Address templates in each frontend's own settings**, such as `GUEST_SITE_ADDRESS_TEMPLATE`
in the admin's `config.json` (agreed earlier the same day, before this). Rejected:
addresses would be built in several apps again, and each app would need every other
app's base.

**A shared config in `code/shared/`.** Rejected: `shared` holds no constants and no logic
(CLAUDE.md), and the backend needs the addresses too.

**Paths in the settings too**, so they change without code. Rejected: a path changes only
with its app's route, which is code; per-restaurant paths belong in the database.
