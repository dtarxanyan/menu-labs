---
id: ML-0030
title: Table cards and QR codes
parent_spec: SPEC-0003
depends_on: [ML-0029]
linked_stories: [ML-0027]
created: 2026-11-29
---

# ML-0030: Table cards and QR codes

**Scope:** frontend — `code/admin/`; backend only if the card's data needs a route ML-0027 does not have

## What to build
Every table's QR code and card (SPEC-0003 FR13–FR16):

- The QR code holds `<restaurant address>/?table=<code>`, never a menu.
- A print page for one table, one area or all tables, opened from "Tables": A6 cards,
  four on an A4 sheet, for the browser to print or save as a PDF.
- A card: the QR code; the table's name large in the restaurant's language with the
  English under it, smaller; the restaurant's name; "Point your camera to open the menu" in
  the restaurant's language and in English — each once when the restaurant's language is
  English. No area.
- One table's QR code downloaded as an SVG.

## Acceptance criteria
- [ ] AC1 — GIVEN any table WHEN its QR code is read by a phone THEN it opens `<restaurant address>/?table=<code>`, with no menu in it; AND the downloaded SVG holds the same link (spec AC10)
- [ ] AC2 — GIVEN "Hall" with six tables WHEN its print page opens and is printed THEN there are six A6 cards, four on the first A4 sheet and two on the second, each as the card above, no area on any (spec AC11)
- [ ] AC3 — GIVEN a restaurant whose language is English WHEN a card is printed THEN the table's name and the line are each written once
- [ ] AC4 — GIVEN one table, and all tables WHEN their print pages open THEN they hold that one card, and every table's card

## References
- Spec: SPEC-0003 — QR codes for tables (FR13–FR16; AC10, AC11)
- Depends on: ML-0029 — the page printing starts from
- Related: ML-0027 — the routes giving the codes
- Architecture: [ADR-0032](../../architecture/adr/ADR-0032-spots-and-the-table-code.md),
  [ADR-0020](../../architecture/adr/ADR-0020-frontend-design-system.md)

## Notes
- The library that draws the QR code is the developer's choice, and the print page has no
  pattern in `react-dev.md` yet: both are settled in the plan (spec §14).
- **SPEC-0003 §14 is behind** (moved from ML-0029's open issues, developer, 2026-12-16):
  it still lists as open the routes' paths, bodies and answers; how the scan reaches the
  API and the cookie the partner's domain; the code's length and alphabet; and where the
  current table lives — all answered in planning ML-0027 and ML-0028. Brought up to date
  through `/spec` (version 1.4, a changelog row) when this story is taken.
- AC2 is a recorded manual check on a real printer or a saved PDF.
