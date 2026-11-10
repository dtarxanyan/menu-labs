---
story: ML-0011
spec: SPEC-0001
started: 2026-11-10
last_updated: 2026-11-10
---

# Report: ML-0011 Companies and role assignments in the API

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
| Document | 🚫 |

_⏳ = current phase · ✅ = complete · — = not started · 🚫 = blocked (see Open issues)_

## Plan steps

| Step | Title | Implemented | Verified |
|------|-------|:-----------:|:-------:|
| 1 | The scope rule for role assignments | ✅ | ✅ |
| 2 | Companies, roles and role assignments; sign-up moved onto them | ✅ | ✅ |
| 3 | The seed: Demo's company and a local owner | ✅ | ✅ |

_Implemented = Claude completed code generation for this step._
_Verified = developer reviewed, ran checks, and confirmed the step is done._

## Step notes

### Step 1 — The scope rule for role assignments
Notes:
- `partnerOwnedNarrowedByRestaurant` added to `ScopeRule`; no model uses it until Step 2.
- Reads, updates and deletes: `partnerId`, plus `OR: [{ restaurantId: null }, { restaurantId }]`
  when a restaurant is in scope. Creates: `partnerId` only — the caller's `restaurantId`
  (or `null`) is kept.
- `scopeFilter` now returns `Record<string, unknown>` (the `OR` is not a string); the
  restaurant-owned ownership fields are written out instead of reusing it — same result,
  same error with no restaurant in scope.
- `nest-dev.md`, Multi-Tenancy Scoping: the rule, and the exception to "a create names no
  owner" for a role assignment's restaurant.
- Unit tests: 7 new (126 in all), green; lint and Prettier clean.

### Step 2 — Companies, roles and role assignments; sign-up moved onto them
Notes:
- Migration `20261110120000_add_companies_roles_and_role_assignments`, written by hand
  from `prisma migrate diff`: `migrate dev --create-only` refuses to run without a
  terminal when a required column is added to a table with rows. Order: drop
  `restaurant_staff` and its enum; create `companies`; add `restaurants.company_id` empty,
  one company per restaurant matched through a temporary `source_restaurant_id`, then
  `NOT NULL` and the composite FK; `roles` and its four rows; `role_assignments`; RLS and
  grants.
- Prisma accepted both composite relations (`partner_id` in two relations, and an
  optional `restaurant_id` with a required `company_id`) in `schema.prisma`. Only
  `NULLS NOT DISTINCT` is hand-written; `prisma migrate diff` from the local database to
  the schema is empty, so the next migration will not drop it.
- Applied to the local database: Demo Restaurant, Ararat Grill and Ararat Steak each got
  a company with their name; the two `restaurant_staff` rows went with the table.
- New: `src/company/` (`CompanyService.createCompany`), `src/rbac/` (`RbacService.assignCompanyOwner`,
  `RoleRepository`, `RoleAssignmentRepository`). Removed: `src/staff/` and its test.
  `RestaurantService.createRestaurant` takes `companyId`.
- `nest-dev.md`, Permission / Role System: the `rbac` module and its name, roles as a
  table found by name, "`owner` only at company level" held by the application.
- Tests:
  - new `database/companies-and-role-assignments.spec.ts` — RLS, grants, the four roles;
    what the API sees at a restaurant, on the partner's domain and never across
    partners, by the policy alone and through the application (AC3); two assignments of
    one identity (AC4); exact repeats refused, at company level too; the three composite
    FKs refuse crossed links;
  - new `database/company-backfill.spec.ts` — builds its own database up to the
    migration before, adds two restaurants, runs this migration: a company each, named
    after it (AC2);
  - new `company/company.service.spec.ts`, `rbac/rbac.service.spec.ts` (company-level
    even with a restaurant in scope);
  - `auth/sign-up.spec.ts` — company, restaurant in it, one company-level `owner`
    assignment (AC1); the half-way failure now breaks at the assignment and leaves no
    company behind (AC5); the other ML-0006 cases unchanged in what they check (AC6);
  - `scope-defaults.spec.ts` — a company's partner, and a role assignment's partner but
    never its restaurant, from the context;
  - the other tests that create restaurants now give them a company.
