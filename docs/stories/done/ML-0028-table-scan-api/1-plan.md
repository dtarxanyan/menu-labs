# Plan: ML-0028 The table scan, in the API

## Acceptance criteria

- [x] AC1 — GIVEN no guest cookie WHEN a live table's code is scanned THEN a guest and its `guest` identity are made, the cookie is set on the partner's domain with a secret whose hash alone is stored, the table is the guest's current table, and the answer is where to go; AND GIVEN that cookie WHEN another table is scanned THEN no guest is made and the current table is the new one (spec AC12, API side)
- [x] AC2 — GIVEN table 10 with the published menu "Bar" WHEN it is scanned THEN the answer is `/menu/bar`; GIVEN "Bar" unpublished and its area's menu published THEN that menu; GIVEN neither, or none set, THEN the home page (spec AC13)
- [x] AC3 — GIVEN an unknown code, another restaurant's, or a deleted table's WHEN it is scanned THEN the answer is the home page, no guest is made and no cookie is set (spec AC7, AC14)
- [x] AC4 — GIVEN a guest whose current table is table 8 at Demo WHEN the current table is read at Demo THEN it is 8; AND WHEN it is read at another restaurant of the partner, or without a cookie, THEN there is none (spec AC15, API side)
- [x] AC5 — GIVEN any answer of this story WHEN it is read THEN it carries no table's code or id (spec §12)
- [x] AC6 — GIVEN a guest cookie WHEN it is sent to any `/api/staff/…` route THEN it is refused as no sign-in (spec §12, ADR-0033)
- [x] AC7 — GIVEN the restaurant is not published WHEN a code is scanned THEN it answers as an unknown address does, and nothing is made (spec §11)

## Decisions taken while planning (developer, 2026-12-01)

1. **The browser goes through the API.** The guest page (ML-0031) sends a `?table=` visit
   on, with a 302, to `GET /api/public/spots/scan?table=<code>` at the same address; the
   API finds or makes the guest, sets the cookie, keeps the current table and answers
   **302** to the page to open. No script, the cookie comes from the API itself. A `GET`
   that changes data — an exception to `nest-dev.md` (Controllers), recorded there: a scan
   is a link by its nature, anyone may already pass it on.
2. **The guest cookie is the one cookie with a `Domain`** — the partner's domain, as the
   API resolved it (`pages`), never taken from the request: `guestSecret`, 32 random
   bytes, its SHA-256 alone in `guests`; `HttpOnly`, `Secure` (the `SECURE_COOKIES`
   setting), `SameSite=Lax`, `Path=/api`, 400 days. Recorded in `nest-dev.md`.
3. **One current table per guest, across the partner** — `guests.current_spot_id`; a scan
   in another restaurant replaces it. Tied by (`current_spot_id`, `partner_id`) to
   `spots`, so always the partner's; another restaurant's table is not seen in this one's
   scope, so the header there shows none. Deleting a table clears it.
4. **The guard does not touch guests yet.** Both routes are public; the controller reads
   `guestSecret` with `@RequestCookie`. A guest cookie on a staff route is no sign-in:
   401. The `guest` role gets no permission until orders need one.
5. **The routes** — in `auth`, as ADR-0033 places the scan, one `PublicSpotController`:
   `GET /api/public/spots/scan?table=` → 302 (the table's menu if published, else its
   area's if published, else home; a wrong code, a deleted table's, another restaurant's
   or an unpublished restaurant → home, nothing made, no cookie); `GET
   /api/public/spots/current` → 200 `{ spot: { number } | null }`. `table` is only a
   string to the DTO: a garbled one goes home, never 400 (FR19).

## Design (LLD)

- **Components / classes:**
  - Migration `add_guest_current_spot` — `spots` unique (`id`, `partner_id`); `guests`
    gains `current_spot_id uuid NULL` with the key (`current_spot_id`, `partner_id`) →
    `spots` (`id`, `partner_id`); `GRANT INSERT, UPDATE ON guests` to `menulabs_app`.
  - `src/guest/` (plain, new) — `guest.module.ts`, `guest.repository.ts`,
    `prisma-guest.repository.ts`: `findGuestBySecretHash(hash)`,
    `createGuest({ identityId, secretHash, currentSpotId })`,
    `setCurrentSpot(guestId, spotId)`, `clearCurrentSpot(spotId)` (one `updateMany`).
  - `src/spot/spot.repository.ts` — `findSpotByCode(code)`: the live table of the
    restaurant in scope with that code, or null.
  - `src/pages/page-addresses.ts` — a page `restaurantMenu` (`/menu/<slug>`) and
    `restaurantMenu(restaurantAddress, slug)`.
  - `src/common/response-cookies.decorator.ts` — `CookieOptions` gains `domain?`.
  - `src/auth/` —
    - `guest-cookie.ts` — `GuestCookie`: `guestSecretCookieName`, its attributes, set with
      the partner's domain;
    - `identity.repository.ts` — `createGuestIdentity(): { id }` (audience `public`);
    - `scan.service.ts` — `ScanService`, a third service of `auth` (beside `AuthService`
      and `SessionService`, nest-dev.md, Services): `scan(code, guestSecret?)` →
      `{ redirectUrl, newGuestSecret? }`, `currentSpot(guestSecret?)` →
      `{ number } | null`;
    - `public/public-spot.controller.ts` — `PublicSpotController` (`public/spots`),
      `public/dto/scan.query.ts`, `public/dto/current-spot.response.ts`;
    - `auth.module.ts` imports `guest`, `spot`, `area`.
  - `src/spot-management/` — `deleteSpot` clears the table from guests in its unit of
    work; the module imports `guest`.
  - `src/app/public-endpoints.ts` — both routes, `publicOn: 'restaurantAddress'`.
  - `code/shared/src/api/` — `spots/spots-types.ts` gains `CurrentSpotData`; the SDK's
    `api.public.spots.current()`, for ML-0031's header.
