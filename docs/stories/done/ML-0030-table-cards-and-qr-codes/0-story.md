---
id: ML-0030
title: Table cards and QR codes
parent_spec: SPEC-0003
depends_on: [ML-0029]
linked_stories: [ML-0027]
created: 2026-11-29
---

# ML-0030: Table cards and QR codes

**Scope:** backend — `GET /api/staff/spots/cards` in `code/backend/` and the SDK in `code/shared/src/api/`; frontend — `code/admin/`

## What to build
Every table's QR code and card (SPEC-0003 1.4, FR12a, FR13–FR16):

- The QR code holds `<restaurant address>/?table=<code>`, never a menu; black on white,
  with a white fork and knife in a black circle at its centre.
- What a card needs, from the API: `GET /api/staff/spots/cards` — the restaurant's name
  and language, and every live table's number, area and link, the link built by the API
  (spec §9).
- A print page for one table, one area or all tables: "Print all" at the top of "Tables"
  (not while there are no tables), "Print cards" among an area's actions, "Print card"
  among a table's; none for "No area". A4 sheets shown on screen as they will print, for
  the browser to print or save as a PDF; 1, 2, 4 or 8 cards on a sheet, 4 until chosen,
  the choice remembered in the browser; a card in an A sheet's proportion, across the
  sheet with 2 and 8; at least 5 mm from the edge and between cards, the rest shared
  evenly; a dashed cutting line around each card.
- A card, and nothing more: the restaurant's name; "Scan for Menu" in English; the QR
  code; the table's name large in the restaurant's language only ("Սեղան 12");
  "Powered by Menu Labs", small. No area.
- One table's QR code downloaded as an SVG, "Download QR code (SVG)" among its actions:
  the code with its fork and knife, no text, `table-<number>.svg`.

## Acceptance criteria
- [ ] AC1 — GIVEN any table WHEN its QR code is read by a phone THEN it opens `<restaurant address>/?table=<code>`, with no menu in it, and the code shows the fork and knife at its centre; AND the downloaded SVG holds the same code with its fork and knife and no text, named `table-<number>.svg` (spec AC10)
- [ ] AC2 — GIVEN "Hall" with six tables, in a restaurant whose language is Armenian, and no choice made in this browser WHEN its print page opens and is printed THEN there are six A6-proportioned cards, four on the first A4 sheet and two on the second, each with the restaurant's name, "Scan for Menu", the QR code, "Սեղան N" in large letters and "Powered by Menu Labs" — no English table name and no area (spec AC11)
- [ ] AC3 — GIVEN the print page of ten tables WHEN 1, 2, 4 or 8 on a sheet is chosen THEN the sheets hold that many cards each — 10, 5, 3 and 2 sheets — with every card at least 5 mm from the sheet's edge and from the next card; AND WHEN the page is opened again in that browser THEN the last choice holds (spec AC18)
- [ ] AC4 — GIVEN one table, and all tables WHEN their print pages open THEN they hold that one card, and every table's card
- [ ] AC5 — GIVEN a Cook or an Accountant WHEN they call `GET /api/staff/spots/cards` or open the print page THEN they are refused, and no print or download action is shown to them; AND GIVEN two restaurants THEN the route answers only the open restaurant's tables (spec AC9, AC17)

## References
- Spec: SPEC-0003 — QR codes for tables, 1.4 (FR12a, FR13–FR16, §9; AC9, AC10, AC11, AC17, AC18)
- Depends on: ML-0029 — the page printing starts from
- Related: ML-0027 — the tables and their codes
- Architecture: [ADR-0032](../../../architecture/adr/ADR-0032-spots-and-the-table-code.md),
  [ADR-0020](../../../architecture/adr/ADR-0020-frontend-design-system.md),
  [ADR-0026](../../../architecture/adr/ADR-0026-pages-module.md) (where addresses are built)

## Notes
- Mock-up approved by the developer, 2026-12-19:
  https://claude.ai/artifact/BnfSR5oc5a1rRuDHmXuSBC — its QR code is a drawing, not a
  real code.
- Decided in planning (2026-12-19), recorded in the plan: `qrcode.react` draws the code
  (as on the partner's page); the print page's pattern goes into `react-dev.md`.
- SPEC-0003 §14 was brought up to date in 1.4 (2026-12-19); the old AC3 (an English
  restaurant's card written once) went with the English lines.
- AC1's phone read and AC2 are recorded manual checks, on a real printer or a saved PDF.
