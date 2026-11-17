# Module: component-variant

**Code:** `code/backend/src/component-variant/` · **Since:** ML-0016

## Responsibility

Which variant of each kind of component a restaurant's pages are drawn with
([SPEC-0002](../../../specs/SPEC-0002-menu-display-and-editing.md), FR29;
[ADR-0023](../../adr/ADR-0023-menu-editing-on-the-guest-page.md)). A **plain** module
([ADR-0027](../../adr/ADR-0027-management-and-plain-modules.md)): the pages that carry the
variants are `menu-management`'s.

## Tables

| Table                | Class            | Notes                                                                                                                          |
| -------------------- | ---------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `component_variants` | restaurant-owned | Only a restaurant's own choices, one per kind at most (`kind`, `variant`, both enums). The API's role may only read it for now |

## What it provides

- `ComponentVariantService` (exported) — `findChosenVariants()`: a variant for every kind,
  the restaurant's own choice where it made one, `defaultComponentVariants` elsewhere.
- `ComponentVariantRepository` (token `componentVariantRepositoryToken`, not exported) —
  the restaurant's own choices.

## Depends on

- `database` — `PrismaService`.

## Rules

- A plain module: it imports only `database` (ADR-0027).
- The defaults are a constant in code, `defaultComponentVariants`; nothing is written at
  sign-up and nothing was filled in for existing restaurants (ML-0016 planning). A new
  kind is a new enum value and a new default, with no row for every restaurant.
- The kinds are `menuList`, `header`, `dishList`, `dish`, `image`; each has one variant
  yet, `standard`. Nothing chooses one yet, so the API's role has no write grant.
