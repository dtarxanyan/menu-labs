---
story: ML-0014
spec: SPEC-0002
started: 2026-11-14
last_updated: 2026-11-15
---

# Report: ML-0014 Permissions through gates and policies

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
| 1 | Permissions in the database | ✅ | ✅ |
| 2 | Who holds which permission here | ✅ | ✅ |
| 3 | Action names, policies, the config and the gate | ✅ | ✅ |
| 4 | The guard runs the gate | ✅ | ✅ |
| 5 | `GET /api/rbac/allowed-actions` and the route test | ✅ | ✅ |

_Implemented = Claude completed code generation for this step._
_Verified = developer reviewed, ran checks, and confirmed the step is done._

## Step notes

### Step 1 — Permissions in the database
Notes: Migration `20261114190129_add_permissions_and_role_permissions` — both tables,
the four permissions and each role's one joined by name, `GRANT SELECT` only, no RLS
(platform-level). Models `Permission`, `RolePermission` and `Role.rolePermissions`;
both classed `platform` in `scoped-models.ts`. A second `migrate dev --create-only`
came out empty, so the schema and the migration agree. Tests:
`tests/integration/database/permissions.spec.ts` — the four permissions, each role
exactly its one (AC1), a repeat refused, no RLS, the API's role SELECT only and refused
a write. Docs: data model row marked built; `rbac` module doc lists both tables.

### Step 2 — Who holds which permission here
Notes: `src/rbac/permissions.ts` — the four names as constants; `src/rbac/policies.ts`
— `PersonHere` (the policy type and `basePolicy` follow in Step 3).
`RoleAssignmentRepository.findPermissionNamesInCompany` — one query from
`role_assignments` through `roles` and `role_permissions` to `permissions`, replacing
`hasAssignmentInCompany`. `RbacService.findPersonHere` — the company of the restaurant in
scope, then those names as a set; no company or no row → empty. `hasAccessHere` now asks
`findPersonHere` and is true for any permission — the same answer as before — until the
guard moves to the gate in Step 4. Its "no restaurant in scope" error now reads
"Permissions are read only with a restaurant in scope". Tests in
`tests/integration/rbac/rbac-access.spec.ts`: owner at every restaurant of the company;
cook at A1 only; an admin at company level who also cooks at A1 gets both there and only
admin at A2; another company's Owner and another partner's person get nothing; the
identity is kept; no restaurant → error. Backend unit and integration suites green
(186 + 238).

### Step 3 — Action names, policies, the config and the gate
Notes: `MethodName` moved to `src/common/method-name.ts`; the public list imports it
from there. `actionNameOf` in `src/rbac/action-name.ts`. `Policy` and `basePolicy` added
to `src/rbac/policies.ts`. `routePolicy(...)`, `RoutePolicy` and `routePoliciesToken` in
`src/rbac/route-policy.ts`; the config `routePolicies` in `src/rbac/route-policies.ts`
with `auth.session` and `auth.signOut` (`rbac.allowedActions` joins in Step 5).
`PermissionGate` builds its map once and stops the app if one action has two policies.
`RbacModule` provides the config under the token and the gate, and exports the gate. The
guard does not use it yet (Step 4). Unit tests in `tests/unit/rbac/`: `action-name`
(`MenuController`, `updateDish` → `menu.updateDish`; several words; a class not named
`<Resource>Controller` → error), `policies` (`basePolicy` yes for each of the four, no
for none or another permission), `permission-gate` (the action's own policy decides; no
policy → no; `allowedActions` exactly the yes ones; two policies for one action →
error). `nest-dev.md`, Permission / Role System: what is built. Typecheck, lint, unit
(199) and integration (238) green.

### Step 4 — The guard runs the gate
Notes: `SignedInGuard` takes `PermissionGate`; after the sign-in it asks
`RbacService.findPersonHere` and `allows(actionNameOf(class, handler.name), person)` — a
no, or no policy, is 403 before the handler. `hasAccessHere` removed from `RbacService`
and its tests. Unit `tests/unit/auth/signed-in.guard.spec.ts` uses the real gate with a
test policy: a yes passes and keeps the person; a no → 403 and keeps nobody; a closed
method with no policy → 403; the policy still runs after a refresh. Integration
`tests/integration/rbac/gate-on-routes.spec.ts` on the real app, the config overridden
with the test's routes: the Owner signed in gets 403 where the policy says no and the
handler does not run (AC5); 200 where it says yes; 403 for a route with no policy,
handler not run; 401 without a sign-in. The session and sign-out tests pass unchanged
(AC6), as does the closed-by-default test. Docs: module docs `auth` and `rbac`;
`nest-dev.md` "Checks are by permission". Typecheck, lint, unit (200) and integration
(237) green.

