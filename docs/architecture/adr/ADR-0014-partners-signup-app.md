# ADR-0014: Restaurant sign-up is its own Next.js app — `code/partners/`

- **Status:** accepted
- **Date:** 2026-09-12
- **Deciders:** <owner>

> **Amended by [ADR-0016](ADR-0016-restaurant-subdomains.md).** Restaurants are
> on their own subdomains, so the partner domain is no longer split by path between
> `partners` and `customers`, and the reserved names are subdomain labels, not paths.

> **Proposed amendment: [ADR-0035](ADR-0035-lowest-cost-hosting-on-lambda.md)** (proposed).
> The app runs on Lambda through the AWS Lambda Web Adapter, behind CloudFront, instead
> of on Fargate behind the load balancer. Until it is accepted, this text stands.

> **Note after [ADR-0020](ADR-0020-frontend-design-system.md)** (accepted). Shared UI
> lives in `@menu-labs/shared/ui`, which answers part of the last open question below.

> **Amended by [ADR-0030](ADR-0030-partner-landing-variants.md)** (accepted). `partners`
> serves the partner's landing page at `/`; sign-up and sign-in are a dialog on it,
> opened on `/#signup` and `/#signin`. The `/signup` and `/login` pages are removed.
> The partner's look is a set of CSS-variable values written on the server; where a
> partner's branding is stored, and who sets it, is still open — until then the pages
> wear the platform's default theme.

## Context

[ADR-0012](ADR-0012-domains-and-context-resolution.md) gave restaurant sign-up an
address — a path on the partner's own domain — but never said **which application serves
it**. That gap surfaced the moment the workspace was about to be scaffolded.

Neither existing frontend fits:

- `code/customers/` is the guest menu. It is reachable on the partner domain, so it
  _could_ serve the page, but it would mean one app holding two unrelated audiences: a
  diner looking at a menu and a restaurateur signing a contract.
- `code/admin/` is addressed at `<partner-domain>/<restaurant>/admin`
  ([ADR-0012](ADR-0012-domains-and-context-resolution.md)). Before sign-up there is no
  restaurant, so there is no address to reach it at. It cannot host the page that creates
  the restaurant.

The page is public, unauthenticated, and lands on the partner's domain carrying the
partner's branding — so the partner has to be resolved before anything renders.

## Decision

**A fourth application, `code/partners/`, built as its own Next.js app with server-side
rendering** — a separate project from `code/customers/`, not a route inside it.

- Runs as a container on **ECS Fargate behind the ALB**, the same shape as the API and
  the guest menu ([ADR-0003](ADR-0003-backend-compute-ecs-fargate.md),
  [ADR-0013](ADR-0013-nextjs-guest-menu-ssr.md)).
- Serves the restaurant sign-up path on the partner's domain.
- Resolves the partner from the hostname on the server, before the first byte, so the
  page arrives already wearing that partner's identity.
- Writes only through the NestJS API. The same rule as
  [ADR-0013](ADR-0013-nextjs-guest-menu-ssr.md) applies without exception: no database
  access, no credentials, no asserting who the caller is.

**The partner domain is now served by two Fargate services, split by path:**

| Path on the partner domain                     | Served by              |
| ---------------------------------------------- | ---------------------- |
| the sign-up path (and any other reserved path) | `code/partners/`       |
| `/<restaurant>` and below                      | `code/customers/`      |
| `/<restaurant>/admin`                          | `code/admin/` (static) |

This turns the reserved-name list from
[ADR-0012](ADR-0012-domains-and-context-resolution.md) from a validation nicety into a
**routing rule**. A restaurant slug that collides with a reserved path does not merely
look wrong — it becomes unreachable, or steals the sign-up page.

## Consequences

**Positive**

- Sign-up and the guest menu evolve separately. Neither audience's changes can break the
  other, and neither app carries the other's dependencies.
- The page can be branded, cached and scaled on its own terms — a sign-up page and a menu
  have nothing in common in traffic shape.
- `code/customers/` keeps a name that matches what it is.

**Negative**

- **A third always-on service.** Each has a cost floor, and a sign-up page will sit idle
  almost all of the time. This is the clearest price of the decision.
- **Two Next.js projects to keep in step** — versions, config, lint rules, and any shared
  component. Divergence is now possible where before it was not.
- **ALB routing per partner domain gets real.** Two path rules per domain, both of which
  must be created whenever a partner domain is attached — which is manual work today
  ([ADR-0012](ADR-0012-domains-and-context-resolution.md)).
- Three frontend applications across two stacks, where
  [ADR-0013](ADR-0013-nextjs-guest-menu-ssr.md) already noted two was a cost.

**Neutral**

- Nx ([ADR-0009](ADR-0009-monorepo-nx.md)) treats it as one more package; `code/` goes
  from four to five.
- Does not change the addressing model, only who answers at each address.

## Alternatives considered

**A route inside `code/customers/`.** No new service, no new package, and the app already
terminates the partner domain. Rejected by the developer: one app would serve a diner and
a prospective restaurateur, and the guest app would grow a whole authenticated write flow
that has nothing to do with menus.

**Inside `code/admin/`.** Rejected on addressing: the admin app lives under a restaurant
that does not exist yet at sign-up time.

**A static React SPA** on S3 + CloudFront, reading the hostname in the browser and asking
the API which partner it is. Cheapest by far — no new container. Rejected: the partner
would resolve only after the page loads, so the first paint is branding-less, and the
project already chose server-side resolution for public pages on partner domains.

## Open questions

- **Whether the deferred partner app** from
  [ADR-0010](ADR-0010-partner-as-tenant.md) — the one showing a partner its restaurant
  list — eventually lives in this same package, or stays separate. The name `partners`
  invites the first reading; nothing is decided.
- The reserved-path list, which is now a routing concern and not only a validation one.
- Whether the two Next.js apps share configuration, lint setup, or UI, and where that
  shared thing would live given `code/shared/` is types-only
  ([ADR-0009](ADR-0009-monorepo-nx.md)).
