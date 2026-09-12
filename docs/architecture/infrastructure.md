# Infrastructure & Delivery

**Status:** draft v0.1 · **Owner:** devops · **Last updated:** 2026-09-12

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

| Concern | Decision | Source |
|---------|----------|--------|
| Cloud | AWS | [PRD](../product/PRD.md), [conventions](../claude/conventions.md) |
| Provisioning | Terraform, in `/infra/` at the repo root | [conventions](../claude/conventions.md), [overview §2](overview.md) |
| CI/CD | GitHub Actions, deploying to AWS | [conventions](../claude/conventions.md) |
| Build orchestration | Nx workspace over `code/`; the pipeline builds through it | [ADR-0009](adr/ADR-0009-monorepo-nx.md) |
| Backend hosting | NestJS monolith on ECS Fargate behind an ALB | [ADR-0003](adr/ADR-0003-backend-compute-ecs-fargate.md) |
| Frontend hosting | Both React apps static on S3 + CloudFront | [ADR-0003](adr/ADR-0003-backend-compute-ecs-fargate.md) |
| AI runtime | AWS Lambda, invoked directly by the client (API Gateway or Function URL) | [ADR-0004](adr/ADR-0004-ai-pipeline-serverless.md) |
| Fanout runtime | AWS Lambda, triggered by database CDC | [ADR-0005](adr/ADR-0005-realtime-cdc-websocket.md) |
| Realtime transport | API Gateway WebSocket + a DynamoDB connection registry | [ADR-0005](adr/ADR-0005-realtime-cdc-websocket.md) |
| Database | One shared managed relational database (RDS), Postgres | [ADR-0002](adr/ADR-0002-multi-tenancy-shared-db.md), [ADR-0008](adr/ADR-0008-postgres-rls-tenant-backstop.md) |
| Object storage | S3 for branding images and tenant assets, keyed by tenant | [overview §6](overview.md) |
| Sizing posture | Launch scale is modest. Favor operational simplicity over premature distribution | [overview §1](overview.md) |

## 2. What infrastructure has to provide

Read straight off the HLD — these are constraints on any infrastructure design, not
new choices.

- **NestJS is the only DB writer.** Only the Fargate service may reach the database.
  The AI Lambda calls the API over HTTPS; it gets no database access, no credentials,
  and no network path to RDS.
- **The fanout Lambda never calls NestJS.** It reads CDC and writes to the WebSocket.
  It needs no path to the API.
- **Tenant isolation is enforced in the application and in the database**
  ([ADR-0008](adr/ADR-0008-postgres-rls-tenant-backstop.md)). The database role the
  application connects as must be one that Row-Level Security actually applies to — a
  superuser or `BYPASSRLS` role would silently void the backstop.
- **The WebSocket is not a data path.** It carries only thin change events; the client
  always fetches through NestJS.
- **No secrets in the repository** ([devops agent](../../.claude/agents/devops.md)).
- **Tenant isolation also applies at the infrastructure layer** — IAM policies and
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
- Which container registry holds the backend image, and how images are tagged.
- Pipeline stages, and which branch deploys to which environment.
- Deployment strategy for the Fargate service, and how a bad deploy is rolled back.
- How database migrations run relative to a deploy ([Prisma Migrate](adr/ADR-0007-orm-prisma.md)) —
  and what happens when a migration fails halfway.

**Runtime**
- Secrets and configuration store, and how the Fargate task and the Lambdas read from it.
- Autoscaling rules and task sizing for the API; concurrency limits for the Lambdas.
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
