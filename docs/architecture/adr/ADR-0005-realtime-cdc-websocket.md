# ADR-0005: Realtime change notifications via database-level CDC → Lambda → API Gateway WebSocket

- **Status:** proposed
- **Date:** 2026-07-02
- **Deciders:** <owner>

> **Note, 2026-11-29.** Never built. [ADR-0031](ADR-0031-realtime-postgres-notify-and-sse.md)
> (proposed) replaces it: triggers and `NOTIFY` in the database, the API listening and
> sending over SSE — no CDC, no Lambda, no DynamoDB, no API Gateway WebSocket. This one
> becomes "superseded by ADR-0031" when that one is accepted.

## Context

Parts of the product are inherently live: a Cook's kitchen display must update the
moment an order reaches their [Position](../../product/glossary.md); a guest should see
order-status changes without refreshing. The frontend needs to be told when data it
cares about has changed so it can fetch the current state.

All writes flow through the NestJS API — including AI-originated writes, since the AI
Lambda calls the API rather than touching the DB ([ADR-0004](ADR-0004-ai-pipeline-serverless.md)).
An app-layer broadcast from the API would therefore also work. We nonetheless emit
notifications from **database-level CDC** to keep the realtime path fully decoupled from
application code and **agnostic to how a row changed** — robust to background jobs,
migrations, or any future direct writer — at the cost of more moving parts. This is a
deliberate trade-off; if the extra infrastructure isn't worth it, an app-layer broadcast
(e.g. a NestJS Socket.IO WebSocket gateway) is the fallback.

## Decision

Emit realtime notifications from **database-level change data capture (CDC)**, not from
the application layer:

1. **CDC on the shared RDS database** captures row-level changes on the relevant tables,
   regardless of which writer made them.
2. A **fanout Lambda** consumes CDC events, determines the owning `partner_id` and
   `restaurant_id` ([ADR-0010](ADR-0010-partner-as-tenant.md)) and the affected resource,
   and looks up the matching live connections.
3. **Amazon API Gateway WebSocket API** holds the client connections and delivers the
   messages. A **DynamoDB connection registry** maps
   `connectionId → partner_id + restaurant_id → role/position`, populated at `$connect` by
   a Lambda authorizer that validates the client's token and binds the connection to both.

The WebSocket carries **only DB write-change events** — nothing else flows over it.
Notifications are **thin ("notify-then-fetch")**: the message carries only _what changed_
(table/resource type + id + change kind), never the row data. On receiving it, the client
calls the **NestJS API** to fetch the current state, so all data reads still pass through
the API's RBAC + global partner scope ([ADR-0002](ADR-0002-multi-tenancy-shared-db.md)).

No Lambda in this pipeline calls the NestJS API: the fanout Lambda only reads CDC and
posts to the WebSocket, and the `$connect` authorizer verifies the token offline. The
client is the only thing that calls the API (to fetch after a notification).

**Isolation of the push path:** because every connection is bound to a `partner_id` **and**
a `restaurant_id` at `$connect`, and the fanout Lambda matches CDC events to connections by
both, a client can only ever receive notifications for its own restaurant. Matching on
`partner_id` alone would notify every restaurant under the partner. Even so, payloads stay thin,
so the socket never becomes a data-read path.

## Consequences

- (+) Sees **all** writes — API-driven and AI-driven — from a single choke point; no
  writer can silently skip notifications.
- (+) Native/serverless AWS stack (API Gateway + Lambda + DynamoDB); scales with
  connections, little idle cost.
- (+) Thin notify-then-fetch keeps the socket out of the data-trust path; reads stay behind
  the NestJS API, preserving the isolation model.
- (−) More moving parts than an app-layer broadcast: CDC pipeline, fanout Lambda, connection
  registry, WebSocket API — each to secure and monitor.
- (−) API Gateway WebSocket is a raw WebSocket, not a Socket.IO/Pusher-style channel server,
  so client channel semantics are built on the plain socket rather than reused from a NestJS
  WebSocket-gateway library.
- (−) CDC adds end-to-end latency (change → capture → fanout → push) — acceptable for
  kitchen/order timeliness (sub-second-to-seconds), not for hard-realtime needs.

## Alternatives considered

- **App-layer broadcast from the NestJS API** (e.g. a Socket.IO WebSocket gateway on
  ORM/domain events) — simplest and native to the app, and workable now that all writes go
  through the API; kept as the documented fallback. CDC is preferred here only to decouple
  realtime from app code and stay writer-agnostic.
- **Client polling the NestJS API** — no socket infra, but wasteful and laggy at the
  cadence a kitchen display needs.
- **Hosted realtime (Pusher/Ably)** — least infra, but per-message cost and a third-party
  dependency on a core path.

## Open questions

- CDC transport off RDS: logical replication via AWS DMS, native Postgres logical decoding,
  or trigger-invoked Lambda (`aws_lambda` extension) — pick per cost/latency/ops.
- Which tables are CDC-tracked (start with orders/order-items; expand as needed).
- `$connect` token verification scheme (shared with [ADR-0004](ADR-0004-ai-pipeline-serverless.md)).
