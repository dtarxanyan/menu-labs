# Plan: ML-0013 The pages module and its links

## Acceptance criteria

- [ ] AC1 — GIVEN `X-Request-Host: menulabs.localhost`, WHEN the links are read, THEN they hold the partner's home, sign-up and sign-in addresses, and no `restaurant` block
- [ ] AC2 — GIVEN `X-Request-Host: demo.menulabs.localhost`, WHEN the links are read, THEN they also hold the restaurant's home, admin and sign-in addresses, the last being MenuLabs' SSO endpoint carrying `demo.menulabs.localhost`
- [ ] AC3 — GIVEN the API, WHEN `GET /api/auth/sign-in-address` is called, THEN it is not found; AND the admin, not signed in, still goes through the SSO endpoint and back (SPEC-0001 AC13)
- [ ] AC4 — GIVEN a sign-up, sign-in or SSO request that carries an address of its own, WHEN the answer is built, THEN every address in it is built by `pages` from its settings and resolved addresses, and the given address is ignored (SPEC-0001 AC16)
- [ ] AC5 — GIVEN the local settings, WHEN sign-up, sign-in and the SSO endpoint send a person on, THEN the addresses are the same as before this story (SPEC-0001 AC1, AC5, AC17)
- [ ] AC6 — GIVEN a missing base-address setting, or one without its placeholder, WHEN the API starts, THEN it stops naming it

## Design (LLD)

- **Components / classes** (new module `src/pages/`, no table, no repository):
  - `PageAddresses` — `src/pages/page-addresses.ts`. Knows every page that has an
    address: its site and its path, in one constant table, and builds the address from
    the site's base setting. Replaces `RedirectAddresses` (`src/auth/redirect-addresses.ts`,
    deleted). The query parameter names `code` and `restaurant` move with it.
  - `PagesService` — `src/pages/pages.service.ts`. Builds the links for the request's
    scope; gets the partner's address from `DomainService.findPartnerAddress`.
  - `PagesController` — `src/pages/pages.controller.ts`, `GET /api/pages/links`.
  - `PageLinksResponse` — `src/pages/dto/page-links.response.ts`,
    `SuccessResponse<PageLinksData>`.
  - `PagesModule` — imports `DomainModule`, `DatabaseModule`; exports `PageAddresses`.
    `AuthModule` imports it.
- **Pages and their sites** (paths in code, ADR-0026):

  | Page | Site | Path |
  |---|---|---|
  | `partnerHome` | partner site | `/` |
  | `signUp` | partner site | `/signup` |
  | `signIn` | partner site | `/login` |
  | `partnerSso` | API | `/auth/sso` |
  | `restaurantHome` | restaurant site | `/` |
  | `restaurantAdmin` | restaurant admin | (the base itself) |

  The menu page and dynamic pages are added by the stories that need them (ML-0018),
  so nothing here is unused.
- **Settings** (`src/config/configuration.ts`, checked at startup, read only by
  `PageAddresses`):
  - `PARTNER_SITE_ADDRESS_TEMPLATE` — must contain `{partnerAddress}`;
  - `RESTAURANT_SITE_ADDRESS_TEMPLATE` and `RESTAURANT_ADMIN_ADDRESS_TEMPLATE` — must
    contain `{restaurantAddress}`;
  - `API_ADDRESS_TEMPLATE` — must contain `{address}`, a new placeholder: the API is
    reached on any address.
  - `PARTNER_SIGN_IN_ADDRESS_TEMPLATE` and `PARTNER_SSO_ADDRESS_TEMPLATE` are removed.
  - `code/backend/.env.example` gets the new values: `http://{partnerAddress}:4200`,
    `http://{restaurantAddress}:4300`, `http://{address}:3000/api`; the admin's is
    unchanged. **The developer updates their own `.env` the same way.**
