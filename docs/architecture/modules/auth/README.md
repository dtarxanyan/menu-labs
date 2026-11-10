# Module: auth

**Code:** `code/backend/src/auth/` · **Since:** ML-0005

## Responsibility
Sign-in for every kind of account, and the rule that every endpoint is closed unless it
is public ([ADR-0017](../../adr/ADR-0017-single-sign-on-identity.md)). It decides *who is
calling*; what the caller may do comes from their account in the request's scope. Today
it signs a restaurant up (ML-0006) and closes every other route; signing in and tokens
come with ML-0007 and ML-0008.

## Tables
| Table | Class | Notes |
|-------|-------|-------|
| `identities` | platform-level | A person's sign-in for the whole platform. Email unique and stored in lower case; the password as an scrypt hash with its parameters |
| `one_time_codes` | platform-level | Only the code's hash, for one identity at one restaurant, with an expiry and when it was used |

Tokens and failed sign-ins come with ML-0007 ([data model](../../data-model.md), Sign-in).

## What it provides
- `POST /api/auth/sign-up` (`AuthController`) — public on a partner domain only
  ([SPEC-0001](../../../specs/SPEC-0001-restaurant-sign-up-and-staff-sign-in.md), §9).
- `SignedInGuard` — registered for the whole application (`APP_GUARD`); not injected by
  other modules.
- The list of public endpoints (token `publicEndpointsToken`), each entry built with
  `publicEndpoint({ controller, method, publicOn })`.

## Depends on
- `database` — `ScopeContextService`, to tell a partner domain from a restaurant
  address; `TransactionService`, so a sign-up is all or nothing.
- `company` — `CompanyService`, to create the company the restaurant belongs to.
- `restaurant` — `RestaurantService`, to create the restaurant and its slug.
- `rbac` — `RbacService`, to make the person the company's Owner (ML-0011).

## Rules
- A route not on the public list for the request's kind of address answers 401
  ([`nest-dev.md`](../../../../.claude/agents/nest-dev.md), Permission / Role System).
- An entry names the controller method, never a path.
- Every route is checked by the closed-by-default test; a new route needs no change to
  it ([`nest-dev.md`](../../../../.claude/agents/nest-dev.md), Testing).
- The address a person is sent to is built only from the
  `RESTAURANT_ADMIN_ADDRESS_TEMPLATE` setting, never from the request (ADR-0017).
- The password is hashed before the transaction opens, so it stays short.
