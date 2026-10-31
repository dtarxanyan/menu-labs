# Module: domain

**Code:** `code/backend/src/domain/` · **Since:** ML-0003

## Responsibility
Finds which partner a web address belongs to — the first thing every request needs.
"Domain" here means a hostname such as `menulabs.localhost`, never the business-logic
sense of the word. Turning a request's address into a scope is not this module's job
(ML-0004).

## Tables
| Table | Class | Notes |
|-------|-------|-------|
| `domains` | platform-level | Read before any partner is known, so it has no policy. The API's role may only read it; domains are added by hand |

## What it provides
- `DomainRepository` (token `domainRepositoryToken`) — `findPartnerIdByHostname(hostname)`:
  the owning partner's id, or `null`. Needs no scope.

## Depends on
- `database` — `PrismaService`.

## Rules
- The only lookup outside the partner scope on a normal request path; it must stay
  narrow and read-only ([ADR-0012](../../adr/ADR-0012-domains-and-context-resolution.md)).
- A partner may have several domains; a hostname belongs to one partner across the whole
  platform ([data model](../../data-model.md)).
- Hostnames are stored in lower case only — a check in the database — and the lookup
  lowercases what it is given, so letter case can neither miss a partner nor duplicate a
  hostname.
