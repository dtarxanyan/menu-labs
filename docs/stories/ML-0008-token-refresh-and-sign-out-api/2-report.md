---
story: ML-0008
spec: SPEC-0001
started: 2026-11-10
last_updated: 2026-11-10
---

# Report: ML-0008 Token refresh and sign-out in the API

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
| 1 | The grace setting | ✅ | — |
| 2 | Repositories and the partner's address | — | — |
| 3 | Refresh in the guard | — | — |
| 4 | Sign-out and the sign-in address | — | — |

_Implemented = Claude completed code generation for this step._
_Verified = developer reviewed, ran checks, and confirmed the step is done._

## Step notes

### Step 1 — The grace setting
Notes:
- `REFRESH_REUSE_GRACE_SECONDS` required, a whole number above 0, in `configuration.ts`;
  `30` in `code/backend/.env` with why; described in `.claude/local-development.md`. The
  integration tests' environment takes it from the list in the code.
- `tests/unit/config/configuration.spec.ts`: missing or empty stops the API; not a whole
  number above 0 is refused.
- The rebuilt API starts with the local `.env`; with `REFRESH_REUSE_GRACE_SECONDS=0` it
  stops with "Invalid settings: … must be a whole number above 0".
- Unit 168, integration 198; lint and typecheck green.

### Step 2 — Repositories and the partner's address
Notes:

### Step 3 — Refresh in the guard
Notes:

### Step 4 — Sign-out and the sign-in address
Notes:

## Deviations
_None yet._ <!-- deviations from the plan, story, or (if any) parent spec -->

## Open issues
_None yet._
<!-- If a phase is blocked, it is marked 🚫 above and a "Blocked on:" line sits
     here, so a later session resumes waiting on the human instead of re-attempting
     the work. -->
