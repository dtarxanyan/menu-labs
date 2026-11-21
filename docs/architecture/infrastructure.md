# Infrastructure & Delivery

**Status:** draft v0.3 · **Owner:** devops · **Last updated:** 2026-10-25

How the components in the [HLD](overview.md) are hosted, provisioned, and shipped.
This document does not make decisions — it records what the HLD and the ADRs already
settled, and lists what is still open. Anything not settled here must be decided with
`/architecture` and recorded as an ADR before it is built.

Traces to: [overview](overview.md) · [ADR-0003](adr/ADR-0003-backend-compute-ecs-fargate.md)
· [ADR-0004](adr/ADR-0004-ai-pipeline-serverless.md) · [ADR-0005](adr/ADR-0005-realtime-cdc-websocket.md)

---

## 1. What is already decided

Every row below comes from the HLD or an ADR. None of it may be changed here — change
the ADR instead.

| Concern                               | Decision                                                                                                                                                                                                                                                                                | Source                                                                                                                                                       |
| ------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Cloud                                 | AWS                                                                                                                                                                                                                                                                                     | [PRD](../product/PRD.md), [CLAUDE.md](../../CLAUDE.md)                                                                                                       |
| Provisioning                          | Terraform, in `/infra/` at the repo root                                                                                                                                                                                                                                                | [CLAUDE.md](../../CLAUDE.md), [overview §2](overview.md)                                                                                                     |
| CI/CD                                 | GitHub Actions, deploying to AWS                                                                                                                                                                                                                                                        | [CLAUDE.md](../../CLAUDE.md)                                                                                                                                 |
| Build orchestration                   | Nx workspace over `code/`; the pipeline builds through it                                                                                                                                                                                                                               | [ADR-0009](adr/ADR-0009-monorepo-nx.md)                                                                                                                      |
| Backend hosting                       | NestJS monolith on ECS Fargate behind an ALB                                                                                                                                                                                                                                            | [ADR-0003](adr/ADR-0003-backend-compute-ecs-fargate.md)                                                                                                      |
| Frontend hosting — admin              | React SPA static on S3 + CloudFront                                                                                                                                                                                                                                                     | [ADR-0003](adr/ADR-0003-backend-compute-ecs-fargate.md)                                                                                                      |
| Frontend hosting — guest menu         | Next.js SSR, container on ECS Fargate behind the ALB                                                                                                                                                                                                                                    | [ADR-0013](adr/ADR-0013-nextjs-guest-menu-ssr.md)                                                                                                            |
| Frontend hosting — restaurant sign-up | Next.js SSR, container on ECS Fargate behind the ALB                                                                                                                                                                                                                                    | [ADR-0014](adr/ADR-0014-partners-signup-app.md)                                                                                                              |
| Addressing                            | Each partner on its own domain; restaurants at `<slug>.<partner-domain>`, optionally their own domain; the API only on the internal network, reached through a proxy at `/api` on every host. The `X-Request-Host` header every caller sends resolves the request's context before auth | [ADR-0012](adr/ADR-0012-domains-and-context-resolution.md), [ADR-0016](adr/ADR-0016-restaurant-subdomains.md) (accepted)                                     |
| AI runtime                            | AWS Lambda, invoked directly by the client (API Gateway or Function URL)                                                                                                                                                                                                                | [ADR-0004](adr/ADR-0004-ai-pipeline-serverless.md)                                                                                                           |
| Fanout runtime                        | AWS Lambda, triggered by database CDC                                                                                                                                                                                                                                                   | [ADR-0005](adr/ADR-0005-realtime-cdc-websocket.md)                                                                                                           |
| Realtime transport                    | API Gateway WebSocket + a DynamoDB connection registry                                                                                                                                                                                                                                  | [ADR-0005](adr/ADR-0005-realtime-cdc-websocket.md)                                                                                                           |
| Database                              | One shared managed relational database (RDS), Postgres **18** — the same major as local Compose ([local-development](../../.claude/local-development.md)); partner-owned tables keyed by `partner_id`, restaurant-owned tables by `partner_id` + `restaurant_id`                        | [ADR-0002](adr/ADR-0002-multi-tenancy-shared-db.md), [ADR-0008](adr/ADR-0008-postgres-rls-tenant-backstop.md), [ADR-0010](adr/ADR-0010-partner-as-tenant.md) |
| Images                                | Cloudflare Images, behind the `images` module's driver; uploaded straight from the browser; one row per image in a restaurant-owned table; sizes cut on the fly from named presets. S3 or another service only kept possible                                                            | [ADR-0024](adr/ADR-0024-image-service.md)                                                                                                                    |
| Secrets                               | AWS Secrets Manager, one secret per app and environment, injected by ECS as environment variables at start; nothing secret in git — `.env` ignored, `.env.example` committed                                                                                                            | [ADR-0025](adr/ADR-0025-secrets-out-of-git.md)                                                                                                               |
| Sizing posture                        | Launch scale is modest. Favor operational simplicity over premature distribution                                                                                                                                                                                                        | [overview §1](overview.md)                                                                                                                                   |

