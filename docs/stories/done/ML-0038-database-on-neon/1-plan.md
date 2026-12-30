# Plan: ML-0038 Database on Neon — Postgres 18, roles, migrations and seed for dev

## Acceptance criteria

- [x] AC1 — GIVEN the Neon project, WHEN its Postgres version is read, THEN it is 18
- [x] AC2 — GIVEN an empty database, WHEN the migrations run, THEN every one applies without error
- [x] AC3 — GIVEN the database, WHEN the role `menulabs_app` is read, THEN it can log in and is neither superuser nor `BYPASSRLS`
- [x] AC4 — GIVEN a connection as `menulabs_app` with no partner set, WHEN a partner-owned table is read, THEN it returns no rows (Row-Level Security holds)
- [x] AC5 — GIVEN the seed has run, WHEN the partners and restaurants are read, THEN MenuLabs is on `menulabs.codart.am` and the demo restaurant is on `demo`
- [x] AC6 — GIVEN the secret for the API in `dev`, WHEN it is read, THEN it holds the application's connection string — Neon's pooled one, as `menulabs_app`
- [x] AC7 — GIVEN the repository and the Terraform state, WHEN they are searched, THEN no database password or connection string is in either

## Design (LLD)

Follows [`devops.md`](../../../../.claude/agents/devops.md): Module Structure, Environment
Separation, Naming & Tagging, Secrets & Configuration, Testing Infrastructure.

**Decided by the developer (2026-12-30):**
- The Neon project is created **by hand**. Terraform does not touch Neon.
- The seed reads the partner's domain and the demo owner's email and password **from
  settings**, and creates the demo user on `dev` too.
- Demo's photos are on **Cloudflare Images**.
- **No new script.** The developer runs plain commands from their own machine.
- Production skips the demo, once it exists — in the CI/CD story (ML-0041), not here.

