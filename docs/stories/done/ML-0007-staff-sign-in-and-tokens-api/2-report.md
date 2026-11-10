---
story: ML-0007
spec: SPEC-0001
started: 2026-11-10
last_updated: 2026-11-10
---

# Report: ML-0007 Staff sign-in and tokens in the API

<!-- Who writes what:
     Frontmatter, Workflow phase, the Plan steps rows, and the "Blocked on:" line
       → the `flow` skill, and nobody else
     Plan steps ticks and Step notes → `implement`
     Deviations → whichever skill deviated
     Open issues → whichever skill found the issue -->

## Workflow phase

| Phase | Status |
|-------|--------|
| Implement | ✅ |
| Review | ✅ |
| Test | ✅ |
| Document | ✅ |

_⏳ = current phase · ✅ = complete · — = not started · 🚫 = blocked (see Open issues)_

## Plan steps

| Step | Title | Implemented | Verified |
|------|-------|:-----------:|:-------:|
| 1 | The settings | ✅ | ✅ |
| 2 | The tables | ✅ | ✅ |
| 3 | Cookies, redirects, secrets and passwords | ✅ | ✅ |
| 4 | Access and companies in `rbac` and `restaurant` | ✅ | ✅ |
| 5 | Sign-up starts a session; sign-in | ✅ | ✅ |
| 6 | The SSO endpoint | ✅ | ✅ |
| 7 | Exchange, the guard and the session endpoint | ✅ | ✅ |
| 8 | The `Host` fallback for `GET` only | ✅ | ✅ |

_Implemented = Claude completed code generation for this step._
_Verified = developer reviewed, ran checks, and confirmed the step is done._

## Step notes

### Step 1 — The settings
Notes:
- `configuration.ts`: seven new required settings with their checks — the two partner
  templates need `{partnerAddress}` (new constant `partnerAddressPlaceholder`); the four
  lifetimes and limits a whole number above 0; `SECURE_COOKIES` only `true` or `false`.
  `requiredSettings` is exported, so the tests' environment and the settings test take
  the list from the code instead of copying it (`nest-dev.md`, Constants and Settings).
- `code/backend/.env` and `.claude/local-development.md`: the values and what each is for.
- `tests/support/test-database.ts`: every required setting but `DATABASE_URL` copied from
  `.env` in one loop.
- `tests/unit/config/configuration.spec.ts`: every setting missing or empty stops the API;
  bad numbers, a bad `SECURE_COOKIES` and a template without its placeholder are refused;
  `SECURE_COOKIES=true` is accepted.
- The built API starts with the local `.env`; with `SECURE_COOKIES=yes` it stops with
  "Invalid settings: SECURE_COOKIES must be true or false".
- Unit and integration suites, lint and typecheck green.

### Step 2 — The tables
Notes:
- Migration `20261110200000_add_sign_ins_tokens_and_failed_sign_ins`, written from
  `prisma migrate diff` with the old codes deleted first (a required column on a table
  with rows): `sign_ins`, `tokens` with enum `tokens_kind`, `failed_sign_ins` with a
  lower-case CHECK on `email`; `one_time_codes.sign_in_id` required, with its foreign key
  and index; grants as planned. Applied locally; `migrate diff` empty.
- `scoped-models.ts`: `SignIn`, `Token`, `FailedSignIn` are `platform`.
- Repositories in `auth`: `SignInRepository` (`createSignIn`, `findLiveSignIn`,
  `slideSignIn` — one `updateMany` that only touches a live session),
  `TokenRepository` (`createToken`, `findUsableToken` — unexpired, not replaced, of that
  kind), `FailedSignInRepository` (`findBlockedUntil`, `countFailure` — one upsert with an
  increment, `blockEmail`, `clearFailures`); `IdentityRepository.findIdentityByEmail`,
  `findEmailById`; `OneTimeCodeRepository.createOneTimeCode` takes `signInId`,
  `consumeOneTimeCode` is one `updateManyAndReturn`.