- Results: unit 126, integration 113 (21 files), lint and typecheck green. An earlier run
  seemed slow: failing tests left connections open and Jest could not exit; with them
  passing, it exits on its own.

### Step 3 — The seed: Demo's company and a local owner
Notes:
- `prisma/seed.ts`: Demo's company (since Step 2) plus `owner@demo.localhost` /
  `demo-owner-password`, hashed with the API's own `hashPassword`, and its company-level
  `owner` assignment. Each found before it is created; the assignment by `findFirst`,
  because Prisma cannot look up a unique key with an empty restaurant — the database's
  unique rule refuses a repeat anyway. The email and password are exported for the test.
- Run twice on the local database: one owner, one assignment.
- `.claude/local-development.md`: the local owner and why it is safe.
- `tests/integration/prisma/seed.spec.ts`: the owner's company-level assignment; the
  password matches the stored hash, checked by its own scrypt parameters (the API has no
  password check until ML-0007); a second run adds no identity and no assignment.
- Results: unit 126, integration 115, lint and typecheck green.

## Deviations
- **One migration for the whole change** (Step 2), though it breaks the ML-0006 code that
  ran against the old tables — a one-off exception to "expand, then contract"
  (`nest-dev.md`, Migrations), decided by the developer in planning: nothing is deployed,
  and no older version runs on this database.
- **The seed gives Demo Restaurant its company in Step 2, not Step 3.** With
  `company_id` required, the old seed fails, and most integration tests run it. Step 3
  keeps the local owner.
- **Review (2026-11-10) — 6 findings, all fixed** (developer: "fix all"):
  - Step 2 — a second migration, `20261110180000_restrict_updates_on_company_links`:
    the three composite foreign keys are `ON UPDATE RESTRICT` instead of Prisma's
    `CASCADE`, so moving a company to another partner, or a restaurant to another
    company, is refused instead of silently carrying rows along (ADR-0010). `onUpdate:
    Restrict` in `schema.prisma`; two tests added (integration 117).
  - Docs: module descriptions for `company` and `rbac` added; `staff` removed; the index,
    `auth`, `restaurant` and `database` descriptions corrected; the data model marks
    `companies`, `roles`, `role_assignments` and `restaurants.company_id` built and drops
    `restaurant_staff`; `nest-dev.md`, Enums, no longer names a type that is gone.
- **Test (2026-11-10)** — no code changed. Every acceptance criterion mapped to a test;
  unit 126, integration 117, lint and typecheck green. Manual pass on the local API and
  database clean: sign-up made a company named after the restaurant and a company-level
  `owner`; the same email in capitals got 409 and created nothing; sign-up on a
  restaurant's address got 401; the seeded owner is in place; another partner's context
  sees no assignments and no companies; at Demo's address the API's role sees two
  company-level rows — Demo's owner and the new company's — as designed: the company is
  the application's check (ADR-0018). <!-- deviations from the plan, story, or (if any) parent spec -->

## Open issues
- **Docs audit (2026-11-10):** SPEC-0001 §8 still gives role assignments a `role` and
  lists no `roles` table; the code has `role_id` → `roles`, decided in planning
  (ADR-0018 revised). The developer chose to update the spec: v1.6 through `/spec`.
  The data model's platform-level class now names `roles` (fixed in the audit).

Blocked on: SPEC-0001 v1.6 — §8 with the `roles` table and role assignments' role taken
from it; the developer runs `/spec`.
<!-- If a phase is blocked, it is marked 🚫 above and a "Blocked on: <what>" line sits
     here, so a later session resumes waiting on the human instead of re-attempting
     the work. -->
