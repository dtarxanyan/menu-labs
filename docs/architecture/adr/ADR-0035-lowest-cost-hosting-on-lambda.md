# ADR-0035: Lowest-cost hosting until the first partners — every server on AWS Lambda behind CloudFront

- **Status:** accepted
- **Date:** 2026-12-22
- **Deciders:** <owner>

Replaces [ADR-0003](ADR-0003-backend-compute-ecs-fargate.md). Amends
[ADR-0013](ADR-0013-nextjs-guest-menu-ssr.md) and
[ADR-0014](ADR-0014-partners-signup-app.md) on where the Next apps run, and
[ADR-0016](ADR-0016-restaurant-subdomains.md) on how the API is kept off the internet.

## Context

Nothing has been deployed yet. The plan on record puts the API and both Next apps on ECS
Fargate behind an Application Load Balancer, inside a private network, with RDS beside
them. That shape has a floor cost even when nobody uses it: the load balancer alone is
about $16–18 a month, a NAT gateway about $35, each Fargate service a few dollars more.

**There are no partners yet.** Until the first ones sign, the developer wants the cheapest
setup that runs what is already built, and to pay for a bigger one only when it is needed
(`/architecture`, 2026-12-22). The target: **$0 a month now; $10–20 a month later**, AI
token use not counted.

Checked on 2026-12-22:

- The AWS project is on the **paid plan with $0 credits**, so the free plan's 6-month RDS
  and Aurora offer does not apply. What stays free every month is the "always free"
  allowance: Lambda (1 million requests and 400,000 GB-seconds a month) and CloudFront.
- Prices in the project's Region, eu-north-1 (Stockholm), from the AWS price list:
  Lambda $0.20 per million requests plus $0.0000166667 per GB-second; API Gateway HTTP API
  $1.06 per million requests, REST API $3.50 per million, WebSocket $1.08 per million
  messages plus $0.27 per million connection-minutes.
- Both Next apps need a server for every page: they resolve the partner or restaurant from
  the address, read cookies (language, menu view), run `proxy.ts`, and call the API while
  rendering. A static export would mean rewriting both apps.
- The **AWS Lambda Web Adapter** (an AWS tool) runs an ordinary web server inside Lambda.
  It runs the build the Next apps already produce (`output: 'standalone'`) and the NestJS
  server, unchanged.
- The OpenNext adapter supports Next.js 16 only in part; `proxy.ts` support is
  experimental.

## Decision

**Every server runs on AWS Lambda; CloudFront is the only entry point.**

| Part | Runs on |
|---|---|
| `code/backend/` (NestJS API) | Lambda, through the Lambda Web Adapter |
| `code/customers/` (guest menu, Next.js SSR) | Lambda, through the Lambda Web Adapter; files that never change (`_next/static`) served from S3 |
| `code/partners/` (sign-up, Next.js SSR) | Same as `customers` |
| `code/admin/` (React SPA) | Static on S3 — unchanged |
| Entry point | CloudFront in front of all of them, calling the Lambdas directly through their function URLs |

- **No load balancer, no ECS, no private network, no NAT gateway.** The Lambdas run outside
  any VPC: the database is reached over the internet with TLS
  ([ADR-0036](ADR-0036-database-on-neon-free-plan.md)), and so are outside services such as
  Cloudflare Images ([ADR-0024](ADR-0024-image-service.md)).
- **No API Gateway for ordinary calls.** CloudFront reaches the Lambdas directly, which
  costs nothing extra. API Gateway WebSocket is the only API Gateway part in view, for
  realtime ([ADR-0037](ADR-0037-realtime-through-a-websocket-push-service.md)).
- **No code changes for hosting.** The apps keep server-side rendering (ADR-0013's reason
  stands); only where they run changes.
- **Nothing is kept warm.** The first visitor after a quiet spell waits for a cold start,
  estimated at 1–2 seconds and to be measured. Keeping Lambdas warm costs money; it is
  added only when the wait matters.

**The function URLs refuse every caller but our own — AWS checks a signature.** A
function URL is always on the internet; putting a Lambda in a private subnet does not
change that, and a truly private API (API Gateway with a private network endpoint) costs
money. Instead:

- Every function URL accepts only requests signed with AWS credentials (IAM auth). A
  call without a valid signature is refused by AWS before our code runs.
- **CloudFront signs what it passes on** (origin access control). It holds credentials
  no one else has, so a direct call from the internet is refused.
- **The Next apps' servers sign their own calls to the API** with their Lambda's AWS
  permissions, through AWS's signing library. This replaces the internal network
  ADR-0016 assumed.
- **A request with a body (POST, PUT, PATCH) carries the body's SHA-256 hash** in the
  `x-amz-content-sha256` header: AWS needs it to sign such a request, and CloudFront does
  not compute it. The API SDK ([ADR-0021](ADR-0021-frontend-api-sdk.md)) computes it for
  every such request from that request's own body, with the browser's Web Crypto. The
  hash is not a secret — the signature is what keeps others out; the hash only ties the
  signature to the body, so a changed body is refused. Hashing a typical body of 1–10 KB
  takes well under a millisecond; large files never pass through the API — images go
  straight to Cloudflare Images ([ADR-0024](ADR-0024-image-service.md)).

