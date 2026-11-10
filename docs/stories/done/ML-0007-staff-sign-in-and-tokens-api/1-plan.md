# Plan: ML-0007 Staff sign-in and tokens in the API

## Acceptance criteria
- [x] AC1 — GIVEN a successful sign-up, WHEN the answer comes, THEN an SSO session exists for the new identity and the `ssoToken` cookie is set — HttpOnly, SameSite=Lax, on the partner's host only, path `/api` (spec AC1, FR21)
- [x] AC2 — GIVEN an Owner's identity, WHEN they sign in on the MenuLabs domain with the right email and password, THEN an SSO session starts, `ssoToken` is set, and the answer is 200 with their restaurant's admin address carrying a one-time code; AND WHEN they also give the address of a restaurant of their company, THEN the answer is that restaurant's (spec AC5)
- [x] AC3 — GIVEN an unknown email, a wrong password, or an identity with no company-level role assignment under this partner, WHEN sign-in is tried, THEN each gets 401 with the same message (spec AC6)
- [x] AC4 — GIVEN 5 failed sign-ins for one email, WHEN a 6th is tried within 15 minutes, even with the right password, THEN it gets 429; AND after a successful sign-in the count starts again (spec AC7)
- [x] AC5 — GIVEN the SSO endpoint, WHEN it is called with no valid SSO session, THEN it redirects to the partner's sign-in page carrying the checked restaurant address; AND with a valid session and a restaurant of the person's company, to that restaurant's admin with a one-time code; AND with a valid session and no restaurant, or one outside their company, to their company's restaurant (spec AC17)
- [x] AC6 — GIVEN a company with two restaurants and a valid SSO session of its Owner, WHEN the SSO endpoint or sign-in is reached with no restaurant given, THEN the person goes to the older restaurant (spec AC18)
- [x] AC7 — GIVEN an SSO session last used 29 days ago, WHEN the SSO endpoint is visited, THEN it is valid and now ends 30 days from this visit; AND GIVEN one last used more than 30 days ago, THEN it is treated as no session (spec AC19)
- [x] AC8 — GIVEN a valid code for a restaurant, WHEN it is exchanged on that restaurant's address, THEN the access and refresh cookies are set, HttpOnly, SameSite=Lax, on that domain only, belonging to the code's SSO session; AND the same code exchanged again, after 60 seconds, or on another restaurant's address gets 401 (spec AC8)
- [x] AC9 — GIVEN two companies under one partner and the Owner of the first signed in, WHEN they call `GET /api/auth/session` at a restaurant of their company, THEN they get their email and the restaurant's name; AND at a restaurant of the second company, with the same tokens, they get 403 (spec AC10)
- [x] AC10 — GIVEN a sign-up, sign-in or SSO request that carries an address of its own, or a restaurant address of another partner or one that resolves to nothing, WHEN the answer is built, THEN every address in it is built from the templates and the addresses the API resolved, and the given address is ignored (spec AC16)
- [x] AC11 — GIVEN the route-walking test from ML-0005, WHEN it runs, THEN sign-in and SSO pass as public on a partner domain only, exchange on a restaurant's address only, and session is closed everywhere (spec AC9)

## Decisions taken in planning (2026-11-07, re-checked 2026-11-10)

The draft of 2026-11-07 was taken before ADR-0018 and ADR-0019; each decision was
re-checked with the developer on 2026-11-10.

1. **Kept from the draft:**
   - **Failed sign-ins** — a table `failed_sign_ins` (`email` unique, lower case;
     `failure_count`; `blocked_until`). The block is checked first and answers 429
     without checking the password. An unknown email, a wrong password and **no
     company-level role assignment under this partner** count; form errors (400) do not.
     The limit sets the block and resets the count; a success deletes the row; no time
     window; the count goes up atomically.
   - **The same response time** — an unknown email still runs scrypt against a fixed
     throwaway hash, with a comment saying why; passwords are checked with the stored
     parameters and `timingSafeEqual`.
   - **Error codes** — `WrongEmailOrPasswordError` 401 `wrongEmailOrPassword`;
     `TooManyAttemptsError` 429 `tooManyAttempts`; `InvalidCodeError` 401 `invalidCode`;
     `UnauthorizedError` 401 `unauthorized`; `ForbiddenError` (new, in `common`) 403
     `forbidden`.
   - **Cookies are read with `cookie-parser`**, applied in `AppModule`.
   - **The signed-in person reaches the handler through the request** (`nest-dev.md`,
     Multi-Tenancy Scoping).
