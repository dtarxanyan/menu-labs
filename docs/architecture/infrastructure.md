# Infrastructure & Delivery

**Status:** draft v0.4 · **Owner:** devops · **Last updated:** 2026-12-29

How the components in the [HLD](overview.md) are hosted, provisioned, and shipped.
This document does not make decisions — it records what the HLD and the ADRs already
settled, and lists what is still open. Anything not settled here must be decided with
`/architecture` and recorded as an ADR before it is built.

Traces to: [overview](overview.md) · [ADR-0035](adr/ADR-0035-lowest-cost-hosting-on-lambda.md)
· [ADR-0036](adr/ADR-0036-database-on-neon-free-plan.md)
· [ADR-0037](adr/ADR-0037-realtime-through-a-websocket-push-service.md)
· [ADR-0004](adr/ADR-0004-ai-pipeline-serverless.md)

> **Since 2026-12-22** ([ADR-0035](adr/ADR-0035-lowest-cost-hosting-on-lambda.md),
> [ADR-0036](adr/ADR-0036-database-on-neon-free-plan.md),
> [ADR-0037](adr/ADR-0037-realtime-through-a-websocket-push-service.md)): until the first
> partners sign, the lowest running cost wins. Fargate, RDS and the SSE streams are no
> longer the plan; they are the upgrade paths those ADRs name.

---

## 1. What is already decided

Every row below comes from the HLD, an ADR or a pattern in the
[devops agent](../../.claude/agents/devops.md). None of it may be changed here — change
the source instead.

