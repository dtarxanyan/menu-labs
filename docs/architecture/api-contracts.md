# API Contracts

_Endpoint contracts (method, path, request, response, errors)._

System context is in the HLD ([overview.md](overview.md) §5): the NestJS REST API on
ECS Fargate ([ADR-0003](adr/ADR-0003-backend-compute-ecs-fargate.md)) is the sole
authority that executes and authorizes actions; AI-planned intents are submitted here
and re-validated against tenant + RBAC before execution.

Concrete endpoint contracts (method, path, request, response, errors) — **TBD**, to be
defined per feature via `[spec]`.