2. **`sign_ins`** — the SSO session: `identity_id`, `expires_at` (sliding, the only long
   lifetime), `revoked_at`. **`tokens`**: `sign_in_id`, `kind` — enum `tokens_kind`:
   `sso`, `access`, `refresh` — `token_hash` (SHA-256, unique), `expires_at` (access
   only), `replaced_at` (refresh only). A token is 32 random bytes in base64url. The
   API's role may read and insert both, and update `sign_ins` and `tokens`.
3. **Cookie lifetimes:** `ssoToken` and `refreshToken` 400 days — the browsers' limit, a
   named constant — and the database decides whether the session lives;
   `accessToken` as long as its token. Closes SPEC-0001 §14.
4. **Settings**, all required: `ACCESS_TOKEN_LIFETIME_SECONDS` (900),
   `SESSION_LIFETIME_SECONDS` (2592000), `SIGN_IN_FAILURE_LIMIT` (5),
   `SIGN_IN_BLOCK_SECONDS` (900), `SECURE_COOKIES` (`false` locally), and the templates
   `PARTNER_SIGN_IN_ADDRESS_TEMPLATE` (`http://{partnerAddress}:4200/login`) and
   `PARTNER_SSO_ADDRESS_TEMPLATE` (`http://{partnerAddress}:3000/api/auth/sso`) — the
   second added now, used from ML-0008. Nothing hard-coded: the developer's new rule in
   `nest-dev.md`, Constants and Settings.
5. **One-time codes carry their SSO session** (`sign_in_id`, required); the migration
   deletes the old codes, all long expired. **Exchange** consumes a code with one
   `updateManyAndReturn` — hash, unused, unexpired, the restaurant in scope, the session
   alive; any failure 401 `invalidCode`, another restaurant's code not consumed. On
   success the access and refresh tokens go into the code's session — no new `sign_ins`
   row — the cookies are set, 204. The API gets `UPDATE` on `one_time_codes`. Codes are
   independent of each other.
6. **The guard at a restaurant's address:** public → pass; the `accessToken` cookie's
   token, of kind `access`, unexpired, its session neither revoked nor expired → the
   identity, else 401; then `RbacService.hasAccessHere(identityId)` — a role assignment
   in the company of the restaurant in scope, at company level or for this restaurant —
   else 403 `forbidden`. It stores `SignedInStaff { identityId, signInId }`; the handler
   reads it with `@SignedInStaff()`. **No roles leave `rbac`:** checks will be by
   permission, and `SignedInStaff` gets `permissions` with `role_permissions`.
   `GET /api/auth/session` answers `{ data: { email, restaurant: { name } } }`.
7. **Which restaurant:** `rbac` gives the company of the person's company-level
   assignment under this partner (`findCompanyOfCompanyLevelAssignment`); `restaurant`
   gives that company's restaurants, oldest first (`listRestaurantsOfCompany`); `auth`
   chooses. A restaurant given in the request counts only if its address resolves
   (`DomainService.resolveScope`) to a restaurant of this partner and of that company;
   otherwise it is treated as none. None given → the only restaurant, or the oldest. The
   address used is the checked, normalized host, never the string from the request. No
   company-level assignment → 401 `wrongEmailOrPassword` at sign-in, and no session at
   the SSO endpoint.
8. **A closed route on a partner domain stays 401**: no access token ever reaches a
   partner domain.
9. **Cookies and redirects in a controller:** `@RequestCookie(name)` and
   `@ResponseCookies()` (`set` / `clear`) in `src/common/`; the cookie names and their
   attributes are constants in one file of `auth`; `GET /sso` uses Nest's `@Redirect()`
   with 302 written out and returns `{ url }`. Recorded in `nest-dev.md` in Step 3.

## Design (LLD)

