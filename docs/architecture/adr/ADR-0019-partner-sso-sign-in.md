# ADR-0019: Sign-in is an SSO session on the partner's domain, and restaurants get their tokens from it

- **Status:** accepted
- **Date:** 2026-11-08
- **Deciders:** <owner>

> **Amended by [ADR-0026](ADR-0026-pages-module.md)** (accepted). The addresses are built
> by the `pages` module, not `auth`, from one base address per app
> (`PARTNER_SITE_ADDRESS_TEMPLATE`, `API_ADDRESS_TEMPLATE`, …) instead of one template per
> target; `GET /api/auth/sign-in-address` gives way to `GET /api/pages/links`. The rule
> that no address is taken from the request stands.

> **Amended by [ADR-0030](ADR-0030-partner-landing-variants.md)** (accepted). "The
> partner's sign-in page" is the landing page opened on `#signin`, the restaurant in the
> query: `/?restaurant=<address>#signin`.

## Context

[ADR-0017](ADR-0017-single-sign-on-identity.md) gave every person one identity and one
sign-in service. In it, signing in on the partner's domain sends the person to their
restaurant with a one-time code, and the restaurant's address exchanges the code for its
own access and refresh tokens. Each restaurant's tokens then live on their own, with
their own lifetime.

Planning that sign-in (ML-0007), the developer changed the behaviour on 2026-11-07:

- The partner's domain keeps the person signed in — an **SSO cookie** there.
- An **SSO endpoint** on the partner's domain reads that cookie. Told which restaurant is
  asking, it sends the person there with a one-time code; told nothing, it sends them to
  a place of their own.
- A restaurant's admin with no cookie of its own goes to the SSO endpoint with its
  context, gets a code, and sets its own cookie.
- **Token lifetimes are governed in one place**, by the SSO session.

At the same time companies came in ([ADR-0018](ADR-0018-companies-and-role-assignments.md)):
a person works for a whole company, or for one restaurant of it. The developer decided
that only company-level people sign in on the partner's domain; restaurant-only staff
never see a partner or company page.

## Decision

**An SSO session is a row in `sign_ins`** — the identity, when it expires, and whether it
was revoked. It is the **one place a sign-in's lifetime lives**:

- one setting, `SESSION_LIFETIME_SECONDS`; the value is in the spec;
- **sliding**: every use — a visit to the SSO endpoint, a refresh at a restaurant — moves
  `expires_at` to now plus the lifetime;
- when it expires or is revoked, nothing issued from it works any more.

**Signing in on the partner's domain** — `POST /api/auth/sign-in`, with email, password
and, optionally, the restaurant asking:

- **Only for people with a company-level assignment** at this partner
  (ADR-0018). Anyone else gets the same answer as a wrong password, **401**
  `wrongEmailOrPassword`. The block after repeated failures stays (ADR-0017).
- Creates an SSO session and sets the **`ssoToken` cookie** on the partner's domain.
- Answers with the address to go to, worked out exactly as the SSO endpoint does — no
  extra hop through it.

**Signing up** creates the SSO session and the cookie as well, so the new owner is
already signed in on the partner's domain, and then sends them to their restaurant with
a one-time code, as before.

**The `ssoToken` cookie:**

- a token of kind `sso`, kept as a hash in the same `tokens` table and tied to the SSO
  session;
- `HttpOnly`; `SameSite=Lax`, because the jump from a restaurant to the SSO endpoint is
  an ordinary navigation and must carry it; the partner's host only, no `Domain`;
  `Path=/api`; `Secure` by the `SECURE_COOKIES` setting;
- set again, with a fresh `Max-Age`, every time the session slides.

**The SSO endpoint** — `GET /api/auth/sso?restaurant=<restaurant address>`, public on
the partner's domain. The browser goes there as a whole page, and the API answers with a
redirect (302). A page cannot add a header, so the partner's domain comes from the
request's own `Host` (revised 2026-11-10, reviewing ML-0007 — the rule "without the
header, the `Host`" in [ADR-0016](ADR-0016-restaurant-subdomains.md)):

| SSO session              | Restaurant asked for                      | Goes to                                                                                                                  |
| ------------------------ | ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| None, expired or revoked | any                                       | the partner's sign-in page, carrying the restaurant                                                                      |
| Valid                    | one of the person's company's restaurants | that restaurant's admin, with a one-time code                                                                            |
| Valid                    | none, or not one of theirs                | as with none: one restaurant → there; several → the **oldest**, until the restaurant list on the partner's domain exists |

- The restaurant asked for is an **address**, not a slug, because a restaurant may later
  have its own domain ([ADR-0016](ADR-0016-restaurant-subdomains.md)). It is resolved
  with the same rule as `X-Request-Host` and must be a restaurant of **this** partner;
  anything else is treated as no restaurant at all.
- The one-time code carries the SSO session it was issued from.

**A restaurant's tokens are children of the SSO session.** Exchanging the code at the
restaurant's address gives an access token and a refresh token, both tied to the SSO
session (`sign_in_id`):