## 2. What infrastructure has to provide

Read straight off the HLD — these are constraints on any infrastructure design, not
new choices.

- **NestJS is the only DB writer.** Only the NestJS Fargate service may reach the
  database. The AI Lambda and the Next.js guest-menu service both call the API over
  HTTPS; neither gets database access, credentials, or a network path to RDS
  ([ADR-0013](adr/ADR-0013-nextjs-guest-menu-ssr.md)).
- **The fanout Lambda never calls NestJS.** It reads CDC and writes to the WebSocket.
  It needs no path to the API.
- **Isolation is enforced in the application and in the database**, on **two** keys
  ([ADR-0008](adr/ADR-0008-postgres-rls-tenant-backstop.md),
  [ADR-0010](adr/ADR-0010-partner-as-tenant.md)). The database role the application
  connects as must be one that Row-Level Security actually applies to — a superuser or
  `BYPASSRLS` role would silently void the backstop. Both `app.current_partner_id` and
  `app.current_restaurant_id` are set per transaction, so the pooler mode matters twice
  over.
- **The domain lookup is read before any partner is known**
  ([ADR-0012](adr/ADR-0012-domains-and-context-resolution.md)) — an unauthenticated,
  read-only path outside the partner scope on every request. Whether it is served by the
  API or resolved at the edge is undecided.
- **The WebSocket is not a data path.** It carries only thin change events; the client
  always fetches through NestJS.
- **No secrets in the repository** ([devops agent](../../.claude/agents/devops.md)).
- **Partner isolation also applies at the infrastructure layer** — IAM policies and
  network boundaries must not offer a path around the application's scoping.

## 3. Open questions (do not silently resolve)

Nothing below has been decided. Each one needs `/architecture` and, where it is
hard to reverse, an ADR — before any Terraform is written against it.

**Environments and regions**

- Which environments exist (dev / staging / prod), and is each a separate AWS account?
- Which AWS region, and does the Armenian launch market place any data-residency or
  latency constraint on that choice?

**Network**

- VPC and subnet layout; which components sit public and which private.
- How the Fargate service reaches the internet, and how RDS is kept off it.

**Terraform mechanics**

- Where remote state lives and how it is locked.
- Module structure and naming — see the Patterns section of the
  [devops agent](../../.claude/agents/devops.md), which is where the answer gets recorded.
- How environments are separated: workspaces, directories, or something else.

**Delivery**

- Which container registry holds the `backend`, `partners` and `customers` images, and
  how images are tagged.
- Fargate's CPU architecture — x86_64 or ARM64 (Graviton). CI must build the images on
  the same one: the Next images carry native binaries from the build machine
  ([devops agent](../../.claude/agents/devops.md), Container Images).
- Pipeline stages, and which branch deploys to which environment. The backend's
  integration tests need **Docker** on the runner — they start Postgres with
  Testcontainers ([nest-dev](../../.claude/agents/nest-dev.md), Testing).
- Deployment strategy for the Fargate service, and how a bad deploy is rolled back.
- How database migrations run relative to a deploy ([Prisma Migrate](adr/ADR-0007-orm-prisma.md)) —
  and what happens when a migration fails halfway.

**Rendering services — guest menu and sign-up**
([ADR-0013](adr/ADR-0013-nextjs-guest-menu-ssr.md), [ADR-0014](adr/ADR-0014-partners-signup-app.md))

- Routing by host: the partner domain to the `partners` service, each
  `*.<partner-domain>` to the `customers` service, and `/admin` to the static admin app;
  and the proxy that passes `/api` on every host to the API over the internal network —
  the load balancer, CloudFront in front of it, or both. The API itself is never
  reachable from the internet ([ADR-0016](adr/ADR-0016-restaurant-subdomains.md)). The
  proxy must pass the browser's original `Host` on to the API: the SSO endpoint, which
  the browser reaches as a whole page, reads its address from it
  ([ADR-0019](adr/ADR-0019-partner-sso-sign-in.md)).
  Created when? By what, given domains are attached by hand?
- Whether they share the ALB with the API or get their own listener and target groups.
- Task sizing and autoscaling for it, and what its floor costs when nobody is eating.
- Whether any page caching or ISR is used, how it is keyed per partner domain and
  restaurant, and what invalidates it when a menu changes.
- How the end user's credential reaches NestJS through it.

