# ADR-0012: Partner domains, restaurant addresses, and host-based context resolution

- **Status:** accepted
- **Date:** 2026-09-12
- **Deciders:** <owner>

> **Amended by [ADR-0016](ADR-0016-restaurant-subdomains.md).** Restaurants move
> from a path on the partner domain to their own subdomain, `<slug>.<partner-domain>`, and
> the API resolves the context from the address every caller names in the
> `X-Request-Host` header — the addressing table and steps 1–2 below are replaced. The rest of this decision stands.

## Context

A partner is an independent seller of the platform ([ADR-0010](ADR-0010-partner-as-tenant.md)).
It does not resell under a MenuLabs address — it operates under **its own domain**. The
domain is what makes it independent: once the platform adds a partner's domain, the
partner gets its sign-up link on that domain and can start bringing restaurants on.

Restaurants that sign up through that link need addresses of their own, for NFC/QR codes
and for staff to reach the dashboard. Some will want their own domain later.

Until now the HLD resolved `partner_id` from the authenticated principal alone
([overview §4](../overview.md)). With white-label domains, the address a request arrives
on carries meaning before anyone is authenticated — a guest scanning a QR code has no
account at all. How the request's partner and restaurant are resolved is therefore a
system-level decision, and it is expensive to reverse: it shapes DNS, certificates,
routing, cookie scope, and the two scope keys every query is filtered by.

## Decision

**A partner has its own domain**, added by the platform by hand, alongside the seeded
partner record. A partner's sign-up link is issued **only once its domain is set** — no
domain, no link, no selling.

**Addressing:**

| Address                               | Serves                                                                                                              |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `<partner-domain>/<sign-up path>`     | Restaurant registration for that partner — served by `code/partners/` ([ADR-0014](ADR-0014-partners-signup-app.md)) |
| `<partner-domain>/<restaurant>`       | That restaurant's guest menu                                                                                        |
| `<partner-domain>/<restaurant>/admin` | That restaurant's staff dashboard                                                                                   |
| `<restaurant-domain>/` and `/admin`   | The same two, once a restaurant adds its own domain                                                                 |

A restaurant gets a path under its partner's domain when it registers, and may add its
own domain later.

**Context resolution, per request, before authentication:**

1. The **hostname** is looked up. A partner domain resolves the **partner** (the partner).
   A restaurant's own domain resolves the **restaurant** and, through it, its partner.
2. If the host resolved only a partner, the **first path segment** resolves the
   **restaurant**.
3. The resolved partner and restaurant are the request's context. They set
   `app.current_partner_id` and `app.current_restaurant_id`
   ([ADR-0010](ADR-0010-partner-as-tenant.md)).
4. An authenticated account is then **checked against that context**. An account may only
   act within the partner and restaurant the address resolved to. Host and account must
   agree; a mismatch is rejected, not reconciled.

**The domain lookup table is platform-level, not partner-owned.** It has to be readable
before any partner is known, so it cannot itself be partner-scoped. It is the one table
read outside the partner scope on a normal request path, and it is read-only there.

## Consequences

**Positive**

- A guest scanning a QR code is placed in the right restaurant with no account and no
  token — the address is enough.
- A partner is genuinely white-label: its restaurants never see a MenuLabs address.
- Host and account are checked against each other, so a stolen token from one partner is
  useless on another partner's domain.
- The restaurant's address doubles as the dashboard address, so staff have one thing to
  remember and it is the same thing on the QR code.

**Negative**

- **A public, unauthenticated lookup outside the partner scope now exists.** Every request
  hits it before any isolation applies. It must stay narrow, read-only, and cached, and
  it is exactly the kind of path that invites a scoping mistake later.
- **Certificates and DNS become per-partner operational work.** Every partner domain, and
  every restaurant domain, needs a certificate, DNS records, and ownership proof. With
  domains added by hand this is manual work on every onboarding, and there is no
  self-service path for it.
- **Restaurant slugs share a namespace with reserved paths.** `<partner-domain>/<slug>`
  collides with the sign-up path and anything else served at the partner root. Reserved
  names must be enforced at registration or a restaurant can take an address the platform
  needs.
- **Old QR codes.** A restaurant that adds its own domain still has printed codes
  pointing at the partner path. Those must keep working, which means the path address
  cannot be retired when a domain is added.
- **Cookies are per-domain.** A session on a partner domain is not a session on a
  restaurant domain. Whether that is fine or a problem depends on the auth scheme, which
  is still undecided.
- Local development and testing now involve multiple hostnames, not one.

**Neutral**

- Does not change where things run: the admin app is static on S3 + CloudFront, the guest
  menu and the API are containers on Fargate behind an ALB
  ([ADR-0003](ADR-0003-backend-compute-ecs-fargate.md),
  [ADR-0013](ADR-0013-nextjs-guest-menu-ssr.md)). It changes how many names point at them,
  not what they are.
- The realtime connection ([ADR-0005](ADR-0005-realtime-cdc-websocket.md)) is bound to
  the same resolved partner and restaurant at `$connect`.

## Alternatives considered

**A subdomain per restaurant** (`burger-house.partner.com`) instead of a path. Cleaner
separation, no slug-versus-reserved-path collision, and cookies scoped per restaurant.
Rejected in favour of paths, which need no wildcard DNS or wildcard certificate per
partner and keep the partner's domain as one name to set up.

**One platform domain for everyone**, with partner and restaurant taken from the token
only. Far less infrastructure. Rejected: it defeats the point of a partner being an
independent seller, and it leaves an unauthenticated guest with no way to be placed in a
restaurant.

**Resolve the partner from the token only, and treat the domain as decoration.** Rejected
for the same reason — the guest has no token when the QR code is scanned.

## Open questions

- **A partner's main domain.** A partner may have several domains, but the API needs one
  to send people to its sign-in page and SSO endpoint (ADR-0019). Today every partner has
  one, and the API refuses to choose when there are more (ML-0008). Decide — a column, or
  a rule — before a partner gets a second domain.
- **How the AI Lambda and the WebSocket carry this context.** Both are reached at their
  own AWS addresses, not on the partner's domain, so neither gets partner and restaurant
  from the hostname the way a normal API call does
  ([ADR-0004](ADR-0004-ai-pipeline-serverless.md),
  [ADR-0005](ADR-0005-realtime-cdc-websocket.md)). Unresolved, and it blocks both paths.
- ~~Whether a partner may have more than one domain.~~ Settled in ML-0003: a partner may have several ([data model](../data-model.md)).
- ~~How domain ownership is proved and how certificates are issued and renewed~~ — settled for a partner's domain on 2026-12-29 (ML-0037):
  by hand, as the [devops agent](../../../.claude/agents/devops.md), Domains & Certificates,
  describes. Still open for a restaurant's own domain
  ([infrastructure](../infrastructure.md) §3).
- What the partner path does after a restaurant adds its own domain: keep serving, or
  redirect permanently.
- The reserved-name list for restaurant slugs, and where it is enforced.
- Whether the domain lookup is served by the API or resolved at the edge.