| Concern | Decision | Source |
| --- | --- | --- |
| Cloud | AWS, Region eu-north-1 (fixed by the AWS project). The database is outside AWS, on Neon | [PRD](../product/PRD.md), [CLAUDE.md](../../CLAUDE.md), [ADR-0036](adr/ADR-0036-database-on-neon-free-plan.md) |
| Provisioning | Terraform, in `/infra/` at the repo root | [CLAUDE.md](../../CLAUDE.md), [overview §2](overview.md) |
| Environments | `dev` only for now, in `infra/envs/dev/`; its domain, certificate, CloudFront distribution and database are built, with no application behind them yet (ML-0036, ML-0037, ML-0038) | [devops agent](../../.claude/agents/devops.md), Environment Separation |
| Terraform state | One S3 bucket per environment, locked with Terraform's own lock file; `dev`'s is built (ML-0036) | [devops agent](../../.claude/agents/devops.md), State & Locking |
| Domain — `dev` | Partner domain `menulabs.codart.am`, restaurants at `<slug>.menulabs.codart.am`. One AWS certificate and one CloudFront distribution serve them all; DNS is on Cloudflare, its records added by hand. Built; shows CloudFront's own error page until the first app (ML-0037) | [devops agent](../../.claude/agents/devops.md), Domains & Certificates |
| Terraform's access | One role per environment that Terraform works as; `dev`'s is built (ML-0037) | [devops agent](../../.claude/agents/devops.md), IAM |
| CI/CD | GitHub Actions, deploying to AWS | [CLAUDE.md](../../CLAUDE.md) |
| Build orchestration | Nx workspace over `code/`; the pipeline builds through it | [ADR-0009](adr/ADR-0009-monorepo-nx.md) |
| Cost posture | Until the first partners: $0 a month now, $10–20 later, AI tokens aside; each part upgraded when needed, along the paths the ADRs name | [ADR-0035](adr/ADR-0035-lowest-cost-hosting-on-lambda.md) |
| Entry point | CloudFront, in front of every app and the API; no load balancer, no API Gateway for ordinary calls | [ADR-0035](adr/ADR-0035-lowest-cost-hosting-on-lambda.md) |
| Backend hosting | NestJS on AWS Lambda through the AWS Lambda Web Adapter, behind CloudFront | [ADR-0035](adr/ADR-0035-lowest-cost-hosting-on-lambda.md) |
| Frontend hosting — admin | React SPA static on S3, behind CloudFront | [ADR-0035](adr/ADR-0035-lowest-cost-hosting-on-lambda.md) |
| Frontend hosting — guest menu | Next.js SSR on Lambda through the Lambda Web Adapter (the `standalone` build); `_next/static` from S3 | [ADR-0013](adr/ADR-0013-nextjs-guest-menu-ssr.md), [ADR-0035](adr/ADR-0035-lowest-cost-hosting-on-lambda.md) |
| Frontend hosting — restaurant sign-up | Same as the guest menu | [ADR-0014](adr/ADR-0014-partners-signup-app.md), [ADR-0035](adr/ADR-0035-lowest-cost-hosting-on-lambda.md) |
| Network | None of our own: no VPC, no NAT gateway. The Lambdas reach the database and outside services over the internet, with TLS | [ADR-0035](adr/ADR-0035-lowest-cost-hosting-on-lambda.md) |
| Closing the API | Every function URL accepts only signed calls (IAM auth). CloudFront signs what it passes on (origin access control); the Next servers sign their own calls to the API. Requests with a body carry its SHA-256 in `x-amz-content-sha256`, computed by the API SDK | [ADR-0035](adr/ADR-0035-lowest-cost-hosting-on-lambda.md), [ADR-0016](adr/ADR-0016-restaurant-subdomains.md) |
| Addressing | Each partner on its own domain; restaurants at `<slug>.<partner-domain>`, optionally their own domain; `/api` on every host through CloudFront. The `X-Request-Host` header every caller sends resolves the request's context before auth | [ADR-0012](adr/ADR-0012-domains-and-context-resolution.md), [ADR-0016](adr/ADR-0016-restaurant-subdomains.md) |
| AI runtime | AWS Lambda, invoked directly by the client (API Gateway or Function URL) | [ADR-0004](adr/ADR-0004-ai-pipeline-serverless.md) |
| Realtime | A managed WebSocket push service — API Gateway WebSocket or AppSync Events, chosen with the orders design. The API announces right after a write commits; the browser connects with a short-lived pass from the API. Not built | [ADR-0037](adr/ADR-0037-realtime-through-a-websocket-push-service.md), [ADR-0031](adr/ADR-0031-realtime-postgres-notify-and-sse.md) |
| Database | One shared Postgres **18** database — the same major as local Compose ([local-development](../../.claude/local-development.md)) — on Neon's free plan; partner-owned tables keyed by `partner_id`, restaurant-owned tables by `partner_id` + `restaurant_id`; the application on Neon's pooled connection. `dev`'s is built, in Frankfurt, with its migrations and seed (ML-0038) | [ADR-0002](adr/ADR-0002-multi-tenancy-shared-db.md), [ADR-0008](adr/ADR-0008-postgres-rls-tenant-backstop.md), [ADR-0010](adr/ADR-0010-partner-as-tenant.md), [ADR-0036](adr/ADR-0036-database-on-neon-free-plan.md) |
| Images | Cloudflare Images, behind the `images` module's driver; uploaded straight from the browser; one row per image in a restaurant-owned table; sizes cut on the fly from named presets. S3 or another service only kept possible | [ADR-0024](adr/ADR-0024-image-service.md) |
| Secrets | AWS Secrets Manager, one secret per app and environment; nothing secret in git — `.env` ignored, `.env.example` committed. `dev`'s secret for the API is built (ML-0038). How the Lambdas read them is open (§3) | [ADR-0025](adr/ADR-0025-secrets-out-of-git.md) |

## 2. What infrastructure has to provide

Read straight off the HLD and the ADRs — these are constraints on any infrastructure
design, not new choices.

- **NestJS is the only DB writer.** Only the API's Lambda holds the database's
  credentials. The AI Lambda and the two Next servers call the API; none of them gets
  database access or credentials to it
  ([ADR-0013](adr/ADR-0013-nextjs-guest-menu-ssr.md)). The database is on the internet
  ([ADR-0036](adr/ADR-0036-database-on-neon-free-plan.md)), so its credentials are the
  only thing keeping others out of it.
- **The API is never reached directly.** Its function URL refuses every unsigned call;
  only CloudFront and the two Next servers may sign one
  ([ADR-0035](adr/ADR-0035-lowest-cost-hosting-on-lambda.md)). CloudFront must pass the
  browser's original `Host` on to the API: the SSO endpoint, which the browser reaches as
  a whole page, reads its address from it
  ([ADR-0019](adr/ADR-0019-partner-sso-sign-in.md)).
- **Every Lambda copy opens its own database connection.** The application uses Neon's
  pooled connection, which carries them. Migrations need a direct one.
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
- **The realtime message is not a data path.** It carries only resource, id and action;
  the client always fetches through NestJS
  ([ADR-0037](adr/ADR-0037-realtime-through-a-websocket-push-service.md)).