- Sign-up creates the SSO session in its unit of work and puts its code in it.
  `millisecondsPerSecond` named in `AuthService` (Constants and Settings).
- Tests: `database/session-tables.spec.ts` (no RLS, grants, the three kinds, a repeated
  token hash and an upper-case email refused, a code needs a session);
  `auth/auth-repositories.spec.ts` (identity lookups; a code used once, only at its
  restaurant, only before it expires, and once of two at the same moment; live, ended
  and revoked sessions; sliding never revives an ended session; usable tokens; failures
  counted at the same moment, block and clear); `auth/sign-up.spec.ts` checks the
  session and its 30 days. `removeTestIdentities` / `removeTestIdentitiesByEmail` in
  `tests/support/test-data.ts` remove sessions and tokens with identities.
- Unit 144, integration 131 (22 files); lint and typecheck green.

### Step 3 — Cookies, redirects, secrets and passwords
Notes:
- Dependencies, exact versions: `cookie-parser` 1.4.7, `@types/cookie-parser` 1.4.10.
  `cookie-parser` runs before `RequestContextMiddleware` on every route (`AppModule`).
- `src/common/`: `ForbiddenError` (403 `forbidden`); `@RequestCookie(name)`;
  `@ResponseCookies()` with `set` / `clear` and the `CookieOptions` type — never a
  `Domain`.
- `src/auth/session-cookies.ts`: the three cookie names, `longestCookieLifetimeSeconds`
  (400 days, named, with why), and `SessionCookies` — `setSsoToken`,
  `setRestaurantTokens`, `options(maxAgeSeconds)`: `HttpOnly`, `SameSite=Lax`,
  `Path=/api`, `Secure` from `SECURE_COOKIES`.
- `src/auth/redirect-addresses.ts`: `RedirectAddresses` — `restaurantAdmin`,
  `partnerSignIn`, `partnerSso`, with the parameter names `codeParameter` and
  `restaurantParameter`. Sign-up now builds its address here; the private builder in
  `AuthService` is gone.
- `src/auth/secret-token.ts`: `createSecretToken` / `hashSecretToken`; `one-time-code.ts`
  uses them, same format as before.
- `src/auth/password.ts`: `verifyPassword` (the hash's own parameters,
  `timingSafeEqual`, unknown forms never match) and `throwawayPasswordHash` — the hash of
  a random password, generated once. The scrypt numbers that were inline (128, 2, the
  scheme and separator) are named.
- `nest-dev.md`: Controllers — cookies and redirects; Permission / Role System — checks
  are by permission, never by role.
- Tests: unit `redirect-addresses`, `session-cookies`, `secret-token`, `password`
  (verify, older parameters, the throwaway hash, malformed hashes); integration
  `common/cookies.spec.ts` through a test-only controller — a cookie read, one missing,
  one set with every attribute and one cleared, no `Domain`.
- Unit 160, integration 134 (23 files); lint and typecheck green.

### Step 4 — Access and companies in `rbac` and `restaurant`
Notes:
- `RestaurantService.findCompanyIdOfRestaurant(restaurantId)` — the plan named it
  `findCompanyIdOfRestaurantInScope()`; taking the id explicitly keeps it from quietly
  answering for the partner's first restaurant when no restaurant is in scope.
  `listRestaurantsOfCompany(companyId)` — oldest first, by `created_at` then `id`.
- `RbacService.hasAccessHere(identityId)` — the restaurant from the scope (an error
  without one), its company from `restaurant`, then `hasAssignmentInCompany`: the scope
  narrows to company-level rows and the restaurant's own, the query adds the company.
  `findCompanyOfCompanyLevelAssignment(identityId)`. `RbacModule` imports
  `RestaurantModule`.
