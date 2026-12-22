# Architecture Overview (High-Level Design)

**Status:** draft v0.3 · **Owner:** architect · **Last updated:** 2026-12-22

This is the system-level High-Level Design (HLD) for the AI-native restaurant
platform. It maps the components, how they talk, where partner data lives, and how
the AI interface and realtime updates plug in. Detailed design lives in the sibling docs
([data-model](data-model.md), [api-contracts](api-contracts.md),
[ai-architecture](ai-architecture.md), [infrastructure](infrastructure.md)) and
per-story `1-plan.md` files.

Traces to: [PRD](../product/PRD.md). Hard-to-reverse choices are recorded as ADRs
and referenced inline; they remain **proposed** until the developer accepts them.

---

## 1. Design goals & constraints

Driven by the [PRD](../product/PRD.md):

- **AI-native interface** — voice and text (any language) are the primary UI on
  both guest and admin sides; the AI maps intent to existing API operations.
- **Multi-tenant SaaS, sold through Partners** — the unit of isolation is the
  [Partner](../product/glossary.md), a reseller that brings restaurants onto the
  platform. A [Restaurant](../product/glossary.md) is a second scope level inside it. No
  request may cross a partner boundary, and no request may cross a restaurant boundary
  inside a partner ([ADR-0010](adr/ADR-0010-partner-as-tenant.md)).
- **Web app only** — no native mobile ([ADR-0001](adr/ADR-0001-web-app-only.md)).
- **White-label by domain** — each partner operates on its own domain; each restaurant
  is a subdomain of it, and the address resolves the partner and restaurant before the
  request is authenticated ([ADR-0012](adr/ADR-0012-domains-and-context-resolution.md),
  [ADR-0016](adr/ADR-0016-restaurant-subdomains.md)).
- **Swappable AI provider** — the AI backend (AWS Agents / Bedrock or other) must
  sit behind an abstraction so it can be replaced ([ADR-0004](adr/ADR-0004-ai-pipeline-serverless.md)).
- **Live where it matters** — kitchen displays and order status update in near-realtime
  ([ADR-0031](adr/ADR-0031-realtime-postgres-notify-and-sse.md), carried by a push
  service per [ADR-0037](adr/ADR-0037-realtime-through-a-websocket-push-service.md),
  proposed).
- **Launch market: Armenia** — payments via a local provider, Stripe as possible
  secondary. Launch scale is modest; favor operational simplicity over premature
  distribution. **Until the first partners sign, the lowest running cost wins** — $0 a
  month now, $10–20 later, AI tokens aside — and each part is upgraded when it is needed
  ([ADR-0035](adr/ADR-0035-lowest-cost-hosting-on-lambda.md),
  [ADR-0036](adr/ADR-0036-database-on-neon-free-plan.md), proposed).

---

## 2. Component map

The system has three ways clients interact with the backend, plus one realtime path.
NestJS is the **single DB writer and the single partner/RBAC trust boundary** — every
write, whether typed in the UI or spoken to the AI, is executed by NestJS.

Every request arrives on a partner's domain, a restaurant's subdomain of it, or a
restaurant's own domain. Every call to the API names that address in the
`X-Request-Host` header, which resolves the partner and the restaurant before
authentication; the authenticated account is then checked against that context. A
`GET` with no header — a page the browser goes to, like the SSO endpoint — is resolved
from its own `Host`; every other method needs the header. The
API is reached only through CloudFront — browser apps call `/api` on their own domain —
or, with a signed call, from the Next servers; its Lambda address refuses every call AWS
cannot verify as signed
([ADR-0012](adr/ADR-0012-domains-and-context-resolution.md),
[ADR-0016](adr/ADR-0016-restaurant-subdomains.md),
[ADR-0035](adr/ADR-0035-lowest-cost-hosting-on-lambda.md), proposed).

