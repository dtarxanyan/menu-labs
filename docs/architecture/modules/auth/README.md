# Module: auth

**Code:** `code/backend/src/auth/` · **Since:** ML-0005

## Responsibility

Sign-up and sign-in, the SSO session on the partner's domain, a restaurant's tokens, and
the rule that every endpoint is closed unless it is public
([ADR-0017](../../adr/ADR-0017-single-sign-on-identity.md),
[ADR-0019](../../adr/ADR-0019-partner-sso-sign-in.md)). A **management** module
([ADR-0027](../../adr/ADR-0027-management-and-plain-modules.md)): it puts together the
scope of an address (`pages` and `restaurant`) and a person's permissions at a
restaurant (`restaurant` and `rbac`), and runs the gate on every closed route.

## Tables

| Table             | Class          | Notes                                                                                                                                |
| ----------------- | -------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `identities`      | platform-level | Who someone is on the platform, one per audience, never moved to another (ML-0026): a `staff` identity has an email, unique and stored in lower case, and a password as an scrypt hash with its parameters; a `public` one — a guest — has neither. Sign-in by email finds only staff |
| `sign_ins`        | platform-level | An SSO session: one sliding end, moved on every use; revoked to sign out                                                             |
| `tokens`          | platform-level | Hashes of the `sso`, `access` and `refresh` tokens of a session; only an access token has its own expiry                             |
| `one_time_codes`  | platform-level | A code's hash, for one identity at one restaurant, issued from one session, used once within its lifetime                            |
| `failed_sign_ins` | platform-level | Failures per email in lower case, and until when it is blocked                                                                       |

## What it provides

- Endpoints (`AuthController`, [SPEC-0001](../../../specs/SPEC-0001-restaurant-sign-up-and-staff-sign-in.md) §9):
  `POST sign-up`, `POST sign-in`, `GET sso` — public on a partner domain;
  `POST exchange` — public on a restaurant's address;
  `GET session`, `POST sign-out` — closed;
  `GET /api/rbac/allowed-actions` (closed, `RbacController`, here since ML-0023) — the
  actions the person may perform at the restaurant of the address:
  `{ data: { actions: string[] } }` (ADR-0022; type `AllowedActionsData`). A frontend
  treats a 401 or a 403 as none.
- Guest endpoints (`PublicSpotController`, public on a restaurant's address, ML-0028):
  `GET /api/public/spots/scan` — a table's QR code, a 302; `GET /api/public/spots/current`
  — the guest's current table here, by its number
  ([ADR-0033](../../adr/ADR-0033-guests-identity-kinds-and-role-groups.md)).
- Services: `AuthService` — sign-up, sign-in, the SSO endpoint, and
  `findPersonHere(identityId)` / `findAllowedActions(identityId)` — the restaurant's
  company from `restaurant`, the permissions from `rbac`, the actions from the gate;
  `SessionService` — the SSO session and a restaurant's tokens: exchange, refresh,
  sign-out everywhere; `AddressScopeService` (exported) — `resolveRequestAddress(requestHost)`:
  the partner from `pages`, the restaurant by its slug from `restaurant`, and the kind of
  address — a partner domain, a restaurant's address, or one naming no restaurant (the
  partner's scope alone); the request-context middleware calls it on every request and
  keeps the kind for the guard. `resolveScope(requestHost)` — the same scope, nothing for
  an address naming no restaurant (the SSO). `ScanService` — the scan: the guest by the
  hash of `guestSecret`, or a new guest with a `public` identity; the current table; the
  page to open; and the current table read back (ML-0028).
- `SignedInGuard` — registered for the whole application (`APP_GUARD`): at a restaurant's
  address a valid access token of a live session — or, without one, a refresh from the
  refresh token on the same request (a token replaced within 30 seconds gets an access
  token only; later it revokes the session) — else 401 with the cookies cleared; then
  the route's policy, run by `PermissionGate` on the person's permissions here
  — a no, or no policy for the route, is 403 and the handler does not run (ADR-0022). On
  a partner domain every closed route is 401.
- `@SignedInStaff()` — who the guard let in, for a closed endpoint's handler.
- `PermissionGate` — `allows(actionName, person)`: runs the action's policy, no policy →
  no; `allowedActions(person)`: every action whose policy says yes (ADR-0022). It reads
  the route policies from the application's registry.
- `publicEndpoint({ controller, method, publicOn })` and the token
  `publicEndpointsToken`; the list itself is the application's, `src/app/public-endpoints.ts`.

## Depends on

- `database` — `ScopeContextService`; `TransactionService`, so a sign-up, a sign-in and
  an exchange are all or nothing.
- `company` — `CompanyService`, to create the company at sign-up.
- `restaurant` — `RestaurantService`: the restaurant and its slug at sign-up; a company's
  restaurants, a restaurant's name and company; the restaurant by its slug.
- `pages` — `PagesService`: the partner and slug an address names; `PageAddresses`:
  every address it answers with or sends a person to
  ([ADR-0026](../../adr/ADR-0026-pages-module.md)).
- `menu` — `MenuService`: the new restaurant's "Main menu" at sign-up (SPEC-0002, FR2);
  `MenuRepository`: whether a table's menu is live and published, for the scan.
- `guest` — `GuestRepository`: the guest by its hash, made, its current table (ML-0028).
- `spot` — `SpotRepository`: the table by its code, and by id in this restaurant.
- `area` — `AreaRepository`: a table's area, for its menu.
- `rbac` — `RbacService`: the company's Owner at sign-up, the company a person signs in
  to, and a person's permissions in a company; the policies and `routePolicy()`.
- The application's registries (`RegistriesModule`, global): the public endpoints and
  the route policies.
- `@menu-labs/shared/api` — types only (`import type`): the request bodies its DTOs
  implement, the `data` of its answers and the error codes, shared with the frontends'
  SDK ([ADR-0021](../../adr/ADR-0021-frontend-api-sdk.md)).

## Rules

- A management module: it imports plain modules and `database`, never another
  management module (ADR-0027).

- A route not on the public list for the request's kind of address needs a sign-in — on
  an address naming no restaurant it is 404
  ([`nest-dev.md`](../../../../.claude/agents/nest-dev.md), Permission / Role System);
  every route is checked by the closed-by-default test (Testing).
- Every address a person is sent to comes from `pages` — never from the request
  (`nest-dev.md`, Redirects).
- Sign-in cookies are set only through `SessionCookies`: `HttpOnly`, `SameSite=Lax`,
  `Path=/api`, never a `Domain`. The guest's, only through `GuestCookie`: the same, and
  `Domain` the partner's (`nest-dev.md`, Controllers).
- An unknown email is checked against a throwaway hash, so it answers as slowly as a
  wrong password; the password is hashed before a transaction opens.
