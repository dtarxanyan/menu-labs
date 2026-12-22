# ADR-0031: Realtime events — the database tells through triggers and `NOTIFY`, the API sends them to the browser over SSE

- **Status:** accepted
- **Date:** 2026-11-29
- **Deciders:** <owner>

Replaces [ADR-0005](ADR-0005-realtime-cdc-websocket.md).

> **Proposed replacement of the transport: [ADR-0037](ADR-0037-realtime-through-a-websocket-push-service.md)**
> (proposed). On Lambda, no copy can hold `LISTEN` or an SSE stream: a managed WebSocket
> push service carries the events, the API announces after it saves, and the browser
> connects with a short-lived pass. What an event holds and who hears it stay as below.
> Until it is accepted, this text stands.

## Context

Orders (roadmap item 8) need live screens: staff see a new order the moment it is
placed, a guest sees their order accepted and ready without reloading. ADR-0005 proposed
database-level CDC → a fanout Lambda → API Gateway WebSocket, with a DynamoDB registry of
connections. It was never built, and never accepted.

The developer wants the **database** to tell about changes, so that any write is seen,
whoever made it — but without ADR-0005's moving parts (`/architecture` "Order
foundation", 2026-11-28). Every write already goes through the NestJS API, and the
browser only needs to hear "this changed": everything it does back — accept an order,
mark it ready — is an ordinary API call.

