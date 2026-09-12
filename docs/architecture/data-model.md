# Data Model

_Entities, fields, and relationships. Referenced by specs._

## Ownership chain

```
Platform  →  Partner  →  Restaurant  →  Guest
```

Fixed by the HLD ([overview.md](overview.md) §4),
[ADR-0002](adr/ADR-0002-multi-tenancy-shared-db.md) and
[ADR-0010](adr/ADR-0010-partner-as-tenant.md):

- **The Partner is the isolation root.** All restaurants under one partner share that
  partner's `partner_id`.
- Every restaurant belongs to exactly one partner, permanently. It joins through the
  partner's sign-up link and can never be moved to another partner.
- At launch exactly one partner exists — **MenuLabs** — seeded by hand with its domain
  and link. There is no partner registration.

## Table classification — decide this for every new table

| Kind | Carries | Enforced by |
|------|---------|-------------|
| **Partner-owned** — the partner's own data (partner settings) | `partner_id` | Global ORM scope + RLS policy on `partner_id` |
| **The restaurant table** — self-scoping, the only one of its kind | `partner_id`, and its own `id` | Partner policy, narrowed to the single row when a restaurant is in context ([ADR-0010](adr/ADR-0010-partner-as-tenant.md)) |
| **Restaurant-owned** — everything a restaurant owns (menu, orders, staff, …) | `partner_id` **and** `restaurant_id` | Global ORM scope + RLS policy on **both** keys |
| **Platform-level** — the domain lookup, and nothing else so far | neither | Read-only, outside the partner scope ([ADR-0012](adr/ADR-0012-domains-and-context-resolution.md)) |

A table put in the wrong class is a silent isolation hole. This classification is part of
every spec's data section and is checked at review.

## Accounts

One table per kind of person, no shared `users` table
([ADR-0011](adr/ADR-0011-separate-account-tables.md)):

| Table | Class | Status |
|-------|-------|--------|
| Restaurant staff | Restaurant-owned | Built. One account = one restaurant. Email unique within a partner; a repeat invite under the same partner is refused. The person who registers the restaurant becomes its Owner. |
| Guest | **Scope undecided** | Blocked — see open questions |
| Partner staff | Partner-owned, one login per partner | Deferred with the partner app |
| Platform staff | Not partner-owned | Deferred; platform work is seeder and manual |

Restaurant roles are unchanged: Owner, Admin, Cook, Accountant.

## Addressing

Per [ADR-0012](adr/ADR-0012-domains-and-context-resolution.md): a partner has its own
domain; a restaurant is `<partner-domain>/<restaurant>` and may add its own domain later.
The address resolves the partner and restaurant **before** authentication, and the
account is then checked against that context.

## Entities

Detailed entities, fields, and relationships — **TBD**, to be defined per feature via
`/spec` and per story in `/plan`.

## Open questions

- **How far a guest account reaches** — one restaurant, one partner, or the whole
  platform. Nothing a guest owns can be modelled until this is settled.
- **Plan / subscription tier** is in the list of things a partner may see about a
  restaurant, but is not modelled anywhere.
- **Billing entities** — undecided along with who pays whom
  ([ADR-0010](adr/ADR-0010-partner-as-tenant.md)).
