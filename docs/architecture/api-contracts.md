# API Contracts

_Endpoint contracts (method, path, request, response, errors)._

System context is in the HLD ([overview.md](overview.md) §5): the NestJS REST API on
ECS Fargate ([ADR-0003](adr/ADR-0003-backend-compute-ecs-fargate.md)) is the sole
authority that executes and authorizes actions; AI-planned intents are submitted here
and re-validated against partner + RBAC before execution.

Two constraints now bind every endpoint, before any contract is written:

- **Context comes from the address, then the account**
  ([ADR-0012](adr/ADR-0012-domains-and-context-resolution.md)). The hostname resolves the
  partner and the path resolves the restaurant; the authenticated account is checked
  against both. Host and account must agree — a mismatch is rejected, not reconciled.
- **Restaurant-owned resources are scoped by both keys**
  ([ADR-0010](adr/ADR-0010-partner-as-tenant.md)), not by `partner_id` alone.

When the partner surface is built, partner endpoints may expose only a closed list about
each restaurant — name, join date, city/address, active-or-suspended, plan — by selecting
those fields explicitly, never by returning a restaurant record.

Concrete endpoint contracts (method, path, request, response, errors) — **TBD**, to be
defined per feature via `/spec`.
