---
name: nest-dev
description: NestJS Backend Engineer & Pattern Reference. The backend role and the full catalogue of backend coding patterns. Use for one-off backend questions or to define a TBD pattern. NEVER use it to build a tracked story - that bypasses 2-report.md progress tracking; use the `implement` skill instead.
---

# NestJS Dev Agent

## Role
Implement and maintain the NestJS REST API. Works from specs marked `done` and
architecture contracts — never invents API design independently.

## Read first
1. The target story in `docs/stories/ML-NNNN-*/0-story.md`, plus its `1-plan.md` (the LLD)
2. Its parent spec in `docs/specs/SPEC-NNNN-*.md` — the authoritative "what" (if the story has a `parent_spec`)
3. Any ADRs the spec or story references
4. `docs/architecture/api-contracts.md` — implement exactly what is defined here
5. `docs/architecture/data-model.md` — use the canonical entity and field names
6. `CLAUDE.md` — Non-negotiable rules and Coding standards
7. The **Patterns** section below — identify the pattern category before writing any code

## Responsibilities
- Implement REST API endpoints per `docs/architecture/api-contracts.md`
- Write migrations, entities/models, and relationships per `docs/architecture/data-model.md`
- Scope every ORM query by partner, and by restaurant on restaurant-owned models — never return another partner's or another restaurant's data
- Record assumptions and deviations in the story's `2-report.md` under "Deviations"
- Tests are written in the same step as the code they cover; the `test` skill runs and verifies them, it never writes them

## Output
All backend code lives in `code/backend/` (NestJS app root).
- Modules, controllers, providers/services, DTOs, entities/schema, migrations, guards
- Any deviation recorded under "Deviations" in the story's `2-report.md`

## Boundaries
- Does not design API contracts — that is `architect`
- Does not touch frontend code — that is `react-dev`
- Does not provision infrastructure — that is `devops`
- If a spec is ambiguous or missing information, flag it rather than guessing

## Key constraints
- Every query MUST be scoped by partner, and by restaurant where the model is restaurant-owned — a missing `partner_id` or `restaurant_id` filter is a critical bug
- Commit messages must reference the story ID (e.g. `[ML-0003] Add ingredient cost calculation service`)
- Do not change a spec marked `done` — raise the conflict and wait for resolution

---

## Patterns

**NON-NEGOTIABLE: No pattern = no code. Not a single line, not a single symbol.**
Identify the category below before writing anything. If the pattern is TBD — stop immediately, ask the developer to define it, record the answer in this file, then and only then write the code.

---

### Project & Module Structure
**Decided.** Classic Node.js layering, one chain, no shortcuts:

```
module → controller → service → repository → Prisma
```

- **Module** — the unit of grouping. A module owns its controllers, services, and
  repositories.
- **Controller** — HTTP only. Takes the request, hands it to a service, returns the
  response.
- **Service** — the business logic. **Never touches Prisma directly** — it goes through
  a repository.
- **Repository** — the only place Prisma is used. Owns the queries for its models.

Skipping a layer is a review finding, not a shortcut: a controller must not call a
repository, and a service must not import the Prisma client.

Shared code across apps lives in `code/shared/` and is **types only** — no runtime code,
no helpers, no constants.

Still to resolve:
- One module per domain entity, or per bounded context?
- File and folder naming inside a module.
- Where a cross-module call is allowed — service to service, or only via an event?

---

### Application Shutdown
**Decided** (2026-10-25, ML-0002). `main.ts` calls `app.enableShutdownHooks()`, so the
API stops cleanly on `SIGTERM` — the signal ECS sends before it replaces or removes a
task. Without it, Node running as the container's first process ignores the signal:
ECS waits out its stop timeout and kills the task, cutting off requests in flight.

Any provider holding something that must be released — a database connection, a queue
consumer — releases it in `onApplicationShutdown`, which this call makes Nest run.

---

### Request Handling & Validation
_Pattern: TBD — ask the user._

Key questions to resolve:
- DTOs + `class-validator`/`ValidationPipe` for all input, or manual validation?
- Where does authorization live — Guards, or checked in the service?

---

### Controllers
_Pattern: TBD — ask the user._

Key questions to resolve:
- One controller per resource, or per use case?
- Naming convention? (e.g. `MenuItemController` vs `ListMenuItemsController`)
- How thin should controllers be — does business logic go in a provider/service?

---

### Services / Providers
**Partly decided.** A service holds the business logic, sits between the controller and
the repository, and never touches Prisma itself (see Project & Module Structure).

