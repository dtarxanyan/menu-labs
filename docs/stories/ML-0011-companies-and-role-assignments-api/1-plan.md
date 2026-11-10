# Plan: ML-0011 Companies and role assignments in the API

## Acceptance criteria

- [x] AC1 — GIVEN the MenuLabs sign-up page, WHEN a restaurant name, a new email and a valid password twice are submitted, THEN an identity, a company named after the restaurant under MenuLabs, the restaurant in that company and a company-level `owner` role assignment for that identity exist, with no restaurant-level assignment; AND the answer still carries the restaurant's admin address with a one-time code (spec AC1, without the SSO session — ML-0007)
- [x] AC2 — GIVEN restaurants that existed before the migration, WHEN it has run, THEN each belongs to a company of its own, named after it, under its partner (spec FR5)
- [x] AC3 — GIVEN a company-level assignment and assignments for two restaurants under one partner, and one under another partner, WHEN the API reads role assignments at the first restaurant's address, THEN it sees the company-level one and the first restaurant's only; AND on the partner's domain, all of that partner's; AND never the other partner's — through the application and through the database policy alone (spec §12)
- [x] AC4 — GIVEN one identity, WHEN it is given two assignments under one partner, THEN both are stored — one staff account per partner is no longer a rule (spec FR5, ADR-0018)
- [x] AC5 — GIVEN a sign-up that fails half-way, WHEN it is rolled back, THEN no identity, company, restaurant or assignment of it remains (spec §11)
- [x] AC6 — GIVEN the existing sign-up tests from ML-0006 (validation, 409s, slugs), WHEN they run against the new tables, THEN they still pass (spec AC2–AC4)

## Decisions taken in planning (2026-11-08 – 2026-11-10)

1. **One migration** for the whole change, though it breaks the ML-0006 code that runs
   against the old tables — a one-off exception to "expand, then contract"
   (`nest-dev.md`, Migrations): nothing is deployed, and no older version runs on this
   database. Recorded under Deviations when implemented.
2. **`restaurant_staff` is dropped with its rows**, not converted: the only real data is
   the seed's.
3. **The seed** creates the company "Demo Restaurant", Demo Restaurant in it, and an
   owner for signing in locally — `owner@demo.localhost` / `demo-owner-password` — with a
   company-level `owner` assignment. Local only; the seed never runs on AWS.
4. **A module of its own for companies**: `src/company/`, `CompanyService`.
5. **Roles are a table**, `roles`, not an enum: global, not tied to any table, ready for
   `role_permissions`. Platform-level, read-only to the API; its rows are created by the
   migration, because sign-up cannot work without `owner` and the seed never runs on AWS.
   Code finds a role by its unique `name`.
6. **One module owns access control: `rbac`** (`RbacService`) — `roles`,
   `role_assignments`, later `role_permissions`, and every permission check. It replaces
   `src/staff/`. "RBAC" is allowed as a name: a well-known term, recorded in
   `nest-dev.md` as an exception to "no abbreviations".
7. **`role_assignments.restaurant_id` has no database default.** The extension sets only
   `partnerId`; code passes `companyId` and `restaurantId` itself — empty for company
   level — taking the restaurant from the request where an operation needs it. How each
   group of controllers (partner, guest, staff) does that comes with those controllers.
8. **Composite foreign keys** keep links inside one partner and one company:
   `restaurants (company_id, partner_id)` → `companies (id, partner_id)`;
   `role_assignments (company_id, partner_id)` → `companies (id, partner_id)`;
   `role_assignments (restaurant_id, company_id)` → `restaurants (id, company_id)` —
   skipped by Postgres when `restaurant_id` is empty.
9. **Only exact repeats are refused**: unique (`identity_id`, `company_id`,
   `restaurant_id`, `role_id`) with `NULLS NOT DISTINCT`. Whether a person may hold two
   roles in one place is not decided here.
10. **"`owner` only at company level"** is held by the application: the role is in
    another table, and a check across tables would need a trigger, which `nest-dev.md`
    forbids. The only way to create an `owner` assignment is
    `RbacService.assignCompanyOwner`, which always leaves the restaurant empty.

## Design (LLD)

