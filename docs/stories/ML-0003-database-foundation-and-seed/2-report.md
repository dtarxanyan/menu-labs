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
| 2 | Credentials in `.env`, and the app role | — | — |
| 3 | Test layout and the integration-test runner | — | — |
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
Notes:

### Step 3 — Test layout and the integration-test runner
Notes:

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
