# ADR-0009: Nx as the monorepo workspace, on Yarn 4 workspaces

- **Status:** accepted
- **Date:** 2026-09-12
- **Deciders:** <owner>

> **Note after [ADR-0013](ADR-0013-nextjs-guest-menu-ssr.md) and
> [ADR-0014](ADR-0014-partners-signup-app.md).** The package list below is out of date:
> `code/` now holds five — the NestJS API, two Next.js apps (`partners/`, `customers/`)
> producing container images, a static React SPA (`admin/`), and the types-only
> `shared/`. Nx covers Next as it covers React; the decision below is unaffected, only
> the description of the packages.

> **Amended by [ADR-0020](ADR-0020-frontend-design-system.md)** (accepted).
> `shared/` is no longer types-only: it holds types at `@menu-labs/shared`, for every
> app, and the frontends' UI components at `@menu-labs/shared/ui`, which the backend
> never imports. Where this ADR says "types-only", read that rule.
> [ADR-0021](ADR-0021-frontend-api-sdk.md) (proposed) adds the API SDK at
> `@menu-labs/shared/api`, from which the backend takes only types (`import type`).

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

Use **Nx** as the monorepo workspace for everything under `code/`, on top of **Yarn 4
(Berry) workspaces** with the `node-modules` linker.

One workspace, one dependency graph. `shared/` is consumed by the other packages as a
workspace library rather than a published one. Build, test, and lint targets are defined
per package and run through Nx.

The two tools split the job:

- **Yarn** is the package manager and the linker. It resolves dependencies, writes the
  single `yarn.lock`, and wires the packages under `code/` together as workspaces.
- **Nx** owns the task graph on top — build, test and lint targets, caching, and
  affected-only runs. It does not install anything.

Commands are `yarn`, never `npm` or `pnpm`. **Plug'n'Play is deliberately not used**: the
runtime stack expects a real `node_modules` — Prisma's generated client and platform
engines ([ADR-0007](ADR-0007-orm-prisma.md)), Next.js
([ADR-0013](ADR-0013-nextjs-guest-menu-ssr.md)), and copying installed dependencies
between stages of a multi-stage Docker build.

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
- **Two tools where some teams have one.** Yarn and Nx have to agree on where packages
  live, and a misconfigured workspace shows up as a confusing resolution error rather
  than a clear one.
- **Yarn 4 is not the Yarn most machines have.** The version has to be pinned in the repo
  and enabled through Corepack, or a developer silently runs Yarn 1 and produces a
  different lockfile.
- Choosing `node-modules` over PnP gives up PnP's strict dependency enforcement: a
  package can import something it never declared, and nothing stops it.
- Nx imposes its own project configuration; packages are no longer plain standalone
  projects, and moving off it later means unpicking that from all four.
- Its cache and task graph are extra machinery to understand when a build misbehaves.

**Neutral**

- Does not change what is deployed or how ([ADR-0003](ADR-0003-backend-compute-ecs-fargate.md)
  still governs that). It changes how artifacts are produced, not where they run.
- The `shared/`-is-types-only rule is a separate convention, not enforced by Nx. It is
  recorded in [CLAUDE.md](../../../CLAUDE.md) and checked at review.

## Alternatives considered

**Workspaces alone, without Nx** (any package manager) — the smallest option, and enough
to share types. Rejected because it stops there: no task graph, no affected-only builds,
and every package ends up with its own hand-maintained scripts. That cost lands on CI and
on the developer, and grows with each package.

**npm as the package manager** — the default, nothing extra to install. Not chosen;
slower installs and weaker workspace handling than Yarn 4.

**pnpm** — fast and strict about undeclared dependencies. Not chosen. Its symlinked store
also needs extra care when dependencies are copied between Docker build stages.

**Yarn 4 with Plug'n'Play** — the strictest option and no `node_modules` at all. Rejected
on the grounds above: Prisma, Next and multi-stage Docker builds all expect a real
`node_modules`, and the friction is paid on every one of them.

**Turborepo** — comparable task running and caching, lighter than Nx and less opinionated.
A reasonable choice; rejected because Nx's framework awareness covers NestJS and React
generation and config directly, which matters more here than staying minimal.

**No monorepo — separate repositories** — rejected outright. Shared types across four
packages would need a published package and version bumps for every type change, which
is heavy friction for a small team at launch scale, and conflicts with the single-repo
layout the project already documents.
