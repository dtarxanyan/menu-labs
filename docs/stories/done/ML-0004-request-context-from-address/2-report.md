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
| Implement | ✅ |
| Review | ✅ |
| Test | ✅ |
| Document | ✅ |

_⏳ = current phase · ✅ = complete · — = not started · 🚫 = blocked (see Open issues)_

## Plan steps

| Step | Title | Implemented | Verified |
|------|-------|:-----------:|:-------:|
| 1 | Record the decisions | ✅ | ✅ |
| 2 | The header setting and the hostname helpers | ✅ | ✅ |
| 3 | Resolving a scope from an address | ✅ | ✅ |
| 4 | The middleware, on every route | ✅ | ✅ |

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
Notes: Covers AC1 and AC2 at the service level; the request level is Step 4.
- `RestaurantRepository.findRestaurantIdBySlug(slug)` — `findFirst` on `slug` with no
  partner filter of its own; the scoping extension adds the partner in scope.
- `src/domain/domain.service.ts` — `DomainService.resolveScope(address)`: normalise; a
  partner domain → `{ partnerId }`; otherwise split off the first label, and if the rest
  is a partner domain look the label up as a slug inside `runWithScope({ partnerId })`
  → `{ partnerId, restaurantId }`; anything else → `null`.
- `DomainModule` imports `RestaurantModule` and provides and exports `DomainService` —
  the first call across modules, through an export (nest-dev.md).
- Module descriptions: `domain` (responsibility, `DomainService`, depends on
  `restaurant`, the resolution order) and `restaurant` (`findRestaurantIdBySlug`), and the
  index row for `domain`.
- Tests — unit (`tests/unit/domain/domain.service.spec.ts`, fake repositories, real
  `ScopeContextService`): partner domain (AC1); `demo.` subdomain (AC2); the slug lookup
  runs in that partner's scope only, and two partners' `demo` stay apart; port and
  letter case ignored; six addresses that give nothing. Integration: the slug lookup on
  the real database — partner A's slug reused by partner B is found once per partner,
  an unknown slug is not (`prisma-restaurant.repository.spec.ts`); `resolveScope` on the
  seeded database for `menulabs.localhost` (AC1), `demo.menulabs.localhost` (AC2) and
  `nobody.menulabs.localhost` (`tests/integration/domain/domain.service.spec.ts`).
- Checked by Claude, 2026-11-01: `lint`, `typecheck`, `build`, `test` (46) pass;
  `integration-test` (7 suites, 30) pass; Prettier clean.

### Step 4 — The middleware, on every route
Notes: Covers AC1, AC2, AC3, AC4 at the request level.
- Root dev dependencies `supertest` `^7.3.1` and `@types/supertest` `^7.2.1`.
- `src/common/request-context.middleware.ts` — `RequestContextMiddleware`: reads the header
  named by `REQUEST_HOST_HEADER` (lower-cased, as Node gives header names); no header or
  no scope → `NotFoundException`; otherwise `runWithScope(scope, async () => next())`,
  so the rest of the request runs in the scope. Plain Node request and response types —
  nothing from Express is needed.
- `AppModule` imports `DomainModule` and applies the middleware to every route.
- **Found by the tests, fixed:** `forRoutes('*')` — the first version — did not cover the
  bare `/api` under the global prefix, so `GET /api` answered without the header. A
  probe of Nest 11's matching: `'*'` matched only the bare prefix and not
  `/api/x/y`; `'{*path}'` matched `/api/x/y` and not `/api`; `'/'` plus `'{*path}'`
  matched both. The middleware is applied with those two; a comment says why.
