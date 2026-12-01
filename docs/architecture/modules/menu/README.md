# Module: menu

**Code:** `code/backend/src/menu/` · **Since:** ML-0015

## Responsibility

A restaurant's menus and their texts in each language
([SPEC-0002](../../../specs/SPEC-0002-menu-display-and-editing.md)): the tables, their
repositories, and the menu every new restaurant gets. A **plain** module
([ADR-0027](../../adr/ADR-0027-management-and-plain-modules.md)): the endpoints, every
edit and its history are `menu-management`'s.

## Tables

| Table               | Class            | Notes                                                                                                   |
| ------------------- | ---------------- | ------------------------------------------------------------------------------------------------------- |
| `menus`             | restaurant-owned | Soft-deleted; the API's role may read, insert and update, never delete. A slug stays taken when deleted |
| `menu_translations` | restaurant-owned | One row per filled language; read through the menu, written by its own repository                       |

## What it provides

- `MenuRepository` (token `menuRepositoryToken`, exported) — a menu with its texts, the
  menus in order, one by its slug (ML-0016), the deleted ones, menus by id with deleted
  ones included (ML-0027), the slugs taken; create, move, publish, delete softly
  and bring back. Creating a menu with a slug the restaurant has throws
  `MenuAddressTakenError` (409 `menuAddressTaken`).
- `MenuTranslationRepository` (token `menuTranslationRepositoryToken`, exported) — a
  menu's texts in one language: create, save over, remove.
- `MenuService` — `createMainMenu()`: "Main menu" at `main` for the restaurant in scope,
  called by sign-up (SPEC-0002, FR2).

## Depends on

- `database` — `PrismaService`.

## Rules

- A plain module: it imports only `database` (ADR-0027).

- A menu's slug is made from its name once and never changes, deleted menus counted
  (SPEC-0002, FR4, FR24); its name passes `@NameCharacters()` first. Two menus created
  at the same moment with one slug: the second gets 409 `menuAddressTaken`, not retried.
- Order is a `sort_order` from 1 among the menus not deleted: a move shifts the ones
  between, a delete closes the gap and the menu keeps its old sort order, a restore opens
  it there again — or last, when fewer are left ([`nest-dev.md`](../../../../.claude/agents/nest-dev.md), Order among siblings).
- "Main menu" at sign-up has no history: no person's edit made it.
