# Module: category

**Code:** `code/backend/src/category/` · **Since:** ML-0016

## Responsibility

A restaurant's categories and their texts in each language
([SPEC-0002](../../../specs/SPEC-0002-menu-display-and-editing.md), FR5, FR8, FR11): the
tables and their repositories. A **plain** module
([ADR-0027](../../adr/ADR-0027-management-and-plain-modules.md)): a category's places in
menus, its endpoints, every edit and its history are `menu-management`'s.

## Tables

| Table                   | Class            | Notes                                                                                                                      |
| ----------------------- | ---------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `categories`            | restaurant-owned | Soft-deleted; the API's role may read, insert and update, never delete. A time window is both ends or neither, never equal |
| `category_translations` | restaurant-owned | One row per filled language; read through the category, written by its own repository                                      |

## What it provides

- `CategoryRepository` (token `categoryRepositoryToken`, exported) — a category with its
  texts, the categories oldest first, the deleted ones; create, show and hide, set and
  clear the time window, delete softly and bring back.
- `CategoryTranslationRepository` (token `categoryTranslationRepositoryToken`, exported)
  — a category's texts in one language: save over, remove.

## Depends on

- `database` — `PrismaService`.

## Rules

- A plain module: it imports only `database` (ADR-0027).
- A window is two `time` columns in the restaurant's time zone; 22:00 to 02:00 runs
  across midnight (SPEC-0002, FR11). The API speaks `"HH:MM"`; `src/common/time-of-day.ts`
  turns one into the other.
- Deleting a category leaves its places in menus as they are, so bringing it back finds
  them (ML-0016 planning).
