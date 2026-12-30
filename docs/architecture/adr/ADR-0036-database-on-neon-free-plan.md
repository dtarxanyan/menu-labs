# ADR-0036: The database runs on Neon's free plan, Postgres 18, until the first partners

- **Status:** accepted
- **Date:** 2026-12-22
- **Deciders:** <owner>

Amends [ADR-0002](ADR-0002-multi-tenancy-shared-db.md): one shared Postgres database, as
before, but on Neon instead of AWS RDS.

## Context

The backend moves to Lambda ([ADR-0035](ADR-0035-lowest-cost-hosting-on-lambda.md)) to
reach $0 a month while there are no partners. The database is the one part with no free
AWS option for this project: it is on the paid plan with $0 credits, so the free plan's
RDS and Aurora offer does not apply.

Options checked on 2026-12-22, prices for eu-north-1 (Stockholm):

| Option | Per month | Catch |
|---|---|---|
| Neon, free plan | $0 | 1 GB per project, 100 compute-hours a month; sleeps after 5 minutes idle, wakes in under a second; outside AWS |
| Supabase, free plan | $0 | 500 MB; stops after 7 days without use until restarted by hand |
| Aurora Serverless v2, sleeping when idle | about $3–8 at light use | $0.14 per capacity-hour while awake, $0.11 per GB; about 15 seconds to wake; needs a private network, so the Lambdas need a NAT gateway (about $35) or a workaround |
| Postgres on the smallest EC2 server | about $7–8 (rough) | Patching, backups and repairs are ours |
| RDS db.t4g.micro | about $14 | Always on; same private-network cost as Aurora |
| Aurora DSQL | $0 | No Row-Level Security — breaks [ADR-0008](ADR-0008-postgres-rls-tenant-backstop.md) |
| An existing MySQL database in another account | $0 | No Row-Level Security; all 19 migrations are Postgres SQL (20 policies, 26 grants) |

Neon offers Postgres 18 and makes it the default for new projects — the same major as
local Compose. It is plain Postgres, so Row-Level Security, roles and grants work as they
do locally.

## Decision

**The database is a Neon project on the free plan, Postgres 18.** One database, shared by
all partners, isolated by `partner_id` and `restaurant_id` and backed by Row-Level
Security, exactly as [ADR-0002](ADR-0002-multi-tenancy-shared-db.md),
[ADR-0008](ADR-0008-postgres-rls-tenant-backstop.md) and
[ADR-0010](ADR-0010-partner-as-tenant.md) say. Only the provider changes.

- The backend Lambda connects over the internet, with TLS. No private network, no NAT.
- The application connects as **`menulabs_app`**, neither superuser nor `BYPASSRLS`, as
  locally.
- The application uses Neon's **pooled** connection, since every Lambda copy opens its
  own. `app.current_partner_id` and `app.current_restaurant_id` are set per transaction,
  which a transaction pooler carries.
- The connection strings are secrets ([ADR-0025](ADR-0025-secrets-out-of-git.md)): never
  in git, never in Terraform's state.

**Why:** with no partners, the data is the developer's own test data. Neon's free plan
holds it at $0, sleeps when nobody is using it, and is ordinary Postgres, so nothing in
the code or the migrations changes.

**When to upgrade, and how:**

- **Out of free hours or space** — Neon's paid plan bills for use ($0.106 per
  compute-hour), roughly $5–15 a month at small scale.
- **Data must live in AWS, or backups and recovery need guarantees** — move to RDS or
  Aurora. Postgres to Postgres: a dump and a restore, and a new connection string.

## Consequences

- (+) $0 a month for the database now.
- (+) No code or migration changes; Row-Level Security works as designed.
- (+) The Lambdas need no private network, which removes the NAT cost.
- (−) **The data lives outside AWS**, with a second company. AWS's tools for backups,
  access and audit do not apply to it.
- (−) Free-plan limits: 1 GB, 100 compute-hours a month. When either runs out, the
  database stops until the next month; no data is lost, but the app is down.
- (−) The first request after 5 idle minutes waits for the database to wake, on top of a
  Lambda cold start.
- (−) A connection held open all the time keeps the database awake and would use up the
  free hours in about two weeks. Realtime cannot hold one
  ([ADR-0037](ADR-0037-realtime-through-a-websocket-push-service.md)).
- (neutral) Terraform in `/infra/` does not create the database. The Neon project is made
  by hand or by a later decision; Terraform only holds where its secret lives.

## Alternatives considered

See the table in Context. Aurora and RDS cost money now and bring the private-network
cost with them; Supabase's free plan is smaller and stops after a quiet week; DSQL and
MySQL break the Row-Level Security backstop.

## Open questions

All three answered on 2026-12-30 (ML-0038):

- ~~Which Neon region~~ — Frankfurt, `aws-eu-central-1`. Neon does not offer Stockholm, and a
  project's region cannot be changed later.
- ~~Who creates the Neon project, the `menulabs_app` role and its password, and the role that
  runs migrations and the seed~~ — the developer, by hand. `menulabs_app` is made with SQL:
  a role made in Neon's console has `BYPASSRLS`. Migrations and the seed run as the project's
  owner, which has `BYPASSRLS`, so no other role is needed.
- ~~What backups and restore the free plan gives, and whether that is enough for test data~~ —
  6 hours of history and 1 manual snapshot. Enough: the seed can write the test data again.