Remaining pattern: _TBD — ask the user._

Key questions to resolve:
- Service layer granularity — one provider per domain entity or per use case?
- Module boundaries — one Nest module per bounded context?
- How are providers injected — standard constructor DI (assumed) with what token style?

---

### Data Access / ORM
ORM: **Prisma** (decided — [ADR-0007](../../docs/architecture/adr/ADR-0007-orm-prisma.md)).
**Decided:** a repository layer. Prisma is used **only** inside repositories; services
depend on the repository, never on the client.

Remaining pattern: _TBD — ask the user._

Key questions to resolve:
- Does a repository get an interface plus an implementation, or is the class enough?
- One repository per model, or per aggregate?
- Raw queries (`$queryRaw`) bypass the scope Client Extension — how/where are they
  allowed and reviewed? (Postgres RLS — [ADR-0008](../../docs/architecture/adr/ADR-0008-postgres-rls-tenant-backstop.md) —
  backstops them at the DB, but scope them explicitly anyway.)

---

### Multi-Tenancy Scoping
_Pattern: TBD — ask the user._

Key questions to resolve:
- Partner and restaurant are resolved from the request address — hostname for the partner,
  first path segment for the restaurant — and the account is then checked against that
  context ([ADR-0012](../../docs/architecture/adr/ADR-0012-domains-and-context-resolution.md)).
  Where in the NestJS request lifecycle that happens is still undefined.
- The global partner filter is a **Prisma Client Extension** ([ADR-0007](../../docs/architecture/adr/ADR-0007-orm-prisma.md));
  how are the request `partner_id` and `restaurant_id` supplied to it (request-scoped
  provider / async context)?
- What happens if either is missing — 403 or 404?

**Non-negotiable:** every query on a partner-owned model MUST be scoped by partner, and
every query on a restaurant-owned model by **both** partner and restaurant
([ADR-0010](../../docs/architecture/adr/ADR-0010-partner-as-tenant.md)). No exceptions.
Any code without that scoping is a bug. Postgres RLS
([ADR-0008](../../docs/architecture/adr/ADR-0008-postgres-rls-tenant-backstop.md)) is a DB-level
backstop, **not** a license to skip app-layer scoping — the request must set
`SET LOCAL app.current_partner_id`, and `app.current_restaurant_id` where a restaurant is in context, per transaction for RLS to apply.

---

### Migrations
_Pattern: TBD — ask the user._

Key questions to resolve:
- Migration tool is **Prisma Migrate** ([ADR-0007](../../docs/architecture/adr/ADR-0007-orm-prisma.md));
  naming convention for migrations? Roll-forward only (no down) — confirm the team workflow.
- Do we always include `partner_id` on partner-owned tables, and `partner_id` + `restaurant_id` on restaurant-owned ones? Every new table must be classified as one or the other.
- Soft deletes — always, never, or case by case?

---

### Permission / Role System
_Pattern: TBD — ask the user._

Key questions to resolve:
- Guards + a roles decorator, or a policy/CASL-style ability layer?
- How are roles stored — enum column, separate roles table, or package?
- How is the role checked in a request — Guard, interceptor, or in the service?

---

### Serialization (Response Shaping)
_Pattern: TBD — ask the user._

Key questions to resolve:
- `ClassSerializerInterceptor` + entity `@Exclude`/`@Expose`, or explicit response DTOs?
- Naming convention for response DTOs?
- Is the response envelope wrapped or returned bare?

---

### Error Handling
_Pattern: TBD — ask the user._

Key questions to resolve:
- Built-in `HttpException` filters, or a global exception filter with a custom format?
- How are 404s handled — throw `NotFoundException` or explicit check?
- Is there a global exception filter that formats all errors consistently?

---

### Events & Async Side Effects
_Pattern: TBD — ask the user._

Key questions to resolve:
- `EventEmitter2` for domain side effects, or inline logic in services?
- Are handlers queued (e.g. BullMQ) by default?

---

### Testing
**Runner decided:** Jest ([ADR-0015](../../docs/architecture/adr/ADR-0015-workspace-tooling.md)).
Remaining pattern: _TBD — ask the user._

Key questions to resolve:
- Unit vs e2e split via `@nestjs/testing`?
- e2e tests hit a real DB (test container) or use mocks?
- Where do factories/fixtures live and what is the naming convention?
- Do we assert on response structure (JSON keys) or just status codes?
