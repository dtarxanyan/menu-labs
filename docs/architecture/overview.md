# Architecture Overview (High-Level Design)

**Status:** draft v0.1 · **Owner:** architect · **Last updated:** 2026-07-02

This is the system-level High-Level Design (HLD) for the AI-native restaurant
platform. It maps the components, how they talk, where tenant data lives, and how
the AI interface and realtime updates plug in. Detailed design lives in the sibling docs
([data-model](data-model.md), [api-contracts](api-contracts.md),
[ai-architecture](ai-architecture.md), [infrastructure](infrastructure.md)) and
per-story `1-plan.md` files.

Traces to: [PRD](../product/PRD.md). Hard-to-reverse choices are recorded as ADRs
and referenced inline; they remain **proposed** until the developer accepts them.

---

## 1. Design goals & constraints

Driven by the [PRD](../product/PRD.md):

- **AI-native interface** — voice and text (any language) are the primary UI on
  both guest and admin sides; the AI maps intent to existing API operations.
- **Multi-tenant SaaS** — every restaurant is an isolated [Tenant](../product/glossary.md); no
  request may cross tenant boundaries.
- **Web app only** — no native mobile ([ADR-0001](adr/ADR-0001-web-app-only.md)).
- **Swappable AI provider** — the AI backend (AWS Agents / Bedrock or other) must
  sit behind an abstraction so it can be replaced ([ADR-0004](adr/ADR-0004-ai-pipeline-serverless.md)).
- **Live where it matters** — kitchen displays and order status update in near-realtime
  ([ADR-0005](adr/ADR-0005-realtime-cdc-websocket.md)).
- **Launch market: Armenia** — payments via a local provider, Stripe as possible
  secondary. Launch scale is modest; favor operational simplicity over premature
  distribution.

---

## 2. Component map

The system has three ways clients interact with the backend, plus one realtime path.
NestJS is the **single DB writer and the single tenant/RBAC trust boundary** — every
write, whether typed in the UI or spoken to the AI, is executed by NestJS.

```
CLIENTS  ── customers (React, guest via NFC/QR) · admin (React, staff dashboard)
            served static from S3 + CloudFront

   ┌─ REST + JSON ────────────────►  NestJS API (via ALB)      reads + UI writes
   ├─ voice / text (direct) ───────►  AI Lambda                 speech → intent
   └─ subscribe (WSS) ─────────────►  API Gateway WebSocket     receive change events


WRITE / EXECUTE PATH  — everything funnels through NestJS               [ADR-0002/0003]
   NestJS API (ECS Fargate, ALB)  ──reads/writes──►  RDS (shared DB, tenant_id)
   AI Lambda (client-invoked)      ──calls NestJS API──►  NestJS  ──writes──►  RDS
        │                                                                   [ADR-0004]
        └─ the AI Lambda never touches the DB; it executes through the API,
           so tenant + RBAC are enforced by NestJS for AI writes too.


REALTIME NOTIFY PATH  — "notify-then-fetch", carries ONLY DB write events  [ADR-0005]
   RDS ──CDC──► Fanout Lambda ──► API Gateway WebSocket ──► subscribed clients
        (any write, regardless    │
         of origin)               └─ DynamoDB connection registry;
                                     each connection bound to a tenant at $connect
                                     (token authorizer, verified offline)
   client receives thin "table/row X changed" ──► calls NestJS API to fetch the data
   (no Lambda in this path calls NestJS; only the client fetches)
```

### Deployable components (monorepo `code/` + AWS)

| Component | Stack | Runtime | Role |
|-----------|-------|---------|------|
| `code/customers/` | React | S3 + CloudFront (static) | Guest menu, opened via NFC/QR |
| `code/admin/` | React | S3 + CloudFront (static) | Staff dashboard (Owner/Admin/Cook/Accountant) |
| `code/backend/` | NestJS REST API | ECS Fargate behind ALB | **Sole DB writer**; auth, tenant scoping, RBAC, business logic |
| AI Lambda | AWS Agents/Bedrock or minimal Node.js | AWS Lambda (client-invoked) | Speech→intent; executes by calling the NestJS API ([ai-architecture](ai-architecture.md)) |
| Fanout Lambda | Node.js | AWS Lambda (CDC-triggered) | Maps CDC events → tenant → live connections; pushes change notifications |
| Realtime transport | API Gateway WebSocket + DynamoDB registry | AWS managed | Holds client connections (tenant-scoped); delivers change events |
| Primary DB | Managed relational (RDS) | AWS RDS | Shared DB; every tenant-owned table carries `tenant_id` |

