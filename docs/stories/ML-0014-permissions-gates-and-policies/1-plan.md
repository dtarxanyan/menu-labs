# Plan: ML-0014 Permissions through gates and policies

## Acceptance criteria

- [x] AC1 — GIVEN the migrations, WHEN they run, THEN the four permissions exist and each role holds its one
- [x] AC2 — GIVEN a closed route with no policy in the config, WHEN the test suite runs, THEN the route test fails naming it
- [x] AC3 — GIVEN the Owner of Demo Restaurant signed in there, WHEN the allowed actions are read, THEN they list every action the Owner's policies allow, by Nest-derived name
- [x] AC4 — GIVEN no sign-in, WHEN the allowed actions are read, THEN the answer is 401; AND GIVEN a person with no role in the restaurant's company, THEN 403 (spec AC15, API side)
- [x] AC5 — GIVEN a closed route whose policy says no for this person, WHEN it is called, THEN it is refused with 403 and the handler does not run
- [x] AC6 — GIVEN the session and sign-out routes, WHEN the Owner calls them, THEN they work as before this story (SPEC-0001 AC12, AC14)

## Decisions taken while planning (developer, 2026-11-14)

- **The config and the policies live in `rbac`** — the policies in `src/rbac/policies.ts`,
  the config in one file `src/rbac/route-policies.ts`, provided by `RbacModule` under a
  token, as `auth` provides the public list. Only `rbac.module.ts` imports the config file,
  so `rbac` → controller → service → `rbac` never closes a cycle of imports.
- **Today's closed routes share one policy, `basePolicy`**: any one of the four
  permissions. Session, sign-out and the allowed actions work for every staff member, as
  they did; a person with no role here gets 403. It changes when permissions get finer.
- **The answer of `GET /api/rbac/allowed-actions`** is
  `{ data: { actions: string[] } }`, type `AllowedActionsData` in `@menu-labs/shared/api` —
  an object, so a field can be added later without breaking it.
- **Action names are never written by hand** — a config entry names the controller class
  and the method (a renamed method fails to compile); the name is built from them by one
  function, for the guard and for the allowed actions alike.
- **The SDK function `rbacApi(send).getAllowedActions()` is added in this story**, with
  its unit test — outside the story's "backend" scope, recorded under Deviations when
  built.
- **A `select` through relations may reach platform-level tables** — they have nothing
  to narrow. The permissions of a person here are one query from `role_assignments`
  through `roles` and `role_permissions` to `permissions`. Recorded in `nest-dev.md`
  (Multi-Tenancy Scoping).

## Design (LLD)

- **Components / classes**
  - `MethodName<Controller>` — the type of a controller's method names — moves from
    `src/auth/public-endpoints.ts` to `src/common/method-name.ts`, used by both typed
    helpers (changed + new).
  - `src/rbac/permissions.ts` (new) — the four permission names as constants:
    `hasFullOwnerAccess = 'has_full_owner_access'` and the other three. No role name.
  - `src/rbac/action-name.ts` (new) — `actionNameOf(controller, method)`: the class name
    without `Controller`, first letter lower case, a dot, the method. A class whose name
    does not end in `Controller` is a bug → `Error`.
  - `src/rbac/policies.ts` (new) — `Policy`, `PersonHere`, and `basePolicy`.
  - `src/rbac/route-policies.ts` (new) — `routePolicy(...)` (typed like
    `publicEndpoint(...)`), `RoutePolicy`, `routePolicies` (the config), and
    `routePoliciesToken`.
  - `src/rbac/permission-gate.ts` (new) — `PermissionGate`, injectable, takes the config
    by its token; builds a map from action name to policy once.
  - `src/rbac/rbac.controller.ts` + `dto/allowed-actions.response.ts` (new) —
    `RbacController` (path `rbac`), `GET allowed-actions`.
  - `RoleAssignmentRepository` (changed) — `hasAssignmentInCompany` gives way to
    `findPermissionNamesInCompany`, one query through the platform-level relations. No
    repository for `permissions` or `role_permissions`: nothing reads them alone.
  - `RbacService` (changed) — `hasAccessHere` gives way to `findPersonHere` and
    `findAllowedActions`.
  - `RbacModule` (changed) — provides `PermissionGate`, the config
    token; declares `RbacController`; exports `RbacService` and `PermissionGate`.
  - `SignedInGuard` (changed) — runs the gate after the sign-in check.
  - `code/shared/src/api/rbac/rbac-types.ts` + `rbac-api.ts` (new), exported from
    `code/shared/src/api/index.ts`.