- **Components / classes:**
  - `src/database/scoped-models.ts` (changed) — a new scope rule,
    `partnerOwnedNarrowedByRestaurant`; `Company: 'partnerOwned'`, `Role: 'platform'`,
    `RoleAssignment: 'partnerOwnedNarrowedByRestaurant'`; `RestaurantStaff` removed.
  - `src/database/scope.extension.ts` (changed) — the new rule: reads and updates get
    `partnerId`, and when a restaurant is in scope also
    `OR: [{ restaurantId: null }, { restaurantId }]`; creates get `partnerId` only.
  - `src/company/` (new) — `company.module.ts`, `company.service.ts`,
    `company.repository.ts` (interface + token), `prisma-company.repository.ts`.
  - `src/rbac/` (new, replaces `src/staff/`) — `rbac.module.ts`, `rbac.service.ts`,
    `role.repository.ts` + `prisma-role.repository.ts` (`roles`),
    `role-assignment.repository.ts` + `prisma-role-assignment.repository.ts`
    (`role_assignments`).
  - `src/restaurant/` (changed) — a restaurant is created inside a company.
  - `src/auth/auth.service.ts`, `auth.module.ts` (changed) — sign-up uses `company` and
    `rbac` instead of `staff`.
  - `src/staff/` (removed).
  - `prisma/seed.ts` (changed) — decision 3.
  - Tests: `tests/support/test-data.ts` (changed — companies, roles, assignments in
    setup and removal), and the tests named in each step.
- **Key signatures:**
  - `CompanyService.createCompany(companyName: string): Promise<{ id: string }>` — under
    the partner in scope.
  - `CompanyRepository.createCompany(company: { name: string }): Promise<{ id: string }>`.
  - `RestaurantService.createRestaurant(restaurantName: string, companyId: string): Promise<{ id: string; slug: string }>`.
  - `RestaurantRepository.createRestaurant(restaurant: { name: string; slug: string; companyId: string })`.
  - `RbacService.assignCompanyOwner(identityId: string, companyId: string): Promise<void>`
    — a company-level `owner` assignment under the partner in scope.
  - `RoleRepository.findRoleIdByName(roleName: string): Promise<string | null>`.
  - `RoleAssignmentRepository.createRoleAssignment(roleAssignment: { identityId: string; companyId: string; restaurantId: string | null; roleId: string }): Promise<{ id: string }>`.
  - Endpoints: none new; `POST /api/auth/sign-up` keeps its request and response.
- **Flow — sign-up (FR5):**
  1. Hash the password and make the one-time code, before the transaction (as now).
  2. `TransactionService.run`:
     1. create the identity (platform level);
     2. in the partner's scope: `CompanyService.createCompany(restaurantName)`;
     3. in the partner's scope: `RestaurantService.createRestaurant(restaurantName, company.id)`;
     4. in the partner's scope: `RbacService.assignCompanyOwner(identity.id, company.id)`
        — finds the `owner` role's id, creates the assignment with `restaurantId: null`;
     5. in the restaurant's scope: create the one-time code (as now).
  3. Answer with the restaurant's admin address and the code (as now).
- **Data** — one migration, `<timestamp>_add_companies_roles_and_role_assignments`:
  - `companies`: `id`, `partner_id` (default from the context), `name`, timestamps;
    unique (`id`, `partner_id`); FK → `partners`. RLS: `partner_id` = the partner in
    context. Grants: `SELECT, INSERT`.
  - `restaurants.company_id`: added empty; for each existing restaurant a company with its
    partner and name is created — matched through a column `source_restaurant_id` added
    to `companies` for the migration and dropped at its end; then `NOT NULL`, unique
    (`id`, `company_id`), the composite FK, an index.
  - `roles`: `id`, `name` (unique), timestamps; rows `owner`, `admin`, `cook`,
    `accountant`. No policy. Grants: `SELECT`.
  - `role_assignments`: `id`, `partner_id` (default from the context), `company_id`,
    `restaurant_id` (empty allowed, no default), `identity_id`, `role_id`, timestamps;
    the FKs of decision 8, FK → `identities`, FK → `roles`; unique of decision 9; an index
    for each foreign key not covered by it. RLS: `partner_id` = the partner in context
    AND (no restaurant in context OR `restaurant_id` IS NULL OR `restaurant_id` = the
    restaurant in context). Grants: `SELECT, INSERT`.
  - `restaurant_staff` and the enum `restaurant_staff_role` dropped.