```
CLIENTS  ── partners (Next.js SSR) · customers (Next.js SSR) · admin (React SPA)
            the two Next apps render on Lambda; admin is static on S3.
            CloudFront is the one entry point in front of all of them.
            Addressed by host:
              <partner-domain>/<sign-up path>       restaurant sign-up   [partners]
              <slug>.<partner-domain>/              guest menu           [customers]
              <slug>.<partner-domain>/admin         staff dashboard      [admin]
              <restaurant-domain>/ and /admin       once a restaurant adds its own
              /api on any of these hosts            the NestJS API, via CloudFront

   ┌─ REST + JSON ────────────────►  NestJS API (CloudFront → Lambda)  reads + UI writes
   ├─ voice / text (direct) ───────►  AI Lambda                         speech → intent
   └─ WebSocket (with a pass) ─────►  push service                      receive change events


WRITE / EXECUTE PATH  — everything funnels through NestJS               [ADR-0002/0035/0036]
   NestJS API (Lambda)        ──reads/writes──►  Postgres on Neon (partner_id + restaurant_id)
   AI Lambda (client-invoked) ──calls NestJS API──►  NestJS  ──writes──►  Postgres
        │                                                                   [ADR-0004]
        └─ the AI Lambda never touches the DB; it executes through the API,
           so partner + RBAC are enforced by NestJS for AI writes too.


REALTIME NOTIFY PATH  — "notify-then-fetch"                    [ADR-0031, ADR-0037 proposed]
   NestJS, right after a write commits ──event──► push service (API Gateway WebSocket
        │                                          or AppSync Events — with the orders design)
        └─ to a channel the API picked: a restaurant's staff, or one guest;
           partner AND restaurant match
   push service ──WebSocket──► browser gets only { resource, id, action } ──► fetches through the API
```

### Deployable components (monorepo `code/` + AWS)

| Component          | Stack                                     | Runtime                     | Role                                                                                                                                                                  |
| ------------------ | ----------------------------------------- | --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `code/partners/`   | Next.js (SSR)                             | Lambda behind CloudFront    | The partner's landing page at `/`, with restaurant sign-up and staff sign-in (SSO) in a dialog on it, on the partner's domain ([ADR-0014](adr/ADR-0014-partners-signup-app.md), [ADR-0019](adr/ADR-0019-partner-sso-sign-in.md), [ADR-0030](adr/ADR-0030-partner-landing-variants.md)) |
| `code/customers/`  | Next.js (SSR)                             | Lambda behind CloudFront    | Guest menu, opened via NFC/QR at `<slug>.<partner-domain>`; renders server-side, fetching from the API ([ADR-0013](adr/ADR-0013-nextjs-guest-menu-ssr.md))            |
| `code/admin/`      | React SPA                                 | S3 + CloudFront (static)    | Staff dashboard (Owner/Admin/Cook/Accountant), at `<slug>.<partner-domain>/admin`                                                                                     |
| `code/backend/`    | NestJS REST API                           | Lambda behind CloudFront    | **Sole DB writer**; auth, partner scoping, RBAC, business logic                                                                                                       |
| AI Lambda          | AWS Agents/Bedrock or minimal Node.js     | AWS Lambda (client-invoked) | Speech→intent; executes by calling the NestJS API ([ai-architecture](ai-architecture.md))                                                                             |
| Primary DB         | Postgres 18                               | Neon, free plan             | Shared DB; partner-owned tables carry `partner_id`, restaurant-owned tables carry both keys                                                                           |

A **partner app** is the intended fourth surface, and is **deferred** — only one partner
(MenuLabs) exists and it is seeded by hand, so nothing is built for it yet
([ADR-0010](adr/ADR-0010-partner-as-tenant.md)).

Hosting and database are as proposed in
[ADR-0035](adr/ADR-0035-lowest-cost-hosting-on-lambda.md) and
[ADR-0036](adr/ADR-0036-database-on-neon-free-plan.md); the servers run through the AWS
Lambda Web Adapter. Infrastructure is provisioned with Terraform in
[`/infra/`](../../infra/) (owned by the `devops` agent). How these components are hosted, provisioned, and shipped —
and what is still undecided — is in [infrastructure](infrastructure.md).

---

## 3. Key architectural decisions

