# Module: area

**Code:** `code/backend/src/area/` · **Since:** ML-0027

## Responsibility

A restaurant's areas — "Hall", "Terrace" — each with a name and, optionally, the menu
its tables open when they have none of their own
([SPEC-0003](../../../specs/SPEC-0003-qr-codes-for-tables.md), FR1, FR2): the table and
its repository. A **plain** module
([ADR-0027](../../adr/ADR-0027-management-and-plain-modules.md)): its routes, and moving
its tables, are `spot-management`'s.

## Tables

| Table   | Class            | Notes                                                                                                                |
| ------- | ---------------- | -------------------------------------------------------------------------------------------------------------------- |
| `areas` | restaurant-owned | Name unique within the restaurant, letter case aside; menu of the same restaurant; the API's role may remove an area |

## What it provides

- `AreaRepository` (token `areaRepositoryToken`, exported) — the areas in the order they
  were made, one area; create, rename, set or clear the menu, remove.
- `AreaNameTakenError` — 409 `areaNameTaken`, thrown by create and rename.
- `AreaHasSpotsError` — 409 `areaHasSpots`, when the area still holds a table: thrown by
  remove when one was put there meanwhile, and by `spot-management` before it.

## Depends on

- `database` — `PrismaService`.

## Rules

- A plain module: it imports only `database` (ADR-0027).
- The name is one language, as typed, never translated (ML-0027 planning).
- Only an empty area is removed: the caller first moves its live tables and takes it off
  its deleted ones (SPEC-0003, FR3).
