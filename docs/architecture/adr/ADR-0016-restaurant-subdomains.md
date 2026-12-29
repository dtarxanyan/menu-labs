# ADR-0016: Every restaurant on its own subdomain; the API resolves the context from the address the caller names

- **Status:** accepted
- **Date:** 2026-10-31
- **Deciders:** <owner>
- **Revised:** 2026-11-01, by the developer — the API reads the address from a header every
  caller sends, and is reached only over the internal network. Same day, with SPEC-0001:
  no proxy locally — a browser app reaches the API on its own host at the API's port.
- **Revised:** 2026-12-29, by the developer, with ML-0037 — domains stay set up by hand for
  the first deploy, as there is one partner. Automating a partner's DNS and certificate comes
  before the second partner joins; a restaurant's own domain, before the first restaurant
  asks for one.

> **Amended by [ADR-0035](ADR-0035-lowest-cost-hosting-on-lambda.md)** (accepted).
> There is no internal network: the API's Lambda address is on the internet and accepts
> only calls signed by CloudFront or by the Next servers.

## Context

[ADR-0012](ADR-0012-domains-and-context-resolution.md) put a restaurant in the **first
path segment** of its partner's domain — `menulabs.com/burger-house` — and resolved the
context from the hostname plus that segment. That works for the address a person opens,
but not for the API: the API answers under `/api`, so on an API call the first segment
is `api`, and nothing said where the restaurant goes. The same gap covered how the
`customers` app, rendering a page on the server, tells the API which address the guest
opened. It blocked ML-0004, which resolves the request context, and through it every
endpoint.

The developer decided on 2026-10-31 to move restaurants from paths to subdomains, with a
restaurant's own domain still possible, and on 2026-11-01 that the API is reached only
over the internal network, never directly from the internet.

## Decision

**Addressing** — replaces the table in ADR-0012:

| Address                             | Serves                                                                                                    |
| ----------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `<partner-domain>/<sign-up path>`   | Restaurant registration for that partner — `code/partners/` ([ADR-0014](ADR-0014-partners-signup-app.md)) |
| `<slug>.<partner-domain>/`          | That restaurant's guest menu — `code/customers/`                                                          |
| `<slug>.<partner-domain>/admin`     | That restaurant's staff dashboard — `code/admin/`                                                         |
| `<restaurant-domain>/` and `/admin` | The same two, once a restaurant adds its own domain                                                       |
| `/api` on any of the hosts above    | The NestJS API, through a proxy — see below                                                               |

Every restaurant gets `<slug>.<partner-domain>` when it registers — `demo.menulabs.com`,
locally `demo.menulabs.localhost`. It may add its own domain later.

**The API is reached only over the internal network.** It is never exposed to the
internet directly:

- **A server-rendered app** (`customers`, `partners`) calls the API over the internal
  network.
- **A browser app** (`admin`, and any browser-side call of the Next apps) calls `/api` on
  **its own domain** — `demo.menulabs.com/api/...` — and a proxy in front of the apps
  passes it to the API over the internal network. Same domain, so no cross-origin
  requests. Which proxy that is on AWS is an infrastructure decision.
- **Locally there is no proxy.** A browser app calls the API on **its own host, at the
  API's port** — `demo.menulabs.localhost:3000/api` from a page on
  `demo.menulabs.localhost:4400`. The host is the same, so the sign-in cookies, set on the
  host and blind to ports, reach both. Only the port differs, which makes the call
  cross-origin, so the API allows cross-origin calls only when its `APP_ENV` setting is
  `local` — from any origin then, since a developer's machine holds only test data —
  and never in any other environment.

**Every caller names the address in a header, `X-Request-Host`, and the API resolves the
context from that header** — or, without one, from the request's own host (below). A
server calling over the internal network arrives on an internal address, so it must send
the header. Each caller sends the
address the person has open — a browser app the domain its page is on, a server-rendered
app the domain the guest opened. Nothing in the path or the body names the partner or the
restaurant. The API resolves:

