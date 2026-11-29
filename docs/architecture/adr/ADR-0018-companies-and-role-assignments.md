# ADR-0018: Companies group restaurants, and one table of role assignments says who works where

- **Status:** accepted
- **Date:** 2026-11-08
- **Deciders:** <owner>

> **Note, 2026-11-29.** [ADR-0033](ADR-0033-guests-identity-kinds-and-role-groups.md)
> (proposed) would amend this one: guests partner-owned, each with an identity of kind
> `guest`, and roles in groups an identity holds only its own of. Until it is accepted,
> this one stands as written.

> **Amended by [ADR-0022](ADR-0022-permissions-gates-and-policies.md)** (accepted).
> `permissions` and `role_permissions` are added now, one permission per role to start;
> every closed route is checked by its policy. Role assignments are unchanged.

## Context

Until now a restaurant stood alone inside its partner, and each staff account belonged to
exactly one restaurant ([ADR-0011](ADR-0011-separate-account-tables.md)). The person who
signed up became that restaurant's Owner, through a row in `restaurant_staff` (ML-0006).

Designing sign-in on the partner's domain (ADR-0019) showed that this does not fit the
business:

- **One business often runs several restaurants.** Its owner needs to reach all of them
  with one sign-in, and to see them together. "Nobody works at two restaurants"
  (ADR-0011) rules that out.
- **People work at two levels.** An owner, and later the company's own staff, work for
  the whole business; a cook or an accountant works at one restaurant.
- Keeping a table per level (`company_staff` beside `restaurant_staff`) was considered,
  and rejected by the developer: most of what staff edit is the menu and the restaurant,
  and what a person may do is decided by their **role**, not by which table their row is
  in.

## Decision

**A Company sits between the Partner and its Restaurants.**

```
Partner (MenuLabs) → Company (Ararat Group) → Restaurants (Ararat Grill, Ararat Steak)
```

- `companies` is **partner-owned**: `partner_id`, `name`.
- Every restaurant belongs to one company: `restaurants.company_id`, required.
- **A company is a grouping, not a level of isolation — for now.** Isolation stays two
  levels, partner and restaurant ([ADR-0010](ADR-0010-partner-as-tenant.md)); no
  restaurant-owned table carries `company_id`, and the address never resolves a company.
  Which restaurants are "of my company" is decided by the application.

**One table, `role_assignments`, says who holds which role where.** It replaces
`restaurant_staff`, and no `company_staff` is created.

| Column          | Meaning                                                                                                                                          |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `partner_id`    | Required — the isolation root                                                                                                                    |
| `company_id`    | Required — every assignment is inside a company                                                                                                  |
| `restaurant_id` | **May be empty.** Empty: the assignment is at company level and reaches every restaurant of the company. Filled: it reaches this restaurant only |
| `identity_id`   | Who ([ADR-0017](ADR-0017-single-sign-on-identity.md))                                                                                            |
| `role_id`       | One set of roles for both levels, in the table `roles`: `owner`, `admin`, `cook`, `accountant`. `owner` is held at company level only            |

For example:

```
Anna  | Ararat Group | restaurant empty  | owner → every restaurant of Ararat Group
Boris | Ararat Group | Ararat Grill      | cook  → Ararat Grill only
```

**Roles are a table, `roles`, global to the platform** — not tied to any level or table,
and ready for `role_permissions` to point at. Its rows come with the migrations; code
finds a role by its unique name. (Revised 2026-11-10, planning ML-0011: it was an enum.)
The tables, and every permission check, belong to one module, `rbac`.

**The role decides what the person may do.** What each role may do is a later table,
`role_permissions`; until it exists, there are no checks per action.

**Signing up creates a company.** Registering through the partner's link creates the
identity, a company named after the restaurant, the first restaurant inside it, and one
company-level `owner` assignment. No restaurant-level assignment is created: the owner
reaches the restaurant through the company. Existing restaurants get a company each,
named after them, by the migration that makes `company_id` required.

