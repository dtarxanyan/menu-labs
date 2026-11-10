# ADR-0010: The Partner is the isolation root; Restaurant is a second scope level

- **Status:** accepted
- **Date:** 2026-09-12
- **Deciders:** <owner>

## Context

[ADR-0002](ADR-0002-multi-tenancy-shared-db.md) was written on the assumption, carried
from the [PRD](../../product/PRD.md) and the [glossary](../../product/glossary.md), that
a Partner **is** a restaurant: one restaurant, one `partner_id`, one isolated account.

That assumption no longer holds. The platform is sold through **Partners** — resellers
who bring restaurants onto the platform. The ownership chain is:

```
Platform  →  Partner  →  Restaurant  →  Guest
```

- Every restaurant belongs to exactly one partner. A restaurant cannot sign up on its own.
- A restaurant joins by signing up through its partner's link, which is what binds it to
  that partner.
- A partner is **not** restaurant staff. It does not use the restaurant dashboard and has
  no business reading a restaurant's menu, orders, or money.

At launch there is exactly **one partner — MenuLabs** — created by hand. There is no
partner registration, and the partner-facing surface is not being built yet. The layer is
nevertheless decided now, because `partner_id` is the single most safety-critical property
of the system and cannot be redefined once data exists. Two boundaries now exist where
there was one: partner-to-partner, and restaurant-to-restaurant inside a partner.

## Decision

**`partner_id` identifies the Partner.** All restaurants under one partner share that
partner's `partner_id`. `Restaurant` becomes an entity inside the partner.

**Two scope keys.** Every **restaurant-owned** table carries both `partner_id` and
`restaurant_id`. Tables that belong to the partner itself (partner settings) are
**partner-owned** and carry `partner_id` only. Each new table must be consciously
classified as one or the other.

**The restaurant table is self-scoping.** It is partner-owned — it _is_ the partner's
restaurant list — but it must not let one restaurant's staff read another's row. Its
policy therefore tests the partner **and**, whenever a restaurant is in context, narrows
to that restaurant's own row:

```
partner_id = current_setting('app.current_partner_id')
AND (
      NULLIF(current_setting('app.current_restaurant_id', true), '') IS NULL
   OR id = current_setting('app.current_restaurant_id')
)
```

A partner-level request has no restaurant in context and sees the whole list; a
restaurant-level request sees exactly its own row. The database, not application code,
is what makes that true.

**Both keys are enforced in both layers**, extending
[ADR-0008](ADR-0008-postgres-rls-tenant-backstop.md):

- _Primary (app):_ the Prisma Client Extension ([ADR-0007](ADR-0007-orm-prisma.md))
  injects `partner_id` on partner-owned models and **both** `partner_id` and `restaurant_id`
  on restaurant-owned models — on every read and every write.
- _Backstop (DB):_ Row-Level Security policies on partner-owned tables test `partner_id`;
  policies on restaurant-owned tables test `partner_id` **and** `restaurant_id`. The
  restaurant is carried in a second per-transaction setting,
  `SET LOCAL app.current_restaurant_id`, alongside the existing partner one, so it stays
  safe under a transaction-mode connection pooler.

**Partners are created by hand.** Seeder or manual platform work — there is no partner
registration flow and no public partner sign-up. One partner exists at launch: MenuLabs,
seeded together with its sign-up link.

**A restaurant joins through its partner's link.** One permanent link per partner,
reusable for any number of restaurants. The link is what binds the restaurant to the
partner, and the person who signs up through it becomes that restaurant's Owner.

**A restaurant never moves to another partner.** The binding is permanent.

**What a partner may read about its restaurants** is a closed list: name, join date,
city/address, active-or-suspended, and plan. Nothing else — no menu, no orders, no
revenue, no staff. This is the full extent of partner read access across the restaurant
boundary. It is the contract for when the partner surface is built; nothing enforces it
today because nothing exposes it yet. When built, partner endpoints select these fields
explicitly rather than returning a restaurant record.

## Consequences

**Positive**

- The reseller model the business actually runs is representable at all, which it was not
  under one-restaurant-one-partner.
- The restaurant boundary is not left to application discipline alone; the database
  refuses cross-restaurant rows the same way it refuses cross-partner ones.
- A partner's own data (its restaurant list, its settings) is naturally partner-owned and
  needs no special case.
- Deciding this before any data exists costs a column and a policy shape. Deciding it
  after would mean rewriting `partner_id` across every table.

**Negative**

