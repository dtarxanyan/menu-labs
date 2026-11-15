# Plan: ML-0023 Plain and management modules in the backend that is built

## Acceptance criteria

- [x] AC1 — GIVEN every backend module, WHEN the import-rules test reads their imports, THEN each plain module imports only `database`, no management module imports another, and no plain module imports a management one
- [x] AC2 — GIVEN a partner's domain, a restaurant's address and an address that names nothing, WHEN a request comes to each, THEN it is in the same scope as before — the partner, the partner and the restaurant, or 404
- [x] AC3 — GIVEN every route of the API, WHEN the route tests and the allowed-actions test run, THEN every path, public list entry, policy and action name is the same as before the moves
- [x] AC4 — GIVEN the backend, WHEN it is searched for a `domain` module, THEN none is left, and the modules index lists `pages` with the `domains` table and `menu-management` as a management module

## Needs your OK (not asked before)

1. **The two registries reach the guard through a global module.** `src/app/registries.module.ts`,
   `@Global()`, provides `publicEndpointsToken` and `routePoliciesToken` from
   `src/app/public-endpoints.ts` and `src/app/route-policies.ts`; `AppModule` imports it.
   Nest shows a provider only to its own module and to those importing it, so without
   `@Global()` the guard in `auth` could reach the registries only by importing upwards.
   `ConfigModule` is global the same way. Tests keep overriding the tokens as now.
2. **`PermissionGate` moves to `auth`** with the guard, not only the allowed-actions
   controller: it reads the route-policy registry, which names every area's controllers.
   `rbac` keeps its tables (roles, assignments, permissions) and the plain code the
   registry is written with — `policies.ts`, `permissions.ts`, `routePolicy()`,
   `actionNameOf`, `@CurrentAction()`.
3. **A plain module exports its repositories** (by their tokens) for the management
   module's services; it has a service of its own only for rules of its own —
   `restaurant`'s slug, `menu`'s "Main menu" at sign-up. The management service then
   goes controller → service → repository like any other, the repository in a plain
   module.
4. **`menu-management` has one service, `MenuManagementService`** (nest-dev: one service
   per module, split when it grows — ML-0016 will). It holds what `MenuService` does
   with a transaction and history today, and publishing the restaurant.
   `MenuService.createMainMenu` stays in `menu`: sign-up's `auth` may not import another
   management module.
5. **Tests follow their code**: `tests/*/domain/` → `tests/*/pages/`; the gate's and the
   guard's tests to `tests/*/auth/`; the menu edits' to `tests/integration/menu-management/`.

## Design (LLD)

- **Components / classes:**
  - `src/pages/` — `domain.repository.ts`, `prisma-domain.repository.ts` moved in;
    `PagesService.resolveAddress(requestHost)` and `findPartnerAddress(partnerId)` (from
    `DomainService`), `findLinks` as now; `PagesModule` imports only `database`.
  - `src/auth/address-scope.service.ts` (new) — `AddressScopeService.resolveScope`.
  - `src/auth/permission-gate.ts`, `src/auth/rbac.controller.ts` (allowed-actions;
    `RbacController` keeps its name, so its path and action name stay);
    `AuthService.findAllowedActions(identityId)` — the company from `restaurant`, the
    person from `rbac`, the actions from the gate.
  - `src/app/public-endpoints.ts`, `route-policies.ts`, `registries.module.ts`.
  - `src/rbac/` — `RbacService.findPersonHere(identityId, companyId)`; imports only
    `database`.
  - `src/menu-management/` (new) — `menu-management.module.ts`, `MenuController` and
    `RestaurantController` moved in with their DTOs, `MenuManagementService`.
  - `src/menu/` — repositories exported; `MenuService` keeps `createMainMenu`.
  - `src/restaurant/` — `RestaurantService` without `setPublished`; repository exported.
  - `src/domain/` removed.
- **Key signatures:**
  ```ts
  PagesService.resolveAddress(requestHost: string): Promise<{ partnerId: string; restaurantSlug?: string } | null>;
  AddressScopeService.resolveScope(requestHost: string): Promise<Scope | null>;
  RestaurantService.findRestaurantIdBySlug(slug: string): Promise<string | null>; // partner in scope
  RbacService.findPersonHere(identityId: string, companyId: string | null): Promise<PersonHere>;
  ```
- **Flow — a request:** middleware → `AddressScopeService.resolveScope` → `pages`
  (partner, slug) → `restaurant` (id by slug) → scope; the guard → `restaurant` (company
  of the restaurant in scope) → `rbac.findPersonHere(identityId, companyId)` →
  `PermissionGate.allows`.
- **Data:** none.

## Steps

### Step 1 — `domain` into `pages`; the scope from `auth`
- Scope: backend
- What: the `domains` repository and its lookups into `pages`; `resolveAddress`;
  `AddressScopeService` in `auth`; the middleware and sign-in call it;
  `RestaurantService.findRestaurantIdBySlug`; `src/domain/` and its tests moved.
- Verify: the address tests — request context, pages, sign-in with a restaurant address —
  pass unchanged in what they assert (AC2); typecheck, lint, unit, integration green.
- AC: AC2

### Step 2 — `rbac` given the company; the gate and the registries
- Scope: backend
- What: `findPersonHere(identityId, companyId)`, the guard asking `restaurant` for the
  company; `PermissionGate` and `RbacController` to `auth`; the public endpoints and
  route policies to `src/app/` with `RegistriesModule`; `rbac` imports only `database`.
- Verify: the route tests (closed by default, every route has a policy, two controllers
  with one name), the gate on routes, allowed-actions and rbac tests pass with the same
  answers (AC3).
- AC: AC3

### Step 3 — `menu-management`
- Scope: backend
- What: the module; `MenuController`, `RestaurantController`, their DTOs and
  `MenuManagementService` moved in; `menu` and `restaurant` export their repositories and
  import only `database`; `AppModule` imports `MenuManagementModule`.
- Verify: every menu and restaurant test passes with the same answers and history rows;
  the allowed-actions list is unchanged (AC3).
- AC: AC3

### Step 4 — The import-rules test; docs
- Scope: backend, docs
- What: `tests/unit/app/module-imports.spec.ts` — reads each module's `imports`
  (Nest's module metadata) against two lists, management and plain, and fails on a
  module in neither list; the modules index (a "Kind" column, `domain` out,
  `menu-management` in) and the descriptions of `pages`, `auth`, `rbac`, `menu`,
  `restaurant`, `menu-management`; `nest-dev.md` where it names `domain`; `overview.md`;
  `api-contracts.md` where a module is named.
- Verify: the test passes, and fails when a plain module is made to import another (shown
  once, then undone) (AC1); `git grep` finds no `domain` module (AC4).
- AC: AC1, AC4

## Risks

- **The middleware runs on every request**: `AddressScopeService` must ask the same two
  queries as today, no more.
- **A test that builds a module alone** (`createDatabaseTestingModule(RbacModule)` and the
  like) may need the registries or another module once providers move; such a test
  imports what the module now needs, never the other way round.