- Tests — integration (`tests/integration/common/request-context.middleware.spec.ts`): the
  real `AppModule` plus a test-only `ScopeCheckController` that reports the scope and the
  restaurants it sees after a 20 ms pause; the seed plus a second MenuLabs restaurant,
  `second`. AC1 — `menulabs.localhost` → MenuLabs alone, both restaurants seen. AC2 —
  `demo.menulabs.localhost` → MenuLabs + Demo Restaurant, only it seen. Port and letter
  case ignored. AC3 — no header, `nobody.localhost`, `nobody.menulabs.localhost` → 404,
  and the controller never ran. The request's own `Host` is ignored. The starter's
  `GET /api` → 404 without the header, 200 with it. AC4 — 20 requests at once,
  alternating `demo` and `second` → each sees only its own restaurant. The app listens
  once in setup; given a server that is not listening, supertest starts it per request,
  and twenty at once set off Node's too-many-listeners warning.
- AC4's test proven to catch mixing: with the middleware broken on purpose (one scope
  shared across requests, plus a 5 ms wait) it failed; restored, it passed.
- Checked by Claude, 2026-11-01: `lint`, `typecheck`, `build`, `test` (46) pass;
  `integration-test` (8 suites, 39) pass, no warnings; Prettier clean. The built API on
  the local database: no header → 404; `menulabs.localhost` and
  `demo.menulabs.localhost` → 200; `nobody.menulabs.localhost` → 404.

## Deviations
<!-- deviations from the plan, story, or (if any) parent spec -->
- **Step 1 — the Services / Providers pattern was recorded too** (developer's go-ahead,
  2026-11-01). Not in the plan's list for Step 1, but Step 3 adds the first service and
  the pattern was still TBD: one service per module, named after it.
- **Step 4 — two tests beyond the plan's list**: the request's own `Host` is ignored, and
  the starter's `GET /api` answers 404 without the header and 200 with it. The second
  is what caught the `forRoutes('*')` bug.
- **Review (2026-11-01) — four findings, all fixed at the developer's request.** No
  critical or high findings. Changed after Steps 1–4 were verified:
  1. MEDIUM — `local-development.md` said `code/backend/.env` holds the database
     credentials, but did not name `REQUEST_HOST_HEADER`, now in the same file and
     required at startup. Added. Docs only.
  2. LOW — the HTTP test loads the real `AppModule`, which reads `code/backend/.env`,
     while the testing rule said no test reads it. Safe today — the environment wins —
     but a setting the tests forgot would come from the local file. `nest-dev.md`
     Testing now says so, and that the global setup must put every setting leading to an
     outside service into the environment. Docs only. (Step 4)
  3. LOW — any header value, up to Node's 16 KB limit, cost up to two database lookups.
     New `isHostname` in `src/common/hostname.ts` (labels of letters, digits and inner
     hyphens, at most 63; at most 253 in all, RFC 1123); `resolveScope` returns `null`
     for anything else before asking the database. Seventeen unit cases for
     `isHostname`; three in `DomainService` that check no lookup is made. The `domain`
     module description gained the rule. (Steps 2, 3)
  4. LOW — the Nest 11 route-matching trap (`'*'`, `'{*path}'`, `'/'`) lived only in a
     comment in `AppModule`. Recorded in `nest-dev.md`, Multi-Tenancy Scoping. Docs only.
     (Step 4)

  Checked by Claude, 2026-11-01, after all four: `lint`, `typecheck`, `build`, `test`
  (66) pass; `integration-test` (8 suites, 39) pass; Prettier clean.

- **Document (2026-11-01) — three docs gaps, all fixed at the developer's request.** No
  code changed.
  1. The roadmap's item 1 is done with this story: moved to Done, linked to both
     archived stories, and its wording now says the address resolves to a partner and a
     restaurant.
  2. This story's notes still called the three planning decisions "made by nobody";
     now "settled in planning", with the answers and a link to the plan.
  3. The glossary had no "Slug", a word now used across ADR-0016, the data model, the
     roadmap and the module descriptions. Added, one sentence.

## Open issues
_None yet._
<!-- If a phase is blocked, it is marked 🚫 above and a "Blocked on: <what>" line sits
     here, so a later session resumes waiting on the human instead of re-attempting
     the work. -->
