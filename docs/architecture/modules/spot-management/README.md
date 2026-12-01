# Module: spot-management

**Code:** `code/backend/src/spot-management/` · **Since:** ML-0027

## Responsibility

A restaurant's areas and tables put together
([SPEC-0003](../../../specs/SPEC-0003-qr-codes-for-tables.md), FR1–FR12): their staff
routes, the menu each table opens — its own, or its area's — and moving tables between
areas. A **management** module
([ADR-0027](../../adr/ADR-0027-management-and-plain-modules.md)).

## Tables

None of its own: `areas` are `area`'s, `spots` are `spot`'s, `menus` are `menu`'s.

## What it provides

- `StaffSpotController` (`staff/spots`) and `StaffAreaController` (`staff/areas`) — the
  routes of [api-contracts](../../api-contracts.md), all under `manageSpotsPolicy`.
- `SpotManagementService` — the list; tables made by a quantity, their menu, a move, a
  delete; areas made, renamed, their menu, their tables moved, an empty one deleted.

## Depends on

- `spot` — `SpotRepository`, `newSpotCode()`.
- `area` — `AreaRepository`, `AreaHasSpotsError`.
- `menu` — `MenuRepository`: whether a menu is live here, and menus by id with their
  texts, deleted ones included.
- `restaurant` — `RestaurantService`: the restaurant's language, for a menu's name.
- `guest` — `GuestRepository`: a deleted table is cleared from guests' current table.
- `database` — `TransactionService`, `ScopeContextService`.
- `common` — `findRestaurantInScope`, `textsToShow`.

## Rules

- A management module: it imports plain modules only, and only `src/app/` imports it
  (ADR-0027).
- Every change is one unit of work; an area, a table or a menu that is unknown, deleted
  or another restaurant's is 404.
- Deleting an area with tables is two calls: `move-spots`, then `DELETE` (ML-0027
  planning). "Take the area's menu" and "remove it" both clear the table's own menu.
- No edit is recorded in the staff action history yet: ML-0032 adds it
  ([ADR-0034](../../adr/ADR-0034-staff-action-history.md)).
