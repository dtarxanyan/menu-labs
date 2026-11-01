---
story: ML-0006
spec: SPEC-0001
started: 2026-11-01
last_updated: 2026-11-02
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
| Implement | ✅ |
| Review | ✅ |
| Test | ✅ |
| Document | ✅ |

_⏳ = current phase · ✅ = complete · — = not started · 🚫 = blocked (see Open issues)_

## Plan steps

| Step | Title | Implemented | Verified |
|------|-------|:-----------:|:-------:|
| 1 | Record the patterns | ✅ | ✅ |
| 2 | One shape for every answer | ✅ | ✅ |
| 3 | Unit of work | ✅ | ✅ |
| 4 | Migration: identities, restaurant staff, one-time codes | ✅ | ✅ |
| 5 | Slug and `RestaurantService.createRestaurant` | ✅ | ✅ |
| 6 | Staff module | ✅ | ✅ |
| 7 | Auth building blocks | ✅ | ✅ |
| 8 | `POST /api/auth/sign-up` | ✅ | ✅ |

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
- **Migration** `20261101193019_create_identities_restaurant_staff_one_time_codes`.
  Generated with `migrate dev --create-only` and not applied to the local database; the
  hand-written part follows it:
  - the CHECK that `identities.email` is in lower case;
  - RLS `ENABLE` + `FORCE` on `restaurant_staff`, with a policy on both settings;
  - `SELECT` and `INSERT` on the three tables for `menulabs_app`.
- **`schema.prisma`:**
  - models `Identity`, `RestaurantStaff` and `OneTimeCode`, and the enum
    `RestaurantStaffRole`;
  - back-relations on `Partner` and `Restaurant`;
  - the `slug` comment fixed to `demo.menulabs.localhost`.
- **Indexes the plan did not list:** on the foreign keys `restaurant_staff.restaurant_id`
  and `.identity_id`, and on `one_time_codes.identity_id` and `.restaurant_id`, so a
  lookup or a delete through them does not scan the table.
- **`scopeRules`:** `Identity` and `OneTimeCode` are `platform`, `RestaurantStaff` is
  `restaurantOwned`.
- **`removeTestPartner`** also removes the partner's codes, its staff, and their
  identities.
- **`data-model.md`:** the built tables, with their columns.
- **Tests:**
  - new `tests/integration/database/sign-up-tables.spec.ts` (9) — the tables and enum;
    RLS only on staff; grants exactly `SELECT`/`INSERT`; no staff without both settings;
    only the restaurant's own staff; a write for another restaurant refused by RLS; one
    account per identity per partner; the lower-case CHECK; unique email;
  - `schema.spec.ts` now checks the first migration's tables and policies, not the whole
    list.
  - Integration 66, all green.

### Step 5 — Slug and `RestaurantService.createRestaurant`
Notes:
- **Migration** `20261101194409_default_owner_columns_to_the_scope` sets the context
  defaults on `restaurants.partner_id`, `restaurant_staff.partner_id` and
  `restaurant_staff.restaurant_id`. To check for drift, every migration was applied to a
  temporary database, `menulabs_drift_check`, which was then dropped: `migrate diff`
  against the schema is empty.
- **The restaurant module:**
  - `transliteration.ts` and `slug.ts`;
  - the repository gained `listTakenSlugs` and `createRestaurant`, whose `create` leaves
    the partner out;
  - `RestaurantAddressTakenError`;
  - `RestaurantService.createRestaurant`, which checks candidates 20 per query and skips
    reserved slugs;
  - the module now exports the service;
  - the module description is updated.
- **`src/database/unique-violation.ts`** — `isUniqueViolation(error, indexName)`. Through
  the Postgres driver adapter, Prisma 7 reports the index name in
  `meta.driverAdapterError.cause.constraint.index`, not the columns; this was checked
  with a throwaway probe.
- **`nest-dev.md`:**
  - owner columns default to the context (Migrations);
  - a `create` names no owner (Multi-Tenancy Scoping);
  - the `isUniqueViolation` signature.
- **Tests:**
  - unit `tests/unit/restaurant/slug.spec.ts` (22) — every AC4 name, the Russian and
    Armenian rules, accents, exactly 63 characters, a single long word, the number kept
    within 63;
  - integration `restaurant/restaurant.service.spec.ts` (6) — AC4's names in order under
    one partner, including `admin-2` and `burger-house-2`; the name stored as given;
    numbering only against the partner's own slugs; a free number past the first batch;
    a clash → `RestaurantAddressTakenError`; no scope → refused;
  - integration `database/scope-defaults.spec.ts` (4) — the defaults fill the restaurant's
    partner and the staff account's partner and restaurant; with no context the API is
    refused by RLS, and the owner by `NOT NULL`;
  - the domain service's fake repository gained the two new methods.
  - Unit 105 and integration 76, all green.