- **Components / classes** (new unless marked):
  - `src/config/configuration.ts` (changed) — the seven settings and their checks; a
    `partnerAddressPlaceholder` beside `restaurantAddressPlaceholder`.
  - `src/common/errors/forbidden.error.ts` — `ForbiddenError`.
  - `src/common/request-cookie.decorator.ts` — `@RequestCookie(name)`.
  - `src/common/response-cookies.decorator.ts` — `@ResponseCookies()` →
    `ResponseCookies { set(name, value, options); clear(name, options) }`.
  - `src/app/app.module.ts` (changed) — `cookie-parser` before every route.
  - `src/auth/secret-token.ts` — `createSecretToken()` → `{ secret, secretHash }`,
    `hashSecretToken(secret)`; `one-time-code.ts` uses it (same format as today).
  - `src/auth/password.ts` (changed) — `verifyPassword(password, storedHash)`, and the
    throwaway hash for an unknown email.
  - `src/auth/session-cookies.ts` — the cookie names `ssoToken`, `accessToken`,
    `refreshToken`, the 400-day constant, and the attributes; builds each cookie's
    options from `SECURE_COOKIES`.
  - `src/auth/redirect-addresses.ts` — `RedirectAddresses`: `restaurantAdmin(restaurantAddress, code)`,
    `partnerSignIn(partnerAddress, restaurantAddress?)`, `partnerSso(partnerAddress, restaurantAddress)`;
    the only place a redirect address is built.
  - Repositories in `auth`, interface + token + Prisma class each:
    `SignInRepository` (`sign_ins`), `TokenRepository` (`tokens`),
    `FailedSignInRepository` (`failed_sign_ins`); `IdentityRepository` and
    `OneTimeCodeRepository` (changed).
  - `src/auth/signed-in-staff.decorator.ts` — `SignedInStaff` type and `@SignedInStaff()`.
  - `src/auth/signed-in.guard.ts` (changed) — decision 6.
  - `src/auth/auth.service.ts` (changed) — `signUp` (now with a session), `signIn`, `sso`,
    `exchange`, `findSession`.
  - `src/auth/auth.controller.ts` (changed) — four new handlers; DTOs
    `SignInRequest`, `SignInResponse`, `SsoQuery`, `ExchangeRequest`, `SessionResponse`;
    errors `WrongEmailOrPasswordError`, `TooManyAttemptsError`, `InvalidCodeError`.
  - `src/auth/public-endpoints.ts` (changed) — `signIn` and `sso` on a partner domain,
    `exchange` on a restaurant's address.
  - `src/rbac/rbac.service.ts` (changed) — `hasAccessHere(identityId)`,
    `findCompanyOfCompanyLevelAssignment(identityId)`; `rbac` imports `restaurant`.
  - `src/restaurant/restaurant.service.ts` (changed) —
    `findCompanyIdOfRestaurantInScope()`, `listRestaurantsOfCompany(companyId)`.
- **Key signatures:**
  - `AuthService.signIn(signInRequest, partnerHost): Promise<{ redirectUrl, ssoToken }>`
  - `AuthService.sso(ssoToken | undefined, restaurantAddress | undefined, partnerHost): Promise<{ url, ssoToken? }>`
  - `AuthService.exchange(code): Promise<{ accessToken, refreshToken }>` — restaurant in scope
  - `AuthService.findSession(signedInStaff): Promise<{ email, restaurant: { name } }>`
  - `RbacService.hasAccessHere(identityId): Promise<boolean>` — restaurant in scope
  - `RbacService.findCompanyOfCompanyLevelAssignment(identityId): Promise<string | null>` — partner in scope
  - `RestaurantService.listRestaurantsOfCompany(companyId): Promise<{ id: string; slug: string }[]>` — oldest first
  - Endpoints: `POST /api/auth/sign-in` 200, `GET /api/auth/sso` 302,
    `POST /api/auth/exchange` 204, `GET /api/auth/session` 200; `POST /api/auth/sign-up`
    now also sets `ssoToken`.
