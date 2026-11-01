---
story: ML-0004
started: 2026-11-01
last_updated: 2026-11-01
---

# Report: ML-0004 Request context resolved from the address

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
| 2 | The header setting and the hostname helpers | ✅ | — |
| 3 | Resolving a scope from an address | — | — |
| 4 | The middleware, on every route | — | — |

_Implemented = Claude completed code generation for this step._
_Verified = developer reviewed, ran checks, and confirmed the step is done._

## Step notes

### Step 1 — Record the decisions
Notes: No acceptance criterion — docs only, so no tests.
- `nest-dev.md`: Project & Module Structure — `src/common/` and its rule, calls across
  modules through exports (closes "where a cross-module call is allowed"). Multi-Tenancy
  Scoping — now Decided: middleware on every route, scope from the request-host header
  only (`REQUEST_HOST_HEADER`), 404 and the route never runs. Error Handling — partly
  decided: built-in exceptions, default body, 404 not 403 for an unresolved address.
  Testing — HTTP tests with supertest and a test-only controller, status and body
  (closes the open API-test question).
- `infrastructure.md`: two open questions — the load balancer's health check without
  the header, and caching the domain lookup before the first deploy.
- Links in both files checked.
- Added at the developer's go-ahead, after the step was shown: Services / Providers — now
  Decided: one service per module, named after it (`DomainService`).

### Step 2 — The header setting and the hostname helpers
Notes: No acceptance criterion of its own — groundwork for AC1–AC3.
- `code/backend/.env`: `REQUEST_HOST_HEADER=x-request-host`. `validateSettings` requires
  it beside `DATABASE_URL`. The integration tests' global setup copies it from `.env`
  into the environment, like the database settings — without that, every integration
  test's module would now fail validation.
- `src/common/hostname.ts`: `normalizeHostname` (trim, lower case, drop a trailing
  `:port`) and `splitFirstLabel` (`null` when there is no label on both sides of the
  first dot).
- `devops.md`: the backend container needs `REQUEST_HOST_HEADER` too.
- Tests — unit: `tests/unit/common/hostname.spec.ts` (letter case, port, spaces; the
  split of a subdomain and of a deeper name; four names with nothing to split);
  `tests/unit/config/configuration.spec.ts` rewritten for two required settings (each
  missing, each empty, both missing named at once).
- Checked by Claude, 2026-11-01: `lint`, `typecheck`, `build`, `test` (36) pass;
  `integration-test` (6 suites, 25) pass; Prettier clean. The built API answers
  `/api` with `.env`, and stops with "Missing required settings: REQUEST_HOST_HEADER"
  without it.

### Step 3 — Resolving a scope from an address
Notes:

### Step 4 — The middleware, on every route
Notes:

## Deviations
_None yet._ <!-- deviations from the plan, story, or (if any) parent spec -->

## Open issues
_None yet._
<!-- If a phase is blocked, it is marked 🚫 above and a "Blocked on: <what>" line sits
     here, so a later session resumes waiting on the human instead of re-attempting
     the work. -->