- **Flow — the scan** (`ScanService.scan`, on a restaurant's address):
  1. The restaurant's settings; not published → the home page, nothing made (AC7).
  2. `table` not lower-case letters and digits, 1–16 → home. `findSpotByCode` → none (an
     unknown code, another restaurant's, a deleted table's) → home (AC3).
  3. In a unit of work: the guest by the hash of `guestSecret`, if any; else a new
     `public` identity and guest, with a new secret (`createSecretToken`); the current
     table set (AC1).
  4. The address: the table's own menu if live and published, else its area's, else home
     (AC2) — `menu`'s `findMenu`, `area`'s `findArea`, built by `PageAddresses`.
  5. The controller sets the cookie only for a new guest — on the partner's domain — and
     answers 302.
- **Flow — the current table:** the guest by the cookie's hash; their `current_spot_id`;
  `findSpot` in this restaurant's scope — another restaurant's or a deleted one is not
  found → `{ spot: null }` (AC4). Only `number` is answered (AC5).
- **Data:** the migration above. The seed clears Demo's tables from guests' current table
  before it removes them, as the API's role never removes a table.

## Steps

### Step 1 — The current table in `guests`, and the plain module `guest`
- Scope: migration, backend
- What: the migration; `schema.prisma` (`Guest.currentSpotId`, `Spot` unique (`id`,
  `partnerId`)); `src/guest/` and its description and row; `data-model.md` (guests, the
  current table); the seed clears Demo's tables from guests first.
- Verify: a second diff is empty; `audiences-and-guests.spec.ts` gains: a current table of
  another partner refused by the key; the API's role may now insert and update a guest;
  `prisma-guest.repository.spec.ts` — find by hash, create, set and clear the current
  table (one statement); the seed runs twice with a guest at a Demo table. Every suite
  passes.
- AC: — (ground for AC1, AC4)

### Step 2 — Deleting a table clears it from guests
- Scope: backend
- What: `spot-management` imports `guest`; `deleteSpot` calls `clearCurrentSpot` in its
  unit of work; the module's description.
- Verify: `staff-spots.spec.ts` — a guest whose current table is deleted has none after
  (spec AC7).
- AC: — (spec AC7, moved here from ML-0027)

### Step 3 — The scan
- Scope: backend
- What: `domain?` in `CookieOptions`; `guest-cookie.ts`; `createGuestIdentity`;
  `PageAddresses.restaurantMenu`; `findSpotByCode`; `ScanService.scan`;
  `PublicSpotController.scan`; the public-endpoints entry; `nest-dev.md` — the `GET`
  exception and the cookie `Domain` exception; `api-contracts.md`; the `auth` description.
- Verify: `tests/integration/auth/table-scan.spec.ts` (supertest) — no cookie: a guest,
  a `public` identity, `Set-Cookie` with `Domain=<partner domain>`, `HttpOnly`, `Path=/api`,
  `SameSite=Lax`, the stored hash equal to the cookie's SHA-256, the current table, a 302
  (AC1); with the cookie, another table: no new guest, the new current table (AC1); Bar
  published → `/menu/bar`, Bar unpublished and the area's published → that menu, neither →
  home (AC2); unknown, another restaurant's, deleted, garbled → home, no guest, no
  `Set-Cookie` (AC3); no `Location` or body names a code or an id (AC5); an unpublished
  restaurant → home, nothing made (AC7). Route tests pass.
- AC: AC1, AC2, AC3, AC5, AC7

### Step 4 — The current table, and the cookie on staff routes
- Scope: backend, shared
- What: `ScanService.currentSpot`, `PublicSpotController.current`, the public-endpoints
  entry; `CurrentSpotData` and `api.public.spots.current()`; `api-contracts.md`;
  ADR-0033's note (the current table, the guard, the role, the cookie);
  `.claude/local-development.md` (the guest cookie locally, `Domain=menulabs.localhost`).
- Verify: `table-scan.spec.ts` — table 8 read at Demo-like A1 is `{ number: 8 }`, at A2
  and with no or an unknown cookie `null` (AC4); the answer has only `number` (AC5); the
  guest cookie alone on `GET /api/staff/spots` and `GET /api/auth/session` is 401 (AC6);
  `shared`'s client test names the new group.
- AC: AC4, AC5, AC6

## Risks
- Every new browser that scans makes an identity and a guest; a limit per IP is not now
  (spec §4).
- A cookie with `Domain` on `localhost`-style hosts: browsers accept
  `Domain=menulabs.localhost`; the manual pass (and ML-0031) check it in a real browser.