- **Flow — sign-in:**
  1. A block for the email → 429.
  2. The identity by email, and the password checked (the throwaway hash when there is
     none) → a failure counts, 401.
  3. The company of its company-level assignment under this partner → none counts, 401.
  4. Success: the failures row deleted; one unit of work creates the SSO session, its
     `sso` token, and a one-time code for the chosen restaurant (decision 7) in that
     session.
  5. `ssoToken` set on the partner's host; `{ redirectUrl }` built by `RedirectAddresses`.
- **Flow — SSO:** the `ssoToken` cookie's session alive → slide it 30 days, set the
  cookie again, choose the restaurant (decision 7), a code in that session →
  `restaurantAdmin`. No live session, or no company-level assignment →
  `partnerSignIn` carrying the checked restaurant address.
- **Flow — exchange:** decision 5; then `accessToken` (900 s) and `refreshToken`
  (400 days) on the restaurant's host.
- **Data** — one migration, `<timestamp>_add_sign_ins_tokens_and_failed_sign_ins`:
  - `sign_ins`, `tokens` (with enum `tokens_kind`), `failed_sign_ins` (`email` with a
    lower-case CHECK) — platform-level, no policy; grants as decisions 1 and 2
    (`failed_sign_ins` also `DELETE`).
  - `one_time_codes`: old rows deleted, `sign_in_id` added required with a foreign key and
    an index; `GRANT UPDATE`.
  - `scoped-models.ts`: `SignIn`, `Token`, `FailedSignIn` are `platform`.

## Steps

### Step 1 — The settings
- Scope: backend
- What: the seven settings of decision 4 in `configuration.ts` with their checks, in
  `code/backend/.env`, in the integration tests' environment, and in
  `.claude/local-development.md`.
- Verify: `tests/unit/config/configuration.spec.ts` — a missing one stops the API; a
  lifetime, limit or block that is not a whole number above 0, `SECURE_COOKIES` other
  than `true`/`false`, and a template without `{partnerAddress}` are refused. The API
  starts locally. Suite green.
- AC: — (configuration, FR18)

### Step 2 — The tables
- Scope: migration + backend
- What: the migration and `schema.prisma` (Data); `scoped-models.ts`; the three new
  repositories and the changes to `IdentityRepository` (`findIdentityByEmail`,
  `findEmailById`) and `OneTimeCodeRepository` (`createOneTimeCode` with `signInId`,
  `consumeOneTimeCode`). Because a code now needs a session, sign-up creates the SSO
  session in this step and puts its code in it; its `sso` token and cookie come in
  Step 5.
- Verify: integration tests for the tables (no policy; grants; `token_hash` unique;
  `failed_sign_ins.email` lower case only; a code needs a session) and for each repository
  (the atomic failure count, the code consumed once and only in its restaurant and live
  session, a replaced token). `prisma migrate diff` empty. Suite green.
- AC: — (data for AC1–AC8)

### Step 3 — Cookies, redirects, secrets and passwords
- Scope: backend
- What: `ForbiddenError`; `@RequestCookie`, `@ResponseCookies`; `cookie-parser` in
  `AppModule`; `session-cookies.ts`; `RedirectAddresses`; `secret-token.ts` (and
  `one-time-code.ts` on it); `verifyPassword` and the throwaway hash. Record in
  `nest-dev.md`: cookies and redirects in a controller (decision 9), and "checks are by
  permission; a role's name is not used outside `rbac`" (decision 6).
- Verify: unit tests — every redirect address comes from its template and the resolved
  address, with the code or the restaurant as a query parameter, and nothing else; the
  cookie options for each cookie, `Secure` following the setting; `verifyPassword` true
  for the right password, false for a wrong one, and for the throwaway hash; the cookie
  decorators through a test-only controller. Suite green.
- AC: AC10 (at unit level)

### Step 4 — Access and companies in `rbac` and `restaurant`
- Scope: backend
- What: `RbacService.hasAccessHere`, `RbacService.findCompanyOfCompanyLevelAssignment`;
  `RestaurantService.findCompanyIdOfRestaurantInScope`, `listRestaurantsOfCompany`; the
  repository methods behind them; `RbacModule` imports `RestaurantModule`.
