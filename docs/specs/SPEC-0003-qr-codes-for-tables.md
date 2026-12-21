---
id: SPEC-0003
title: QR codes for tables
status: done
version: 1.5
created: 2026-11-29
updated: 2026-12-22
---

# SPEC-0003: QR codes for tables

## 1. Overview
A restaurant's tables and their areas, managed by its Owner and Admin on a new "Tables"
page of the admin; a QR code and a printable card for every table; and what happens when a
guest scans it: the guest is found by their cookie or made, their current table is
remembered, and they land on the table's menu, with the table's name in the page's header.
It is the ground the Orders spec stands on — an order will know its table — and is built
on the order foundation decided in `/architecture` on 2026-11-28
([ADR-0032](../architecture/adr/ADR-0032-spots-and-the-table-code.md),
[ADR-0033](../architecture/adr/ADR-0033-guests-identity-kinds-and-role-groups.md)).
Orders themselves are not part of it.

## 2. Problem statement
Guests open the menu by QR code ([PRD](../product/PRD.md) §3.1, §4.1), but the link knows
nothing about where they sit: SPEC-0002 left the table out of it. Ordering from the table
(roadmap item 8) needs the table first, so the restaurant needs a way to list its tables,
print a card for each, and have every scan say which table it came from.

## 3. Goals
- A restaurant lists its tables, grouped by area, and keeps the list up to date.
- Every table has a card to print, with a QR code that keeps working for as long as the
  table exists — even when its name, area or menu changes.
- A scan tells the platform which guest sits at which table, and opens the menu meant for
  that table.

## 4. Non-goals
- Orders, the cart, calling the waiter, the bill — the Orders spec (roadmap item 8).
- When a guest's current table ends — the Orders spec.
- The realtime stream and the guest's channel
  ([ADR-0031](../architecture/adr/ADR-0031-realtime-postgres-notify-and-sse.md)) — built
  with orders, when there is something to send.
- NFC tags (roadmap item 21) and dish QR codes on the paper menu (item 22).
- Changing a table's code: a code lives as long as its table.
- Bringing a deleted table back in the admin.
- Reordering areas by hand.
- Positions: frozen (roadmap, 2026-11-28).
- The restaurant's logo and colours on the card — with branding.
- The partner's name on the card in place of "Menu Labs" — later (developer, 2026-12-19).
- The table's name in English beside the restaurant's language, and a print of QR codes
  alone without the card (developer, 2026-12-19).
- A limit on making guests per IP, removing guests with no orders, and guests of
  restaurants on their own domains ([ADR-0033](../architecture/adr/ADR-0033-guests-identity-kinds-and-role-groups.md)).

## 5. User stories
- As an Owner or an Admin, I create my restaurant's areas, and its tables by how many I
  need, so that every place a guest sits at is listed and numbered.
- As an Owner or an Admin, I choose which menu a table or a whole area opens, so that the
  bar's tables open the bar menu.
- As an Owner or an Admin, I print the cards of one table, an area or all tables, and
  download one table's QR code for a designer, so that every table gets its card.
- As an Owner or an Admin, I move a table to another area or delete it, and its printed
  card keeps working until it is deleted.
- As a Guest, I scan the card on my table and land on its menu, and see which table I am
  at.

## 6. Functional requirements

**Areas**

- FR1: A restaurant has areas (in code `area`), each with a name — "Hall", "Terrace",
  "Bar", as the restaurant likes. An area's name is unique within the restaurant.
- FR2: An Owner or an Admin creates an area, renames it, and sets or removes its menu
  (one of the restaurant's menus, optional). When creating it they may also give how many
  tables to add to it, 1 to 100: they are created in it as by FR6, with no menu of their
  own.
- FR3: An area with no tables is deleted once the deletion is confirmed, with no other
  question. An area with tables is deleted in two
  steps: first the admin asks where its tables go — another area or "No area" — and
  moves them; then, only if some of them have a menu of their own, it asks once for all of
  them whether to keep their menus or take the chosen area's menu (or remove them, when
  the chosen area has no menu). Then the area is deleted.

