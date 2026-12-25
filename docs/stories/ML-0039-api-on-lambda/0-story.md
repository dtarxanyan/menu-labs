---
id: ML-0039
title: API on Lambda behind CloudFront, closed to direct calls
depends_on: [ML-0037, ML-0038]
linked_stories: [ML-0040]
created: 2026-12-25
---

# ML-0039: API on Lambda behind CloudFront, closed to direct calls

**Scope:** infra, plus code in the backend and the API SDK

## What to build
The NestJS API running in `dev` as [ADR-0035](../../architecture/adr/ADR-0035-lowest-cost-hosting-on-lambda.md)
decided:

- the backend on **AWS Lambda through the AWS Lambda Web Adapter**, unchanged as an app;
- its **function URL accepts only signed calls**; CloudFront signs what it passes on;
- `/api` on every host of `menulabs.codart.am` goes through CloudFront to it;
- it reads its secrets in `dev` and connects to Neon as `menulabs_app` (ML-0038);
- **code:** the API SDK (`@menu-labs/shared/api`) adds the body's SHA-256 in
  `x-amz-content-sha256` to every request with a body — AWS needs it to sign such a
  request through CloudFront.

## Acceptance criteria
- [ ] AC1 — GIVEN `dev` is deployed, WHEN a public API route is called at `https://demo.menulabs.codart.am/api/...`, THEN it answers as it does locally, with data from Neon
- [ ] AC2 — GIVEN the API's function URL, WHEN it is called directly without a valid signature, THEN AWS refuses it and the API's code never runs
- [ ] AC3 — GIVEN a request with a body, WHEN it goes through CloudFront with the body hash header, THEN the API receives it; WHEN the header is missing or does not match the body, THEN it is refused
- [ ] AC4 — GIVEN the API SDK, WHEN it sends a request with a body, THEN the request carries the body's SHA-256 in `x-amz-content-sha256`; a request without a body carries none
- [ ] AC5 — GIVEN the SDK change, WHEN the apps run locally, THEN they work as before
- [ ] AC6 — GIVEN a `GET` with no `X-Request-Host` header — the SSO endpoint, reached as a page — WHEN it arrives through CloudFront, THEN the API resolves the partner and restaurant from the host the browser opened ([ADR-0016](../../architecture/adr/ADR-0016-restaurant-subdomains.md), [ADR-0019](../../architecture/adr/ADR-0019-partner-sso-sign-in.md))
- [ ] AC7 — GIVEN a required setting is missing in `dev`, WHEN the API starts, THEN it stops and names the setting, as it does locally
- [ ] AC8 — GIVEN the API has been idle, WHEN the first request arrives, THEN it is answered, and the cold-start time is measured and written in `2-report.md`

## References
- Depends on: ML-0037 — domain and CloudFront; ML-0038 — database and its secret
- Related: ML-0040 — the frontends calling this API
- Architecture: [ADR-0035](../../architecture/adr/ADR-0035-lowest-cost-hosting-on-lambda.md) — Lambda, signed function URLs, the body hash
- Architecture: [ADR-0016](../../architecture/adr/ADR-0016-restaurant-subdomains.md), [ADR-0019](../../architecture/adr/ADR-0019-partner-sso-sign-in.md) — context from the address; SSO reads the host
- Architecture: [ADR-0021](../../architecture/adr/ADR-0021-frontend-api-sdk.md) — the API SDK
- Architecture: [ADR-0025](../../architecture/adr/ADR-0025-secrets-out-of-git.md) — secrets
- Architecture: [infrastructure.md](../../architecture/infrastructure.md) §2, §3 — constraints, Delivery, Runtime
- Patterns: [`devops.md`](../../../.claude/agents/devops.md) — Container Images, IAM (TBD), the Web Adapter in an image (TBD); [`nest-dev.md`](../../../.claude/agents/nest-dev.md); [`react-dev.md`](../../../.claude/agents/react-dev.md) — the SDK

## Notes

### Known catch — the browser's host may not reach the API
A Lambda function URL needs the `Host` of its own address to check the signature, so
CloudFront is normally set to **not** forward the browser's `Host` to it. The API reads
the browser's host for a `GET` with no `X-Request-Host` header — the SSO endpoint
(AC6). How the original host reaches the API (for example CloudFront copying it into
another header, and the API reading that one) is decided in planning, and may need a
change in how the API resolves the request's address. To verify before planning on it.

### Decisions this story needs, and that nobody has made yet
1. **Image or zip package**, and — if an image — where it is stored and how tagged.
2. **How the Web Adapter goes into the build** (`devops.md`, TBD).
3. **CPU architecture** — ARM64 or x86_64; the build must match it.
4. **How the Lambda reads its secrets** — ADR-0025 had ECS inject them; there is no ECS.
5. **Memory and timeout** of the API's Lambda.
6. **IAM** — the Lambda's role and what CloudFront may invoke (`devops.md`, IAM, TBD).
7. **The readiness check** — the Web Adapter calls the API without `X-Request-Host`,
   and every route answers that with 404 (ML-0004); whether the adapter counts 404 as
   ready, or a health route is needed.
8. **Prisma on Lambda** — its engine built for the Lambda's OS and CPU.

### Rules that already apply
- No VPC, no NAT, no load balancer, no API Gateway ([`devops.md`](../../../.claude/agents/devops.md), Networking).
- `APP_ENV` is `dev`, never `local` — `local` turns cross-origin calls on (ML-0009).
- The API's addresses on AWS use https and no port — the settings listed in
  [infrastructure.md](../../architecture/infrastructure.md) §3, Runtime.
- Claude writes the Terraform; the developer runs `apply`.
