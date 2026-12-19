---
story: ML-0030
spec: SPEC-0003
started: 2026-12-20
last_updated: 2026-12-20
---

# Report: ML-0030 Table cards and QR codes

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
| Test | 🚫 |
| Document | — |

_⏳ = current phase · ✅ = complete · — = not started · 🚫 = blocked (see Open issues)_

## Plan steps

| Step | Title | Implemented | Verified |
|------|-------|:-----------:|:-------:|
| 1 | The cards route and the SDK | ✅ | — |
| 2 | Sheet layout and the remembered choice | ✅ | — |
| 3 | The card and its QR code | ✅ | — |
| 4 | The print page | ✅ | — |
| 5 | Buttons on "Tables" and the SVG download | ✅ | — |

_Implemented = Claude completed code generation for this step._
_Verified = developer reviewed, ran checks, and confirmed the step is done._

## Step notes

### Step 1 — The cards route and the SDK
Notes:
- `PageAddresses.restaurantTable` with `tableParameter = 'table'`; the link is the
  restaurant's home page with `?table=<code>`, from the request's host, as `pages` builds
  `restaurantHome`.
- `SpotManagementService.listCards`, `StaffSpotController.cards` (`GET
  /api/staff/spots/cards`), `StaffSpotCardsResponse`, policy `staffSpot.cards` →
  `manageSpotsPolicy`; `PagesModule` imported by `SpotManagementModule`.
- SDK: `StaffSpotCard`, `StaffSpotCardsData` (language is `LanguageCode`),
  `api.staff.spots.cards()`; new `shared/tests/unit/api/staff/spots-api.spec.ts`.
- Tests: `page-addresses.spec.ts` (the link, a hostile code kept in its parameter);
  `staff-spots.spec.ts` "the cards (ML-0030)" (shape, order, links, deleted table left
  out, Admin let in, other restaurant sees none) and the route added to "who may".

### Step 2 — Sheet layout and the remembered choice
Notes:
- `tables/print/sheet-layout.ts` (`layOutSheets`), `tables/print/cards-per-sheet.ts`
  (`localStorage` key `tableCardsPerSheet`), the mock-up's arithmetic.
- With 4 on a sheet the card is 97.5 × 137.9 mm (shown as 98×138).

### Step 3 — The card and its QR code
Notes:
- `qrcode.react` ^4.2.0 added to `admin`. `table-qr-code.tsx` (level H, margin 2, the
  badge as a data-URL SVG, `excavate`, 28% of the code's width), `table-card.tsx` (sizes
  in mm, a share of the card's shorter side, as on the mock-up), `card-texts.ts`,
  `table-name.ts` (`createTranslator` in the restaurant's language).
- The code carries `role="img"` and `aria-label`, not an SVG `<title>`, so the SVG holds
  no text.
- `react-dev.md`: the exception for the two card constants.

### Step 4 — The print page
Notes:
- `tables/print/print-page.tsx`, `tables/print/use-print-cards.ts`; route `tables/print`
  behind `tablesPageAction`. The header is `print:hidden`, the layout's `<main>` drops
  width and padding in print. On a phone the sheets are drawn at `zoom: 0.42`, `1` in
  print.
- With `?area=` the page also reads `GET /api/staff/spots` for the area's name in its
  title (the cards carry only `areaId`); an area not on that list gives no cards.
- Texts: `printTitle*`, `printCount`, `cardsPerSheet`, `cardSize`, `print`, `printHint`,
  `sheetNumber`, `nothingToPrint` in `intl/tables/{hy,en,ru}.json`.
- `react-dev.md`: the print page and the choice kept in `localStorage`.
- Tests: `print-page.spec.tsx`; `admin-routes.spec.tsx` (a Cook refused the print page).

### Step 5 — Buttons on "Tables" and the SVG download
Notes:
- "Print all" (a link, only while some table exists), "Print cards" on an area with
  tables, "Print card" and "Download QR code (SVG)" on every table.
- `tables/print/download-qr-code.ts`: draws `TableQrCode` off screen with `flushSync`,
  saves its SVG as `table-<number>.svg`; the download reads `GET /api/staff/spots/cards`.
- `tests/support/tables-data.tsx` now renders the page inside a `MemoryRouter`.
- Tests: `tables-print-actions.spec.tsx`.

## Deviations
- 2026-12-20 — The developer asked to run every phase without stopping, then commit and
  push. The plan's two open points were taken as the plan proposes them, not confirmed:
  a print page whose area or table is not there shows "No tables to print" and
  "← Tables"; an area with no tables has no "Print cards". Steps are ticked
  Implemented by Claude; Verified stays for the developer.
- 2026-12-20, implement step 4 — the plan's flow has the print page read only the cards;
  with `?area=` it also reads `GET /api/staff/spots`, for the area's name in the title as
  on the mock-up ("Print: area «Hall»"), since the cards carry only `areaId`.
- **Review (2026-12-20) — 3 findings, all fixed:**
  1. MEDIUM — docs: `GET /api/staff/spots/cards` was not in `api-contracts.md` (the plan
     put it in step 1); the row is added. The `spot-management` module description now
     names the cards and its new dependency on `pages` (a plain module, ADR-0027).
  2. MEDIUM — print (step 4): every sheet broke the page after it, the last one too, and
     a sheet of exactly 297 mm can round onto a second page; either prints blank pages.
     The break is on each sheet's `figure` but not the last, and a sheet is 296 mm high in
     print (no card is within 5 mm of its foot).
  3. LOW — checked, no change: the downloaded SVG carries `aria-label` and `data-link`
     attributes, no `<text>` or `<title>`; nothing in it is drawn as text.
  Admin 166 tests, backend and shared unit tests, lint pass; admin `typecheck` fails only
  on the known TS6307 of ML-0034, the app's and the tests' own `tsc` are clean.

## Open issues
- **Test (2026-12-20) — acceptance criteria and their tests:**
  - AC1 — `page-addresses.spec.ts` (the link), `staff-spots.spec.ts` "the cards"
    (every link), `table-card.spec.tsx` (level H, the badge), `tables-print-actions.spec.tsx`
    (the SVG: `table-12.svg`, the code, the badge, no text). Manual: a phone reads a
    printed or on-screen code.
  - AC2 — `print-page.spec.tsx` (six cards of "Hall", four and two, A6, Armenian names,
    no English, no area), `table-card.spec.tsx`, `sheet-layout.spec.ts`. Manual: a real
    print or a saved PDF.
  - AC3 — `sheet-layout.spec.ts` (10, 5, 3, 2 sheets; 5 mm), `cards-per-sheet.spec.ts`,
    `print-page.spec.tsx` (the choice remembered).
  - AC4 — `print-page.spec.tsx`, `tables-print-actions.spec.tsx`, `staff-spots.spec.ts`.
  - AC5 — `staff-spots.spec.ts` ("who may", "the cards"), `admin-routes.spec.tsx`.
  - Run: admin 166 passed, backend and shared unit tests passed. Run together with the
    other projects, a few admin tests (old ones of ML-0029 too) time out at 5 s under
    load; alone they all pass.
- Blocked on: the backend integration tests (`staff-spots.spec.ts`, with the new cards
  tests) were not run: Docker Desktop answers every call with a 500 and a restart did not
  help. Needed from the developer: start Docker, run
  `yarn nx integration-test backend`, and the manual pass — a phone reads a card's code
  and the downloaded SVG, and a PDF saved from the print page of "Hall" and of all, with
  1, 2, 4 and 8 on a sheet, shows the cards where the screen did, with no blank pages.