Infrastructure is provisioned with Terraform in [`/infra/`](../../infra/) (owned by
the `devops` agent). How these components are hosted, provisioned, and shipped —
and what is still undecided — is in [infrastructure](infrastructure.md).

---

## 3. Key architectural decisions

| Concern | Decision | ADR |
|---------|----------|-----|
| Client delivery | Web app only, guest via NFC/QR | [ADR-0001](adr/ADR-0001-web-app-only.md) (accepted) |
| Backend framework | NestJS (Node.js / TypeScript), replacing the initial Laravel choice | [ADR-0006](adr/ADR-0006-backend-framework-nestjs.md) (accepted) |
| ORM | Prisma; tenant filter via a Client Extension; Prisma Migrate | [ADR-0007](adr/ADR-0007-orm-prisma.md) (accepted) |
| Tenant isolation backstop | Postgres Row-Level Security on tenant-owned tables (defense-in-depth) | [ADR-0008](adr/ADR-0008-postgres-rls-tenant-backstop.md) (accepted) |
| Multi-tenancy | Single shared database, `tenant_id` on every tenant-owned table, enforced by a global ORM scope | [ADR-0002](adr/ADR-0002-multi-tenancy-shared-db.md) (accepted) |
| Backend compute | NestJS monolith on ECS Fargate + ALB; React apps static on S3/CloudFront | [ADR-0003](adr/ADR-0003-backend-compute-ecs-fargate.md) (accepted) |
| AI pipeline | Serverless Lambda, called directly by the client, **executing writes through the NestJS API** (not the DB); swappable `AiProvider` | [ADR-0004](adr/ADR-0004-ai-pipeline-serverless.md) (accepted) |
| Realtime updates | DB-level CDC → fanout Lambda → API Gateway WebSocket; thin notify-then-fetch | [ADR-0005](adr/ADR-0005-realtime-cdc-websocket.md) (proposed) |
| Monorepo | Nx workspace over `code/`; `shared/` is a types-only library | [ADR-0009](adr/ADR-0009-monorepo-nx.md) (accepted) |

---

## 4. Multi-tenancy (isolation model)

See [ADR-0002](adr/ADR-0002-multi-tenancy-shared-db.md).

- One shared relational database. Every tenant-owned table carries a `tenant_id`.
- **Two layers, defense-in-depth:**
  - *Primary (app):* a **Prisma Client Extension** ([ADR-0007](adr/ADR-0007-orm-prisma.md))
    automatically injects the request's `tenant_id` into every operation on tenant-owned
    models — isolation is the default, not opt-in per query.
  - *Backstop (DB):* **Postgres Row-Level Security** on tenant-owned tables
    ([ADR-0008](adr/ADR-0008-postgres-rls-tenant-backstop.md)) makes cross-tenant rows
    physically unreadable/unwritable even if the app layer is bypassed — covering raw
    queries (`$queryRaw`) and any future forgotten filter. The request sets
    `SET LOCAL app.current_tenant_id` per transaction so it is pooler-safe.
- **All writes go through NestJS** (UI-driven and AI-driven alike, since the AI Lambda
  executes through the API — §5.2). So tenant + RBAC enforcement is applied in exactly
  **one place** in the application, and there is no second application-level trust
  boundary to keep in sync. The database backstop above sits *below* that boundary — it
  does not duplicate the check, it catches the case where the application never made it.
- The `tenant_id` is resolved per request from the authenticated principal (staff
  session, or guest context derived from the scanned NFC/QR, which is bound to a tenant).
- **Realtime is tenant-scoped too:** each WebSocket connection is bound to a `tenant_id`
  at `$connect` (token authorizer), and the fanout Lambda matches change events to
  connections by `tenant_id`, so a client can only ever be notified about its own tenant.
  Notifications are thin, and the follow-up data fetch still goes through NestJS — so the
  socket is never a data-read path.
- Cross-tenant access is impossible through normal application paths; only explicit,
  audited platform-admin operations may bypass the scope.

This is the single most safety-critical property of the system and is called out in
[conventions](../claude/conventions.md) and every spec's data section.

---

## 5. Request flows

### 5.1 Standard API request (staff or guest, UI-driven)
1. React app calls the NestJS API over HTTPS with a bearer token.
2. ALB routes to a Fargate task; NestJS authenticates and resolves `tenant_id`.
3. Global tenant scope + RBAC gate the operation.
4. Domain service reads/writes the shared DB (always tenant-scoped) and returns JSON.

