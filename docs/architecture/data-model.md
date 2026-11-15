# Data Model

_Entities, fields, and relationships. Referenced by specs._

## Ownership chain

```
Platform  →  Partner  →  Company  →  Restaurant  →  Guest
```

Fixed by the HLD ([overview.md](overview.md) §4),
[ADR-0002](adr/ADR-0002-multi-tenancy-shared-db.md) and
[ADR-0010](adr/ADR-0010-partner-as-tenant.md):

- **The Partner is the isolation root.** All restaurants under one partner share that
  partner's `partner_id`.
- Every restaurant belongs to exactly one partner, permanently. It joins through the
  partner's sign-up link and can never be moved to another partner.
- **A Company groups restaurants inside a partner, and is not a level of isolation**
  ([ADR-0018](adr/ADR-0018-companies-and-role-assignments.md)). Every restaurant
  belongs to one company; no restaurant-owned table carries `company_id`, and which
  restaurants are "of my company" is decided by the application.
- At launch exactly one partner exists — **MenuLabs** — seeded by hand with its domain
  and link. There is no partner registration.

## Table classification — decide this for every new table

| Kind                                                                                              | Carries                                             | Enforced by                                                                                                                                                                                                                                         |
| ------------------------------------------------------------------------------------------------- | --------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Partner-owned** — the partner's own data (partner settings)                                     | `partner_id`                                        | Global ORM scope + RLS policy on `partner_id`                                                                                                                                                                                                       |
| **The restaurant table** — self-scoping, the only one of its kind                                 | `partner_id`, and its own `id`                      | Partner policy, narrowed to the single row when a restaurant is in context ([ADR-0010](adr/ADR-0010-partner-as-tenant.md))                                                                                                                          |
| **Restaurant-owned** — everything a restaurant owns (menu, orders, …)                             | `partner_id` **and** `restaurant_id`                | Global ORM scope + RLS policy on **both** keys                                                                                                                                                                                                      |
| **Role assignments** — partner-owned, narrowed by the restaurant; the only one of its kind        | `partner_id`, and `restaurant_id` that may be empty | Partner policy; when a restaurant is in context, only rows whose `restaurant_id` is empty or is that restaurant. The company is checked by the application ([ADR-0018](adr/ADR-0018-companies-and-role-assignments.md))                             |
| **Platform-level** — the domain lookup, the `auth` module's tables, the roles and the permissions | neither                                             | Outside the partner scope ([ADR-0012](adr/ADR-0012-domains-and-context-resolution.md), [ADR-0017](adr/ADR-0017-single-sign-on-identity.md), [ADR-0018](adr/ADR-0018-companies-and-role-assignments.md)); domains and roles are read-only to the API |

A table put in the wrong class is a silent isolation hole. This classification is part of
every spec's data section and is checked at review.

## Accounts

One table per kind of person, no shared `users` table
([ADR-0011](adr/ADR-0011-separate-account-tables.md)). Every account links to one
**identity** — the person's sign-in for the whole platform
([ADR-0017](adr/ADR-0017-single-sign-on-identity.md)):

| Table                                           | Class                                   | Status                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| ----------------------------------------------- | --------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Role assignments — `role_assignments`           | Role assignments (its own class, above) | Built (ML-0011, [ADR-0018](adr/ADR-0018-companies-and-role-assignments.md)) — replaced `restaurant_staff`. Columns `partner_id`, `company_id` (required), `restaurant_id` (empty = company level, reaching every restaurant of the company), `identity_id`, `role_id` → `roles`; `owner` only at company level, held by the application. Composite foreign keys keep a row's company in its partner and its restaurant in its company, and refuse to carry an update along. An exact repeat is refused — unique (`identity_id`, `company_id`, `restaurant_id`, `role_id`) with `NULLS NOT DISTINCT`, so an empty restaurant counts as equal. All of a person's assignments within a partner are in one company, checked by the application. The person who signs up gets a company-level `owner` assignment. What each role may do is in `role_permissions` |
| Roles — `roles`                                 | Platform-level, read-only to the API    | Built (ML-0011, [ADR-0018](adr/ADR-0018-companies-and-role-assignments.md)) — global roles, `name` unique: `owner`, `admin`, `cook`, `accountant`; rows created by the migration                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| Permissions — `permissions`, `role_permissions` | Platform-level, read-only to the API    | Built (ML-0014, [ADR-0022](adr/ADR-0022-permissions-gates-and-policies.md)) — global permissions, `name` unique, and which role holds which, unique (`role_id`, `permission_id`); rows created by the migration. One per role for now: `owner` → `has_full_owner_access`, `admin` → `has_full_admin_access`, `cook` → `has_full_cook_access`, `accountant` → `has_full_accountant_access`                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Guest                                           | **Scope undecided**                     | Blocked — see open questions                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Partner staff                                   | Partner-owned, one login per partner    | Deferred with the partner app                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| Platform staff                                  | Not partner-owned                       | Deferred; platform work is seeder and manual                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |

Roles are the PRD's four: Owner, Admin, Cook, Accountant.

### Sign-in

The `auth` module's own tables ([ADR-0017](adr/ADR-0017-single-sign-on-identity.md),
[ADR-0019](adr/ADR-0019-partner-sso-sign-in.md)). Built in ML-0006 (identities, one-time
codes) and ML-0007 (the rest).

| Table                               | Class                                                                                                                | Holds                                                                                                                                                                                                                                                                                                                                                   |
| ----------------------------------- | -------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Identities — `identities`           | **Platform-level** — read before anything is known about where the person belongs; only the `auth` module touches it | `email`, unique across the platform and stored only in lower case (a CHECK); `password_hash`, the scrypt hash with its parameters                                                                                                                                                                                                                       |
| SSO sessions — `sign_ins`           | Platform-level, `auth` only                                                                                          | `identity_id`; `expires_at`, moved forward on every use (one sliding lifetime for the whole sign-in); `revoked_at`                                                                                                                                                                                                                                      |
| Tokens — `tokens`                   | Platform-level, `auth` only                                                                                          | `sign_in_id`; `kind`, the enum `tokens_kind` — `sso` (the partner domain's cookie), `access` and `refresh` (a restaurant's cookies); `token_hash` (SHA-256, unique); `expires_at`, an access token's only; `replaced_at`, a refresh token's only — a reuse more than 30 seconds after it (`REFRESH_REUSE_GRACE_SECONDS`) is a copy and ends the session |
| One-time codes — `one_time_codes`   | Platform-level, `auth` only                                                                                          | `code_hash` (SHA-256, unique), `identity_id`, `restaurant_id` — the only restaurant it signs in to, `expires_at`, `used_at` (empty until exchanged), `sign_in_id` — the session it was issued from, required; the API may mark it used                                                                                                                  |
| Failed sign-ins — `failed_sign_ins` | Platform-level, `auth` only                                                                                          | `email` (unique, lower case only — a CHECK), `failure_count`, `blocked_until`; the limit sets the block and starts the count again, a success deletes the row                                                                                                                                                                                           |

## Addressing

Per [ADR-0012](adr/ADR-0012-domains-and-context-resolution.md) and
[ADR-0016](adr/ADR-0016-restaurant-subdomains.md): a partner has its own domain; a
restaurant is `<slug>.<partner-domain>` and may add its own domain later. The address
each API call names in its `X-Request-Host` header resolves the partner and restaurant
**before** authentication, and the account is then
checked against that context. A restaurant's subdomain is not stored in `domains`: it is
worked out from the partner domain and `restaurants.slug`.

## Entities

Defined per feature via `/spec` and per story in `/plan`. Every table: a UUID v7 `id`
generated by Postgres, `created_at`, `updated_at`; names in `snake_case`
([`nest-dev.md`](../../.claude/agents/nest-dev.md), Migrations).

