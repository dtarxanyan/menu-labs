---
story: ML-0023
started: 2026-11-15
last_updated: 2026-11-15
---

# Report: ML-0023 Plain and management modules in the backend that is built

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
| 1 | `domain` into `pages`; the scope from `auth` | ✅ | ✅ |
| 2 | `rbac` given the company; the gate and the registries | ✅ | ✅ |
| 3 | `menu-management` | ✅ | ✅ |
| 4 | The import-rules test; docs | ✅ | ✅ |

_Implemented = Claude completed code generation for this step._
_Verified = developer reviewed, ran checks, and confirmed the step is done._

## Step notes

### Step 1 — `domain` into `pages`; the scope from `auth`
Notes: `domain.repository.ts` and `prisma-domain.repository.ts` moved to `src/pages/`;
`PagesService.resolveAddress(requestHost)` — the partner, and the slug the address names
(whether a restaurant has it is not `pages`' to say) — and `findPartnerAddress`, both from
the old `DomainService`; `PagesModule` imports only `database` and exports
`PagesService` too. `src/auth/address-scope.service.ts` — `AddressScopeService.resolveScope`
asks `pages`, then `RestaurantService.findRestaurantIdBySlug` (new, over the repository's
method) in that partner's scope; `AuthModule` provides and exports it; the request-context
middleware and `AuthService` (sign-in's restaurant address) call it. `src/domain/` gone;
`AppModule` no longer imports it. Tests: `tests/unit/auth/address-scope.service.spec.ts` —
the old `DomainService.resolveScope` cases, word for word, over the real
`PagesService.resolveAddress` and a fake restaurant lookup (AC2);
`tests/unit/pages/resolve-address.spec.ts` (new, 5); integration
`tests/integration/auth/address-scope.service.spec.ts` (the seeded addresses, AC2),
`tests/integration/pages/partner-address.spec.ts`,
`tests/integration/pages/prisma-domain.repository.spec.ts` — moved from `domain`. The
request-context, sign-in and links tests unchanged and green (AC2). Typecheck, lint,
unit (257) and integration (330) green.

### Step 2 — `rbac` given the company; the gate and the registries
Notes: `RbacService.findPersonHere(identityId, companyId)` — the company from the caller;
it still refuses with no restaurant in scope, since role assignments are narrowed by it.
`AuthService.findPersonHere(identityId)` asks `restaurant` for the company, then `rbac`;
`AuthService.findAllowedActions` runs the gate on it. The guard calls
`AuthService.findPersonHere`. `PermissionGate` and `RbacController` (path `rbac`, action
`rbac.allowedActions`, unchanged) with `AllowedActionsResponse` moved to `src/auth/`.
`src/auth/public-endpoint.ts` keeps the type, `publicEndpoint()` and the token; the list
moved to `src/app/public-endpoints.ts`; `src/rbac/route-policies.ts` to
`src/app/route-policies.ts`; `src/app/registries.module.ts` (`@Global()`) provides both
tokens, `AppModule` imports it. `RbacModule` imports only `database`, has no controller.
Tests: imports moved with the files; the gate's unit test to `tests/unit/auth/`; the
guard's unit test fakes `AuthService` instead of `RbacService`; `rbac-access.spec.ts`
gives the restaurant's company; the route tests, the gate on routes, allowed-actions and
the guard's tests unchanged in what they assert and green (AC3). Typecheck, lint, unit
(257) and integration (330) green.

### Step 3 — `menu-management`
Notes: `src/menu-management/` — `MenuManagementModule` (imports `database`, `menu`,
`restaurant`, `menu-history`), `MenuController` and `RestaurantController` with the menu
DTOs, `MenuManagementService`: everything the old `MenuService` did with a transaction and
history, and `setRestaurantPublished` from `RestaurantService`; it uses the menu and
restaurant repositories through their exported tokens. `menu` keeps its repositories
(exported) and `MenuService.createMainMenu`, for sign-up; `restaurant` keeps its
repository and `RestaurantService` without publishing; both import only `database`, no
controllers. `AppModule` imports `MenuManagementModule` instead of `MenuModule` and
`RestaurantModule`; the registries name the controllers at their new place. The menus'
HTTP tests moved to `tests/integration/menu-management/`, unchanged in what they assert:
same answers, history rows and allowed actions (AC3). Typecheck, lint, unit (backend 257,
shared, partners, admin) and integration (330) green.

### Step 4 — The import-rules test; docs
Notes: `tests/unit/app/module-imports.spec.ts` — reads each module's `imports` (Nest's
`MODULE_METADATA.IMPORTS`) against the kinds: every plain module imports only `database`,
every management module only plain modules and `database`, and every class in a
`*.module.ts` under `src/` is in a list (9 tests, AC1). Shown failing once: `MenuModule`
given `RestaurantModule` → 1 failed of 9; undone. Docs: the modules index — a "Kind"
column, the rules and the test named, `domain` out, `menu-management` in; `domain`'s
description removed; `pages` (the `domains` table, `resolveAddress`,
`findPartnerAddress`, only `database`), `auth` (management: the scope, the gate,
allowed-actions), `rbac` (the company given, no endpoint, no gate), `menu` and
`restaurant` (plain, repositories exported, no endpoints), `menu-management` (new);
`nest-dev.md` — `src/pages/` for `src/domain/`, `AddressScopeService` for
`DomainService.resolveScope`, the service splits of `auth`. `git grep` finds no
`src/domain`, `DomainService` or `DomainModule` in the code and the current docs (AC4).
Typecheck, lint and unit (backend 266) green.

## Deviations
- **Step 2 — `auth-repositories.spec.ts` imports `RegistriesModule`** beside `AuthModule`:
  it builds `AuthModule` alone, and the guard it provides now reads the application's
  registries — the case the plan's Risks named. <!-- deviations from the plan, story, or (if any) parent spec -->

- **Review — four findings, all fixed (docs and one comment, no behaviour):**
  `routePoliciesToken`'s comment said `RbacModule` provides the config — now
  `RegistriesModule`; `nest-dev.md` (Permission / Role System) still put the public list
  in `auth`, the gate and the config in `rbac` — rewritten; `overview.md` and
  `api-contracts.md` called it the `auth` module's public list — now the application's,
  read by `auth`'s guard; notes added to ADR-0022 (config, gate, allowed actions moved)
  and ADR-0026 (`pages` owns `domains`).
- **Test — manual pass run by Claude on the local API, built from this story:**
  `pages/links` on `menulabs.localhost` gives the partner's links, on
  `demo.menulabs.localhost` the restaurant's too; `nobody.menulabs.localhost` and
  `nobody.localhost` are 404; the Demo Owner signs in to `demo.menulabs.localhost`, the
  code is exchanged, `allowed-actions` lists the same 16 actions as before, the staff
  and guest home pages answer 200; `allowed-actions` with no sign-in is 401. No code
  changed.
- **Document — no gaps**: no current doc names the `domain` module, `DomainService`, or
  the gate, the public list or the route policies at their old places. The roadmap's link
  moves to `done/` with the story.

## Open issues
_None yet._
<!-- If a phase is blocked, it is marked 🚫 above and a "Blocked on: <what>" line sits
     here, so a later session resumes waiting on the human instead of re-attempting
     the work. -->