- **[ADR-0002](ADR-0002-multi-tenancy-shared-db.md) is amended by this ADR.** Its decision
  stands — shared database, `partner_id` everywhere, global ORM scope — but "partner =
  restaurant" in its Context is now wrong and is superseded by this document.
- Every restaurant-owned table carries two scope columns, two indexes to think about, and
  two things a migration can get wrong.
- The RLS policy set is no longer uniform: partner-owned and restaurant-owned tables get
  different policies. A table classified wrongly is a silent hole.
- The **restaurant table is self-scoping** (see the Decision): its policy needs a third
  shape, neither plain partner-owned nor plain restaurant-owned. It is the one table where
  a partner-level request and a restaurant-level request must legitimately see different
  rows, so it is also the one most likely to be got wrong in a migration.
- A request that carries no restaurant context reads **zero rows** from every
  restaurant-owned table. Fail-closed, consistent with
  [ADR-0008](ADR-0008-postgres-rls-tenant-backstop.md), but a confusing bug when the
  context was meant to be set and was not.
- **Realtime is affected** ([ADR-0005](ADR-0005-realtime-cdc-websocket.md)): RLS does not
  apply to logical replication, so the fanout Lambda already had to scope events itself.
  It must now match connections on `partner_id` **and** `restaurant_id`, and a connection
  must be bound to both at `$connect`. Without that, a change in one restaurant notifies
  every client of the partner.
- Moving a restaurant between partners would mean rewriting `partner_id` on every row it
  owns. This is why the binding is permanent — the decision makes the migration
  impractical, not merely disallowed.
- **With one partner, the partner boundary is never exercised in practice.** Every real
  boundary at launch is restaurant-to-restaurant inside MenuLabs. Cross-restaurant tests
  carry the weight that cross-partner tests would normally carry, and a mistake in the
  restaurant half of the scope will not show up as a cross-partner leak in testing.

**Neutral**

- Guest access still resolves from the scanned NFC/QR, but it now resolves to a
  **restaurant** within a partner, not to a partner.
- Cross-partner platform operations continue to use the separate audited role from
  [ADR-0008](ADR-0008-postgres-rls-tenant-backstop.md); nothing about that changes.
- The [PRD](../../product/PRD.md) and [glossary](../../product/glossary.md) both defined
  Partner as a restaurant. Both are updated alongside this ADR.

## Alternatives considered

**Keep Partner = restaurant, add `partner_id` above it.** Each restaurant keeps its own
`partner_id`; a Partner table sits outside the partner wall and restaurants point at it.
This would put the database backstop exactly on the restaurant boundary — the strongest
isolation of the two options, since the partner boundary is then a rollup rather than a
wall. Rejected by the developer: the partner's visibility is a decision for the
application to make, not a shape to bend the data model around, and the partner never
touches the database directly. Recorded here because it is the option to revisit if the
restaurant boundary ever proves too weak in practice.

**Partner = partner, with no `restaurant_id` on rows.** Restaurants would be told apart by
walking a relationship rather than by a scope key. Rejected: the global scope has nothing
to inject, RLS has nothing to test, and every restaurant boundary becomes a hand-written
join condition — the exact failure mode [ADR-0002](ADR-0002-multi-tenancy-shared-db.md)
exists to prevent.

**Leave the partner layer out until a second partner exists.** Tempting, since only
MenuLabs exists. Rejected: `partner_id` would mean restaurant in all existing data, and
adding the partner level later means rewriting it everywhere, under load, with RLS
policies in flight.

**Database-per-partner or schema-per-partner.** Rejected for the same reasons
[ADR-0002](ADR-0002-multi-tenancy-shared-db.md) rejected them at the restaurant level:
provisioning and migration cost far beyond launch scale.

## Open questions

- **The partner-facing surface** — a separate partner web app was the intended shape, and
  is deferred until real partners exist. Nothing is built for it. Whether it eventually
  lives inside `code/partners/`, the package created for restaurant sign-up
  ([ADR-0014](ADR-0014-partners-signup-app.md)), is not decided — the shared name invites
  the assumption, so make it a decision rather than a drift.
- **Who pays whom.** Undecided: whether restaurants pay the partner and the partner pays
  the platform a fee, or the platform bills restaurants and pays the partner a
  commission. The [PRD](../../product/PRD.md) currently describes per-restaurant
  subscription, which no longer matches either reading.
- **Plan / subscription tier** appears in the partner's read list but is not modelled
  anywhere yet.
