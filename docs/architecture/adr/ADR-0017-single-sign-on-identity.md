# ADR-0017: Sign-in is one platform-wide service — one identity per person, accounts linked to it

- **Status:** accepted
- **Date:** 2026-11-01
- **Deciders:** <owner>

> **Note, 2026-11-29.** [ADR-0033](ADR-0033-guests-identity-kinds-and-role-groups.md)
> (proposed) would amend this one: guests partner-owned, each with an identity of kind
> `guest`, and roles in groups an identity holds only its own of. Until it is accepted,
> this one stands as written.

> **Amended by [ADR-0019](ADR-0019-partner-sso-sign-in.md)**. Company-level
> people sign in on the partner's domain into an **SSO session** (`sign_ins`) with one
> sliding lifetime and an `ssoToken` cookie there; an SSO endpoint sends them to a
> restaurant with a one-time code. A restaurant's tokens are children of that session.
> Signing out revokes every session of the person. Redirects come from several template
> settings, built in one class. Restaurant-only staff will sign in on the restaurant's
> address. The staff account it looks up is a **role assignment**
> ([ADR-0018](ADR-0018-companies-and-role-assignments.md)), and "at most one staff account
> per identity within a partner" is removed.

## Context

Selling needs restaurants to sign up and their staff to sign in, and the auth scheme has
never been decided ([overview §6](../overview.md),
[ADR-0011](ADR-0011-separate-account-tables.md) open questions).

What it has to fit:

- Restaurants live on `<slug>.<partner-domain>`, or later on a domain of their own; the
  API resolves the partner and restaurant from the `X-Request-Host` header every caller
  sends ([ADR-0016](ADR-0016-restaurant-subdomains.md)). Cookies are per domain.
- Restaurant staff accounts are restaurant-owned, so without a restaurant in context
  the database returns none of them ([ADR-0010](ADR-0010-partner-as-tenant.md),
  [ADR-0008](ADR-0008-postgres-rls-tenant-backstop.md)).
- The developer wants staff to sign in on the partner's domain (`menulabs.com/login`)
  and land on their restaurant's address, guests to sign in only on a restaurant's
  address, and one general mechanism for every kind of account rather than a login path
  per table.

Signing in on the partner's domain, where no restaurant is known, cannot find a
restaurant-owned account. The developer chose to take sign-in out of the scoped world
altogether, on 2026-11-01.

## Decision

**Sign-in is one service, the `auth` module, for every kind of account.** It answers
_who is this person_. _What may they do here_ is answered after, per request, by the
account they hold in the request's context.

**One identity per person, for the whole platform.** An identity is an email, unique
across the platform, and a password. Accounts stay one table per kind and keep their own
scope ([ADR-0011](ADR-0011-separate-account-tables.md)); each **links to an identity**.
One person may hold several accounts — a staff account at a restaurant of one partner,
another at a restaurant of another partner, later a guest account — all under the same
identity and password. ADR-0011's rule stays: at most one staff account per identity
within a partner.

**The identity tables are platform-level** — outside the partner and restaurant scope,
like the domain lookup ([ADR-0012](ADR-0012-domains-and-context-resolution.md)): they are
read before anything is known about where the person belongs. Only the `auth` module
reads or writes them.

**Signing in does not depend on the address.** Email and password give the identity its
tokens wherever the person signs in.

- **An access token and a refresh token**, both opaque, both stored in the database as
  hashes and checked there on every use — like Laravel Passport's personal access
  tokens. Signing out, or removing an account, takes effect at once.
- Both travel in **cookies that JavaScript cannot read**, set on the domain the person
  is on.
- **They are refreshed by themselves**: when the access token has expired and the
  refresh token is valid, a new pair is issued on the same request — like Laravel's
  fresh-API-token cookie middleware. (Revised 2026-11-10, planning ML-0008: the guard of
  closed endpoints does it, not a middleware, so only a route that needs a sign-in
  refreshes; the meaning is unchanged.)
- **The refresh token is replaced on every refresh.** A refresh token that was already
  replaced, presented again, means it was copied: every token of that sign-in is revoked
  and the person signs in again. (Revised 2026-11-10, planning ML-0008: not within a
  short window after its replacement — a setting, 30 seconds — when it is another request
  of the same page that left at the same moment; it then gets only a new access token.)

**Then, per request, access.** The context comes from `X-Request-Host` as before
(ADR-0016). The identity's account is looked up **in that context** — for staff, a staff
account at that restaurant; the scoping already makes another restaurant's account
invisible.

- No token, or an invalid one → **401**.
- A valid identity with no account in this context → **403**.

