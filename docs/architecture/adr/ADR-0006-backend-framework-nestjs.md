# ADR-0006: Backend framework — NestJS (replacing the initial Laravel choice)

- **Status:** accepted
- **Date:** 2026-07-02
- **Deciders:** <owner>

## Context

The project's initial tech stack named **Laravel (PHP)** for the REST API. No backend
code exists yet (`code/backend/` is empty), so the choice is still cheap to change. The
decision is being revisited before implementation. The framework choice is hard to
reverse once code, ORM, and conventions are committed, and it cross-cuts every backend
story, the conventions, the dev-agent patterns, and the architecture docs — so it is
recorded here.

## Decision

Use **NestJS (Node.js / TypeScript)** for the backend REST API, replacing Laravel. This
updates the tech stack in `CLAUDE.md` and the conventions file (since merged into `CLAUDE.md`), the architecture
docs, and the backend dev agent (`.claude/agents/nest-dev.md`, formerly
`laravel-dev.md`). All other architecture decisions are unaffected:

- Compute — still a containerized monolith on ECS Fargate + ALB
  ([ADR-0003](ADR-0003-backend-compute-ecs-fargate.md)); NestJS runs as a Node container.
- Multi-tenancy — still a single shared DB with `partner_id`, now enforced by a global
  query filter at the ORM layer ([ADR-0002](ADR-0002-multi-tenancy-shared-db.md)).
- AI pipeline executes through this API ([ADR-0004](ADR-0004-ai-pipeline-serverless.md));
  realtime CDC → WebSocket path unchanged ([ADR-0005](ADR-0005-realtime-cdc-websocket.md)).

## Consequences

- (+) One language across backend, the AI Lambda (Node option), and the React frontends —
  shared tooling, types, and hiring pool; TypeScript end to end.
- (+) NestJS's module/provider structure and first-class DI fit the layered, testable
  design the conventions assume.
- (−) The Laravel-specific pattern vocabulary (Eloquent, Form Requests, Policies, PHPUnit)
  is dropped; the equivalent NestJS patterns are still **TBD** and must be defined before
  code is written (per "no pattern = no code").
- (−) Introduces an ORM choice that Laravel would have settled via Eloquent (see below).
- (neutral) No migration cost — there is no backend code yet.

## Alternatives considered

- **Keep Laravel (PHP)** — mature, batteries-included (Eloquent, migrations, broadcasting),
  but a separate language from the Node-based AI Lambda and React frontends. Rejected in
  favor of a single TypeScript stack.
- **Bare Express / Fastify** — lighter, but lacks the opinionated module/DI structure and
  conventions that keep a multi-developer codebase consistent. Rejected.

## Open questions

- ~~ORM for NestJS~~ — resolved: **Prisma** ([ADR-0007](ADR-0007-orm-prisma.md)).
