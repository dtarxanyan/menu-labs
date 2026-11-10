# Plan: ML-0008 Token refresh and sign-out in the API

## Acceptance criteria
- [x] AC1 — GIVEN an expired access token and a valid refresh token, WHEN any closed request is made, THEN it succeeds, a new pair of cookies is set, the old refresh token no longer works, and the SSO session ends 30 days from now (spec AC11)
- [x] AC2 — GIVEN a refresh token that was replaced more than 30 seconds ago, WHEN it is presented again, THEN the whole SSO session is revoked — the request gets 401, and the tokens at the person's other restaurants and the `ssoToken` of that session no longer work (spec AC11)
- [x] AC3 — GIVEN a valid refresh token whose SSO session has ended or was revoked, WHEN a request is made, THEN it gets 401 and no new tokens (spec FR10, FR12)
- [x] AC4 — GIVEN an Owner signed in on two devices, WHEN they sign out on one, THEN neither device's tokens nor SSO sessions work, and the cookies are cleared on the first (spec AC14)
- [x] AC5 — GIVEN `demo.menulabs.localhost`, WHEN `GET /api/auth/sign-in-address` is called with no sign-in, THEN it answers with MenuLabs' SSO endpoint carrying `demo.menulabs.localhost` (spec FR15)
- [x] AC6 — GIVEN the route-walking test from ML-0005, WHEN it runs, THEN sign-in-address passes as public on a restaurant's address only, and sign-out is closed everywhere (spec AC9)
- [x] AC7 — GIVEN a refresh token replaced less than 30 seconds ago, WHEN it is presented again — several requests left one page at once — THEN the request succeeds with a new access cookie and no refresh cookie, and the session stays alive (spec AC11)

## Decisions taken in planning (2026-11-10)

1. **The refresh happens in `SignedInGuard`, not a middleware.** At a restaurant's
   address, when the access token is missing, expired or unknown and the `refreshToken`
   cookie is usable, the guard refreshes before it checks access: the request goes on,
   and the new cookies ride on its response. It runs only on closed routes — where a
   sign-in is needed. When the refresh fails (no usable token, the session over, or a copy
   detected), the guard clears both restaurant cookies and answers 401, so the admin goes
   to the SSO endpoint at once. "A middleware" in ADR-0017 and SPEC-0001 FR12 becomes
   "the guard" — the meaning, "by itself, on the same request", stays.
2. **A 30-second window for a refresh token just replaced** — the setting
   `REFRESH_REUSE_GRACE_SECONDS` (30). Several requests leave a page at once with the same
   refresh token (a page that loads in parallel, two tabs, a kitchen screen): one replaces
   it, the others arrive with the old one moments later. Within the window they are the
   same browser: each gets only a new access token in the session, no refresh token and
   no cookie for it, and the browser keeps the refresh token the first response set. Past
   the window a replaced token is a copy: the whole session is revoked (FR12). The
   replacement is one conditional update ("replace if not yet replaced"), so only one
   request ever rotates a token. The new token is never kept in the open to hand to the
   others — tokens are stored as hashes only.
3. **`sign-in-address` takes the partner's address from `domains`**:
   `DomainService.findPartnerAddress(partnerId)`. A partner has one domain today; with
   none, or more than one, it fails with a clear error instead of choosing — which domain
   is a partner's main one is an open question, recorded in ADR-0012.
4. **The refresh is the second exception to "a `GET` never changes data"**
   (`nest-dev.md`, Controllers): it runs on any closed request, `GET` included, but only
   hands the same browser new cookies of its own session, so a forged link gains nothing.

## Design (LLD)