**Tables**

- FR4: A table (in code `spot`) has a number, an area (optional — a table with none is
  under "No area"), a menu of its own (optional) and a code. The number is the table's only
  name: nobody types or changes it.
- FR5: Numbers are one sequence for the whole restaurant, whatever the area: "Hall" may
  hold tables 1 to 10 and "Terrace" 11 to 15. A new table takes the next number after the
  highest a table of the restaurant ever had, deleted ones included: after table 15 is
  deleted, the next table is 16. No two tables of a restaurant ever share a number.
- FR6: An Owner or an Admin creates tables by a quantity, from 1 to 100 at a time, with
  an area and a menu (both optional): 5 in "Terrace" after table 10 → tables 11 to 15. One
  table is a quantity of 1. The area's menu is not copied into them.
- FR7: An Owner or an Admin sets, changes or removes a table's own menu.
- FR8: An Owner or an Admin moves a table to another area or to "No area". When the table
  has a menu of its own, the admin asks whether to keep it or take the new area's menu —
  or remove it, when the new area has no menu. A table with no menu of its own just takes
  the new area's, without a question.
- FR9: An Owner or an Admin deletes a table. It is soft-deleted: kept in the database,
  marked deleted. Its code and its number are never given to another table. Every guest
  whose current table it was loses it.
- FR10: A table's code is made when the table is made: short, random, unique within the
  restaurant, deleted tables included, and never changed.

**The admin's "Tables" page**

- FR11: The admin has a "Tables" page at `/admin/tables`, linked beside "Menu", for the
  Owner and the Admin.
- FR12: The page lists the tables by area — areas in the order they were created, "No
  area" last — and each area's tables by number. Each table shows its menu: its own, or
  the area's (marked as the area's), or none.
- FR12a: Wherever a table is named — the admin, the guest's header, the print page — it is
  the word for "table" in that page's language and its number: "Table 12", "Стол 12",
  "Սեղան 12". A printed card is the exception: it is in the restaurant's language (FR15).
  Only the number is stored.

**Cards and QR codes**

- FR13: Every table's QR code holds the link `<restaurant address>/?table=<code>` — never a
  menu, so a printed card follows whatever menu the table or its area has later. It is
  black on white, with a white fork and knife in a black circle at its centre, so it reads
  as a menu; the code still reads with its centre covered.
- FR14: An Owner or an Admin opens a print page for one table, one area or all tables:
  "Print all" at the top of "Tables" (not shown while there are no tables), "Print cards"
  among an area's actions, "Print card" among a table's. "No area" has no print of its
  own; its tables are in "Print all". An area with no tables has no "Print cards"; the
  print page of an area or a table that is not there any more says "No tables to print".
  The page lays the cards out on A4 sheets, shown on screen as they will print, for the
  browser to print — or to save as a PDF through the browser's own print dialog:
  - 1, 2, 4 or 8 cards on a sheet, as the person chooses on the page; 4 when they have not
    chosen; the choice remembered in that browser.
  - A card keeps the proportion of an A sheet (A4, A5, A6, A7 by that choice); with 2 and
    8 on a sheet it lies across it.
  - At least 5 mm from the sheet's edge and at least 5 mm between cards; the space left is
    shared evenly between the cards. A dashed line around each card shows where to cut.
- FR15: A card shows, and nothing more: the restaurant's name; "Scan for Menu", in
  English whatever the restaurant's language; the QR code; the table's name in large
  letters in the restaurant's language only ("Սեղան 12"); and, small, "Powered by Menu
  Labs". The area is not printed.
- FR16: An Owner or an Admin downloads one table's QR code as an SVG image, "Download QR
  code (SVG)" among the table's actions: the code with its fork and knife alone, no text,
  named by the table's number (`table-12.svg`).

**The scan**

