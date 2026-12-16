---
story: ML-0029
spec: SPEC-0003
started: 2026-12-03
last_updated: 2026-12-16
---

# Report: ML-0029 The "Tables" page in the admin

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
| 1 | The router, the layout and who may open a page | ✅ | ✅ |
| 2 | The shared pieces: the action menu, the popover and the warning mark | ✅ | ✅ |
| 3 | The list | ✅ | ✅ |
| 4 | Areas: create, rename, set the menu | ✅ | ✅ |
| 5 | Deleting an area | ✅ | ✅ |
| 6 | Tables: add, set the menu, move, delete | ✅ | ✅ |

_Implemented = Claude completed code generation for this step._
_Verified = developer reviewed, ran checks, and confirmed the step is done._

## Step notes

### Step 1 — The router, the layout and who may open a page
Notes:
- Packages: `react-router` ^7.18.7; `react-hook-form`, `zod`, `@hookform/resolvers`,
  `lucide-react` at `partners`' ranges (the last four used from step 4 on).
- `app/admin-routes.tsx`, `app/admin-layout.tsx`, `app/admin-header.tsx`; `session/`
  (`use-admin-session.ts`, `use-menu-address.ts`, `go-to-address.ts` moved from `home/`
  unchanged; `use-allowed-actions.ts`, `session-context.tsx` new); `access/` (`actions.ts`
  with `tablesPageAction = 'staffSpot.list'`, `require-action.tsx`, `not-available.tsx`);
  `tables/tables-page.tsx` holds only its title until step 3. `App` keeps only the
  settings and the client; the layout draws the header (before sign-in: the language
  alone, as before).
- The allowed actions are asked once after sign-in: the client is made again when the
  language changes, and asking again would put "Loading…" in place of the page.
- The client sends the page's language (`Accept-Language`).
- Texts: `intl/common` gains `loading` (from `home`), `header.*`, `notAvailable.*`;
  `intl/home` loses `loading`, `menu`, `signOut`; `intl/tables` new.
- Tests: `tests/unit/home/home-screen.spec.tsx` became `tests/unit/app/admin-routes.spec.tsx`
  (the sign-in tests, now through the routes) plus seven on who may open a page (AC6):
  the link for the Owner, none for a Cook, the not-available page and its way home, the
  page by its address, one ask in StrictMode, an unknown path, a failed ask and "Try
  again". `api-client-context.spec.tsx` checks the language header. 49 tests pass; lint
  and build pass.
- `react-dev.md`: Component Structure, State Management, Routing, Error Handling,
  Translations.