1. The header's value — without one, the `Host` — without its port and in lower case.
2. If it is in the domain lookup: a partner domain resolves the **partner**, with no
   restaurant; a restaurant's own domain resolves the **restaurant** and, through it, its
   partner.
3. Otherwise the first label is split off. If the rest is a partner domain, the first
   label is a **slug**, and the restaurant with that slug under that partner is the
   restaurant.
4. Anything else resolves nothing, and the request is rejected.

**Without the header, the request's own `Host`** (revised 2026-11-10 by the developer,
reviewing ML-0007). A browser following a link or a redirect — to the SSO endpoint
([ADR-0019](ADR-0019-partner-sso-sign-in.md)) — cannot add a header of its own, and its
`Host` is the domain the person has open. So a **`GET`** with no header is resolved from
its `Host`, by the same rules; the header still wins when both are there. **Every other
method still needs the header** (narrowed 2026-11-10, ML-0007 docs audit): a form on
another site can POST to us without it — with our own `Host` — but cannot add a header
of ours, and a script there must ask first, which the API refuses (CORS). Taking the
`Host` for a POST would let such a form sign someone in as another person. A server app
that forgets the header arrives with its internal `Host`, which resolves nothing, and is
rejected as before.

What ADR-0012 says after that is unchanged: the context is set before authentication, it
sets `app.current_partner_id` and `app.current_restaurant_id`, and an account is then
checked against it.

**The header is a claim, not a credential.** Anyone can send any value, just as anyone can
send any `Host`. Naming another restaurant gets exactly what opening that restaurant's
address would — its public pages. Anything that is not public is protected by the
account check from ADR-0012: an account of one restaurant is refused in another. Every
non-public endpoint must make that check.

**The wiring is configuration, not code.** The header's name, the address a server app
uses to reach the API, the template a browser app builds the API's address from (its
own host, plus a port when one is set), and the environment's name (`APP_ENV`), which
alone turns cross-origin calls on, are settings, so the infrastructure chosen before the first deploy changes
values, not application logic.

**The slug is generated from the restaurant's name** at registration:

- lower-case Latin letters, digits and hyphens only — "Burger House" → `burger-house`;
- a name in another alphabet (Armenian, Russian) is transliterated into Latin letters;
- if the slug is taken under the same partner, a number is added — `burger-house-2`;
- names the platform needs (such as `www`, `api`, `admin`, `mail`) are reserved and never
  given to a restaurant;
- **it does not change after registration**, even if the restaurant is renamed — printed
  QR codes point at it.

**The domain lookup holds partner domains and restaurants' own domains only.** A
`<slug>.<partner-domain>` address is not stored: it is worked out from the partner
domain and the slug, so a restaurant works on every domain its partner has.

**DNS and certificates:** each partner domain gets one wildcard DNS record
(`*.<partner-domain>`) and one wildcard certificate, set up by hand when the partner is
added, like the domain itself. They cover every restaurant, present and future, so
nothing is created per restaurant. Automating this is done **before the second partner
joins**; the work a restaurant's own domain needs, **before the first restaurant asks for
one**.

**Locally**, restaurants are `<slug>.menulabs.localhost`. Browsers resolve any
`*.localhost` name on their own, which is all the addresses need: server apps reach the
API at `localhost:3000` with the header, and a browser app calls its own host at port 3000. Node and curl on macOS do not resolve `*.localhost`, so anything else that opens
such an address needs a `hosts` line.

### What this changes in earlier decisions

- **ADR-0012** — the addressing table and step 2 of context resolution (the first path
  segment) are replaced by the above. Its consequences about slugs colliding with
  reserved paths and about old QR codes on partner paths no longer apply. Everything else
  stands: partners on their own domains, the platform-level domain lookup read before
  authentication, and the account checked against the address.
