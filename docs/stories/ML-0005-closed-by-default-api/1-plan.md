# Plan: ML-0005 The API closed by default, and the auth module

## Acceptance criteria

- [ ] AC1 — GIVEN every route of the API, WHEN each is called with no sign-in on `menulabs.localhost` and on `demo.menulabs.localhost`, THEN only the routes on the public list, on the kind of address it names, answer without 401 (spec AC9)
- [ ] AC2 — GIVEN a route added to the application and not to the public list, WHEN the route-walking test runs, THEN it fails, naming that route (spec FR13)

## Decisions made in planning

Answered by the developer on 2026-11-01. Step 1 writes them into the project before any
code is written.

| # | Question | Decision |
|---|---|---|
| 1 | How endpoints are closed | **One global guard**, `SignedInGuard`, registered by the `auth` module with `APP_GUARD` — the NestJS way. It runs after the request-context middleware, so it knows the kind of address. A route on the public list for this kind of address passes; anything else needs a sign-in — until tokens exist (ML-0007), that is 401 |
| 1 | The public list | **A provider of the `auth` module**, its value in one file, `public-endpoints.ts`, so a test can add its own route with `overrideProvider` instead of switching the guard off. Each entry: `{ controller, method, publicOn }` — the controller class and its method name (type-checked: a renamed method fails to compile; a changed path needs no change), and `publicOn`, one kind of address or a list. Same endpoint, another kind → the list; another method → another entry. Checked against `context.getClass()` / `context.getHandler()` — no path matching |
| 1 | Roles | **Not now.** Owner, Admin, Cook, Accountant come with staff invites; the rest of the Permission pattern stays open |
| 2 | Finding every route | **`DiscoveryService`** from `@nestjs/core` — every controller and method, the path built from `/api`, the controller's path and the method's; a `:param` filled with a placeholder. Not Express's internal router list |
| 2 | Proving the walker works | A test of the walker itself: an app with a route **without** the guard, and the walker must name it |
| 3 | The starter's `GET /api` | **Removed**, with `AppController`, `AppService` and their two unit tests. ML-0004's request-context test moves its checks onto its test-only controller |
| 4 | Cross-origin calls | **Moved to ML-0009** (story changed) — needed only when a browser calls the API, and only locally, with `APP_ENV=local` |
| 5 | Names | `src/auth/`: `auth.module.ts`, `public-endpoints.ts`, `signed-in.guard.ts` — `SignedInGuard`, not `AuthGuard`, which is `@nestjs/passport`'s name. Kind of address: `'partnerDomain' \| 'restaurantAddress'`, read from the request's scope — a restaurant in scope → restaurant address |

## Design (LLD)

- **Components / classes:**
  - `src/auth/public-endpoints.ts` *(new)* — the types `AddressKind` and `PublicEndpoint`,
    the list `publicEndpoints` (empty in this story — the first entries come with
    ML-0006), and its injection token `publicEndpointsToken`.
  - `src/auth/signed-in.guard.ts` *(new)* — `SignedInGuard implements CanActivate`.
  - `src/auth/auth.module.ts` *(new)* — provides the list under its token, and
    `SignedInGuard` as `APP_GUARD`; imports `DatabaseModule` for the scope.
  - `src/app/app.module.ts` *(changed)* — imports `AuthModule`; `AppController` and
    `AppService` removed.
  - `src/app/app.controller.ts`, `app.service.ts`, their unit tests *(deleted)*.
  - `tests/support/routes.ts` *(new)* — `listRoutes(app)`: every route as method + full
    path, with the controller and method it calls.
  - `docs/architecture/modules/auth/README.md` *(new)*, a row in the modules index.
- **Key signatures:**
  ```ts
  // src/auth/public-endpoints.ts
  export type AddressKind = 'partnerDomain' | 'restaurantAddress';
  export type PublicEndpoint = {
    controller: Type;            // the controller class
    method: string;              // narrowed to that class's method names
    publicOn: AddressKind | AddressKind[];
  };
  export const publicEndpoints: PublicEndpoint[];
  export const publicEndpointsToken: symbol;

  // src/auth/signed-in.guard.ts
  canActivate(context: ExecutionContext): boolean;   // true, or throws UnauthorizedException

  // tests/support/routes.ts
  listRoutes(app: INestApplication): { httpMethod: string; path: string; controller: Type; method: string }[];
  ```
- **Flow:**
  1. The middleware (ML-0004) resolves the scope, or answers 404.
  2. `SignedInGuard` reads the kind of address from the scope, and the class and handler
     from the execution context.
  3. An entry for that class and method, public on that kind → pass. Otherwise → 401.
- **Data:** none.

## Steps

### Step 1 — Record the decisions
- Scope: docs
- What: `nest-dev.md` — Permission / Role System: partly decided (global guard, the
  public list and its entry format, 401; roles open). Testing: the route walker and its
  self-test. Project & Module Structure: the `auth` module.
- Verify: the patterns are written; links work.
- AC: — (docs only)

### Step 2 — Remove the starter route
- Scope: backend
- What: delete `AppController`, `AppService` and their unit tests; `AppModule` without
  them. ML-0004's request-context integration test checks the bare `/api` on its
  test-only controller instead.
- Verify: `lint`, `typecheck`, `build`, `test`, `integration-test` pass; `GET /api` is
  404.
- AC: — (groundwork)

### Step 3 — The auth module and `SignedInGuard`
- Scope: backend
- What: `src/auth/` as designed; `AppModule` imports `AuthModule`. ML-0004's
  request-context test adds its test-only controller to the public list for both kinds
  of address with `overrideProvider`. Module description and index row.
- Verify:
  - Unit (`tests/unit/auth/signed-in.guard.spec.ts`): an entry public on the request's
    kind → passes; public only on the other kind → 401; same controller, another method →
    401; not listed → 401; `publicOn` as a list.
  - Integration: with a test-only controller, one method public on the partner domain
    and one not — the first answers on `menulabs.localhost` and is 401 on
    `demo.menulabs.localhost`; the second is 401 on both.
- AC: AC1 (the guard's behaviour)

### Step 4 — The route walker and the closed-by-default test
- Scope: backend
- What: `tests/support/routes.ts`; `tests/integration/auth/closed-by-default.spec.ts` —
  the real `AppModule` plus a test-only controller (to have routes before ML-0006 adds
  real ones), every route called with no sign-in on `menulabs.localhost` and
  `demo.menulabs.localhost`; a route not public on that kind must answer 401, and the
  failure names the method and path. A second test: an app whose route runs without the
  guard — the walker's check names it.
- Verify: both tests pass; with the guard removed from `AuthModule` on purpose, the
  closed-by-default test fails naming the route; `lint`, `typecheck`, `build`, `test`,
  `integration-test` pass.
- AC: AC1, AC2
