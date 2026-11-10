# Module: domain

**Code:** `code/backend/src/domain/` · **Since:** ML-0003

## Responsibility

Finds which partner, and which restaurant, a web address belongs to — the first thing
every request needs. "Domain" here means a hostname such as `menulabs.localhost`, never
the business-logic sense of the word. Reading the address off a request and running the
request in that scope is not this module's job: the middleware in `src/common/` does it
and asks this module ([`nest-dev.md`](../../../../.claude/agents/nest-dev.md),
Multi-Tenancy Scoping).

## Tables

| Table     | Class          | Notes                                                                                                             |
| --------- | -------------- | ----------------------------------------------------------------------------------------------------------------- |
| `domains` | platform-level | Read before any partner is known, so it has no policy. The API's role may only read it; domains are added by hand |

## What it provides

- `DomainService` — `resolveScope(address)`: the partner, and the restaurant if the
  address names one, or `null`; `findPartnerAddress(partnerId)`: the partner's one
  domain, or an error when it has none or several — its main domain is not decided
  ([ADR-0012](../../adr/ADR-0012-domains-and-context-resolution.md), open questions;
  ML-0008). Neither needs a scope.
- `DomainRepository` (token `domainRepositoryToken`) — `findPartnerIdByHostname(hostname)`:
  the owning partner's id, or `null`; `listHostnamesOfPartner(partnerId)`. Needs no scope.

## Depends on

- `database` — `PrismaService`, `ScopeContextService`.
- `restaurant` — `RestaurantRepository`, to find a restaurant by its slug.

## Rules

- The only lookup outside the partner scope on a normal request path; it must stay
  narrow and read-only ([ADR-0012](../../adr/ADR-0012-domains-and-context-resolution.md)).
- A partner may have several domains; a hostname belongs to one partner across the whole
  platform ([data model](../../data-model.md)).
- Hostnames are stored in lower case only — a check in the database — and the lookup
  lowercases what it is given, so letter case can neither miss a partner nor duplicate a
  hostname.
- An address that cannot be a hostname — wrong characters, or longer than 253 — gives
  nothing before the database is asked.
- An address resolves in a fixed order: a partner domain gives the partner alone;
  otherwise `<slug>.<partner-domain>` gives the partner and that restaurant, the slug
  looked up in that partner's scope only; anything else gives nothing
  ([ADR-0016](../../adr/ADR-0016-restaurant-subdomains.md)).
