# Module: pages

**Code:** `code/backend/src/pages/` · **Since:** ML-0013

## Responsibility

Knows every page of the product that has an address — the app serving it and its path —
and builds every address a person is sent to or linked to across apps
([ADR-0026](../../adr/ADR-0026-pages-module.md)). It decides no one's access: who may
open a page is the `auth` and `rbac` modules' answer.

## Tables

None.

## What it provides

- `PageAddresses` (exported) — the address of each page from its app's base setting, its
  path, and an address the API resolved: the partner's home, sign-up and sign-in pages,
  the SSO endpoint, the restaurant's home page and admin. Carries the `code` and
  `restaurant` query parameters.
- `GET /api/pages/links` (`PagesController`), public on a partner domain and a
  restaurant's address: the partner's page links, and the restaurant's when the address
  is one ([SPEC-0001](../../../specs/SPEC-0001-restaurant-sign-up-and-staff-sign-in.md)
  §9).
- Its settings, read by no other module: `PARTNER_SITE_ADDRESS_TEMPLATE`,
  `RESTAURANT_SITE_ADDRESS_TEMPLATE`, `RESTAURANT_ADMIN_ADDRESS_TEMPLATE`,
  `API_ADDRESS_TEMPLATE`.

## Depends on

- `database` — `ScopeContextService`, for the partner and restaurant in scope.
- `domain` — `DomainService`, for the partner's domain.
- `@menu-labs/shared/api` — types only (`import type`): `PageLinksData`
  ([ADR-0021](../../adr/ADR-0021-frontend-api-sdk.md)).

## Rules

- Never an address taken from the request: every one from a setting, a path in code, and
  an address the API resolved and checked
  ([`nest-dev.md`](../../../../.claude/agents/nest-dev.md), Redirects).
- A path changes only with its app's route, in the same commit; no test catches a
  mismatch (ADR-0026; `nest-dev.md`, Redirects).