- **Components / classes** (new unless marked):
  - `src/config/configuration.ts` (changed) — `REFRESH_REUSE_GRACE_SECONDS`, a whole
    number above 0.
  - `src/auth/token.repository.ts` (changed) — `findRefreshToken(tokenHash)` →
    `{ id, signInId, replacedAt } | null`; `replaceToken(tokenId, now)` → `boolean`, one
    `updateMany` where not yet replaced.
  - `src/auth/sign-in.repository.ts` (changed) — `revokeSignIn(signInId, now)`;
    `revokeSignInsOfIdentity(identityId, now)`.
  - `src/domain/domain.repository.ts` (changed) — `listHostnamesOfPartner(partnerId)`;
    `src/domain/domain.service.ts` (changed) — `findPartnerAddress(partnerId)`.
  - `src/common/response-cookies.decorator.ts` (changed) — `responseCookiesOf(response)`,
    so the guard sets and clears cookies the same way a handler does.
  - `src/auth/session-cookies.ts` (changed) — `setAccessToken`, `clearRestaurantTokens`.
  - `src/auth/auth.service.ts` (changed) — `refreshTokens(refreshToken)`,
    `signOut(signedInStaff)`, `findSignInAddress(restaurantHost)`.
  - `src/auth/signed-in.guard.ts` (changed) — decision 1.
  - `src/auth/auth.controller.ts` (changed) — `POST sign-out` (204, closed),
    `GET sign-in-address` (200, public on a restaurant's address); `SignInAddressResponse`.
  - `src/auth/public-endpoints.ts` (changed) — `signInAddress` on a restaurant's address.
- **Key signatures:**
  - `AuthService.refreshTokens(refreshToken: string | undefined): Promise<RefreshedSignIn | null>`
    — `RefreshedSignIn = { signedInStaff, accessToken, refreshToken?: string }`;
    `refreshToken` only when this request rotated it.
  - `AuthService.signOut(signedInStaff): Promise<void>`
  - `AuthService.findSignInAddress(restaurantHost: string): Promise<{ signInUrl: string }>`
- **Flow — refresh (in the guard, at a restaurant's address):**
  1. The access token signs someone in → on to the access check, as today.
  2. Otherwise the `refreshToken` cookie's token, of kind `refresh`, its session live —
     else clear both cookies, 401.
  3. Not replaced → in one unit of work: replace it (conditional); if this request won,
     a new access and refresh token in the session and the session slid 30 days; if
     another request won a moment ago, as 4.
  4. Replaced within the window → a new access token only; the session slid.
  5. Replaced longer ago → the session revoked, both cookies cleared, 401.
  6. The cookies of 3 or 4 set on the response; on to the access check.
- **Flow — sign-out:** the guard has let the person in (refreshing if needed); every
  live session of the identity is revoked; both restaurant cookies cleared; 204. The
  admin then goes to the partner's sign-in page through `sign-in-address`.
- **Data:** no migration. The API's role already may update `sign_ins` and `tokens`, and
  read `domains`.

## Steps

### Step 1 — The grace setting
- Scope: backend
- What: `REFRESH_REUSE_GRACE_SECONDS` in `configuration.ts`, `code/backend/.env`,
  `.claude/local-development.md`.
- Verify: `tests/unit/config/configuration.spec.ts` — required, a whole number above 0.
  Suite green.
- AC: — (configuration, FR18)

### Step 2 — Repositories and the partner's address
- Scope: backend
- What: the token, sign-in and domain repository methods and
  `DomainService.findPartnerAddress` (Design). Record the open question "a partner's main
  domain" in ADR-0012.
- Verify: integration tests — a refresh token found by hash and kind, replaced once only
  (two at once: one wins); a session revoked, and every live session of an identity
  revoked while another identity's stay; the partner's one domain found, and an error for
  none or several. Suite green.
- AC: — (data for AC1–AC5)

### Step 3 — Refresh in the guard
- Scope: backend
- What: `AuthService.refreshTokens`, the guard's flow, `responseCookiesOf`,
  `SessionCookies.setAccessToken` / `clearRestaurantTokens`. Record in `nest-dev.md` the
  refresh as the second `GET` exception, and in ADR-0017 "the guard" for "a middleware".
- Verify: HTTP integration tests at a restaurant's address — an expired access token and
  a usable refresh token: the request succeeds, both new cookies are set, the old refresh
  token no longer rotates, the session ends 30 days from now (AC1); the old refresh token
  again within 30 seconds: the request succeeds with a new access cookie and no refresh
  cookie; past 30 seconds: 401, both cookies cleared, the session revoked — the tokens at
  another restaurant and the `ssoToken` no longer work (AC2); a usable refresh token of an
  ended or revoked session: 401, cookies cleared, no new tokens (AC3); two requests at
  once with the same refresh token both succeed and only one rotation is stored. Unit
  tests of the guard for each branch. Suite green.
- AC: AC1, AC2, AC3, AC7

### Step 4 — Sign-out and the sign-in address
- Scope: backend
- What: `POST /api/auth/sign-out` and `GET /api/auth/sign-in-address` (Design); the public
  list.
- Verify: HTTP integration tests — signed in on two devices, signing out on one: both
  devices' tokens and sessions dead, the cookies cleared on the first, 204 (AC4); another
  person's session untouched; `sign-in-address` at `demo.menulabs.localhost` with no
  sign-in answers MenuLabs' SSO endpoint carrying `demo.menulabs.localhost` (AC5); the
  route walk — `sign-in-address` public on a restaurant's address only, `sign-out` closed
  everywhere (AC6). Suite green.
- AC: AC4, AC5, AC6
