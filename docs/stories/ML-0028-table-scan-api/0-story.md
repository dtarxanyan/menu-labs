---
id: ML-0028
title: The table scan, in the API
parent_spec: SPEC-0003
depends_on: [ML-0026, ML-0027]
linked_stories: [ML-0031]
created: 2026-11-29
---

# ML-0028: The table scan, in the API

**Scope:** backend — `code/backend/` (the `auth` module, `guest`, `spot`)

## What to build
What a scan does, on the API's side (SPEC-0003 FR17–FR20):

- **The scan** under `/api/public/…`: a table's code of this restaurant, not deleted →
  find the guest by the guest cookie, or make a guest and its `guest` identity and set an
  `HttpOnly`, `Secure`, `SameSite` cookie on the partner's domain holding a random secret
  (its hash in `guests`) → remember the table as the guest's current table → answer where
  to go: the table's own menu if published, else its area's if published, else the home
  page.
- **A wrong code** — unknown, another restaurant's, or a deleted table's → the home page;
  no guest made, no cookie set.
- **The current table** under `/api/public/…`: the guest's current table if it is in this
  restaurant, its number only, for the header; nothing otherwise.
- How the guard reads the guest cookie, and the `guest` role's permissions, are settled
  here (ADR-0033 open question).

## Acceptance criteria
- [ ] AC1 — GIVEN no guest cookie WHEN a live table's code is scanned THEN a guest and its `guest` identity are made, the cookie is set on the partner's domain with a secret whose hash alone is stored, the table is the guest's current table, and the answer is where to go; AND GIVEN that cookie WHEN another table is scanned THEN no guest is made and the current table is the new one (spec AC12, API side)
- [ ] AC2 — GIVEN table 10 with the published menu "Bar" WHEN it is scanned THEN the answer is `/menu/bar`; GIVEN "Bar" unpublished and its area's menu published THEN that menu; GIVEN neither, or none set, THEN the home page (spec AC13)
- [ ] AC3 — GIVEN an unknown code, another restaurant's, or a deleted table's WHEN it is scanned THEN the answer is the home page, no guest is made and no cookie is set (spec AC7, AC14)
- [ ] AC4 — GIVEN a guest whose current table is table 8 at Demo WHEN the current table is read at Demo THEN it is 8; AND WHEN it is read at another restaurant of the partner, or without a cookie, THEN there is none (spec AC15, API side)
- [ ] AC5 — GIVEN any answer of this story WHEN it is read THEN it carries no table's code or id (spec §12)
- [ ] AC6 — GIVEN a guest cookie WHEN it is sent to any `/api/staff/…` route THEN it is refused as no sign-in (spec §12, ADR-0033)
- [ ] AC7 — GIVEN the restaurant is not published WHEN a code is scanned THEN it answers as an unknown address does, and nothing is made (spec §11)

## References
- Spec: SPEC-0003 — QR codes for tables (FR17–FR20; AC7, AC12–AC15 on the API side)
- Depends on: ML-0026 — guests and identity kinds; ML-0027 — areas and tables
- Related: ML-0031 — the guest pages that call it
- Architecture: [ADR-0033](../../architecture/adr/ADR-0033-guests-identity-kinds-and-role-groups.md),
  [ADR-0032](../../architecture/adr/ADR-0032-spots-and-the-table-code.md),
  [ADR-0028](../../architecture/adr/ADR-0028-api-paths-by-audience.md)

## Notes
- The paths, how the scan's cookie reaches the browser through the Next.js page, and the
  local cookie domain (`menulabs.localhost`) are settled in the plan, with ML-0031's in
  mind (spec §14).

### Explicitly out of scope
- The redirect and the header on the pages — ML-0031.
- A limit on making guests per IP; removing guests with no orders (spec §4).