| Table         | Class                                                                                | Columns                                                                                      | Rules                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Source                                                                   |
| ------------- | ------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| `partners`    | The isolation root — a request sees only its own row (`id = app.current_partner_id`) | `name`                                                                                       | The API's role may only read                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | ML-0003                                                                  |
| `domains`     | Platform-level — read before any partner is known, no policy                         | `partner_id`, `hostname`                                                                     | `hostname` unique across the platform, stored in lower case only (a check in the database). **A partner may have several.** The API's role may only read                                                                                                                                                                                                                                                                                                                                                                                                                                                          | ML-0003, [ADR-0012](adr/ADR-0012-domains-and-context-resolution.md)      |
| `companies`   | Partner-owned                                                                        | `partner_id`, `name`                                                                         | Groups a partner's restaurants; not a level of isolation. Sign-up creates one, named after the restaurant; the migration that adds it created one for each existing restaurant. The API's role may read and insert                                                                                                                                                                                                                                                                                                                                                                                                | ML-0011, [ADR-0018](adr/ADR-0018-companies-and-role-assignments.md)      |
| `restaurants` | The restaurant table — self-scoping                                                  | `partner_id`, `company_id`, `name`, `slug`, `time_zone`, `currency`, `language`, `published` | `company_id` is required, and a company of the same partner (a composite foreign key). `slug` is the restaurant's part of the address (`demo` in `demo.menulabs.localhost`), unique within a partner. Generated from the name at registration and never changed after ([ADR-0016](adr/ADR-0016-restaurant-subdomains.md)). `time_zone` an IANA name, `currency` an ISO 4217 code (`CHECK`), `language` the enum `language` (`hy`, `en`, `ru`), `published` — all required, no default: sign-up sets `Asia/Yerevan`, `AMD`, `hy`, not published ([SPEC-0002](../specs/SPEC-0002-menu-display-and-editing.md), FR1) | ML-0003, ML-0011, ML-0015, [ADR-0010](adr/ADR-0010-partner-as-tenant.md) |

### Menu

[SPEC-0002](../specs/SPEC-0002-menu-display-and-editing.md),
[ADR-0023](adr/ADR-0023-menu-editing-on-the-guest-page.md). Every table here is
restaurant-owned: `partner_id` and `restaurant_id`, tied to the restaurant by
(`restaurant_id`, `partner_id`), and the restaurant-owned policy.

| Table               | Columns                                                                                                 | Rules                                                                                                                                                                                                                                         | Since            |
| ------------------- | ------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| `menus`             | `slug`, `published`, `sort_order`, `deleted_at`                                                         | Soft-deleted. `slug` unique within the restaurant, deleted menus included, never changed. `sort_order` from 1 (`CHECK`), renamed from `position` in ML-0022. Every restaurant gets "Main menu" at `main`. The API's role may not delete a row | ML-0015, ML-0022 |
| `menu_translations` | `menu_id`, `language`, `name`, `description`                                                            | One row per filled language, unique (`menu_id`, `language`); tied to its menu by (`menu_id`, `restaurant_id`), so it is always in its menu's restaurant                                                                                       | ML-0015          |
| `menu_history`      | `action_name`, `identity_id` → `identities`, `records_before`, `records_after` (JSON, grouped by table) | Every edit, written with it; the API's role may only add and read                                                                                                                                                                             | ML-0015          |

Decided, not built yet:

- **Images** — restaurant-owned, one row per image: the provider's id, its status
  (pending, ready, unused), who uploaded it and when; dishes and categories point at a row.
  No sizes are stored ([ADR-0024](adr/ADR-0024-image-service.md), accepted).
- **A chosen variant per kind of component** — restaurant-owned: for each kind of menu
  component, the variant the restaurant uses; one each for now.

A domain that belongs to a restaurant (its own hostname) is not modelled yet; when it is, `domains` will need to say which restaurant owns it ([ADR-0016](adr/ADR-0016-restaurant-subdomains.md)).

## Open questions

- **How far a guest account reaches** — one restaurant, one partner, or the whole
  platform. Nothing a guest owns can be modelled until this is settled.
- **Plan / subscription tier** is in the list of things a partner may see about a
  restaurant, but is not modelled anywhere.
- **Billing entities** — undecided along with who pays whom
  ([ADR-0010](adr/ADR-0010-partner-as-tenant.md)).