- **No secrets in the repository or in Terraform's state** ([devops agent](../../.claude/agents/devops.md),
  [ADR-0025](adr/ADR-0025-secrets-out-of-git.md)).
- **Partner isolation also applies at the infrastructure layer** — IAM policies must not
  offer a path around the application's scoping.

## 3. Open questions (do not silently resolve)

Nothing below has been decided. Each one needs `/architecture` and, where it is
hard to reverse, an ADR — before any Terraform is written against it.

**Environments**

- ~~Which environments exist now~~ — only `dev`, decided 2026-12-25 (ML-0036). Whether
  production is a separate AWS project is still open. One AWS project means one Region,
  eu-north-1.
- ~~Which Neon region~~ — Frankfurt, `aws-eu-central-1` (2026-12-30, ML-0038); Neon does not
  offer Stockholm. Still open: whether the Armenian launch market places any data-residency
  constraint on it.

**Terraform mechanics**

- ~~Where remote state lives and how it is locked; module structure and naming; how
  environments are separated~~ — decided 2026-12-25 (ML-0036), recorded in the Patterns
  section of the [devops agent](../../.claude/agents/devops.md).
- ~~Whether Terraform touches Neon at all~~ — it does not (2026-12-30, ML-0038). The project
  is made by hand; Terraform creates only the empty secret, in `infra/secrets/`.

**Delivery**

- Each Lambda as a container image (in a registry, ECR) or a zip package, and how
  versions are tagged.
- The Lambdas' CPU architecture — x86_64 or ARM64 (Graviton). CI must build on the same
  one: the Next builds carry native binaries from the build machine
  ([devops agent](../../.claude/agents/devops.md), Container Images).
- Pipeline stages, and which branch deploys to which environment. The backend's
  integration tests need **Docker** on the runner — they start Postgres with
  Testcontainers ([nest-dev](../../.claude/agents/nest-dev.md), Testing).
- How a new version of a Lambda goes live, and how a bad deploy is rolled back.
- How database migrations run relative to a deploy ([Prisma Migrate](adr/ADR-0007-orm-prisma.md)) —
  and what happens when a migration fails halfway.

**Rendering services — guest menu and sign-up**
([ADR-0013](adr/ADR-0013-nextjs-guest-menu-ssr.md), [ADR-0014](adr/ADR-0014-partners-signup-app.md),
[ADR-0035](adr/ADR-0035-lowest-cost-hosting-on-lambda.md))

- Routing by host in CloudFront: the partner domain to the `partners` Lambda, each
  `*.<partner-domain>` to the `customers` Lambda, `/admin` to the static admin app, and
  `/api` on every host to the API's Lambda. Created when? By what, given domains are
  attached by hand?
- Memory and timeout for each Lambda, and the real cold-start time, measured.
- Whether any page caching is used, how it is keyed per partner domain and restaurant,
  and what invalidates it when a menu changes.
- How the end user's credential reaches NestJS through the Next server.

**Domains and certificates** — the largest addition
([ADR-0012](adr/ADR-0012-domains-and-context-resolution.md))

- ~~How a partner domain is attached, its ownership proven and its certificate issued and
  renewed~~ — by hand, decided 2026-12-29 (ML-0037): the
  [devops agent](../../.claude/agents/devops.md), Domains & Certificates; the steps in
  [local-development](../../.claude/local-development.md), Terraform.
- Automating that — before the second partner joins
  ([ADR-0016](adr/ADR-0016-restaurant-subdomains.md)).
- How a restaurant's own domain is attached: DNS records, ownership proof, certificate,
  and who does it — before the first restaurant asks for one
  ([ADR-0016](adr/ADR-0016-restaurant-subdomains.md)).
- How many domains a single CloudFront distribution can carry. It takes one certificate,
  so a second partner's domain needs an answer first.
- Whether the domain lookup is served by the API or resolved at the edge, and how it is
  cached and invalidated.
- What a restaurant's subdomain serves once the restaurant adds its own domain — keep
  serving, or redirect permanently. Printed QR codes point at the subdomain either way.

**Runtime**