- Tests: `rbac/rbac-access.spec.ts` — the company's Owner at both its restaurants; a cook
  at their restaurant only; another company's Owner under the same partner kept out
  although their row is visible there; another partner's kept out; no restaurant in
  scope is an error; the company of a company-level assignment, none for a
  restaurant-level one or under another partner. `restaurant/restaurants-of-company.spec.ts`
  — oldest first (the older created second), nothing under another partner, a
  restaurant's company.
- Unit 160, integration 145 (25 files); lint and typecheck green.

### Step 5 — Sign-up starts a session; sign-in
Notes:
- `AuthService` rewritten around two shared parts: `startSession` (the `sign_ins` row and
  its `sso` token, no expiry of its own) and `issueCode` (a code in that session).
  Sign-up uses both in its unit of work and now answers `{ redirectUrl, ssoToken }`.
- `signIn`: the block first (429, no password check); the identity by email; the
  password checked against the stored hash or `throwawayPasswordHash`; the company of a
  company-level assignment from `rbac`; its restaurants from `restaurant`. No identity,
  a wrong password or no restaurants of a company here → one failure counted (the limit
  sets the block) and 401 `wrongEmailOrPassword`. Success clears the failures; the
  restaurant asked for counts only when `DomainService.resolveScope` gives a restaurant
  of this partner among the company's, and its normalized host is used; otherwise the
  oldest. Session, token and code in one unit of work.
- `AuthController`: `signUp` and `signIn` set `ssoToken` through `SessionCookies` and
  `@ResponseCookies()`. `signIn` is public on a partner domain. `AuthModule` imports
  `DomainModule`.
- DTOs: `SignInRequest` (email normalized; password required, at most 128, no lower
  limit — a short one is a wrong password; `restaurant` optional), `SignInResponse`; the
  email transform shared with sign-up in `dto/email.field.ts`; `maximumPasswordLength`
  named in `password.fields.ts`. Errors: `WrongEmailOrPasswordError`,
  `TooManyAttemptsError`.
- Tests: `auth/sign-in.spec.ts` on its own partners — the session, its cookie with every
  attribute, its `sso` token and the code in it, to the older of two restaurants (AC2,
  AC6); the restaurant asked for, given in capitals with a port (AC2); another company's,
  another partner's, an unknown and a non-address restaurant ignored, and nothing from the
  request in the address (AC10); unknown email, wrong password and restaurant-only staff
  the same 401, each counted (AC3); another partner's Owner 401; the block after 5 even
  for the right password, and a success after it forgets the failures (AC4); form errors
  400 and not counted; 401 on a restaurant's address. `auth/sign-up.spec.ts` checks the
  `ssoToken` cookie and its token (AC1). `tests/support/cookies.ts` reads `Set-Cookie`.
- Unit 160, integration 158 (26 files); lint and typecheck green.

### Step 6 — The SSO endpoint
Notes:
- `AuthService.sso(ssoToken, requestedAddress, partnerHost)`: the restaurant asked for is
  kept only when it resolves to one of this partner's (`resolveRestaurantOfPartner`,
  the normalized host); no usable `sso` token, no live session, or no company-level
  assignment with restaurants → the partner's sign-in page carrying that checked
  restaurant; otherwise, in one unit of work, the session slides 30 days and a code is
  issued in it — a session revoked or ended in between sends the person to sign in after
  all — and the answer is that restaurant's admin with the code, plus the same token to
  set again.
- The choice of restaurant is now shared with sign-in: `resolveRestaurantOfPartner` and
  `chooseAmong` replace Step 5's `chooseRestaurant`; `sessionEndFrom(now)` names the
  sliding end once.
- `AuthController.sso`: `@Redirect(undefined, HttpStatus.FOUND)`, `SsoQuery`,
  `@RequestCookie(ssoTokenCookieName)`, the cookie set again when the session slid.
  Public on a partner domain.