### Step 2 — The shared pieces: the action menu, the popover and the warning mark
Notes:
- `shared/ui/components/dropdown-menu.tsx`, `popover.tsx` — shadcn's, `yarn dlx
  shadcn@3.5.0 add dropdown-menu popover` (no new package: `radix-ui` and `lucide-react`
  were there).
- `shared/ui/warning-mark.tsx` — `WarningMark({ label, text })`: the red triangle, a
  button named by `label`; `text` in a popover. A tap or a key toggles it; a mouse opens
  it on hover and closes it on leaving — a mouse's click does not close it under the
  pointer (else hover opens and the click closes at once); Esc closes it. It takes no
  focus when it opens.
- The confirmations of steps 5 and 6 will use the existing
  `shared/ui/editing/confirm-dialog.tsx` (`ConfirmDialog`, ML-0020) — no new one.
- Tests: `shared/tests/unit/ui/warning-mark.spec.tsx` — five: named by its label and
  closed; a tap opens and another closes; a mouse click keeps it open and Esc closes it;
  hover opens and leaving closes; a finger resting on it opens nothing. Suites: shared
  175, admin 49, customers 228, partners 163 pass (partners' timed out only when run in
  parallel with the others); lint and build of all four pass.

### Step 3 — The list
Notes:
- `tables/use-tables.ts` — `useTables()`: reads `staff.spots.list`, `staff.menus.list`
  and the page links together; `{ tables, reload, tryAgain }`. `reload` keeps the page as
  it is while it reads (for the saves of steps 4 to 6); `tryAgain` shows "Loading…".
  Any of the three failing is one failure, with "Try again".
- `tables/menu-state.ts` — `menuState` (a menu the list names but the restaurant's menus
  do not is deleted), `scanFallback` (a table's own menu gives way to its area's when that
  one opens, else the home page), `menuAddress` (`<home>/menu/<slug>`).
- `tables/spot-menu.tsx`, `area-card.tsx`, `spot-row.tsx`; `tables-page.tsx` draws them in
  the API's order — no sorting in the browser. The buttons and "⋯" come with their
  dialogs in steps 4 to 6.
- `intl/tables/{hy,en,ru}.json` — `tableName` "Table {number}", `tableCount` (ICU plural;
  Russian one/few/many), the tips. No dashes.
- Tests: `tests/unit/tables/tables-page.spec.tsx` (9) — the order "Terrace", "Hall", "No
  area" and 1, 2, 10 (AC5); "Սեղան 1" and "Առանց սրահի" on an Armenian page (AC5); "· 3
  стола" and "Столов пока нет." in Russian; own menu, area's marked "area menu", none;
  a deleted menu plain with its tip naming the area's menu; an unpublished one a link with
  its tip; an area's deleted menu's tip names the home page; "Loading…"; a failure and
  "Try again". `menu-state.spec.ts` (5). The route tests now hold the page's calls
  unanswered. Admin: 63 tests, lint and build pass.

### Step 4 — Areas: create, rename, set the menu
Notes:
- `forms/` — `field-rules.ts` (`maximumAreaNameLength`, `hasNameCharacters` — the API's
  rule; the hard sign, like the soft one, gives no slug), `form-errors.ts` (copied from
  `partners` unchanged), `use-api-form-submit.ts` (the admin's: `onSaved`, `onFailed`, and
  `fieldOfMessage` puts `areaNameTaken` under the name).
- `tables/` — `area-form-dialog.tsx` (new area with its menu, or rename),
  `area-form-schema.ts`, `menu-dialog.tsx` (an area's menu now, a table's in step 6),
  `actions-menu.tsx` (the "⋯", `DropdownMenu modal={false}`: a modal menu leaves the
  page locked under a dialog opened from it), and three small shared pieces the plan did
  not list: `form-dialog.tsx` (centred, the whole screen on a phone), `form-buttons.tsx`
  (the common error, "Cancel" and the action, stacked on a phone), `menu-field.tsx` (the
  menu picker: "No menu", the menus, unpublished marked; a deleted menu chosen before is
  not offered, so the picker starts at "No menu").
- The page: "Add area" beside the title; an area's "⋯" with "Rename" and "Area menu".
  After a save the dialog closes and the list is read again; after a 404 or 409 the
  error shows and the list is read again.
- Texts: `intl/common` `fieldErrors` (`required`, `tooLong` "At most 120 characters",
  `invalidCharacters`) and `formErrors.areaNameTaken`, `notFound`; `intl/tables` the forms'.
- Tests: `tests/unit/tables/areas.spec.tsx` (9) — create with a menu (the call, the dialog
  closed, the list read again), with none (no `menuId` sent); rename to "Garden" and set
  its menu, the list then showing "Garden" with "Main" (AC1); "No menu" removes; a second
  "Garden" says so under the name, the form open (AC1); empty and forbidden names refused
  with nothing sent; "Create" disabled while sending; a 404 says so and reads the list
  again; "Cancel". `tests/unit/forms/` — `form-errors.spec.ts` and `field-rules.spec.ts`
  copied from `partners` with the admin's texts. The page's test data moved to
  `tests/support/tables-data.tsx`. Admin: 96 tests, lint and build pass. One test prints
  an act warning from Radix's Select in jsdom (its items update after the list opens);
  it passes.

### Step 5 — Deleting an area
Notes:
- An area's "⋯" gains "Delete area" (red). Empty: the existing `ConfirmDialog` ("Delete
  area «Terrace»?", "The area has no tables."); it closes at once on "Delete", so nothing
  is sent twice; a failure shows above the list (`actionError`) and the list is read again.
- With tables: `delete-area-dialog.tsx` — "Move to": the other areas, then "No area"; the
  first other area chosen to start with. Some with a menu of their own: "Next" opens the
  question; none: "Delete" (red) moves them keeping nothing to keep and deletes.
- `keep-menus-question.tsx` — `KeepMenusQuestion`: the alert dialog with "Cancel", the
  clearing answer and the keeping one; it does the move and shows a failure inside. Kept
  generic for step 6's moved table. The area's wording sits beside the page
  (`DeleteAreaMenusQuestion` in `tables-page.tsx`): keep / take naming the chosen area's
  menu when it has one, keep / remove when not.
- `move-spots-and-delete-area.ts` — `move-spots`, then `DELETE`; the first failure's
  answer. If the delete fails after the move, the list read again shows the tables moved.
- `area-field.tsx` — the area picker ("No area" as `none`), for step 6 too.
- `form-errors.ts` gains `failureText` — a failure's text where there is no form;
  `form-buttons.tsx` takes a red action.
- Texts: `intl/tables` the deletion's, with ICU plurals; `formErrors.areaHasSpots`.
- Tests: `tests/unit/tables/delete-area.spec.tsx` (6) — an empty area: the confirmation
  only, "Cancel" sends nothing, "Delete" once (AC2); "Hall" with three tables, two with
  their own menus: where to, then the question once, then `move-spots` with the answer and
  `DELETE`, and the list showing them under "No area" (AC2); keep / take naming
  «Terrace» («Main»); no question when none has its own; `areaHasSpots` above the list
  and the list read again; a failed move shown in the question, nothing deleted. Admin:
  102 tests, lint and build pass.
- The admin's one bundle is now 624 kB (197 kB gzipped) and Vite warns above 500 kB:
  React Router, React Hook Form, Zod and Radix's menus came with this story. A warning,
  not an error; see Open issues.

### Step 6 — Tables: add, set the menu, move, delete
Notes:
- "Add tables" beside "Add area", and "Add tables here" first in an area's "⋯" (the area
  chosen to start with). `add-spots-dialog.tsx`, `add-spots-schema.ts`: how many (a
  number field, 1 to 100, whole only — checked with the API's codes `isInt`, `min`,
  `max`, one text "Enter a whole number from 1 to 100"), the area, the menu; no name
  field; no preview of the numbers (decision 8). `fewestSpots`, `mostSpots` in
  `field-rules.ts`.
- A table's "⋯": "Table menu" (`MenuDialog`; the picker starts at its own menu, so "No
  menu" for one reading its area's), "Move" (hidden when there is nowhere to go), "Delete
  table" (`ConfirmDialog`, red: "Its QR code will stop working. No table will get number
  N again.").
- `move-spot-dialog.tsx` — "Move to": every other area, and "No area" only for a table in
  an area. With its own menu "Next" opens `KeepMenusQuestion` (`MoveSpotMenuQuestion`
  beside the page: keep / take naming both menus, or keep / remove); without one "Move"
  sends `keepOwnMenu: true` at once.
- `spotNumbersTaken` shows above "Create" and the list is read again.
- Tests: `tests/unit/tables/spots.spec.tsx` (13) — 5 to "Terrace": the call, then 11 to
  15 listed there, no text field in the form (AC3); "Add tables here" starts at its area
  and sends the menu; 0, 101 and 2.5 refused with nothing sent (AC3); `spotNumbersTaken`;
  a table's own menu set and removed; Table 10 with its own menu to an area with a menu:
  keep / take naming «Breakfast», «Terrace» («Main»), the answer sent; to "No area":
  keep / remove (AC4); Table 2 with none: moved at once, no question, then shown in
  "Terrace" with "area menu" (AC4); no "No area" for a table with none; deleting asks
  first, "Cancel" sends nothing, "Delete" once. Admin: 115 tests, lint, build and
  formatting pass; this file's first test, like step 4's, prints Radix Select's act
  warning and passes. Bundle 633 kB (199 kB gzipped).
- **Added 2026-12-06, before step 6 was verified (decision 10, AC7):** "New area" gains
  "Tables in it" — optional, 1 to 100, the same codes and text as "How many tables".
  `AreaFormDialog` makes the area, then `POST /api/staff/spots` with its id and no menu.
  If the tables fail, the area stands: the form closes, the list is read again and the
  page says «Bar zone» was made without its tables, to add with "Add tables here" —
  sending the form again would only meet "name taken". Not on "Rename". Tests in
  `areas.spec.tsx` (+5): "Bar zone" with 3 after table 10 lists 11 to 13, the spots call
  with the area's id and no menu (AC7); empty sends no spots call (AC7); 0, 101 and 2.5
  refused with nothing sent; the tables failing keeps the area and says so; no field on
  "Rename". Admin: 120 tests, lint and build pass.

## Deviations
- **Step 1 — the not-available page has no second line.** The mock-up said "Tables are
  managed by the Owner and the Administrator"; the page serves every admin page
  (decision 2), so it says only "This page is not available to you" and links home.
- **Step 4 — file names.** The plan's `area-name-schema.ts` is `area-form-schema.ts` (the
  form has the menu too); `form-dialog.tsx`, `form-buttons.tsx`, `menu-field.tsx` were
  added — pieces every form of the page shares.
- **Step 6 — a new area with its tables (developer, 2026-12-06).** Asked for while step 6
  waited for verification: not in the plan, the story or the spec. Agreed first, then
  recorded — SPEC-0003 1.3 (FR2, AC1), AC7 in the story and the plan, plan decision 10 —
  and built in step 6. Two existing calls; no backend change.
- **Review (2026-12-06) — 8 findings, all fixed; code of steps 3 to 6 changed after they
  were verified:**
  1. HIGH — deleting an area: when the tables moved but `DELETE` failed, the list was read
     again only on a 404 or 409. Both deletion dialogs now read it again after any failure
     (`afterFailureMovingSpots`); test added in `delete-area.spec.tsx`.
  2. MEDIUM — `tables-page.tsx` (560 lines) split: the dialogs and their two questions
     moved to `tables-dialogs.tsx` (`TablesDialogs`, `TablesDialog`); `SpotRow` now draws
     its own menu from the table and its area, so the two copies of the row went; the
     options of where tables may go are one function, `otherPlaces` (`area-field.tsx`),
     for moving a table and for deleting an area. Page 249 lines, dialogs 305.
  3. MEDIUM — patterns written in `react-dev.md`: forms in `admin` (`forms/`,
     `useApiFormSubmit` with `onSaved` and `fieldOfMessage`, `failureText`, form dialogs
     full-screen on a phone, `'none'` in a Select), a confirmed action's error above the
     list, 404/409 read again, `WarningMark`, `ActionsMenu` with `modal={false}`, a
     page's dialogs in one file, test data in `tests/support/`.
  4. LOW — the glossary's "Area" said it is shown to staff as "hall", against the English
     screens ("Add area", "No area", as the spec has it): that rule left the glossary.
  5. LOW — the story's "What to build" gained the area made with its tables.
  6. LOW — a deleted menu chosen before now stays shown as the choice, "«name» (deleted)",
     and cannot be chosen again; "Save" with nothing changed closes and sends nothing (it
     removed the deleted menu before). `MenuDialog` takes the menu, not its id. Test
     added in `areas.spec.tsx`; step 4's rename test now expects "Old terrace (deleted)".
  7. LOW — `useTables`: when two reads overlap, only the newest is kept
     (`tests/unit/tables/use-tables.spec.tsx`).
  8. LOW — the `act` warning Radix's Select prints in jsdom: it comes from inside Radix
     the first time a file opens a Select and does not change any result; not removable
     without changing Radix. Written in `react-dev.md`, Testing, instead.
  Admin: 123 tests, lint and build pass. <!-- deviations from the plan, story, or (if any) parent spec -->

## Open issues
- **The admin's `typecheck` target fails, before this story too** (9 errors on `main` at
  7206fbb, 10 now — `api-client-context.spec.tsx` imports one more source file): the test
  project reads the app's declarations from `dist/`, which the build replaces (TS6305),
  and `settings.spec.ts` has an untyped `it.each`. The app's own `tsc` passes; lint, tests
  and build pass. Not fixed here: outside the plan — the developer's call.
  **Moved to ML-0034** (developer, 2026-12-16).
- **The admin's bundle is over Vite's 500 kB warning** (624 kB, 197 kB gzipped, step 5).
  Splitting it — a page loaded when opened — is not in the plan: the developer's call.
  **Moved to ML-0035** (developer, 2026-12-16).
- **The spec's open questions are behind** (document phase, 2026-12-16): SPEC-0003 §14
  still lists as open the routes' paths, bodies and answers; how the scan reaches the API
  and the cookie the partner's domain; the code's length and alphabet; and where the
  current table lives — all answered in planning ML-0027 and ML-0028. Still open: the QR
  library and the print page (ML-0030), and the Orders spec's question. A spec change —
  through `/spec`, version 1.4 with a changelog row. **Moved to ML-0030's notes**, done
  when that story is taken (developer, 2026-12-16).
<!-- If a phase is blocked, it is marked 🚫 above and a "Blocked on: <what>" line sits
     here, so a later session resumes waiting on the human instead of re-attempting
     the work. -->