- FR17: A guest page opened with `?table=<code>` of a table of this restaurant that is not
  deleted finds the guest by the guest cookie, or makes a new guest and its identity and
  sets the cookie ([ADR-0033](../architecture/adr/ADR-0033-guests-identity-kinds-and-role-groups.md));
  remembers that table as the guest's current table; and redirects without the code.
- FR18: The redirect goes to the table's own menu if it is published; else to the
  table's area's menu if it is published; else to the restaurant's home page. A menu that
  is deleted or not published is skipped.
- FR19: A code that is unknown, empty (`/?table=`), or a deleted table's, opens the
  restaurant's home page without the code: no guest is made, no current table is set,
  nothing is said.
- FR20: While a guest's current table is in the restaurant whose page is open, the guest
  pages show its name — "Table 5" in the page's language — small, in the header, in edit
  mode too. In another restaurant of the partner, nothing is shown.

**Demo Restaurant**

- FR21: The seed gives Demo Restaurant the areas "Hall" and "Terrace", tables 1 to 6 in
  "Hall", 7 to 9 in "Terrace", and table 10 with no area and the menu "Bar" (`bar`) of its
  own; each table's code is fixed (`demo01` … `demo10`, by number) and written down for
  local checks. The seed writes them again on every run, as Demo's menus.

## 7. UX flow
1. The Owner opens the admin, goes to "Tables", and creates the area "Terrace" with no
   menu, then adds 3 tables to "Terrace". The restaurant had tables up to 6, so they are
   tables 7, 8 and 9.
2. They add 1 table with no area and the menu "Bar": table 10.
3. They choose "Print cards" on "Terrace": one A4 sheet with three cards, four to a
   sheet. They print it, cut the cards and put them on the tables.
4. A guest at table 8 points the camera at its card and opens
   `demo.menulabs.com/?table=demo08`. The page finds no guest cookie, makes a guest, sets
   the cookie, remembers table 8, and redirects to `demo.menulabs.com/` — the table and its
   area have no menu. The header says "Table 8".
5. A guest at the bar scans table 10 and lands on `demo.menulabs.com/menu/bar`, with
   "Table 10" in the header.
6. Later the Owner unpublishes the bar menu. The next scan of table 10 lands on the home
   page; the card on the bar did not change.
7. The Owner deletes the area "Terrace": the admin asks where its three tables go; they
   choose "Hall". None has a menu of its own, so no second question. The cards keep
   working, and the tables keep their numbers.

## 8. Data
Classes per [data-model](../architecture/data-model.md); columns are settled in the plan.

- **`areas`** — new, restaurant-owned (`partner_id` + `restaurant_id`). A name, unique within
  the restaurant; a menu, optional, of the same restaurant. Created, read, renamed, its
  menu set, deleted.
- **`spots`** — restaurant-owned ([ADR-0032](../architecture/adr/ADR-0032-spots-and-the-table-code.md)).
  A number, unique within the restaurant, deleted ones included, never changed and never
  reused; an area, optional; a menu, optional, of the same restaurant; a code, unique
  within the restaurant, deleted ones included, never changed; soft-deleted.
- **`guests`** — partner-owned ([ADR-0033](../architecture/adr/ADR-0033-guests-identity-kinds-and-role-groups.md)).
  Made by a valid scan; holds the hash of the guest cookie's secret and the current table.
- **`identities`** — a `guest` identity made with each guest; `audience` added
  ([ADR-0033](../architecture/adr/ADR-0033-guests-identity-kinds-and-role-groups.md)).
- **`roles`** — `audience` added; the `guest` role ([ADR-0033](../architecture/adr/ADR-0033-guests-identity-kinds-and-role-groups.md)).
- Read: `menus` (which exist, and whether published), `restaurants` (name, language).

## 9. API surface
New routes under the audiences' prefixes ([ADR-0028](../architecture/adr/ADR-0028-api-paths-by-audience.md));
the paths, bodies and answers are settled in the plan and then recorded in
[api-contracts](../architecture/api-contracts.md).

