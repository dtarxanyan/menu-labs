# Plan: ML-0026 Guests, identity kinds and role groups

## Acceptance criteria

- [x] AC1 — GIVEN a `staff` identity with no email or no password, or a `guest` identity with an email or a password, WHEN it is written THEN the database refuses it
- [x] AC2 — GIVEN any identity WHEN its kind is changed THEN the database refuses it
- [x] AC3 — GIVEN a `guest` identity WHEN a role assignment of any role is written for it THEN the database refuses it; AND GIVEN a `staff` identity WHEN the `guest` role is assigned to it THEN it is refused (spec §12)
- [x] AC4 — GIVEN the migration has run WHEN the identities and roles are read THEN every existing identity is `staff`, the four staff roles are in the group `staff`, and `guest` is in the group `guest`
- [x] AC5 — GIVEN a `guest` identity WHEN anyone signs in by email THEN it is never found, and staff sign-in works as before
- [x] AC6 — GIVEN guests of two partners WHEN one partner's scope reads `guests` THEN only its own rows are seen, through the app and through the database's policies

## Decisions taken while planning (developer, 2026-11-29)

1. **One Postgres enum `audience`** — `public`, `staff`, `client`, `partner`: the audiences
   of the API's paths ([ADR-0028](../../architecture/adr/ADR-0028-api-paths-by-audience.md)),
   named for itself, not for a table, since several tables share it — as `language`. No
   table of audiences: the list changes only with the code.
2. **`roles.audience`**, not a "group": owner, admin, cook, accountant are `staff`; the
   new role `guest` is `public`. (`group` is a reserved word in SQL.)
3. **`identities.audience`**, not a `kind` of `staff` / `guest`: the same enum, never
   changed. One person has a separate identity per audience — a guest who registers later
   (roadmap item 20) gets a new `client` identity, and how the `public` one's history
   reaches it is decided then. **A role's audience equals its identity's.**
4. **No module `guest` yet**: this story makes the table, its rules and its Prisma model;
   the module, its repository and its description come with ML-0028, the first code to
   read or write a guest ("a module is created when something needs it", `nest-dev.md`).
   The story's line is changed and the change recorded under Deviations.

So in this story's ACs, "kind" reads `audience`, "`guest` identity" reads an identity of
audience `public`, and "the group `staff` / `guest`" reads the audience `staff` / `public`.

## Design (LLD)

- **No trigger.** The cross-table rules are held by composite foreign keys, as the
  company and restaurant ties are (ML-0011): a row that points at an identity or a role
  also carries the audience it expects, and the key requires the pair to exist.
