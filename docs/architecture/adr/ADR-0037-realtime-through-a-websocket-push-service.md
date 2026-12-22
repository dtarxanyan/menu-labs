# ADR-0037: Realtime through a managed WebSocket push service; the API announces after it saves

- **Status:** accepted
- **Date:** 2026-12-22
- **Deciders:** <owner>

Replaces how [ADR-0031](ADR-0031-realtime-postgres-notify-and-sse.md) carries events. Its
rules on what an event holds and who hears it stay.

## Context

ADR-0031 has the database send `pg_notify` from triggers, every API copy hold one
`LISTEN` connection, and the API serve Server-Sent Events to browsers. It is not built
yet; it comes with orders.

It cannot run on the hosting chosen in ADR-0035 and ADR-0036:

- **The API runs on Lambda** ([ADR-0035](ADR-0035-lowest-cost-hosting-on-lambda.md)). A
  Lambda copy lives for one request, so no copy stays on to hold a `LISTEN` connection.
  A Lambda holding a browser stream open is billed every second it is open, and is cut
  off after 15 minutes.
- **The database is Neon's free plan** ([ADR-0036](ADR-0036-database-on-neon-free-plan.md)).
  A connection held open all the time keeps it awake, and 100 compute-hours a month run
  out in about two weeks.

Options checked on 2026-12-22, eu-north-1 (Stockholm), all available there:

| Option | Delay | Cost at 20 staff screens open 12 h a day |
|---|---|---|
| Polling — the screen asks every few seconds | Up to the interval | $0 until Lambda's free requests run out; keeps Neon awake whenever a screen is open |
| AppSync Events — AWS keeps the connections | Instant | About $0.04: $1 per million messages, $0.08 per million connection-minutes |
| API Gateway WebSocket — we keep the list of connections | Instant | About $0.25: $1.08 per million messages, $0.27 per million connection-minutes, plus a small table |
| ADR-0031 on a small always-on server | Instant | About $5–10 for the server, and Neon awake 24/7, beyond the free plan |

## Decision

**Realtime is carried by a managed WebSocket push service — API Gateway WebSocket or
AppSync Events. Which one is chosen with the orders design.**

Whichever it is:

- **The API announces, not the database.** Right after a write commits, the API sends the
  event to the push service. This replaces the triggers and `pg_notify`. Every write
  already goes through the API, so only a change made by hand in the database goes
  unannounced.
- **The browser gets a short-lived pass from the API** to open its connection. The push
  service lives at its own address, where the browser's sign-in cookies do not reach. The
  pass lets it hear only its own channel. This replaces ADR-0031's "no key, no ticket".
- **Kept from ADR-0031:** the browser gets only resource, id and action, and fetches the
  data through the API (notify-then-fetch); a staff channel per restaurant and a channel
  per guest; a message reaches a channel only when both `partner_id` and `restaurant_id`
  match ([ADR-0010](ADR-0010-partner-as-tenant.md)); missed messages are not replayed —
  the browser refetches on every (re)connect.

**Why:** with no partners there are no live screens to serve yet. A push service costs
pennies, needs no server of ours, and lets the database sleep. Deciding the direction now
keeps the orders design from planning on something the hosting cannot run.

**When to revisit:** if the API moves back to an always-on container (ADR-0035's upgrade
path) and the database to a paid plan, ADR-0031's design becomes possible again.

## Consequences

- (+) Instant updates for pennies a month; no server of ours holds connections.
- (+) The database sleeps between real requests.
- (+) The API keeps the rules of who hears what in one place, as before.
- (−) **A write made outside the API is not announced.** ADR-0031 chose the database
  telling exactly so that such writes would be seen; this gives that up.
- (−) If the API saves but the announcement fails, screens miss it until they next
  refetch.
- (−) A pass to issue and check — a second way in to secure.
- (−) A new AWS service to provision, secure and watch.
- (−) Connections close on their own (API Gateway after 2 hours, or 10 idle minutes); the
  browser reconnects by itself, which has to be built.

## Alternatives considered

- **Keep ADR-0031 on an always-on server** — every write seen, no new service, but a
  server and a database awake around the clock: beyond the $0 target. Rejected for now.
- **Polling** — no new parts, but late, and it keeps Neon awake while any staff screen is
  open. Rejected.
- **A database trigger that calls the push service itself**, through an HTTP extension —
  would keep "the database tells". Not checked whether Neon offers one.

## Open questions

- API Gateway WebSocket or AppSync Events — with the orders design.
- The pass: its shape, its lifetime, how the API issues it and how the service checks it.
- Channel names, the message shape, and where in the API the announcement is sent.