Checked while deciding ([MDN, EventSource](https://developer.mozilla.org/en-US/docs/Web/API/EventSource);
[WHATWG, server-sent events](https://html.spec.whatwg.org/multipage/server-sent-events.html)):
`EventSource` takes only a URL and `withCredentials` — no headers, no body; it sends the
page's cookies; it reconnects by itself after a network error, but closes for good on
any answer other than 200; a comment line about every 15 seconds keeps proxies from
dropping the connection. The API already resolves a `GET` with no `X-Request-Host` header
from its own `Host` (`RequestContextMiddleware`, ADR-0016 as revised in ML-0007), so a
stream finds its partner and restaurant as any page does.

## Decision

**1. The database tells.** A trigger on each table whose changes must be seen at once
calls one function that sends `pg_notify` on one channel, after the row is written:

- the message holds the **resource** (the table), the row's **id**, the **action**
  (`INSERT`, `UPDATE`, `DELETE`), and the keys the API routes it by: `partner_id`,
  `restaurant_id` and, on tables a guest owns rows in, the row's guest — never any other
  column;
- Postgres sends it only when the transaction commits; a rolled-back write sends nothing;
- which tables carry the trigger is decided with each feature — the orders' come with the
  Orders spec.

**Triggers are code.** They are written in Prisma migrations, as the Row-Level Security
policies are, and reach every environment through `prisma migrate deploy` — nothing is
set by hand, and Terraform does not touch what is inside the database. Each table that
has one says so in a `///` comment in `schema.prisma`; `data-model.md` lists them; a test
fails when an expected trigger is missing after the migrations.

**2. The API listens and sends.** Every copy of the API holds one database connection of
its own with `LISTEN` on that channel, so every copy hears every message and needs no
shared registry of connections. Each copy keeps in memory the streams open on it, under
their channel, and writes each message to the streams of its channel only.

**3. Two kinds of channel**, and the API picks the channel — the browser never names one:

| Channel | Who listens | Hears |
|---|---|---|
| A restaurant's staff channel | every signed-in staff stream of that restaurant | every tracked change of the restaurant |
| A guest's channel | that guest's streams ([ADR-0033](ADR-0033-guests-identity-kinds-and-role-groups.md)) | changes to that guest's own rows only — their orders |

A message reaches a channel only when both its `partner_id` and its `restaurant_id` match
([ADR-0010](ADR-0010-partner-as-tenant.md)). Row-Level Security does not apply to
notifications, so this match is the events module's own responsibility, and is tested.

**4. The browser gets only `resource`, `id` and `action`.** The routing keys are taken
off before sending. Data is never sent: the browser fetches it through the API, which
checks scope and permissions as on any read (notify-then-fetch, kept from ADR-0005).

**5. Server-Sent Events, through the browser's own `EventSource`.**

- Paths by audience ([ADR-0028](ADR-0028-api-paths-by-audience.md)):
  `GET /api/staff/events` and `GET /api/public/events`.
- **No key, no ticket.** The stream is an ordinary request: its address gives the partner
  and the restaurant from `Host`, its cookies give who is calling — staff by their sign-in
  ([ADR-0017](ADR-0017-single-sign-on-identity.md)), a guest by their guest cookie
  ([ADR-0033](ADR-0033-guests-identity-kinds-and-role-groups.md)) — and the same guard and
  policies check it as any route under its prefix.
- A comment line about every 15 seconds keeps the stream alive through the load balancer
  and proxies; the stream's answer is not buffered or compressed.
- Missed messages are not replayed (`Last-Event-ID` is not used): after every (re)connect
  the browser fetches the current state again.
- The SDK ([ADR-0021](ADR-0021-frontend-api-sdk.md)) opens the stream. When `EventSource`
  closes for good — a 401 once the sign-in can no longer be refreshed, or any other
  non-200 — the SDK does what it does for any request (refresh, or send to sign-in) and
  opens a new stream. Locally the API is on another port, another origin, so the stream
  is opened with `withCredentials: true`.

**6. One `events` module**, a management module
([ADR-0027](ADR-0027-management-and-plain-modules.md)): the listening connection, the open
streams and their channels, and the two controllers (`staff/`, `public/`). Nothing imports
it — the database tells, not the code — so no management module depends on another.

## Consequences

- (+) Every write is seen, whoever made it — the API, a migration, a hand-written SQL fix.
- (+) No new service: no Lambda, no DynamoDB, no API Gateway WebSocket, no CDC pipeline.
  The API's own containers carry the streams.
- (+) No second way into the API: the stream is checked as every route is, and nothing
  secret travels in a URL.
- (+) Adding an API copy needs nothing: it listens and serves its own streams.
- (−) Each API copy holds one more database connection, outside its pool. `LISTEN` does
  not work through a transaction-pooling proxy; if RDS Proxy or PgBouncer is ever put in
  front of the database, the listening connection must bypass it.
- (−) A message is lost when a copy is disconnected from the database at that moment;
  clients refetch on reconnect, and a lost message is only a later refresh.
- (−) A message is at most 8000 bytes — far more than resource, id, action and keys need.
- (−) Each open stream costs the API memory (a few tens of KB); one small container holds
  around a thousand or more. A load test sets the real number.
- (−) A staff stream depends on the sign-in: when it can no longer be refreshed, the
  stream ends with it.
- (−) Under HTTP/1.1 a browser opens at most 6 connections per domain, so many tabs can
  starve; the load balancer serves HTTP/2 (about 100), locally it may show.

## Alternatives considered

- **ADR-0005: CDC → fanout Lambda → API Gateway WebSocket + DynamoDB** — writer-agnostic
  too, but four more parts to build, secure and watch. Replaced.
- **The API's code sends after it writes** (no trigger) — simpler, but a write from
  outside the API would go unseen. The developer chose the database.
- **WebSocket (Socket.IO)** — two-way, ready-made rooms, but a library on both sides; the
  browser only listens.
- **A one-time key in the stream's URL** (`?oneTimeKey=`, issued by an ordinary call) —
  agreed first, when `EventSource` seemed unable to name the restaurant. Dropped once the
  `GET`-from-`Host` resolution was found: it added a table, issuing and cleaning keys, and
  a secret in logs, to do what the address and the cookies already do.
- **`fetch` with a streamed body** — sets headers, but reconnection is ours to write;
  not needed once `GET` resolves from `Host`.
- **A channel per table (spot)** — guests at one table share it; but anyone who kept the
  table's code could listen to the next guests. A guest's own channel closes that.
- **Polling** — no new parts, but late and wasteful at a kitchen's pace.

## Open questions

- The function's exact message shape and how the guest key is named in it — with the
  Orders spec, which brings the first tracked table.
- How the guard reads the guest cookie, and what policy a guest route carries
  ([ADR-0022](ADR-0022-permissions-gates-and-policies.md)) — in the plan of the first
  story that needs it.
- The pattern for SSE controllers and for the listening connection — recorded in
  `nest-dev.md` when planned; none exists yet.