**Limits:**

- **One company per person within a partner.** All of a person's assignments under one
  partner are in the same company. Checked by the application when an assignment is
  added. A person may hold a company under another partner.
- **"At most one staff account per person within a partner" is removed** — from
  ADR-0011 and from the database (the unique (`partner_id`, `identity_id`) goes). A person
  may reach several restaurants of their company.

**Isolation of `role_assignments`** — a class of its own, partner-owned and narrowed by
the restaurant:

- On the partner's domain (no restaurant in scope): every assignment of the partner.
- At a restaurant's address: the partner's assignments whose `restaurant_id` is empty or
  is this restaurant.
- Both in the scoping extension and in the RLS policy. The company is not part of the
  isolation; the application checks it.

**Access at a restaurant's address.** A signed-in person may use a restaurant if they
hold an assignment **in that restaurant's company** whose `restaurant_id` is empty or is
this restaurant. Otherwise **403**.

### What this changes in earlier decisions

- **ADR-0011** — restaurant staff are no longer "one account, one restaurant". Staff of a
  company and of its restaurants are one table, `role_assignments`, in which a row may
  reach one restaurant or the whole company. "Nobody works at two restaurants" and "at
  most one staff account per person within a partner" are removed. "The Owner is whoever
  signs up" now means the **Owner of the company**. The other kinds of account — guest,
  partner staff, platform staff — keep their own tables, as decided there.
- **ADR-0010** — unchanged: the partner and the restaurant remain the only levels of
  isolation. The company is recorded here as a grouping inside the partner.

## Consequences

**Positive**

- An owner reaches every restaurant of their business with one assignment, and a new
  restaurant of the company is reachable at once, without a row per restaurant.
- One table of assignments and one table of roles for staff at both levels. Adding company staff later is a
  new row, not a new table.
- Isolation keeps its two levels; no restaurant-owned table changes.

**Negative**

- **The company is checked only by the application.** At a restaurant's address the
  database lets the request see company-level assignments of every company of the
  partner; the access check must compare the company. Getting that wrong would let a
  company's owner into another company's restaurant under the same partner. Covered by
  tests and checked at review.
- **"One company per person within a partner" is not held by the database.** Two
  assignments added at the same moment could put one person in two companies.
- `role_assignments` is a third way of scoping a table, beside partner-owned and
  restaurant-owned — one more class to get right in the scoping extension and the
  policies.
- ML-0006's sign-up and its `restaurant_staff` table are reworked by a migration.

**Neutral**

- Moving a restaurant from one company to another is not designed — see open questions.
- The roles are the PRD's four; only `owner` is used until staff can be invited.

## Alternatives considered

**A table per level — `company_staff` and `restaurant_staff`.** Clear for each level, but
two tables to read for every access check and two sets of roles. Rejected by the
developer: roles, not tables, decide what a person can do.

**The company as a third level of isolation** — `company_id` on every restaurant-owned
table, and policies on three keys. Stricter, but it changes every table, the request's
context, and ADR-0010. Rejected for now; the company is a grouping.

**Keeping one restaurant per person and listing the owner in each restaurant.** No new
table, but every new restaurant needs its owner copied in, and nothing says that two
restaurants belong to one business.

**Other names for the table** — `staff`, `memberships`, `team_members`, `employees`. The
developer chose `role_assignments`, the name used in role-based access systems, with
`role_permissions` beside it later.

## Open questions

- **What each role may do** — `role_permissions`, with the PRD's permission matrix.
- **Inviting staff** — at company level and at restaurant level, and which roles a
  company-level assignment may hold besides `owner`.
- **A second restaurant on the same email.** Sign-up still refuses an email that is
  already registered (409), so a company gets more than one restaurant only once there is
  a way to add a restaurant while signed in.
- Whether "one company per person within a partner" needs a database rule once
  assignments can be added by people.
- Renaming a company — its name is the first restaurant's until then.
- Whether a restaurant may ever move to another company of the same partner.
