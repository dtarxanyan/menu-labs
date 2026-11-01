---
story: ML-0006
spec: SPEC-0001
started: 2026-11-01
last_updated: 2026-11-01
---

# Report: ML-0006 Restaurant sign-up in the API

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
| 1 | Record the patterns | ✅ | ✅ |
| 2 | One shape for every answer | ✅ | — |
| 3 | Unit of work | — | — |
| 4 | Migration: identities, restaurant staff, one-time codes | — | — |
| 5 | Slug and `RestaurantService.createRestaurant` | — | — |
| 6 | Staff module | — | — |
| 7 | Auth building blocks | — | — |
| 8 | `POST /api/auth/sign-up` | — | — |

_Implemented = Claude completed code generation for this step._
_Verified = developer reviewed, ran checks, and confirmed the step is done._

## Step notes

### Step 1 — Record the patterns
Notes: `nest-dev.md` — Request Handling & Validation, Controllers, Serialization and
Error Handling moved from TBD / partly decided to decided; the unit of work added under
Multi-Tenancy Scoping (replaces "decided when first needed"); enums under Migrations;
unique violations turned into the module's `ApiError` under Data Access. Docs only, no
tests — the step's `AC:` line is empty.

### Step 2 — One shape for every answer
Notes:
- **Added:**
  - `class-validator` 0.15.1 and `class-transformer` 0.5.1, pinned exactly;
  - in `src/common/`: `SuccessResponse`, `ErrorResponse`, `ApiError` with `NotFoundError`,
    `UnauthorizedError` and `ValidationFailedError`, `ApiErrorFilter`,
    `createValidationPipe`, and `@MatchesProperty`;
  - the filter and the pipe are registered as `APP_FILTER` and `APP_PIPE` in `AppModule`.
- **Changed:** the middleware and the guard throw the new errors. The existing 404 and
  401 tests now check the body as well.
- **The filter replies through `HttpAdapterHost`**, so it does not depend on Express.
- **Tests:**
  - unit: `validation.pipe.spec.ts` (7) and `matches-property.decorator.spec.ts` (5);
  - integration: `api-error.filter.spec.ts` (5).
  - Unit 83 and integration 50, all green. Lint, typecheck, build and Prettier are clean.

### Step 3 — Unit of work
Notes:

### Step 4 — Migration: identities, restaurant staff, one-time codes
Notes:

### Step 5 — Slug and `RestaurantService.createRestaurant`
Notes:

### Step 6 — Staff module
Notes:

### Step 7 — Auth building blocks
Notes:

### Step 8 — `POST /api/auth/sign-up`
Notes:

## Deviations
- **Step 2 — `@MinLength` + `@MaxLength` instead of `@Length(8, 128)`.** The plan named
  `@Length`, but it fails with one constraint name (`isLength`) for both ends, so the
  code could not tell `tooShort` from `tooLong`. Recorded in `nest-dev.md`, together with
  "a missing field gives only `required`". <!-- deviations from the plan, story, or (if any) parent spec -->

## Open issues
_None yet._
<!-- If a phase is blocked, it is marked 🚫 above and a "Blocked on: <what>" line sits
     here, so a later session resumes waiting on the human instead of re-attempting
     the work. -->
