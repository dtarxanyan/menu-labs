# ADR-0013: Next.js with SSR for the guest menu; React SPA stays for the admin

- **Status:** accepted
- **Date:** 2026-09-12
- **Deciders:** <owner>

> **Note after [ADR-0020](ADR-0020-frontend-design-system.md)** (accepted). The open
> question of where shared UI lives is answered: `@menu-labs/shared/ui`, used by the
> Next apps and the admin SPA alike, styled with Tailwind CSS and shadcn/ui.

> **Proposed amendment: [ADR-0035](ADR-0035-lowest-cost-hosting-on-lambda.md)** (proposed).
> Server-side rendering stays; the Next server runs on Lambda through the AWS Lambda Web
> Adapter instead of on Fargate. Until it is accepted, this text stands.

> **Amended by [ADR-0023](ADR-0023-menu-editing-on-the-guest-page.md)** (accepted). The menu
> is edited on this app's page: the server still renders only the guest's page, and an
> edit mode in the browser serves those whose permissions allow it. The two rules below
> stand.

## Context

The frontend framework was never given an ADR of its own. The backend got one
([ADR-0006](ADR-0006-backend-framework-nestjs.md)); the frontend was simply recorded as
"React.js" in `CLAUDE.md` and the conventions file (since merged into `CLAUDE.md`), and
[ADR-0003](ADR-0003-backend-compute-ecs-fargate.md) then assumed it — "both React apps
static on S3 + CloudFront". That assumption is what rules out server rendering, and it
was never argued.

The guest menu is the app where rendering matters. A diner opens it by tapping NFC or
scanning a QR code at a table, on a phone, often on mobile data, at
`<partner-domain>/<restaurant>`
([ADR-0012](ADR-0012-domains-and-context-resolution.md)). A client-rendered SPA there
means an empty screen, then a bundle, then a fetch, then the menu. Each restaurant's menu
is also a public page on a partner's own domain, so it is something to be indexed rather
than hidden behind JavaScript.

The admin dashboard has neither problem: it is behind a login, nobody indexes it, and its
users open it once and stay.

## Decision

**The guest menu (`code/customers/`) is a Next.js application with server-side
rendering.** The admin dashboard (`code/admin/`) stays a React SPA served static from
S3 + CloudFront.

**The Next server runs on ECS Fargate behind the ALB** — the same shape as the NestJS
API ([ADR-0003](ADR-0003-backend-compute-ecs-fargate.md)), so there is one deployment
model, one scaling story, and no third-party hosting adapter.

**The Next server fetches from the NestJS API server-side.** The page arrives with the
menu already in it.

Two rules survive unchanged, and the design must not bend them:

- **NestJS is still the sole DB writer and the sole authorization boundary.** The Next
  server gets no database access, no credentials to it, and no network path to RDS. It is
  a client of the API like any browser.
- **The Next server does not assert who the caller is.** It passes the end user's context
  through to NestJS, which resolves partner and restaurant from the address and
  re-validates the account against them
  ([ADR-0012](ADR-0012-domains-and-context-resolution.md)). Next rendering a page is not
  permission to read the data on it.

## Consequences

**Positive**

- The guest menu paints on first response, on a phone, on mobile data — the one place in
  the product where that is the whole experience.
- Menu pages are indexable on the partner's own domain, which is part of what a partner
  is paying for.
- One hosting pattern across the API and the guest app: a container behind the ALB,
  provisioned the same way, deployed by the same pipeline.
- The admin app stays cheap and simple; nothing is paid for SSR where it buys nothing.

**Negative**

- **[ADR-0003](ADR-0003-backend-compute-ecs-fargate.md) is amended.** "Both React apps
  static on S3 + CloudFront" is now true of the admin app only.
- **A second always-on service to run, scale, and pay for.** Static hosting cost
  effectively nothing; a Fargate service has a floor.
- **Two frontend stacks** — Next for guests, plain React SPA for admin. Shared components
  must work in both, and a developer moving between them changes idiom.
  [ADR-0014](ADR-0014-partners-signup-app.md) later added a second Next app for
  restaurant sign-up, so it is three applications across those two stacks.
- **A new server sits between the browser and the API**, and it is a place where the
  caller's context can be lost, cached, or confused between restaurants. Server-side
  rendering for the wrong partner is a whole-page data leak, not a single bad row.
- **Caching becomes a correctness question.** Any page cache is per restaurant and per
  partner domain, and menus change from the admin side — so cache invalidation now
  overlaps the realtime path ([ADR-0005](ADR-0005-realtime-cdc-websocket.md)).
- Local development runs a server for the guest app, not a static dev server.

**Neutral**

- Nx ([ADR-0009](ADR-0009-monorepo-nx.md)) builds Next apps; `code/customers/` now
  produces a container image instead of a static bundle.
- Does not change [ADR-0001](ADR-0001-web-app-only.md): still web only, no native app.

## Alternatives considered

**Keep both apps as static React SPAs** — the current written assumption. Cheapest to run
and operate, one stack, no server. Rejected: it is exactly the thing that makes the guest
menu slow on the first screen and invisible to indexing, on the surface where both matter
most.

**Next.js on Lambda (OpenNext or a similar adapter)** — scales to zero, no idle cost.
Rejected in favour of Fargate: it adds a third-party adapter between Next and the runtime,
cold starts land on the guest's first paint, and it introduces a second compute model
where the project already has one that works.

**AWS Amplify Hosting** — managed Next hosting, least infrastructure to write. Rejected:
less control, and a provisioning path outside the Terraform-in-`/infra/` pattern the
project has committed to.

**Next.js for the admin dashboard too** — one stack everywhere. Rejected: SSR buys nothing
behind a login, and it would mean paying for and operating a second rendering service for
no benefit.

## Open questions

- **How the end user's context reaches NestJS through the Next server** — forwarding the
  browser's credential, or a service credential plus an asserted user. The second shape
  would make the Next server a place a bug can cross partners, so it needs a deliberate
  answer, not a default.
- Whether any page caching or ISR is used at all, and if so how it is keyed per partner
  domain and restaurant, and what invalidates it when the menu changes.
- Whether the guest app and the API share the ALB or get separate listeners/target
  groups — an [infrastructure](../infrastructure.md) question.
- Whether shared UI lives in `code/shared/`, which is types-only today
  ([ADR-0009](ADR-0009-monorepo-nx.md)), or somewhere new.
