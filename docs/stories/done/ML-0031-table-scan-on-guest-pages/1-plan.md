# Plan: ML-0031 The table scan on the guest pages

## Acceptance criteria

<!-- Copied verbatim from 0-story.md -->
- [x] AC1 — GIVEN a browser with no guest cookie WHEN it opens `/?table=<code>` of a live table THEN the guest cookie is set on the partner's domain and the browser is on an address without `table=` (spec AC12)
- [x] AC2 — GIVEN table 10 with the published menu "Bar" WHEN it is scanned THEN the browser is on `/menu/bar`; GIVEN "Bar" unpublished and no area menu THEN on the home page (spec AC13)
- [x] AC3 — GIVEN an unknown or deleted code WHEN `/?table=<code>` opens THEN the home page shows with no message, no code in the address, and no cookie set (spec AC14)
- [x] AC4 — GIVEN a guest at table 8 at Demo WHEN they open any Demo guest page THEN the header shows "Table 8" in the page's language; AND at another restaurant of the partner no table is shown (spec AC15)
- [x] AC5 — GIVEN the seed has run WHEN `demo.menulabs.localhost/?table=demo01` and `?table=demo10` are opened THEN they land on Demo's home page with "Table 1", and on `/menu/bar` with "Table 10" (spec AC16)

## Design (LLD)

Decided in planning (developer, 2026-12-21):
1. "Table N" sits under the restaurant's name in the header's top row, small and grey.
2. One file, `code/customers/src/proxy.ts` (Next 16's name for middleware), catches
   `?table=` on every guest page and answers 302 — not a check in each page.
3. "Table N" shows in edit mode too: the same header in both views.

The API needs no change: the scan, the cookie and `api.public.spots.current()` are
ML-0028's.

- **Components / classes:**
  - `code/customers/src/proxy.ts` (new) — runs before a page is drawn. An address with
    `table` in its query is answered with a 302 to the API's scan at the same host; any
    other goes on untouched.
  - `code/customers/src/spot/scan-address.ts` (new) — pure: the scan's address, from the
    API address template, the request's `Host` without its port, and the code.
  - `code/customers/src/spot/current-spot-context.tsx` (new) — `CurrentSpotProvider`, in
    the root layout inside `ApiClientProvider`: asks `api.public.spots.current()` once per
    page load, in the browser. No table, an error or no answer: nothing is shown and
    nothing is said.
  - `code/customers/src/spot/current-table.tsx` (new) — `CurrentTable`: "Table 8" in the
    page's language, or nothing. A client component, given to the header as a slot, as
    `LanguageSwitcher` and `EditButton` are.
  - `code/shared/src/ui/sections/header/header.tsx`, `standard-header.tsx` (changed) — a
    new slot, `currentTable`, under the restaurant's name.
  - Changed to fill the slot: `home/home-view.tsx`, `menu/menu-view.tsx`,
    `editing/staff-home-view.tsx`, `editing/staff-menu-view.tsx`; `app/layout.tsx` (the
    provider).
  - `code/customers/intl/common/{hy,en,ru}.json` (changed) — `tableName`: "Սեղան
    {number}", "Table {number}", "Стол {number}", the admin's words (FR12a).
- **Key signatures:**
  - `proxy(request: NextRequest): NextResponse`
  - `scanAddress(parts: { apiAddressTemplate: string; host: string; code: string }): string`
    → `http://demo.menulabs.localhost:3000/api/public/spots/scan?table=demo08`
  - `useCurrentSpot(): { number: number } | null`
  - `HeaderProps.currentTable?: ReactNode`
- **Flow:**
  1. A phone opens `demo.menulabs.com/?table=demo08`. `proxy.ts` answers 302 to
     `demo.menulabs.com/api/public/spots/scan?table=demo08`.
  2. The API finds or makes the guest, sets the cookie, and answers 302 to the table's
     menu or the home page, without `table=`. A wrong code: to the home page, no cookie.
  3. The page is drawn on the server as before, knowing nobody.
  4. In the browser, `CurrentSpotProvider` asks for the current table; the header shows
     "Table 8". At another restaurant the API answers none, and nothing shows.
- **Two details:**
  - **An empty code** (`/?table=`) is a wrong code too, so it also goes through the scan
    and loses `table=`. Next's own matcher does not see an empty value, so the file checks
    the query itself rather than through `config.matcher`.
  - **Nothing moves when the table arrives.** The line is placed in the room already
    below the name inside the 48 px row, so neither the page nor the name shifts.
- **Data:** none. No new settings: the address comes from `API_ADDRESS_TEMPLATE`.

## Steps

### Step 1 — `?table=` goes to the scan
- Scope: frontend
- What:
  - `spot/scan-address.ts` and `proxy.ts`.
  - `react-dev.md`: `proxy.ts`, what it is for, and that it holds no other logic.
  - `local-development.md`: a scan is now opened at the guest page's own address.
  - Tests:
    - a 302 to the scan at the same host, from the home page, a menu and an unknown path;
    - the code escaped; an empty code sent on too; the first of two codes taken;
    - an address without `table` goes on untouched.
- Verify: tests, lint and the production build pass; with the API and the guest app
  running, `/?table=demo10` ends on `/menu/bar` with the `guestSecret` cookie on
  `menulabs.localhost`, and `/?table=wrong` ends on the home page with no cookie.
- AC: AC1, AC2, AC3

### Step 2 — The table's place in the header
- Scope: frontend
- What:
  - The `currentTable` slot in `Header` and `StandardHeader`, under the restaurant's
    name, in line with it on a page with the back arrow.
  - Tests, in `shared`: the slot is drawn with the name; without it the header is as now;
    it is outside the link to the home page.
- Verify: tests and lint pass.
- AC: AC4 (its place)

### Step 3 — "Table N" on every page
- Scope: frontend
- What:
  - `spot/current-spot-context.tsx`, `spot/current-table.tsx`, the provider in the layout,
    the slot filled in the two guest views and the two edit-mode views; the texts.
  - `react-dev.md`: a guest's page now makes two calls from the browser — the allowed
    actions and the current table.
  - Tests:
    - "Սեղան 8", "Table 8", "Стол 8" by the page's language;
    - nothing for no table, an error, or no answer;
    - asked once, and still shown after "Edit" and "Done";
    - on the home page and on a menu, in the guest's view and in edit mode.
- Verify: tests, lint and the build pass; on Demo, after `/?table=demo01` the home page
  says "Table 1", after `/?table=demo10` `/menu/bar` says "Table 10", at 360 px wide too,
  and the header's height is the same before and after the table arrives.
- AC: AC4, AC5