**Moving between domains uses a one-time code.** Cookies do not cross domains — not from
`menulabs.com` to `demo.menulabs.com`, and not at all to a restaurant's own domain. After
signing in, the address the person is sent to carries a code; that address exchanges it
with the API for tokens set on its own domain. The code lives about a minute, works
once, and is stored as a hash. The same code signs a new Owner in right after
restaurant sign-up.

**Where a person is sent after signing in is one platform-wide setting**: an address
template for restaurant staff — their restaurant's address and `/admin`, with the scheme
and port of the environment (locally `http://{restaurantAddress}:4400/admin`). It is the
same for every partner, because the partner's domain is already part of the restaurant's
address. The template is the **allow-list of redirect targets**: no address is built any
other way, and none is ever taken from the request. (Revised 2026-11-01, planning
ML-0006: it was a table of rules per partner in the database. No partner needs a rule of
its own, and a partner without a row would only be a setup mistake. A per-partner rule
comes back as a table when one does.)

**Closed by default.** Every endpoint requires a signed-in account, except those in **one
list of public endpoints in the `auth` module**. Each entry names the endpoint — the
controller method that serves it, so a renamed method fails to compile and a changed path
needs no change here (refined 2026-11-01, planning ML-0005) — and the kind of address it
is public on — the partner domain (staff sign-in, restaurant
sign-up) or a restaurant's address (exchanging a code, refreshing, the guest menu). A
test walks every route of the application on both kinds of address and fails if one
that is not on the list answers without a sign-in.

**Passwords** are hashed with **scrypt**, built into Node. **Repeated failures**: after
**5** failed sign-ins for one email, sign-in for that email is blocked for a while; the
length is set in the spec.

**Built now: restaurant staff only.** Guests sign in only on a restaurant's address, once
the reach of a guest account is decided (ADR-0011). Partner staff and platform staff
stay deferred. All of them use this same service when they come.

### What this changes in earlier decisions

- **ADR-0011** — email is unique per **identity**, across the platform, not per partner;
  accounts of different kinds, and under different partners, **link to one identity**.
  The account tables themselves, their scope, the roles, "the Owner is whoever signs up"
  and "at most one staff account per person within a partner" stand.

## Consequences

**Positive**

- One sign-in, one password, one mechanism — for staff now, guests and partner staff
  later. ADR-0011's "a login path per table" does not happen.
- Access is decided by the account in the request's context, which the scoping already
  isolates: a token from one restaurant is useless at another without any extra check.
- Tokens are revocable at once, and a copied refresh token is detected.
- The redirect allow-list and the closed-by-default test make the two classic mistakes
  — an open redirect and a forgotten guard — fail loudly.

**Negative**

- **A platform-level table holds every password hash.** It is outside Row-Level Security
  by nature. Only the `auth` module may touch it, and that is checked at review.
- **Every request reads the database for its token**, beside the address lookup. Cheap
  on an index, but it adds up; caching is a question for before the first deploy, with
  the domain lookup's.
- **Two hops after signing in on another domain** — the redirect and the code exchange.
- **No password reset and no email confirmation yet**: both need email sending, which
  does not exist. Until then a forgotten password is reset by hand in the database.
- One identity means one password across every partner a person works with; a person who
  wants two separate logins needs two emails.

**Neutral**

- Account tables keep their classes; the new tables are classified in the
  [data model](../data-model.md).

## Alternatives considered

**Sign in only on the restaurant's own address**, with accounts found in the restaurant's
scope. No platform-level identity. Rejected by the developer: staff sign in on the
partner's domain, and the mechanism should be one general service.

**A partner-level login directory** (email → restaurant) beside restaurant-owned staff
accounts. Rejected: it solves only staff on a partner domain, not a general sign-in.

**JWT access tokens checked without the database.** Rejected by the developer in favour
of tokens checked in the database, which can be revoked at once.

**One cookie for `*.<partner-domain>`.** Rejected: it would be sent to every restaurant
of the partner, and it cannot reach a restaurant's own domain.

**argon2id for passwords.** Slightly stronger, but a native library to build for every
image architecture; scrypt is built in.

## Open questions

- Token lifetimes, how long sign-in stays blocked after 5 failures, and the rules for a
  password — in the spec.
- Email sending, for password reset and email confirmation — its own roadmap item.
- How far a guest account reaches (ADR-0011) — before guests sign in.
- How the AI Lambda and the WebSocket check a caller, now that tokens are checked in the
  database rather than offline ([ADR-0004](ADR-0004-ai-pipeline-serverless.md),
  [ADR-0005](ADR-0005-realtime-cdc-websocket.md)).
- Caching the token check — before the first deploy.
