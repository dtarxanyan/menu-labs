# Plan: ML-0030 Table cards and QR codes

## Acceptance criteria

<!-- Copy verbatim from 0-story.md — do not rephrase or reorder -->
- [ ] AC1 — GIVEN any table WHEN its QR code is read by a phone THEN it opens `<restaurant address>/?table=<code>`, with no menu in it, and the code shows the fork and knife at its centre; AND the downloaded SVG holds the same code with its fork and knife and no text, named `table-<number>.svg` (spec AC10)
- [ ] AC2 — GIVEN "Hall" with six tables, in a restaurant whose language is Armenian, and no choice made in this browser WHEN its print page opens and is printed THEN there are six A6-proportioned cards, four on the first A4 sheet and two on the second, each with the restaurant's name, "Scan for Menu", the QR code, "Սեղան N" in large letters and "Powered by Menu Labs" — no English table name and no area (spec AC11)
- [ ] AC3 — GIVEN the print page of ten tables WHEN 1, 2, 4 or 8 on a sheet is chosen THEN the sheets hold that many cards each — 10, 5, 3 and 2 sheets — with every card at least 5 mm from the sheet's edge and from the next card; AND WHEN the page is opened again in that browser THEN the last choice holds (spec AC18)
- [ ] AC4 — GIVEN one table, and all tables WHEN their print pages open THEN they hold that one card, and every table's card
- [ ] AC5 — GIVEN a Cook or an Accountant WHEN they call `GET /api/staff/spots/cards` or open the print page THEN they are refused, and no print or download action is shown to them; AND GIVEN two restaurants THEN the route answers only the open restaurant's tables (spec AC9, AC17)

## Design (LLD)

Decided in planning (2026-12-19/20, developer): the cards route and its answer;
`qrcode.react`; the print page at `/admin/tables/print`; 1, 2, 4 or 8 on a sheet, default 4,
in `localStorage`; 5 mm edge and gaps, the rest shared like `justify`; the buttons; the
card's content; the SVG is the code alone; "Scan for Menu" and "Powered by Menu Labs" are
constants, not keys (developer, 2026-12-20).

- **Components / classes:**
  - **Backend**
    - `PageAddresses.restaurantTable(restaurantAddress, code)` — the restaurant's home
      with `?table=<code>` — `code/backend/src/pages/page-addresses.ts` (changed; a new
      `restaurantTable` page next to `restaurantHome`). The only place the link is built
      (ADR-0026).
    - `SpotManagementService.listCards(restaurantAddress)` — the restaurant's name and
      language, and every live table by number, each with its link —
      `code/backend/src/spot-management/spot-management.service.ts` (changed). Injects
      `PageAddresses`; `SpotManagementModule` imports `PagesModule`.
    - `StaffSpotController.cards(@RequestHost())` — `GET /api/staff/spots/cards` —
      `staff/staff-spot.controller.ts` (changed).
    - `StaffSpotCardsResponse extends SuccessResponse<StaffSpotCardsData>` —
      `staff/dto/staff-spot-cards.response.ts` (new).
    - Route policy `staffSpot.cards` → `manageSpotsPolicy` —
      `code/backend/src/app/route-policies.ts` (changed).
  - **SDK** (`code/shared/src/api/`)
    - `StaffSpotCardsData`, `StaffSpotCard` — `spots/spots-types.ts` (changed).
    - `api.staff.spots.cards()` — `staff/spots-api.ts` (changed).
  - **Admin** — a new folder `code/admin/src/tables/print/`:
    - `sheet-layout.ts` — pure: for 1, 2, 4 or 8 on a sheet, the card's size in mm and
      each card's place on an A4 sheet, 5 mm from the edge, the gaps at least 5 mm and
      the rest shared evenly; and how cards split into sheets.
    - `cards-per-sheet.ts` — reads and writes the choice in `localStorage`; anything
      unknown or missing is 4.
    - `card-texts.ts` — the two English constants, "Scan for Menu" and "Powered by Menu
      Labs".
    - `table-qr-code.tsx` — `QRCodeSVG`, black on white, error correction `H`, the fork
      and knife as `imageSettings` with `excavate`.
    - `table-card.tsx` — one card as on the mock-up: the restaurant's name, "Scan for
      Menu", the code, the table's name, "Powered by Menu Labs"; it scales with the card's
      size.
    - `print-page.tsx` — the bar ("← Tables", how many cards, the 1/2/4/8 choice,
      "Print"), then the sheets; reads `?area=` / `?table=` (neither = all); the bar and
      the header are `print:hidden`; `@page { size: A4; margin: 0 }`.
    - `download-qr-code.ts` — draws `TableQrCode` off screen, takes its SVG and saves it
      as `table-<number>.svg`.
  - **Admin, changed:** `app/admin-routes.tsx` (route `tables/print`, behind the same
    `RequireAction` as "Tables"); `tables/tables-page.tsx`, `area-card.tsx`,
    `spot-row.tsx` / `spot-menu.tsx` (the buttons); `intl/tables/{hy,en,ru}.json` (the
    new texts); `package.json` (`qrcode.react`, the version `partners` uses).
