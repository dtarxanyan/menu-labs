# Module: pages

**Code:** `code/backend/src/pages/` · **Since:** ML-0013 (the `domains` table since ML-0023,
from the `domain` module)

## Responsibility

The web addresses: which partner a domain belongs to, and every page of the product that
has an address — the app serving it and its path — with every address a person is sent
to or linked to across apps ([ADR-0026](../../adr/ADR-0026-pages-module.md),
[ADR-0027](../../adr/ADR-0027-management-and-plain-modules.md)). Whether a restaurant
has a slug is `restaurant`'s to say; who may open a page is `auth`'s and `rbac`'s.

## Tables

| Table     | Class          | Notes                                                                                                             |
| --------- | -------------- | ----------------------------------------------------------------------------------------------------------------- |
| `domains` | platform-level | Read before any partner is known, so it has no policy. The API's role may only read it; domains are added by hand |

## What it provides

- `PagesService` (exported) — `resolveAddress(requestHost)`: the partner, and the slug of
  the restaurant the address names, or null ([ADR-0016](../../adr/ADR-0016-restaurant-subdomains.md));
  `findPartnerAddress(partnerId)`: the partner's one domain.
- `PageAddresses` (exported) — the address of each page from its app's base setting, its
  path, and an address the API resolved: the partner's home, sign-up and sign-in pages,
  the SSO endpoint, the restaurant's home page, the same page with a table's code
  (`/?table=<code>`, what a QR code holds, ML-0030), one of its menus (`/menu/<slug>`,
  ML-0028) and its admin. Sign-up and sign-in are the
  landing page's `/#signup` and `/#signin` (ADR-0030, accepted). Carries the `code`,
  `restaurant` and `table` query parameters.
- `GET /api/pages/links` (`PagesController`), public on a partner domain, a
  restaurant's address and an address under a partner's domain that names no restaurant
  (ML-0018 — the 404 page's link): the partner's page links, and the restaurant's when the
  address is one ([SPEC-0001](../../../specs/SPEC-0001-restaurant-sign-up-and-staff-sign-in.md)
  §9), with the partner's `name`, read from `partners`, which this module does not own and no
  module owns yet ([ADR-0030](../../adr/ADR-0030-partner-landing-variants.md), accepted).
  It reads it through its own `PartnerRepository` (`findName`), in the request's scope.
  Otherwise it needs nothing but this module's own table, so it stays here (ADR-0027).
- Its settings, read by no other module: `PARTNER_SITE_ADDRESS_TEMPLATE`,
  `RESTAURANT_SITE_ADDRESS_TEMPLATE`, `RESTAURANT_ADMIN_ADDRESS_TEMPLATE`,
  `API_ADDRESS_TEMPLATE`.

## Depends on

- `database` — `PrismaService`; `ScopeContextService`, for the partner and restaurant in
  scope.
- `@menu-labs/shared/api` — types only (`import type`): `PageLinksData`
  ([ADR-0021](../../adr/ADR-0021-frontend-api-sdk.md)).

## Rules

- A plain module: it imports only `database` (ADR-0027).
- The domain lookup is the only one outside the partner scope on a normal request path;
  it stays narrow and read-only ([ADR-0012](../../adr/ADR-0012-domains-and-context-resolution.md)).
  Hostnames are stored in lower case only — a check in the database — and the lookup
  lowercases what it is given; an address that cannot be a hostname gives nothing before
  the database is asked.
- Never an address taken from the request: every one from a setting, a path in code, and
  an address the API resolved and checked
  ([`nest-dev.md`](../../../../.claude/agents/nest-dev.md), Redirects).
- A path changes only with its app's route, in the same commit; no test catches a
  mismatch (ADR-0026; `nest-dev.md`, Redirects).
