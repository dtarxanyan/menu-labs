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
| Implement | ✅ |
| Review | ✅ |
| Test | ✅ |
| Document | ✅ |

_⏳ = current phase · ✅ = complete · — = not started · 🚫 = blocked (see Open issues)_

## Plan steps

| Step | Title | Implemented | Verified |
|------|-------|:-----------:|:-------:|
| 1 | Record the decisions | ✅ | ✅ |
| 2 | Remove the starter route | ✅ | ✅ |
| 3 | The auth module and `SignedInGuard` | ✅ | ✅ |
| 4 | The route walker and the closed-by-default test | ✅ | ✅ |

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
Notes: No acceptance criterion of its own — groundwork.
- Deleted `src/app/app.controller.ts`, `src/app/app.service.ts` and their unit tests
  (`tests/unit/app/`); `AppModule` has no controllers or providers of its own now.
- ML-0004's request-context integration test checked the bare `/api` through the starter
  route; it now uses a test-only `RootCheckController` at `/api`, so the check that the
  middleware covers the bare prefix stays.
- `local-development.md`: the hand-call example now reads `/api/<path>` — there is no
  route at the bare `/api` any more.
- Checked by Claude, 2026-11-01: `lint`, `typecheck`, `build`, `test` (64) pass;
  `integration-test` (8 suites, 39) pass; Prettier clean. The built API answers
  `GET /api` with the header with 404, "Cannot GET /api".

### Step 3 — The auth module and `SignedInGuard`
Notes: Covers AC1 — the guard's behaviour; the walk over every route is Step 4.
- `src/auth/public-endpoints.ts` — `AddressKind`, `PublicEndpoint`, the helper
  `publicEndpoint({ controller, method, publicOn })` (infers the controller, so `method`
  must be one of its method names; normalises `publicOn` to a list), the empty list
  `publicEndpoints`, and `publicEndpointsToken`. Entries are built with the helper rather
  than written as bare objects: a plain array of objects cannot tie each `method` to its
  own `controller`.
- `src/auth/signed-in.guard.ts` — `SignedInGuard`: no scope → 401; a restaurant in scope →
  restaurant address, otherwise partner domain; passes when an entry's controller is
  `context.getClass()`, its method is `context.getHandler()` on that controller's
  prototype, and `publicOn` holds the kind; otherwise `UnauthorizedException`.
- `src/auth/auth.module.ts` — provides the list under its token and the guard as
  `APP_GUARD`; imports `DatabaseModule`. `AppModule` imports `AuthModule`.
- ML-0004's request-context test opens its two test-only controllers on both kinds of
  address with `overrideProvider(publicEndpointsToken)` — it tests the scope, not signing
  in.
- Module description `modules/auth/README.md` and its index row.
- Tests — unit (`tests/unit/auth/signed-in.guard.spec.ts`, a fake execution context and a
  real `ScopeContextService`): public on this kind → passes; public on the other kind →
  401; another method of the same controller → 401; off the list → 401; `publicOn` as a
  list; no scope → 401; a wrong method name is a type error (`@ts-expect-error` —
  `typecheck` fails if it ever compiles; checked by removing the marker: TS2322).
  Integration (`tests/integration/auth/signed-in.guard.spec.ts`, real `AppModule`, a
  test-only controller): the open route answers on `menulabs.localhost` and is 401 on
  `demo.menulabs.localhost`; the closed one is 401 on both.
- Checked by Claude, 2026-11-01: `lint`, `typecheck`, `build`, `test` (71) pass;
  `integration-test` (9 suites, 42) pass; Prettier clean on code.

### Step 4 — The route walker and the closed-by-default test
Notes: Covers AC1 and AC2.
- `tests/support/routes.ts` — `listRoutes(app)`: every controller from Nest's
  `DiscoveryService` (the app imports `DiscoveryModule`), every method with route
  metadata (`MetadataScanner`, `PATH_METADATA`, `METHOD_METADATA`), the path joined from
  `/api`, the controller's path and the method's, `:param` replaced with `placeholder`,
  `ALL` called as `GET`. `findRoutesOpenWithoutSignIn(app, …)`: calls each route with no
  sign-in on each kind of address, skips the ones the app's public list opens there, and
  names every other that does not answer 401 — "METHOD /path on <kind> answered <status>".
  An app with no public list treats every route as closed.
- `tests/integration/auth/closed-by-default.spec.ts` — the real `AppModule` plus a
  test-only controller with three shapes of route (a public one, one with `:id`, a POST),
  since the application has no real route until ML-0006; the public list is the real one
  plus the test route. AC1: no route answers without 401 where it is not public. A check
  that the walker reaches all three routes. AC2: the same controller in an app with no
  guard — the walker names all six openings (three routes × two kinds of address).
- The plan's check, done: with `APP_GUARD` removed from `AuthModule` on purpose, the AC1
  test failed naming the five routes that opened (the public one stayed out of the list,
  as it should on partner domains); restored, it passed.
- Checked by Claude, 2026-11-01: `lint`, `typecheck`, `build`, `test` (71) pass;
  `integration-test` (10 suites, 45) pass; Prettier clean.

## Deviations
<!-- deviations from the plan, story, or (if any) parent spec -->
- **Step 1 — "one Nest module per table" removed from `nest-dev.md`** (developer's request,
  2026-11-01). Not in the plan. Gone: the rule, "the folder is named after the table",
  and its mention under Services; folders are now named in the singular. "One repository
  per table" (Data Access) stays.
- **Step 3 — entries are built with a helper, `publicEndpoint({ controller, method,
  publicOn })`**, not written as bare objects as the plan showed. The shape is the same;
  a bare array of objects cannot tie each `method` to its own `controller`, which the plan
  required ("a renamed method fails to compile").
- **Step 3 — a type-level test beyond the plan's list**: a wrong method name is a
  `@ts-expect-error`, so `typecheck` fails if it ever compiles.
- **Review (2026-11-01) — three findings, all fixed at the developer's request.** No
  critical or high findings. Changed after Steps 1–4 were verified:
  1. MEDIUM — `nest-dev.md` showed public-list entries as bare objects, while the code
     needs `publicEndpoint(...)` for the method-name check. The example now uses the
     helper and says why. Docs only. (Step 1)
  2. LOW — three integration tests each repeated "create the app, `setGlobalPrefix('api')`,
     `listen(0)`", and `'api'` was written in `main.ts` and `listRoutes` too. New
     `src/app/global-prefix.ts` (`globalPrefix`), used by `main.ts`, `listRoutes` and the
     new `tests/support/test-app.ts` (`startTestApp`), which the three tests now call.
     (Steps 3, 4)
  3. LOW — `findRoutesOpenWithoutSignIn` swallowed any error while looking up the public
     list. It now treats only `UnknownElementException` (no list in this app) as "every
     route closed" and rethrows anything else. (Step 4)

  Checked by Claude, 2026-11-01, after all three: `lint`, `typecheck`, `build`, `test`
  (71) pass; `integration-test` (10 suites, 45) pass; Prettier clean.
- **Document (2026-11-01) — two docs gaps, both fixed at the developer's request.** No
  code changed.
  1. This story's notes still called the guard's pattern and the fate of `GET /api`
     open; now "settled in planning", with the answers and a link to the plan.
  2. `nest-dev.md`'s HTTP-test rule did not mention `startTestApp`, added in review; it
     does now.

## Open issues
_None yet._
<!-- If a phase is blocked, it is marked 🚫 above and a "Blocked on: <what>" line sits
     here, so a later session resumes waiting on the human instead of re-attempting
     the work. -->
