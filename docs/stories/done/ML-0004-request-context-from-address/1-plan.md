# Plan: ML-0004 Request context resolved from the address

## Acceptance criteria

- [x] AC1 — GIVEN a request whose `X-Request-Host` is `menulabs.localhost`, WHEN its context is resolved, THEN the partner is MenuLabs and no restaurant is in context
- [x] AC2 — GIVEN a request whose `X-Request-Host` is `demo.menulabs.localhost`, WHEN its context is resolved, THEN the partner is MenuLabs and the restaurant is the demo restaurant
- [x] AC3 — GIVEN a request with no `X-Request-Host`, or whose `X-Request-Host` matches no domain, or is a subdomain of a partner domain that names none of that partner's restaurants, WHEN it arrives, THEN it is rejected and nothing partner-owned or restaurant-owned is read
- [x] AC4 — GIVEN two requests in flight at once for two different restaurants, WHEN each reads the restaurant table, THEN each sees only its own restaurant

## Decisions made in planning

Answered by the developer on 2026-10-31 and 2026-11-01. Step 1 writes them into the
project before any code is written.

| # | Question | Decision |
|---|---|---|
| 1 | Where in the request the context is resolved | **Middleware**, applied to every route. It runs first and wraps the whole request in the scope (`AsyncLocalStorage`, the NestJS recipe) |
| 2 | What a rejected address gets | **404**, thrown as NestJS's built-in `NotFoundException`. No global exception filter or custom error format yet — decided with the first real endpoints |
| 3 | Caching the domain lookup | **Not now.** One partner, a lookup on a unique index. Recorded as an open question for before the first deploy |
| 4 | How an API call names its restaurant | **The `X-Request-Host` header**, sent by every caller; the API reads only it. The API is reached only over the internal network; browser apps go through a proxy on their own domain ([ADR-0016](../../../architecture/adr/ADR-0016-restaurant-subdomains.md), revised 2026-11-01). The header's name is a setting. Sending it from the apps and the dev-server proxies come with the first app that calls the API |
| 5 | Where shared code lives | **`src/common/`** — code shared across modules that has no table, no repository and no business logic: middleware and plain helpers. Business logic stays in its module; a controller gets a module of its own. `common` is not a module, so it has no module description |
| 5 | Calls across modules | A module uses what another module **exports**, through ordinary NestJS injection. No events for this |
| 6 | HTTP tests | **supertest**, in integration tests, on a real NestJS app and a real Postgres. A **test-only controller**, defined in the test, stands in for real endpoints — no product endpoint is invented. Tests check the status code and the body |
| 7 | AWS health checks | The load balancer checks the API without the header, so it would get 404. **No exception now** — there is no health endpoint yet. Recorded as an open question for before the first deploy |

## Needs your approval with this plan

1. **The header's setting.** Name `REQUEST_HOST_HEADER`, value `x-request-host`, added to
   `code/backend/.env` and **required at startup** like `DATABASE_URL` — no default
   hidden in code, so a missing value stops the API with a clear message.
2. **What "nothing is read" means in AC3.** For `nobody.menulabs.localhost`, finding out
   that `nobody` is not a MenuLabs restaurant means reading the restaurant table, scoped
   to MenuLabs. The plan reads AC3 as: the request's own work never runs — the
   test-only controller is never called. Resolving the address may read what it needs.