- Verify: integration tests — access at a restaurant of the person's company, through a
  company-level or that restaurant's assignment; none at another company's restaurant of
  the same partner, nor at a restaurant of the company the person holds only another
  restaurant's assignment for; the company of a company-level assignment, and none for a
  restaurant-level one; a company's restaurants oldest first, and never another
  partner's. Suite green.
- AC: AC9 (the access half), AC3 (no company-level assignment)

### Step 5 — Sign-up starts a session; sign-in
- Scope: backend
- What: sign-up creates the SSO session, its `sso` token and its code in one unit of
  work and sets `ssoToken`; `POST /api/auth/sign-in` with the failures, the block, the
  same response time, and the choice of restaurant; public on a partner domain.
- Verify: HTTP integration tests — sign-up sets `ssoToken` with its attributes and a
  session exists (AC1); sign-in answers 200 with the restaurant's address and a code, and
  with the given restaurant of the company (AC2); the three failures answer the same 401
  (AC3); the block after 5, even with the right password, and the count cleared by a
  success (AC4); two restaurants and none given → the older (AC6, sign-in half); a
  restaurant of another partner, another company or none at all given → ignored, the
  address from the template (AC10). The route walk passes. Suite green.
- AC: AC1, AC2, AC3, AC4, AC6, AC10

### Step 6 — The SSO endpoint
- Scope: backend
- What: `GET /api/auth/sso`, public on a partner domain: reads `ssoToken`, slides the
  session and sets the cookie again, answers 302 by the table in FR22.
- Verify: HTTP integration tests — no or a dead session → the sign-in page carrying the
  checked restaurant (AC5); a live session and a restaurant of the company → its admin
  with a code (AC5); none or a foreign one → the company's restaurant (AC5), the older of
  two (AC6); a session last used 29 days ago is slid to 30 days from now, one past 30
  days is no session (AC7); an address in the query that is not a restaurant of this
  partner is never echoed (AC10). The route walk passes. Suite green.
- AC: AC5, AC6, AC7, AC10

### Step 7 — Exchange, the guard and the session endpoint
- Scope: backend
- What: `POST /api/auth/exchange`, public on a restaurant's address; the guard of
  decision 6 with `SignedInStaff`; `GET /api/auth/session`, closed.
- Verify: HTTP integration tests — a code exchanged at its restaurant sets both cookies
  with their attributes, tied to the code's session; the same code again, after 60
  seconds, at another restaurant, or with its session revoked → 401 (AC8); signed in,
  `session` answers the email and the restaurant's name at a restaurant of the company,
  403 at another company's restaurant of the same partner, 401 with no or an expired
  access token (AC9); the route walk — sign-in and SSO public on a partner domain only,
  exchange on a restaurant's address only, session closed everywhere (AC11). Suite green.
- AC: AC8, AC9, AC11

## Re-plan (2026-11-10, after the docs audit)

The review let a request without `X-Request-Host` be resolved from its own `Host`, so a
browser can reach the SSO endpoint as a page. The docs audit found that this also lets a
form on another site POST to sign-in or exchange — Nest reads form bodies — and sign the
person's browser into someone else's account (login CSRF), which SPEC-0001 §12 rules out
by relying on the header. The developer decided: **the `Host` only for `GET`**.

### Step 8 — The `Host` fallback for `GET` only
- Scope: backend
- What: `RequestContextMiddleware` uses the request's own `Host` only when there is no
  header **and** the method is `GET` — a page the browser goes to; any other method with
  no header resolves nothing, 404, as before the review. The comment says why: a header
  of our own is what a form on another site cannot send, and what makes a cross-site
  script ask first (CORS). Record the rule in ADR-0016 (the review's revision narrowed)
  and `nest-dev.md`, Multi-Tenancy Scoping.
- Verify: `tests/integration/common/request-context.middleware.spec.ts` — `GET` with no
  header resolves from its `Host`; `POST` with no header and a `Host` that resolves gets
  404 and the route never runs; the header still wins. `tests/integration/auth/sign-in.spec.ts`
  — a form-encoded `POST` to sign-in with no header, as a form on another site sends it,
  gets 404 and sets no cookie. The SSO endpoint still answers a browser with no header.
  Suite green.
- AC: AC10 (no address taken from a request it should not be), SPEC-0001 §12