- **Key signatures:**
  - `GET /api/staff/spots/cards` → 200
    `{ restaurant: { name, language }, cards: [{ id, number, areaId: string | null, link }] }`,
    every live table by number; no parameters; `manageSpotsPolicy`.
  - `restaurantTable(restaurantAddress: string, code: string): string`
  - `listCards(restaurantAddress: string): Promise<StaffSpotCardsData>`
  - `layOutSheets(cardCount: number, cardsPerSheet: CardsPerSheet): SheetLayout` — the
    card's width and height in mm and, per sheet, each card's `x`/`y` in mm.
  - `readCardsPerSheet(): CardsPerSheet`, `rememberCardsPerSheet(choice): void`;
    `type CardsPerSheet = 1 | 2 | 4 | 8`.
  - `downloadQrCode(card: StaffSpotCard): void`
- **Flow:**
  1. "Print all", "Print cards" or "Print card" opens `/admin/tables/print`, with
     `?area=<id>`, `?table=<id>` or nothing, in the same tab.
  2. The print page calls `api.staff.spots.cards()` and keeps the cards of that area,
     that table, or all.
  3. It reads the per-sheet choice, lays the cards out with `layOutSheets` and draws the
     sheets at their real size in mm. The table's name is in the restaurant's language:
     the `tableName` text taken with `createTranslator` from that language's texts, not
     the page's.
  4. A new choice is remembered and the sheets are laid out again. "Print" opens the
     browser's print dialog, where the person prints or saves a PDF.
  5. "Download QR code (SVG)" calls the same route, finds that table's card and saves its
     code.
- **Data:** none. The route reads `spots` (number, code, area) and the restaurant's name
  and language as they are.

## Steps

### Step 1 — The cards route and the SDK
- Scope: backend
- What:
  - `PageAddresses.restaurantTable`.
  - `SpotManagementService.listCards`; `PagesModule` into `SpotManagementModule`.
  - `GET /api/staff/spots/cards` with `StaffSpotCardsResponse`; the route policy.
  - SDK types and `api.staff.spots.cards()`.
  - `docs/architecture/api-contracts.md`: the route's row.
  - Tests:
    - unit: `restaurantTable` gives `<home>/?table=<code>`;
    - integration: the answer's shape and order; each link; a deleted table not in it; a
      Cook and an Accountant refused; with two restaurants only the open one's tables;
    - shared: `cards()` calls `GET /staff/spots/cards`.
- Verify: the backend and shared tests pass; `curl` on Demo's admin address, signed in
  as its Owner, answers its ten tables with links ending in `?table=demo01` and so on.