### Step 5 — `GET /api/rbac/allowed-actions` and the route test
Notes: Shared: `AllowedActionsData` (`code/shared/src/api/rbac/rbac-types.ts`),
`rbacApi(send).getAllowedActions()` (`rbac-api.ts`), the `rbac` group in
`createApiClient`, the type exported from `index.ts`. Backend: `RbacController`
(`GET rbac/allowed-actions`), `AllowedActionsResponse`, `RbacService.findAllowedActions`
(the gate's `allowedActions` on `findPersonHere`), its config entry with `basePolicy`.
`findRoutesWithoutPolicy(app)` in `tests/support/routes.ts`. Tests:
`tests/integration/rbac/every-route-has-a-policy.spec.ts` — the real app has none
missing; a test controller outside the config is named route by route, with its action
(AC2). `tests/integration/rbac/allowed-actions.spec.ts` — Demo's seeded Owner signed in
at Demo Restaurant gets exactly `auth.session`, `auth.signOut`, `rbac.allowedActions`
(AC3); no sign-in → 401; the Owner of another company of the same partner → 200 at her
own restaurant, 403 at Demo (AC4); the partner's domain → 401. SDK unit test
`code/shared/tests/unit/api/rbac/rbac-api.spec.ts`. Docs: `api-contracts.md` row (built,
with the answer); module doc `rbac` (endpoint, gate, config, depends on `auth`); a note
in ADR-0021 for the `rbac` group. Typecheck, lint and unit tests of all five projects
green; backend integration 243 green.

## Deviations
- **Step 3 — one more file, `src/rbac/route-policy.ts`.** The plan put `routePolicy(...)`
  and `routePoliciesToken` in `route-policies.ts` beside the config. But the config
  imports the controllers, and the gate needs the token: a service that injects the gate
  would then close a cycle of imports (`auth.controller` → `auth.service` →
  `rbac.service` → gate → config → `auth.controller`). So the helper, its type and the
  token live in `route-policy.ts`, which imports no controller; `route-policies.ts` holds
  only the list. Recorded in `nest-dev.md`.
- **Step 5 — the SDK function, outside the story's "backend" scope**, as the plan
  decided: `rbacApi(send).getAllowedActions()` and the `rbac` group in
  `createApiClient`, with its unit test.
- **Step 5 — the fake API clients of `admin` and `partners` tests**
  (`tests/support/fake-api-client.tsx`) gained an `rbac` group with
  `getAllowedActions: vi.fn()`. Not in the plan: they are typed to satisfy `ApiClient`,
  so the new group broke both apps' typecheck without it.
- **Review — Step 5's route test also checks controller names.** Action names come from
  the class name, so two controller classes of one name would share them and one could
  run under the other's policy. `findControllerNamesUsedTwice` in
  `tests/support/routes.ts` and two tests in `every-route-has-a-policy.spec.ts`: the real
  app has none; a name two classes share is named with their paths. The developer chose
  the test over prefixing action names with the module, which would amend ADR-0022.
- **Review — docs.** The modules index lists `permissions` and `role_permissions` for
  `rbac`; ADR-0022 has a note that two of its open questions are answered in
  `nest-dev.md`; the `rbac` module doc no longer lists files for the config;
  `nest-dev.md` Testing describes the policy route test.

## Open issues
- **Document — SPEC-0002 §13 is stale** (developer, 2026-11-15: "fix it"). It says the
  gates' open questions (ADR-0022) are not decided yet; two of them were answered while
  planning this story and are recorded in `nest-dev.md` and a note in ADR-0022 — where
  the config and the policies live (`rbac`), and today's closed routes' policy
  (`basePolicy`). A spec changes only through `/spec`, with a version bump and a
  changelog entry.

  **Resolved 2026-11-15:** SPEC-0002 v1.3 updates §13 through `/spec`.
<!-- If a phase is blocked, it is marked 🚫 above and a "Blocked on: <what>" line sits
     here, so a later session resumes waiting on the human instead of re-attempting
     the work. -->
