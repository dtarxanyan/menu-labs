---
story: ML-0012
started: 2026-11-14
last_updated: 2026-11-14
---

# Report: ML-0012 Secrets out of git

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
| 1 | Move the files and ignore `.env` | ✅ | ✅ |
| 2 | The backend's tests read `.env.example` | ✅ | ✅ |
| 3 | Docs | ✅ | ✅ |

_Implemented = Claude completed code generation for this step._
_Verified = developer reviewed, ran checks, and confirmed the step is done._

## Step notes

### Step 1 — Move the files and ignore `.env`
Notes: both files moved with `git mv`, values untouched (not read). `.gitignore` now ignores
`**/.env` and `**/.env.*` except `!**/.env.example`; checked with `git check-ignore` — `.env`
in every app and `.env.local` ignored, `.env.example` not. No automated test: the criteria
are git and startup checks, and the missing-setting stop (AC3) is already covered by the
API's settings tests and `partners`' `stop-without-settings` tests.

### Step 2 — The backend's tests read `.env.example`
Notes: `startTestDatabase` parses `code/backend/.env.example` (constant
`localSettingsExample`); its comments, its error message and five test files' comments name
that file. The integration suite itself is the check: 32 suites, 222 tests pass; the unit
suite, 14 suites, 181 tests.

### Step 3 — Docs
Notes: `local-development.md` gets a section on `.env` files — copy the examples on a
fresh clone, add a new setting to both, no fallback for `prisma generate` — and the
backend and `partners` sections no longer say the file is committed; the backend's tests
read the example. `react-dev.md` (Settings in the Next apps), `devops.md` (Container
Images) and the `compose.yaml` comment follow. No test: documentation only.

## Deviations
<!-- deviations from the plan, story, or (if any) parent spec -->
- **Step 2's check "the suite still passes with `code/backend/.env` renamed away" is
  dropped** (2026-11-14, the developer's choice). The tests no longer need `.env`, but Nx
  runs `prisma generate` before them, and `prisma.config.ts` takes
  `MIGRATION_DATABASE_URL` from `.env` only. The developer chose not to let Prisma fall
  back to `.env.example`: a missing setting should fail, not be quietly replaced by local
  values. A machine — or a CI job — copies `.env.example` to `.env` first, as
  `local-development.md` says.

## Open issues
- **Test (2026-11-14): AC1, AC2 and AC4 have no automated test.** AC3 is covered by the
  existing settings tests (`code/backend/tests/unit/config/configuration.spec.ts`,
  `code/partners/tests/unit/settings/stop-without-settings.spec.ts`). AC1 and AC4 were
  checked by hand with `git ls-files` and `git status` (both as expected), AC2 by the
  developer starting the apps in step 1.

  **Resolved 2026-11-14:** the developer accepted the command checks for these git and
  setup criteria; no automated test is added.
<!-- If a phase is blocked, it is marked 🚫 above and a "Blocked on: <what>" line sits
     here, so a later session resumes waiting on the human instead of re-attempting
     the work. -->