- AC: AC1 (the link), AC4, AC5 (the route)

### Step 2 — Sheet layout and the remembered choice
- Scope: frontend
- What:
  - `sheet-layout.ts`: 1 → one A4 portrait card; 2 → two landscape A5 cards, one above
    the other; 4 → 2 × 2 portrait A6; 8 → 2 × 4 landscape A7. Each card the largest it can
    be in the A proportion with 5 mm from the edge and at least 5 mm between; what is
    left is shared between the cards.
  - `cards-per-sheet.ts`.
  - Tests:
    - for each choice: the sheet count for ten cards (10, 5, 3, 2) and six cards with 4
      (4 + 2);
    - no card nearer than 5 mm to the edge or to the next card;
    - the card's proportion is √2;
    - the choice read back; unknown or missing → 4.
- Verify: the unit tests pass.
- AC: AC2 (four on a sheet, A6), AC3

### Step 3 — The card and its QR code
- Scope: frontend
- What:
  - Add `qrcode.react`.
  - `table-qr-code.tsx`: error correction `H`, the fork-and-knife badge as on the mock-up.
  - `card-texts.ts`.
  - `table-card.tsx`.
  - Record in `react-dev.md`, under the admin's texts: the exception for the two card
    constants (developer, 2026-12-20, ML-0030).
  - Tests:
    - the card shows the restaurant's name, "Scan for Menu", "Սեղան 12" for an Armenian
      restaurant while the page is in English, and "Powered by Menu Labs", and no area;
    - the code holds the card's link.
- Verify: the unit tests pass; the developer reads the code from the screen with a phone
  and it opens `<restaurant address>/?table=<code>`.
- AC: AC1, AC2 (what a card shows)

### Step 4 — The print page
- Scope: frontend
- What:
  - `print-page.tsx`.
  - The route `tables/print` in `admin-routes.tsx`, behind the same `RequireAction` as
    "Tables".
  - The print CSS.
  - The texts in `intl/tables/{hy,en,ru}.json`.
  - Record in `react-dev.md`: the print page pattern (sizes in mm, `print:hidden`,
    `@page`), and a choice kept in the browser in `localStorage` (developer, 2026-12-19,
    ML-0030).
  - Tests:
    - `?area=` shows only that area's cards; `?table=` one; nothing → all;
    - six cards → two sheets by default;
    - a new choice changes the sheets and is there on the next opening;
    - "Print" calls `window.print`;
    - a Cook sees the no-access message.
- Verify: the unit tests pass; the developer opens the page for "Hall" and for all on
  Demo, tries 1, 2, 4 and 8, and saves a PDF from the print dialog: A4, cards where the
  screen showed them, dashed lines, nothing of the bar or the header.
- AC: AC2, AC3, AC4, AC5 (the print page)

### Step 5 — Buttons on "Tables" and the SVG download
- Scope: frontend
- What:
  - "Print all" at the top of "Tables", not while there are no tables.
  - "Print cards" among an area's actions; none on "No area".
  - "Print card" and "Download QR code (SVG)" among a table's actions.
  - `download-qr-code.ts`.
  - The texts in `intl/tables/{hy,en,ru}.json`.
  - Tests:
    - each button opens the right print address;
    - "Print all" missing with no tables;
    - no print on "No area";
    - the download saves `table-12.svg` holding an `<svg>` with the code and its badge and
      no `<text>`.
- Verify: the unit tests pass; the developer prints from each button on Demo, downloads
  table 12's SVG, opens it, and reads it with a phone.
- AC: AC1 (the SVG), AC4, AC5 (no actions for others)

## Open points to confirm with this plan

1. **An area or a table that is not there any more** (an old link, a deleted table): the
   print page shows "No tables to print" and "← Tables". Not written anywhere yet.
2. **An area with no tables:** "Print cards" is not shown on it, as "Print all" is not
   shown with no tables. The spec says this only for "Print all".