- the access token is short-lived; the refresh token has **no lifetime of its own** — it
  works while the SSO session does, and using it slides the session;
- the restaurant refreshes silently, with no redirect, as ADR-0017 describes;
- no restaurant cookie → the admin sends the person to the SSO endpoint with its own
  address.

**Signing out signs out everywhere.** It revokes **every** SSO session of the identity —
and with them every restaurant's tokens, on every device — clears the restaurant's
cookies, and sends the person to the partner's sign-in page. The `ssoToken` left in the
browser is then refused by the database on its next use.

**Redirects go only to addresses the API builds.** No address is ever taken from the
request. Each target is built from a template setting and an address the API resolved
and checked itself — the partner's address from `X-Request-Host`, a restaurant's from
the checked `restaurant` parameter, normalised, never the raw string. All of them are
built by one class in the `auth` module.

| Setting                                      | Locally                                     | Where it leads                                                       |
| -------------------------------------------- | ------------------------------------------- | -------------------------------------------------------------------- |
| `RESTAURANT_ADMIN_ADDRESS_TEMPLATE` (exists) | `http://{restaurantAddress}:4400/admin`     | A restaurant's admin, with a one-time code                           |
| `PARTNER_SIGN_IN_ADDRESS_TEMPLATE`           | `http://{partnerAddress}:4200/login`        | The partner's sign-in page                                           |
| `PARTNER_SSO_ADDRESS_TEMPLATE`               | `http://{partnerAddress}:3000/api/auth/sso` | The SSO endpoint — what a restaurant's admin is given to go to       |
| `PARTNER_CABINET_ADDRESS_TEMPLATE`           | `http://{partnerAddress}:4200/account`      | The restaurant list on the partner's domain — added when it is built |

On AWS each is `https://…` with no port.

**Restaurant-only staff sign in on the restaurant's address** — a direction, built in a
later story. Their sign-in creates an SSO session in the database and sets the
restaurant's cookies straight away; they get no `ssoToken`, because they never open a
partner page. The lifetime is still the session's, and signing out still revokes it.

### What this changes in earlier decisions

- **ADR-0017**:
  - "Signing in does not depend on the address" is replaced: company-level people sign
    in on the partner's domain and hold an SSO session there; restaurant-only staff will
    sign in on the restaurant's address.
  - A sign-in is now an SSO session with one sliding lifetime. A restaurant's tokens
    belong to it and have no lifetime of their own beyond the short access token.
  - The redirect allow-list is several templates, all built in one place, instead of one.
  - One identity, tokens checked in the database, one-time codes between domains, the
    silent refresh, closed by default, scrypt and the block after failures stand.

## Consequences

**Positive**

- One lifetime for a whole sign-in, in one row. Signing out, or a session running out,
  ends access at every restaurant at once.
- Moving from one restaurant to another, or coming back after the access token expired,
  needs no password while the session lives.
- Every redirect target comes from configuration and resolved addresses, built in one
  class — an open redirect has nowhere to come from.

**Negative**

- **More redirects.** A restaurant with no cookie goes to the partner's domain and back:
  two hops before the admin opens.
- **Sliding sessions never end on their own while in use.** Only signing out, or 30 days
  of no use, ends one.
- Several restaurants and no context land on the **oldest** restaurant until the list on
  the partner's domain is built — a stopgap to remove then.
- The `ssoToken` stays in the browser after signing out from a restaurant; it is harmless
  only because every token is checked in the database.

**Neutral**

- The `tokens` table holds three kinds — `sso`, `access`, `refresh` — all as hashes.
- Restaurant-only staff have no way to sign in until their story is built; today there
  are none, because staff cannot be invited yet.

## Alternatives considered

**Only a short access token at the restaurant**, renewed by a trip through the SSO
endpoint every time it expires. One lifetime by construction, but a full redirect every
15 minutes, losing whatever the admin page held. Rejected.

**Signing out on this device only.** Rejected: the spec signs a person out everywhere.

**Restaurant-only staff sign in on the partner's domain**, on a form that knows which
restaurant they came from. It would give them the `ssoToken` like everyone else, but
they would see a partner page. Rejected by the developer: restaurant-only staff never
see a partner or company page.

**Showing restaurants of every partner on the partner's domain.** Rejected: a partner's
domain must not reveal which other partners a person works with.

**Sending a person with several restaurants and no context to the restaurant list now.**
The list is not in scope yet; the oldest restaurant is the stopgap until it is.

## Open questions

- **The restaurant list on the partner's domain** — what it shows and when it is built;
  until then the oldest restaurant is the stopgap. Its name, too: the glossary's
  "Cabinet" is a guest's personal area.
- **How restaurant-only staff sign in** on the restaurant's address — its own story.
- **A reused refresh token** (ADR-0017): whether it revokes the whole SSO session, and
  with it every restaurant, or only that restaurant's tokens. To settle in the spec.
- Lifetimes — the access token and the session — in the spec.
