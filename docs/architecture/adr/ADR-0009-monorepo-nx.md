# ADR-0009: Nx as the monorepo workspace

- **Status:** accepted
- **Date:** 2026-09-12
- **Deciders:** <owner>

> **Note after [ADR-0013](ADR-0013-nextjs-guest-menu-ssr.md).** The two frontend packages
> are no longer both plain React: `customers/` is a Next.js app producing a container
> image, `admin/` stays a static React SPA. Nx covers Next as it covers React; the
> decision below is unaffected, only the description of the packages.

## Context
The repository holds four packages under `code/`: the NestJS API (`backend/`), two React
apps (`customers/`, `admin/`), and a types-only library (`shared/`). They share
TypeScript types, are built and deployed on different targets
([ADR-0003](ADR-0003-backend-compute-ecs-fargate.md) — Fargate for the API, S3 and
CloudFront for the two apps), and will be built by the same GitHub Actions pipeline.

Without a workspace tool, each package carries its own build and test setup, `shared/`
has to be published or path-mapped by hand, and CI rebuilds everything on every commit
regardless of what changed. The choice of tool is hard to reverse: it shapes every
package's build configuration, the CI pipeline, and how a developer runs anything
locally. It is also cross-cutting — every story in every package inherits it.

No backend or frontend code exists yet, so the choice is still cheap to make and
expensive to revisit later.

## Decision
Use **Nx** as the monorepo workspace for everything under `code/`.

One workspace, one dependency graph. `shared/` is consumed by the other packages as a
workspace library rather than a published one. Build, test, and lint targets are defined
per package and run through Nx.

## Consequences

**Positive**
- `shared/` is imported directly by the apps; no publishing step, no manual path mapping.
- Nx knows the dependency graph, so CI can build and test only what a change actually
  affects — meaningful as four packages grow.
- One command shape across every package, which keeps the CI pipeline simple and makes
  the `devops` agent's job smaller.
- Nx understands both NestJS and React, so neither side is the awkward one.

**Negative**
- A tool to learn and keep current, on top of the framework tooling already in play.
- Nx imposes its own project configuration; packages are no longer plain standalone
  projects, and moving off it later means unpicking that from all four.
- Its cache and task graph are extra machinery to understand when a build misbehaves.

**Neutral**
- Does not change what is deployed or how ([ADR-0003](ADR-0003-backend-compute-ecs-fargate.md)
  still governs that). It changes how artifacts are produced, not where they run.
- The `shared/`-is-types-only rule is a separate convention, not enforced by Nx. It is
  recorded in [conventions](../../claude/conventions.md) and checked at review.

## Alternatives considered

**npm/pnpm workspaces alone** — the smallest option, and enough to share types. Rejected
because it stops there: no task graph, no affected-only builds, and every package ends
up with its own hand-maintained scripts. That cost lands on CI and on the developer, and
grows with each package.

**Turborepo** — comparable task running and caching, lighter than Nx and less opinionated.
A reasonable choice; rejected because Nx's framework awareness covers NestJS and React
generation and config directly, which matters more here than staying minimal.

**No monorepo — separate repositories** — rejected outright. Shared types across four
packages would need a published package and version bumps for every type change, which
is heavy friction for a small team at launch scale, and conflicts with the single-repo
layout the project already documents.
