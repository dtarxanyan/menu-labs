---
id: ML-0031
title: The table scan on the guest pages
parent_spec: SPEC-0003
depends_on: [ML-0028]
linked_stories: [ML-0027]
created: 2026-11-29
---

# ML-0031: The table scan on the guest pages

**Scope:** frontend — `code/customers/`, the SDK in `code/shared/src/api/`

## What to build
What a guest sees when they scan (SPEC-0003 FR17–FR20):

- Any guest page opened with `?table=<code>` sends the browser on, with a 302, to
  ML-0028's `GET /api/public/spots/scan?table=<code>` at the same address; the API sets
  the guest cookie itself and sends the browser to the page to open — without `table=`
  (ML-0028 planning: the Next server passes no cookie).
- A wrong code lands on the home page without the code, with no message.
- While the guest's current table is in this restaurant, the header shows "Table N",
  small, in the page's language — read in the browser with `api.public.spots.current()`,
  since the server render sends no cookie.

## Acceptance criteria
- [ ] AC1 — GIVEN a browser with no guest cookie WHEN it opens `/?table=<code>` of a live table THEN the guest cookie is set on the partner's domain and the browser is on an address without `table=` (spec AC12)
- [ ] AC2 — GIVEN table 10 with the published menu "Bar" WHEN it is scanned THEN the browser is on `/menu/bar`; GIVEN "Bar" unpublished and no area menu THEN on the home page (spec AC13)
- [ ] AC3 — GIVEN an unknown or deleted code WHEN `/?table=<code>` opens THEN the home page shows with no message, no code in the address, and no cookie set (spec AC14)
- [ ] AC4 — GIVEN a guest at table 8 at Demo WHEN they open any Demo guest page THEN the header shows "Table 8" in the page's language; AND at another restaurant of the partner no table is shown (spec AC15)
- [ ] AC5 — GIVEN the seed has run WHEN `demo.menulabs.localhost/?table=demo01` and `?table=demo10` are opened THEN they land on Demo's home page with "Table 1", and on `/menu/bar` with "Table 10" (spec AC16)

## References
- Spec: SPEC-0003 — QR codes for tables (FR17–FR20; AC12–AC16 on the pages)
- Depends on: ML-0028 — the scan and the current table in the API
- Related: ML-0027 — Demo's tables in the seed
- Architecture: [ADR-0033](../../../architecture/adr/ADR-0033-guests-identity-kinds-and-role-groups.md),
  [ADR-0013](../../../architecture/adr/ADR-0013-nextjs-guest-menu-ssr.md),
  [ADR-0016](../../../architecture/adr/ADR-0016-restaurant-subdomains.md)

## Notes
- Settled in ML-0028: the browser gets the cookie from the API itself, through the scan's
  302; the cookie's `Domain` is the partner's (`menulabs.localhost` locally); the API's
  address in the browser comes from the app's `API_ADDRESS_TEMPLATE`, as edit mode's.
- Where exactly "Table N" sits in the header, and how it looks on a phone, is asked while
  planning.