- **ADR-0014** — the partner domain is no longer split by path between `partners` and
  `customers`; the partner domain is `partners`' alone. The reserved-name list moves
  from paths to subdomain labels.

## Consequences

**Positive**

- One rule for every request: the address in the header gives the whole context, whoever
  the caller is. The API needs no restaurant in its paths, and ML-0004 is unblocked.
- The API is never on the internet directly; the only way in from outside is the proxy.
- A browser app calls its own domain, so there are no cross-origin requests to allow in
  production; locally only the port differs, and `APP_ENV=local` allows them.
- A restaurant slug can no longer steal the sign-up page or any other path on the
  partner domain — they live on different hosts.
- Cookies are scoped to a restaurant's own host by default, so a session for one
  restaurant is not sent to another.
- No row per restaurant in the domain lookup; a partner with several domains serves all
  its restaurants on each.

**Negative**

- **A wildcard DNS record and a wildcard certificate per partner domain** — the cost for
  which ADR-0012 rejected subdomains. One of each per partner, set up once.
- **A wildcard covers one level only.** `a.demo.menulabs.com` is not covered; nothing
  needs it.
- **Every caller must send the header.** A call that forgets it is rejected, so each app
  sets it in one place, not per call.
- **Isolation of non-public data rests on the account check.** The address — header or
  host — never was a credential, but with a header that is easier to forget; every
  non-public endpoint must check the account against the context.
- **A proxy in front of the apps** is now part of the design on AWS. Locally there is
  none, so cross-origin calls are allowed only with `APP_ENV=local` — a value that must
  never reach an environment on AWS.
- **Slugs are permanent.** A renamed restaurant keeps its old slug in its address.

**Neutral**

- No data model change now: `restaurants.slug`, unique within a partner, already exists
  ([data model](../data-model.md)). A restaurant's own domain will need the domain lookup
  to say which restaurant a domain belongs to — modelled when restaurant domains are
  built.
- Where things run is unchanged ([ADR-0003](ADR-0003-backend-compute-ecs-fargate.md),
  [ADR-0013](ADR-0013-nextjs-guest-menu-ssr.md)); only the names pointing at them change.

## Alternatives considered

**Keep paths, and put the restaurant in the API path** (`/api/<slug>/...`). Rejected by
the developer in favour of subdomains: the person-facing address and the API would each
need their own rule.

**Resolve from the request's own host.** Rejected (2026-11-01): a server app calling the
API over the internal network arrives on an internal host, so it would need a second
rule. One header for every caller keeps one rule.

**Server apps call the API through its public address**, so the host is right without a
header. Rejected by the developer: the API is reached only over the internal network.

**A header naming the restaurant's id or slug.** Rejected: every caller knows the address
the person has open, and resolving from it keeps one rule for addresses and API calls.

**A domain-lookup row for every restaurant subdomain.** Rejected: one row per restaurant
per partner domain, all of which must be kept in step with the partner's domains.

**A DNS record per restaurant, created at registration** through the DNS provider's API.
Possible, but not needed: the wildcard already covers every subdomain.

## Open questions

- Which proxy passes `/api` to the API on AWS (the load balancer, CloudFront in front of
  it, or both), and how the internal network keeps the API off the internet — before the
  first deploy ([infrastructure](../infrastructure.md)). Whichever it is must pass the
  browser's original `Host` on to the API, for a request the browser makes as a whole
  page, with no header.
- The exact reserved-name list for slugs, and which transliteration the slug generator
  uses — with restaurant sign-up.
- What a partner domain answers at addresses other than the sign-up path (its root, and
  `www.`).
- Restaurants' own domains: how the domain lookup records the owning restaurant, how the
  restaurant proves it owns the domain and points it at the platform, and how its
  certificate is issued — before the first restaurant asks for one.
- Automating the partner's wildcard DNS record and certificate — before the second partner
  joins ([infrastructure](../infrastructure.md)).
