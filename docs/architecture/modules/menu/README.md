# Module: menu

**Code:** `code/backend/src/menu/` · **Since:** ML-0015

## Responsibility

A restaurant's menus: their texts in each language, their slug, publishing and order
([SPEC-0002](../../../specs/SPEC-0002-menu-display-and-editing.md)). What is inside a
menu — categories and dishes — is not here yet. Who changed what is kept by
`menu-history`.

## Tables

| Table               | Class            | Notes                                                                                                   |
| ------------------- | ---------------- | ------------------------------------------------------------------------------------------------------- |
| `menus`             | restaurant-owned | Soft-deleted; the API's role may read, insert and update, never delete. A slug stays taken when deleted |
| `menu_translations` | restaurant-owned | One row per filled language; read through the menu, written by its own repository                       |

## What it provides

Endpoints (types in `@menu-labs/shared/api`, `menus-types.ts`); texts come back in the
`Accept-Language` language, else the restaurant's:

- `GET /api/menus` — the guest's home page, open on a restaurant's address; 404 when the
  restaurant is not published.
- `GET /api/menus/staff` — every menu not deleted; `readFullMenuPolicy`.
- `GET /api/menus/deleted` — the last deleted first; `editMenuPolicy`.
- `POST /api/menus`; `GET /api/menus/:id/texts`; `PUT` and `DELETE
/api/menus/:id/texts/:language`; `PUT /api/menus/:id/sort-order`;
  `POST /api/menus/:id/publish` and `…/unpublish`; `DELETE /api/menus/:id`;
  `POST /api/menus/:id/restore` — `editMenuPolicy`.

Services:

- `MenuService` — `createMainMenu()`: "Main menu" at `main` for the restaurant in scope,
  called by sign-up (SPEC-0002, FR2).

## Depends on

- `database` — `PrismaService`, `ScopeContextService`, `TransactionService`: every edit
  is one unit of work.
- `restaurant` — `RestaurantService`: the restaurant's language.
- `menu-history` — `MenuHistoryService`: every edit's history, in the same unit of work.

## Rules

- A menu's slug is made from its name once and never changes, deleted menus counted
  (SPEC-0002, FR4, FR24); its name passes `@NameCharacters()` first. Two menus created
  at the same moment with one slug: the second gets 409 `menuAddressTaken`, not retried.
- The restaurant's language always has texts: removing them is refused (SPEC-0002, FR8).
- Order is a `sort_order` from 1 among the menus not deleted: a move shifts the ones
  between, a delete closes the gap and the menu keeps its old sort order, a restore opens
  it there again — or last, when fewer are left (nest-dev.md, Order among siblings).
- Another restaurant's menu, a deleted one and an unknown one are all 404
  ([`nest-dev.md`](../../../../.claude/agents/nest-dev.md), Error Handling).
- Every edit records its changed rows with `@CurrentAction()` and the signed-in person
  (nest-dev.md, An edit's history); "Main menu" at sign-up has no history.