### Step 6 — Staff module
Notes:
- **`src/staff/`:**
  - `StaffModule` exports `StaffService` only;
  - `StaffService.createOwner(identityId)`;
  - `StaffRepository` and `PrismaStaffRepository.createStaff({ identityId, role })` —
    its `create` names no owner.
- **Docs:** the module description `docs/architecture/modules/staff/README.md`, and the
  module index (which also updates the restaurant row).
- **A second account for one identity under a partner** is refused by the unique index
  and left as a database error. Nothing in this story can cause it; a repeat invite gets
  its own error with the invite story.
- **Tests:** `tests/integration/staff/staff.service.spec.ts` (3) — an Owner created at
  the restaurant in scope, with that partner and restaurant; refused without a
  restaurant in scope; a second account for the same identity under the partner refused.
  Integration 79 and unit 105, all green. Lint, typecheck and build are clean.

### Step 7 — Auth building blocks
Notes:
- **Settings:**
  - `RESTAURANT_ADMIN_ADDRESS_TEMPLATE` and `ONE_TIME_CODE_LIFETIME_SECONDS` added to
    `.env` (local values, with comments) and to the tests' global setup;
  - `validateSettings` requires both, and also stops the API on an unusable value — a
    template without `{restaurantAddress}`, or a lifetime that is not a whole number
    above 0 (`Invalid settings: …`).
- **`src/auth/password.ts`** — `hashPassword`, scrypt with N 2^15, r 8, p 3, a 16-byte
  salt and a 64-byte key, stored as `scrypt$32768$8$3$<salt>$<hash>` in base64. Node's
  default `maxmem` is exactly what these parameters need and refuses them, so
  `maxmem` is set to twice that.
- **`src/auth/one-time-code.ts`** — `createOneTimeCode` and `hashOneTimeCode`. The hash
  is SHA-256 in hex; `hashOneTimeCode` is exported for ML-0007's exchange.
- **The two repositories:**
  - `IdentityRepository` / `PrismaIdentityRepository`: a duplicate email →
    `EmailAlreadyRegisteredError`;
  - `OneTimeCodeRepository` / `PrismaOneTimeCodeRepository`;
  - both registered in `AuthModule`, not exported.
- **Tests:**
  - unit — `config/configuration.spec.ts` (now 13: the two new settings, a template
    without the placeholder, five bad lifetimes); `auth/password.spec.ts` (3 — the
    format, the hash recomputed from the stored salt and parameters, a new salt each
    time); `auth/one-time-code.spec.ts` (3);
  - integration — `auth/auth-repositories.spec.ts` (3 — an identity created with no
    scope; a duplicate email → `EmailAlreadyRegisteredError`; a code stored for its
    identity and restaurant).
  - Unit 119 and integration 82, all green. Lint, typecheck and build are clean.

### Step 8 — `POST /api/auth/sign-up`
Notes:
- **`AuthController.signUp`** — path `auth/sign-up`, `@HttpCode(201)`, returns
  `new SignUpResponse(…)`.
- **`AuthService.signUp`:**
  - hashes the password and makes the code before `TransactionService.run`;
  - inside it, creates the identity, then the restaurant under `{ partnerId }` only,
    then the Owner and the code under `{ partnerId, restaurantId }`;
  - builds the redirect from the setting alone, with `URL` and `searchParams`.
- **DTOs:** `PasswordFields` (reusable) and `SignUpRequest extends PasswordFields` —
  the name is trimmed; the email is trimmed and lower-cased before `@IsEmail`.
  `SignUpResponse extends SuccessResponse<{ redirectUrl }>`.
- **`@RequestHost()`** (`src/common/request-host.decorator.ts`) — the middleware stores
  the normalized address on the request with a private symbol.
- **The public list:** its first entry, `signUp` on `partnerDomain`.
- **`AuthModule`** imports `RestaurantModule` and `StaffModule`. Its description and the
  module index are updated.
