---
story: ML-0038
started: 2026-12-30
last_updated: 2026-12-30
---

# Report: ML-0038 Database on Neon — Postgres 18, roles, migrations and seed for dev

<!-- Who writes what:
     Frontmatter, Workflow phase, the Plan steps rows, and the "Blocked on:" line
       → the `flow` skill, and nobody else
     Plan steps ticks and Step notes → `implement`
     Deviations → whichever skill deviated
     Open issues → whichever skill found the issue -->

## Workflow phase

| Phase | Status |
|-------|--------|
| Implement | ⏳ |
| Review | — |
| Test | — |
| Document | — |

_⏳ = current phase · ✅ = complete · — = not started · 🚫 = blocked (see Open issues)_

## Plan steps

| Step | Title | Implemented | Verified |
|------|-------|:-----------:|:-------:|
| 1 | The seed reads its settings | ✅ | ✅ |
| 2 | The secret, in Terraform | ✅ | — |
| 3 | Developer creates the Neon project and `menulabs_app` | — | — |
| 4 | Developer runs the migrations and the seed | — | — |
| 5 | Developer creates the secret and fills it | — | — |
| 6 | Written down | — | — |

_Implemented = Claude completed code generation for this step._
_Verified = developer reviewed, ran checks, and confirmed the step is done._

## Step notes

### Step 1 — The seed reads its settings
Notes: (2026-12-30)
- **Files:** `code/backend/prisma/seed-settings.ts` (new), `prisma/seed.ts`,
  `.env.example`, `.gitignore`; tests: `seed.spec.ts`, `demo-menus.spec.ts`,
  `allowed-actions.spec.ts`, `tests/support/test-database.ts`.
- The seed reads `SEED_PARTNER_DOMAIN`, `SEED_DEMO_OWNER_EMAIL` and
  `SEED_DEMO_OWNER_PASSWORD` before anything else. A missing or empty one stops it by name.
- Git ignores `env.dev`, `env.stage` and `env.prod` in any folder.
- **New tests:** another domain, email and password are used when set (AC5); missing
  settings stop the seed by name, with no partner written.
- **Checks:** lint and typecheck pass; unit tests 363 passed; integration tests 740 passed
  in 74 files. The real `prisma db seed` with `menulabs.codart.am`, run twice on a local
  Postgres 18: the partner on that domain, `demo` published, 30 dishes, nothing doubled.
  Without the password setting it exits with code 1 and writes nothing.
- **How the tests ran:** this machine has no `code/backend/.env`, and its Docker is inside
  WSL, which Testcontainers on Windows cannot reach. The settings came from
  `.env.example`, and the integration tests ran against throwaway `postgres:18` containers
  in WSL through a temporary Jest config outside the project. `yarn nx integration-test
  backend` itself was not run.
- Each developer adds the three settings to their own `code/backend/.env`.

### Step 2 — The secret, in Terraform
Notes: (2026-12-30)
- **Files:** `infra/secrets/` (new: `versions.tf`, `variables.tf`, `main.tf`); in
  `infra/envs/dev/`: `main.tf`, `variables.tf`, `secrets.auto.tfvars` (new).
- It creates `menu-labs/dev/backend`, empty. Terraform has no resource for the value, so
  the value cannot reach git or the state (AC7).
- **Checks:** `fmt -check` and `validate` pass. A read-only `plan` on `dev`: 1 to add, 0 to
  change, 0 to destroy — the secret, in eu-north-1, with the three tags and no value.
- Nothing is created in AWS yet; the developer applies it in step 5.

### Step 3 — Developer creates the Neon project and `menulabs_app`
Notes:

### Step 4 — Developer runs the migrations and the seed
Notes:

### Step 5 — Developer creates the secret and fills it
Notes:

### Step 6 — Written down
Notes:

## Deviations
- **Step 1 — the settings are read in a file of their own**, `prisma/seed-settings.ts`, not
  in `seed.ts`: the tests' global setup needs their names, and loading `seed.ts` there
  would load the generated database client.

## Open issues
- **Step 3's command needs Docker, which is not on this machine's Windows side**, only in
  WSL. To settle before step 3 where the command is run.
