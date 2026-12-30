---
id: ML-0038
title: Database on Neon — Postgres 18, roles, migrations and seed for dev
depends_on: [ML-0036]
linked_stories: [ML-0039]
created: 2026-12-25
---

# ML-0038: Database on Neon — Postgres 18, roles, migrations and seed for dev

**Scope:** infra

## What to build
The `dev` database, as [ADR-0036](../../../architecture/adr/ADR-0036-database-on-neon-free-plan.md)
decided: a Neon project on the free plan, Postgres 18, with every migration applied,
the application role `menulabs_app`, and the seed — MenuLabs on `menulabs.codart.am`
and the demo restaurant — so the API in ML-0039 has data to serve.

The connection strings go into AWS Secrets Manager, where the API will read them
([ADR-0025](../../../architecture/adr/ADR-0025-secrets-out-of-git.md)).

## Acceptance criteria
- [ ] AC1 — GIVEN the Neon project, WHEN its Postgres version is read, THEN it is 18
- [ ] AC2 — GIVEN an empty database, WHEN the migrations run, THEN every one applies without error
- [ ] AC3 — GIVEN the database, WHEN the role `menulabs_app` is read, THEN it can log in and is neither superuser nor `BYPASSRLS`
- [ ] AC4 — GIVEN a connection as `menulabs_app` with no partner set, WHEN a partner-owned table is read, THEN it returns no rows (Row-Level Security holds)
- [ ] AC5 — GIVEN the seed has run, WHEN the partners and restaurants are read, THEN MenuLabs is on `menulabs.codart.am` and the demo restaurant is on `demo`
- [ ] AC6 — GIVEN the secret for the API in `dev`, WHEN it is read, THEN it holds the application's connection string — Neon's pooled one, as `menulabs_app`
- [ ] AC7 — GIVEN the repository and the Terraform state, WHEN they are searched, THEN no database password or connection string is in either

## References
- Depends on: ML-0036 — Terraform foundation
- Related: ML-0039 — the API that connects to it
- Architecture: [ADR-0036](../../../architecture/adr/ADR-0036-database-on-neon-free-plan.md) — Neon free plan, Postgres 18
- Architecture: [ADR-0008](../../../architecture/adr/ADR-0008-postgres-rls-tenant-backstop.md) — Row-Level Security backstop
- Architecture: [ADR-0025](../../../architecture/adr/ADR-0025-secrets-out-of-git.md) — secrets out of git
- Architecture: [infrastructure.md](../../../architecture/infrastructure.md) §3 — Environments, Runtime, Data
- Local setup: [`local-development.md`](../../../../.claude/local-development.md) — Postgres, `menulabs_app`

## Notes

### Decisions this story needs, and that nobody has made yet
1. **Neon region** — the nearest to eu-north-1 is likely Frankfurt; not yet checked.
2. **Who creates the Neon project** — by hand, or Terraform with a Neon provider
   (ADR-0036: "made by hand or by a later decision").
3. **How `menulabs_app` and its password are created** on Neon, kept out of git.
4. **Which role runs migrations and the seed.** Locally it is the owner, a superuser,
   so Row-Level Security does not stop it. On a managed Postgres the owner is likely not
   a superuser (to check on Neon), so the forced policies would hold it and the seed
   could not write `partners`. ADR-0008's separate, audited role is the likely answer.
5. **Where migrations and the seed run from** for now — the developer's machine, until
   ML-0041 — and with which connection (a direct one, not pooled).
6. **How the seed gets the `dev` domain** — it seeds `menulabs.localhost` locally; to
   check whether it takes the domain from a setting or needs a change.
7. **What backups the free plan gives**, and whether that is enough for test data.

### Rules that already apply
- Postgres 18, the same major as local Compose.
- The application connects only as `menulabs_app`, through the pooled connection
  ([ADR-0036](../../../architecture/adr/ADR-0036-database-on-neon-free-plan.md)).
- Terraform never holds a secret's value; the developer puts it into Secrets Manager
  ([`devops.md`](../../../../.claude/agents/devops.md), Secrets & Configuration).
