---
story: ML-0007
spec: SPEC-0001
started: 2026-11-10
last_updated: 2026-11-10
---

# Report: ML-0007 Staff sign-in and tokens in the API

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
| 1 | The settings | ✅ | — |
| 2 | The tables | — | — |
| 3 | Cookies, redirects, secrets and passwords | — | — |
| 4 | Access and companies in `rbac` and `restaurant` | — | — |
| 5 | Sign-up starts a session; sign-in | — | — |
| 6 | The SSO endpoint | — | — |
| 7 | Exchange, the guard and the session endpoint | — | — |

_Implemented = Claude completed code generation for this step._
_Verified = developer reviewed, ran checks, and confirmed the step is done._

## Step notes

### Step 1 — The settings
Notes:
- `configuration.ts`: seven new required settings with their checks — the two partner
  templates need `{partnerAddress}` (new constant `partnerAddressPlaceholder`); the four
  lifetimes and limits a whole number above 0; `SECURE_COOKIES` only `true` or `false`.
  `requiredSettings` is exported, so the tests' environment and the settings test take
  the list from the code instead of copying it (`nest-dev.md`, Constants and Settings).
- `code/backend/.env` and `.claude/local-development.md`: the values and what each is for.
- `tests/support/test-database.ts`: every required setting but `DATABASE_URL` copied from
  `.env` in one loop.
- `tests/unit/config/configuration.spec.ts`: every setting missing or empty stops the API;
  bad numbers, a bad `SECURE_COOKIES` and a template without its placeholder are refused;
  `SECURE_COOKIES=true` is accepted.
- The built API starts with the local `.env`; with `SECURE_COOKIES=yes` it stops with
  "Invalid settings: SECURE_COOKIES must be true or false".
- Unit and integration suites, lint and typecheck green.

### Step 2 — The tables
Notes:

### Step 3 — Cookies, redirects, secrets and passwords
Notes:

### Step 4 — Access and companies in `rbac` and `restaurant`
Notes:

### Step 5 — Sign-up starts a session; sign-in
Notes:

### Step 6 — The SSO endpoint
Notes:

### Step 7 — Exchange, the guard and the session endpoint
Notes:

## Deviations
_None yet._ <!-- deviations from the plan, story, or (if any) parent spec -->

## Open issues
_None yet._
<!-- If a phase is blocked, it is marked 🚫 above and a "Blocked on: <what>" line sits
     here, so a later session resumes waiting on the human instead of re-attempting
     the work. -->
