# Module: spot

**Code:** `code/backend/src/spot/` · **Since:** ML-0027

## Responsibility

A restaurant's tables — `spot` in code, "table" on screens
([ADR-0032](../../adr/ADR-0032-spots-and-the-table-code.md)) — each with its number, its
area, its own menu and its code
([SPEC-0003](../../../specs/SPEC-0003-qr-codes-for-tables.md), FR4–FR10): the table, its
repository, and how a code is made. A **plain** module
([ADR-0027](../../adr/ADR-0027-management-and-plain-modules.md)): its routes are
`spot-management`'s.

## Tables

| Table   | Class            | Notes                                                                                                                                                   |
| ------- | ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `spots` | restaurant-owned | Soft-deleted; number and code unique within the restaurant, deleted tables included; area and menu of the same restaurant; the API's role never deletes |

## What it provides

- `SpotRepository` (token `spotRepositoryToken`, exported) — the live tables by number,
  one table, a live table by its code (ML-0028), the highest number ever (deleted
  included); make tables, set or clear the
  own menu, move one or all of an area's, count an area's, take an area off its deleted
  tables, delete softly.
- `newSpotCode()`, `spotCodeAlphabet`, `spotCodeLength` (`spot-code.ts`) — six random
  characters of `23456789abcdefghjkmnpqrstuvwxyz`.
- `SpotNumbersTakenError` — 409 `spotNumbersTaken`, when a number or a code is taken
  between reading and writing. An area removed between finding it and writing a table
  into it is `NotFoundError`, 404.

## Depends on

- `database` — `PrismaService`.

## Rules

- A plain module: it imports only `database` (ADR-0027).
- A number is never changed or given again, nor a code (SPEC-0003, FR5, FR10); the
  database's unique keys hold it, deleted tables included.
- No answer to a guest carries a table's code or id (ADR-0032).
