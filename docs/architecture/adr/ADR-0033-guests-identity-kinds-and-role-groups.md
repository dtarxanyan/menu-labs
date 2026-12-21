# ADR-0033: A guest belongs to the partner and has an identity of its own kind; roles come in groups, and an identity holds only its group's roles

- **Status:** accepted
- **Date:** 2026-11-29
- **Deciders:** <owner>

> **Note, 2026-11-29 (ML-0026, planning and Step 1).** The "kind" of an identity and the
> "group" of a role are one Postgres enum, **`audience`** — `public`, `staff`, `client`,
> `partner`, the API paths' audiences ([ADR-0028](ADR-0028-api-paths-by-audience.md)) —
> on `identities.audience` and `roles.audience`. A guest identity is `public`, the role
> `guest` is `public`, and a role's audience equals its identity's. One person has a
> separate identity per audience: a guest who registers later (roadmap item 20) gets a
> new `client` identity, so — unlike point 3 below — their `public` history does not
> stay where it is by itself; how it reaches the new identity is decided with item 20.
> The cross-table rules are composite foreign keys, not triggers. The audience of an
> identity nothing points at can still be changed by the database's owner (migrations,
> the seed); only a trigger would stop it, and triggers are barred.

> **Note, 2026-12-01 (ML-0028, planning).** The scan is built: the guest page sends a
> `?table=` visit to `GET /api/public/spots/scan`, which sets the cookie and answers 302 —
> a `GET` that changes data, and the one cookie with a `Domain` (`guestSecret`, on the
> partner's domain; `nest-dev.md`, Controllers). A guest has **one current table across
> the partner**, `guests.current_spot_id`; a scan in another restaurant replaces it, and a
> deleted table is cleared from it. The open questions of the guard and the `guest` role
> are answered for now: the guard does not read the guest cookie — the scan and the
> current table are public routes that read it themselves — and the `guest` role holds no
> permission until orders need one.

> **Note, 2026-12-22 (SPEC-0003, FR18).** A scan does not lead back to the same page, as
> point 5 below says: it opens the table's own menu if published, else its area's, else
> the restaurant's home page — without the code in each case.

Amends [ADR-0011](ADR-0011-separate-account-tables.md),
[ADR-0017](ADR-0017-single-sign-on-identity.md) and
[ADR-0018](ADR-0018-companies-and-role-assignments.md).

## Context

Orders need a guest the system knows without an account: to hear about their own order
([ADR-0031](ADR-0031-realtime-postgres-notify-and-sse.md)), to order to the table they sit
at ([ADR-0032](ADR-0032-spots-and-the-table-code.md)), and so that someone who has left
cannot listen to, or change, the next guests' orders. Guest accounts with sign-up come
much later (roadmap item 20); when they do, a guest's history should carry over.

ADR-0011 left open how far a guest reaches — one restaurant, one partner, or the platform
— and said it must be settled before any guest-owned entity is modelled. ADR-0017 made an
identity an email and a password, with accounts of every kind linked to it. Every "who"
column today — `sign_ins`, `role_assignments`, `one_time_codes`, `menu_history`,
`images` — points at `identities`, and only staff do any of it.

Browsers decide the limits. A cookie set with `Domain=<partner domain>` is sent to every
restaurant under that domain, never to another domain; browsers block third-party
cookies; `localStorage` is narrower still — one exact origin — and readable by any script
on the page. A phone cannot be told apart from another by its IP (one restaurant Wi-Fi) or
its user agent (identical across one iPhone model) (`/architecture` "Order foundation",
2026-11-28).

## Decision

**1. A guest belongs to the partner.** The table `guests` is partner-owned —
`partner_id`, held by the global scope and Row-Level Security
([ADR-0010](ADR-0010-partner-as-tenant.md)). One guest is the same across every
restaurant of the partner whose address is under the partner's domain. What a guest does
in a restaurant — an order — stays restaurant-owned.

**2. A guest is known by a cookie, never by the device.** An `HttpOnly`, `Secure`,
`SameSite` cookie on the partner's domain holds a random secret; `guests` holds only its
hash, as `tokens` do. Not the guest's id: anyone could put another id in their cookie.
IP, user agent and device are not used to recognise anyone.

**3. Every guest has an identity of its own kind.** `identities` gains a **kind**:
`staff` or `guest` (later `partner`). The database checks that a `staff` identity has an
email and a password and a `guest` identity has neither, so sign-in by email never finds
a guest. A guest row links to its identity, and **every "who" column keeps pointing at
`identities`** — `orders` and everything after. When a guest registers (item 20), their
identity gains a way to sign in and their history stays where it is. **One identity, one
kind, for good:** a cook who dines elsewhere is a staff identity and a guest identity — a
guest cookie, set by any scan and seen by every restaurant of the partner, must never
lead to an identity holding staff roles.

**4. Roles come in groups.** `roles` gains a **group**: `staff` (owner, admin, cook,
accountant), `guest` (one role, `guest`), later `partner`. An identity holds roles of its
own kind's group only, checked by the database. Staff roles stay in `role_assignments`,
at company or restaurant level. The `guest` role is not assigned in a row — every guest
identity holds it, since `role_assignments` needs a company and a guest has none; the same
policies ([ADR-0022](ADR-0022-permissions-gates-and-policies.md)) decide what it allows.

**5. Scanning a table's code.** A guest page opened with a valid `?table=<code>`
([ADR-0032](ADR-0032-spots-and-the-table-code.md)):

1. finds the guest by the cookie, or makes a new guest and its identity and sets the
   cookie;
2. remembers that guest's **current table**;
3. redirects to the same page without the code.

No valid code, no guest: the menu opens as now, and trying codes makes nothing. Ending the
current table — when an order is completed, or otherwise — is the Orders spec's; once it
ends, that guest can no longer order to the table without scanning again.

**6. No guest session.** A guest is not signed in: no row in `sign_ins`, no access or
refresh tokens. The guest cookie is all there is, and guest routes stay under
`/api/public/…` ([ADR-0028](ADR-0028-api-paths-by-audience.md)).

**7. Modules** ([ADR-0027](ADR-0027-management-and-plain-modules.md)): a plain module
`guest` owns `guests`; the scan — guest, identity, cookie, current table — is in `auth`,
with the rest of who-is-calling, and imports `guest` and `spot`.

**What this changes in earlier decisions:**

- **ADR-0011** — the guest table's scope is decided: partner-owned. Guests stay in their
  own table, apart from staff; the open question is closed.
- **ADR-0017** — an identity is no longer only an email and a password: a `guest`
  identity has neither. Accounts of different kinds no longer link to one identity: an
  identity has one kind.
- **ADR-0018** — `roles` are no longer one set: they come in groups, and `role_assignments`
  holds only `staff` roles of `staff` identities.

## Consequences

- (+) Someone who has left hears nothing of the next guests and cannot touch their
  orders: those are other guests, with other channels and other orders.
- (+) One "who" everywhere — `identity_id` — for staff and guests, and a registered guest
  keeps their history without moving any row.
- (+) A guest is recognised across the partner's restaurants on its domain.
- (+) The kind check and the role groups keep a guest cookie from ever reaching a staff
  permission, even through a bug in one check.
- (−) `identities` and `guests` grow by a row per new browser. A limit per IP and removing
  guests without orders are not now (open questions).
- (−) Private windows, cleared cookies, and a QR opened in an app's own browser and then in
  Safari make new guests. Only registration (item 20) recognises a person.
- (−) A restaurant on its own domain cannot read the partner-domain cookie; its guests are
  separate until a redirect through the partner's domain is added, as SSO does
  ([ADR-0019](ADR-0019-partner-sso-sign-in.md)).
- (−) The kind and the group are two more checks the database must hold; a test covers
  both.

## Alternatives considered

- **A guest session per scan** (`guest_sessions`, or rows in `sign_ins`) — needed for a
  channel per table; not needed once each guest has a channel of their own and a current
  table.
- **Guests in `sign_ins` and `tokens`, like staff** — one mechanism, but a guest sign-in
  mixed with staff sign-ins; dropped with the session itself.
- **A guest without an identity** (`guest_id` beside `identity_id` in every "who"
  column) — keeps `identities` staff-only, but every table where both can act needs a pair
  of columns. The developer chose one identity for all.
- **One identity for staff and guest at once** — rejected: a weak, partner-wide guest
  cookie would lead to an identity holding staff roles.
- **A guest per restaurant** — simplest scoping, but a guest is a stranger to the next
  restaurant of the same partner. **Per platform** — impossible across partners' domains,
  and across the isolation root.
- **Recognising a phone by IP, user agent or fingerprint** — merges guests sharing a Wi-Fi
  and an iPhone model; fingerprints are blurred by Safari and Firefox and need consent in
  many countries.
- **`localStorage` for the secret** — one origin only, and readable by any script.

## Open questions

- A limit on making guests per IP, and removing guests with no orders after some time —
  not now (developer, 2026-11-28).
- Visitors: a record of visits (IP, device) and linking them to a registered guest —
  deferred.
- Guests of a restaurant on its own domain — a redirect through the partner's domain.
- ~~Whether the guest cookie can be set on `menulabs.localhost`~~ — it can: checked in a
  browser in ML-0028.
- ~~How the guard reads the guest cookie, and the `guest` role's permissions~~ — for now
  the guard does not read it and the role holds no permission (ML-0028; see the note at
  the top); orders decide again.
- ~~Where the current table lives~~ — `guests.current_spot_id`, one across the partner
  (ML-0028).