3. **The existing `GET /api`** (the starter's welcome message) answers 404 without the
   header from now on, like every route.

## Design (LLD)

- **Components / classes:**
  - `src/common/hostname.ts` *(new)* — plain helpers, no NestJS: the address without its
    port and in lower case; a hostname split into its first label and the rest.
  - `src/common/request-context.middleware.ts` *(new)* — `RequestContextMiddleware`: reads
    the header named by `REQUEST_HOST_HEADER`, asks `DomainService` for the scope, throws
    `NotFoundException` when there is none, otherwise runs the rest of the request inside
    `ScopeContextService.runWithScope`.
  - `src/domain/domain.service.ts` *(new)* — `DomainService.resolveScope`: the business
    rule from ADR-0016, steps 1–4.
  - `src/domain/domain.module.ts` *(changed)* — imports `RestaurantModule`, provides and
    exports `DomainService`.
  - `src/restaurant/restaurant.repository.ts`, `prisma-restaurant.repository.ts`
    *(changed)* — a lookup of a restaurant's id by its slug, in the current scope.
  - `src/config/configuration.ts` *(changed)* — `REQUEST_HOST_HEADER` required.
  - `src/app/app.module.ts` *(changed)* — imports `DomainModule`, applies the middleware
    to every route.
- **Key signatures:**
  ```ts
  // src/common/hostname.ts
  export function normalizeHostname(address: string): string;            // 'Demo.MenuLabs.localhost:3000' → 'demo.menulabs.localhost'
  export function splitFirstLabel(hostname: string): { firstLabel: string; rest: string } | null;

  // src/domain/domain.service.ts
  resolveScope(requestHost: string): Promise<Scope | null>;

  // src/restaurant/restaurant.repository.ts
  findRestaurantIdBySlug(slug: string): Promise<string | null>;        // needs a partner scope
  ```
- **Flow:**
  1. A request arrives. `RequestContextMiddleware` reads `X-Request-Host`. Missing → 404.
  2. `DomainService.resolveScope(value)`: normalise; look the hostname up in `domains`.
     Found → `{ partnerId }`.
  3. Not found → split off the first label; look the rest up in `domains`. Found → inside
     `runWithScope({ partnerId })`, look the first label up as a slug. Found →
     `{ partnerId, restaurantId }`. Anything else → `null`.
  4. `null` → 404, and the route never runs. A scope → the middleware runs `next()` inside
     `runWithScope(scope, …)`, so every query the request makes is scoped by the
     extension and by Row-Level Security (ML-0003).
- **Data:** none. No migration, no new table — `restaurants.slug` and `domains` exist.

## Steps

### Step 1 — Record the decisions
- Scope: docs
- What:
  - `nest-dev.md` — Project & Module Structure: `src/common/` and its rule; calls across
    modules through exports. Multi-Tenancy Scoping: middleware, resolution from the
    header, 404. Error Handling: the first part (built-in exceptions, 404 for an address
    that resolves nothing). Testing: HTTP tests with supertest and a test-only
    controller, checking status and body.
  - `infrastructure.md` — open questions: the health check without the header; caching
    the domain lookup.
- Verify: the patterns are written; no TBD left for what Steps 2–4 need; links work.
- AC: — (docs only)

### Step 2 — The header setting and the hostname helpers
- Scope: backend
- What: `REQUEST_HOST_HEADER=x-request-host` in `code/backend/.env`, required by
  `validateSettings`; the integration tests' environment gets it the same way as the
  database settings. `src/common/hostname.ts`.
- Verify: unit tests — the setting is required; `normalizeHostname` drops the port and
  lowers the case; `splitFirstLabel` on `demo.menulabs.localhost`, on a single-label
  name, on an empty string. `lint`, `typecheck`, `build`, `test` pass.
- AC: — (groundwork for AC1–AC3)

### Step 3 — Resolving a scope from an address
- Scope: backend
- What: `RestaurantRepository.findRestaurantIdBySlug`; `DomainService.resolveScope`;
  `DomainModule` imports `RestaurantModule` and exports the service. The `domain` and
  `restaurant` module descriptions updated.
- Verify:
  - Unit (`tests/unit/domain/domain.service.spec.ts`, fake repositories): partner domain
    → partner only; `demo.` subdomain → partner and restaurant; unknown slug → `null`;
    unknown domain → `null`; `a.demo.menulabs.localhost` → `null`; port and letter case
    ignored.
  - Integration: `findRestaurantIdBySlug` finds a slug under the partner in scope, and not
    another partner's restaurant with the same slug; `resolveScope` on the seeded
    database gives MenuLabs for `menulabs.localhost` and MenuLabs + Demo Restaurant for
    `demo.menulabs.localhost`.
- AC: AC1, AC2 (at the service level)

### Step 4 — The middleware, on every route
- Scope: backend
- What: `RequestContextMiddleware` in `src/common/`; `AppModule` imports `DomainModule`
  and applies it to every route. `supertest` and `@types/supertest` added as root dev
  dependencies.
- Verify — integration (`tests/integration/common/request-context.middleware.spec.ts`):
  the real `AppModule` plus a test-only controller that returns the current scope and
  the restaurants it sees, after a short wait; the seed plus a second MenuLabs
  restaurant.
  - AC1 — `X-Request-Host: menulabs.localhost` → 200, MenuLabs, no restaurant, both
    restaurants seen.
  - AC2 — `X-Request-Host: demo.menulabs.localhost` → 200, Demo Restaurant, only it seen.
  - AC3 — no header; `nobody.localhost`; `nobody.menulabs.localhost` → 404, and the
    test-only controller was never called.
  - AC4 — 20 requests at once, alternating Demo Restaurant and the second restaurant →
    each response holds only its own restaurant. The wait in the controller makes the
    requests overlap.
  - The header with a port and capital letters resolves the same.
  `lint`, `typecheck`, `build`, `test`, `integration-test` pass; `nx serve backend` and
  `curl -H 'X-Request-Host: menulabs.localhost' localhost:3000/api` answers, without the
  header 404.
- AC: AC1, AC2, AC3, AC4
