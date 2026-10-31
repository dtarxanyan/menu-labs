---
story: ML-0003
started: 2026-10-25
last_updated: 2026-10-31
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
| Implement | ✅ |
| Review | ✅ |
| Test | ✅ |
| Document | ✅ |

_⏳ = current phase · ✅ = complete · — = not started · 🚫 = blocked (see Open issues)_

## Plan steps

| Step | Title | Implemented | Verified |
|------|-------|:-----------:|:-------:|
| 1 | Record the decisions | ✅ | ✅ |
| 2 | Credentials in `.env`, and the app role | ✅ | ✅ |
| 3 | Test layout and the integration-test runner | ✅ | ✅ |
| 4 | Prisma, schema, and the first migration | ✅ | ✅ |
| 5 | The seed | ✅ | ✅ |
| 6 | Config, scope context, and the scoping extension | ✅ | ✅ |
| 7 | Domain and restaurant repositories | ✅ | ✅ |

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
Notes: Covers AC1 (AC3's test came in Step 3).
- Added, pinned exactly: `@prisma/client` and `@prisma/adapter-pg` `7.10.1` (backend
  dependencies); `prisma` `7.10.1` (backend devDependency — first added at the root, but
  Yarn 4 runs a workspace's commands only from its own dependencies, so
  `yarn workspace backend prisma …` failed until it moved).
- `code/backend/prisma.config.ts` — loads `code/backend/.env` with
  `process.loadEnvFile`, which never overrides a setting already set (checked), so the
  tests' own `MIGRATION_DATABASE_URL` wins; the datasource is the owner's URL.
- `prisma/schema.prisma` — the three models; generator `prisma-client`, CommonJS, output
  `src/generated/prisma` (git-, Prettier- and ESLint-ignored). Timestamps are
  `timestamptz`.
- Migration `20261025180001_create_partners_domains_restaurants` — generated with
  `--create-only`, then the hand-written part appended: RLS enabled and forced on
  `partners` and `restaurants`; `partners_own_partner`; the self-scoping
  `restaurants_own_partner_and_restaurant` from ADR-0010; grants. Settings are read with
  `current_setting(…, true)` and `NULLIF(…, '')`, so an unset setting matches no row
  rather than raising — the fail-closed behaviour AC6 asks for.
- New Nx target `prisma-generate` (cached on `schema.prisma`); `build`, `typecheck`,
  `test` and `integration-test` depend on it. The test database's global setup runs
  `prisma migrate deploy`.
- Tests (`tests/integration/database/schema.spec.ts`): the three tables exist; RLS
  enabled and forced on `partners` and `restaurants`, off on `domains`; one policy on each
  of the two; the API's role can read `domains` with no partner set; it is refused any
  insert into `domains` and `partners`.
- Checked by Claude, 2026-10-25: `lint`, `typecheck`, `build`, `test` pass, with the
  generated client deleted first (Nx regenerates it); `nx integration-test backend` — 2
  suites, 9 tests pass; `prisma migrate dev` applied the migration to the local database,
  `migrate status` up to date; the local policies and grants match the tests'.
- Generated imports end in `.js` (`./enums.js`). Nothing imports the client yet; whether
  webpack resolves them is checked in Step 6, where the app first imports it.

### Step 5 — The seed
Notes: Covers AC2.
- **`tsx`** `^4.23.15` added as a backend devDependency (developer's choice, 2026-10-25):
  Node 24 runs TypeScript itself but not the generated client — its imports name `./x.js`
  files that are `.ts` on disk (tried; it fails to resolve). Recorded in `nest-dev.md`,
  Migrations.
- `prisma/seed.ts` exports `seedDatabase(prisma)` and runs it only when started directly
  (`require.main === module`). MenuLabs is found by its domain — `partners` has no unique
  column — and created with the domain if missing; Demo Restaurant is upserted on
  `(partner_id, slug)`. `prisma.config.ts` runs it with `tsx prisma/seed.ts`.
- Both Jest configs map `./x.js` imports to `./x` (`moduleNameMapper`), for the same
  reason as `tsx`. `tsconfig.spec.json` now includes `prisma/**/*.ts` and
  `prisma.config.ts`, which the type check requires once a test imports the seed.
- New `tests/support/owner-prisma.ts` — a Prisma client as the owner, for test setup.
- Tests (`tests/integration/prisma/seed.spec.ts`): after one run, MenuLabs has exactly
  `menulabs.localhost` and Demo Restaurant at `demo`; after a second run, still one
  partner, one domain, one restaurant. The test removes its rows after.
- Checked by Claude, 2026-10-25: `yarn workspace backend prisma db seed` twice on the
  local database — one row each in `partners`, `domains`, `restaurants`;
  `nx integration-test backend` — 3 suites, 11 tests pass; with the slug broken on
  purpose, both seed tests fail; `lint`, `typecheck`, `build`, `test` pass.
- Found: on RDS the role that runs the seed cannot be a plain owner — the forced policy on
  `partners` would refuse it. Added to the open questions in `infrastructure.md`.

### Step 6 — Config, scope context, and the scoping extension
Notes: Covers AC6.
- `@nestjs/config` **`^4.0.4`**, not 12: 12.0.1 was installed first, but it is ESM-only
  and made for NestJS 12; Jest could not load it ("Unexpected token 'export'"). 4.x is
  the line for NestJS 11, which this project runs.
- `src/config/configuration.ts` — `validateSettings` requires `DATABASE_URL`;
  `localSettingsFiles` are `code/backend/.env` and `./.env` from the working directory,
  so `.env` is found whether the API starts at the repository root or in
  `code/backend`. A value already in the environment wins.
- `src/database/` — `ScopeContextService` (`AsyncLocalStorage`); `scoped-models.ts`, typed
  over every Prisma model so a new one does not compile unclassified; `scope.extension.ts`
  — `addScopeToArguments` ANDs the scope onto the caller's `where` (never overwrites it),
  sets ownership on creates, scopes both halves of an upsert, and refuses an operation it
  does not know; the extension throws `MissingScopeError` without a scope and runs each
  scoped query in a batch transaction after two `set_config(…, true)` calls;
  `prisma.service.ts`; `database.module.ts`. `AppModule` imports `ConfigModule` (global)
  and `DatabaseModule`.
- **Bug found by the integration test, fixed:** a Prisma query is lazy — it runs when
  awaited — so `runWithScope(scope, () => prisma…findMany())` ran it after the scope had
  ended, and the extension refused it. `runWithScope` now awaits the work inside the scope.
  A unit test with a lazy "thenable" fails on the old code and passes on the new.
- Tests — unit: `validateSettings` (present, missing, empty); `ScopeContextService` (no
  scope outside, scope after an await, lazy work, two concurrent scopes kept apart);
  `addScopeToArguments` (11 cases). Integration (`tests/integration/database/scope.extension.spec.ts`):
  the API's role reads no restaurant with no partner set although the row exists (AC6);
  application code reading `restaurants` with no scope gets `MissingScopeError`; a scoped
  read returns the partner's own restaurant through the transaction and the policy; the
  domain lookup reads with no scope. New helpers: `tests/support/test-data.ts`
  (`createTestPartner`, `createTestRestaurant`, `removeTestPartner` — unique names per
  call) and `tests/support/database-module.ts` (the real `DatabaseModule` with
  `ignoreEnvFile`, so a test can never read `.env`).
- `docs/architecture/modules/database/README.md` written and listed in the index;
  `devops.md` says the backend container needs `DATABASE_URL`.
- Checked by Claude, 2026-10-30: `lint`, `typecheck`, `build`, `test` (20),
  `integration-test` (15) pass; the built API answers `/api` with settings from `.env`,
  and stops with "Missing required settings: DATABASE_URL" without one; the image builds,
  stops the same way without `DATABASE_URL`, answers with it, resolves the Prisma
  runtime, and reaches the local database as `menulabs_app`. No endpoint queries through
  Prisma yet, so a scoped query inside the container is first exercised by ML-0004.

### Step 7 — Domain and restaurant repositories
Notes: Covers AC4, AC5, AC7.
- `src/domain/` — `DomainRepository` + `domainRepositoryToken`, `PrismaDomainRepository`
  (`findPartnerIdByHostname`), `DomainModule`. `src/restaurant/` — `RestaurantRepository`
  + `restaurantRepositoryToken`, `PrismaRestaurantRepository` (`listRestaurants`, ordered
  by name, no filter of its own), `RestaurantModule`. Neither module is imported by
  `AppModule` yet — nothing uses them until ML-0004.
- Module descriptions `modules/domain/README.md` and `modules/restaurant/README.md`,
  listed in the index; their links checked.
- New helper `tests/support/api-role-sql.ts` — plain `pg` as `menulabs_app`, the two
  settings set per transaction like the extension does, so only the policy decides.
- Tests — `tests/integration/restaurant/prisma-restaurant.repository.spec.ts` (partner A
  with two restaurants, partner B with one): AC4 through the repository and through raw
  SQL; AC5 through the repository and through raw SQL; naming partner B's restaurant
  while scoped to partner A returns nothing, both ways; a restaurant created in B's scope
  is stored with B's `partner_id` even when the caller passes A's.
  `tests/integration/domain/prisma-domain.repository.spec.ts`: AC7 — `menulabs.localhost`
  resolves to the seeded MenuLabs with no scope set; an unknown host returns `null`.
- Each "through the repository" test passes through both layers at once, so on its own
  it cannot show which layer did the work. The application layer alone is proven by the
  `addScopeToArguments` unit tests; the database layer alone by the raw-SQL tests.
- Checked by Claude, 2026-10-30: `lint`, `typecheck`, `build`, `test` (20),
  `integration-test` (6 suites, 23 tests) pass.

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
- **Step 4 — `domains` has `updated_at` too.** The planning answer listed `created_at`
  only for `domains`, while the rule accepted with it says every table has both; the rule
  was followed.
- **Step 4 — no separate index on `restaurants.partner_id`.** The plan listed one; the
  unique index on `(partner_id, slug)` starts with `partner_id` and already serves every
  lookup by partner, so a second index would only cost writes.
- **Step 6 — `Partner` is in `scoped-models.ts`.** The plan listed only `Restaurant` and
  `Domain`. But `partners` has its own policy (approval 2), so a read of it outside the
  scoped transaction would always return nothing; it is scoped like the rest, narrowed to
  `id = partnerId`.
- **Step 7 — integration test files run one at a time** (`maxWorkers: 1`). Planning
  approval 7 relied on each test making its own data, but AC7 needs the fixed row
  `menulabs.localhost`, which the seed test also creates and removes; run together the two
  files would collide on it. The whole run still takes a few seconds.
- **Step 7 — the "create stores the scope's partner" test calls `prisma.client` directly**,
  not a repository: the plan's repository has no create method, and none is needed by
  this story's criteria. The test checks the scoping extension, which is what it is
  about.

- **Review (2026-10-31) — nine findings, all fixed at the developer's request.** No
  critical findings. Code changed after Steps 2–7 were verified:
  1. HIGH — `.gitignore` said only `code/backend/.env` is committed, but ignored only
     `.env.*`; a `.env` anywhere else would have been committed. Now `**/.env`,
     `!code/backend/.env`, `.env.*`; checked with `git check-ignore`. (Step 2)
  2. MEDIUM — an update could set `partnerId` at the application layer; only the policy
     stopped it. The extension now refuses `update`, `updateMany`, `updateManyAndReturn`
     and the update half of `upsert` when they set `partnerId`, `partner`,
     `restaurantId` or `restaurant`. Five unit tests. (Step 6)
  3. MEDIUM — hostnames were case-sensitive: `MenuLabs.localhost` missed MenuLabs and
     could be stored beside `menulabs.localhost`. New migration
     `20261031071401_require_lowercase_domain_hostnames` (a `CHECK`, written by hand —
     `schema.prisma` cannot express it); `findPartnerIdByHostname` lowercases its input.
     Two integration tests. Data model and the domain module's description updated.
     (Steps 4, 7)
  4. MEDIUM — the application filter covers top-level operations only; nested relation
     reads and writes and a caller's `$transaction` rely on the policy alone, and nothing
     said so. Written as limits in `nest-dev.md` (Multi-Tenancy Scoping) and the database
     module's description: not used in application code until a pattern exists. Docs only.
  5. MEDIUM — `nest-dev.md` Testing did not say integration files run one at a time, or
     why. Added. Docs only.
  6. LOW — the roadmap still showed item 1 as Not started. Now In progress.
  7. LOW — the glossary had no "Domain", the name of a module. Added, one sentence.
  8. LOW — `CLAUDE.md`'s project structure did not list the new root `compose/`. Added.
  9. MEDIUM — found while checking the fixes: the TS6305 type-check failure seen once in
     Step 3 came back. Cause confirmed: `tsconfig.app.json` wrote `tsc`'s output to
     `dist/`, which webpack empties on every build, so a build running beside a type check
     deleted its declarations. `outDir` and `tsBuildInfoFile` now point at
     `out-tsc/app/` (git-ignored); `dist/` holds only webpack's output. Three full
     `lint typecheck build test` runs after: no type errors. (Step 3)

  Checked by Claude, 2026-10-31, after all nine: `lint`, `typecheck`, `build`, `test`
  (25) pass; the new migration applied to the local database with `prisma migrate dev`
  (the `domains_hostname_lowercase` constraint is there, `migrate status` up to date);
  `integration-test` — 6 suites, 25 tests pass. Prisma's CLI prints an "update
  available" banner pointing at `prisma@latest`, which is Prisma 8's release candidate;
  ignored — the version stays pinned at 7.10.1 (`nest-dev.md`, Migrations).

- **Document (2026-10-31) — three docs gaps, all fixed at the developer's request.**
  1. `data-model.md` said the restaurant staff table was "Built"; no such table exists.
     Now "Not built yet". The error predates this story.
  2. ADR-0012 still listed "whether a partner may have more than one domain" as open;
     this story settled it (several). Marked settled, linked to the data model; the
     decision itself is unchanged.
  3. `code/backend/tests/support/test-data.ts:4` said unique names keep "test files
     running at the same time" apart, but integration files run one at a time since
     Step 7. The comment now gives the reason that still holds — rows left by a failed
     test never clash with the next one. A code change the document phase may not make;
     the developer allowed it directly (one comment line, no new step).

## Open issues
_None._
<!-- If a phase is blocked, it is marked 🚫 above and a "Blocked on: <what>" line sits
     here, so a later session resumes waiting on the human instead of re-attempting
     the work. -->