- **Tests:** `tests/integration/auth/sign-up.spec.ts` (13), on the real `AppModule` with
  MenuLabs from the seed:
  - AC1 — the redirect's origin, path and only a 43-character `code`; the identity with a
    lower-case, trimmed email and an scrypt hash; the restaurant with a trimmed name;
    the `owner` row; the stored hash equal to the code's SHA-256; expiry 50–60 seconds
    away;
  - AC2 — 7 invalid cases, each with its exact field codes and no new rows;
  - AC3 — the same email in other letter case → 409 `emailAlreadyRegistered`, no new
    rows;
  - AC4 — two "Burger House" → `burger-house`, `burger-house-2`;
  - AC5 — the staff repository made to fail once → 500 `internalError`, no rows left;
    the same sign-up then succeeds;
  - AC6 — `redirectUrl` in the body and the query ignored;
  - AC7 — on `demo.menulabs.localhost` → 401, no new rows.
- **`closed-by-default.spec.ts`** now also checks that the walker reaches
  `POST /api/auth/sign-up`; its comment no longer says the application has no routes.
- **Results:** integration 96 and unit 119, all green. Lint, typecheck, build and
  Prettier are clean.
- **Manual check with `curl`** against `nx serve`, run by the developer: 201 with
  `http://ararat-grill.menulabs.localhost:4400/admin?code=<43 characters>`.

## Deviations
- **Step 2 — `@MinLength` + `@MaxLength` instead of `@Length(8, 128)`.** The plan named
  `@Length`, but it fails with one constraint name (`isLength`) for both ends, so the
  code could not tell `tooShort` from `tooLong`. Recorded in `nest-dev.md`, together with
  "a missing field gives only `required`".
- **Step 5 — the owner columns default to the context.** This was not in the plan. Prisma's
  types asked for `partnerId` on a scoped `create`, which the extension sets itself. The
  developer chose column defaults from `current_setting` (option d) over a typed helper,
  a manual value, or a cast. The cost is one more migration, plus a rule in
  `nest-dev.md`.
- **Step 5 — the local database.** `migrate dev --create-only` also applied Step 4's
  pending migration to the developer's local database. Step 5's own migration is not
  applied there.
- **Review — 6 findings, all fixed** (the developer chose "fix all"):
  - **HIGH, Step 2** — a body too large for Express's parser answered `500
    internalError` and was logged as a failure. `ApiErrorFilter` now answers errors that
    carry a 4xx `status` and `expose: true` with their own status, and code 413 is
    `payloadTooLarge`. Added a test to `api-error.filter.spec.ts`.
  - **HIGH, docs** — `.claude/local-development.md` said `REQUEST_HOST_HEADER` was the
    only setting. It now lists all three, and the "Invalid settings" stop.
  - **MEDIUM, Step 8** — added a test for SPEC-0001 §11, two sign-ups with one email at
    the same moment: one 201, one 409, one identity and one restaurant left.
  - **MEDIUM, docs** — `api-contracts.md` still said endpoint contracts were TBD. It now
    has an Endpoints list pointing at the spec.
  - **LOW, Step 2** — a value of the wrong type also got `tooLong`. Now only `notText`,
    as `required` already does for a missing value. The unit test changed with it, and
    `nest-dev.md` records both.
  - **LOW, docs** — the `database` module description now names `isUniqueViolation`.
  - After the fixes: unit 119 and integration 98, all green. Lint, typecheck and build are
    clean.
- **Test — no code changed.** Every acceptance criterion is mapped to a test that asserts
  it. Unit 119 (11 suites) and integration 98 (18 suites), all green. Lint, typecheck and
  build are clean. Manual pass against `nx serve`, run by the developer, was clean:
  - 201 with the admin address and a 43-character code;
  - 409 `emailAlreadyRegistered` for the same email in capitals;
  - 400 with field codes;
  - 401 on a restaurant address;
  - 404 for an unknown partner;
  - 413 `payloadTooLarge`;
  - the Owner row under MenuLabs in the database.
  The first manual run got no answer at all, because the API was not running; once it
  was started, every check passed.
- **Document — 4 gaps, all fixed with the developer's agreement:**
  - SPEC-0001 1.4 — the 1–120 name length in FR2, the transliteration tables in FR4,
    the patterns in §13, and the open questions in §14 closed;
  - the glossary — "One-time code" added, and User named as a restaurant staff account;
  - `infrastructure.md` — the API's settings on AWS, under the configuration-store open
    question.
  No code changed. <!-- deviations from the plan, story, or (if any) parent spec -->

## Open issues
_None yet._
<!-- If a phase is blocked, it is marked 🚫 above and a "Blocked on: <what>" line sits
     here, so a later session resumes waiting on the human instead of re-attempting
     the work. -->
