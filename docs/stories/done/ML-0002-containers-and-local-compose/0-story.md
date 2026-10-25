---
id: ML-0002
title: Container images and local Docker Compose
depends_on: [ML-0001]
linked_stories: []
created: 2026-09-12
---

# ML-0002: Container images and local Docker Compose

**Scope:** infra

## What to build
A container image for each service that runs on Fargate, and one Compose file that
brings the stack up on a developer's machine.

| Package | Image? | Why |
|---|---|---|
| `code/backend/` | yes | NestJS on ECS Fargate ([ADR-0003](../../../architecture/adr/ADR-0003-backend-compute-ecs-fargate.md)) |
| `code/partners/` | yes | Next.js SSR on Fargate ([ADR-0014](../../../architecture/adr/ADR-0014-partners-signup-app.md)) |
| `code/customers/` | yes | Next.js SSR on Fargate ([ADR-0013](../../../architecture/adr/ADR-0013-nextjs-guest-menu-ssr.md)) |
| `code/admin/` | no | Static on S3 + CloudFront — the deployable is a folder of files, not an image |
| `code/shared/` | no | A library, never deployed on its own |

Plus a local Postgres in Compose — **and only Postgres**; the apps run on the host
through Nx ([`local-development.md`](../../../../.claude/local-development.md)). It is the
database the platform runs on
([ADR-0002](../../../architecture/adr/ADR-0002-multi-tenancy-shared-db.md),
[ADR-0008](../../../architecture/adr/ADR-0008-postgres-rls-tenant-backstop.md)).

## Acceptance criteria
- [ ] AC1 — GIVEN the workspace builds, WHEN the `backend` image is built from a clean cache, THEN the build succeeds and the container starts and answers on its port
- [ ] AC2 — GIVEN the workspace builds, WHEN the `partners` image is built, THEN the build succeeds and the container serves its default page
- [ ] AC3 — GIVEN the workspace builds, WHEN the `customers` image is built, THEN the build succeeds and the container serves its default page
- [ ] AC4 — GIVEN a built image, WHEN its contents are inspected, THEN no build tooling, no source tree and no development-only dependencies are present in the final layer
- [ ] AC5 — GIVEN the repository, WHEN Compose is brought up, THEN Postgres starts, accepts a connection, and its data survives a restart of the stack
- [ ] AC6 — GIVEN Compose is up, WHEN it is brought down and up again, THEN it needs no manual step in between
- [ ] AC7 — GIVEN a code file (not a `package.json` or `yarn.lock`) is changed in a package that is not part of an image's own dependencies, WHEN that image is rebuilt, THEN the dependency-install layer is reused from cache rather than rebuilt

## References
- Depends on: ML-0001 — Nx workspace on Yarn 4 with the five packages
- Architecture: [ADR-0003](../../../architecture/adr/ADR-0003-backend-compute-ecs-fargate.md) — Fargate for the API, static hosting for the admin app
- Architecture: [ADR-0013](../../../architecture/adr/ADR-0013-nextjs-guest-menu-ssr.md), [ADR-0014](../../../architecture/adr/ADR-0014-partners-signup-app.md) — the two Next.js services
- Architecture: [infrastructure.md](../../../architecture/infrastructure.md) — what is decided and what is still open
- Patterns: [`devops.md`](../../../../.claude/agents/devops.md) — container images
- Local setup: [`local-development.md`](../../../../.claude/local-development.md)

## Notes

### Blocking: there is no container-image pattern in this project
_Resolved on 2026-10-25 — the pattern is the **Container Images** section of
[`devops.md`](../../../../.claude/agents/devops.md). Kept as history._

[`devops.md`](../../../../.claude/agents/devops.md) has no section on container images.
Under the project's own rule — no pattern, no infra code — the Dockerfiles cannot be
written until that section exists. Writing it is part of the plan, not something to
improvise while building.

Local development is **not** a devops concern and is not blocked by that: it is settled
in [`local-development.md`](../../../../.claude/local-development.md) — Compose runs Postgres
only, the apps run on the host through Nx, and local addressing uses `.localhost`
hostnames so host-based resolution is actually exercised.

### Decisions this story needs, and that nobody has made yet
_Settled in planning on 2026-10-25 — see the **Container Images** section of
[`devops.md`](../../../../.claude/agents/devops.md), the **Postgres** section of
[`local-development.md`](../../../../.claude/local-development.md), and `1-plan.md`. The list
below is kept as history._

1. **Build inside the image or outside it.** Multi-stage, building in a builder stage, or
   Nx builds on the runner and the Dockerfile copies `dist`. Discussed, not recorded.
   Reproducibility versus CI speed.
2. **Base image and Node version** — and whether the runtime stage is slim, Alpine, or
   distroless. Prisma ships platform-specific engines, so this is not cosmetic
   ([ADR-0007](../../../architecture/adr/ADR-0007-orm-prisma.md)).
   _The Node version is now settled: Node 24, pinned in `.nvmrc`
   ([ADR-0015](../../../architecture/adr/ADR-0015-workspace-tooling.md)). The base image and
   the runtime-stage choice are still open._
3. **Non-root user, health checks, and exposed ports** — each a pattern decision, none
   written down.
4. **Postgres version** for local, and whether it is pinned to what RDS will run.
5. **Yarn 4 inside a Docker build** — how the pinned release and the cache are handled so
   AC7 holds.

### AC7 narrowed to code changes (2026-10-25)
The backend's dependencies install from the workspace `yarn.lock`, because Nx's trimmed
lockfile is broken on Yarn 4. That install needs every package's `package.json`, so a
dependency change in any package re-runs it; a code change does not. The developer chose
to narrow AC7 to code changes. Details in `2-report.md`, Deviations.

### Explicitly out of scope
- The container registry, image tagging, and the CI/CD pipeline. Both are open questions
  in [infrastructure.md](../../../architecture/infrastructure.md), and neither is needed to
  build an image locally.
- Terraform and anything that runs on AWS.
- An image for `code/admin/`.
- Prisma, schema, migrations, and seeding — including the MenuLabs partner seed.
