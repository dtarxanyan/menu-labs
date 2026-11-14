# ADR-0025: Secrets stay out of git — `.env` files ignored, `.env.example` committed, AWS Secrets Manager on AWS

- **Status:** proposed
- **Date:** 2026-11-14
- **Deciders:** <owner>

## Context

`code/backend/.env` and `code/partners/.env` are committed on purpose: their values are
local only, and a fresh clone runs with no setup
([local-development](../../../.claude/local-development.md)). That holds only while no
value is secret.

The image service needs a Cloudflare API token
([ADR-0024](ADR-0024-image-service.md)) — the first real secret. In git it would stay in
the history for good. The pattern for secrets on AWS is still empty
([`devops.md`](../../../.claude/agents/devops.md), Secrets & Configuration), and the
developer said earlier that each AWS environment should have its own file whose values go
into AWS Secrets.

## Decision

**Locally, `.env` files leave git.**

- Every app that has one commits a **`.env.example`** instead, holding today's local
  values and every setting's name, with secret values left empty.
- A developer copies it to `.env` once — git ignores `.env` — and fills in their own
  secrets, such as their Cloudflare key. Never a production key.
- Apps still stop at startup when a setting is missing, naming it.

**On AWS, secrets live in AWS Secrets Manager.**

- One secret per app and environment, for example `menu-labs/dev/backend`, holding that
  app's secret settings.
- The developer keeps one file per environment — `env.dev`, `env.stage`, … — on their own
  machine only, ignored by git, and puts its values into Secrets Manager themselves.
- ECS injects a secret into the container as environment variables when it starts; the
  code reads them as it reads `.env` today.
- Settings that are not secret reach the container as environment variables set through
  Terraform.
- Keys are not rotated automatically; one is changed by hand.
- Claude never applies anything to AWS; the developer does
  ([`devops.md`](../../../.claude/agents/devops.md)).

## Consequences

**Positive**

- A real key never enters git, locally or for AWS.
- The code reads settings one way everywhere — environment variables — whatever fills
  them.
- Cost is small: $0.40 a month for each secret, and reads only when a container starts.

**Negative**

- A fresh clone no longer runs with no setup: one copy of `.env.example`, and the
  developer's own Cloudflare key.
- A setting added to `.env` must be added to `.env.example` too, or the next developer
  misses it.
- The per-environment files live on one machine; losing them means rebuilding them from
  Secrets Manager.

**Neutral**

- Replaces "`code/backend/.env` is committed" in
  [local-development](../../../.claude/local-development.md) — changed by the story that
  moves the files.
- Settles the secrets store of [infrastructure](../infrastructure.md) (Runtime) and
  fills `devops.md`'s Secrets & Configuration.

## Alternatives considered

**Keep `.env` committed and put only the secret in an ignored file.** Rejected: two files
of settings to read, and a secret could still slip into the committed one.

**SSM Parameter Store** — encrypted parameters, free at standard tier. Rejected for now:
Secrets Manager costs about a dollar a month at this size and leaves rotation open for
later; the difference is small either way.

**Secrets read by the code at run time** from Secrets Manager. Rejected: ECS injecting
them at start keeps the code reading plain environment variables, as it does locally.