| Concern                    | Decision                                                                                                                                                                                                                                                                                                                                   | ADR                                                                   |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------- |
| Client delivery            | Web app only, guest via NFC/QR                                                                                                                                                                                                                                                                                                             | [ADR-0001](adr/ADR-0001-web-app-only.md) (accepted)                   |
| Backend framework          | NestJS (Node.js / TypeScript), replacing the initial Laravel choice                                                                                                                                                                                                                                                                        | [ADR-0006](adr/ADR-0006-backend-framework-nestjs.md) (accepted)       |
| ORM                        | Prisma; partner filter via a Client Extension; Prisma Migrate                                                                                                                                                                                                                                                                              | [ADR-0007](adr/ADR-0007-orm-prisma.md) (accepted)                     |
| Partner isolation backstop | Postgres Row-Level Security on partner-owned tables (defense-in-depth)                                                                                                                                                                                                                                                                     | [ADR-0008](adr/ADR-0008-postgres-rls-tenant-backstop.md) (accepted)   |
| Multi-tenancy              | Single shared database, `partner_id` on every partner-owned table, enforced by a global ORM scope                                                                                                                                                                                                                                          | [ADR-0002](adr/ADR-0002-multi-tenancy-shared-db.md) (accepted)        |
| Where the scope root sits  | The **Partner** is the isolation root; Restaurant is a second scope level, and restaurant-owned tables carry both keys. Amends ADR-0002                                                                                                                                                                                                    | [ADR-0010](adr/ADR-0010-partner-as-tenant.md) (accepted)              |
| Accounts                   | A separate account table per kind of person; restaurant staff and guests built now, partner and platform staff deferred                                                                                                                                                                                                                    | [ADR-0011](adr/ADR-0011-separate-account-tables.md) (accepted)        |
| Sign-in                    | One `auth` service for every kind of account: one platform-wide identity per person, access and refresh tokens checked in the database, one-time codes between domains, the redirect address from one platform-wide setting, closed by default. Amends ADR-0011                                                                            | [ADR-0017](adr/ADR-0017-single-sign-on-identity.md) (accepted)        |
| Companies and staff roles  | A Company groups a partner's restaurants, not a level of isolation; one `role_assignments` table holds every staff role, at company level or for one restaurant. Amends ADR-0011                                                                                                                                                           | [ADR-0018](adr/ADR-0018-companies-and-role-assignments.md) (accepted) |
| SSO                        | Company-level staff sign in on the partner's domain into an SSO session with one sliding lifetime; an SSO endpoint sends them to a restaurant with a one-time code; restaurant tokens are children of the session; sign-out everywhere; every redirect built from template settings in one class. Amends ADR-0017                          | [ADR-0019](adr/ADR-0019-partner-sso-sign-in.md) (accepted)            |
| Addressing                 | Partner owns its domain; restaurants addressed under it; host + path resolve the context before auth                                                                                                                                                                                                                                       | [ADR-0012](adr/ADR-0012-domains-and-context-resolution.md) (accepted) |
| Restaurant addresses       | Each restaurant on `<slug>.<partner-domain>`; the API never reached directly (closed by signature, ADR-0035), `/api` on every host through CloudFront; the `X-Request-Host` header every caller sends resolves the context. Amends ADR-0012 and ADR-0014                                                                                                                | [ADR-0016](adr/ADR-0016-restaurant-subdomains.md) (accepted)          |
| Frontend framework         | Next.js with SSR for the guest menu; React SPA for the admin. Amends ADR-0003                                                                                                                                                                                                                                                              | [ADR-0013](adr/ADR-0013-nextjs-guest-menu-ssr.md) (accepted)          |
| Restaurant sign-up         | Its own Next.js app, `code/partners/`, on the partner domain; restaurants are on their own subdomains (ADR-0016)                                                                                                                                                                                                                           | [ADR-0014](adr/ADR-0014-partners-signup-app.md) (accepted)            |
| Backend compute            | NestJS monolith on ECS Fargate + ALB; admin app static on S3/CloudFront — to be replaced by ADR-0035                                                                                                                                                                                                                                       | [ADR-0003](adr/ADR-0003-backend-compute-ecs-fargate.md) (accepted)    |
| Hosting at lowest cost     | Until the first partners: API and both Next apps on Lambda through the AWS Lambda Web Adapter, admin static on S3, CloudFront the one entry point; no load balancer, private network, NAT or API Gateway; function URLs accept only signed calls (CloudFront, the Next servers), the SDK sends a body hash. Replaces ADR-0003; amends ADR-0013, ADR-0014, ADR-0016 | [ADR-0035](adr/ADR-0035-lowest-cost-hosting-on-lambda.md) (proposed) |
| Database provider          | Neon's free plan, Postgres 18, one shared database as ADR-0002; pooled connection; the app as `menulabs_app`; upgrade to Neon paid or RDS/Aurora when needed. Amends ADR-0002                                                                                                                                                             | [ADR-0036](adr/ADR-0036-database-on-neon-free-plan.md) (proposed)    |
| AI pipeline                | Serverless Lambda, called directly by the client, **executing writes through the NestJS API** (not the DB); swappable `AiProvider`                                                                                                                                                                                                         | [ADR-0004](adr/ADR-0004-ai-pipeline-serverless.md) (accepted)         |
| Realtime updates           | Triggers send `pg_notify` on commit; every API copy listens and sends to its streams over SSE (`EventSource`), no key; a staff channel per restaurant, a channel per guest; the browser gets only resource, id, action; triggers in migrations. Replaces ADR-0005 — how events are carried to be replaced by ADR-0037 | [ADR-0031](adr/ADR-0031-realtime-postgres-notify-and-sse.md) (accepted) |
| Realtime transport         | A managed WebSocket push service (API Gateway WebSocket or AppSync Events, chosen with orders); the API announces right after a write commits, no triggers; the browser connects with a short-lived pass from the API; channels, partner + restaurant match and notify-then-fetch kept from ADR-0031 | [ADR-0037](adr/ADR-0037-realtime-through-a-websocket-push-service.md) (proposed) |
| Tables (spots)             | People see "table", code says `spot`; `spots` restaurant-owned, a number and a short random code; the QR link names it in `?table=<code>` on any guest page                                                                                                                                                                                   | [ADR-0032](adr/ADR-0032-spots-and-the-table-code.md) (accepted)       |
| Guests                     | `guests` partner-owned, known by an `HttpOnly` cookie on the partner's domain (hash in the table); each guest an identity of audience `public`; every identity and every role has an audience (`public`, `staff`, later `client`, `partner`), and an identity holds only roles of its own audience; a valid `?table=` finds or makes the guest and sets their current table; no guest session. Amends ADR-0011, ADR-0017, ADR-0018 | [ADR-0033](adr/ADR-0033-guests-identity-kinds-and-role-groups.md) (accepted) |
| Monorepo                   | Nx workspace over `code/`; `shared/` holds types, the frontends' UI components (ADR-0020) and the API SDK (ADR-0021)                                                                                                                                                                                                                       | [ADR-0009](adr/ADR-0009-monorepo-nx.md) (accepted)                    |
| Frontend design system     | Tailwind CSS + shadcn/ui in all three frontends; components in `@menu-labs/shared/ui`; the theme is CSS variables, branding sets their values and picks predefined section variants; Noto Sans via Fontsource. Amends ADR-0009                                                                                                             | [ADR-0020](adr/ADR-0020-frontend-design-system.md) (accepted)         |
| Frontend API SDK           | One client for every frontend at `@menu-labs/shared/api`, with every request and response type; the API's DTOs implement the same types; the backend imports only types from it. Amends ADR-0009, ADR-0020                                                                                                                                 | [ADR-0021](adr/ADR-0021-frontend-api-sdk.md) (accepted)               |
| Permissions                | Permissions through `role_permissions`, one per role for now; every closed route has a policy in one config, run by a gate from the guard and from services; action names taken from Nest; the frontends get the allowed actions. Amends ADR-0018                                                                                          | [ADR-0022](adr/ADR-0022-permissions-gates-and-policies.md) (accepted) |
| Menu editing               | The menu is edited on the guest's page in `customers`: the server renders the guest's page, an edit mode in the browser for those allowed; every edit one API operation, saved at once, kept in a menu history; a chosen variant per kind of component. Amends ADR-0013                                                                    | [ADR-0023](adr/ADR-0023-menu-editing-on-the-guest-page.md) (accepted) |
| Staff action history       | Every staff action at a restaurant — each `POST`, `PUT` and `DELETE` of a staff route, entering it, signing out, signing it up — kept in one restaurant-owned table, `staff_actions` (was `menu_history`): who, which action, when, the rows before and after; written by the service in the change's unit of work. Amends ADR-0023 | [ADR-0034](adr/ADR-0034-staff-action-history.md) (accepted) |
| Images                     | One `images` module, the provider a driver behind an interface — Cloudflare Images only for now; direct upload from the browser; sizes are named presets cut on the fly                                                                                                                                                                    | [ADR-0024](adr/ADR-0024-image-service.md) (accepted)                  |
| Storage                    | One `storage` module with disks named in configuration, as Laravel's `Storage`: a manager builds the disk asked for, every disk keeps one contract, the drivers (`cloudflareImages`, `fake`) are the only code that knows a provider; a foundation module, as `database`; outside services called through axios. Amends ADR-0024, ADR-0027 | [ADR-0029](adr/ADR-0029-storage-disks.md) (accepted)                  |
| Secrets                    | `.env` out of git, `.env.example` committed; AWS Secrets Manager on AWS (how the Lambdas read it: open, ADR-0035)                                                                                                                                                                                                                                               | [ADR-0025](adr/ADR-0025-secrets-out-of-git.md) (accepted)             |
| Pages and addresses        | One `pages` module knows every page and builds every address, from one base address per app in its settings; paths in code; the frontends get addresses from `GET /api/pages/links`. Amends ADR-0019                                                                                                                                       | [ADR-0026](adr/ADR-0026-pages-module.md) (accepted)                   |
| Module boundaries          | Plain modules own their tables and import only `database`; management modules (`auth`, `menu-management`, `storage-management`, `spot-management`) put an area together, own its routes, and never import each other. `domain` merges into `pages`. Amends ADR-0022, ADR-0026                                                                                 | [ADR-0027](adr/ADR-0027-management-and-plain-modules.md) (accepted)   |
| API paths                  | Every endpoint under its audience's prefix — `/api/public`, `/api/staff`, later `/api/client`, `/api/partner`; sign-in, page links and allowed actions stay `/api/<resource>`; one controller per resource and audience; the SDK grouped the same way                                                                                      | [ADR-0028](adr/ADR-0028-api-paths-by-audience.md) (accepted)          |
| Partner landing page       | A variant in `code/partners/src/landings/<variant>/`, `menulabs` the only one and not stored per partner yet; its own fonts (Fontsource) and palette, setting the theme's variables on its root; each variant builds the sign-up/sign-in dialog and opens it on `/#signup`, `/#signin`; `pages/links` gains the partner's name, read by `pages` without owning `partners`. Amends ADR-0014, ADR-0019, ADR-0020, ADR-0026 | [ADR-0030](adr/ADR-0030-partner-landing-variants.md) (accepted)       |
| Workspace tooling          | Node 24, Yarn 4 via Corepack, exact Nx version; Jest (backend) and Vitest (frontends); ESLint + Prettier; App Router for the Next apps; Vite for admin                                                                                                                                                                                     | [ADR-0015](adr/ADR-0015-workspace-tooling.md) (accepted)              |

