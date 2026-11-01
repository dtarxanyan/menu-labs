---
story: ML-0005
spec: SPEC-0001
started: 2026-11-01
last_updated: 2026-11-01
---

# Report: ML-0005 The API closed by default, and the auth module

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
| 2 | Remove the starter route | — | — |
| 3 | The auth module and `SignedInGuard` | — | — |
| 4 | The route walker and the closed-by-default test | — | — |

_Implemented = Claude completed code generation for this step._
_Verified = developer reviewed, ran checks, and confirmed the step is done._

## Step notes

### Step 1 — Record the decisions
Notes: No acceptance criterion — docs only, so no tests.
- `nest-dev.md`, Permission / Role System — now partly decided: the global
  `SignedInGuard` (`APP_GUARD`), the kinds of address, 401, the public list as a provider
  with entries `{ controller, method, publicOn }` and why there is no `@Public()`
  decorator; roles left open until staff invites.
- `nest-dev.md`, Testing — the closed-by-default test, `listRoutes` on `DiscoveryService`,
  and the walker's own test.
- `nest-dev.md`, Project & Module Structure — at the developer's request, "one Nest
  module per table" is removed everywhere (the rule itself, the folder named after the
  table, and its mention under Services); folders are named in the singular, `src/auth/`
  among them.
- Links checked.

### Step 2 — Remove the starter route
Notes:

### Step 3 — The auth module and `SignedInGuard`
Notes:

### Step 4 — The route walker and the closed-by-default test
Notes:

## Deviations
_None yet._ <!-- deviations from the plan, story, or (if any) parent spec -->

## Open issues
_None yet._
<!-- If a phase is blocked, it is marked 🚫 above and a "Blocked on: <what>" line sits
     here, so a later session resumes waiting on the human instead of re-attempting
     the work. -->
