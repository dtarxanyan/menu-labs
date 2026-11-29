# ADR-0011: A separate account table for each kind of person

- **Status:** accepted
- **Date:** 2026-09-12
- **Deciders:** <owner>

> **Note, 2026-11-29.** [ADR-0033](ADR-0033-guests-identity-kinds-and-role-groups.md)
> (proposed) would amend this one: guests partner-owned, each with an identity of kind
> `guest`, and roles in groups an identity holds only its own of. Until it is accepted,
> this one stands as written.

> **Amended by [ADR-0017](ADR-0017-single-sign-on-identity.md).** Every account
> links to one platform-wide **identity** — an email unique across the platform and one
> password. Email is no longer unique only within a partner, and accounts of different
> kinds or under different partners belong to one person through that identity. The
> account tables, their scope and roles, and "at most one staff account per person within
> a partner" stand.
>
> **Amended by [ADR-0018](ADR-0018-companies-and-role-assignments.md)**. A
> restaurant belongs to a **Company** inside its partner. Restaurant staff become one table,
> `role_assignments`, in which a row reaches either one restaurant or every restaurant of
> its company. "One account = one restaurant", "nobody works at two restaurants" and "at
> most one staff account per person within a partner" are removed; whoever signs up is the
> **Owner of the company**. The other kinds of account keep their own tables.

## Context

With the partner layer ([ADR-0010](ADR-0010-partner-as-tenant.md)) the platform has four
distinct kinds of people, sitting at three different levels of the ownership chain:

| Who              | Sits at               | Does                                                            |
| ---------------- | --------------------- | --------------------------------------------------------------- |
| Platform staff   | Above every partner   | Creates partners, operates the platform                         |
| Partner staff    | Inside a partner      | Sees its restaurant list; brings restaurants on                 |
| Restaurant staff | Inside one restaurant | Runs the restaurant — Owner, Admin, Cook, Accountant            |
| Guest            | Diner                 | Orders; may register for a [Cabinet](../../product/glossary.md) |

They share almost nothing: different scope keys, different roles, different entry points,
different lifecycles. How accounts are stored is hard to reverse — it shapes
authentication, the global scope, RLS classification, and every permission check — so it
is settled here rather than in the first feature spec that needs a login.

Two of the four have nobody to serve yet. Partners are seeded by hand and the partner app
is deferred ([ADR-0010](ADR-0010-partner-as-tenant.md)), so neither partner staff nor
platform staff have anywhere to log in.

The [auth scheme itself is still undecided](../overview.md) and has no ADR. This decision
constrains that one; it does not make it.

## Decision

**A separate account table per kind of person.** There is no shared `users` table, no
single account that spans kinds, and no account linking between them.

| Table            | Scope                                                                                                            | Built now?                                                     |
| ---------------- | ---------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| Restaurant staff | Restaurant-owned (`partner_id` + `restaurant_id`)                                                                | **Yes**                                                        |
| Guest            | Scope **undecided** — see open questions                                                                         | **Yes**, once its scope is decided                             |
| Partner staff    | Partner-owned (`partner_id`) — exactly one login per partner                                                     | **No** — deferred with the partner app                         |
| Platform staff   | Not partner-owned; uses the audited cross-partner role from [ADR-0008](ADR-0008-postgres-rls-tenant-backstop.md) | **No** — deferred; platform work is done by seeder and by hand |

**Roles.** The restaurant roles are unchanged: Owner, Admin, Cook, Accountant. A single
**Partner** role and a single **Platform Admin** role are the intended shape for the two
deferred tables, and are not created until those tables are.

**A restaurant-staff account belongs to exactly one restaurant.** Email is unique within
a partner. Inviting an email that already has an account under that partner is
**refused** — it does not create a second account, and it does not extend the existing
one to a second restaurant. Nobody works at two restaurants.

**The Owner is whoever signs up.** When a person registers a restaurant through the
partner's link, that person becomes that restaurant's Owner.

## Consequences

**Positive**

- Each table carries exactly the scope keys its level needs, so the global scope
  ([ADR-0007](ADR-0007-orm-prisma.md)) and the partner-owned / restaurant-owned
  classification ([ADR-0010](ADR-0010-partner-as-tenant.md)) are unambiguous per table. A
  shared table would need rows that are partner-owned, restaurant-owned, and not owned at
  all, under one policy.
- A bug in guest handling cannot reach staff credentials, and a partner account cannot
  accidentally be granted a restaurant role — the row does not live in a table that has
  one.
- Restaurant staff, the largest and most churn-prone group, can be reasoned about and
  deleted per restaurant without touching anything else.
- Only two tables are built now, so the cost of the four-table shape is mostly deferred
  along with the surfaces that need it.

**Negative**

- **A login path per table.** Password rules, verification, reset, session handling, and
  lockout are implemented once per table unless a shared mechanism is designed
  deliberately. Two paths now, four eventually. This lands on the still-open auth
  decision.
- The same email can exist in more than one table, and under more than one partner, as
  unrelated accounts with unrelated passwords. There is no cross-table uniqueness and no
  linking. A restaurant owner who also dines as a registered guest has two accounts and
  will not see them as one.
- "Nobody works at two restaurants" is a real operational limit. A chain owner with two
  venues under one partner needs two accounts with two different emails.
- **Nobody can administer the platform through the application.** With platform staff
  deferred, creating a partner, adding its domain, and fixing anything cross-partner is
  manual database work with no audit trail in the product. Acceptable while one partner
  exists; it stops being acceptable the moment a second one does.
- Four tables eventually means four sets of RBAC tests, not one.

**Neutral**

- Does not decide the auth scheme — tokens, sessions, password rules, or whether the
  paths share a mechanism. It fixes only where accounts live and how far an identity
  reaches.
- Platform staff sitting outside the partner wall matches how
  [ADR-0008](ADR-0008-postgres-rls-tenant-backstop.md) already handles cross-partner
  operations; no new bypass is introduced.

## Alternatives considered

**One table for everyone**, told apart by a scope column and a role. Fewer tables, one
login path, natural account linking. Rejected by the developer: one table would hold rows
at three different ownership levels, which the scope extension and RLS would have to
special-case row by row — the classification hole
[ADR-0010](ADR-0010-partner-as-tenant.md) already warns about, in the most sensitive
table in the system.

**One table for all staff, guests separate.** A middle option — staff share a login path,
guests stay apart. Rejected for the same reason at smaller scale: platform, partner, and
restaurant staff still sit at three ownership levels.

**Email unique across the whole platform.** Simplest login — one email, one account,
ever. Rejected: it would stop the same person from holding accounts under two different
partners, which the reseller model does not justify preventing.

**One account holding several restaurants.** Considered and dropped during design: it
conflicts with refusing a repeat invite under the same partner, and only one of the two
could be the rule.

## Open questions

- **How far a guest account reaches** — one restaurant, one partner, or the whole
  platform. Undecided, so the guest table's scope keys are undecided with it. Must be
  settled before any guest-owned entity is modelled.
- **The auth scheme**, which has to cover two login paths now and four later, and is
  still without an ADR.
- Whether platform staff need more than one role, when they exist.
