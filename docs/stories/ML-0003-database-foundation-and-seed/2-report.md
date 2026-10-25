---
story: ML-0003
started: 2026-10-25
last_updated: 2026-10-25
---

# Report: ML-0003 Database foundation, isolation policies and the MenuLabs seed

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
| 1 | Record the decisions | ✅ | ✅ |
| 2 | Credentials in `.env`, and the app role | ✅ | ✅ |
| 3 | Test layout and the integration-test runner | ✅ | ✅ |
| 4 | Prisma, schema, and the first migration | — | — |
| 5 | The seed | — | — |
| 6 | Config, scope context, and the scoping extension | — | — |
| 7 | Domain and restaurant repositories | — | — |

_Implemented = Claude completed code generation for this step._
_Verified = developer reviewed, ran checks, and confirmed the step is done._

## Step notes

### Step 1 — Record the decisions
Notes: No acceptance criterion — docs only, so no tests.
- `nest-dev.md`: Project & Module Structure (modules and file names), Data Access / ORM
  (repository shape, raw SQL, Prisma outside the app), Multi-Tenancy Scoping (partly —
  `AsyncLocalStorage`, the extension's behaviour, `scoped-models.ts`; the request-lifecycle
  and HTTP-status questions stay open for ML-0004), Migrations (all), Testing (all but the
  API-response question).
- `react-dev.md`: Testing — where tests live.
- `CLAUDE.md`: Naming — the database exception (`snake_case`, mapped by Prisma).
- `local-development.md`: two database roles, the first-start script, the one-time
  `down -v`; new Configuration section (`code/backend/.env`, `.env.*` ignored, migrate and
  seed commands). The credentials bullet and two open questions (environment values,
  seed data) removed.
- `data-model.md`: the three tables, their classes, columns and rules.
- `infrastructure.md`: two open questions — `menulabs_app` on RDS, Docker for
  integration tests in CI.

### Step 2 — Credentials in `.env`, and the app role
Notes: Covers the local half of AC3 — checked by command; the automated test for AC3
comes in Step 4, with the migration's grants.
- New `code/backend/.env` (all database credentials, local values, committed);
  `compose.yaml` reads it with `env_file`, and mounts the new
  `compose/postgres/create-app-role.sh` (executable) into the first-start folder;
  `.gitignore` ignores `.env.*`.
- The script passes the role name and password to `psql` as variables (`:"appUser"`,
  `:'appPassword'`), so they are quoted by `psql` rather than pasted into SQL.
- Checked by Claude, 2026-10-25: `docker compose config` valid; `down -v` then `up`; the
  entrypoint ran the script (`CREATE ROLE`); `menulabs_app` — superuser `f`, bypassrls
  `f`, createdb `f`, createrole `f`, login `t`; logs in over TCP with its password; cannot
  create a table (`permission denied for schema public`) — its rights come only from
  grants; `.env.dev` and `code/backend/.env.stage` ignored, `code/backend/.env` not.

### Step 3 — Test layout and the integration-test runner
Notes: The runner for AC1–AC7. Also covers AC3, earlier than planned (see below).
- The two generated specs moved to `tests/unit/app/` (`git mv`), imports pointing at
  `../../../src/app/…`. `jest.config.cts` matches `tests/unit/` only; new
  `jest.integration.config.cts` matches `tests/integration/`, with a global setup and
  teardown and a 30 s test timeout. `tsconfig.spec.json` includes `tests/**/*.ts`. New
  `integration-test` target in `code/backend/package.json`: `nx:run-commands` running
  `jest --config jest.integration.config.cts` in the project folder, not cached. First
  written with `@nx/jest:jest`, which Nx reported as deprecated (removed in Nx 24) when
  the developer ran it; switched the same day.
- `tests/support/test-database.ts` starts `postgres:18` with Testcontainers, copies in
  `compose/postgres/create-app-role.sh`, and sets `DATABASE_URL` and
  `MIGRATION_DATABASE_URL` for the test workers. Credentials are **parsed** from
  `code/backend/.env` (`util.parseEnv`), not loaded, so nothing can point a test at the
  local database; a missing setting throws.
- Added: root dev dependencies `testcontainers` and `@testcontainers/postgresql`
  `^12.2.1`, `@types/pg` `^8.23.1`; `pg` `^8.23.1` as a backend dependency — planned for
  Step 4, needed now by the role test. Yarn also added `@types/pg` to the backend's
  devDependencies on its own; removed, it lives at the root.
- **AC3's test is written here, not in Step 4**: `tests/integration/database/app-role.spec.ts`
  — `menulabs_app` is neither superuser nor `BYPASSRLS`; `DATABASE_URL` connects as it;
  it cannot create a table. The plan had no integration test in this step, and Jest does
  not run a global setup when there is nothing to run.
- Checked by Claude, 2026-10-25: `nx test backend` — 2 suites, 2 tests pass;
  `nx integration-test backend` — 1 suite, 3 tests pass, the container is stopped after;
  `lint`, `typecheck`, `build` pass; a deliberate type error in `tests/unit/` fails
  `typecheck`, so tests are type-checked.
- Seen once, not reproduced in six runs after: `typecheck` failed with TS6305 ("output
  file has not been built from source") for the moved specs. Likely cause: `tsc --build`
  (typecheck) and webpack (`build`, `output.clean: true`) both write to
  `code/backend/dist/`, so a build can delete declarations a typecheck relies on. Set up
  that way since ML-0001; not changed here.

### Step 4 — Prisma, schema, and the first migration
Notes:

### Step 5 — The seed
Notes:

### Step 6 — Config, scope context, and the scoping extension
Notes:

### Step 7 — Domain and restaurant repositories
Notes:

## Deviations
<!-- deviations from the plan, story, or (if any) parent spec -->
- **A description for every backend module** (developer's request, 2026-10-25, after
  Step 1). Not in the plan. New: `docs/architecture/modules/` — one folder per module
  with a `README.md`, an index `modules/README.md`, and
  `.claude/templates/module-template.md`. The rule is in `nest-dev.md` (Project & Module
  Structure); `/review` and `/document` check it; `docs/README.md` and `CLAUDE.md` list
  the folder and the template. Consequence for the plan: Step 6 also writes
  `modules/database/README.md`, Step 7 `modules/domain/README.md` and
  `modules/restaurant/README.md`.
- **`/review` and `/document` check the docs that describe code** (developer's request,
  2026-10-25). `/review` has a new category, "Docs written with the code" — modules and
  their template rules, tables in `data-model.md`, endpoints in `api-contracts.md`,
  `local-development.md`, patterns, links in changed docs, the roadmap link — and reads
  `modules/` and the template among its standards. `/document` writes a missing module
  description or updates a stale one (with the developer's agreement), and treats
  `modules/` like the other docs that describe what was built: the code is
  authoritative.

## Open issues
_None yet._
<!-- If a phase is blocked, it is marked 🚫 above and a "Blocked on: <what>" line sits
     here, so a later session resumes waiting on the human instead of re-attempting
     the work. -->