## Risks to check while implementing — stop and ask if one fails

- **What `schema.prisma` cannot express.** Prisma has no `NULLS NOT DISTINCT`, and may
  refuse a composite relation that mixes an optional column (`restaurant_id`) with a
  required one (`company_id`), or `partner_id` in two relations. Each such rule is
  hand-written in the migration only if `prisma migrate diff` from the migrations to the
  schema stays empty afterwards — otherwise the next `migrate dev` would drop it. If it
  is not empty, stop and ask.
- **The backfill on RDS.** Locally the migration's role is a superuser and Row-Level
  Security does not apply to it; on RDS it may. Already an open infrastructure item
  (the migration role on RDS); noted, not solved here.

## Steps

### Step 1 — The scope rule for role assignments
- Scope: backend
- What: the `partnerOwnedNarrowedByRestaurant` rule in `scoped-models.ts` and
  `scope.extension.ts` (reads, updates, deletes, upserts and creates, as in the Design).
  Record the class in `nest-dev.md`, Multi-Tenancy Scoping, replacing the "not built yet"
  note.
- Verify: unit tests in `tests/unit/database/scope.extension.spec.ts` — on a partner
  domain the filter is the partner alone; at a restaurant's address it adds "restaurant
  empty or this one"; a create gets `partnerId` and never `restaurantId`; changing the
  owner columns is still refused. `yarn nx test backend` green.
- AC: AC3 (the application half, at unit level)

### Step 2 — Companies, roles and role assignments; sign-up moved onto them
- Scope: migration + backend
- What: the migration and `schema.prisma` (Data); `scoped-models.ts` classes;
  `src/company/`; `src/rbac/` with both repositories and `assignCompanyOwner`;
  `RestaurantService` and its repository take `companyId`; sign-up as in the Flow;
  `src/staff/` removed and `AuthModule` imports `CompanyModule` and `RbacModule`; test
  support and the existing tests moved from `restaurant_staff` to the new tables. Record
  in `nest-dev.md`: the `rbac` abbreviation exception (Coding standards' naming rule),
  roles as a table found by `name`, and that `RbacService` holds every permission check
  (Permission / Role System).
- Verify:
  - `prisma migrate dev` applies it to the local database; every existing restaurant has
    a company named after it; `prisma migrate diff` from the migrations to the schema is
    empty.
  - Integration tests:
    - the migration on a database holding restaurants from before it — applied in a
      database of its own, with the earlier migrations, a partner and two restaurants,
      then this one: each restaurant has its own company with its name (AC2);
    - as the API's role, through the database policy alone: role assignments at a
      restaurant's address, on the partner's domain, never another partner's; companies
      by partner; roles readable, not writable (AC3);
    - through the application — `RbacService` / the repositories in a scope: the same
      three cases (AC3);
    - one identity with two assignments under one partner is stored; an exact repeat is
      refused, at company level too (AC4);
    - a restaurant pointing at another partner's company, and an assignment pointing at
      another company's restaurant, are refused by the database (decision 8);
    - sign-up creates the identity, the company named after the restaurant, the
      restaurant in it, and one company-level `owner` assignment, with none at restaurant
      level, and still answers with the admin address and a code (AC1);
    - a sign-up failing at the assignment rolls back the identity, the company and the
      restaurant (AC5);
    - the ML-0006 sign-up tests, moved to the new tables, pass unchanged in what they
      check (AC6).
  - `yarn nx test backend` and the integration suite green; lint clean.
- AC: AC1, AC2, AC3, AC4, AC5, AC6

### Step 3 — The seed: Demo's company and a local owner
- Scope: backend
- What: `prisma/seed.ts` creates the company "Demo Restaurant", Demo Restaurant in it,
  the identity `owner@demo.localhost` with `demo-owner-password` hashed by the API's own
  password hashing, and its company-level `owner` assignment — each found by a unique
  key before it is created, so it is safe to run again. Document the local owner in
  `.claude/local-development.md`.
- Verify: `tests/integration/prisma/seed.spec.ts` — the company, the restaurant in it,
  the owner and the assignment exist; a second run creates nothing new; the password
  checks against the stored hash. `yarn workspace backend prisma db seed` on the local
  database succeeds.
- AC: — (planning decision 3)
