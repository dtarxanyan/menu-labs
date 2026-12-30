---
id: ML-0041
title: CI/CD — GitHub Actions builds and deploys to dev
depends_on: [ML-0040]
linked_stories: []
created: 2026-12-25
---

# ML-0041: CI/CD — GitHub Actions builds and deploys to dev

**Scope:** infra

## What to build
A GitHub Actions pipeline that builds the workspace through Nx, runs its tests, and
deploys the four apps to `dev` — what ML-0039 and ML-0040 deployed by hand. It signs in
to AWS **without long-lived keys** stored in GitHub (agreed in the split, 2026-12-25).

## Acceptance criteria
- [ ] AC1 — GIVEN a push to `main`, WHEN the pipeline runs, THEN it builds the workspace through Nx and runs the tests
- [ ] AC2 — GIVEN the tests pass, WHEN the pipeline goes on, THEN the API, both Next apps and the admin are deployed to `dev`
- [ ] AC3 — GIVEN a test fails, WHEN the pipeline runs, THEN nothing is deployed
- [ ] AC4 — GIVEN the GitHub repository's settings and secrets, WHEN they are read, THEN they hold no long-lived AWS access key
- [ ] AC5 — GIVEN the Lambdas' CPU architecture (ML-0039), WHEN the pipeline builds them, THEN it builds on the same architecture
- [ ] AC6 — GIVEN the backend's integration tests, WHEN they run in the pipeline, THEN Docker is available for Testcontainers and they pass

## References
- Depends on: ML-0040 — frontends on AWS (the whole deploy done by hand first)
- Architecture: [ADR-0035](../../architecture/adr/ADR-0035-lowest-cost-hosting-on-lambda.md); [ADR-0009](../../architecture/adr/ADR-0009-monorepo-nx.md) — Nx
- Architecture: [infrastructure.md](../../architecture/infrastructure.md) §3 — Delivery
- Patterns: [`devops.md`](../../../.claude/agents/devops.md) — CI/CD Pipeline, Deployment & Rollback (both TBD), Testing Infrastructure
- Patterns: [`nest-dev.md`](../../../.claude/agents/nest-dev.md) — Testing (Testcontainers)

## Notes

### Decided already
- **The demo is skipped in production**, once that environment exists (developer,
  2026-12-30, planning ML-0038). On `dev` the seed creates it.

### Decisions this story needs, and that nobody has made yet
1. **CI/CD Pipeline** — stages, what blocks a deploy, which branch deploys to `dev`
   (`devops.md`, TBD).
2. **How the pipeline signs in to AWS** without stored keys.
3. **Whether the pipeline runs `terraform apply`**, or only `plan` for the developer to
   read and apply — today Claude never applies and the developer does.
4. **Deployment & Rollback** — how a new version of each Lambda goes live, and how a bad
   one is rolled back (`devops.md`, TBD).
5. **Migrations** — when they run relative to a deploy, from the pipeline, and what
   happens when one fails halfway.
6. **Testing Infrastructure** — which of the four checks the pipeline runs by itself. What
   counts as a passing change is decided (`devops.md`, Testing Infrastructure).
