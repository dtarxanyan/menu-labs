---
story: ML-0028
spec: SPEC-0003
started: 2026-12-01
last_updated: 2026-12-01
---

# Report: ML-0028 The table scan, in the API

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
| 1 | The current table in `guests`, and the plain module `guest` | ✅ | ✅ |
| 2 | Deleting a table clears it from guests | ✅ | ✅ |
| 3 | The scan | ✅ | ✅ |
| 4 | The current table, and the cookie on staff routes | ✅ | ✅ |

_Implemented = Claude completed code generation for this step._
_Verified = developer reviewed, ran checks, and confirmed the step is done._

## Step notes

### Step 1 — The current table in `guests`, and the plain module `guest`
Notes:
- Migration `20261201150000_add_guest_current_spot` (from `migrate diff`, as in ML-0026
  and ML-0027): `guests.current_spot_id`, its index, the key (`current_spot_id`,
  `partner_id`) → `spots` (`id`, `partner_id`), the new unique (`id`, `partner_id`) on
  `spots`; hand-written `GRANT INSERT, UPDATE ON guests`. A second diff is empty.
- `src/guest/` — `GuestRepository` (find by hash, create, set and clear the current
  table); `module-imports.spec.ts` lists it as plain.
- The seed takes Demo's tables off guests' current table before it removes them; the
  test helper `removeTestPartner` does the same.
- Tests: `audiences-and-guests.spec.ts` (a current table of another partner refused; the
  API's role makes and changes a guest), `prisma-guest.repository.spec.ts`, `seed.spec.ts`
  (a run with a guest at a Demo table).
- Docs: module description `guest` and its row; `data-model.md` (guests).

### Step 2 — Deleting a table clears it from guests
Notes:
- `spot-management` imports `guest`; `deleteSpot` clears the table from guests in its unit
  of work. Its description says so.
- Tests: `staff-spots.spec.ts` — the guest at the deleted table loses it, another keeps
  theirs; its `afterEach` frees tables from guests before removing them.

### Step 3 — The scan
Notes:
- `CookieOptions` gains `domain?`; `guest-cookie.ts` (`GuestCookie`, `guestSecretCookieName`);
  `IdentityRepository.createGuestIdentity`; `PageAddresses.restaurantMenu`;
  `SpotRepository.findSpotByCode`; `ScanService.scan`; `PublicSpotController.scan`
  (`@Redirect(undefined, 302)`, as the SSO endpoint); the public-endpoints entry; `auth`
  imports `guest`, `spot`, `area`.
- `ScanQuery.table` is only `@IsOptional()`: a value of any shape reaches the service,
  which sends anything not a code home (FR19) — no 400.
- Tests: `tests/integration/auth/table-scan.spec.ts` — AC1, AC2, AC3, AC5, AC7, and 404 on
  an address naming no restaurant.
- Docs: `nest-dev.md` (Controllers — the `GET` exception, the guest cookie's `Domain`),
  `api-contracts.md`, the `auth` description.

### Step 4 — The current table, and the cookie on staff routes
Notes:
- `ScanService.currentSpot`, `PublicSpotController.current`, the public-endpoints entry;
  `CurrentSpotData` and `api.public.spots.current()` in `code/shared`; the fake SDK of
  `admin` and `partners`, and `shared`'s client test, gain the group.
- Tests: `table-scan.spec.ts` — AC4 (here, elsewhere, no or unknown cookie, a scan in
  another restaurant moves it, a deleted table), AC6 (`/api/staff/spots`,
  `/api/auth/session`, `/api/rbac/allowed-actions` with the guest cookie alone: 401).
- Docs: `api-contracts.md`; ADR-0033's note; `.claude/local-development.md` (the guest
  cookie locally).
- All checks: backend integration 74 suites, 732 tests; backend 360, `shared` 170, `admin`
  42, `partners` 163, `customers` 228 unit tests; typecheck and lint clean on all five.

## Deviations
- **plan, 2026-12-01 — the scan lives in a new `ScanService` in `auth`**, a third service
  beside `AuthService` and `SessionService`; approved with the plan.

- **implement, 2026-12-01 — all four steps built in one go** (developer: "implement all
  steps at once"): verified together, not one by one.

- **review, 2026-12-01 — four findings fixed, after the steps were verified:**
  - Step 3: `ScanService.scan` looked up the partner's domain for the cookie after the
    transaction had made the guest; a partner with no or two domains left a guest with no
    cookie and a 500. The domain is now found before anything is written; a test in
    `table-scan.spec.ts` (a second domain: 500, no guest).
  - Step 3: `tests/unit/auth/guest-cookie.spec.ts` — the cookie's options, `Secure` as
    `SECURE_COOKIES` says, its `Domain`.
  - `nest-dev.md` (Services) lists `ScanService` among `auth`'s services;
    `data-model.md` names `spots`' unique (`id`, `partner_id`).
  Integration 74 suites, 733 tests; backend unit 362; typecheck and lint clean.

- **test, 2026-12-01 — no code changed**; the manual pass in a browser (the cookie on
  `menulabs.localhost`, a staff route with the guest cookie alone, a deleted table, an
  unpublished restaurant) was clean.
- **document, 2026-12-01 — docs brought up to date** (developer: "update docs and
  archive"): `pages` and `spot` descriptions; ADR-0033's open questions marked answered;
  ML-0031's `0-story.md` (not started) rewritten to the scan as built — the page sends the
  browser to the API's scan, the header reads the current table in the browser.

## Open issues
_None yet._
<!-- If a phase is blocked, it is marked 🚫 above and a "Blocked on: <what>" line sits
     here, so a later session resumes waiting on the human instead of re-attempting
     the work. -->
