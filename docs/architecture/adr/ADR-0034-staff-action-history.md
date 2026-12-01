# ADR-0034: Every staff action at a restaurant is kept in one history, `staff_actions`

- **Status:** accepted
- **Date:** 2026-12-01
- **Deciders:** <owner>

> **Note, 2026-12-01 (planning ML-0027).** The developer chose to build areas and tables
> (ML-0027) first, without a record, and to do the move in ML-0032 when wanted; ML-0032
> then records every staff write route built before it, areas and tables included.

## Context

Planning ML-0027 (areas and tables) asked whether their edits are recorded. The developer
set a rule for the whole product: **every action a staff member makes is logged — who and
when — and the log will be shown in the restaurant's admin** (2026-12-01).

Today only the menu is recorded. [ADR-0023](ADR-0023-menu-editing-on-the-guest-page.md)
made one table for the menu's history, `menu_history`, written by the `menu-history`
module's `MenuHistoryService.record(editor, recordsBefore, recordsAfter)` in the editing
service's unit of work. Its row already says nothing only about menus: the action's name
([ADR-0022](ADR-0022-permissions-gates-and-policies.md)), the identity, the time, and the
changed rows before and after, grouped by table. Uploading an image, signing in and
signing out leave no record, and tables, orders and everything after would add their own.

## Decision

**One history of staff actions per restaurant.** `menu_history` becomes **`staff_actions`**
and the plain module `menu-history` becomes **`staff-action`**, with
`StaffActionService.record(editor, recordsBefore, recordsAfter)`. Its rows are kept. The
table stays restaurant-owned — `partner_id` and `restaurant_id`
([ADR-0010](ADR-0010-partner-as-tenant.md)) — and the API's role may only add and read
rows. A row holds the action's name, who (their identity), when, and the rows before and
after. On screen it is the **action history**.

**What is recorded:**

- every change of data by a signed-in staff member — every `POST`, `PUT` and `DELETE` of
  a staff route: the menu, tables and areas, publishing, an image's upload, and whatever
  comes later;
- **entering a restaurant** — the exchange of the one-time code at its address
  ([ADR-0017](ADR-0017-single-sign-on-identity.md)), in that restaurant's history. The
  sign-in on the partner's domain belongs to no restaurant and is not recorded;
- **signing out**, in the history of the restaurant it was done at;
- **signing up**, as the first row of the new restaurant's history, by its new owner.

Reads are not recorded.

**Written by hand, as the menu's is now.** The service that makes the change calls
`record` inside its own unit of work, so a change and its row are kept together or not at
all, with the rows exactly as they were and became. Nothing writes it automatically: the
rule is held by `nest-dev.md` — every writing route's integration test checks its row in
`staff_actions` — and by review.

**Amends [ADR-0023](ADR-0023-menu-editing-on-the-guest-page.md)**: its menu history is
this history, of which the menu's edits are a part.

The move — renaming the table and the module, and recording an image's upload, entering
a restaurant, signing out and signing up — is a refactoring story of its own, before
ML-0027, which records areas and tables through it. Showing the history in the admin is a
roadmap item of its own, with its spec.

## Consequences

**Positive**

- One place answers "who did what here, and when" for the whole restaurant, ready for the
  admin's screen and for undo, as ADR-0023 intended for the menu.
- The rows before and after are exact: written by the code that changed them, in the same
  transaction.
- No new mechanism: the menu's way of recording is the way of every area.

**Negative**

- Nothing stops a new writing route that forgets to record: only its test and review do.
- Every change writes one more row, and the table grows with everything staff do. How
  long rows are kept is still not decided (ADR-0023); nothing is deleted until it is.
- A refactoring story before ML-0027.

**Neutral**

- A row of entering a restaurant, signing out or signing up names no changed table, or
  only the rows sign-up made.

## Alternatives considered

- **Written automatically by an interceptor** around every writing staff route — nothing
  could be forgotten, but it knows only the route and its ids, not the rows before and
  after; the history would lose what the menu's has. Rejected.
- **Both: the interceptor writes the row, the service adds the rows** — complete and
  unforgettable, but the service would hand its rows to an open record through the unit
  of work's context, a new mechanism. Rejected as the most complex.
- **Areas and tables in `menu_history` as it is**, made general later — quicker, but
  tables recorded in a menu's table. Rejected.
- **A history per area** (`spot_history` and so on) — the admin would have to merge them.
  Rejected.
- **Reads recorded too** — a security audit, not a history, and huge. Rejected.
- **The partner-domain sign-in recorded in every restaurant the person may enter** — it
  would say they came in where they did not. Rejected.
- **Names:** `activity_log` (not tied to staff, while guests will act too) and
  `audit_log` (a security term). Rejected for `staff_actions`.

## Open questions

- How long rows are kept (ADR-0023).
- The admin's screen — who sees it, its filters — in its own spec (roadmap).