- How the Lambdas read their secrets. ADR-0025 has ECS inject them at start; there is
  no ECS now ([ADR-0035](adr/ADR-0035-lowest-cost-hosting-on-lambda.md)). The API needs
  every setting `.claude/local-development.md` lists; on AWS
  the `pages` module's base addresses have https and no port —
  `PARTNER_SITE_ADDRESS_TEMPLATE` `https://{partnerAddress}`,
  `RESTAURANT_SITE_ADDRESS_TEMPLATE` `https://{restaurantAddress}`,
  `RESTAURANT_ADMIN_ADDRESS_TEMPLATE` `https://{restaurantAddress}/admin`,
  `API_ADDRESS_TEMPLATE` `https://{address}/api` (ML-0013), and `APP_ENV` is `dev`, `stage` or `prod` — never `local`, which turns
  cross-origin calls on (ML-0009). The `partners` app needs `API_ADDRESS_TEMPLATE`
  (`https://{pageHost}/api`) and `REQUEST_HOST_HEADER`. The `customers` app needs
  `INTERNAL_API_ADDRESS` — where its server calls the API while it renders a page
  (ML-0018), now the API's function URL, called signed
  ([ADR-0035](adr/ADR-0035-lowest-cost-hosting-on-lambda.md)), never handed to the
  browser — and `API_ADDRESS_TEMPLATE` (`https://{pageHost}/api`), where the browser
  reaches the API: a table's scan, "Table N" in the header (ML-0031) and edit mode
  (ML-0019), and `REQUEST_HOST_HEADER`. The admin, static on S3, reads
  the same two from `/admin/config.json` beside its files; the deploy writes that file
  for each environment, since one build serves them all (ML-0010). `/admin` with no
  trailing slash — where the API sends a person (SPEC-0001, FR19) — must reach the
  admin as `/admin/` does; locally a Vite plugin redirects it (ML-0010).
- How the Next servers sign their calls to the API — today they send plain requests to
  `INTERNAL_API_ADDRESS`.
- ~~How the API's database role is created on Neon~~ — by the developer, with SQL, through
  the script local Postgres uses (2026-12-30, ML-0038). Its name is fixed —
  **`menulabs_app`** — because the migrations grant to it by name; it is neither superuser
  nor `BYPASSRLS`. A role made in Neon's console would have `BYPASSRLS`. The steps:
  [local-development](../../.claude/local-development.md), An AWS environment's database.
- ~~Which role runs migrations and the seed on Neon~~ — the project's owner
  (2026-12-30, ML-0038). It is not a superuser but has `BYPASSRLS`, so the forced policies do
  not stop it. Another managed Postgres may not give its owner that: check before a move.
- Memory, timeout and concurrency limits for the Lambdas.
- The Lambda Web Adapter's readiness check calls the API without the `X-Request-Host`
  header, and every route answers such a call with 404 (ML-0004) — whether the adapter
  counts that as ready, or a health route is excluded from it.
- Caching the domain lookup. ADR-0012 asks for it; it is not built yet (ML-0004) — one
  partner, a lookup on a unique index. Needed, and its invalidation decided, before the
  first deploy.
- ~~Custom domains and TLS certificates for the apps and the API~~ — every app and the API
  share the one distribution and its certificate (ML-0037).

**Data**

- Backups on Neon's free plan: 6 hours of history and 1 manual snapshot. Enough for `dev`,
  whose test data the seed writes again (2026-12-30, ML-0038). Still open: the backup
  schedule, retention and a tried restore for an environment with real data.
- Whether any disaster-recovery target (RPO/RTO) is being committed to at launch.

**Observability**

- CloudFront's access logs and AWS WAF are off (ML-0037, 2026-12-29). Decide both before
  the first partner: where logs go and how long they are kept, since they hold visitors'
  IP addresses; and WAF, from about $5 a month, which
  [ADR-0035](adr/ADR-0035-lowest-cost-hosting-on-lambda.md) names for rate limits.
- Logging, metrics, tracing, and alerting — still an open question in the
  [HLD §6](overview.md), including where AI metering is captured.

## 4. What this document does not cover

- Why the compute choices were made — [ADR-0035](adr/ADR-0035-lowest-cost-hosting-on-lambda.md)
  (replacing [ADR-0003](adr/ADR-0003-backend-compute-ecs-fargate.md)),
  [ADR-0004](adr/ADR-0004-ai-pipeline-serverless.md), [ADR-0036](adr/ADR-0036-database-on-neon-free-plan.md),
  [ADR-0037](adr/ADR-0037-realtime-through-a-websocket-push-service.md).
- How to write the Terraform — the Patterns section of the
  [devops agent](../../.claude/agents/devops.md).
- The component map and request flows — [overview](overview.md).