- **Staff** (`/api/staff/…`, Owner and Admin): list areas with their tables; create,
  rename, set the menu of, and delete an area (with where its tables go and what happens
  to their menus); create tables by a quantity; set or remove a table's menu; move it
  (with what happens to its menu); delete it; what a card needs for the print page and
  the SVG — `GET /api/staff/spots/cards` (planning ML-0030): the restaurant's name and
  language, and every live table's number, area and link, the link built by the API.
- **Public** (`/api/public/…`, a restaurant address): the scan — the code in, the guest
  cookie set, the address to redirect to out; the guest's current table here, for the
  header.

## 10. Acceptance criteria
- [ ] AC1 — GIVEN an Owner or an Admin on "Tables" WHEN they create an area "Terrace",
  rename it "Garden" and set its menu THEN "Garden" is listed with that menu; and WHEN they
  create a second "Garden" THEN it is refused; and GIVEN the highest table is 10 WHEN they
  create an area "Bar zone" with 3 tables THEN it has tables 11 to 13. (FR1, FR2, FR11)
- [ ] AC2 — GIVEN an area "Terrace" with no tables WHEN it is deleted THEN only the
  confirmation is asked, not where its tables go, and once confirmed it is gone. (FR3)
- [ ] AC3 — GIVEN an area "Terrace" with three tables, one of them with a menu of its own,
  WHEN it is deleted THEN the admin first asks where the tables go, then — once — whether
  to keep that table's menu or take the chosen area's; after both answers the tables are
  in the chosen area, with the chosen menus, their codes unchanged, and "Terrace" is gone.
  (FR3, FR10)
- [ ] AC4 — GIVEN a restaurant whose tables were 1 to 15, and table 15 deleted, WHEN 1
  table is created in any area THEN it is table 16; and no two tables of the restaurant
  ever have the same number. (FR4, FR5, FR9)
- [ ] AC5 — GIVEN the highest table is 10 WHEN 5 tables are created in "Terrace" with the
  menu "Bar" THEN tables 11 to 15 are created there, each with its own code and the menu
  "Bar"; WHEN 0 or 101 are asked for THEN nothing is created; and no screen lets anyone
  type or change a table's name. (FR4, FR6, FR10)
- [ ] AC6 — GIVEN a table with a menu of its own WHEN it is moved to an area with a menu
  THEN the admin asks to keep its menu or take the area's, and the answer holds; WHEN it is
  moved to an area with no menu THEN the admin asks to keep or remove its menu; GIVEN a
  table with no menu of its own WHEN it is moved THEN no question is asked and it shows the
  new area's menu. Its code never changes. (FR7, FR8, FR10)
- [ ] AC7 — GIVEN a table that is some guest's current table WHEN it is deleted THEN it is
  gone from the list, that guest has no current table, a scan of its code opens the home
  page with no guest made, and no table made later ever has its code. (FR9, FR10, FR19)
- [ ] AC8 — GIVEN areas created as "Terrace" then "Hall", tables with no area, and tables
  10, 2 and 1 in "Hall" WHEN "Tables" opens THEN "Terrace" comes before "Hall", "No area"
  is last, and "Hall" lists tables 1, 2, 10; each table shows its own menu, or its area's
  marked as the area's, or none; and on an Armenian page they read "Սեղան 1", on an
  English one "Table 1". (FR12, FR12a)
- [ ] AC9 — GIVEN a Cook or an Accountant WHEN they open "Tables" or call a staff route of
  this spec THEN they are refused, and "Tables" is not among their links. (FR11, §12)
- [ ] AC10 — GIVEN any table WHEN its QR code is read THEN it holds
  `<restaurant address>/?table=<code>` and no menu, with the fork and knife at its centre;
  and the downloaded SVG holds the same code with its fork and knife and no text, named
  `table-<number>.svg`. (FR13, FR16)
- [ ] AC11 — GIVEN the area "Hall" with six tables, in a restaurant whose language is
  Armenian, and no choice made in this browser WHEN its print page opens and is printed
  THEN there are six A6-proportioned cards, four on the first A4 sheet and two on the
  second, each with the restaurant's name, "Scan for Menu", the QR code, "Սեղան N" in large
  letters and "Powered by Menu Labs" — no English table name and no area. (FR14, FR15)
