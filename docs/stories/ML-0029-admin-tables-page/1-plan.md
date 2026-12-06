# Plan: ML-0029 The "Tables" page in the admin

## Acceptance criteria

- [ ] AC1 — GIVEN the Owner on "Tables" WHEN they create "Terrace", rename it "Garden" and set its menu THEN the list shows "Garden" with that menu; AND creating a second "Garden" shows that the name is taken (spec AC1)
- [ ] AC2 — GIVEN an empty area WHEN it is deleted THEN only the confirmation is asked, not where its tables go; GIVEN an area with tables, one with a menu of its own, WHEN it is deleted THEN the page asks where the tables go, then once about that menu, and the list then shows them in the chosen area (spec AC2, AC3)
- [ ] AC3 — GIVEN the highest table 10 WHEN 5 tables are added to "Terrace" THEN tables 11 to 15 appear there; AND the form has no field for a table's name and allows 1 to 100 only (spec AC5)
- [ ] AC4 — GIVEN a table with a menu of its own WHEN it is moved to an area with a menu THEN the page asks keep or take; to an area with none THEN keep or remove; GIVEN a table with none WHEN it is moved THEN no question is asked and it shows the new area's menu (spec AC6)
- [ ] AC5 — GIVEN areas "Terrace" then "Hall" and tables 10, 2, 1 in "Hall" WHEN the page opens THEN the order is "Terrace", "Hall", "No area", and "Hall" lists 1, 2, 10, named "Սեղան 1" on an Armenian page and "Table 1" on an English one (spec AC8)
- [ ] AC6 — GIVEN a Cook or an Accountant WHEN they sign in THEN "Tables" is not among their links, and opening `/admin/tables` does not show the page (spec AC9)
- [ ] AC7 — GIVEN the highest table 10 WHEN the Owner creates the area "Bar zone" with 3 tables THEN it is listed with tables 11 to 13; AND with the number left empty no table is made (spec AC1)

## Decisions taken while planning (developer, 2026-12-03)

1. **Router: React Router** (v7, `<BrowserRouter basename="/admin">`) — the admin will grow
   past a few pages. Recorded in `react-dev.md`, Routing.
2. **A page a person may not open** shows, in its place, "This page is not available to
   you" and a link home — the rule for every admin page. What a person may do comes from
   `GET /api/rbac/allowed-actions` (ADR-0022): "Tables" needs `staffSpot.list`.
3. **After every successful save the page reads the list again** (`GET /api/staff/spots`),
   as `customers`' edit mode does; nothing is patched in the browser.
4. **A deleted or unpublished menu** on a table or an area is led by a red warning
   triangle; its tip says which and what a scan opens instead — the area's menu when
   that one is live, else the home page (spec FR18, kept as it is). A deleted menu's name
   is plain text; an unpublished one's stays a link. In the menu pickers an unpublished
   menu is marked "not published"; deleted ones are not offered.
5. **Phone, tablet and desktop alike**: one column on a phone; an area's and a table's
   actions behind "⋯"; forms full-screen on a phone, confirmations centred; the tip opens
   on hover and on tap.