### 5.2 AI (voice/text) request — client calls Lambda directly, Lambda executes via the API
1. Guest/staff speaks or types; the client sends audio/text **directly to the AI Lambda**
   (API Gateway / Function URL), attaching its auth context.
2. The Lambda performs speech→text and intent extraction.
3. To act on the intent, the Lambda **calls the NestJS REST API** — the same endpoints
   the UI uses. It never writes to the DB itself.
4. NestJS authenticates, resolves `tenant_id`, enforces RBAC + the global tenant scope,
   and performs the operation (identical to §5.1).
5. Result (data and/or a spoken/text reply) flows back to the client.

> NestJS is the sole authority that executes and authorizes actions; the AI proposes and
> triggers intent, but every write is validated and scoped by NestJS. Detailed pipeline
> design: [ai-architecture](ai-architecture.md).

### 5.3 AI branding generation (admin)
1. Staff describe a palette/direction via the admin app.
2. The AI Lambda generates branding tokens (colors, fonts, image selections) —
   **not** structural HTML changes (per PRD non-goal).
3. The tokens are persisted through the NestJS API (S3 + tenant record) and applied to
   the shared guest-menu component structure at render time.

### 5.4 Realtime update (notify-then-fetch)
1. A row changes in the shared DB (from a UI write or an AI-driven write — both via NestJS).
2. **Database-level CDC** captures the change and triggers the **fanout Lambda**.
3. The fanout Lambda resolves the owning `tenant_id` + affected resource, looks up matching
   live connections in the DynamoDB registry, and posts a **thin event** ("table/row X
   changed") to those clients over the **API Gateway WebSocket**. The socket carries only
   these DB write events.
4. The client receives the event and **calls the NestJS API** to fetch the current state
   (re-validated by tenant scope + RBAC), then updates the UI.

> No Lambda in this path calls NestJS: the fanout Lambda only reads CDC and pushes to the
> socket; the client is the one that fetches. This keeps the socket out of the data-trust
> path — reads always go through NestJS.

---

## 6. Cross-cutting concerns

- **AuthN/AuthZ** — token-based auth; role-based access (Owner/Admin/Cook/Accountant/Guest).
  The same token authenticates NestJS, the AI Lambda, and the WebSocket `$connect`. Per-role
  permission matrix is a PRD open question → resolve via `/spec`/ADR before build.
- **AI provider abstraction** — all AI calls go through `AiProvider`; no provider SDK leaks
  into domain code ([ADR-0004](adr/ADR-0004-ai-pipeline-serverless.md)).
- **Payments** — behind a payment-gateway abstraction; Armenian local provider first,
  Stripe as a possible secondary. Provider selection is a PRD open question.
- **Object storage** — S3 for branding images and other tenant assets, keyed by tenant.
- **Observability & billing metering** — subscription + AI add-on metering points captured
  at the AI Lambda boundary and reconciled in NestJS. Metering model is a PRD open question.

---

## 7. Open questions (do not silently resolve)

Carried from the [PRD](../product/PRD.md) §6 and this HLD — each needs a spec or ADR
before it drives code:

- Specific Armenian payment provider(s) at launch.
- Per-role permissions matrix (Owner/Admin/Cook/Accountant).
- AI metering model (admin add-on) and guest AI limits per subscription tier.
- Subscription tiers and their contents.
- Tenant onboarding/provisioning flow.
- AI provider choice inside the Lambda (AWS Agents/Bedrock low-code vs minimal Node.js) —
  the **topology** is fixed by ADR-0004; the **provider implementation** is deferred.
- Auth scheme shared across NestJS, the AI Lambda's calls to NestJS, and the WebSocket
  `$connect` authorizer.
- CDC transport off RDS (AWS DMS vs native logical decoding vs trigger-invoked Lambda) and
  which tables are CDC-tracked (start with orders/order-items).
- Whether CDC is worth its extra infrastructure vs. a NestJS app-layer broadcast, now that
  all writes go through the API ([ADR-0005](adr/ADR-0005-realtime-cdc-websocket.md) records
  the trade-off).

---

## 8. What this HLD does not cover

- Low-level design (classes, signatures, DB columns) — done per story in `/plan`.
- Detailed entity model — [data-model](data-model.md).
- Endpoint contracts — [api-contracts](api-contracts.md).
- AI pipeline internals — [ai-architecture](ai-architecture.md).
- How the components are hosted, provisioned, and shipped — [infrastructure](infrastructure.md).
- The Terraform itself — `/infra/`, written by the `devops` agent against the patterns
  in [`devops.md`](../../.claude/agents/devops.md).