---

## 4. Multi-tenancy (isolation model)

See [ADR-0002](adr/ADR-0002-multi-tenancy-shared-db.md), as amended by
[ADR-0010](adr/ADR-0010-partner-as-tenant.md).

**The Partner is the isolation root.** All restaurants under one partner share that
partner's `partner_id`, so there are **two** boundaries to hold, not one:

| Table kind                                                           | Carries                                            | Both layers enforce                                                                                                                                   |
| -------------------------------------------------------------------- | -------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Partner-owned (the partner's own data — its settings)                | `partner_id`                                       | `partner_id`                                                                                                                                          |
| Restaurant-owned (everything a restaurant owns — menu, orders)       | `partner_id` + `restaurant_id`                     | both keys                                                                                                                                             |
| The restaurant table itself — self-scoping, the only one of its kind | `partner_id` + its own `id`                        | partner, narrowed to the one row when a restaurant is in context                                                                                      |
| Role assignments — staff roles, the only one of its kind             | `partner_id` + a `restaurant_id` that may be empty | partner, narrowed to rows with no restaurant or this one when a restaurant is in context ([ADR-0018](adr/ADR-0018-companies-and-role-assignments.md)) |

A **Company** groups restaurants inside a partner and is **not** a boundary: no table is
scoped by it, and "the restaurants of my company" is the application's check
([ADR-0018](adr/ADR-0018-companies-and-role-assignments.md)).

Every new table must be consciously classified as one or the other. A table classified
wrongly is a silent hole.

- One shared relational database. Every partner-owned table carries a `partner_id`.
- **Two layers, defense-in-depth:**
  - _Primary (app):_ a **Prisma Client Extension** ([ADR-0007](adr/ADR-0007-orm-prisma.md))
    automatically injects the request's `partner_id` into every operation on partner-owned
    models, and **both** `partner_id` and `restaurant_id` on restaurant-owned models —
    isolation is the default, not opt-in per query.
  - _Backstop (DB):_ **Postgres Row-Level Security** on partner-owned tables
    ([ADR-0008](adr/ADR-0008-postgres-rls-tenant-backstop.md)) makes cross-partner rows
    physically unreadable/unwritable even if the app layer is bypassed — covering raw
    queries (`$queryRaw`) and any future forgotten filter. Policies on restaurant-owned
    tables test the restaurant too. The request sets `SET LOCAL app.current_partner_id`
    and `SET LOCAL app.current_restaurant_id` per transaction so it is pooler-safe. A
    request with no restaurant context reads zero rows from restaurant-owned tables —
    fail-closed.
- **All writes go through NestJS** (UI-driven and AI-driven alike, since the AI Lambda
  executes through the API — §5.2). So partner + RBAC enforcement is applied in exactly
  **one place** in the application, and there is no second application-level trust
  boundary to keep in sync. The database backstop above sits _below_ that boundary — it
  does not duplicate the check, it catches the case where the application never made it.
- **Context is resolved from the address first, then checked against the account**
  ([ADR-0012](adr/ADR-0012-domains-and-context-resolution.md),
  [ADR-0016](adr/ADR-0016-restaurant-subdomains.md)): the address the caller names in
  the `X-Request-Host` header — a restaurant's subdomain or its own domain — resolves the
  partner and the restaurant, and the authenticated principal must agree with both. The
  header is a claim, not a credential: anything not public is protected by that account
  check. A guest
  arriving by NFC/QR has no account, so the address is the only thing placing them. The
  domain lookup that does this is the one table read outside the partner scope on a normal
  request path — narrow, read-only, and unauthenticated.
- **Realtime is scoped by both keys too:** a browser gets the pass to its channel from an
  ordinary API request, resolved to its partner and restaurant from its address and
  checked by the guard; the API picks the channel itself, and sends a notification only
  to channels whose `partner_id` **and** `restaurant_id` match the row's, so a client can
  only ever be notified about its own restaurant — a guest only about their own rows. RLS
  does not apply to notifications ([ADR-0008](adr/ADR-0008-postgres-rls-tenant-backstop.md)),
  so this match is the API's own responsibility
  ([ADR-0031](adr/ADR-0031-realtime-postgres-notify-and-sse.md),
  [ADR-0037](adr/ADR-0037-realtime-through-a-websocket-push-service.md), proposed).
  Notifications are thin, and the follow-up data fetch still goes through NestJS — so the
  socket is never a data-read path.
- Cross-partner access is impossible through normal application paths; only explicit,
  audited platform-admin operations may bypass the scope.

This is the single most safety-critical property of the system and is called out in
[CLAUDE.md](../../CLAUDE.md) and every spec's data section.

---

## 5. Request flows

### 5.1 Standard API request (staff or guest, UI-driven)

1. React app calls the NestJS API over HTTPS with a bearer token.
2. CloudFront passes `/api` on the app's own domain to the API's Lambda, signing the call
   ([ADR-0035](adr/ADR-0035-lowest-cost-hosting-on-lambda.md), proposed); NestJS resolves the partner and restaurant from the `X-Request-Host` header,
   then authenticates and checks the account against that context
   ([ADR-0012](adr/ADR-0012-domains-and-context-resolution.md),
   [ADR-0016](adr/ADR-0016-restaurant-subdomains.md)).
3. Global scope (`partner_id`, and `restaurant_id` on restaurant-owned models) + RBAC gate
   the operation.
4. Domain service reads/writes the shared DB (always partner-scoped) and returns JSON.

### 5.2 AI (voice/text) request — client calls Lambda directly, Lambda executes via the API

1. Guest/staff speaks or types; the client sends audio/text **directly to the AI Lambda**
   (API Gateway / Function URL), attaching its auth context.
2. The Lambda performs speech→text and intent extraction.
3. To act on the intent, the Lambda **calls the NestJS REST API** — the same endpoints
   the UI uses. It never writes to the DB itself.
4. NestJS resolves the partner and restaurant, authenticates, enforces RBAC + the global
   scope, and performs the operation (identical to §5.1).
5. Result (data and/or a spoken/text reply) flows back to the client.

> NestJS is the sole authority that executes and authorizes actions; the AI proposes and
> triggers intent, but every write is validated and scoped by NestJS. Detailed pipeline
> design: [ai-architecture](ai-architecture.md).

### 5.3 AI branding generation (admin)

1. Staff describe a palette/direction via the admin app.
2. The AI Lambda produces branding as **data, never code**
   ([ADR-0020](adr/ADR-0020-frontend-design-system.md)): values for the theme's CSS
   variables (colors, font, radius, image selections) and, for each section of the guest
   menu, the choice of one of its **predefined variants**. It never creates or changes a
   component or its HTML (per PRD non-goal).
3. The NestJS API checks every value's form — a colour, a number, a name from the list —
   and persists it for the restaurant (images through the `images` module,
   [ADR-0024](adr/ADR-0024-image-service.md)). `customers` writes the values
   into a `<style>` on `:root` at render time and renders the chosen variants.

### 5.4 Realtime update (notify-then-fetch)

[ADR-0031](adr/ADR-0031-realtime-postgres-notify-and-sse.md), carried as
[ADR-0037](adr/ADR-0037-realtime-through-a-websocket-push-service.md) (proposed) says. The
push service, the pass and the message shape are chosen with the orders design.

1. The browser asks the API for a short-lived pass. The address gives the partner and
   the restaurant, the cookies give who is calling; the pass names the restaurant's staff
   channel or the guest's own channel.
2. The browser opens a WebSocket to the push service with that pass.
3. A row changes in a tracked table through the API. Right after the write commits, the
   API sends `{ resource, id, action }` to the matching channel; the push service delivers
   it to every connection on it. A change made by hand in the database is not announced.
4. The client **calls the NestJS API** to fetch the current state (re-validated by scope
   and permissions), then updates the UI. After any reconnect it fetches again: missed
   messages are not replayed.

> The stream carries no data and no secret; reads always go through the API's ordinary
> routes.

---

## 6. Cross-cutting concerns

- **AuthN/AuthZ** — one sign-in service, the `auth` module
  ([ADR-0017](adr/ADR-0017-single-sign-on-identity.md)): a platform-wide identity per
  person, access and refresh tokens in cookies, checked in the database and refreshed by
  the guard on the same request; then, per request, the identity's account in the context resolved from
  `X-Request-Host` decides access (401 with no valid token, 403 with no account here).
  Every endpoint is closed unless it is on the application's public list, which the
  `auth` module's guard reads ([ADR-0027](adr/ADR-0027-management-and-plain-modules.md)).
  **SSO** ([ADR-0019](adr/ADR-0019-partner-sso-sign-in.md)): company-level staff
  sign in on the partner's domain into one SSO session with a sliding lifetime; an SSO
  endpoint there sends them to a restaurant with a one-time code, and a restaurant's
  tokens belong to that session. Signing out ends every session of the person. Every
  redirect is built from template settings and addresses the API resolved itself, never
  from the request. At a restaurant, access comes from a role assignment in its company
  — for the whole company or for that restaurant
  ([ADR-0018](adr/ADR-0018-companies-and-role-assignments.md)). Role-based
  access (Owner/Admin/Cook/Accountant/Guest); the per-role permission matrix is a PRD open
  question → resolve via `/spec`/ADR before build.
- **AI provider abstraction** — all AI calls go through `AiProvider`; no provider SDK leaks
  into domain code ([ADR-0004](adr/ADR-0004-ai-pipeline-serverless.md)).
- **Payments** — behind a payment-gateway abstraction; Armenian local provider first,
  Stripe as a possible secondary. Provider selection is a PRD open question.
- **Files and images** — every file through a disk of the `storage` module, chosen by
  configuration; images on the disk `IMAGES_DISK` names — Cloudflare Images — each image a
  row of the `images` module keyed by **partner and restaurant**: branding belongs to a
  restaurant, not to the partner ([ADR-0010](adr/ADR-0010-partner-as-tenant.md),
  [ADR-0024](adr/ADR-0024-image-service.md), [ADR-0029](adr/ADR-0029-storage-disks.md)).
  `storage` knows no tenant. Other files will be new disks of the same `storage`.
- **Observability & billing metering** — subscription + AI add-on metering points captured
  at the AI Lambda boundary and reconciled in NestJS. Metering model is a PRD open question.

---

## 7. Open questions (do not silently resolve)

Carried from the [PRD](../product/PRD.md) §6 and this HLD — each needs a spec or ADR
before it drives code:

- Specific Armenian payment provider(s) at launch.
- **Who pays whom** now that partners resell: restaurants pay the partner and the partner
  pays a platform fee, or the platform bills restaurants and pays the partner a
  commission ([ADR-0010](adr/ADR-0010-partner-as-tenant.md)). The PRD's per-restaurant
  subscription no longer matches either.
- **Domain ownership proof and certificate issuance** per partner and per restaurant
  domain, and automating each partner's wildcard DNS record and certificate — before the
  first deploy ([ADR-0012](adr/ADR-0012-domains-and-context-resolution.md),
  [ADR-0016](adr/ADR-0016-restaurant-subdomains.md)).
- What a restaurant's subdomain does once the restaurant adds its own domain.
- The reserved-name list for restaurant slugs, which are subdomain labels of the
  partner's domain ([ADR-0016](adr/ADR-0016-restaurant-subdomains.md)).
- **When the partner app and platform-staff accounts arrive.** Until then, creating a
  partner, setting its domain, and any cross-partner fix is manual database work with no
  audit trail in the product.
- Per-role permissions matrix (Owner/Admin/Cook/Accountant).
- AI metering model (admin add-on) and guest AI limits per subscription tier.
- Subscription tiers and their contents.
- Partner onboarding/provisioning flow.
- AI provider choice inside the Lambda (AWS Agents/Bedrock low-code vs minimal Node.js) —
  the **topology** is fixed by ADR-0004; the **provider implementation** is deferred.
- How the AI Lambda's calls to NestJS check a caller, now that tokens are checked in the
  database rather than offline
  ([ADR-0017](adr/ADR-0017-single-sign-on-identity.md)).
- The restaurant list on the partner's domain, for company staff with several
  restaurants; until it exists the SSO endpoint picks the oldest
  ([ADR-0019](adr/ADR-0019-partner-sso-sign-in.md)).
- How restaurant-only staff sign in on the restaurant's address
  ([ADR-0019](adr/ADR-0019-partner-sso-sign-in.md)).
- What each role may do — `role_permissions`
  ([ADR-0018](adr/ADR-0018-companies-and-role-assignments.md)).
- Email sending — needed for password reset and email confirmation, which wait for it
  ([ADR-0017](adr/ADR-0017-single-sign-on-identity.md)).
- Which writes announce a realtime event — decided with each feature, the orders' with
  the Orders spec; and the push service, the pass and the channel names
  ([ADR-0037](adr/ADR-0037-realtime-through-a-websocket-push-service.md)).
- A limit on making guests per IP, removing guests with no orders, guests of restaurants
  on their own domains, and a record of visits
  ([ADR-0033](adr/ADR-0033-guests-identity-kinds-and-role-groups.md)) — not now.

---

## 8. What this HLD does not cover

- Low-level design (classes, signatures, DB columns) — done per story in `/plan`.
- Detailed entity model — [data-model](data-model.md).
- Endpoint contracts — [api-contracts](api-contracts.md).
- AI pipeline internals — [ai-architecture](ai-architecture.md).
- How the components are hosted, provisioned, and shipped — [infrastructure](infrastructure.md).
- The Terraform itself — `/infra/`, written by the `devops` agent against the patterns
  in [`devops.md`](../../.claude/agents/devops.md).