- **Key signatures:**
  - `PageAddresses.restaurantAdmin(restaurantAddress, code): string`,
    `.partnerSignIn(partnerAddress, restaurantAddress?): string`,
    `.partnerSso(partnerAddress, restaurantAddress): string`,
    `.partnerHome(partnerAddress)`, `.signUp(partnerAddress)`,
    `.restaurantHome(restaurantAddress)` — each from the table above.
  - `PagesService.findLinks(requestHost): Promise<PageLinksData>`.
  - Shared (`@menu-labs/shared/api`): `PageLinksData` =
    `{ partner: { homeUrl, signUpUrl, signInUrl }, restaurant?: { homeUrl, adminUrl, signInUrl } }`
    in `src/api/pages/pages-types.ts`; `api.pages.getLinks()` in
    `src/api/pages/pages-api.ts`. `SignInAddressData` and `api.auth.getSignInAddress`
    are removed.
- **Flow — `GET /api/pages/links`:**
  1. The request-context middleware resolves the scope from `X-Request-Host` (or the
     host, for a `GET` with no header), as for every route.
  2. It is on the public list for both kinds of address
     (`src/auth/public-endpoints.ts`).
  3. `PagesService` takes the partner's address from `domains`, builds the partner's
     three links; with a restaurant in scope, its address is the request's own, already
     resolved and normalised, and it adds the restaurant's three.
- **Data:** no migration.

### Decision for the developer
ADR-0026 left open how a mismatch between a path in `pages` and an app's route is caught.
The paths are in the backend, the routes in the frontends, and `code/shared` may hold no
constants — so there is no simple automated check. **Proposed: none for now.** The
integration tests pin every path the API answers with, and the manual pass of each story
opens the links; an end-to-end check comes with E2E tests. Recorded in `nest-dev.md`
(Redirects).

## Steps

### Step 1 — The `pages` module builds every address
- Scope: backend
- What: `PagesModule` with `PageAddresses`; the four base-address settings in
  `configuration.ts` and `.env.example`, the two old ones removed; `AuthService` uses
  `PageAddresses`; `RedirectAddresses` and its test deleted.
- Verify: unit tests — every page's address from its base and path, the `code` and
  `restaurant` parameters, a template without its placeholder refused at startup; the
  integration suites for sign-up, sign-in and SSO pass unchanged — they assert the same
  addresses as before. The developer updates `code/backend/.env` and the API starts.
- AC: AC4, AC5, AC6

### Step 2 — `GET /api/pages/links`, and `sign-in-address` removed
- Scope: backend, shared (types)
- What: `PageLinksData` in `@menu-labs/shared/api`; `PagesService`, `PagesController`,
  `PageLinksResponse`; the public-list entry; `GET /api/auth/sign-in-address`, its
  service method, DTO, public entry and `SignInAddressData` removed.
- Verify: integration tests — the links on `menulabs.localhost` (no `restaurant` block)
  and on `demo.menulabs.localhost` (all six, `restaurant.signInUrl` the SSO endpoint
  carrying the restaurant); `GET /api/auth/sign-in-address` answers 404; the
  closed-by-default test sees the new public route.
- AC: AC1, AC2, AC3

### Step 3 — The SDK and the admin use the links
- Scope: shared (SDK), frontend (admin)
- What: `api.pages.getLinks()`; `api.auth.getSignInAddress` removed; the admin's
  `useAdminSession` takes `restaurant.signInUrl` from the links.
- Verify: SDK unit test — `getLinks` calls `GET /pages/links` and returns the data;
  admin unit tests — not signed in, it goes to `restaurant.signInUrl`; the manual pass —
  open `demo.menulabs.localhost:4400/admin` with no cookies, land on MenuLabs' sign-in
  page, sign in, come back.
- AC: AC3

### Step 4 — Docs
- Scope: docs
- What: `docs/architecture/modules/pages/README.md` and its row in the modules index;
  the `auth` module's description (no `RedirectAddresses`, no `sign-in-address`, depends
  on `pages`); `api-contracts.md` (links built, `sign-in-address` gone);
  `.claude/local-development.md` (the four settings); `nest-dev.md` Redirects (built;
  the mismatch decision); `infrastructure.md` (the AWS values of the four settings);
  ADR-0021's list of SDK functions noted.
- Verify: links resolve; nothing still names the removed settings or endpoint outside
  ADRs' history.
- AC: —
