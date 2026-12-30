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
| Implement | ✅ |
| Review | ✅ |
| Test | ✅ |
| Document | ✅ |

_⏳ = current phase · ✅ = complete · — = not started · 🚫 = blocked (see Open issues)_

## Plan steps

| Step | Title | Implemented | Verified |
|------|-------|:-----------:|:-------:|
| 1 | The seed reads its settings | ✅ | ✅ |
| 2 | The secret, in Terraform | ✅ | ✅ |
| 3 | Developer creates the Neon project and `menulabs_app` | ✅ | ✅ |
| 4 | Developer runs the migrations and the seed | ✅ | ✅ |
| 5 | Developer creates the secret and fills it | ✅ | ✅ |
| 6 | Written down | ✅ | ✅ |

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
Notes: (2026-12-30) Claude's test before the developer runs it, on a throwaway Postgres 18
with TLS and an owner with Neon-like rights (not a superuser; `CREATEROLE`, `BYPASSRLS`):
- The command creates `menulabs_app`: can log in, not superuser, no `BYPASSRLS`. It logs in
  over TLS with channel binding. Run a second time, it stops with "role already exists".
- With an env file saved with Windows line endings the command fails in WSL: it cannot find
  the host. Git Bash is not affected.
- **Step 4's commands too, with the same owner:** all 18 migrations apply, the seed runs,
  and `partners` and `restaurants` return one row each to the owner and none to
  `menulabs_app`. A second `migrate deploy` hung once until stopped after 40 seconds; three
  more runs finished in 8–9 seconds with "No pending migrations". Cause not found.

Done by the developer on Neon (2026-12-30), then checked by Claude with read-only queries:
- Postgres 18.7, in Frankfurt (AC1).
- `menulabs_app` signs in through the pooled address; it is not superuser, has no
  `BYPASSRLS`, and can create neither databases nor roles (AC3).
- The owner has `BYPASSRLS`. The database is still empty.
- `env.dev` holds every setting. The Cloudflare token is active, the account ID and hash
  belong together, and flexible variants are on.

### Step 4 — Developer runs the migrations and the seed
Notes: (2026-12-30) Run by the developer in PowerShell, then checked by Claude with
read-only queries:
- All 18 migrations applied, none unfinished (AC2).
- MenuLabs is on `menulabs.codart.am`; its restaurant is `demo`, published, with 3 menus, 9
  categories, 30 dishes, 2 areas and 10 tables (AC5).
- Signed in as `menulabs_app` with no partner set, `partners`, `restaurants`, `menus`,
  `dishes` and the other scoped tables return no rows; the owner sees them all (AC4).
- All 38 photos are served by Cloudflare Images.
- The first seed took a few minutes: it uploads the photos one at a time.

### Step 5 — Developer creates the secret and fills it
Notes: (2026-12-30) Applied and filled by the developer, then checked by Claude:
- `menu-labs/dev/backend` exists in eu-north-1 with its three tags and holds one current
  value. Claude did not read the value; the developer entered it as `DATABASE_URL`, the
  pooled address as `menulabs_app` (AC6).
- A `plan` after the `apply`, and another after the value was put in, says "No changes".
- The Neon host is in no file of the repository and nowhere in its history, and no file
  holds a Neon or Cloudflare credential (AC7). The developer searched the Terraform state
  for the host and the role's name and confirmed the result.
- **The `menulabs_app` password of `dev` was pasted into the Claude chat.** Claude advised
  changing it; the developer chose to keep it, because `dev` holds only test data. It must
  not be used in any other environment.

### Step 6 — Written down
Notes: (2026-12-30)
- `local-development.md`: the seed's settings, the git-ignored `env.<environment>` files, and
  a new section with the steps for a new environment's database, in bash and PowerShell.
- `devops.md` (Secrets & Configuration), `infrastructure.md` (five open questions answered or
  narrowed) and ADR-0036 (its three open questions answered).
- "The seed never runs on AWS" is gone from `local-development.md` and `nest-dev.md`.

## Deviations
- **Step 1 — the settings are read in a file of their own**, `prisma/seed-settings.ts`, not
  in `seed.ts`: the tests' global setup needs their names, and loading `seed.ts` there
  would load the generated database client.
- **Step 1, changed in review — the seed upserts on fixed ids** (developer's decision,
  2026-12-30). Review found that a changed domain setting left a half-made second MenuLabs,
  a changed email added a second owner, and an email with capitals stopped the seed half
  way. Now the partner, domain, company, restaurant, owner and the owner's role have fixed
  ids — the ones `dev` already had, so it needs no reset — and are written in one
  transaction. The password setting is applied on every run. A local database seeded before
  this needs one `prisma migrate reset`. Files: `seed.ts`, `seed.spec.ts` (one test
  rewritten, one new), `local-development.md`. Checked: lint, typecheck, the 25 integration
  tests that use the seed, and the real seed run on a throwaway database.
  In the test phase the developer ran it on `dev`: the same six rows with the same ids, the
  email and password as set.
- **Test — the integration suite ran through a temporary Jest config** against throwaway
  `postgres:18` containers in WSL, as in step 1: 741 tests in 74 files passed, and 363 unit
  tests. `yarn nx integration-test backend` itself was not run on this machine.
- **Step 3 — the command runs in the Ubuntu (WSL) terminal**, not Git Bash: on this machine
  Docker is only there. One line is added before it, which removes Windows line endings from
  `env.dev`.
- **Step 4 — the commands ran in PowerShell**, at the developer's request, not Git Bash. The
  same two Prisma commands; only the loading of `env.dev` differs.
- **Step 6 — `nest-dev.md` was changed too**, which the plan did not name: it also said the
  seed never runs on AWS.
- **Step 3 — the database on `dev` is `neondb`**, Neon's default, not `menulabs`: Neon did not
  ask for a name when the project was made, and the developer chose to keep it
  (2026-12-30). Nothing in the code or the migrations depends on the name.

## Open issues
None.
