# Module: dish

**Code:** `code/backend/src/dish/` · **Since:** ML-0016

## Responsibility

A restaurant's dishes and their texts in each language
([SPEC-0002](../../../specs/SPEC-0002-menu-display-and-editing.md), FR6, FR7, FR8): the
tables and their repositories. A **plain** module
([ADR-0027](../../adr/ADR-0027-management-and-plain-modules.md)): a dish's places in
categories, its endpoints, every edit and its history are `menu-management`'s.

## Tables

| Table               | Class            | Notes                                                                                                                    |
| ------------------- | ---------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `dishes`            | restaurant-owned | Soft-deleted; the API's role may read, insert and update, never delete. The price is a whole number from 0 to 10 000 000 |
| `dish_translations` | restaurant-owned | One row per filled language; read through the dish, written by its own repository                                        |

## What it provides

- `DishRepository` (token `dishRepositoryToken`, exported) — a dish with its texts, the
  dishes oldest first, the deleted ones; create, set the price, show and hide, delete
  softly and bring back.
- `DishTranslationRepository` (token `dishTranslationRepositoryToken`, exported) — a
  dish's texts in one language: save over, remove.

## Depends on

- `database` — `PrismaService`.

## Rules

- A plain module: it imports only `database` (ADR-0027).
- The price is in the restaurant's currency (SPEC-0002, FR7); a `CHECK` keeps it from 0
  to 10 000 000.
- Deleting a dish leaves its places in categories as they are, so bringing it back finds
  them (ML-0016 planning).