- **Key signatures**
  ```ts
  // src/rbac/policies.ts
  export type PersonHere = { identityId: string; permissions: ReadonlySet<string> };
  export type Policy = (person: PersonHere) => boolean;
  export const basePolicy: Policy;            // any of the four permissions

  // src/rbac/route-policies.ts
  export type RoutePolicy = { controller: Type<unknown>; method: string; policy: Policy };
  export function routePolicy<Controller>(entry: {
    controller: Type<Controller>; method: MethodName<Controller>; policy: Policy;
  }): RoutePolicy;
  export const routePolicies: RoutePolicy[];  // auth.session, auth.signOut, rbac.allowedActions
  export const routePoliciesToken: symbol;

  // src/rbac/action-name.ts
  export function actionNameOf(controller: Type<unknown>, method: string): string;

  // src/rbac/permission-gate.ts
  class PermissionGate {
    allows(actionName: string, person: PersonHere): boolean; // no policy → false
    allowedActions(person: PersonHere): string[];            // every action whose policy says yes
  }

  // src/rbac/rbac.service.ts
  findPersonHere(identityId: string): Promise<PersonHere>;
  findAllowedActions(identityId: string): Promise<string[]>;

  // repository
  RoleAssignmentRepository.findPermissionNamesInCompany(identityId, companyId): Promise<string[]>;

  // code/shared/src/api/rbac
  export type AllowedActionsData = { actions: string[] };
  export function rbacApi(send: SendToApi): { getAllowedActions(): … };
  ```
  Endpoint: `GET /api/rbac/allowed-actions` → 200 `{ data: { actions } }`; 401; 403.
- **Flow — a closed route at a restaurant's address**
  1. The middleware sets the scope; the guard finds the route is not public here.
  2. The guard finds the signed-in person (or refreshes) — none → 401, as today.
  3. `RbacService.findPersonHere(identityId)`: the company of the restaurant in scope →
     in one query, the person's role assignments in that company (scoped to company-level
     rows and this restaurant's) with their roles' permission names. No company or no
     row → no permissions.
  4. `PermissionGate.allows(actionNameOf(controller, handler.name), person)` — no →
     `ForbiddenError` (403), and the handler never runs.
  5. The guard remembers the signed-in staff for `@SignedInStaff()`, as today.
- **Flow — the allowed actions**: the guard as above (its policy is `basePolicy`), then
  `RbacController.allowedActions(@SignedInStaff())` → `RbacService.findAllowedActions` →
  `findPersonHere` again → `PermissionGate.allowedActions` → `AllowedActionsResponse`.
  The person is loaded twice on this route; kept simple, nothing stored on the request
  beyond what is there today.
- **What changes for routes public on one kind of address only** (sign-up, sign-in and
  the SSO endpoint on a restaurant address; the exchange on a partner domain): they are
  not in the config, because public routes skip the gates (ADR-0022). On the address
  where they are closed, the partner domain still answers 401 as today; at a restaurant's
  address a signed-in person now gets 403 from the gate (no policy → no), where before
  the handler ran. Without a sign-in, 401 as before.
- **Data**
  - Migration `<timestamp>_add_permissions_and_role_permissions`:
    - `permissions` — `id` (UUID v7), `name` (unique), `created_at`, `updated_at`.
    - `role_permissions` — `id`, `role_id` → `roles` (restrict), `permission_id` →
      `permissions` (restrict), unique (`role_id`, `permission_id`), `created_at`,
      `updated_at`.
    - Both platform-level: no partner, no RLS policy (as `roles`), `GRANT SELECT` only to
      `menulabs_app`.
    - Hand-written rows: the four permissions; each role gets its one, joined by name.
  - `schema.prisma`: `Permission`, `RolePermission`; `Role.rolePermissions`.
  - `scoped-models.ts`: `Permission: 'platform'`, `RolePermission: 'platform'`.

## Steps

### Step 1 — Permissions in the database
- Scope: migration, backend
- What: the migration above (tables, rows, grants), the Prisma models, both models in
  `scoped-models.ts`. Data model doc: `permissions`, `role_permissions` marked built.
  Module doc `rbac`: the two tables.
- Verify: integration test `tests/integration/database/permissions.spec.ts` (as the
  owner): exactly the four permissions; each of the four roles holds exactly its one
  (AC1); the API's role may read both tables and may not insert, update or delete
  (extend `app-role.spec.ts` if that is where grants are checked). `migrate dev` shows no
  drift.
- AC: AC1

### Step 2 — Who holds which permission here
- Scope: backend
- What: `src/rbac/permissions.ts`; `PersonHere`;
  `RoleAssignmentRepository.findPermissionNamesInCompany` replacing
  `hasAssignmentInCompany`; `RbacService.findPersonHere`. `hasAccessHere` stays until
  Step 4 moves the guard off it.
