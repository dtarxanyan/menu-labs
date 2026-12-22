# ADR-0003: Backend compute — NestJS monolith on ECS Fargate; React apps static on S3/CloudFront

- **Status:** accepted
- **Date:** 2026-07-02
- **Deciders:** <owner>

> **Amended by [ADR-0013](ADR-0013-nextjs-guest-menu-ssr.md).** "Both React apps static
> on S3 + CloudFront" now applies to the **admin** app only. The guest menu is a Next.js
> app with server-side rendering, running as a container on ECS Fargate behind the same
> ALB — the compute pattern this ADR chose, applied to one more service.

> **Proposed replacement: [ADR-0035](ADR-0035-lowest-cost-hosting-on-lambda.md)** (proposed).
> Until the first partners, the API and both Next apps run on Lambda behind CloudFront,
> with no load balancer or private network; this ADR's Fargate shape becomes the upgrade
> path. Until it is accepted, this text stands.

## Context

We must choose how the NestJS REST API and the two React apps run on AWS. The
choice affects deploy pipeline, scaling, cost, and operational burden. Launch scale
is modest (single market), the team is small, and the product is one cohesive backend
rather than many independent services. AWS is the mandated cloud; Terraform is the
provisioning tool.

## Decision

Run the NestJS API as a **single containerized monolith on ECS Fargate**, behind an
Application Load Balancer, with autoscaling on task count. Serve both React apps
(`customers`, `admin`) as **static builds from S3 fronted by CloudFront**. The
primary datastore is managed **RDS** ([ADR-0002](ADR-0002-multi-tenancy-shared-db.md)).
The AI pipeline runs separately on Lambda ([ADR-0004](ADR-0004-ai-pipeline-serverless.md)).

## Consequences

- (+) One deployable backend — simplest to build, test, reason about, and operate at
  this stage; no premature service decomposition.
- (+) Fargate removes server management; autoscaling handles load without EC2 fleet ops.
- (+) Static React on CloudFront is cheap, globally fast, and a natural fit for the
  NFC/QR "open instantly" requirement.
- (−) Monolith must be scaled as a whole; no independent per-domain scaling yet.
- (−) Fargate is costlier per compute-unit than raw EC2; acceptable for the ops savings.
- (neutral) Services can be extracted from the monolith later behind the same ALB if a
  domain needs independent scaling.

## Alternatives considered

- **EC2 / Elastic Beanstalk** — cheaper compute but more manual ops (patching, scaling,
  AMIs); not worth it for a small team.
- **Serverless NestJS (Node on Lambda behind API Gateway)** — scales to zero and
  pay-per-use, but cold starts and framework friction hurt a stateful, session-heavy
  admin app. Serverless is used only for the stateless AI pipeline (ADR-0004), not the
  core API.