- [ ] AC12 — GIVEN a browser with no guest cookie WHEN it opens `/?table=<code>` of a live
  table THEN a guest and its `guest` identity are made, the cookie is set on the partner's
  domain, the table is the guest's current table, and the browser is redirected to an
  address without `table=`; and GIVEN that cookie WHEN it scans another table THEN no new
  guest is made and the current table is the new one. (FR17)
- [ ] AC13 — GIVEN table 10 with the published menu "Bar" WHEN it is scanned THEN the
  browser lands on `/menu/bar`; GIVEN "Bar" unpublished and table 10's area with a published
  menu THEN it lands on that menu; GIVEN neither published, or none set, THEN it lands on
  the home page. (FR18)
- [ ] AC14 — GIVEN an unknown code, or another restaurant's code WHEN `/?table=<code>` is
  opened THEN the home page opens without the code, no guest is made, and no cookie is
  set. (FR19)
- [ ] AC15 — GIVEN a guest whose current table is table 8 at Demo Restaurant WHEN they
  open any guest page of Demo THEN the header shows "Table 8" in the page's language; and
  WHEN they open another restaurant of the partner THEN no table is shown. (FR20, FR12a)
- [ ] AC16 — GIVEN the seed has run WHEN `demo.menulabs.localhost/?table=demo01` and
  `?table=demo10` are opened THEN they land on Demo's home page with "Table 1", and on
  `/menu/bar` with "Table 10"; and running the seed again leaves the same areas, tables,
  numbers and codes. (FR21)
- [ ] AC17 — GIVEN two restaurants WHEN staff of one list, change or delete areas or
  tables THEN they never see or touch the other's; and no table or area can point at
  another restaurant's menu or area. (§12)
- [ ] AC18 — GIVEN the print page of ten tables WHEN 1, 2, 4 or 8 on a sheet is chosen
  THEN the sheets hold that many cards each — 10, 5, 3 and 2 sheets — with every card at
  least 5 mm from the sheet's edge and from the next card; and WHEN the page is opened
  again in that browser THEN the last choice holds. (FR14)

## 11. Edge cases & error states
- The restaurant is not published: its address answers 404 as now (SPEC-0002), with or
  without `?table=`; nothing is made.
- A menu chosen for a table or an area is deleted or unpublished later: the scan skips it
  (FR18); the admin still shows the choice.
- The guest cookie is gone (private window, cleared): the next scan makes a new guest.
- A restaurant on its own domain cannot read the partner-domain cookie
  ([ADR-0033](../architecture/adr/ADR-0033-guests-identity-kinds-and-role-groups.md)):
  not built here.

## 12. Security & permissions
- Role required: Owner or Admin for every staff route and the "Tables" page; the scan and
  the current table are public, under `/api/public/…`, with the guest cookie.
- Partner scoping: `areas` and `spots` are restaurant-owned — `partner_id` and
  `restaurant_id`, the global scope and Row-Level Security on both; a table's area and
  menu, and an area's menu, are tied to the same restaurant in the database. `guests` are
  partner-owned. The current table shown is only ever one of the open restaurant's.
- The guest cookie is `HttpOnly`, `Secure`, `SameSite`, on the partner's domain, and holds
  a random secret whose hash alone is stored
  ([ADR-0033](../architecture/adr/ADR-0033-guests-identity-kinds-and-role-groups.md)).
- No answer to a guest carries a table's code or id, or another table's anything
  ([ADR-0032](../architecture/adr/ADR-0032-spots-and-the-table-code.md)).
- A `guest` identity never holds a staff role (ADR-0033).

## 13. Dependencies
- Specs: [SPEC-0001](SPEC-0001-restaurant-sign-up-and-staff-sign-in.md) (sign-in, the
  admin), [SPEC-0002](SPEC-0002-menu-display-and-editing.md) (menus, the guest pages, the
  seed).
