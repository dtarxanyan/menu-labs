# Module: restaurant

**Code:** `code/backend/src/restaurant/` · **Since:** ML-0003

## Responsibility

The restaurants inside a partner. It reads them for whoever is in scope, and creates a
new one under the partner in scope with its slug made from its name; who is in scope
comes from the `database` module's scope, never from a parameter.

## Tables

| Table         | Class                               | Notes                                                                                                                                                                                                                                                                                            |
| ------------- | ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `restaurants` | the restaurant table — self-scoping | A partner sees all its restaurants; a restaurant sees only itself. `slug` — the restaurant's part of the address — is unique within its partner. Every restaurant is in a company of its partner, which the database keeps so ([ADR-0018](../../adr/ADR-0018-companies-and-role-assignments.md)) |

## What it provides

- `POST /api/restaurant/publish` and `…/unpublish` (closed, `editMenuPolicy`,
  `RestaurantController`) — the restaurant of the address shown to guests or hidden
  (SPEC-0002, FR16, FR22), kept in the menu's history.
- `RestaurantService` — `createRestaurant(restaurantName, companyId)`: a new restaurant in
  that company, under the partner in scope, returning `{ id, slug }` (ML-0006, ML-0011);
  `findCompanyIdOfRestaurant(restaurantId)`, `findRestaurantName(restaurantId)`,
  `findRestaurantSettings(restaurantId)` — name, language, published (ML-0015) — and
  `listRestaurantsOfCompany(companyId)` — oldest first (ML-0007).
- `RestaurantRepository` (token `restaurantRepositoryToken`):
  - `listRestaurants()` — the restaurants the current scope may see;
  - `findRestaurantIdBySlug(slug)` — the id of the one with that slug among them, or
    `null`;
  - `listTakenSlugs(slugs)` — which of the slugs the partner already uses;
  - `createRestaurant({ name, slug, companyId })` — throws `RestaurantAddressTakenError` (409
    `restaurantAddressTaken`) when the slug is taken.

  All need a scope.

## Depends on

- `database` — `PrismaService`; the scope it reads; `TransactionService`.
- `menu-history` — `MenuHistoryService`: publishing is an edit of the menu, kept in its
  history (ADR-0023).

## Rules

- Repositories do not filter by partner or restaurant themselves; the scoping extension
  and the table's policy do, so the rule cannot be forgotten in one query
  ([ADR-0010](../../adr/ADR-0010-partner-as-tenant.md),
  [`nest-dev.md`](../../../../.claude/agents/nest-dev.md), Multi-Tenancy Scoping).
- A restaurant belongs to its partner permanently (ADR-0010).
- **The slug** ([SPEC-0001](../../../specs/SPEC-0001-restaurant-sign-up-and-staff-sign-in.md),
  FR4) is made by the helpers in `src/common/slug.ts`; the reserved list is the
  module's own, `reserved-slugs.ts`:
  - the name is transliterated by our own tables (`src/common/transliteration.ts`) — Russian by
    ICAO Doc 9303, Armenian by BGN/PCGN without apostrophes; accented Latin letters lose
    their accents;
  - lower case, hyphens between words, at most 63 characters cut at a word boundary;
  - the name is checked first to give a slug (`@NameCharacters()`, SPEC-0001 FR2), so
    an empty result is a bug and throws;
  - a slug taken by the partner, or reserved, gets `-2`, `-3`, …, with the number always
    kept within 63 characters.
    The slug never changes after sign-up.
- **Two sign-ups that pick the same slug at once:** the second gets
  `RestaurantAddressTakenError`; it is not retried (SPEC-0001, §11).