- Tests: `auth/sso.spec.ts` — signed out (no cookie, a token nobody issued, a revoked
  session, a session of restaurant-only staff) → the sign-in page, carrying the
  restaurant asked for as resolved, never another partner's, an unknown or a
  non-address one (AC5, AC10); signed in → the restaurant of the company asked for with
  a code of the session, otherwise the oldest (AC5, AC6, AC10); a session with one day
  left slides to 30 days and its cookie is set again, one ended is none (AC7); 401 on a
  restaurant's address.
- Unit 160, integration 176 (27 files); lint and typecheck green.

### Step 7 — Exchange, the guard and the session endpoint
Notes:
- `AuthService.exchange(code)`: the code used up at the restaurant in scope, then its
  session checked live (the Step 2 deviation) — either failing is 401 `invalidCode`;
  an access token (900 s) and a refresh token (no expiry) written into that session in
  one unit of work. `findSignedInStaff(accessToken)`: a usable `access` token of a live
  session → `{ identityId, signInId }`. `findSession(signedInStaff)`: the email and the
  name of the restaurant in scope (`RestaurantService.findRestaurantName`, new).
- `SignedInGuard`: public → pass; a partner domain → 401; at a restaurant's address the
  `accessToken` cookie through `findSignedInStaff` (else 401), then
  `RbacService.hasAccessHere` (else 403 `forbidden`), then `rememberSignedInStaff`.
- `@SignedInStaff()` and the `SignedInStaff` type (`signed-in-staff.decorator.ts`), kept on
  the request under a private symbol, as `@RequestHost()` is.
- `AuthController`: `exchange` (204, `ExchangeRequest`, both cookies through
  `SessionCookies.setRestaurantTokens`) public on a restaurant's address; `session` (200,
  `SessionResponse`) closed. `InvalidCodeError`.
- Tests: `auth/exchange-and-session.spec.ts` — both cookies with every attribute, both
  tokens in the code's session, the access token's 15 minutes, no new session; the code
  again, at another restaurant (and then still good at its own), after its 60 seconds,
  with its session revoked → 401 `invalidCode` (AC8); session's email and restaurant name
  at A1 and, with the same token, at A2; 403 at another company's restaurant (AC9); 401
  with no, an invalid or an expired token, a revoked session, and on a partner domain.
  `unit/auth/signed-in.guard.spec.ts` — let in with access, 403 without, 401 with no or
  an invalid token, 401 on a partner domain. The route walk passes with the four new
  routes (AC11).
- Unit 166, integration 190 (28 files); lint and typecheck green.

### Step 8 — The `Host` fallback for `GET` only
Notes:
- `RequestContextMiddleware`: the request's own `Host` only for a `GET` with no header
  (`pageMethod`, named); any other method with no header resolves nothing — 404 before
  the route — with a comment on why (a cross-site form, CORS).
- ADR-0016 and `nest-dev.md`, Multi-Tenancy Scoping: the review's revision narrowed to
  `GET`, and why.
- Tests: `common/request-context.middleware.spec.ts` — a test route answering any method,
  so a 404 can only come from the middleware: POST, PUT, PATCH and DELETE with no header
  and a resolving `Host` get 404 and never run; the same POST with the header runs; a GET
  with no header still resolves from its `Host`. `auth/sign-in.spec.ts` — a form-encoded
  sign-in with no header, as a hidden form on another site sends it, gets 404 and no
  cookie. `auth/sso.spec.ts` still reaches the SSO endpoint with no header.
- Unit 166, integration 198 (28 files); lint and typecheck green.

## Deviations
- **Re-plan (2026-11-10)** — Step 8 added after the docs audit: the review's `Host`
  fallback opened login CSRF through form posts; it is narrowed to `GET`. Implement,
  review, test and document run again for it.
- **Step 2 — a code is consumed first, its session checked after** (plan decision 5 had
  both in one statement). A repository reads and writes its own table only
  (`nest-dev.md`, Multi-Tenancy Scoping), so `consumeOneTimeCode` cannot look at
  `sign_ins`; `exchange` (Step 7) checks the session with `SignInRepository` right
  after. A code consumed for a dead session is lost, which changes nothing: it could
  not have signed anyone in.
