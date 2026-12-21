# ADR-0032: A table is a `spot` in code, and the QR link names it by a short random code in `?table=`

- **Status:** accepted
- **Date:** 2026-11-29
- **Deciders:** <owner>

> **Note, 2026-11-29 (SPEC-0003).** A spot has a **number**, not a name: one sequence for
> the whole restaurant, made by the program, never typed, changed or reused — a deleted
> table's number is never given again. Screens show the word for "table" in their language
> and the number ("Table 12"); a spot also has an optional area (`areas`) and menu. The
> code and the link stand as decided below.

> **Note, 2026-12-01 (ML-0027).** Both open questions below are answered. The code is six
> characters of `23456789abcdefghjkmnpqrstuvwxyz` (no `0 o 1 l i`), unique within the
> restaurant, deleted tables included; the database takes 1 to 16 lower-case letters and
> digits, so Demo's `demo01` … `demo10` fit. Tables are made by a quantity, moved and
> deleted by the Owner and the Admin through `/api/staff/spots` (SPEC-0003,
> [api-contracts](../api-contracts.md)); a code is never changed (SPEC-0003, non-goals).

> **Note, 2026-12-22 (SPEC-0003, FR13, FR18).** A printed card's link is always the
> restaurant's home page with the code, `/?table=<code>`, never a menu: which menu opens
> is decided at the scan, so the card follows whatever menu the table or its area has
> later. Any guest page still takes `?table=`.

## Context

An order must know its table. SPEC-0002 left the table out of the QR and NFC link, and
roadmap item 15 (QR codes for tables) now comes before Orders (item 8). A table card is
printed and stays on the table for years, so whatever its link names is expensive to
change later (`/architecture` "Order foundation", 2026-11-28).

What a guest sits at is not always a table: a seat at the bar, a sofa on the terrace, a
jacuzzi. Restaurant software (Toast, Square, Lightspeed, iiko, r_keeper, as far as known)
calls all of them a "table" on screen, named as the restaurant likes. In code, "table"
already means a database table — `TableService`, the `resource` of a realtime message
([ADR-0031](ADR-0031-realtime-postgres-notify-and-sse.md)) — and is a reserved word in
SQL.

## Decision

**People see "table"; code says `spot`.** On every screen, card and text the word is
"table" ("Table 5", "Bar 3", "Jacuzzi"). In code: the plain module `spot`
([ADR-0027](ADR-0027-management-and-plain-modules.md)), the table `spots`, the class
`Spot`.

**`spots` is restaurant-owned** — `partner_id` + `restaurant_id`, held by the global scope
and Row-Level Security on both keys ([ADR-0010](ADR-0010-partner-as-tenant.md)). A spot
has a **name** for people and a **code** for its link: short, random, unique within the
restaurant (the address already gives the restaurant).

**The link names the spot by its code, in a query parameter:**
`demo.menulabs.com/?table=k7f3q9`. Any guest page takes it — the home page,
`/menu/<slug>` — so a card may open straight on a menu. Not a path segment: the
parameter adds nothing to the router. Not the table's name or number: anyone could change
`5` to `7` and order to another table. Not the row's id: a UUID makes the QR denser, and
cannot be changed.

What the code does when it arrives — find or make the guest, remember their current
table, redirect without it — is [ADR-0033](ADR-0033-guests-identity-kinds-and-role-groups.md).
No spot id or code is ever shown to a guest in an answer: knowing another table's code is
being able to order to it.

## Consequences

- (+) Guessing another table's link is impractical; renaming a table keeps its card
  working.
- (+) One word covers a table, a bar seat, a room, a jacuzzi.
- (−) The word differs between screens ("table") and code (`spot`); the glossary says so.
- (−) A photo of the card works from anywhere for as long as the code stands. Who may
  change a code, and what stops an order from home on a photographed code, are the Orders
  spec's.

## Alternatives considered

- **`table` in code** — the word people use, but it collides with database tables and SQL.
- **`dining-table`, `restaurant-table`** — clear, but long, and still only "table".
- **`seat`** — one person's place, not a party's. **`place`** — taken: a Category's or a
  Dish's standing (glossary, Place).
- **The table number, or the row's UUID, in the link** — guessable, or long and fixed.
- **A path, `/t/<code>`** — the developer prefers a parameter.

## Open questions

- The code's length and alphabet — in the plan.
- Creating, renaming, deleting spots and changing a code: who, where, through which
  routes — the Orders spec.