- Verify: integration tests in `tests/integration/rbac/rbac-access.spec.ts`, reworked
  from `hasAccessHere`: the company owner has `has_full_owner_access` at every restaurant
  of the company; a cook assigned to A1 has `has_full_cook_access` at A1 and nothing at
  A2; an owner of another company of the same partner has nothing; a person of another
  partner has nothing; no restaurant in scope → error.
- AC: AC4 (the 403 rests on it)

### Step 3 — Action names, policies, the config and the gate
- Scope: backend
- What: `MethodName` to `src/common/method-name.ts` (public list now imports it from
  there); `action-name.ts`; `policies.ts` with `basePolicy`; `route-policies.ts` with
  `routePolicy(...)` and the entries for `AuthController.session` and
  `AuthController.signOut`; `PermissionGate`; `RbacModule` provides the token and the
  gate and exports the gate. `nest-dev.md` (Permission / Role System) updated from
  "not built yet" to what is built.
- Verify: unit tests — `tests/unit/rbac/action-name.spec.ts`
  (`MenuController`, `updateDish` → `menu.updateDish`; a class not ending in
  `Controller` → error); `tests/unit/rbac/policies.spec.ts` (`basePolicy` yes for each
  of the four, no for none); `tests/unit/rbac/permission-gate.spec.ts` (the policy of
  the action is run; no policy → no; `allowedActions` lists exactly the yes ones).
- AC: AC3, AC5 (the parts they rest on)

### Step 4 — The guard runs the gate
- Scope: backend
- What: `SignedInGuard` — after the sign-in, `findPersonHere` and
  `PermissionGate.allows(actionNameOf(class, handler.name), person)`; no → 403.
  `hasAccessHere` and `hasAssignmentInCompany` removed. Module docs `rbac` and `auth`
  updated.
- Verify:
  - unit `tests/unit/auth/signed-in.guard.spec.ts` updated: a policy that says no → 403;
    yes → passes and remembers the person;
  - integration `tests/integration/rbac/gate-on-routes.spec.ts`: a test-only controller
    added to the config by `overrideProvider(routePoliciesToken)` with a policy that says
    no — signed-in Owner → 403, and the handler did not run (a flag it sets stays
    unset) (AC5); with a policy that says yes → 200;
  - the existing session and sign-out tests pass unchanged (AC6), and
    `closed-by-default.spec.ts` still passes.
- AC: AC5, AC6

### Step 5 — `GET /api/rbac/allowed-actions` and the route test
- Scope: backend, shared (types + SDK)
- What:
  - `AllowedActionsData` in `code/shared/src/api/rbac/rbac-types.ts`;
    `rbacApi(send).getAllowedActions()` in `rbac-api.ts`; both exported from
    `index.ts`.
  - `RbacController.allowedActions`, `AllowedActionsResponse`,
    `RbacService.findAllowedActions`; its config entry with `basePolicy`.
  - `findRoutesWithoutPolicy(app)` in `tests/support/routes.ts`: every route from
    `listRoutes` that is on no public list and has no config entry, named as
    `METHOD /path (action.name)`.
  - Docs: `api-contracts.md` row for the endpoint (built, with its answer);
    module doc `rbac` (controller, gate, config); ADR-0021's list of SDK functions if it
    keeps one.
- Verify:
  - integration `tests/integration/rbac/every-route-has-a-policy.spec.ts`: on the real
    app → none; with a test-only controller not in the config → its route is named (AC2);
  - integration `tests/integration/rbac/allowed-actions.spec.ts`: the Owner of Demo
    Restaurant's company, signed in at Demo Restaurant → exactly `auth.session`,
    `auth.signOut`, `rbac.allowedActions` (AC3); no cookie → 401; a person whose only
    role is in another company of the same partner → 403 (AC4);
  - SDK unit test `code/shared/tests/unit/api/rbac/rbac-api.spec.ts`:
    `getAllowedActions` calls `GET /rbac/allowed-actions` and returns the data;
  - `yarn nx run-many -t lint test integration-test` green.
- AC: AC2, AC3, AC4

## Risks

- **Partly public routes at their closed address now give 403 to a signed-in person**
  instead of running (see Design). Nothing uses them that way; it is stricter.
- **The permissions are read on every closed request** — twice on the allowed actions.
  One query; fine at today's load.
- **A policy that needs a record** (ADR-0022: a service runs the gate again) is not built
  here — no route needs one yet. It comes with the first that does (menu stories).
