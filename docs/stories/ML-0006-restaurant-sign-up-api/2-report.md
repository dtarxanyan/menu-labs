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
| 2 | One shape for every answer | ✅ | ✅ |
| 3 | Unit of work | ✅ | — |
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
- **`PrismaService`:**
  - `client` is now a getter: inside a unit of work it returns the transaction's client;
  - new `runInTransaction` keeps the transaction client in an `AsyncLocalStorage`, and a
    call inside an open one joins it.
- **The scoping extension** takes a `currentTransaction` function. Inside a transaction
  it runs both `set_config(…, true)` calls on it and then the query, with no batch
  transaction of its own.
- **`TransactionService.run`** is exported by `DatabaseModule`.
- **The risk named in the plan is cleared.** Against Postgres, as `menulabs_app`:
  - a row written in the unit of work is invisible to another connection until the
    commit, and visible to a scoped read inside it, through both the filter and RLS;
  - `current_setting` inside the transaction follows each statement's scope.
- **The client type is not `any`** — checked with a throwaway type probe that was then
  deleted.
- **Added to `nest-dev.md` and the database module description:** statements inside a
  unit of work are awaited one after another, never with `Promise.all`, because they
  share one connection.
- **Tests:** `tests/integration/database/transaction.service.spec.ts` (7) — commit,
  rollback, statements inside the transaction, the scope changing between statements, the
  RLS setting per statement, a nested call joining, and statements outside unchanged.
  Integration 57 and unit 83, all green. Lint, typecheck and build are clean.
- **Found for Step 5:** Prisma's types ask for `partnerId` on a scoped `create`, which
  the extension sets from the scope. The test casts its input. Application code needs a
  rule — to be asked before Step 5.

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