6. **The look — agreed on the mock-up** (https://claude.ai/artifact/3ZaLnpknR3QB5ptbsrvGK9):
   a header with the restaurant's name, "Menu ↗", "Tables", the language and "Sign out";
   areas as cards with "⋯"; "Add area" and "Add tables" above.
7. **An empty area's delete asks the confirmation** every one-press action asks
   (`react-dev.md`, Styling), and no other question — SPEC-0003 1.2, FR3 and AC2.
8. **"Add tables" shows no preview of the numbers**: the page cannot know the next number,
   deleted tables counted; the new tables show in the list once made. No backend change.
9. **Setting a table's number** is a later improvement, ML-0033 — not here.
10. **A new area may be created with its tables** (developer, 2026-12-06, implementing step
    6; SPEC-0003 1.3, FR2): "New area" gains an optional "Tables in it", 1 to 100. Two
    existing calls — the area, then `POST /api/staff/spots` with its id; the tables get no
    menu of their own. If the area is made but the tables are not, the form closes, the
    list is read again and the page says the area has no tables yet, to add with "Add
    tables here". Built in step 6; covered by AC7.

## Design (LLD)

- **Packages** — `code/admin/package.json` gains `react-router` (7), `react-hook-form`,
  `zod`, `@hookform/resolvers`, `lucide-react` (the versions `partners` uses for the last
  four). `code/shared/src/ui/components/` gains shadcn's `dropdown-menu` and `popover`,
  added with its CLI.
- **Components / files** (`code/admin/src/`, folders by feature):
  - `main.tsx` — `LanguageProvider` › `ErrorBoundary` › `App` › `AdminRoutes`.
  - `app/admin-routes.tsx` (new) — `BrowserRouter basename="/admin"`; one layout route,
    `AdminLayout`, with `index` → `HomeScreen` and `tables` → `RequireAction
    action="staffSpot.list"` › `TablesPage`; any other path → `HomeScreen`'s address.
  - `app/admin-layout.tsx` (new) — runs `useAdminSession` (moved from `home/`, unchanged):
    "Loading…" and the failure as today; signed in, it reads the allowed actions, then
    draws `AdminHeader` and the `<Outlet />`.
  - `app/admin-header.tsx` (new) — the restaurant's name (a link home), "Menu ↗" (the home
    page from `useMenuAddress`, moved to `session/`), "Tables" only with `staffSpot.list`
    (`NavLink`, marked as the current page), `LanguageSwitcher`, "Sign out".
  - `session/` (new) — `use-admin-session.ts`, `use-menu-address.ts`, `go-to-address.ts`
    moved from `home/`; `session-context.tsx`: the signed-in session and the allowed
    actions to the pages (`useSession()`, `useAllowedActions()`).
  - `access/require-action.tsx` (new) — the page when the action is allowed, else
    `NotAvailable`; `access/not-available.tsx` — the message and the link home.
  - `home/home-screen.tsx` — the restaurant's name and "Signed in as"; "Menu" and "Sign
    out" move to the header.
  - `api/api-client-context.tsx` — the client also gets the page's `language`, so menu
    names come in it (`Accept-Language`); made again when the language changes.
  - `forms/` (new, copied from `partners` — constants and helpers are not shared):
    `field-rules.ts` (`maximumAreaNameLength = 120`, `hasNameCharacters` — the API's
    `@NameCharacters`, `minimumSpotQuantity = 1`, `maximumSpotQuantity = 100`),
    `form-errors.ts` (`applyApiError`, unchanged), `use-api-form-submit.ts` — the admin's
    own: sends, then calls `onSaved` (no address to leave for), or shows the errors.
  - `tables/` (new):
    - `tables-page.tsx` — the title, "Add area", "Add tables", one `AreaCard` per area, then
      "No area" when it has tables; the dialogs open from here.
    - `use-tables.ts` — reads `api.staff.spots.list()`, `api.staff.menus.list()` and the
      home page address together; gives `{ status, list, menus, reload }`; a failure shows
      "Something went wrong" and "Try again".
    - `menu-state.ts` — `menuState(menu, liveMenus)`: `'live' | 'unpublished' | 'deleted'`
      (a menu the list names but `staff.menus.list` does not is deleted); `scanFallback`
      for the tip.
    - `area-card.tsx`, `spot-row.tsx` — a card's head (name, count, area menu, "⋯") and a
      table's row ("Table N", its menu, "area menu" when it is the area's, "⋯").
    - `spot-menu.tsx` — a menu's name: a link to `<home>/menu/<slug>`, or plain text when
      deleted, or "No menu"; led by `WarningMark` when not live.
    - `area-form-dialog.tsx` (create and rename), `menu-dialog.tsx` (an area's or a table's
      menu), `add-spots-dialog.tsx`, `move-spot-dialog.tsx`, `delete-area-dialog.tsx` (where
      to, for an area with tables), `keep-menus-question.tsx` (keep / take, or keep /
      remove — one for a moved table and for an area's tables), `confirm-delete.tsx` (a
      table, an empty area).
    - `area-name-schema.ts`, `add-spots-schema.ts` — the Zod schemas beside their forms.
  - `code/shared/src/ui/warning-mark.tsx` (new, ours) — the triangle with its tip, opened by
    hover and by tap (`popover`); its text and label through props.
- **Texts** — `intl/tables/{hy,en,ru}.json` (new): the page, `tableName` "Table {number}" /
  "Стол {number}" / "Սեղան {number}", the dialogs, the tips; `intl/common/`: the header,
  "not available", `formErrors.areaNameTaken`, `areaHasSpots`, `spotNumbersTaken`,
  `notFound`, `fieldErrors.*`. `language/texts.ts` gains the namespace.