**Domains and certificates** — new, and the largest addition
([ADR-0012](adr/ADR-0012-domains-and-context-resolution.md))

- How a partner domain and a restaurant domain are attached: DNS records, ownership
  proof, and who does it (manual today — partners are seeded by hand). Each partner domain
  needs a wildcard record `*.<partner-domain>` and a wildcard certificate for its
  restaurants' subdomains; automating that is done before the first deploy
  ([ADR-0016](adr/ADR-0016-restaurant-subdomains.md)).
- How certificates are issued and renewed per custom domain, and what the limits are on
  how many a single distribution can carry.
- Whether the domain lookup is served by the API or resolved at the edge, and how it is
  cached and invalidated.
- What a restaurant's subdomain serves once the restaurant adds its own domain — keep
  serving, or redirect permanently. Printed QR codes point at the subdomain either way.

**Runtime**

- How the Lambdas read their secrets. The Fargate tasks get theirs from AWS Secrets
  Manager, injected at start ([ADR-0025](adr/ADR-0025-secrets-out-of-git.md)). The API needs every setting `.claude/local-development.md` lists; on AWS
  the `pages` module's base addresses have https and no port —
  `PARTNER_SITE_ADDRESS_TEMPLATE` `https://{partnerAddress}`,
  `RESTAURANT_SITE_ADDRESS_TEMPLATE` `https://{restaurantAddress}`,
  `RESTAURANT_ADMIN_ADDRESS_TEMPLATE` `https://{restaurantAddress}/admin`,
  `API_ADDRESS_TEMPLATE` `https://{address}/api` (ML-0013), and `APP_ENV` is `dev`, `stage` or `prod` — never `local`, which turns
  cross-origin calls on (ML-0009). The `partners` app needs `API_ADDRESS_TEMPLATE`
  (`https://{pageHost}/api`) and `REQUEST_HOST_HEADER`. The `customers` app needs
  `INTERNAL_API_ADDRESS` — the API's address on the internal network, which its server
  calls while it renders a page (ML-0018), never handed to the browser — and, for edit
  mode in the browser, `API_ADDRESS_TEMPLATE` (`https://{pageHost}/api`, ML-0019), and
  `REQUEST_HOST_HEADER`. The admin, static on S3, reads
  the same two from `/admin/config.json` beside its files; the deploy writes that file
  for each environment, since one build serves them all (ML-0010). `/admin` with no
  trailing slash — where the API sends a person (SPEC-0001, FR19) — must reach the
  admin as `/admin/` does; locally a Vite plugin redirects it (ML-0010).
- How the API's database role is created on RDS, with its password kept out of git. Its
  name is fixed — **`menulabs_app`** — because the migrations grant to it by name; it must
  be neither superuser nor `BYPASSRLS`
  ([local-development](../../.claude/local-development.md), Postgres).
- Which role runs migrations and the seed on RDS. Locally it is the owner, a superuser, so
  Row-Level Security does not stop it; on RDS a non-superuser owner is held by the forced
  policies, and the seed could not write `partners`. ADR-0008's separate, audited role is
  the likely answer.
- Autoscaling rules and task sizing for the API; concurrency limits for the Lambdas.
- The load balancer's health check. It calls the API without the `X-Request-Host` header,
  and every route answers such a call with 404 (ML-0004) — a health route must be
  excluded from that, or the check must send the header.
- Caching the domain lookup. ADR-0012 asks for it; it is not built yet (ML-0004) — one
  partner, a lookup on a unique index. Needed, and its invalidation decided, before the
  first deploy.
- Custom domains and TLS certificates for the apps, the API, and the WebSocket.

**Data**

- Backup schedule, retention, and what a restore actually looks like.
- Whether any disaster-recovery target (RPO/RTO) is being committed to at launch.

**Observability**

- Logging, metrics, tracing, and alerting — still an open question in the
  [HLD §6](overview.md), including where AI metering is captured.

**Carried from the HLD**

- CDC transport off RDS — AWS DMS, native logical decoding, or a trigger-invoked
  Lambda — and whether CDC earns its infrastructure at all
  ([ADR-0005](adr/ADR-0005-realtime-cdc-websocket.md)). This is the single largest
  open item on the infrastructure side.

## 4. What this document does not cover

- Why the compute choices were made — [ADR-0003](adr/ADR-0003-backend-compute-ecs-fargate.md),
  [ADR-0004](adr/ADR-0004-ai-pipeline-serverless.md), [ADR-0005](adr/ADR-0005-realtime-cdc-websocket.md).
- How to write the Terraform — the Patterns section of the
  [devops agent](../../.claude/agents/devops.md).
- The component map and request flows — [overview](overview.md).