- ADRs: [ADR-0032](../architecture/adr/ADR-0032-spots-and-the-table-code.md),
  [ADR-0033](../architecture/adr/ADR-0033-guests-identity-kinds-and-role-groups.md),
  [ADR-0028](../architecture/adr/ADR-0028-api-paths-by-audience.md),
  [ADR-0022](../architecture/adr/ADR-0022-permissions-gates-and-policies.md),
  [ADR-0027](../architecture/adr/ADR-0027-management-and-plain-modules.md).

## 14. Open questions
Answered while planning the stories (developer, 2026-12-01 and 2026-12-19):
- The routes' paths, bodies and answers — in [api-contracts](../architecture/api-contracts.md)
  (ML-0027, ML-0028); the cards' route in planning ML-0030.
- The QR code's library — `qrcode.react`, as on the partner's page; the print page's
  pattern — in `react-dev.md` with ML-0030.
- The scan: the guest page sends the browser to `GET /api/public/spots/scan`, which sets
  the guest cookie on the partner's domain and sends it on (ML-0028).
- The code: six characters of `23456789abcdefghjkmnpqrstuvwxyz`, unique within the
  restaurant, deleted tables included ([ADR-0032](../architecture/adr/ADR-0032-spots-and-the-table-code.md), ML-0027).
- The current table: one per guest across the partner, `guests.current_spot_id`, the
  table last scanned in any of its restaurants (ML-0028).

Still open, for the Orders spec, not here: when the current table ends; without a table
the menu can be seen but nothing ordered.

## 15. References

### Architecture
- Data model: `spots`, `areas` (new), `guests`, `identities`, `roles` — [data-model](../architecture/data-model.md)
- API contracts: [api-contracts](../architecture/api-contracts.md) — recorded from the plan
- ADRs: [ADR-0032](../architecture/adr/ADR-0032-spots-and-the-table-code.md), [ADR-0033](../architecture/adr/ADR-0033-guests-identity-kinds-and-role-groups.md), [ADR-0031](../architecture/adr/ADR-0031-realtime-postgres-notify-and-sse.md) (not built here)

### Product
- PRD goals: §3.1 guest access by QR; §4.2 the restaurant's operations
- Glossary terms: Table, Area, Guest, Restaurant address, Menu, Published, Role

## Changelog
| Version | Date | Change |
|---------|------|--------|
| 1.0 | 2026-11-29 | Initial draft |
| 1.1 | 2026-12-01 | §8: `identities` and `roles` gain `audience` (the API paths' audiences), not `kind` and `group`, as built in ML-0026 (developer, 2026-12-01) |
| 1.2 | 2026-12-03 | FR3, AC2: an empty area is deleted after the confirmation every one-press action asks (react-dev.md, Styling), with no other question (developer, planning ML-0029) |
| 1.3 | 2026-12-06 | FR2, AC1: a new area may be created with a number of tables, made in it as by FR6 (developer, implementing ML-0029) |
| 1.4 | 2026-12-19 | Planning ML-0030 (developer, on the mock-up): FR13 fork and knife at the QR code's centre; FR14 the print buttons, 1, 2, 4 or 8 cards on a sheet, remembered in the browser, 5 mm margins and gaps; FR12a, FR15 the card — restaurant's name, "Scan for Menu", the code, the table's name in the restaurant's language only, "Powered by Menu Labs"; FR16 the SVG is the code alone, `table-<number>.svg`; §9 `GET /api/staff/spots/cards`; AC10, AC11 rewritten, AC18 added; non-goals: the partner's name, an English table name, a QR-only print; §14 answered questions closed |
| 1.5 | 2026-12-22 | Confirmed behaviour written down, as built in ML-0030 and ML-0031 (developer, 2026-12-21 and 2026-12-22): FR14 an area with no tables has no "Print cards", and a print page with nothing to print says so; FR19 an empty code is a wrong one; FR20 the table shows in edit mode too |