- **Endpoints touched** (all ML-0027's, through the SDK; no change):
  `GET /api/rbac/allowed-actions`, `GET /api/staff/spots`, `GET /api/staff/menus`,
  `POST /api/staff/areas`, `PUT …/areas/:id/name`, `PUT|DELETE …/areas/:id/menu`,
  `POST …/areas/:id/move-spots`, `DELETE …/areas/:id`, `POST /api/staff/spots`,
  `PUT|DELETE …/spots/:id/menu`, `PUT …/spots/:id/area`, `DELETE …/spots/:id`.
- **Flow:**
  1. *Open* — the layout signs in as today, reads the allowed actions; `/tables` with
     `staffSpot.list` draws the page, which reads the list, the menus and the home address.
  2. *A form* — checked in the browser on submit (the name's rules, 1 to 100); sent;
     on success the dialog closes and the list is read again. `areaNameTaken` shows under
     the name; any other failure above the button (`applyApiError`).
  3. *Move a table* — the target chosen; with a menu of its own the question opens (keep /
     take when the target area has a menu, keep / remove when not), else it is moved at
     once with `keepOwnMenu: true`.
  4. *Delete an area* — empty: the confirmation, then `DELETE`. With tables: where to;
     then, only if some have a menu of their own, the question once; then
     `move-spots` and `DELETE`. If `DELETE` fails after the move, the list is read again
     (the tables show where they went) and the error is shown.
  5. *A 404 or 409 after someone else's change* — the error shows and the list is read
     again.
- **Data** — none.

## Steps

### Step 1 — The router, the layout and who may open a page
- Scope: frontend (`admin`)
- What: the packages; `AdminRoutes`, `AdminLayout`, `AdminHeader`; `session/` (the files
  moved from `home/`, the context with the allowed actions); `RequireAction` and
  `NotAvailable`; the home screen without "Menu" and "Sign out"; the client with the
  page's language; texts in `intl/common`; `react-dev.md` — Routing (React Router, the
  layout route, `RequireAction`), Component Structure (the admin's folders), Error Handling
  (the not-available page), Translations (the admin's screens).
- Verify: tests — the header shows "Tables" with `staffSpot.list` and not without it; a
  Cook's `/tables` shows "This page is not available to you" and a link home; an Owner's
  shows the page; the sign-in tests of `home` pass from their new place; the client sends
  the page's language. `yarn nx run-many -t lint test build -p admin`.
- AC: AC6

### Step 2 — The shared pieces: the action menu, the popover and the warning mark
- Scope: frontend (`shared`)
- What: shadcn's `dropdown-menu` and `popover` with its CLI; `WarningMark`.
- Verify: `code/shared/tests/unit/ui/warning-mark.spec.tsx` — the tip opens on a tap and on
  hover, the button is named by the label; every app still builds.
- AC: — (used by AC1, AC4, AC5)

### Step 3 — The list
- Scope: frontend (`admin`)
- What: `TablesPage` without its dialogs, `useTables`, `menuState`, `AreaCard`, `SpotRow`,
  `SpotMenu`; `intl/tables`.
- Verify: tests — "Terrace", "Hall", "No area" in that order and "Hall" 1, 2, 10; "Սեղան 1"
  on an Armenian page, "Table 1" on an English one (AC5); a table's own menu, its area's
  marked "area menu", none; a deleted menu plain with its tip, an unpublished one a link
  with its tip, each naming what a scan opens; an empty area says so; loading and failure.
- AC: AC5

### Step 4 — Areas: create, rename, set the menu
- Scope: frontend (`admin`)
- What: `forms/`; `AreaFormDialog`, `MenuDialog` (for an area); "Add area", and in the
  area's "⋯" "Rename" and "Area menu".
- Verify: tests — "Terrace" created, renamed "Garden", given a menu: the calls sent and the
  list read again after each; a second "Garden" answered `areaNameTaken` shows under the
  name; an empty name and a name with a forbidden character are refused in the browser;
  a pressed "Save" is disabled while it sends (AC1).
- AC: AC1

### Step 5 — Deleting an area
- Scope: frontend (`admin`)
- What: `ConfirmDelete` (an empty area), `DeleteAreaDialog`, `KeepMenusQuestion`; "Delete
  area" in the area's "⋯".
- Verify: tests — an empty area: the confirmation alone, "Cancel" calls nothing, "Delete"
  calls `DELETE` once; an area with tables, one with its own menu: where to, then the
  question once, then `move-spots` with the answer and `DELETE`, and the list read again;
  with no table of its own menu, no question (AC2).
- AC: AC2

### Step 6 — Tables: add, set the menu, move, delete
- Scope: frontend (`admin`)
- What: `AddSpotsDialog`, `MenuDialog` (for a table), `MoveSpotDialog`, the question,
  `ConfirmDelete` (a table); "Add tables" (and "Add tables here" in an area's "⋯"), a
  table's "⋯".
- Verify: tests — 5 to "Terrace" sends `{ quantity: 5, areaId }` and the list read again
  shows 11 to 15 there; the form has no name field; 0, 101 and 2.5 are refused in the
  browser (AC3); a table with its own menu moved to an area with a menu asks keep / take,
  to one with none keep / remove, and the answer is sent; a table with none is moved with
  no question and then shows the new area's menu (AC4); `spotNumbersTaken` shows above the
  button; deleting a table asks first.
- AC: AC3, AC4, AC7 (decision 10, added while implementing)

## Risks
- **A deep link on AWS:** `/admin/tables` opened directly must be answered with the
  admin's `index.html`. Locally Vite does it; CloudFront will need the same rule when the
  admin is first deployed — for the infrastructure story, not here.
- **A cook's page is only hidden**, not protected, by the admin: the API refuses every
  staff route of tables to a Cook and an Accountant (ML-0027, 403).