**Why:** with no partners, the only traffic is the developer's own. Lambda and CloudFront
cost nothing at that traffic and grow with use, while the Fargate shape pays its floor
from day one. Every upgrade below can be made later without touching application code.

**When to upgrade, and how:**

- **Rate limits per partner** — put API Gateway's REST API between CloudFront and the
  backend Lambda (about $3.50 per million requests), or AWS WAF in front of CloudFront,
  limiting by the `X-Request-Host` header. The Lambda Web Adapter accepts calls from
  either path, so NestJS does not change.
- **Cold starts hurt guests** — keep the `customers` Lambda warm (provisioned concurrency),
  or move that one service to Fargate.
- **Steady, heavy traffic** — once Lambda costs more than an always-on container, move
  the busiest service to ECS Fargate, the shape ADR-0003 described. The images are the
  same; only the hosting changes.

## Consequences

- (+) About $0 a month for hosting at today's traffic, inside Lambda's and CloudFront's
  always-free allowance.
- (+) No servers, load balancer or network to run; nothing to pay for while idle.
- (+) The apps are unchanged, and the upgrade paths need no code change either.
- (+) One way to deploy all three servers: an image with the Lambda Web Adapter.
- (−) Cold starts land on the first guest after a quiet spell.
- (−) **No internal network**, which [ADR-0016](ADR-0016-restaurant-subdomains.md)
  assumed. The function URLs are on the internet, closed by AWS's signature check instead;
  the API is still reached only through CloudFront or, signed, from the two Next servers.
- (−) The API SDK must add the body hash header to every request with a body; a request
  without it is refused at CloudFront's origin. Locally there is no CloudFront, so the
  header does nothing there.
- (+) Closing the URLs costs nothing: no private network, no private endpoint, and no
  secret to keep or rotate.
- (−) A Lambda answers one request per copy, and each copy holds its own database
  connection; the database's pooled connection carries them
  ([ADR-0036](ADR-0036-database-on-neon-free-plan.md)).
- (−) A Lambda request is limited to 15 minutes, so the API can no longer hold long-lived
  streams. Realtime changes with it
  ([ADR-0037](ADR-0037-realtime-through-a-websocket-push-service.md)).
- (neutral) Nx ([ADR-0009](ADR-0009-monorepo-nx.md)) builds the same apps; only what is
  packaged around them changes.

## Alternatives considered

- **Keep ADR-0003 (Fargate + load balancer + NAT + RDS)** — no cold starts, no request
  time limit, realtime as designed. Rejected for now: tens of dollars a month before the
  first partner. It stays the target for when traffic justifies it.
- **Static export of the Next apps to S3** — about $0, but both apps would be rewritten
  to load everything in the browser, losing the first-paint and indexing reasons of
  ADR-0013. Rejected.
- **OpenNext adapter on Lambda** — about $0, but its Next.js 16 support is partial and
  `proxy.ts` is experimental; a community project between Next and the runtime.
  Rejected in favour of the Lambda Web Adapter, which runs the standard Next server.
- **Cloudflare (Workers, Pages)** — free hosting for static files, but NestJS on Workers
  is unproven, Cloudflare has no Postgres of its own, and it would move the project off
  AWS and Terraform-on-AWS. The developer rejected it.
- **API Gateway HTTP or REST API in front of every call** — $1.06 or $3.50 per million
  requests for routing CloudFront already does. Kept as the upgrade path for rate limits.

- **Closing the function URLs with a secret header** CloudFront adds and the API checks —
  free and simplest, no change in the browser. Rejected: the URL stays open, our own code
  does the refusing, and anyone who learns the secret gets in; it must be rotated.
- **A private API** (Lambda in a private subnet, API Gateway with a private network
  endpoint) — truly off the internet, but about $7 or more a month per zone. Rejected.

## Open questions

- How the Lambdas read their secrets ([ADR-0025](ADR-0025-secrets-out-of-git.md) says
  ECS injects them; there is no ECS now).
- CPU architecture (ARM64 or x86_64), container image or zip package, memory and timeout
  per Lambda.
- ~~Where database migrations and the seed run from, and as which role~~ — for `dev`, from
  the developer's machine, as the Neon project's owner (2026-12-30, ML-0038):
  [local-development](../../../.claude/local-development.md), An AWS environment's database.
  Running them from the pipeline is decided in the CI/CD story (ML-0041).
- ~~Domains and certificates per partner domain on CloudFront~~ — settled for one partner on
  2026-12-29 (ML-0037): the [devops agent](../../../.claude/agents/devops.md), Domains &
  Certificates. How one distribution carries a second partner's domain is open in
  [infrastructure](../infrastructure.md) §3.