**Found while planning (Neon's docs, 2026-12-30):**
- **Region: Frankfurt**, `aws-eu-central-1`. Stockholm is not on Neon's list. A project's
  region cannot be changed later.
- **The project's owner role has `BYPASSRLS`**, so it can run the migrations and the seed.
  No extra role is needed.
- **A role made in Neon's console also gets `BYPASSRLS`; one made with SQL does not.** So
  `menulabs_app` is created with SQL, by the script local Postgres already uses,
  `compose/postgres/create-app-role.sh`, unchanged.
- **Backups:** 6 hours of history and 1 manual snapshot. The data is test data the seed
  can write again.

**The seed** — `code/backend/prisma/seed.ts`, changed. The two fixed values and the known
password leave the code. Three new settings, read when the seed runs; if any is missing it
stops before writing anything, with "Missing required settings: …":

| Setting | `.env.example` (local) | `env.dev` |
|---|---|---|
| `SEED_PARTNER_DOMAIN` | `menulabs.localhost` | `menulabs.codart.am` |
| `SEED_DEMO_OWNER_EMAIL` | `owner@demo.localhost` | the developer's choice |
| `SEED_DEMO_OWNER_PASSWORD` | `demo-owner-password` | a private one |

The tests read `.env.example`, so they keep today's values.

**`code/backend/env.dev`** — the developer's own file, never in git
([ADR-0025](../../../architecture/adr/ADR-0025-secrets-out-of-git.md)). **Git does not ignore
it today**: the rule covers only names starting with `.env`. Step 1 fixes that first. It
holds:
- `PGHOST` — Neon's direct host; `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` — the owner
- `APP_DATABASE_USER` (`menulabs_app`), `APP_DATABASE_PASSWORD` — a long random one
- `MIGRATION_DATABASE_URL` — the owner, **direct** connection
- `DATABASE_URL` — `menulabs_app`, **pooled** connection
- the three `SEED_…` settings
- `IMAGES_DISK=cloudflareImages` and the three `CLOUDFLARE_…` settings, with a token made
  for `dev` alone

Every value is in single quotes: a connection string contains `&`.

**The secret** — `infra/secrets/`, new. It creates `menu-labs/dev/backend` in Secrets
Manager, empty; Terraform never sees its value.
- Takes: `environment`, `recovery_window_days`.
- `infra/envs/dev/secrets.auto.tfvars`: `secrets_recovery_window_days = 7` — how long a
  deleted secret can still be brought back.
- The developer puts in one key, `DATABASE_URL`. The owner's connection string never goes
  there: the API must not hold it. The API's other secrets come with ML-0039.

**Data:** no migration and no model change.

## Steps

### Step 1 — The seed reads its settings
- Scope: backend
- What:
  - `.gitignore`: `env.dev`, `env.stage` and `env.prod`, in any folder.
  - `prisma/seed.ts`: the three settings; the comments saying the seed never runs on AWS go.
  - `code/backend/.env.example`: the three settings. Each developer adds them to their own
    `.env`.
  - `tests/integration/prisma/seed.spec.ts`: reads the login from the settings; new tests —
    another domain, email and password are used when set, and a missing setting stops the
    seed by name with nothing written.
- Verify: the backend's lint, typecheck and integration tests pass; `git check-ignore`
  names `code/backend/env.dev`; `prisma db seed` works locally as before.
- AC: AC5, AC7

### Step 2 — The secret, in Terraform
- Scope: infra
- What: `infra/secrets/` (`versions.tf`, `variables.tf`, `main.tf`); in `infra/envs/dev/`:
  use it in `main.tf`, one more variable, `secrets.auto.tfvars`.
- Verify: `fmt -check` and `validate` pass; a read-only `plan` shows 1 to add — the secret,
  with the three tags and no value.
- AC: AC6, AC7

### Step 3 — Developer creates the Neon project and `menulabs_app`
- Scope: infra (the developer runs; Claude checks the output)
- What:
  1. In Neon's console: project `menu-labs-dev`, Postgres **18**, AWS **Frankfurt**,
     database `menulabs`, free plan. Do not add a role there.
  2. Fill in `code/backend/env.dev`.
  3. Create the role, from the repository root in Git Bash, with Docker running:

     ```bash
     ( set -a; . code/backend/env.dev; set +a
       export PGPASSWORD="$POSTGRES_PASSWORD" PGSSLMODE=require PGCHANNELBINDING=require
       docker run --rm -i -e PGHOST -e PGPASSWORD -e PGSSLMODE -e PGCHANNELBINDING \
         -e POSTGRES_USER -e POSTGRES_DB -e APP_DATABASE_USER -e APP_DATABASE_PASSWORD \
         postgres:18 sh < compose/postgres/create-app-role.sh )
     ```

     Claude tries this command on a throwaway local Postgres first.
- Verify: in Neon's SQL Editor, `SHOW server_version` says 18, and `pg_roles` shows
  `menulabs_app` with login, not superuser, no `BYPASSRLS`.
- AC: AC1, AC3

### Step 4 — Developer runs the migrations and the seed
- Scope: infra (the developer runs; Claude checks the output)
- What: after step 3, because the migrations grant rights to `menulabs_app` by name:

  ```bash
  ( set -a; . code/backend/env.dev; set +a
    yarn workspace backend prisma migrate deploy
    yarn workspace backend prisma db seed )
  ```

- Verify:
  - all 18 migrations apply; a second `migrate deploy` finds nothing to do;
  - the partner's domain is `menulabs.codart.am` and its restaurant's slug is `demo`;
  - connected with `DATABASE_URL`, `partners` and `restaurants` return no rows. As the
    owner they return one each, so the empty answer is Row-Level Security.
- AC: AC2, AC4, AC5

### Step 5 — Developer creates the secret and fills it
- Scope: infra (the developer runs; Claude checks)
- What:
  1. `./infra/scripts/terraform.sh dev init`, then `dev apply`.
  2. In the AWS console, Secrets Manager, `menu-labs/dev/backend`: add the key
     `DATABASE_URL` with the value from `env.dev`.
  3. `dev plan` → "No changes".
- Verify:
  - Claude, read-only: the secret exists with its tags and has a value. Claude never reads
    the value.
  - The developer: its host contains `-pooler` and its user is `menulabs_app`.
  - Claude searches the repository, and the developer the Terraform state, for a Neon host
    or connection string: none.
- AC: AC6, AC7

### Step 6 — Written down
- Scope: docs
- What:
  - [`local-development.md`](../../../../.claude/local-development.md): the three seed
    settings, `env.dev`, and the commands of steps 3 and 4 for a new environment; "the seed
    never runs on AWS" goes.
  - [`devops.md`](../../../../.claude/agents/devops.md), Secrets & Configuration, and
    [infrastructure.md](../../../architecture/infrastructure.md): what now exists, and the
    open questions this answers.
  - [ADR-0036](../../../architecture/adr/ADR-0036-database-on-neon-free-plan.md): its three
    open questions, answered.
- Verify: the developer reads them.
- AC: —

## Risks
- **A setting missing from `env.dev` takes its local value**, because Prisma also reads
  `code/backend/.env`. The file must hold every setting listed above.
- **The office firewall** replaces certificates on HTTPS (found in ML-0037) and may block
  or alter the database connection too. If so, run steps 3 and 4 from another network;
  never turn certificate checks off.
- **Every run of the seed writes Demo's menus and tables anew**, so edits made to Demo on
  `dev` are lost.
- **Changing the demo password later:** the seed creates the owner once and does not
  update the password of one that exists.
- **The database is on the internet**, guarded only by its passwords. Both must be long and
  random.

## Cost
Neon: $0. The secret: **$0.40 a month**. Cloudflare Images: nothing more if `dev` uses the
account that already holds Demo's photos; otherwise it stores one copy of them.
