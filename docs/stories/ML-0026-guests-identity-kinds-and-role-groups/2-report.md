---
story: ML-0026
spec: SPEC-0003
started: 2026-11-29
last_updated: 2026-12-01
---

# Report: ML-0026 Guests, identity kinds and role groups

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
| 1 | The `audience` enum, roles' and identities' audiences, the guests table | ✅ | ✅ |
| 2 | Sign-in among staff identities only | ✅ | ✅ |
| 3 | Route prefixes from the `audience` enum | ✅ | ✅ |

_Implemented = Claude completed code generation for this step._
_Verified = developer reviewed, ran checks, and confirmed the step is done._

## Step notes

### Step 1 — The `audience` enum, roles' and identities' audiences, the guests table
Notes:
- Migration `20261129120000_add_audiences_and_guests`: enum `audience`; `roles.audience`
  (the four `staff`, new role `guest` `public`); `identities.audience` (default `staff`),
  email and password optional, CHECK `identities_sign_in_by_audience`;
  `role_assignments.identity_audience` / `role_audience` with composite keys replacing
  the plain ones and CHECK `role_assignments_staff_only`; `guests` with CHECK
  `guests_public_identity_only`, the partner policy, `SELECT` for the API. `migrate dev`
  cannot run non-interactively here: the SQL came from `prisma migrate diff`, hand-edited
  (`roles.audience` added with a default, then dropped), applied with `migrate deploy`; a
  second diff is empty.
- `Guest` is `partnerOwned` in `scoped-models.ts`. `Identity.guests` is a list to Prisma,
  which needs a unique pair for a one-to-one under the composite key; `identity_id` is
  unique, so there is at most one row.
- `findIdentityByEmail` now maps a missing hash to "not found": the build broke on the
  nullable column, so this part of Step 2's change came here; Step 2 still adds the
  staff-only look-up and AC5's tests.
- Tests: new `tests/integration/database/audiences-and-guests.spec.ts` (AC1–AC4, AC6, and
  a guest with a staff identity refused); the role lists in
  `companies-and-role-assignments.spec.ts` and `permissions.spec.ts` gain `guest` (no
  permissions yet); `test-data.ts` removes guests with their partner and identities; the
  seed test reads a nullable hash. Integration 67 suites, 623 tests; unit 30 suites, 353
  tests — all green.
- Docs: `data-model.md` (identities, roles, role assignments, guests built), the `auth`
  and `rbac` module descriptions, ADR-0033's note.

### Step 2 — Sign-in among staff identities only
Notes:
- `createIdentity` names `audience: 'staff'`; `findIdentityByEmail` looks by email and
  audience `staff` (`findUnique` with the extra filter), and keeps Step 1's null-hash
  guard. The interface's comments say "staff".
- Tests: `auth-repositories.spec.ts` — a created identity is `staff`, found by email; a
  guest identity has no email (AC5). `sign-in.spec.ts` — a guest of the partner sits in
  the database; Anna signs in as before, an empty form is 400, and the guest never gets a
  session (AC5). Integration 67 suites, 625 tests, green; typecheck and lint clean.

### Step 3 — Route prefixes from the `audience` enum
Notes:
- `tests/support/routes.ts`: `audiencePrefixes` is `Object.values(Audience)` from
  `src/generated/prisma/enums`.
- `route-prefixes.spec.ts`: a fourth rule-breaking route, `guest/prefix-check`, is named
  as under no audience's prefix.
- `nest-dev.md`, Testing: the route-prefix test and where its audiences come from.
- Integration 67 suites, 625 tests, green; typecheck and lint clean.

## Deviations
- **plan, 2026-11-29 — "kind" and "group" are `audience`** (developer): one enum
  `audience` (`public`, `staff`, `client`, `partner`), the API paths' audiences, on both
  `identities` and `roles`; a guest identity is `public`; a role's audience equals its
  identity's; one identity per audience. The story's ACs are read so (plan, Decisions);
  ADR-0033 gets a note in Step 1.
- **plan, 2026-11-29 — no module `guest` in this story** (developer): the table and its
  model only; the module, its repository and its description come with ML-0028.
  `0-story.md` changed to say so.
- **plan, 2026-11-29 — AC2 held for the API's role and for referenced identities only**
  (developer accepted): the owner can still change the audience of an identity nothing
  points at; closing it needs a trigger, which `nest-dev.md` bars.
- **implement, Step 1 — part of Step 2 done early**: making `password_hash` nullable broke
  the build in `findIdentityByEmail`, so its null-hash guard came in Step 1; Step 2 kept
  the staff-only look-up and AC5's tests (recorded at review).
- **implement, Step 1 — the migration from `prisma migrate diff`**, not
  `migrate dev --create-only` (`nest-dev.md`, Migrations): `migrate dev` refuses to run
  non-interactively here. The SQL was diffed against the local database, hand-edited,
  applied with `migrate deploy`; a second diff is empty (recorded at review).
- **review, 2026-11-29 — tests tightened, after Steps 1 and 2 were verified**: Step 1's
  `audiences-and-guests.spec.ts` names the key that refuses a guest's role assignment
  (`role_assignments_identity_id_identity_audience_fkey`) instead of any error; Step 2's
  `sign-in.spec.ts` AC5 test drops an empty-email check that tested the form, not
  guests, and is renamed. No application code changed. Both files green.

## Open issues
- **document, 2026-12-01 — SPEC-0003 §8 still says `kind` and `group`** (developer: change
  the spec): `identities` "`kind` added" and `roles` "`group` added" should read
  `audience` on both, as built. A spec change — through `/spec SPEC-0003` (version 1.1,
  changelog). Until then the story is not archived.

Blocked on: SPEC-0003 §8 changed to `audience` by the developer through `/spec SPEC-0003`;
then `/flow ML-0026` archives the story.
<!-- If a phase is blocked, it is marked 🚫 above and a "Blocked on: <what>" line sits
     here, so a later session resumes waiting on the human instead of re-attempting
     the work. -->