- **Components / classes:**
  - `prisma/schema.prisma` — enum `Audience` (`@@map("audience")`); `Identity.audience`,
    `email String?`, `passwordHash String?`, `@@unique([id, audience])`; `Role.audience`,
    `@@unique([id, audience])`; `RoleAssignment.identityAudience`, `roleAudience` and its
    `identity` and `role` relations made composite; new model `Guest` (`@@map("guests")`),
    partner-owned, with a `///` comment naming ADR-0033 and ML-0028.
  - `src/auth/identity.repository.ts`, `prisma-identity.repository.ts` — `createIdentity`
    writes `audience: 'staff'`; `findIdentityByEmail` looks only among `staff` identities
    and returns `{ id, passwordHash }` with the hash never null (a `staff` identity always
    has one, by the database's rule).
  - `tests/support/routes.ts` — `audiencePrefixes` becomes `Object.values(Audience)` from
    the generated client, so a path under an audience the enum does not know fails the
    route test. (An audience with no route yet — `client`, `partner` — is allowed.)
- **Key signatures:** unchanged — `IdentityRepository.createIdentity({ email, passwordHash })`,
  `findIdentityByEmail(email): Promise<{ id: string; passwordHash: string } | null>`.
- **Flow:** nothing new runs. Sign-up and sign-in behave as before; the database refuses
  what breaks the rules.
- **Data** — one migration, `add_audiences_and_guests` (`migrate dev --create-only`, then
  the hand-written part):
  1. `CREATE TYPE "audience" AS ENUM ('public', 'staff', 'client', 'partner')`.
  2. `roles.audience audience NOT NULL` — added with `staff` for the four rows there, then
     no default; `INSERT` the role `guest` with `public`; unique (`id`, `audience`).
  3. `identities.audience audience NOT NULL DEFAULT 'staff'` — every existing row becomes
     `staff`; the default keeps the code and tests that write staff identities as they are,
     and a guest written without an audience lands on `staff` and is refused by the
     check below, never let through. `email` and `password_hash` drop `NOT NULL`. CHECK
     `identities_sign_in_by_audience`: `staff` has both an email and a password, `public`
     has neither; `client` and `partner` are refused until their stories say what they
     hold. Unique (`id`, `audience`).
  4. `role_assignments` gains `identity_audience` and `role_audience`, both
     `audience NOT NULL DEFAULT 'staff'`, CHECK both `staff`; its foreign keys to
     `identities` and `roles` are replaced by (`identity_id`, `identity_audience`) →
     `identities` (`id`, `audience`) and (`role_id`, `role_audience`) → `roles`
     (`id`, `audience`), `ON UPDATE RESTRICT`. A staff identity cannot take the `guest`
     role, a `public` identity no role at all.
  5. `guests` — `id`, `partner_id` (default from the context), `identity_id` unique,
     `identity_audience audience NOT NULL DEFAULT 'public'` with CHECK `public`,
     (`identity_id`, `identity_audience`) → `identities` (`id`, `audience`)
     `ON UPDATE RESTRICT`, `secret_hash` (SHA-256 of the cookie's secret) unique,
     `created_at`, `updated_at`. RLS `ENABLE` + `FORCE`, the partner-owned policy. Grant
     `SELECT` to `menulabs_app` only — ML-0028 grants what the scan writes. The current
     table's column comes with `spots` (ML-0027 / ML-0028).
  6. **The audience never changes.** The API's role has no `UPDATE` on `identities` at
     all, and every row pointing at an identity carries its audience under
     `ON UPDATE RESTRICT`. The owner (migrations, the seed) can still change the audience
     of an identity nothing points at: only a trigger could stop that, and triggers are
     barred (`nest-dev.md`, Data Access) — see Risks.

## Steps

### Step 1 — The `audience` enum, roles' and identities' audiences, the guests table
- Scope: migration
- What: the migration and `schema.prisma` of the Data section; `data-model.md` (identities,
  roles, role assignments, guests: built); the `auth` and `rbac` module descriptions;
  ADR-0033's note (audience instead of kind and group; one identity per audience; the
  history at registration left to item 20).
- Verify: `prisma migrate dev` afterwards shows no change; a new
  `tests/integration/database/audiences-and-guests.spec.ts` proves AC1 (each bad
  identity refused), AC2 (as the API role, any change refused; as the owner, refused for
  an identity with a role assignment or a guest row), AC3 (a `public` identity's
  assignment refused; the `guest` role for a staff identity refused), AC4 (after the
  migrations, the seed's and the tests' identities are `staff`; the four roles `staff`,
  `guest` `public`), AC6 (as the API role, partner A's scope sees only A's guests; with
  no scope none); every existing suite passes.
- AC: AC1, AC2, AC3, AC4, AC6

### Step 2 — Sign-in among staff identities only
- Scope: backend
- What: `IdentityRepository` as in the Design; `createIdentity` writes `audience: 'staff'`.
- Verify: `tests/integration/auth/sign-in.spec.ts` gains AC5 — with a `public` identity in
  the database, signing in by any email never reaches it, and the existing sign-in tests
  pass unchanged; `auth-repositories.spec.ts` covers `findIdentityByEmail` skipping a
  non-staff identity.
- AC: AC5

### Step 3 — Route prefixes from the `audience` enum
- Scope: backend (tests)
- What: `tests/support/routes.ts` takes the audiences from the generated `Audience`; the
  route test's own check gains a route under an unknown prefix (`guest/…`) and expects it
  named; `nest-dev.md` (Testing) says the prefixes come from the enum.
- Verify: `tests/integration/app/route-prefixes.spec.ts` passes, and names the
  `guest/prefix-check` route as under no audience's prefix.
- AC: — (decision 1: routes and the database use one list)

## Risks
- **AC2 as written is not fully held.** "The database refuses any change of an identity's
  audience" holds for the API's role and for any identity something points at; the owner
  can still change a bare identity's. Closing that needs a trigger — an exception to
  `nest-dev.md`'s rule, the developer's to make. Recommended: accept, and record it under
  Deviations.
- `client` and `partner` identities are refused by the check until their stories define
  them; those stories change the check.