- **Review (2026-11-10) — 6 findings, all resolved:**
  - **CRITICAL — the SSO endpoint was unreachable from a browser.** A whole-page jump
    cannot carry `X-Request-Host`, so the middleware answered 404 before any route. The
    developer decided: **without the header, the request's own `Host`**, for every
    request; the header still wins when both are there (ADR-0016 and ADR-0019 revised,
    `nest-dev.md` Multi-Tenancy Scoping, and the proxy requirement in
    `infrastructure.md`). Code: `RequestContextMiddleware` falls back to `Host`.
    Tests: the middleware resolves a request with no header from its `Host` and prefers
    the header over it; `sso.spec.ts` reaches the endpoint as a browser does, with no
    header (integration 192).
  - Docs: the `auth` module description rewritten to match the code; `database`, `rbac`
    and `restaurant` descriptions completed; the data model marks the sign-in tables
    built with their columns; `api-contracts.md` lists the four new endpoints and the
    `Host` fallback.
  - Step 3 / Step 7 — `readCookie(request, name)` in `request-cookie.decorator.ts`, used
    by `@RequestCookie()` and by the guard, instead of the guard's own copy.
  - Prettier was run over `docs/architecture` and reformatted all of it; the developer
    kept the formatting.
- **Review of Step 8 (2026-11-10) — 1 finding, fixed:** `nest-dev.md`, Controllers — a
  `GET` never changes data, because with no header another site can trigger one by a link;
  the SSO endpoint is the one recorded exception. No code changed.
- **Test of Step 8 (2026-11-10)** — no code changed. Unit 166, integration 198, lint and
  typecheck green. Manual pass clean: a form-encoded sign-in with no header 404 and no
  cookie; the same sign-in with the header 200 and `ssoToken`; the SSO endpoint reached
  as a browser does — GET, no header — 302 to Demo's admin with a code.
- **Test (2026-11-10)** — no code changed. Every acceptance criterion mapped to a test;
  unit 166, integration 192, lint and typecheck green. Manual pass on the local API with
  the seeded owner clean: a wrong password 401; sign-in 200 with `ssoToken` and Demo's
  admin with a code; the SSO endpoint reached with no header, `Host` only, 302 to Demo's
  admin and the cookie set again; without a cookie, the sign-in page carrying Demo; the
  code exchanged for both cookies (204), and refused a second time; `session` 200 at
  Demo, 403 at another company's restaurant, 401 with no token and on the partner domain. <!-- deviations from the plan, story, or (if any) parent spec -->

## Open issues
- **Docs audit (2026-11-10) — the `Host` fallback weakens SPEC-0001 §12.** The spec relies
  on every call carrying `X-Request-Host`, which a cross-site form cannot send; with the
  review's fallback a form on another site can POST to sign-in or exchange (Nest accepts
  form bodies) and sign the person's browser into the attacker's account (login CSRF).
  The developer chose to fix the code: the request's own `Host` is used only for `GET` —
  a page the browser goes to — and every other method still needs the header. Also to
  record in ADR-0016 and `nest-dev.md`, with a test that a `POST` without the header gets
  404.
- **Docs audit — SPEC-0001 §14** still holds the cookie-lifetime question answered in
  planning (400 days, the database decides); the spec needs v1.7 through `/spec`.

  **Resolved 2026-11-10:** Step 8 limits the `Host` to `GET`; SPEC-0001 v1.7 closes §14
  (FR21) and states the `GET` rule in §12. The audit's stale notes — this story's "Open
  for planning", the `Host` rule in `overview.md` and `.claude/local-development.md` —
  are fixed.
<!-- If a phase is blocked, it is marked 🚫 above and a "Blocked on: <what>" line sits
     here, so a later session resumes waiting on the human instead of re-attempting
     the work. -->
